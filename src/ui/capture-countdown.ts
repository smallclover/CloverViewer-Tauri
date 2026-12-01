import {
  cancelCaptureCountdown,
  captureCountdownHidden,
  getCaptureCountdown,
  listenCaptureCountdown,
  listenCaptureError,
  type CaptureCountdown,
} from "../api";

/** A late query or an earlier tick cannot restore a cancelled/finished countdown. */
export function isNewerCountdown(previous: CaptureCountdown | null, next: CaptureCountdown) {
  if (!previous || next.revision > previous.revision) return true;
  if (next.revision < previous.revision || previous.remaining_seconds === null) return false;
  return next.remaining_seconds === null || next.remaining_seconds <= previous.remaining_seconds;
}

export async function bindCaptureCountdown(options: {
  root: HTMLElement;
  translate: (key: string, vars?: Record<string, string | number>) => string;
  toast: (message: string, kind: "error") => void;
}) {
  const notice = document.createElement("div");
  notice.className = "capture-countdown floating-surface floating-notice";
  notice.hidden = true;
  const text = document.createElement("span");
  text.setAttribute("role", "status");
  const cancel = document.createElement("button");
  cancel.className = "floating-action";
  cancel.type = "button";
  notice.append(text, cancel);
  options.root.append(notice);
  let current: CaptureCountdown | null = null;
  const error = (value: unknown) => {
    const message = String(value);
    options.toast(
      message.startsWith("capture.")
        ? options.translate(message)
        : options.translate("capture.failed", { msg: message }),
      "error",
    );
  };
  const render = (status: CaptureCountdown) => {
    if (!isNewerCountdown(current, status)) return;
    current = status;
    notice.hidden = status.remaining_seconds === null;
    text.textContent = options.translate("capture.countdown", {
      seconds: status.remaining_seconds ?? 0,
    });
    cancel.textContent = options.translate("capture.cancelDelay");
    if (notice.hidden) {
      // Let the removal paint before the native capture begins.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (current?.revision === status.revision && current.remaining_seconds === null)
            void captureCountdownHidden(status.revision).catch(() => {});
        }),
      );
    }
  };
  cancel.addEventListener("click", () => {
    void cancelCaptureCountdown().catch(error);
  });
  const stop: (() => void)[] = [];
  try {
    stop.push(await listenCaptureCountdown(render));
    stop.push(await listenCaptureError(error));
    render(await getCaptureCountdown());
  } catch (value) {
    for (const dispose of stop) dispose();
    notice.remove();
    throw value;
  }
  return () => {
    for (const dispose of stop) dispose();
    notice.remove();
  };
}
