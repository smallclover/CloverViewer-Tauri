import { createThemeController } from "./ui/theme-controller";
import "./styles/screenshot.css";

import {
  closeScreenshot,
  copyText,
  discardScrollCapture,
  pickWindowAt,
  type ScrollCaptureDone,
  type ScrollCaptureProgress,
  scrollCaptureProgress,
  scrollCaptureRunning,
  stopLanShare,
  takeScrollStartMode,
} from "./api";
import { applyI18n, setLang, t } from "./i18n";
import { createAnnotationSizes, sizeKind } from "./image-editor/annotation-style";
import { createFrameUpdate } from "./image-editor/frame-update";
import { createMosaicCursor } from "./image-editor/mosaic-cursor";
import { createEditorInputController } from "./screenshot/editor-input";
import { createEditorCanvasRenderer } from "./screenshot/editor-renderer";
import { createEditorSession } from "./screenshot/editor-session";
import { bindEditorShortcuts } from "./screenshot/editor-shortcuts";
import { createEditorUiController } from "./screenshot/editor-ui-controller";
import { isShapeHit, normRect, type Pt, shapeHandles, type Tool } from "./screenshot/geometry";
import { createLanSharePanel } from "./screenshot/lan-share-panel";
import { refreshScreenshotConfig, startScreenshotLifecycle } from "./screenshot/lifecycle";
import { createMagnifierRenderer } from "./screenshot/magnifier";
import { createMagnifierOverlay } from "./screenshot/magnifier-overlay";
import { createMagnifierVisibility } from "./screenshot/magnifier-visibility";
import { placeScrollOverlay } from "./screenshot/overlay-layout";
import { createHelpPanel } from "./screenshot/panels";
import { createScreenshotActionController } from "./screenshot/screenshot-action-controller";
import { chooseScreenshotSavePath } from "./screenshot/save-dialog";
import type { ScreenshotExportAction } from "./api";
import { createScreenshotLoadController } from "./screenshot/screenshot-load-controller";
import { finishCaptureContext } from "./screenshot/capture-region";
import {
  type LoadedScreenshotScreen,
  releaseScreenshotScreens,
} from "./screenshot/screenshot-loader";
import { createScrollCaptureController } from "./screenshot/scroll-capture-controller";
import { createScrollCaptureHud } from "./screenshot/scroll-capture-hud";
import {
  createScrollCapturePositioner,
  renderScrollCaptureOverlay,
} from "./screenshot/scroll-capture-layout";
import { createScrollCaptureStartPanel } from "./screenshot/scroll-capture-panel";
import { createScrollCaptureSession } from "./screenshot/scroll-capture-session";
import { createTextInputController } from "./screenshot/text-input";
import { createToolbar } from "./screenshot/toolbar";
import { createSelectionOverlay } from "./screenshot/selection-overlay";
import { createViewportBounds } from "./screenshot/viewport";
import { createScreenshotCoordinates } from "./screenshot/coordinates";
import { createScreenshotBeauty } from "./screenshot/beautify-controller";
import { selectionToCanvas } from "./screenshot/selection-image";
import { checkBeautySize } from "./image-beautify/layout";

// 截图标注器：交互绘制、放大镜、滚动截图与导出的组合根
//
// 坐标约定：所有图形数据统一用「物理像素」（与 xcap 返回一致）。
// 前端仅做交互绘制；导出时用同一套 draw 逻辑在离屏 Canvas 上合成，
// 再交给 Rust 落盘/写剪贴板。

const MIN_SHAPE_SIZE = 4; // 物理像素
const HANDLE_HIT = 12; // 控制点命中半径（物理像素；不再随 devicePixelRatio 缩放）
const DEFAULT_COLOR = "#cc0000";
let editorInput: ReturnType<typeof createEditorInputController>;
let mosaicCursor: ReturnType<typeof createMosaicCursor> | undefined;
let scrollPositioner: ReturnType<typeof createScrollCapturePositioner>;
let scrollController: ReturnType<typeof createScrollCaptureController>;
let screenshotLoadController: ReturnType<typeof createScreenshotLoadController>;
let editorUi: ReturnType<typeof createEditorUiController>;
let screenshotActions: ReturnType<typeof createScreenshotActionController>;
let screenshotBeauty: ReturnType<typeof createScreenshotBeauty>;

