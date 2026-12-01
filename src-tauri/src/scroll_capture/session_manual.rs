//! 手动模式驱动：只观察用户滚动，仅追加已验证的行。

use std::cell::RefCell;
use std::rc::Rc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use image::RgbaImage;

use super::engine::{CaptureEngine, EngineEvent};
use super::preview::{encode_png, frame_data_url};
use super::session::ScrollNotice;
use super::session::{
    FrameHideGate, ScrollCaptureProgress, ScrollCaptureRequest, ScrollCaptureResult,
    SessionCleanup, SessionHost, SessionOptions, MAX_CANVAS_BYTES,
};
use super::{capture_rect, deepest_child_at, frame_diff_ratio, root_window, settle_capture};

const MIN_SELECTION_HEIGHT: u32 = 280;
/// 单次探测的差异低于该值，几乎可以肯定是静止帧。
/// 与「配准」分开判定，用户只是在读页面时不必干等数秒的稳定等待。
const CHANGE_PROBE_THRESHOLD: f32 = 0.001;

pub fn run_manual_session_ext(
    req: &ScrollCaptureRequest,
    options: &SessionOptions,
    host: &dyn SessionHost,
    cancel: &AtomicBool,
    on_frame_capture: Option<Box<dyn FnMut(bool) + Send>>,
    on_progress: &mut dyn FnMut(ScrollCaptureProgress),
) -> Result<ScrollCaptureResult, String> {
    let cap = req.rect();
    if cap.w < 32 || cap.h < MIN_SELECTION_HEIGHT {
        return Err("shot.scrollSelectionSmall".into());
    }
    let deepest = deepest_child_at(cap.center().0, cap.center().1)
        .ok_or_else(|| "shot.scrollNoWindow".to_string())?;
    let root = root_window(deepest);
    let gate = Rc::new(RefCell::new(FrameHideGate::new(on_frame_capture)));
    gate.borrow_mut()
        .set_keep_hidden(req.hide_hud_during_capture);
    gate.borrow_mut()
        .set_hide_each_frame(req.hide_glow_during_capture);
    let _cleanup = SessionCleanup {
        host,
        gate: gate.clone(),
    };
    host.focus_target_for_manual(root);
    host.set_passthrough(true);
    host.set_capture_shortcuts(true);
    host.set_progress(true, 0.0);

    let first = capture_settled(&cap, options, &gate)?;
    let mut engine = CaptureEngine::new(first);
    emit(
        on_progress,
        "capturing",
        &cap,
        &engine,
        None,
        Some("shot.scrollMessageCapturing".into()),
        false,
    );
    // 手动模式只做观察者：不因为动画、弹窗或快速滚动产生的几帧难配准就替用户判定结束。
    // 只有用户明确完成（Enter）、取消（Esc），或达到文档化的资源上限，才会结束会话。
    let poll = options.poll_ms.clamp(20, 80);
    let (reason, partial) = loop {
        let safe_height = safe_height_limit(cap.w, options.max_height_px);
        if engine.frames() >= options.max_frames || engine.height() >= safe_height {
            break (Some("shot.scrollLimit".into()), true);
        }
        let finishing = cancel.load(Ordering::Relaxed);
        // 首次快照只当作「有没有变化」的探测器：一旦画面动了，就等它稳定下来再采样，
        // 这样半张没画完的浏览器帧绝不会变成拼接锚点。Finish 时也走这条稳定采样，
        // 但仍要过 `ingest`，没有真正新增的行就丢弃。
        let current = if finishing {
            capture_settled(&cap, options, &gate)?
        } else {
            let probe = capture_once(&cap, &gate)?;
            if frame_diff_ratio(engine.last_frame(), &probe) < CHANGE_PROBE_THRESHOLD {
                host.set_progress(true, engine.height() as f32 / safe_height as f32);
                std::thread::sleep(Duration::from_millis(poll));
                continue;
            }
            capture_settled(&cap, options, &gate)?
        };
        let candidate_preview = frame_data_url(&current);
        let mut finish_note: Option<(String, bool)> = None;
        match engine.ingest(current)? {
            EngineEvent::LimitReached => break (Some("shot.scrollLimit".into()), true),
            EngineEvent::Appended { shift, support, .. } => {
                emit(
                    on_progress,
                    "matched",
                    &cap,
                    &engine,
                    candidate_preview.clone(),
                    Some(ScrollNotice::matched(shift, support)),
                    false,
                );
            }
            EngineEvent::NoMotion => {
                // 用户在底部停下时，最后一帧稳定后没有新内容是正常结果。
                // 注意不要无条件追加这一帧：那会产生重复的尾部。
                if finishing {
                    finish_note = Some(("shot.scrollLastDuplicate".into(), false));
                    emit(
                        on_progress,
                        "finishing",
                        &cap,
                        &engine,
                        candidate_preview.clone(),
                        finish_note
                            .as_ref()
                            .map(|(message, _)| message.as_str().into()),
                        false,
                    );
                }
            }
            EngineEvent::Reverse => {
                if finishing {
                    finish_note = Some(("shot.scrollLastReverse".into(), true));
                }
                emit(
                    on_progress,
                    "waiting",
                    &cap,
                    &engine,
                    candidate_preview.clone(),
                    Some("shot.scrollReverseHint".into()),
                    true,
                );
            }
            EngineEvent::StaticRegion { percent } => {
                // 选区里有大片固定区域只是「选区质量」的警告，不构成静默丢弃整次手动会话的理由：
                // 用户可以调整滚动方式，用已验证的部分完成截图。
                if finishing {
                    finish_note = Some(("shot.scrollLastStatic".into(), true));
                }
                emit(
                    on_progress,
                    "waiting",
                    &cap,
                    &engine,
                    candidate_preview.clone(),
                    Some(ScrollNotice::new(
                        "shot.scrollFixed",
                        serde_json::json!({ "percent": percent }),
                    )),
                    true,
                );
            }
            EngineEvent::Uncertain { reason } => {
                tracing::debug!("Skipping unmatched scroll frame: {reason}");
                if finishing {
                    finish_note = Some(("shot.scrollLastUncertain".into(), true));
                }
                emit(
                    on_progress,
                    "waiting",
                    &cap,
                    &engine,
                    candidate_preview.clone(),
                    Some("shot.scrollReverseHint".into()),
                    true,
                );
            }
        }
        host.set_progress(true, engine.height() as f32 / safe_height as f32);
        if finishing {
            break match finish_note {
                Some((message, partial)) => (Some(message), partial),
                None => (Some("shot.scrollVerified".into()), false),
            };
        }
        std::thread::sleep(Duration::from_millis(poll));
    };
    finish(engine, reason, partial)
}

