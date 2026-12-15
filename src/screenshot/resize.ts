import type { Pt, Shape } from "./geometry";
import { textFontSize } from "../image-editor/annotation-style";

export interface ResizeOrigin {
  start: Pt;
  end: Pt;
  strokeWidth: number;
  fontSize?: number;
}

/**
 * 返回缩放后的标注副本；若目标尺寸小到不可用则返回 null。
 * 与画布事件层解耦，使手柄映射可以在单元测试里安全验证。
 */
export function resizeShape(
  shape: Shape,
  origin: ResizeOrigin,
  handle: number,
  point: Pt,
  minimumSize: number,
): Shape | null {
  let start: Pt;
  let end: Pt;

  if (shape.tool === "arrow") {
    if (handle === 0) {
      start = point;
      end = origin.end;
    } else {
      start = origin.start;
      end = point;
    }
  } else if (shape.tool === "text") {
    const corners = [
      { x: origin.start.x, y: origin.start.y },
      { x: origin.end.x, y: origin.start.y },
      { x: origin.end.x, y: origin.end.y },
      { x: origin.start.x, y: origin.end.y },
    ];
    const opposite = corners[handle] ?? corners[0];
    start = { x: Math.min(opposite.x, point.x), y: Math.min(opposite.y, point.y) };
    end = { x: Math.max(opposite.x, point.x), y: Math.max(opposite.y, point.y) };
  } else {
    // 标注可能从任意方向画出，先换算成四条边，再只移动手柄对应的边。
    let left = Math.min(origin.start.x, origin.end.x);
    let right = Math.max(origin.start.x, origin.end.x);
    let top = Math.min(origin.start.y, origin.end.y);
    let bottom = Math.max(origin.start.y, origin.end.y);
    if (handle === 0 || handle === 3 || handle === 5) left = point.x;
    if (handle === 1 || handle === 2 || handle === 7) right = point.x;
    if (handle === 0 || handle === 1 || handle === 4) top = point.y;
    if (handle === 2 || handle === 3 || handle === 6) bottom = point.y;
    start = { x: Math.min(left, right), y: Math.min(top, bottom) };
    end = { x: Math.max(left, right), y: Math.max(top, bottom) };
  }

  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);
  const isLargeEnough =
    shape.tool === "arrow"
      ? Math.hypot(width, height) >= minimumSize
      : width >= minimumSize && height >= minimumSize;
  if (!isLargeEnough) return null;

  let fontSize = shape.fontSize;
  if (shape.tool === "text") {
    const originalWidth = Math.abs(origin.end.x - origin.start.x);
    if (originalWidth > 1) {
      fontSize = Math.max(1, Math.min(512, textFontSize(origin) * (width / originalWidth)));
    }
  }
  return { ...shape, start, end, fontSize };
}

const RESIZE_CURSORS = [
  "nwse-resize",
  "nesw-resize",
  "nwse-resize",
  "nesw-resize",
  "ns-resize",
  "ew-resize",
  "ns-resize",
  "ew-resize",
];

/** 手柄对应的系统调整大小光标；箭头端点按线段方向取最接近的一档。 */
export function resizeCursor(shape: Shape, handle: number): string {
  if (shape.tool === "arrow") {
    const radians = Math.atan2(shape.end.y - shape.start.y, shape.end.x - shape.start.x);
    const angle = ((((radians * 180) / Math.PI) % 180) + 180) % 180;
    if (angle < 22.5 || angle >= 157.5) return "ew-resize";
    if (angle < 67.5) return "nwse-resize";
    if (angle < 112.5) return "ns-resize";
    return "nesw-resize";
  }
  return RESIZE_CURSORS[handle] ?? "move";
}