// ---------- 状态 ----------
let totalW = 0;
let totalH = 0;
let minX = 0;
let minY = 0;
let screens: LoadedScreenshotScreen[] = [];

const sizes = createAnnotationSizes();
const editorSession = createEditorSession({ color: DEFAULT_COLOR, strokeWidth: sizes.strokeWidth });

// ---------- 放大镜 ----------
let magnifierActive = true; // 读 config.magnifier_enabled，main() 里覆盖
let experimentalAutoScrollEnabled = false;
let copiedAt = -Infinity; // 最近一次复制色值的时间戳
let copyColorNoticeTimer: number | undefined;

// ---------- DOM 引用 ----------
function requiredElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing screenshot element: ${id}`);
  return element as T;
}
function requiredContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is unavailable");
  return context;
}
const root = requiredElement("screenshot-root");
const viewportBounds = createViewportBounds(root);
const coordinates = createScreenshotCoordinates({
  getViewport: viewportBounds.get,
  getBounds: () => ({ totalW, totalH }),
  getScreens: () => screens,
});
const { scale: physScale, toCssBox, rootBox: rootBoxCss, monitorBox: monitorBoxCss } = coordinates;
const canvas = requiredElement<HTMLCanvasElement>("overlay-canvas");
const ctx = requiredContext(canvas);
const uiLayer = requiredElement("ui-layer");
const lanSharePanel = createLanSharePanel({
  uiLayer,
  onCopy: copyText,
  onStop: stopLanShare,
});

// 工具栏
const toolbarUi = createToolbar({
  uiLayer,
  color: editorSession.color,
  getSize: () => sizes[sizeKind(editorSession.tool)],
  getTool: () => editorSession.tool,
  onToolChange: setTool,
  onOcr: () => void runOcr(),
  onReselect: () => {
    textInputUi.commit();
    editorSession.reset();
    screenshotBeauty.reset();
    setTool(null);
    render();
  },
  onCancel: () => void closeScreenshot(),
  onExport: (action) => void exportImage(action),
  onShare: () => void shareImage(),
  onBeautify: () => void screenshotBeauty.open(),
  onColorChange: (next) => {
    editorSession.color = next;
    toolbarUi.syncColor(editorSession.color);
  },
  onSizeChange: (next) => {
    sizes[sizeKind(editorSession.tool)] = next;
    editorSession.strokeWidth = sizes.strokeWidth;
    toolbarUi.syncSize();
    mosaicCursor?.refresh();
  },
});
const { toolbar, toolBtns } = toolbarUi;

function closePopups() {
  editorUi.closePopups();
}

function setTool(t: Tool | null) {
  textInputUi.commit();
  editorSession.tool = t;
  toolbarUi.syncSize();
  for (const [k, button] of toolBtns) button.classList.toggle("active", k === t);
  if (t !== null) {
    editorSession.selectedIndex = null;
    closePopups();
  }
  render();
}

// ---------- 文本输入 ----------
const textInputUi = createTextInputController({
  uiLayer,
  root,
  context: ctx,
  getCanvasSize: () => ({ width: totalW, height: totalH }),
  getStyle: () => ({
    color: editorSession.color,
    strokeWidth: sizes.strokeWidth,
    fontSize: sizes.fontSize,
  }),
  getScale: physScale,
  getPrompt: () => t("editor.textPrompt"),
  onCommit: (shape) => {
    editorSession.checkpoint();
    editorSession.shapes.push(shape);
  },
  onRender: render,
});
const textInput = textInputUi.element;

// 帮助框
const helpPanel = createHelpPanel(uiLayer);
const helpBox = helpPanel.element;

function updateHelpBox() {
  editorUi.updateHelp();
}
/** 截图窗打开瞬间的鼠标位置。初始时还没有 mousemove，也要把提示放在当前屏。 */
let initialCursorPos: Pt | null = null;

editorUi = createEditorUiController({
  root,
  toolbarUi,
  helpPanel,
  getSelection: () => editorSession.selection,
  getAnchor: () => editorInput?.getFrameState().lastMousePos ?? initialCursorPos,
  toCssBox,
  rootBox: rootBoxCss,
  monitorBox: monitorBoxCss,
  getColor: () => editorSession.color,
  getCopyColorHotkey: () => copyColorHotkey,
  getMagnifierActive: () => magnifierActive,
});
// 几何工具
function hitTestShapes(p: Pt): number | null {
  for (let i = editorSession.shapes.length - 1; i >= 0; i--) {
    if (isShapeHit(editorSession.shapes[i], p, 8 * physScale())) return i;
  }
  return null;
}

function hitHandle(p: Pt): { index: number; handle: number } | null {
  if (editorSession.selectedIndex == null) return null;
  const s = editorSession.shapes[editorSession.selectedIndex];
  if (!s) return null;
  const handles = shapeHandles(s);
  for (let i = 0; i < handles.length; i++) {
    if (Math.hypot(p.x - handles[i].x, p.y - handles[i].y) <= HANDLE_HIT) {
      return { index: editorSession.selectedIndex, handle: i };
    }
  }
  return null;
}

// 绘制
// 从多屏截图采样一块区域，绘制到目标矩形（用于马赛克/放大镜/导出/OCR）。
// 坐标系约定：src 侧（sx, sy）与 screens[] 一律是 **root-local 物理像素**；
// dst 侧（dx, dy, dw, dh）是目标 canvas 的坐标。两侧各自独立，不混用。
function screenSources() {
  return screens.map(({ img, x, y, w, h }) => ({ image: img, x, y, w, h }));
}

const magnifier = createMagnifierRenderer({
  getScreens: screenSources,
  getViewport: viewportBounds.get,
  getScale: physScale,
  translate: t,
  getCopyColorHotkey: () => copyColorHotkey,
  getCopiedAt: () => copiedAt,
  getTheme: () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
});
const magnifierOverlay = createMagnifierOverlay({ root, renderer: magnifier, getScale: physScale });
const magnifierVisibility = createMagnifierVisibility({
  getState: () => {
    const input = editorInput?.getFrameState();
    return {
      enabled: magnifierActive,
      scrollIdle: scroll.phase === "idle",
      textEditing: textInput.classList.contains("editing"),
      overUI: input?.overUI ?? false,
      point: input?.lastMousePos ?? null,
      selection: editorSession.selection,
      tool: editorSession.tool,
      dragMode: input?.dragMode ?? "none",
    };
  },
  onChange: render,
});
window.addEventListener("beforeunload", magnifierVisibility.dispose);
const selectionOverlay = createSelectionOverlay({ root, canvas, getViewport: viewportBounds.get });
const editorRenderer = createEditorCanvasRenderer({
  context: ctx,
  getScreens: screenSources,
  getScale: physScale,
  mosaicWidth: sizes.blockSize,
});
root.prepend(editorRenderer.background);
const editorPaint = createFrameUpdate(() => render());

screenshotBeauty = createScreenshotBeauty({
  getCaptureContext: () =>
    finishCaptureContext(
      screenshotLoadController.getCaptureId(),
      editorSession.selection,
      minX,
      minY,
    ),
  getDocument: () => editorSession.beauty,
  setDocument: (value, checkpoint = true) => {
    if (checkpoint) editorSession.checkpoint();
    editorSession.beauty = value;
  },
  compose: (preview = false) => {
    const selection = editorSession.selection;
    if (!selection) throw new Error(t("beautify.failed", { msg: t("shot.reselect") }));
    if (preview || editorSession.beauty.enabled) checkBeautySize(selection.w, selection.h);
    return selectionToCanvas({
      selection,
      screens: screenSources(),
      drawAnnotations: (target) => {
        for (const shape of editorSession.shapes) editorRenderer.drawShape(target, shape);
      },
    });
  },
  prepare: () => {
    textInputUi.commit();
    editorInput.reset();
    editorSession.currentShape = null;
  },
  t,
  changed: render,
  fail: (message) => showScreenshotNotice(message, "error"),
  setBusy: toolbarUi.setActionBusy,
});

screenshotActions = createScreenshotActionController({
  getCaptureContext: () =>
    finishCaptureContext(
      screenshotLoadController.getCaptureId(),
      editorSession.selection,
      minX,
      minY,
    ),
  chooseSavePath: chooseScreenshotSavePath,
  getOutputPng: screenshotBeauty.output,
  getSelection: () => editorSession.selection,
  getScreens: screenSources,
  getShapes: () => editorSession.shapes,
  drawShape: editorRenderer.drawShape,
  translate: t,
  setOcrBusy: (busy) => {
    toolbarUi.ocrButton.disabled = busy;
    const label = t(busy ? "shot.ocrRecognizing" : "shot.ocr");
    toolbarUi.ocrButton.title = label;
    toolbarUi.ocrButton.setAttribute("aria-label", label);
  },
  setActionBusy: toolbarUi.setActionBusy,
  showNotice: showScreenshotNotice,
  showLanShare: (info) => {
    const selection = editorSession.selection;
    if (!selection) return;
    lanSharePanel.show(info, (size) => placeScrollOverlay(toCssBox(selection), rootBoxCss(), size));
  },
});

function render() {
  toolbarUi.syncBeauty(editorSession.beauty.enabled);
  const input = editorInput?.getFrameState();
  mosaicCursor?.update(input?.overUI ? null : (input?.lastMousePos ?? null));
  editorRenderer.setVisible(!scrollActive());
  // 滚动截图进行中/已完成：只画「压暗 + 选区挖空 + 外框」，不画底图/标注/工具栏。
  // 选区挖空是硬要求——后端按屏幕像素捕获，覆盖窗在选区里必须完全透明。
  if (scrollActive()) {
    selectionOverlay.hide();
    magnifierOverlay.hide();
    renderScrollOverlay();
    scrollPositioner.position();
    return;
  }

  const selRect =
    input?.dragMode === "select" && input.dragStart && input.dragCur
      ? normRect(input.dragStart, input.dragCur)
      : editorSession.selection;
  editorRenderer.render({
    canvas,
    shapes: editorSession.shapes,
    currentShape: editorSession.currentShape,
    selectedIndex: editorSession.selectedIndex,
  });
  selectionOverlay.update(
    selRect,
    input?.hoverWin &&
      !editorSession.selection &&
      !editorSession.tool &&
      (input.dragMode === "none" || input.dragMode === "pending-win")
      ? input.hoverWin
      : null,
  );
  magnifierOverlay.update(magnifierVisibility.getPoint());

  editorUi.sync();

  // 滚动截图「待开始」态：选区一确定就把开始面板摆出来（拖拽过程中也跟着刷新）
  if (scroll.phase === "armed") syncScrollUi();
}

// 历史
function undo() {
  if (editorSession.undo()) render();
}

function redo() {
  if (editorSession.redo()) render();
}

// 鼠标交互

// 指针交互刻意与组合根隔离，方便单独测试与替换。
editorInput = createEditorInputController({
  root,
  getRootBounds: viewportBounds.get,
  canvas: root,
  getBounds: () => ({ totalW, totalH, minX, minY }),
  getScreens: () => screens,
  getSelection: () => editorSession.selection,
  setSelection: (next) => {
    editorSession.selection = next;
  },
  getTool: () => editorSession.tool,
  getStyle: () => ({
    color: editorSession.color,
    strokeWidth: editorSession.strokeWidth,
    mosaicWidth: sizes.blockSize,
    numberSize: sizes.numberSize,
  }),
  getShapes: () => editorSession.shapes,
  getSelectedIndex: () => editorSession.selectedIndex,
  setSelectedIndex: (next) => {
    editorSession.selectedIndex = next;
  },
  getCurrentShape: () => editorSession.currentShape,
  setCurrentShape: (next) => {
    editorSession.currentShape = next;
  },
  isTextEditing: () => textInput.classList.contains("editing"),
  showTextInput: (point) => textInputUi.show(point),
  isScrollActive: scrollActive,
  hitTestShapes,
  hitHandle,
  pickWindowAt,
  minShapeSize: MIN_SHAPE_SIZE,
  onCheckpoint: (snapshot) => editorSession.checkpoint(snapshot),
  render: () => editorPaint.push(undefined),
});

// 键盘
mosaicCursor = createMosaicCursor({
  surface: canvas,
  layer: uiLayer,
  trackPointer: false,
  getSize: () => editorSession.currentShape?.blockSize ?? sizes.blockSize,
  isEnabled: (point) => {
    const input = editorInput.getFrameState();
    const selection = editorSession.selection;
    return (
      document.body.classList.contains("ready") &&
      editorSession.tool === "mosaic" &&
      !scrollActive() &&
      !input.overUI &&
      input.dragMode === "none" &&
      !!selection &&
      point.x >= selection.x &&
      point.x <= selection.x + selection.w &&
      point.y >= selection.y &&
      point.y <= selection.y + selection.h
    );
  },
});

// 取色热键（读 config.hotkeys.copy_color，main() 里覆盖；与后端默认一致）
let copyColorHotkey = "Alt+C";

bindEditorShortcuts({
  isTextEditing: () => textInput.classList.contains("editing") || screenshotBeauty.isOpen(),
  getScrollPhase: () => scroll.phase,
  getSelection: () => editorSession.selection,
  onStopScroll: stopScrollCaptureNow,
  onDiscardAndClose: exitScrollMode,
  onFinishScroll: () => void finishScrollAction("clipboard"),
  onExitScroll: exitScrollMode,
  onStartScroll: () => void beginScrollCapture(),
  onClose: () => void closeScreenshot(),
  onExport: (action) => void exportImage(action),
  getCopyColorHotkey: () => copyColorHotkey,
  getColorPoint: () => {
    const input = editorInput.getFrameState();
    return magnifierActive && scroll.phase === "idle" && !input.overUI ? input.lastMousePos : null;
  },
  onCopyColor: (point) => {
    const hex = magnifier.colorAt(point.x, point.y);
    if (!hex) return;
    void copyText(hex);
    copiedAt = performance.now();
    render();
    if (!magnifierVisibility.getPoint()) showScreenshotNotice(t("shot.copied"), "success");
    if (copyColorNoticeTimer !== undefined) window.clearTimeout(copyColorNoticeTimer);
    copyColorNoticeTimer = window.setTimeout(() => {
      copyColorNoticeTimer = undefined;
      if (document.body.classList.contains("ready") && !scrollActive()) render();
    }, 1500);
  },
  onUndo: undo,
  onRedo: redo,
  onDelete: () => {
    if (editorSession.deleteSelected()) render();
  },
});

// 阻止浏览器默认右键菜单
window.addEventListener("contextmenu", (e) => e.preventDefault());

// 导出
async function exportImage(action: ScreenshotExportAction) {
  await screenshotActions.exportImage(action);
}

async function shareImage() {
  await screenshotActions.shareImage();
}

// OCR 识别：识别选区文字，并在查看器中打开同一张图
async function runOcr() {
  await screenshotActions.runOcr();
}

// 滚动截图（长截图）
//
// 交互：滚动截图专属热键 → 框选区域 → 浮动面板点「开始」→ 后端逐帧捕获拼接
//       → HUD 显示进度与缩略预览 → 完成后 复制 / 保存 / 在查看器中打开。
//
// 捕获期间的关键约束：
// - 选区内的画布必须**保持全透明**：覆盖窗是 transparent(true)，透明像素会透出真实窗口，
//   后端按屏幕像素捕获拿到的才是真内容（否则会把自己的 UI 截进长图里）。
// - 选区外框 / 压暗 / HUD 一律画在选区**之外**，边框还要画在选区边界外侧，
//   避免吃掉边界像素。
// - 后端若选用 SendInput 注入（资源管理器这类不吃滚轮消息的目标），会把覆盖窗临时设为
//   click-through（滚轮要落到底下的目标窗口），此时 Enter 完成并预览，Esc 取消。

const scrollSession = createScrollCaptureSession();
const scroll = scrollSession.state;

function scrollActive(): boolean {
  return scroll.phase === "capturing" || scroll.phase === "done";
}

// ---------- 开始面板 ----------
const scrollPanelUi = createScrollCaptureStartPanel({
  uiLayer,
  onStart: () => void beginScrollCapture(),
  onQuit: exitScrollMode,
  onModeChange: syncScrollUi,
});
const { panel: scrollPanel, manual: shManual } = scrollPanelUi;

// 自动滚动时，选区边缘显示绿色聚焦光晕；HUD 负责进度、结果和操作按钮。
const scrollHudUi = createScrollCaptureHud({
  uiLayer,
  onStop: () => stopScrollCaptureNow(),
  onCancel: exitScrollMode,
  onAction: (action) => void finishScrollAction(action),
  onLayout: () => scrollPositioner?.position(),
});
const { selectionGlow: scrollSelectionGlow, hud: scrollHud, notice: scrollNotice } = scrollHudUi;

scrollPositioner = createScrollCapturePositioner({
  getSelection: () => editorSession.selection,
  getCaptureRect: () => scroll.captureRect,
  toCssBox,
  rootBox: rootBoxCss,
  monitorBox: monitorBoxCss,
  panel: scrollPanel,
  hud: scrollHud,
  notice: scrollNotice,
  glow: scrollSelectionGlow,
  onHudOverlap: (next) => {
    scroll.hudOverlap = next;
  },
});

scrollController = createScrollCaptureController({
  session: scrollSession,
  panel: scrollPanelUi,
  hud: scrollHudUi,
  root,
  toolbar,
  helpBox,
  hideFloatingPanels,
  closePopups,
  getSelection: () => editorSession.selection,
  getBounds: () => ({ minX, minY }),
  experimentalAutoScrollEnabled: () => experimentalAutoScrollEnabled,
  translate: t,
  render,
  position: () => scrollPositioner.position(),
  showNotice: showScrollNotice,
  closeScreenshot,
});

screenshotLoadController = createScreenshotLoadController({
  setInitialSelection: (selection) => {
    editorSession.selection = selection;
  },
  root,
  canvas,
  resetSession: resetScreenshotSession,
  setBounds: (bounds) => {
    totalW = bounds.totalW;
    totalH = bounds.totalH;
    minX = bounds.minX;
    minY = bounds.minY;
  },
  setInitialCursor: async (cursor) => {
    initialCursorPos = cursor;
    await editorInput.initializeCursor(cursor);
  },
  setScreens: (next) => {
    screens = next;
  },
  render: () => {
    viewportBounds.invalidate();
    render();
  },
  restoreRunningScrollSession,
  logLoaded: logScreenshotLoaded,
});

/** 进入「待框选」态：清空选区与工具，让用户重新拉框 */
function enterScrollArm() {
  scrollSession.arm();
  editorSession.selection = null;
  editorSession.selectedIndex = null;
  setTool(null);
  closePopups();
  // 防御性清理：万一还有未提交的文字标注处于编辑态（正常路径由 blur 提交），
  // 进入新会话时不该把它带进来。
  textInput.classList.remove("editing");
  syncScrollUi();
  render();
}

/** 退出滚动截图：**直接关掉覆盖窗**，不再回落到普通截图模式。
 *
 *  滚动截图是一个独立的流程（专属热键进入、有自己的面板/HUD/结果态），把它和普通截图
 *  混在同一个状态机里会互相串味——用户实测反馈「退出滚动就跑到截图去了」。
 *  现在的语义很干脆：进滚动截图 = 进这个流程；退出 = 关掉。 */
function exitScrollMode() {
  void discardScrollCapture();
  scrollSession.reset();
  scrollSelectionGlow.classList.remove("capture-hidden");
  syncScrollUi();
  void closeScreenshot();
}

// 由开始面板（或 armed 态的 Enter）明确启动，避免用户来不及选择自动/手动模式。
async function beginScrollCapture() {
  await scrollController.begin();
}

function stopScrollCaptureNow() {
  scrollController.stop();
}

/** 结果落地（复制 / 保存 / 在查看器中打开）。
 *
 *  成功：给出明确的成功反馈（toast），而不是「窗口无声无息地消失」——用户需要确认
 *  图到底存到哪了。`save` 交给后端存到桌面并把路径 toast 出来，然后才关窗。
 *
 *  失败：**必须**把原因显示出来。结果态里开始面板是关着的，能显示信息的地方只有
 *  HUD，所以这里把消息写进 `scrollActionError` 并由 HUD 渲染（早期版本只写 `scrollError`，
 *  而那个字段只在 armed 态的面板上渲染 → 失败时界面毫无反应，看起来像点了个假按钮）。 */
async function finishScrollAction(action: "save" | "clipboard" | "open") {
  await scrollController.finish(action);
}

/** 覆盖窗里的一次性提示条（成功/失败）。
 *
 *  截图窗**没有**主窗口那套 toast —— 结果态的失败原因必须有地方显示，
 *  否则「保存失败」对用户来说就是一次无声的点击。 */
let scrollNoticeTimer: number | undefined;
function showScreenshotNotice(text: string, kind: "progress" | "success" | "error" | "info") {
  scrollNotice.textContent = text;
  scrollNotice.classList.toggle("err", kind === "error");
  scrollNotice.classList.toggle("progress", kind === "progress");
  scrollNotice.classList.toggle("success", kind === "success");
  scrollNotice.setAttribute("role", kind === "error" ? "alert" : "status");
  scrollNotice.classList.add("on");
  scrollPositioner.positionNotice();
  if (scrollNoticeTimer !== undefined) window.clearTimeout(scrollNoticeTimer);
  scrollNoticeTimer =
    kind === "progress"
      ? undefined
      : window.setTimeout(
          () => scrollNotice.classList.remove("on"),
          kind === "error" ? 6000 : 2200,
        );
}
function showScrollNotice(text: string, isError = false) {
  showScreenshotNotice(text, isError ? "error" : "info");
}
function clearScreenshotNotice() {
  if (scrollNoticeTimer !== undefined) window.clearTimeout(scrollNoticeTimer);
  scrollNoticeTimer = undefined;
  scrollNotice.classList.remove("on", "err", "progress", "success");
}

function syncScrollUi() {
  scrollController.syncUi();
}

/**
 * 捕获/完成态的画布：整屏压暗 → **挖空选区**（透明，透出真实窗口）→ 选区外框。
 * 采集进行中绝不绘制边框：即使它理论上压在捕获区外，混合 DPI/整屏选区的边界
 * 取整仍可能让一像素绿线被 BitBlt 带进结果。
 */
function renderScrollOverlay() {
  renderScrollCaptureOverlay({
    context: ctx,
    canvas,
    selection: editorSession.selection,
    captureRect: scroll.captureRect,
    phase: scroll.phase,
    progress: scroll.progress,
    error: scroll.error,
    scale: physScale(),
  });
}

/** 切换到滚动模式时收起普通截图的浮层。 */
function hideFloatingPanels() {
  lanSharePanel.hide();
}

// 事件绑定 + 初始化
root.addEventListener("mousedown", (event) => {
  if ((event.target as HTMLElement).closest(".ui-interactive, #text-input")) return;
  editorInput.onMouseDown(event);
});
window.addEventListener("mousemove", editorInput.onMouseMove);
window.addEventListener("mouseup", (event) => {
  editorInput.onMouseUp(event);
  if (event.button === 0) editorPaint.flush();
});
window.addEventListener("resize", () => {
  viewportBounds.invalidate();
  void screenshotLoadController.revalidate();
});

function resetScreenshotSession() {
  viewportBounds.invalidate();
  editorPaint.discard();
  editorRenderer.reset();
  selectionOverlay.hide();
  magnifierOverlay.reset();
  magnifierVisibility.reset();
  if (copyColorNoticeTimer !== undefined) window.clearTimeout(copyColorNoticeTimer);
  copyColorNoticeTimer = undefined;
  copiedAt = -Infinity;
  screenshotActions.reset();
  clearScreenshotNotice();
  root.querySelectorAll(":scope > img").forEach((element) => {
    element.remove();
  });
  editorSession.reset();
  screenshotBeauty.reset();
  for (const button of toolBtns.values()) button.classList.toggle("active", false);
  textInput.classList.remove("editing");
  lanSharePanel.hide();
  releaseScreenshotScreens(screens);
  screens = [];
  editorInput.reset();
  mosaicCursor?.reset();
  scrollSession.reset();
  shManual.checked = false;
  void discardScrollCapture();
  syncScrollUi();
}

function logScreenshotLoaded(data: {
  min_x: number;
  min_y: number;
  total_width: number;
  total_height: number;
  screens: unknown[];
  monitor_info: unknown;
}) {
  console.info(
    "[screenshot] bounds",
    data.min_x,
    data.min_y,
    data.total_width,
    data.total_height,
    "scale",
    physScale().toFixed(2),
    "screens",
    data.screens.length,
  );
  const viewport = root.getBoundingClientRect();
  console.info(
    "[screenshot] viewport:",
    JSON.stringify({
      totalW,
      totalH,
      minX: data.min_x,
      minY: data.min_y,
      rootW: +viewport.width.toFixed(1),
      rootH: +viewport.height.toFixed(1),
      rootLeft: +viewport.left.toFixed(1),
      rootTop: +viewport.top.toFixed(1),
      dpr: window.devicePixelRatio,
      physScale: +physScale().toFixed(4),
      canvasAttr: `${canvas.width}x${canvas.height}`,
      canvasCss: `${+canvas.getBoundingClientRect().width.toFixed(1)}x${+canvas.getBoundingClientRect().height.toFixed(1)}`,
      monitors: data.monitor_info,
    }),
  );
}

async function loadScreenshot() {
  return screenshotLoadController.load();
}

/** 后端会话仍在跑时，把前端切回捕获态并拉一次最新进度（事件之外的兜底查询）。
 *
 *  这同时是 `scroll_capture_progress` 这条命令存在的意义：进度事件在窗口关闭期间
 *  是**丢失**的，只有主动拉取才能把 HUD 立刻填上正确数字。 */
async function restoreRunningScrollSession() {
  try {
    if (!(await scrollCaptureRunning())) return;
    scrollSession.restore(await scrollCaptureProgress(), minX, minY);
    syncScrollUi();
    render();
  } catch {
    // 查不到就按普通截图处理，不影响主流程
  }
}

async function refreshConfig() {
  await refreshScreenshotConfig({
    setSelectionBorderAppearance: selectionOverlay.setAppearance,
    setMagnifierEnabled: (enabled) => {
      magnifierActive = enabled;
    },
    setExperimentalAutoScrollEnabled: (enabled) => {
      experimentalAutoScrollEnabled = enabled;
    },
    setLanguage: setLang,
    setCopyColorHotkey: (hotkey) => {
      copyColorHotkey = hotkey;
    },
    applyTheme,
    applyI18n: () => {
      applyI18n(document);
      toolbarUi.syncSize();
    },
    updateHelp: updateHelpBox,
  });
}

// 截图窗口 UI 主题：与主窗口一致，跟随 config.theme（dark / light / system），
// 由 screenshot.html 里 :root[data-theme] 变量驱动工具栏/弹窗/帮助框配色。
const themeController = createThemeController();
const applyTheme = themeController.set;
window.addEventListener("beforeunload", themeController.dispose);

function clearScreenshotState() {
  screenshotLoadController.cancel();
  document.body.classList.remove("ready");
  resetScreenshotSession();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function handleScrollProgress(progress: ScrollCaptureProgress) {
  if (scroll.phase !== "capturing") return;
  scrollSession.receiveProgress(progress, minX, minY);
  syncScrollUi();
  render();
}

function handleScrollHud({
  hidden,
  hud,
  glow,
}: {
  hidden: boolean;
  hud?: boolean;
  glow?: boolean;
}) {
  if (scroll.phase !== "capturing") return;
  if (hud !== false && scrollSession.receiveHudVisibility(!!hidden, true)) {
    scrollHud.classList.toggle("hud-hidden", !!hidden);
  }
  if (glow) scrollSelectionGlow.classList.toggle("capture-hidden", !!hidden);
}

function handleScrollDone(done: ScrollCaptureDone) {
  if (done.cancelled && (scroll.phase === "capturing" || scroll.phase === "done")) {
    exitScrollMode();
    return;
  }
  if (scroll.phase !== "capturing") return;
  scrollSession.receiveDone(done, performance.now());
  scrollHud.classList.remove("hud-hidden", "clickthrough");
  scrollSelectionGlow.classList.remove("capture-hidden");
  syncScrollUi();
  render();
}

async function main() {
  await startScreenshotLifecycle({
    refreshConfig,
    loadScreenshot,
    clearScreenshot: clearScreenshotState,
    applyScrollStartMode,
    onScrollProgress: handleScrollProgress,
    onScrollHud: handleScrollHud,
    onScrollDone: handleScrollDone,
  });
}

/**
 * 后端在唤起覆盖窗前记录了「这次是否滚动截图模式」（Alt+Shift+S 触发的）。
 * 取走即清（一次性），是则直接进入待框选态 —— 用户按一次热键就能开始框，
 * 不必先 Alt+S 再切模式（对齐 ShareX 的独立滚动截图热键）。
 */
async function applyScrollStartMode() {
  try {
    if (await takeScrollStartMode()) {
      // 专属热键进来的：覆盖窗就是为滚动截图而开，进来直接是待框选态
      enterScrollArm();
      syncScrollUi();
    }
  } catch {
    // 读不到就按普通截图处理
  }
}

void main();
