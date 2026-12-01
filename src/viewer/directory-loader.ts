import type { ImageEntry } from "../api";

export function createDirectoryLoader(options: {
  load: (dir: string) => Promise<ImageEntry[]>;
  inspect: (path: string) => Promise<ImageEntry | null>;
  commit: (dir: string, entries: ImageEntry[], refresh: boolean) => void;
  showFile: (dir: string, entry: ImageEntry) => Promise<boolean>;
  addSiblings: (entries: ImageEntry[]) => void;
  onError: (error: unknown) => void;
}) {
  let revision = 0;
  let expanding = false;

  async function scan(dir: string, current: number, commit: (entries: ImageEntry[]) => void) {
    try {
      const entries = await options.load(dir);
      if (current !== revision) return false;
      commit(entries);
      return true;
    } catch (error) {
      if (current === revision) options.onError(error);
      return false;
    }
  }

  function load(dir: string, refresh: boolean) {
    expanding = false;
    return scan(dir, ++revision, (entries) => options.commit(dir, entries, refresh));
  }

  async function openPath(path: string) {
    const current = ++revision;
    expanding = false;
    try {
      const entry = await options.inspect(path);
      if (current !== revision) return false;
      if (!entry) return scan(path, current, (entries) => options.commit(path, entries, false));
      const dir = entry.path.replace(/[^\\/]+$/, "");
      const shown = await options.showFile(dir, entry);
      if (current !== revision) return false;
      expanding = true;
      void scan(dir, current, options.addSiblings);
      return shown;
    } catch (error) {
      if (current === revision) options.onError(error);
      return false;
    }
  }

  return {
    open: (dir: string) => load(dir, false),
    openPath,
    refresh: (dir: string) => load(dir, true),
    cancel() {
      if (!expanding) revision++;
    },
  };
}
