import type { Rect, Shape } from "./geometry";
import { annotationFont } from "./annotation-style";

/** Filled tools share preview/export rendering, with opacity and compositing kept local. */
export function drawFilledAnnotation(context: CanvasRenderingContext2D, shape: Shape, box: Rect) {
  context.save();
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = shape.tool === "highlight" ? 0.3 : 1;
  // Native color inputs supply RGB hex. Reject alpha-bearing colors for opaque masks and badges.
  const color = /^#[0-9a-f]{6}$/i.test(shape.color) ? shape.color : "#000000";
  context.fillStyle = color;
  if (shape.tool === "number") {
    const radius = Math.min(box.w, box.h) / 2;
    context.beginPath();
    context.arc(box.x + box.w / 2, box.y + box.h / 2, radius, 0, Math.PI * 2);
    context.fill();
    const rgb = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16));
    context.fillStyle =
      rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 155 ? "#000000" : "#ffffff";
    const label = String(shape.number ?? 1);
    context.font = annotationFont(radius * Math.min(1.15, 2.4 / label.length));
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(label, box.x + box.w / 2, box.y + box.h / 2, radius * 1.7);
  } else if (shape.tool === "redact" && !shape.rotation) {
    // Cover edge pixels completely for axis-aligned masks, including fractional pointer coordinates.
    const x = Math.floor(box.x),
      y = Math.floor(box.y);
    context.fillRect(x, y, Math.ceil(box.x + box.w) - x, Math.ceil(box.y + box.h) - y);
  } else {
    context.fillRect(box.x, box.y, box.w, box.h);
  }
  context.restore();
}
