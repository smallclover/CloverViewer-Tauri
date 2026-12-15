import {
  cloneShape,
  normRect,
  type Pt,
  type Rect,
  type Shape,
  shapeBBox,
  type Tool,
  translateShape,
} from "./geometry";
import { type ResizeOrigin, resizeCursor, resizeShape } from "./resize";
import { screenshotPoint } from "./coordinates";
import { createNumberAnnotation } from "../image-editor/number-annotation";

export type DragMode = "none" | "select" | "move" | "resize" | "move-selection" | "pending-win";

interface EditorInputOptions {
  root: HTMLElement;
  /** 接收输入并显示鼠标样式的表面，可以是画布或覆盖层根节点。 */
  canvas: HTMLElement;
  getRootBounds?: () => DOMRect;
  getBounds: () => { totalW: number; totalH: number; minX: number; minY: number };
  getScreens: () => readonly { x: number; y: number; w: number; h: number }[];
  getSelection: () => Rect | null;
  setSelection: (selection: Rect | null) => void;
  getTool: () => Tool | null;
  getStyle: () => { color: string; strokeWidth: number; mosaicWidth: number; numberSize?: number };
  getShapes: () => Shape[];
  getSelectedIndex: () => number | null;
  setSelectedIndex: (index: number | null) => void;
  getCurrentShape: () => Shape | null;
  setCurrentShape: (shape: Shape | null) => void;
  isTextEditing: () => boolean;
  showTextInput: (point: Pt) => void;
  isScrollActive: () => boolean;
  hitTestShapes: (point: Pt) => number | null;
  hitHandle: (point: Pt) => { index: number; handle: number } | null;
  pickWindowAt: (
    x: number,
    y: number,
  ) => Promise<{ x: number; y: number; width: number; height: number } | null>;
  minShapeSize: number;
  onCheckpoint?: (snapshot: Shape[]) => void;
  render: () => void;
}

/**
 * 截图编辑器的指针状态机。它只持有拖拽过程中的瞬时状态；持久化的编辑器
 * 状态仍由组合根保留，这样导出、渲染与生命周期代码都能共用，而不会出现
 * 第二个数据来源。
 */
