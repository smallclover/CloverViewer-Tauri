import type { Tool } from "./geometry";
import type { ScreenshotExportAction } from "../api";
import { makeBtn } from "./icons";
import { t } from "../i18n";

export interface ToolbarOptions {
  uiLayer: HTMLElement;
  getTool: () => Tool | null;
  onToolChange: (tool: Tool | null) => void;
  onOcr: () => void;
  onExport: (action: ScreenshotExportAction) => void;
}

export interface ToolbarUi {
  toolbar: HTMLDivElement;
  toolBtns: Map<Tool, HTMLButtonElement>;
  ocrButton: HTMLButtonElement;
  setActionBusy(busy: boolean): void;
  syncTool(tool: Tool | null): void;
}

// 普通快截只保留高频标注；其余工具、颜色与尺寸留给图片编辑器。
const tools: { tool: Tool; icon: string; title: string }[] = [
  { tool: "rect", icon: "rect", title: "shot.rect" },
  { tool: "arrow", icon: "arrow", title: "shot.arrow" },
  { tool: "text", icon: "text", title: "shot.text" },
  { tool: "mosaic", icon: "mosaic", title: "shot.mosaic" },
];

function stopMouseDown(event: MouseEvent) {
  event.stopPropagation();
  event.preventDefault();
}

function actionButton(icon: string, title: string, onClick: () => void) {
  const button = makeBtn(icon, title);
  button.type = "button";
  button.setAttribute("aria-label", t(title));
  button.dataset.i18nAriaLabel = title;
  button.addEventListener("mousedown", stopMouseDown);
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    onClick();
  });
  return button;
}

export function createToolbar(options: ToolbarOptions): ToolbarUi {
  const toolbar = document.createElement("div");
  toolbar.className = "toolbar ui-interactive";
  toolbar.setAttribute("role", "toolbar");
  const toolBtns = new Map<Tool, HTMLButtonElement>();
  for (const { tool, icon, title } of tools) {
    const button = actionButton(icon, title, () =>
      options.onToolChange(options.getTool() === tool ? null : tool),
    );
    button.setAttribute("aria-pressed", "false");
    toolBtns.set(tool, button);
    toolbar.appendChild(button);
  }

  const divider = document.createElement("div");
  divider.className = "divider";
  toolbar.appendChild(divider);

  const ocr = actionButton("ocr", "shot.ocr", options.onOcr);
  const save = actionButton("save", "shot.save", () => options.onExport("save"));
  const copy = actionButton("copy", "shot.copy", () => options.onExport("clipboard"));
  copy.classList.add("primary");
  const copyLabel = document.createElement("span");
  copyLabel.className = "label";
  copyLabel.dataset.i18n = "shot.copyLabel";
  copyLabel.textContent = t("shot.copyLabel");
  copy.appendChild(copyLabel);
  toolbar.append(ocr, save, copy);
  options.uiLayer.appendChild(toolbar);

  return {
    toolbar,
    toolBtns,
    ocrButton: ocr,
    setActionBusy(busy) {
      for (const button of [ocr, save, copy]) button.disabled = busy;
    },
    syncTool(tool) {
      for (const [key, button] of toolBtns) {
        button.classList.toggle("active", key === tool);
        button.setAttribute("aria-pressed", String(key === tool));
      }
    },
  };
}
