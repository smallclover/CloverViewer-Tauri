//! Keep the screenshot session alive while the main window decides whether it can open it.
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::sync::oneshot;

#[derive(serde::Serialize)]
pub struct OpenImage {
    pub path: String,
    pub ocr_text: Option<String>,
    pub ocr_document: Option<crate::ocr::result::OcrDocument>,
    pub edit_context: Option<crate::beautify::EditContext>,
}

struct Request {
    path: String,
    payload: Option<OpenImage>,
    reply: oneshot::Sender<bool>,
}

#[derive(Default)]
pub struct ViewerHandoff(Mutex<Option<Request>>);

impl ViewerHandoff {
    pub fn pending(&self) -> bool {
        self.0.lock().unwrap().is_some()
    }
    pub fn cancel_claimed(&self) {
        self.0
            .lock()
            .unwrap()
            .take_if(|item| item.payload.is_none());
    }

    pub fn cancel(&self) {
        self.0.lock().unwrap().take();
    }
}

#[tauri::command]
pub fn take_pending_open_image(state: State<'_, ViewerHandoff>) -> Option<OpenImage> {
    state.0.lock().unwrap().as_mut()?.payload.take()
}

#[tauri::command]
pub fn acknowledge_open_image(state: State<'_, ViewerHandoff>, path: String, opened: bool) {
    if let Some(item) = state.0.lock().unwrap().take_if(|item| item.path == path) {
        let _ = item.reply.send(opened);
    }
}

pub async fn open(app: &AppHandle, image: OpenImage, capture_id: u64) -> Result<(), String> {
    let state = app.state::<ViewerHandoff>();
    let overlay = app
        .get_webview_window(crate::screenshot::WINDOW_LABEL)
        .ok_or("capture.openCancelled")?;
    let (reply, received) = oneshot::channel();
    {
        let mut request = state.0.lock().unwrap();
        if request.is_some() {
            return Err("capture.busy".into());
        }
        if app
            .state::<crate::screenshot::ScreenshotStore>()
            .current_id()
            != Some(capture_id)
        {
            return Err("capture.openCancelled".into());
        }
        *request = Some(Request {
            path: image.path.clone(),
            payload: Some(image),
            reply,
        });
    }
    let notify = overlay.hide().and_then(|()| {
        crate::show_main_window(app);
        app.emit_to("main", "open-image", ())
    });
    let result = match notify {
        Ok(()) if received.await.unwrap_or(false) => Ok(()),
        Ok(()) => Err("capture.openCancelled".into()),
        Err(error) => {
            state.cancel();
            Err(error.to_string())
        }
    };
    if result.is_err()
        && app
            .state::<crate::screenshot::ScreenshotStore>()
            .current_id()
            == Some(capture_id)
    {
        let _ = overlay.show();
        let _ = overlay.set_focus();
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn viewer_reload_preserves_unread_requests_and_releases_claimed_requests() {
        let state = ViewerHandoff::default();
        let (reply, mut received) = oneshot::channel();
        let image = OpenImage {
            path: "image.png".into(),
            ocr_text: None,
            ocr_document: None,
            edit_context: None,
        };
        *state.0.lock().unwrap() = Some(Request {
            path: image.path.clone(),
            payload: Some(image),
            reply,
        });
        state.cancel_claimed();
        assert!(state.pending());
        state.0.lock().unwrap().as_mut().unwrap().payload.take();
        state.cancel_claimed();
        assert!(!state.pending());
        assert_eq!(
            received.try_recv(),
            Err(oneshot::error::TryRecvError::Closed)
        );
    }
}