export function createEditorInputController(options: EditorInputOptions) {
  let dragStart: Pt | null = null;
  let dragCur: Pt | null = null;
  let hoverWin: Rect | null = null;
  let pendingWinSelect: Rect | null = null;
  let dragMode: DragMode = "none";
  let resizeHandle = -1;
  let moveStart: Pt | null = null;
  let moveOrigShape: Shape | null = null;
  let moveHistorySnapshot: Shape[] | null = null;
  let resizeOrig: ResizeOrigin | null = null;
  let resizeHistorySnapshot: Shape[] | null = null;
  let moveSelectionStart: Pt | null = null;
  let moveSelectionOrig: Rect | null = null;
  let lastMousePos: Pt | null = null;
  let overUI = false;
  let lastWinQuery = -Infinity;
  let winQuerySeq = 0;
  let winQueryTimer: ReturnType<typeof setTimeout> | null = null;

  const canHoverWindow = () =>
    !options.isScrollActive() &&
    !overUI &&
    dragMode === "none" &&
    !options.getSelection() &&
    !options.getTool();
  const cancelWindowQuery = () => {
    winQuerySeq++;
    if (winQueryTimer !== null) clearTimeout(winQueryTimer);
    winQueryTimer = null;
  };
  const queryWindow = async (point: Pt) => {
    const seq = ++winQuerySeq;
    lastWinQuery = performance.now();
    const { minX, minY } = options.getBounds();
    let windowRect = null;
    try {
      windowRect = await options.pickWindowAt(
        Math.round(point.x + minX),
        Math.round(point.y + minY),
      );
    } catch {
      // 原生窗口探测失败时，仍保留整屏选区可用。
    }
    if (seq !== winQuerySeq || !canHoverWindow()) return;
    if (windowRect) {
      hoverWin = {
        x: windowRect.x - minX,
        y: windowRect.y - minY,
        w: windowRect.width,
        h: windowRect.height,
      };
    } else {
      const screen = options
        .getScreens()
        .find(
          (s) => point.x >= s.x && point.x < s.x + s.w && point.y >= s.y && point.y < s.y + s.h,
        );
      hoverWin = screen ? { x: screen.x, y: screen.y, w: screen.w, h: screen.h } : null;
    }
    options.render();
  };
  const scheduleWindowQuery = (point: Pt) => {
    cancelWindowQuery();
    const wait = 40 - (performance.now() - lastWinQuery);
    if (wait <= 0) void queryWindow(point);
    else {
      // 即使之后不再收到 mousemove，也必须补发一次查询。
      winQueryTimer = setTimeout(() => {
        winQueryTimer = null;
        if (lastMousePos && canHoverWindow()) void queryWindow(lastMousePos);
      }, wait);
    }
  };

  const physPos = (event: MouseEvent): Pt => {
    const rect = options.getRootBounds?.() ?? options.root.getBoundingClientRect();
    return screenshotPoint(event, rect, options.getBounds());
  };
  const clampToSelection = (point: Pt): Pt => {
    const selection = options.getSelection();
    if (!selection) return point;
    return {
      x: Math.min(Math.max(point.x, selection.x), selection.x + selection.w),
      y: Math.min(Math.max(point.y, selection.y), selection.y + selection.h),
    };
  };
  const pointInSelection = (point: Pt) => {
    const selection = options.getSelection();
    return (
      !!selection &&
      point.x >= selection.x &&
      point.x <= selection.x + selection.w &&
      point.y >= selection.y &&
      point.y <= selection.y + selection.h
    );
  };
  const checkpoint = (snapshot: Shape[]) => {
    // 调用方会在拖拽开始时通过数组的不可变历史钩子做快照。
    // 该事件让组合根继续拥有撤销历史。
    options.onCheckpoint?.(snapshot);
  };
  const setCursor = (cursor: string) => {
    if (options.canvas.style.cursor !== cursor) options.canvas.style.cursor = cursor;
  };
  const isPaintingOverlay = () =>
    ["mosaic", "number", "highlight", "redact"].includes(options.getTool() ?? "");

  function onMouseDown(event: MouseEvent) {
    if (options.isScrollActive() || event.button !== 0 || options.isTextEditing()) return;
    cancelWindowQuery();
    const point = physPos(event);
    const paintingOverlay = isPaintingOverlay();
    const handle = paintingOverlay ? null : options.hitHandle(point);
    if (handle) {
      dragMode = "resize";
      resizeHandle = handle.handle;
      const shape = options.getShapes()[handle.index];
      setCursor(resizeCursor(shape, handle.handle));
      resizeOrig = {
        start: { ...shape.start },
        end: { ...shape.end },
        strokeWidth: shape.strokeWidth,
        fontSize: shape.fontSize,
      };
      resizeHistorySnapshot = options.getShapes().map(cloneShape);
      return;
    }
    const hit = paintingOverlay ? null : options.hitTestShapes(point);
    if (hit !== null) {
      options.setSelectedIndex(hit);
      dragMode = "move";
      setCursor("move");
      moveStart = point;
      moveOrigShape = cloneShape(options.getShapes()[hit]);
      moveHistorySnapshot = options.getShapes().map(cloneShape);
      options.render();
      return;
    }
    const tool = options.getTool();
    if (tool) {
      options.setSelectedIndex(null);
      dragMode = "none";
      if (tool === "text") {
        options.showTextInput(clampToSelection(point));
        return;
      }
      const start = clampToSelection(point);
      const style = options.getStyle();
      options.setCurrentShape(
        tool === "number"
          ? createNumberAnnotation(
              start,
              style.numberSize ?? 32,
              style.color,
              options.getShapes(),
              options.getSelection() ?? undefined,
            )
          : {
              tool,
              start: { ...start },
              end: { ...start },
              color: style.color,
              strokeWidth: tool === "mosaic" ? style.mosaicWidth : style.strokeWidth,
              blockSize: tool === "mosaic" ? style.mosaicWidth : undefined,
              points: tool === "pen" || tool === "mosaic" ? [{ ...start }] : undefined,
            },
      );
      options.render();
      return;
    }
    const selection = options.getSelection();
    if (selection) {
      if (pointInSelection(point)) {
        options.setSelectedIndex(null);
        dragMode = "move-selection";
        moveSelectionStart = { ...point };
        moveSelectionOrig = { ...selection };
      } else if (options.getSelectedIndex() !== null) {
        options.setSelectedIndex(null);
      }
      options.render();
      return;
    }
    if (hoverWin) {
      pendingWinSelect = { ...hoverWin };
      dragMode = "pending-win";
      dragStart = { ...point };
      dragCur = { ...point };
    } else {
      options.setSelectedIndex(null);
      dragMode = "select";
      dragStart = { ...point };
      dragCur = { ...point };
    }
    options.render();
  }

  /** 移动与松开共用几何更新；松开时无需经过浮层命中或悬停查询。 */
  function updateManipulation(point: Pt): boolean {
    const selectedIndex = options.getSelectedIndex();
    if (dragMode === "move" && moveStart && moveOrigShape && selectedIndex !== null) {
      const selection = options.getSelection();
      const shape = options.getShapes()[selectedIndex];
      const dx = point.x - moveStart.x,
        dy = point.y - moveStart.y;
      let ddx = dx,
        ddy = dy;
      if (selection) {
        const minX = Math.min(moveOrigShape.start.x, moveOrigShape.end.x),
          maxX = Math.max(moveOrigShape.start.x, moveOrigShape.end.x);
        const minY = Math.min(moveOrigShape.start.y, moveOrigShape.end.y),
          maxY = Math.max(moveOrigShape.start.y, moveOrigShape.end.y);
        if (minX + dx < selection.x) ddx = selection.x - minX;
        if (maxX + dx > selection.x + selection.w) ddx = selection.x + selection.w - maxX;
        if (minY + dy < selection.y) ddy = selection.y - minY;
        if (maxY + dy > selection.y + selection.h) ddy = selection.y + selection.h - maxY;
      }
      shape.start = { x: moveOrigShape.start.x + ddx, y: moveOrigShape.start.y + ddy };
      shape.end = { x: moveOrigShape.end.x + ddx, y: moveOrigShape.end.y + ddy };
      if (shape.points && moveOrigShape.points)
        shape.points = moveOrigShape.points.map((p) => ({ x: p.x + ddx, y: p.y + ddy }));
      options.render();
      return true;
    }
    if (dragMode === "resize" && resizeOrig && selectedIndex !== null) {
      const resized = resizeShape(
        options.getShapes()[selectedIndex],
        resizeOrig,
        resizeHandle,
        clampToSelection(point),
        options.minShapeSize,
      );
      if (resized) options.getShapes()[selectedIndex] = resized;
      setCursor(resizeCursor(options.getShapes()[selectedIndex], resizeHandle));
      options.render();
      return true;
    }
    if (dragMode === "move-selection" && moveSelectionStart && moveSelectionOrig) {
      const { totalW, totalH } = options.getBounds();
      const x = Math.min(
        Math.max(moveSelectionOrig.x + point.x - moveSelectionStart.x, 0),
        Math.max(0, totalW - moveSelectionOrig.w),
      );
      const y = Math.min(
        Math.max(moveSelectionOrig.y + point.y - moveSelectionStart.y, 0),
        Math.max(0, totalH - moveSelectionOrig.h),
      );
      const previous = options.getSelection() ?? moveSelectionOrig;
      const dx = x - previous.x,
        dy = y - previous.y;
      options.setSelection({ x, y, w: moveSelectionOrig.w, h: moveSelectionOrig.h });
      for (const shape of options.getShapes()) translateShape(shape, dx, dy);
      options.render();
      return true;
    }
    return false;
  }

  function onMouseMove(event: MouseEvent) {
    if (options.isScrollActive()) {
      cancelWindowQuery();
      setCursor("default");
      return;
    }
    const point = physPos(event);
    lastMousePos = point;
    const element = document.elementFromPoint(event.clientX, event.clientY);
    overUI = !!element && !!(element as HTMLElement).closest?.(".ui-interactive, #text-input");
    if (overUI) {
      cancelWindowQuery();
      setCursor("default");
      if (hoverWin && dragMode !== "pending-win") {
        hoverWin = null;
      }
      // UI 浮层接管鼠标时仍需刷新，让放大镜及时隐藏。
      options.render();
      return;
    }
    if (canHoverWindow()) scheduleWindowQuery(point);
    else {
      cancelWindowQuery();
      if (hoverWin && dragMode !== "pending-win") hoverWin = null;
    }

    if (dragMode === "pending-win") {
      dragCur = point;
      if (dragStart && Math.hypot(point.x - dragStart.x, point.y - dragStart.y) > 3) {
        pendingWinSelect = null;
        hoverWin = null;
        dragMode = "select";
      }
      options.render();
      return;
    }
    if (dragMode === "select") {
      dragCur = point;
      options.render();
      return;
    }
    if (updateManipulation(point)) return;
    const currentShape = options.getCurrentShape();
    if (currentShape) {
      const end = clampToSelection(point);
      if (currentShape.tool !== "number") currentShape.end = end;
      if ((currentShape.tool === "pen" || currentShape.tool === "mosaic") && currentShape.points) {
        const last = currentShape.points[currentShape.points.length - 1];
        if (!last || Math.hypot(end.x - last.x, end.y - last.y) > 2)
          currentShape.points.push({ ...end });
      }
      options.render();
      return;
    }
    const paintingOverlay = isPaintingOverlay();
    const handle = paintingOverlay ? null : options.hitHandle(point);
    if (handle) {
      setCursor(resizeCursor(options.getShapes()[handle.index], handle.handle));
      options.render();
      return;
    }
    const hit = paintingOverlay ? null : options.hitTestShapes(point);
    const cursor =
      hit !== null
        ? "move"
        : options.getTool()
          ? "crosshair"
          : !options.getSelection()
            ? "crosshair"
            : pointInSelection(point)
              ? "move"
              : "not-allowed";
    setCursor(cursor);
    options.render();
  }

  function onMouseUp(event: MouseEvent) {
    if (event.button !== 0) return;
    const finalPoint = physPos(event);
    lastMousePos = finalPoint;
    updateManipulation(finalPoint);
    if (
      dragMode === "pending-win" &&
      dragStart &&
      Math.hypot(finalPoint.x - dragStart.x, finalPoint.y - dragStart.y) > 3
    ) {
      pendingWinSelect = null;
      hoverWin = null;
      dragMode = "select";
    }
    if (dragMode === "pending-win") {
      if (pendingWinSelect) options.setSelection({ ...pendingWinSelect });
      pendingWinSelect = null;
      hoverWin = null;
      dragMode = "none";
      dragStart = dragCur = null;
      options.render();
      return;
    }
    if (dragMode === "select") {
      dragCur = finalPoint;
      const rect = dragStart && dragCur ? normRect(dragStart, dragCur) : null;
      options.setSelection(
        rect && rect.w >= options.minShapeSize && rect.h >= options.minShapeSize ? rect : null,
      );
      dragStart = dragCur = null;
      dragMode = "none";
      options.render();
      return;
    }
    const selectedIndex = options.getSelectedIndex();
    if (dragMode === "move") {
      const shape = selectedIndex === null ? null : options.getShapes()[selectedIndex];
      if (
        shape &&
        moveOrigShape &&
        (shape.start.x !== moveOrigShape.start.x || shape.start.y !== moveOrigShape.start.y)
      )
        checkpoint(moveHistorySnapshot ?? []);
      dragMode = "none";
      moveStart = null;
      moveOrigShape = null;
      moveHistorySnapshot = null;
      options.render();
      return;
    }
    if (dragMode === "resize") {
      const shape = selectedIndex === null ? null : options.getShapes()[selectedIndex];
      if (
        shape &&
        resizeOrig &&
        resizeHistorySnapshot &&
        (shape.start.x !== resizeOrig.start.x ||
          shape.start.y !== resizeOrig.start.y ||
          shape.end.x !== resizeOrig.end.x ||
          shape.end.y !== resizeOrig.end.y ||
          shape.strokeWidth !== resizeOrig.strokeWidth)
      )
        checkpoint(resizeHistorySnapshot);
      dragMode = "none";
      resizeHandle = -1;
      resizeOrig = null;
      resizeHistorySnapshot = null;
      options.render();
      return;
    }
    if (dragMode === "move-selection") {
      dragMode = "none";
      moveSelectionStart = null;
      moveSelectionOrig = null;
      options.render();
      return;
    }
    const currentShape = options.getCurrentShape();
    if (currentShape) {
      // 鼠标移动事件可能被合并；校验前先按抬起位置落点。
      const end = clampToSelection(physPos(event));
      if (currentShape.tool !== "number") currentShape.end = end;
      if (currentShape.points) {
        const last = currentShape.points[currentShape.points.length - 1];
        if (!last || last.x !== end.x || last.y !== end.y) currentShape.points.push({ ...end });
      }
      options.setCurrentShape(null);
      const box = shapeBBox(currentShape);
      const isLargeEnough =
        currentShape.tool === "mosaic" ||
        currentShape.tool === "number" ||
        (currentShape.tool === "arrow" || currentShape.tool === "pen"
          ? Math.hypot(box.w, box.h) >= options.minShapeSize
          : box.w >= options.minShapeSize && box.h >= options.minShapeSize);
      if (isLargeEnough) {
        checkpoint(options.getShapes().map(cloneShape));
        options.getShapes().push(currentShape);
      }
      options.render();
    }
  }

  return {
    onMouseDown,
    onMouseMove,
    onMouseUp,
    initializeCursor: async (point: Pt | null) => {
      cancelWindowQuery();
      lastMousePos = point;
      overUI = false;
      // 隐藏窗口复用时，不能等下一次 mousemove 才清掉上次的移动/禁止光标。
      options.canvas.style.cursor = options.isScrollActive() ? "default" : "crosshair";
      if (point && canHoverWindow()) await queryWindow(point);
    },
    getFrameState: () => ({ dragMode, dragStart, dragCur, hoverWin, lastMousePos, overUI }),
    reset: () => {
      cancelWindowQuery();
      lastWinQuery = -Infinity;
      dragStart = dragCur = null;
      hoverWin = null;
      pendingWinSelect = null;
      dragMode = "none";
      resizeHandle = -1;
      moveStart = null;
      moveOrigShape = null;
      moveHistorySnapshot = null;
      resizeOrig = null;
      resizeHistorySnapshot = null;
      moveSelectionStart = null;
      moveSelectionOrig = null;
      lastMousePos = null;
      overUI = false;
    },
  };
}
