import { save } from "@tauri-apps/plugin-dialog";
import { getScreenshotSaveDirectory } from "../api";
import { t } from "../i18n";

export async function chooseScreenshotSavePath(): Promise<string | null> {
  const directory = await getScreenshotSaveDirectory();
  return save({
    title: t("shot.saveAs"),
    defaultPath: `${directory.replace(/[\\/]+$/, "")}/screenshot_${Date.now()}.png`,
    filters: [{ name: "PNG", extensions: ["png"] }],
  });
}
