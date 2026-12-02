import type { Pt, Rect } from "./geometry";
import { placeSelectionOverlay } from "./overlay-layout";
import type { HelpPanel } from "./panels";
import type { ToolbarUi } from "./toolbar";

interface CssBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface EditorUiControllerOptions {
  root: HTMLElement;
  toolbarUi: Pick<ToolbarUi, "toolbar">;
  helpPanel: HelpPanel;
  getSelection: () => Rect | null;
  getAnchor: () => Pt | null;
  toCssBox: (rect: Rect) => CssBox;
  rootBox: () => CssBox;
  monitorBox: (anchor: Rect | null) => CssBox;
  getCopyColorHotkey: () => string;
  getMagnifierActive: () => boolean;
}

/** 统一调度编辑器专用的浮动 UI；画布渲染与编辑器状态都在其外。 */
export function createEditorUiController(options: EditorUiControllerOptions) {
  const { toolbarUi, helpPanel } = options;
  const { toolbar } = toolbarUi;
  const currentMonitor = () => {
    const selection = options.getSelection();
    const anchor = options.getAnchor();
    return options.monitorBox(
      selection ?? (anchor ? { x: anchor.x, y: anchor.y, w: 1, h: 1 } : null),
    );
  };
  let lastLayout: unknown[] = [];
  const updateHelp = () => {
    lastLayout = [];
    helpPanel.sync(options.getCopyColorHotkey(), options.getMagnifierActive());
  };

  const positionHelp = () => {
    if (toolbar.style.display === "none") {
      helpPanel.element.style.display = "none";
      helpPanel.element.style.transform = "";
      return;
    }
    const help = helpPanel.element;
    help.style.display = "grid";
    const monitor = currentMonitor();
    help.style.maxWidth = `${Math.max(1, monitor.w - 24)}px`;
    help.style.maxHeight = `${Math.max(1, monitor.h - 24)}px`;
    help.style.overflow = "auto";
    const width = help.offsetWidth;
    const height = help.offsetHeight;
    if (!width || !height) return;
    const left = monitor.x + 12;
    const top = monitor.y + monitor.h - height - 12;
    help.style.left = `${Math.round(left)}px`;
    help.style.top = `${Math.round(top)}px`;
    help.style.bottom = "auto";
    const root = options.root.getBoundingClientRect();
    const bounds = toolbar.getBoundingClientRect();
    const hit =
      bounds.left - root.left < left + width &&
      bounds.right - root.left > left &&
      bounds.top - root.top < top + height &&
      bounds.bottom - root.top > top;
    help.style.transform = hit
      ? `translateY(-${Math.min(Math.ceil(top + height - (bounds.top - root.top) + 8), Math.max(0, top - monitor.y - 12))}px)`
      : "";
  };

  const sync = () => {
    const selection = options.getSelection();
    const monitor = currentMonitor();
    const rootBox = options.rootBox();
    const layout = [
      selection?.x,
      selection?.y,
      selection?.w,
      selection?.h,
      monitor.x,
      monitor.y,
      monitor.w,
      monitor.h,
      rootBox.x,
      rootBox.y,
      rootBox.w,
      rootBox.h,
    ];
    if (
      layout.length === lastLayout.length &&
      layout.every((value, index) => value === lastLayout[index])
    )
      return;
    lastLayout = layout;
    if (selection) {
      toolbar.style.display = "flex";
      toolbar.style.maxWidth = `${Math.max(1, monitor.w - 16)}px`;
      toolbar.style.maxHeight = `${Math.max(1, monitor.h - 16)}px`;
      const point = placeSelectionOverlay(
        options.toCssBox(selection),
        monitor,
        { w: toolbar.offsetWidth || 360, h: toolbar.offsetHeight || 44 },
        "end",
      );
      toolbar.style.left = `${point.x}px`;
      toolbar.style.top = `${point.y}px`;
    } else toolbar.style.display = "none";
    positionHelp();
  };
  const observer = new ResizeObserver(() => {
    lastLayout = [];
    sync();
  });
  observer.observe(toolbar);
  observer.observe(helpPanel.element);
  observer.observe(options.root);

  return { updateHelp, sync };
}