use super::session::safe_height_limit;

fn capture_once(
    cap: &super::RectPx,
    gate: &Rc<RefCell<FrameHideGate>>,
) -> Result<RgbaImage, String> {
    gate.borrow_mut().begin_frame();
    let result = capture_rect(cap);
    gate.borrow_mut().end_frame();
    result
}

fn capture_settled(
    cap: &super::RectPx,
    options: &SessionOptions,
    gate: &Rc<RefCell<FrameHideGate>>,
) -> Result<RgbaImage, String> {
    gate.borrow_mut().begin_frame();
    let result =
        settle_capture(cap, options.settle_timeout_ms, options.poll_ms).map(|frame| frame.image);
    gate.borrow_mut().end_frame();
    result
}

fn emit(
    sink: &mut dyn FnMut(ScrollCaptureProgress),
    stage: &str,
    cap: &super::RectPx,
    engine: &CaptureEngine,
    candidate_preview: Option<String>,
    message: Option<ScrollNotice>,
    low: bool,
) {
    // `waiting` 是有意的可恢复状态，不要把它并进旧的通用「低置信」标签：
    // HUD 需要告诉用户「可以继续滚动，并从前一个绿色锚点恢复」。
    let reported_stage = if low && stage != "waiting" {
        "low_confidence"
    } else {
        stage
    };
    let mut progress = ScrollCaptureProgress::bare(reported_stage, cap).with_capture(cap);
    progress.frames = engine.frames();
    progress.width = engine.width();
    progress.height = engine.height();
    progress.method = Some("manual".into());
    progress.message = message;
    progress.input_passthrough = true;
    progress.preview = engine.preview_data_url();
    progress.verified_preview = engine.verified_preview_data_url();
    progress.candidate_preview = candidate_preview.or_else(|| engine.verified_preview_data_url());
    sink(progress);
}

fn finish(
    engine: CaptureEngine,
    reason: Option<String>,
    partial: bool,
) -> Result<ScrollCaptureResult, String> {
    let frames = engine.frames();
    if frames < 2 {
        return Err("shot.scrollNeedFramesManual".into());
    }
    let image = engine.finish()?;
    if image.width() as u64 * image.height() as u64 * 4 > MAX_CANVAS_BYTES {
        return Err("shot.scrollMemoryLimit".into());
    }
    Ok(ScrollCaptureResult {
        width: image.width(),
        height: image.height(),
        frames,
        confidence: if partial { "partial" } else { "high" }.into(),
        message: reason,
        png: encode_png(&image, false)?,
    })
}
