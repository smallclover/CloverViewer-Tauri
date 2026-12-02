//! Delayed capture scheduling and the last successful selection live only for this app session.
use crate::{config::ConfigStore, screenshot_window::Topology};
use serde::{Deserialize, Serialize};
use std::{
    sync::{Condvar, Mutex},
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq)]
pub struct CaptureRegion {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}
impl CaptureRegion {
    pub fn within(&self, bounds: (i32, i32, u32, u32)) -> bool {
        let (x, y, w, h) = bounds;
        self.width > 0
            && self.height > 0
            && self.x >= x
            && self.y >= y
            && i64::from(self.x) + i64::from(self.width) <= i64::from(x) + i64::from(w)
            && i64::from(self.y) + i64::from(self.height) <= i64::from(y) + i64::from(h)
    }
}
#[derive(Debug, Clone, Copy, Serialize)]
pub struct Countdown {
    revision: u64,
    pub(crate) remaining_seconds: Option<u64>,
}
#[derive(Default)]
struct Schedule {
    revision: u64,
    deadline: Option<Instant>,
}
impl Schedule {
    fn reserve(&mut self, seconds: u64, now: Instant) -> u64 {
        self.revision += 1;
        self.deadline = (seconds > 0).then(|| now + Duration::from_secs(seconds));
        self.revision
    }
    fn status(&self, now: Instant) -> Countdown {
        Countdown {
            revision: self.revision,
            remaining_seconds: self.deadline.map(|end| {
                let remaining = end.saturating_duration_since(now).as_millis();
                remaining.div_ceil(1000) as u64
            }),
        }
    }
    fn claim(&mut self, revision: u64, now: Instant) -> bool {
        if revision != self.revision || !self.deadline.is_some_and(|end| now >= end) {
            return false;
        }
        self.deadline = None;
        true
    }
}
struct LastRegion {
    region: CaptureRegion,
    topology: Topology,
}
#[derive(Default)]
pub struct CaptureActions {
    schedule: Mutex<Schedule>,
    last: Mutex<Option<LastRegion>>,
    painted: Mutex<u64>,
    painted_ready: Condvar,
}
impl CaptureActions {
    pub fn is_current(&self, revision: u64) -> bool {
        self.schedule.lock().unwrap().revision == revision
    }
    pub fn remember(&self, region: CaptureRegion, topology: Topology) {
        *self.last.lock().unwrap() = Some(LastRegion { region, topology });
    }
    pub fn last_region(&self, app: &AppHandle) -> Result<CaptureRegion, String> {
        let topology = Topology::read(app).map_err(|e| e.to_string())?;
        self.last_for_topology(&topology)
    }
    pub(crate) fn last_for_topology(&self, topology: &Topology) -> Result<CaptureRegion, String> {
        let last = self.last.lock().unwrap();
        let saved = last.as_ref().ok_or("capture.noLastRegion")?;
        if &saved.topology != topology {
            return Err("capture.layoutChanged".into());
        }
        Ok(saved.region)
    }
}

#[tauri::command]
pub fn get_capture_countdown(app: AppHandle) -> Countdown {
    app.state::<CaptureActions>()
        .schedule
        .lock()
        .unwrap()
        .status(Instant::now())
}

#[tauri::command]
pub fn capture_countdown_hidden(app: AppHandle, revision: u64) {
    let state = app.state::<CaptureActions>();
    let mut painted = state.painted.lock().unwrap();
    *painted = (*painted).max(revision);
    state.painted_ready.notify_all();
}

fn wait_for_hidden_notice(app: &AppHandle, revision: u64) {
    if !app
        .get_webview_window("main")
        .is_some_and(|window| window.is_visible().unwrap_or(false))
    {
        return;
    }
    let state = app.state::<CaptureActions>();
    let painted = state.painted.lock().unwrap();
    let _ =
        state
            .painted_ready
            .wait_timeout_while(painted, Duration::from_millis(250), |painted| {
                *painted < revision
            });
}
fn publish(app: &AppHandle, refresh_menu: bool) {
    let status = get_capture_countdown(app.clone());
    let _ = app.emit("capture-countdown", status);
    if let Some(tray) = app.tray_by_id("main-tray") {
        let tooltip = match status.remaining_seconds {
            Some(seconds) => match app
                .state::<crate::config::ConfigStore>()
                .snapshot()
                .language
            {
                crate::config::Language::Zh => format!("CloverViewer — {seconds} 秒后截图"),
                crate::config::Language::En => {
                    format!("CloverViewer — capturing in {seconds} seconds")
                }
                crate::config::Language::Ja => format!("CloverViewer — {seconds} 秒後に撮影"),
            },
            None => "CloverViewer".into(),
        };
        let _ = tray.set_tooltip(Some(tooltip));
    }
    if refresh_menu {
        crate::tray_menu::refresh(app);
    }
}
#[tauri::command]
pub fn cancel_capture_countdown(app: AppHandle) {
    let state = app.state::<CaptureActions>();
    let mut schedule = state.schedule.lock().unwrap();
    if schedule.deadline.is_none() {
        return;
    }
    schedule.reserve(0, Instant::now());
    drop(schedule);
    publish(&app, true);
}
pub fn report_error(app: &AppHandle, error: String) {
    crate::show_main_window(app);
    let _ = app.emit_to("main", "capture-error", error);
}
#[tauri::command]
pub fn start_delayed_capture(app: AppHandle) -> Result<(), String> {
    request_delayed(&app)
}

