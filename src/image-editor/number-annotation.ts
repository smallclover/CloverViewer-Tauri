import type { Pt, Rect, Shape } from "./geometry";

/** Derive the next label from the current document, so undo and cancelled gestures consume no number. */
export function createNumberAnnotation(
  point: Pt,
  size: number,
  color: string,
  shapes: readonly Shape[],
  bounds?: Rect,
): Shape {
  const diameter = Math.max(1, Math.min(size, bounds?.w ?? size, bounds?.h ?? size));
  const radius = diameter / 2;
  const x = bounds
    ? Math.max(bounds.x + radius, Math.min(point.x, bounds.x + bounds.w - radius))
    : point.x;
  const y = bounds
    ? Math.max(bounds.y + radius, Math.min(point.y, bounds.y + bounds.h - radius))
    : point.y;
  const number =
    shapes.reduce(
      (max, shape) => (shape.tool === "number" ? Math.max(max, shape.number ?? 0) : max),
      0,
    ) + 1;
  return {
    tool: "number",
    start: { x: x - radius, y: y - radius },
    end: { x: x + radius, y: y + radius },
    color,
    strokeWidth: 0,
    number,
  };
}
