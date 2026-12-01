import type { Tool } from "./geometry";
import { createSelectControl } from "../ui/select-control";
import { editorIcon } from "./toolbar-icons";
import { createAnnotationSizes, SIZE_LABELS, SIZE_PRESETS, sizeKind } from "./annotation-style";

export type EditorTool = Tool | "select" | "crop";

interface ToolbarOptions {
  workspace: HTMLElement;
  translate: (key: string) => string;
  setTool: (tool: EditorTool) => void;
  rotate: () => void;
  deleteSelected: () => void;
  applyCrop: () => void;
  cancelCrop: () => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
  saveAs: () => void;
  overwrite: () => void;
  close: () => void;
  beautify?: () => void;
}

const TOOLS: [EditorTool, string][] = [
  ["crop", "editor.crop"],
  ["rect", "shot.rect"],
  ["circle", "shot.circle"],
  ["arrow", "shot.arrow"],
  ["pen", "shot.pen"],
  ["mosaic", "shot.mosaic"],
  ["text", "shot.text"],
  ["number", "shot.number"],
  ["highlight", "shot.highlight"],
  ["redact", "shot.redact"],
];

/** 底部编辑工具岛及其上下文控件；图片状态仍由控制器持有。 */
export function createEditorToolbar(options: ToolbarOptions) {
  const element = document.createElement("div");
  element.className = "image-editor-controls";
  const dock = document.createElement("div");
  dock.className = "image-editor-dock";
  const buttons = new Map<string, HTMLButtonElement>();
  const labels = new Map<HTMLElement, string>();
  let activeTool: EditorTool = "select";
  let hasSelection = false;
  const sizes = createAnnotationSizes();

  const translated = (tag: "span" | "strong", key: string) => {
    const node = document.createElement(tag);
    labels.set(node, key);
    return node;
  };
  const group = (name: string, key: string, parent = dock) => {
    const node = document.createElement("div");
    node.className = `image-editor-island image-editor-${name}`;
    node.setAttribute("role", "group");
    labels.set(node, key);
    parent.append(node);
    return node;
  };
  const button = (parent: HTMLElement, key: string, action: () => void, text = false) => {
    const node = document.createElement("button");
    node.type = "button";
    node.className = "image-editor-button";
    node.dataset.key = key;
    node.innerHTML = editorIcon(key);
    if (text) node.append(translated("span", key));
    node.addEventListener("click", action);
    buttons.set(key, node);
    parent.append(node);
    return node;
  };
  const divider = (parent: HTMLElement) => {
    const node = document.createElement("span");
    node.className = "image-editor-divider";
    parent.append(node);
  };

  const history = group("history", "editor.history");
  const undo = button(history, "editor.undo", options.undo);
  const redo = button(history, "editor.redo", options.redo);
  button(history, "editor.reset", options.reset);
  divider(history);
  button(history, "editor.cancel", options.close);
  const toolStack = document.createElement("div");
  toolStack.className = "image-editor-tool-stack";
  dock.append(toolStack);
  const context = document.createElement("div");
  context.className = "image-editor-context image-editor-island";
  toolStack.append(context);
  const tools = group("tools", "editor.tools", toolStack);
  tools.setAttribute("role", "toolbar");
  for (const [tool, key] of TOOLS) {
    if (tool === "rect") {
      button(tools, "editor.rotate", options.rotate).classList.add("image-editor-tool");
      divider(tools);
    }
    button(tools, key, () => options.setTool(activeTool === tool ? "select" : tool)).classList.add(
      "image-editor-tool",
    );
  }
  const zoomSlot = document.createElement("div");
  const beautify = button(tools, "beautify.title", () => options.beautify?.());
  beautify.classList.add("image-editor-tool");
  beautify.setAttribute("aria-controls", "image-beautify-inspector");
  beautify.setAttribute("aria-expanded", "false");
  zoomSlot.className = "image-editor-zoom-slot";
  dock.append(zoomSlot);

  const contextIntro = document.createElement("div");
  contextIntro.className = "image-editor-context-intro";
  const contextName = document.createElement("strong");
  contextName.className = "image-editor-context-name";
  const hint = document.createElement("span");
  hint.className = "image-editor-context-hint";
  contextIntro.append(contextName, hint);
  const cropping = document.createElement("div");
  cropping.className = "image-editor-context-fields";
  button(cropping, "editor.cancelCrop", options.cancelCrop, true);
  button(cropping, "editor.applyCrop", options.applyCrop, true).classList.add(
    "image-editor-crop-apply",
  );
  const selection = document.createElement("div");
  selection.className = "image-editor-context-fields";
  selection.hidden = true;
  const deleteAnnotation = button(
    selection,
    "editor.deleteAnnotation",
    options.deleteSelected,
    true,
  );
  const annotation = document.createElement("div");
  annotation.className = "image-editor-context-fields";
  const field = (parent: HTMLElement, key: string, control: HTMLElement) => {
    const label = document.createElement("label");
    label.className = "image-editor-field";
    const caption = translated("span", key);
    label.append(caption, control);
    parent.append(label);
    return { label, caption };
  };
  const color = document.createElement("input");
  color.type = "color";
  color.value = "#ff0000";
  color.className = "image-editor-color";
  const colorField = field(annotation, "shot.color", color).label;
  const width = document.createElement("select");
  width.className = "image-editor-select";
  width.addEventListener("change", () => {
    sizes[sizeKind(activeTool)] = Number(width.value);
  });
  const widthField = field(annotation, "shot.width", width);
  const widthCaption = widthField.caption;
  context.append(contextIntro, cropping, selection, annotation);
  element.append(dock);

  const saving = group("saving", "editor.saveOptions");
  const popup = document.createElement("div");
  popup.className = "image-editor-save-panel";
  popup.hidden = true;
  popup.id = "image-editor-save-panel";
  popup.setAttribute("role", "group");
  const saveOptions = button(
    saving,
    "editor.saveOptions",
    () => {
      if (!popup.hidden) {
        closePanels();
        return;
      }
      popup.hidden = false;
      saveOptions.setAttribute("aria-expanded", "true");
    },
    true,
  );
  saveOptions.classList.add("image-editor-save-primary");
  saveOptions.setAttribute("aria-controls", popup.id);
  saveOptions.setAttribute("aria-expanded", "false");
  popup.append(translated("strong", "editor.saveOptions"));
  const exportHint = document.createElement("p");
  exportHint.className = "image-editor-export-hint";
  labels.set(exportHint, "editor.exportHint");
  popup.append(exportHint);
  const format = document.createElement("select");
  format.className = "image-editor-select";
  for (const value of ["png", "jpeg", "webp"])
    format.append(new Option(value.toUpperCase(), value));
  field(popup, "editor.format", format);
  const outputScale = document.createElement("select");
  outputScale.className = "image-editor-select";
  for (const value of [100, 75, 50, 25]) outputScale.append(new Option(`${value}%`, String(value)));
  field(popup, "editor.scale", outputScale);
  const saveActions = document.createElement("div");
  saveActions.className = "image-editor-save-actions";
  const saveAction = (key: string, hintKey: string, action: () => void) => {
    const node = button(saveActions, key, () => {
      closePanels();
      action();
    });
    const text = document.createElement("span");
    text.className = "image-editor-save-action-text";
    const hint = translated("span", hintKey);
    hint.className = "image-editor-save-hint";
    text.append(translated("span", key), hint);
    node.append(text);
  };
  saveAction("editor.saveAs", "editor.saveAsHint", options.saveAs);
  saveAction("editor.overwrite", "editor.overwriteHint", options.overwrite);
  popup.append(saveActions);
  saving.append(popup);
  options.workspace.append(element);
  const selects = [width, format, outputScale].map(createSelectControl);

  function closePanels() {
    popup.hidden = true;
    saveOptions.setAttribute("aria-expanded", "false");
    for (const select of selects) select.close();
  }
  document.addEventListener("pointerdown", (event) => {
    if (popup.hidden || !(event.target instanceof Element)) return;
    if (!saving.contains(event.target) && !event.target.closest(".select-menu")) closePanels();
  });
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || popup.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    closePanels();
    saveOptions.focus();
  });

  const refreshSelection = () => {
    context.hidden = activeTool === "select" && !hasSelection;
    selection.hidden = activeTool !== "select" || !hasSelection;
    deleteAnnotation.disabled = selection.hidden;
  };
  const refreshContext = () => {
    refreshSelection();
    const rotate = buttons.get("editor.rotate");
    if (rotate) {
      rotate.disabled = activeTool === "crop";
      rotate.title = rotate.ariaLabel = options.translate(
        activeTool === "crop" ? "editor.finishCropFirst" : "editor.rotate",
      );
    }
    beautify.disabled = activeTool === "crop";
    const key = TOOLS.find(([tool]) => tool === activeTool)?.[1] ?? "editor.select";
    contextName.innerHTML = editorIcon(key);
    const name = document.createElement("span");
    name.textContent = options.translate(key);
    contextName.append(name);
    const hintKey =
      activeTool === "number"
        ? "shot.numberHint"
        : activeTool === "crop"
          ? "editor.cropHint"
          : "editor.selectHint";
    labels.set(hint, hintKey);
    hint.textContent = options.translate(hintKey);
    hint.hidden = activeTool !== "select" && activeTool !== "crop" && activeTool !== "number";
    cropping.hidden = activeTool !== "crop";
    annotation.hidden = activeTool === "select" || activeTool === "crop";
    colorField.hidden = activeTool === "mosaic";
    widthField.label.hidden = activeTool === "highlight" || activeTool === "redact";
    const kind = sizeKind(activeTool);
    const widthKey = SIZE_LABELS[kind];
    labels.set(widthCaption, widthKey);
    widthCaption.textContent = options.translate(widthKey);
    width.title = `${options.translate(widthKey)} · ${options.translate("editor.imageSizePixels")}`;
    width.ariaLabel = width.title;
    width.replaceChildren(
      ...SIZE_PRESETS[kind].map(
        (value) =>
          new Option(`${value} px`, String(value), value === sizes[kind], value === sizes[kind]),
      ),
    );
    selects[0].refresh();
  };
  const refreshTranslations = () => {
    for (const [key, node] of buttons) {
      node.title = options.translate(key);
      node.ariaLabel = node.title;
    }
    for (const [node, key] of labels) {
      if (node.getAttribute("role")) node.ariaLabel = options.translate(key);
      else node.textContent = options.translate(key);
    }
    for (const [node, key] of [
      [color, "shot.color"],
      [format, "editor.format"],
      [outputScale, "editor.scale"],
    ] as const) {
      node.title = options.translate(key);
      node.ariaLabel = node.title;
    }
    popup.ariaLabel = options.translate("editor.saveOptions");
    refreshContext();
    for (const select of selects) select.refresh();
  };
  const setActiveTool = (tool: EditorTool) => {
    closePanels();
    if (activeTool !== tool) hasSelection = false;
    activeTool = tool;
    for (const [candidate, key] of TOOLS) {
      const node = buttons.get(key);
      if (!node) continue;
      node.classList.toggle("active", candidate === tool);
      node.setAttribute("aria-pressed", String(candidate === tool));
    }
    refreshContext();
  };
  const updateLayout = () => {
    if (element.offsetHeight)
      options.workspace.style.setProperty(
        "--image-editor-bottom-space",
        `${element.offsetHeight + 36}px`,
      );
  };
  new ResizeObserver(updateLayout).observe(element);
  refreshTranslations();
  setActiveTool("select");
  return {
    element,
    zoomSlot,
    color,
    width,
    sizes,
    format,
    outputScale,
    setActiveTool,
    setSelection: (selected: boolean) => {
      hasSelection = selected;
      refreshSelection();
    },
    refreshTranslations,
    closePanels,
    updateLayout,
    resetSizes: () => {
      Object.assign(sizes, createAnnotationSizes());
      refreshContext();
    },
    refreshHistory: (canUndo: boolean, canRedo: boolean) => {
      undo.disabled = activeTool === "crop" || !canUndo;
      redo.disabled = activeTool === "crop" || !canRedo;
    },
    syncBeauty: (enabled: boolean) => {
      beautify.classList.toggle("has-beauty", enabled);
    },
    setBeautyOpen: (open: boolean) => {
      beautify.classList.toggle("active", open);
      beautify.setAttribute("aria-expanded", String(open));
    },
  };
}