pub fn request_delayed(app: &AppHandle) -> Result<(), String> {
    let seconds = app.state::<ConfigStore>().snapshot().capture_delay_seconds;
    request(app, false, seconds, false)
}

pub fn request(app: &AppHandle, scroll: bool, seconds: u64, repeat: bool) -> Result<(), String> {
    if ![0, 3, 5, 10].contains(&seconds) || (scroll && (seconds > 0 || repeat)) {
        return Err("capture.invalidRequest".into());
    }
    if app
        .state::<crate::viewer_handoff::ViewerHandoff>()
        .pending()
        || app
            .get_webview_window(crate::screenshot::WINDOW_LABEL)
            .is_some_and(|w| w.is_visible().unwrap_or(false))
        || ((seconds > 0 || repeat)
            && app
                .state::<crate::screenshot::ScreenshotStore>()
                .is_capturing())
    {
        return Err("capture.busy".into());
    }
    if repeat {
        app.state::<CaptureActions>().last_region(app)?;
    }
    let revision = app
        .state::<CaptureActions>()
        .schedule
        .lock()
        .unwrap()
        .reserve(seconds, Instant::now());
    publish(app, true);
    if seconds == 0 {
        crate::screenshot::start_requested_capture(app, scroll, repeat, revision);
        return Ok(());
    }
    let app = app.clone();
    std::thread::spawn(move || {
        let mut previous = seconds;
        loop {
            std::thread::sleep(Duration::from_millis(100));
            let state = app.state::<CaptureActions>();
            let mut schedule = state.schedule.lock().unwrap();
            if schedule.revision != revision {
                return;
            }
            if schedule.claim(revision, Instant::now()) {
                drop(schedule);
                publish(&app, true);
                wait_for_hidden_notice(&app, revision);
                crate::screenshot::start_requested_capture(&app, false, repeat, revision);
                return;
            }
            let remaining = schedule
                .status(Instant::now())
                .remaining_seconds
                .unwrap_or(0);
            drop(schedule);
            if previous != remaining {
                previous = remaining;
                publish(&app, false);
            }
        }
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cancelled_and_superseded_timers_never_claim_a_capture() {
        let now = Instant::now();
        let mut plan = Schedule::default();
        let first = plan.reserve(3, now);
        assert_eq!(plan.status(now).remaining_seconds, Some(3));
        assert_eq!(
            plan.status(now + Duration::from_millis(2100))
                .remaining_seconds,
            Some(1)
        );
        assert!(!plan.claim(first, now + Duration::from_secs(2)));
        let second = plan.reserve(5, now);
        assert!(!plan.claim(first, now + Duration::from_secs(10)));
        plan.reserve(0, now);
        assert!(!plan.claim(second, now + Duration::from_secs(10)));
        assert_eq!(plan.status(now).remaining_seconds, None);
        let third = plan.reserve(3, now);
        assert!(plan.claim(third, now + Duration::from_secs(3)));
        assert!(!plan.claim(third, now + Duration::from_secs(4)));
    }
    #[test]
    fn selection_bounds_handle_negative_coordinates_and_overflow_safely() {
        let valid = CaptureRegion {
            x: -1800,
            y: 10,
            width: 500,
            height: 200,
        };
        assert!(valid.within((-1920, 0, 3840, 1080)));
        assert!(!valid.within((0, 0, 1920, 1080)));
        assert!(!CaptureRegion { width: 0, ..valid }.within((-1920, 0, 3840, 1080)));
        assert!(!CaptureRegion {
            width: u32::MAX,
            ..valid
        }
        .within((-1920, 0, 3840, 1080)));
    }
}
