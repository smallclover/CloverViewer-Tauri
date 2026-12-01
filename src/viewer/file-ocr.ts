import type { ImageEntry, OcrDocument } from "../api";
import { ocrErrorMessage } from "../ui/ocr-error";

/** The OCR result belongs to the displayed file even if navigation finishes first. */
export function createFileOcr(options: {
  recognize: (path: string) => Promise<OcrDocument>;
  displayed: () => ImageEntry | undefined;
  show: (entry: ImageEntry) => void;
  ready: () => Promise<boolean>;
  setResult: (path: string, result: OcrDocument, entry: ImageEntry) => void;
  openResult: (entry: ImageEntry) => void;
  translate: (key: string, params?: Record<string, string | number>) => string;
  toast: (message: string, kind: "progress" | "error") => void;
}) {
  let pending: { entry: ImageEntry } | undefined;
  return {
    cancel() {
      pending = undefined;
    },
    async run(entry: ImageEntry) {
      if (pending?.entry === entry) return;
      options.show(entry);
      const request = { entry };
      pending = request;
      try {
        if (!(await options.ready()) || pending !== request) return;
        options.toast(options.translate("shot.ocrRecognizing"), "progress");
        const result = await options.recognize(entry.path);
        if (pending !== request || options.displayed()?.path !== entry.path) return;
        if (!result.text.trim()) {
          options.toast(options.translate("ocr.fileEmpty"), "error");
          return;
        }
        options.setResult(entry.path, result, entry);
        options.openResult(entry);
      } catch (error) {
        if (pending === request)
          options.toast(
            options.translate("shot.ocrFailed", {
              msg: ocrErrorMessage(error, options.translate),
            }),
            "error",
          );
      } finally {
        if (pending === request) pending = undefined;
      }
    },
  };
}
