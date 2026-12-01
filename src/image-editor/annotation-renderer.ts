import { isBoxTool, normRect, rotateVector, shapeBBox, type Pt, type Shape } from "./geometry";
import { drawFilledAnnotation } from "./filled-annotations";
import { annotationFont, textFontSize } from "./annotation-style";

function drawArrow(context: CanvasRenderingContext2D, start: Pt, end: Pt, size: number) {
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.lineTo(end.x, end.y);
  context.stroke();
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  if (!length) return;
  const ux = (end.x - start.x) / length;
  const uy = (end.y - start.y) / length;
  context.beginPath();
  context.moveTo(end.x - ux * size - uy * size * 0.5, end.y - uy * size + ux * size * 0.5);
  context.lineTo(end.x, end.y);
  context.lineTo(end.x - ux * size + uy * size * 0.5, end.y - uy * size - ux * size * 0.5);
  context.stroke();
}

/** 按图像像素坐标绘制一个标注；马赛克由调用方自行处理。 */
export function drawAnnotation(context: CanvasRenderingContext2D, shape: Shape, scale = 1) {
  context.strokeStyle = shape.color;
  context.fillStyle = shape.color;
  context.lineWidth = shape.strokeWidth * scale;
  context.lineCap = "round";
  context.lineJoin = "round";
  const rotatedShape = isBoxTool(shape.tool) && shape.tool !== "text" && !!shape.rotation;
  const bounds = rotatedShape
    ? normRect(
        { x: 0, y: 0 },
        rotateVector(
          { x: shape.end.x - shape.start.x, y: shape.end.y - shape.start.y },
          -(shape.rotation ?? 0),
        ),
      )
    : shapeBBox(shape);
  if (rotatedShape) {
    context.save();
    context.translate(shape.start.x, shape.start.y);
    context.rotate(((shape.rotation ?? 0) * Math.PI) / 180);
  }
  switch (shape.tool) {
    case "number":
    case "highlight":
    case "redact":
      drawFilledAnnotation(context, shape, bounds);
      break;
    case "rect":
      context.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
      break;
    case "circle":
      context.beginPath();
      context.ellipse(
        bounds.x + bounds.w / 2,
        bounds.y + bounds.h / 2,
        bounds.w / 2,
        bounds.h / 2,
        0,
        0,
        Math.PI * 2,
      );
      context.stroke();
      break;
    case "arrow":
      drawArrow(
        context,
        shape.start,
        shape.end,
        shape.arrowHeadSize !== undefined
          ? shape.arrowHeadSize * scale
          : 12 + shape.strokeWidth * scale * 2,
      );
      break;
    case "pen":
      if (!shape.points || shape.points.length < 2) break;
      context.beginPath();
      context.moveTo(shape.points[0].x, shape.points[0].y);
      shape.points.slice(1).forEach((point) => {
        context.lineTo(point.x, point.y);
      });
      context.stroke();
      break;
    case "text": {
      const rotated = !!shape.rotation;
      if (rotated) {
        context.save();
        context.translate(shape.start.x, shape.start.y);
        context.rotate(((shape.rotation ?? 0) * Math.PI) / 180);
      }
      const fontSize = textFontSize(shape) * scale;
      context.font = annotationFont(fontSize);
      context.textBaseline = "top";
      (shape.text || "").split("\n").forEach((line, index) => {
        context.fillText(
          line,
          rotated ? 0 : shape.start.x,
          (rotated ? 0 : shape.start.y) + index * fontSize * 1.2,
        );
      });
      if (rotated) context.restore();
      break;
    }
    case "mosaic":
      break;
  }
  if (rotatedShape) context.restore();
}
