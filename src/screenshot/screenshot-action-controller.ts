import { ocrErrorMessage } from "../ui/ocr-error";
import {
  finishScreenshot,
  ocrImageDocument,
  startLanShare,
  stopLanShare,
  type LanShareInfo,
  type ScreenshotExportAction,
  type ScreenshotFinishContext,
} from "../api";
import type { Rect, Shape } from "./geometry";
import { selectionToPngBase64 } from "./selection-image";
import type { ScreenImage } from "./screen-compositor";

interface ScreenshotActionControllerOptions {
  getSelection: () => Rect | null;
  getScreens: () => readonly ScreenImage[];
  getShapes: () => readonly Shape[];
  drawShape: (context: CanvasRenderingContext2D, shape: Shape) => void;
  translate: (key: string, params?: Record<string, string | number>) => string;
  setOcrBusy: (busy: boolean) => void;
  setActionBusy: (busy: boolean) => void;
  showNotice: (message: string, kind: "progress" | "success" | "error") => void;
  showLanShare: (info: LanShareInfo) => void;
  getOutputPng?: () => Promise<string>;
  chooseSavePath: () => Promise<string | null>;
  getCaptureContext?: () => ScreenshotFinishContext | undefined;
}

/** 只负责常规截图导出与 OCR，不持有编辑器状态或界面布局。 */
export function createScreenshotActionController(options: ScreenshotActionControllerOptions) {
  let busy = false;
  let generation = 0;
  const errorText = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    return message.startsWith("beautify.") || message.startsWith("capture.")
      ? options.translate(message)
      : String(error);
  };

  const validSelection = () => {
    const selection = options.getSelection();
    return selection && selection.w > 0 && selection.h > 0 ? selection : null;
  };

  const exportImage = async (action: ScreenshotExportAction) => {
    const selection = validSelection();
    if (!selection || busy) return;
    busy = true;
    const current = generation;
    const captureContext = options.getCaptureContext?.();
    options.setActionBusy(true);
    const saving = action === "save" || action === "saveAs";
    try {
      const path = action === "saveAs" ? await options.chooseSavePath() : undefined;
      if (path === null || current !== generation) return;
      options.showNotice(
        options.translate(
          saving ? "shot.saving" : action === "clipboard" ? "shot.copying" : "shot.openingViewer",
        ),
        "progress",
      );
      const png = await (options.getOutputPng?.() ??
        selectionToPngBase64({
          selection,
          screens: options.getScreens(),
          drawAnnotations: (context) => {
            for (const shape of options.getShapes()) options.drawShape(context, shape);
          },
        }));
      if (current !== generation) return;
      await finishScreenshot(
        action === "saveAs" ? "save" : action,
        png,
        undefined,
        false,
        undefined,
        undefined,
        path,
        captureContext,
      );
    } catch (error) {
      if (current !== generation) return;
      options.showNotice(
        options.translate(
          saving
            ? "shot.saveFailed"
            : action === "clipboard"
              ? "shot.copyFailed"
              : "shot.openFailed",
          { msg: errorText(error) },
        ),
        "error",
      );
    } finally {
      if (current === generation) {
        busy = false;
        options.setActionBusy(false);
      }
    }
  };

  const runOcr = async () => {
    const selection = validSelection();
    if (!selection || busy) return;

    busy = true;
    const current = generation;
    const captureContext = options.getCaptureContext?.();
    options.setActionBusy(true);
    options.setOcrBusy(true);
    options.showNotice(options.translate("shot.ocrRecognizing"), "progress");
    try {
      // Recognize the same masked pixels that will be opened in the viewer.
      const png = await selectionToPngBase64({
        selection,
        screens: options.getScreens(),
        drawAnnotations: (context) => {
          for (const shape of options.getShapes()) {
            if (shape.tool === "redact" || shape.tool === "mosaic")
              options.drawShape(context, shape);
          }
        },
      });
      if (current !== generation) return;
      const result = await ocrImageDocument(png);
      const text = result.text.trim();
      if (current !== generation) return;
      if (!text) {
        options.showNotice(options.translate("shot.ocrEmpty"), "error");
        return;
      }
      options.showNotice(options.translate("shot.ocrOpeningViewer"), "progress");
      await finishScreenshot(
        "open",
        png,
        text,
        false,
        result,
        undefined,
        undefined,
        captureContext,
      );
    } catch (error) {
      if (current !== generation) return;
      options.showNotice(
        options.translate("shot.ocrFailed", {
          msg: ocrErrorMessage(errorText(error), options.translate),
        }),
        "error",
      );
    } finally {
      if (current === generation) {
        busy = false;
        options.setActionBusy(false);
        options.setOcrBusy(false);
      }
    }
  };

  const shareImage = async () => {
    const selection = validSelection();
    if (!selection || busy) return;
    busy = true;
    const current = generation;
    options.setActionBusy(true);
    try {
      const png = await (options.getOutputPng?.() ??
        selectionToPngBase64({
          selection,
          screens: options.getScreens(),
          drawAnnotations: (context) => {
            for (const shape of options.getShapes()) options.drawShape(context, shape);
          },
        }));
      if (current !== generation) return;
      const info = await startLanShare(png);
      if (current !== generation) {
        await stopLanShare(info.share_id);
        return;
      }
      options.showLanShare(info);
    } catch (error) {
      if (current !== generation) return;
      options.showNotice(options.translate("shot.shareFailed", { msg: errorText(error) }), "error");
    } finally {
      if (current === generation) {
        busy = false;
        options.setActionBusy(false);
      }
    }
  };

  const reset = () => {
    generation++;
    busy = false;
    options.setActionBusy(false);
    options.setOcrBusy(false);
  };

  return { exportImage, runOcr, shareImage, reset };
}
