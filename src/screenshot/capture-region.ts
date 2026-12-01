import type { ScreenshotData, ScreenshotFinishContext } from "../api";
import type { Rect } from "./geometry";

export function initialCaptureRegion(data: ScreenshotData): Rect | null {
  const region = data.initial_selection;
  if (!region) return null;
  const values = [region.x, region.y, region.width, region.height];
  const x = region.x - data.min_x,
    y = region.y - data.min_y;
  if (
    !values.every(Number.isSafeInteger) ||
    region.width <= 0 ||
    region.height <= 0 ||
    x < 0 ||
    y < 0 ||
    x + region.width > data.total_width ||
    y + region.height > data.total_height
  )
    return null;
  return { x, y, w: region.width, h: region.height };
}

export function finishCaptureContext(
  captureId: number | null,
  selection: Rect | null,
  minX: number,
  minY: number,
): ScreenshotFinishContext | undefined {
  if (captureId === null || !selection || selection.w <= 0 || selection.h <= 0) return undefined;
  const x = Math.floor(selection.x),
    y = Math.floor(selection.y);
  return {
    capture_id: captureId,
    region: {
      x: x + minX,
      y: y + minY,
      width: Math.ceil(selection.x + selection.w) - x,
      height: Math.ceil(selection.y + selection.h) - y,
    },
  };
}
