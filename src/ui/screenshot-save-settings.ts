import { copyText, getScreenshotSaveDirectory, type AppConfig } from "../api";

export function createScreenshotSaveSettings(options: {
  getConfig: () => AppConfig | null;
  save: (patch: Partial<AppConfig>) => Promise<boolean>;
  translate: (key: string, params?: Record<string, string | number>) => string;
  toast: (message: string, kind: "success" | "error") => void;
}) {
  const path = document.getElementById("screenshot-save-directory");
  if (!path) throw new Error("Missing screenshot save directory display");
  const start = document.getElementById("screenshot-save-path-start") as HTMLElement;
  const end = document.getElementById("screenshot-save-path-end") as HTMLElement;
  const defaultLabel = document.getElementById("screenshot-save-default") as HTMLElement;
  const copy = document.getElementById("copy-screenshot-directory") as HTMLButtonElement;
  const choose = document.getElementById("choose-screenshot-directory") as HTMLButtonElement;
  const reset = document.getElementById("reset-screenshot-directory") as HTMLButtonElement;
  let busy = false;
  let revision = 0;
  let resolvedPath = "";
  const showPath = (value: string, available: boolean) => {
    resolvedPath = available ? value : "";
    const separator = available ? Math.max(value.lastIndexOf("\\"), value.lastIndexOf("/")) : -1;
    start.textContent = value.slice(0, separator + 1);
    end.textContent = value.slice(separator + 1);
    path.title = value;
    path.setAttribute("aria-label", value);
    copy.disabled = !available;
  };
  const fillValues = (config: AppConfig) => {
    const current = ++revision;
    defaultLabel.hidden = !!config.screenshot_save_directory;
    defaultLabel.textContent = options.translate("settings.screenshotDirectoryDefault");
    if (config.screenshot_save_directory) {
      showPath(config.screenshot_save_directory, true);
    } else {
      showPath(options.translate("settings.screenshotDirectoryLoading"), false);
      void (async () => {
        try {
          const directory = await getScreenshotSaveDirectory();
          if (current === revision) showPath(directory, true);
        } catch {
          if (current === revision)
            showPath(options.translate("settings.screenshotDirectoryUnavailable"), false);
        }
      })();
    }
    choose.disabled = busy;
    reset.disabled = busy || !config.screenshot_save_directory;
  };
  copy.addEventListener("click", () => {
    if (!resolvedPath) return;
    void copyText(resolvedPath)
      .then(() => options.toast(options.translate("toast.copiedPath"), "success"))
      .catch((error) =>
        options.toast(options.translate("toast.copyFailed", { msg: String(error) }), "error"),
      );
  });
  const run = async (select: () => Promise<string | null | undefined>) => {
    if (busy) return;
    busy = true;
    choose.disabled = reset.disabled = true;
    try {
      const directory = await select();
      // undefined means dialog cancellation; null deliberately restores Desktop.
      if (directory !== undefined) await options.save({ screenshot_save_directory: directory });
    } catch (error) {
      options.toast(
        options.translate("settings.screenshotDirectoryFailed", { msg: String(error) }),
        "error",
      );
    } finally {
      busy = false;
      const config = options.getConfig();
      if (config) fillValues(config);
      else choose.disabled = reset.disabled = false;
    }
  };
  choose.addEventListener(
    "click",
    () =>
      void run(async () => {
        const { open } = await import("@tauri-apps/plugin-dialog");
        const selected = await open({
          title: options.translate("settings.screenshotDirectory"),
          directory: true,
          multiple: false,
          defaultPath: resolvedPath || undefined,
        });
        return typeof selected === "string" ? selected : undefined;
      }),
  );
  reset.addEventListener("click", () => void run(async () => null));
  return { fillValues };
}
