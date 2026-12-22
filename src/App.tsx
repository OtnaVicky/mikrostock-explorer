import { Suspense, lazy, useEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent, type MouseEvent as ReactMouseEvent } from "react";
import { AddressBar } from "./components/AddressBar";
import { CommandBar } from "./components/CommandBar";
import { Content } from "./components/Content";
import { ContextMenu, type CtxEntry } from "./components/ContextMenu";
import { DetailsPane } from "./components/DetailsPane";
import { NavPane } from "./components/NavPane";
import type { ExportOptions } from "./components/ExportDialog";
import type { TagRule } from "./components/TagRulesDialog";
import type { MappedDrive } from "./components/NetworkDriveDialog";
import type { UpdateState } from "./components/UpdateDialog";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { StatusBar } from "./components/StatusBar";
import { TitleBar } from "./components/TitleBar";
import { SplitPane } from "./components/SplitPane";
import type { Workspace } from "./components/WorkspacesDialog";
import { getView, type FolderView, type FsItem } from "./data";
import {
  HAS_FS,
  buildDirView,
  dirLoc,
  fetchDir,
fetchItemByPath,
fetchGlobalSearch,
fetchIndexSearch,
fetchByKind,
  fetchGalleryImages,
  fetchRecycleBin,
  fetchSearch,
  fetchZipEntries,
  fetchNetworkComputers,
  fetchNetworkShares,
  isComputerRootPath,
  isGoogleDrivePath,
  buildZipView,
  isZipLoc,
  zipChildrenOf,
  zipFlatItems,
  zipLoc,
  zipLocParts,
  composeMetaCsv,
  composeMetaJson,
  composeStockCsv,
  stockProfileById,
  keywordsFromName,
  titleFromName,
  parseMetaText,
  friendlyLabel,
  isImageItem,
  isVideoItem,
  kindMatches,
  matchesSearchDate,
  matchesSearchSize,
  lastSegment,
  locFor,
  mediaUrlForPath,
  parentDir,
  pathOfLoc,
  quickAccessItems,
  samePath,
  searchRootOf,
  setActiveSys,
  statRealPath,
  thisPcItems,
  titleOfLoc,
  type SysInfo,
} from "./fs";
import type { ConflictItem, CopyDecision } from "./fs";
import { groupOf, typeCategoryOf } from "./grouping";
import type { ExportRow, ImportPlan } from "./fs";
import { G, Icon, IconThemeProvider, type IconTheme } from "./icons";
import { TranslateContext } from "./i18n";
import { LANGUAGES, loadLang, saveLang, translate, type LangCode, type TranslateFn } from "./i18n";
import { fmtSize } from "./format";
import { LABELS, TAG_COLORS, type TagDef } from "./meta";
import { metaKeyOf, useMetaStore } from "./store";
import type { FolderOpts, GroupBy, SearchDate, SearchKind, SearchSize, SortKey, Theme, ViewMode } from "./types";
// Dialogs load on demand so the initial bundle stays small; they are only
// rendered while their open-state is set, inside one <Suspense> boundary.
const Preview = lazy(() => import("./components/Preview").then((m) => ({ default: m.Preview })));
const PropertiesDialog = lazy(() => import("./components/PropertiesDialog").then((m) => ({ default: m.PropertiesDialog })));
const ConflictDialog = lazy(() => import("./components/ConflictDialog").then((m) => ({ default: m.ConflictDialog })));
const FolderOptionsDialog = lazy(() => import("./components/FolderOptionsDialog").then((m) => ({ default: m.FolderOptionsDialog })));
const ShareDialog = lazy(() => import("./components/ShareDialog").then((m) => ({ default: m.ShareDialog })));
const ShortcutWizard = lazy(() => import("./components/ShortcutWizard").then((m) => ({ default: m.ShortcutWizard })));
const ExportDialog = lazy(() => import("./components/ExportDialog").then((m) => ({ default: m.ExportDialog })));
const ImportDialog = lazy(() => import("./components/ImportDialog").then((m) => ({ default: m.ImportDialog })));
const BatchRenameDialog = lazy(() => import("./components/BatchRenameDialog").then((m) => ({ default: m.BatchRenameDialog })));
const TagRulesDialog = lazy(() => import("./components/TagRulesDialog").then((m) => ({ default: m.TagRulesDialog })));
const NetworkDriveDialog = lazy(() => import("./components/NetworkDriveDialog").then((m) => ({ default: m.NetworkDriveDialog })));
const DuplicateDialog = lazy(() => import("./components/DuplicateDialog").then((m) => ({ default: m.DuplicateDialog })));
const UpdateDialog = lazy(() => import("./components/UpdateDialog").then((m) => ({ default: m.UpdateDialog })));
const TagDialog = lazy(() => import("./components/TagDialog").then((m) => ({ default: m.TagDialog })));
const TagManager = lazy(() => import("./components/TagManager").then((m) => ({ default: m.TagManager })));
const ChangelogDialog = lazy(() => import("./components/ChangelogDialog").then((m) => ({ default: m.ChangelogDialog })));
const CommandPalette = lazy(() => import("./components/CommandPalette").then((m) => ({ default: m.CommandPalette })));
const WorkspacesDialog = lazy(() => import("./components/WorkspacesDialog").then((m) => ({ default: m.WorkspacesDialog })));
const CustomizeDialog = lazy(() => import("./components/CustomizeDialog").then((m) => ({ default: m.CustomizeDialog })));
const SettingsDialog = lazy(() => import("./components/SettingsDialog").then((m) => ({ default: m.SettingsDialog })));

interface Tab {
  id: string;
  loc: string;
  hist: string[];
  hi: number;
  view: ViewMode;
  sortKey: SortKey;
  sortDir: 1 | -1;
  groupBy: GroupBy;
  searchKind: SearchKind;
  searchDate: SearchDate;
  searchSize: SearchSize;
  searchContent: boolean;
  focusId: string | null;
  sel: string[];
  search: string;
  pinned: boolean;
}

function makeTab(loc: string, base?: Tab): Tab {
  return {
    id: crypto.randomUUID(),
    loc,
    hist: [loc],
    hi: 0,
    view: base?.view ?? "medium",
    sortKey: base?.sortKey ?? "name",
    sortDir: base?.sortDir ?? 1,
    groupBy: base?.groupBy ?? "none",
    searchKind: base?.searchKind ?? "all",
    searchDate: base?.searchDate ?? "all",
    searchSize: base?.searchSize ?? "all",
    searchContent: base?.searchContent ?? false,
    focusId: base?.focusId ?? null,
    sel: [],
    search: "",
    pinned: false,
  };
}

interface Ctx {
  x: number;
  y: number;
  item?: FsItem;
  legacy?: boolean;
}

const DEFAULT_FOLDER_OPTS: FolderOpts = {
  hideExtensions: true,
  showHidden: false,
  docPreviews: true,
  recursiveSearch: true,
  startup: "Home",
  restoreSession: true,
};

/** Extensions Windows offers a Print verb for. */
const PRINTABLE_EXTS = new Set([
  "PDF", "TXT", "MD", "LOG", "RTF", "CSV",
  "DOC", "DOCX", "XLS", "XLSX", "PPT", "PPTX", "ODT", "ODS", "ODP",
  "JPG", "JPEG", "JPE", "PNG", "GIF", "BMP", "WEBP", "TIF", "TIFF",
]);
/** JPEGs rotate losslessly by updating the EXIF Orientation tag. */
const ROTATABLE_EXTS = new Set(["JPG", "JPEG", "JPE"]);

function loadFolderOpts(): FolderOpts {
  try {
    const raw = JSON.parse(localStorage.getItem("mse-fopt") || "null");
    return { ...DEFAULT_FOLDER_OPTS, ...(raw ?? {}) };
  } catch {
    return DEFAULT_FOLDER_OPTS;
  }
}

const INITIAL_FOLDER_OPTS = loadFolderOpts();

/** Initial loc/view inherited when this window was opened from another window. */
interface InitialParams {
  loc?: string;
  view?: ViewMode;
  sortKey?: SortKey;
  sortDir?: 1 | -1;
  groupBy?: GroupBy;
}

function loadInitialParams(): InitialParams {
  try {
    const q = new URLSearchParams(window.location.search);
    const view = q.get("view");
    const sortKey = q.get("sortKey");
    const sortDir = q.get("sortDir");
    const groupBy = q.get("groupBy");
    return {
      loc: q.get("loc") || undefined,
      view:
        view && ["small", "medium", "large", "xlarge", "list", "details", "tiles", "content"].includes(view)
          ? (view as ViewMode)
          : undefined,
      sortKey:
        sortKey && ["name", "date", "type", "size"].includes(sortKey)
          ? (sortKey as SortKey)
          : undefined,
      sortDir: sortDir === "-1" ? -1 : sortDir === "1" ? 1 : undefined,
      groupBy:
        groupBy && ["none", "name", "date", "type", "size"].includes(groupBy)
          ? (groupBy as GroupBy)
          : undefined,
    };
  } catch {
    return {};
  }
}

const INITIAL_PARAMS = loadInitialParams();

/* ---------------- per-folder view memory (Explorer parity) ---------------- */

interface FolderViewSettings {
  view: ViewMode;
  sortKey: SortKey;
  sortDir: 1 | -1;
  groupBy: GroupBy;
}

const FOLDER_VIEWS_KEY = "mse-folderviews";
const VIEW_MODES: ViewMode[] = ["small", "medium", "large", "xlarge", "list", "details", "tiles", "content"];
const SORT_KEYS: SortKey[] = ["name", "date", "type", "size"];
const GROUP_BYS: GroupBy[] = ["none", "name", "date", "type", "size"];

function isMemoryLoc(loc: string): boolean {
  return loc.startsWith("dir:") || loc.startsWith("zip:");
}

function loadAllFolderViews(): Record<string, FolderViewSettings> {
  try {
    const raw = JSON.parse(localStorage.getItem(FOLDER_VIEWS_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function folderViewOf(loc: string): Partial<FolderViewSettings> | null {
  if (!isMemoryLoc(loc)) return null;
  const rec = loadAllFolderViews()[loc] as Partial<FolderViewSettings> | undefined;
  if (!rec) return null;
  const out: Partial<FolderViewSettings> = {};
  if (rec.view && VIEW_MODES.includes(rec.view)) out.view = rec.view;
  if (rec.sortKey && SORT_KEYS.includes(rec.sortKey)) out.sortKey = rec.sortKey;
  if (rec.sortDir === 1 || rec.sortDir === -1) out.sortDir = rec.sortDir;
  if (rec.groupBy && GROUP_BYS.includes(rec.groupBy)) out.groupBy = rec.groupBy;
  return Object.keys(out).length ? out : null;
}

function saveFolderView(loc: string, settings: FolderViewSettings) {
  if (!isMemoryLoc(loc)) return;
  try {
    const all = loadAllFolderViews();
    all[loc] = settings;
    const keys = Object.keys(all);
    if (keys.length > 200) {
      for (const k of keys.slice(0, keys.length - 200)) delete all[k];
    }
    localStorage.setItem(FOLDER_VIEWS_KEY, JSON.stringify(all));
  } catch {}
}

/** Most recently modified files across the shell folders (Beranda → Terbaru). */
/**
 * One-time migration for the medium default view: drop the saved view from
 * per-folder memories (sort/groupBy are kept) and reset restored tabs to
 * "medium", so every icon display starts at Ikon sedang. Choices made after
 * this migration are saved again as usual.
 */
function migrateFolderViewDefaultOnce() {
  try {
    if (localStorage.getItem("mse-folderviews-default-medium") === "1") return;
    const all = loadAllFolderViews() as Record<string, Partial<FolderViewSettings>>;
    for (const loc of Object.keys(all)) {
      if (all[loc]) delete all[loc].view;
    }
    localStorage.setItem(FOLDER_VIEWS_KEY, JSON.stringify(all));
    const sessRaw = localStorage.getItem("mse-session");
    if (sessRaw) {
      const sess = JSON.parse(sessRaw);
      if (sess && Array.isArray(sess.tabs)) {
        sess.tabs = sess.tabs.map((t: Record<string, unknown>) => ({ ...t, view: "medium" }));
        localStorage.setItem("mse-session", JSON.stringify(sess));
      }
    }
    localStorage.setItem("mse-folderviews-default-medium", "1");
  } catch {}
}
migrateFolderViewDefaultOnce();

/* ---------------- session restore (tabs) ---------------- */

interface SavedTab {
  loc: string;
  view: ViewMode;
  sortKey: SortKey;
  sortDir: 1 | -1;
  groupBy: GroupBy;
  searchKind: SearchKind;
  searchDate?: SearchDate;
  searchSize?: SearchSize;
  searchContent?: boolean;
  hist: string[];
  hi: number;
  pinned?: boolean;
}

function loadSavedSession(): { tabs: SavedTab[]; activeIndex: number } | null {
  try {
    const raw = JSON.parse(localStorage.getItem("mse-session") || "null");
    if (!raw || !Array.isArray(raw.tabs) || !raw.tabs.length) return null;
    const tabs = (raw.tabs as SavedTab[]).filter((t) => t && typeof t.loc === "string" && t.loc);
    if (!tabs.length) return null;
    return {
      tabs: tabs.slice(0, 20),
      activeIndex: typeof raw.activeIndex === "number" ? raw.activeIndex : 0,
    };
  } catch {
    return null;
  }
}

function initialTabsState(): { tabs: Tab[]; activeId: string } {
  if (!INITIAL_PARAMS.loc && INITIAL_FOLDER_OPTS.restoreSession) {
    const saved = loadSavedSession();
    if (saved) {
      const tabs: Tab[] = saved.tabs.map((s) => {
        const hist =
          Array.isArray(s.hist) && s.hist.length
            ? s.hist.filter((x) => typeof x === "string")
            : [s.loc];
        const hi = Math.min(Math.max(0, s.hi ?? hist.length - 1), hist.length - 1);
        return {
          id: crypto.randomUUID(),
          loc: hist[hi],
          hist,
          hi,
          view: VIEW_MODES.includes(s.view) ? s.view : "medium",
          sortKey: SORT_KEYS.includes(s.sortKey) ? s.sortKey : "name",
          sortDir: s.sortDir === -1 ? -1 : 1,
          groupBy: GROUP_BYS.includes(s.groupBy) ? s.groupBy : "none",
          searchKind:
            (["all", "folder", "document", "image", "video", "music", "other"] as SearchKind[]).includes(
              s.searchKind,
            )
              ? s.searchKind
              : "all",
          searchDate:
            (["all", "today", "week", "month", "year"] as SearchDate[]).includes(s.searchDate as SearchDate)
              ? (s.searchDate as SearchDate)
              : "all",
          searchSize:
            (["all", "empty", "tiny", "small", "medium", "large"] as SearchSize[]).includes(
              s.searchSize as SearchSize,
            )
              ? (s.searchSize as SearchSize)
              : "all",
          searchContent: !!s.searchContent,
          focusId: null,
          sel: [],
          search: "",
          pinned: !!s.pinned,
        };
      });
      const ai = Math.min(Math.max(0, saved.activeIndex), tabs.length - 1);
      return { tabs, activeId: tabs[ai].id };
    }
  }
  const base = makeTab(INITIAL_PARAMS.loc ?? INITIAL_FOLDER_OPTS.startup, {
    view: INITIAL_PARAMS.view,
    sortKey: INITIAL_PARAMS.sortKey,
    sortDir: INITIAL_PARAMS.sortDir,
    groupBy: INITIAL_PARAMS.groupBy,
  } as Tab);
  const stored = folderViewOf(base.loc);
  const params: Partial<FolderViewSettings> = {};
  if (INITIAL_PARAMS.view) params.view = INITIAL_PARAMS.view;
  if (INITIAL_PARAMS.sortKey) params.sortKey = INITIAL_PARAMS.sortKey;
  if (INITIAL_PARAMS.sortDir) params.sortDir = INITIAL_PARAMS.sortDir;
  if (INITIAL_PARAMS.groupBy) params.groupBy = INITIAL_PARAMS.groupBy;
  const tab = stored ? { ...base, ...stored, ...params } : base;
  return { tabs: [tab], activeId: tab.id };
}

const INITIAL_TABS_STATE = initialTabsState();

async function loadRecent(sys: SysInfo, includeHidden = false): Promise<FsItem[]> {
  const dirs = [sys.folders.desktop, sys.folders.documents, sys.folders.downloads, sys.folders.pictures];
  const lists = await Promise.all(dirs.map((d) => fetchDir(d, includeHidden).catch(() => [] as FsItem[])));
  const files = lists.flat().filter((i) => i.kind === "file" || i.kind === "shortcut");
  files.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  return files.slice(0, 12).map((i) => ({
    ...i,
    path: friendlyLabel(parentDir(i.absPath ?? ""), sys),
  }));
}

const ACCENT_COLORS: Record<string, string> = {
  orange: "#e06a26",
  blue: "#0067c0",
  teal: "#0f7b6c",
  violet: "#6d4fc2",
  rose: "#c2185b",
  green: "#2e7d32",
};

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = localStorage.getItem("mse-theme");
    return stored === "dark" || stored === "darkgray" || stored === "system" ? stored : "light";
  });
  const [lang, setLangState] = useState<LangCode>(() => loadLang());
  const tr: TranslateFn = (key, vars) => translate(lang, key, vars);
  const changeLang = (code: LangCode) => {
    setLangState(code);
    saveLang(code);
  };
  const [showChangelog, setShowChangelog] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitSync, setSplitSync] = useState(true);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const hostRef = useRef<HTMLElement | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [pane2, setPane2] = useState<{ loc: string; view: ViewMode; sortKey: SortKey; sortDir: 1 | -1; groupBy: GroupBy }>({
    loc: "",
    view: "medium",
    sortKey: "name",
    sortDir: 1,
    groupBy: "none",
  });
  const [shelfPaths, setShelfPaths] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem("mse-shelf") || "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  });
  const [hiddenCmds, setHiddenCmds] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem("mse-hidden-cmds") || "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem("mse-shelf", JSON.stringify(shelfPaths));
  }, [shelfPaths]);
  useEffect(() => {
    localStorage.setItem("mse-hidden-cmds", JSON.stringify(hiddenCmds));
  }, [hiddenCmds]);

  const [workspaces, setWorkspaces] = useState<Workspace[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem("mse-workspaces") || "[]");
      return Array.isArray(v) ? v.filter((w) => w && typeof w.name === "string" && Array.isArray(w.locs)) : [];
    } catch {
      return [];
    }
  });
  const [showWorkspaces, setShowWorkspaces] = useState(false);
  useEffect(() => {
    localStorage.setItem("mse-workspaces", JSON.stringify(workspaces));
  }, [workspaces]);
  const applyWorkspace = (ws: Workspace) => {
    if (!ws.locs.length) return;
    const newTabs = ws.locs.map((l) => makeTab(l, active));
    setTabs(newTabs);
    setActiveId(newTabs[0].id);
    showToast(tr("toast_workspaceApplied", { name: ws.name }));
  };
  const saveWorkspace = (name: string) => {
    setWorkspaces((prev) => [...prev.filter((w) => w.name !== name), { name, locs: tabs.map((tb) => tb.loc) }]);
    showToast(tr("toast_workspaceSaved", { name }));
  };
  const deleteWorkspace = (name: string) => setWorkspaces((prev) => prev.filter((w) => w.name !== name));
  const [accent, setAccent] = useState<string>(() => localStorage.getItem("mse-accent2") || "");
  const [bg, setBg] = useState<string>(() => localStorage.getItem("mse-bg") || "default");
  const [palette, setPalette] = useState<string>(() => localStorage.getItem("mse-palette") || "rustyglass");
  const [uiScale, setUiScale] = useState<number>(() => {
    const v = parseFloat(localStorage.getItem("mse-scale") || "");
    return [0.8, 0.9, 1, 1.1, 1.25, 1.5].includes(v) ? v : 1;
  });
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false,
  );
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    const sync = () => setSystemDark(mq.matches);
    const onVis = () => {
      if (!document.hidden) sync();
    };
    mq.addEventListener("change", onChange);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  const resolvedTheme: "light" | "dark" | "darkgray" =
    theme === "system" ? (systemDark ? "dark" : "light") : theme;
  const [tabs, setTabs] = useState<Tab[]>(INITIAL_TABS_STATE.tabs);
  const [activeId, setActiveId] = useState(INITIAL_TABS_STATE.activeId);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const store = useMetaStore();
  const [panelOpen, setPanelOpen] = useState(() => localStorage.getItem("mse-details") !== "0");
  const [tagDialog, setTagDialog] = useState<{ tag?: TagDef } | null>(null);
  const [tagManager, setTagManager] = useState(false);
  const [sys, setSys] = useState<SysInfo | null>(null);
  const [dirCache, setDirCache] = useState<Record<string, FsItem[]>>({});
  const [zipEntries, setZipEntries] = useState<Record<string, ZipEntry[]>>({});

  /* ---------------- undo / redo (file operations) ---------------- */

  type UndoOp =
    | { k: "trash"; paths: string[] }
    | { k: "rename"; pairs: { src: string; name: string }[] }
    | { k: "restoreByOrig"; paths: string[] }
    | { k: "move"; items: { src: string; destDir: string }[] }
    | { k: "copy"; items: { src: string; destDir: string }[] };

  interface UndoEntry {
    label: string;
    undo: UndoOp[];
    redo: UndoOp[];
  }

  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoEntry[]>([]);
  const [defaultAppByExt, setDefaultAppByExt] = useState<
    Record<string, { name: string; progId?: string } | null>
  >({});
  const [appsByPath, setAppsByPath] = useState<Record<string, OpenWithAppEntry[]>>({});
  const [winrarExe, setWinrarExe] = useState<string | null>(null);
  const [winrarIcon, setWinrarIcon] = useState<string | null>(null);
  const [drivePinnedByPath, setDrivePinnedByPath] = useState<Record<string, boolean>>({});

  const pushUndo = (entry: UndoEntry) => {
    setUndoStack((s) => [...s.slice(-49), entry]);
    setRedoStack([]);
  };

  const normUndoKey = (p: string) =>
    `p:${p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()}`;

  const applyUndoOp = async (op: UndoOp) => {
    const api = window.winApi?.fs;
    if (!api) return;
    try {
      switch (op.k) {
        case "trash":
          await api.trash(op.paths);
          break;
        case "rename": {
          const dests = await api.renameMany(op.pairs);
          op.pairs.forEach((pr, i) => {
            if (dests[i]) store.renameKey(normUndoKey(pr.src), normUndoKey(dests[i]));
          });
          break;
        }
        case "restoreByOrig": {
          const bin = await api.listRecycleBin();
          const want = new Map(
            op.paths.map((p) => [p.replace(/\//g, "\\").toLowerCase(), p] as const),
          );
          const infos: string[] = [];
          const sorted = [...bin].sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
          for (const it of sorted) {
            if (!it.infoPath || !it.originalPath) continue;
            const key = it.originalPath.replace(/\//g, "\\").toLowerCase();
            if (want.has(key)) {
              infos.push(it.infoPath);
              want.delete(key);
            }
          }
          if (infos.length) await api.restoreRecycle(infos);
          break;
        }
        case "move":
          for (const it of op.items) await api.copyItems([it.src], it.destDir, "move");
          break;
        case "copy":
          for (const it of op.items) await api.copyItems([it.src], it.destDir, "copy");
          break;
      }
    } catch {
      /* best effort per op */
    }
  };

  const refreshAfterUndo = (ops: UndoOp[]) => {
    const dirs = new Set<string>();
    for (const op of ops) {
      if (op.k === "trash" || op.k === "restoreByOrig") {
        op.paths.forEach((p) => dirs.add(parentDir(p)));
      } else if (op.k === "rename") {
        op.pairs.forEach((pr) => dirs.add(parentDir(pr.src)));
      } else {
        op.items.forEach((it) => {
          dirs.add(it.destDir);
          dirs.add(parentDir(it.src));
        });
      }
    }
    invalidateLoc("RecycleBin");
    let reload = false;
    dirs.forEach((d) => {
      if (!d) return;
      const loc = dirLoc(d);
      if (loc === active.loc) reload = true;
      else invalidateLoc(loc);
    });
    if (reload) reloadCurrent();
  };

  const runUndo = async () => {
    const entry = undoStack[undoStack.length - 1];
    if (!entry) return;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, entry]);
    for (const op of entry.undo) await applyUndoOp(op);
    refreshAfterUndo(entry.undo);
    showToast(tr("toast_undo", { label: entry.label }));
  };

  const runRedo = async () => {
    const entry = redoStack[redoStack.length - 1];
    if (!entry) return;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, entry]);
    for (const op of entry.redo) await applyUndoOp(op);
    refreshAfterUndo(entry.redo);
    showToast(tr("toast_redo", { label: entry.label }));
  };
  const [loadingLoc, setLoadingLoc] = useState<string | null>(null);
  const [errorLoc, setErrorLoc] = useState<Record<string, string>>({});
  const [refreshTick, setRefreshTick] = useState(0);
  const [clipboard, setClipboard] = useState<{ paths: string[]; mode: "copy" | "cut" } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [dragPaths, setDragPaths] = useState<string[] | null>(null);
  const [dropLoc, setDropLoc] = useState<string | null>(null);
  const [pinned, setPinned] = useState<{ path: string; name: string; kind?: "folder" | "file" }[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("mse-pinned") || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [propsItems, setPropsItems] = useState<FsItem[] | null>(null);
  const [tabCtx, setTabCtx] = useState<{ x: number; y: number; id: string } | null>(null);
  const [searchFocusSignal, setSearchFocusSignal] = useState(0);
  const [conflictItems, setConflictItems] = useState<ConflictItem[] | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    resolve: (ok: boolean) => void;
  } | null>(null);
  const conflictResolverRef = useRef<((d: Record<string, CopyDecision> | null) => void) | null>(null);
  const [copyProgress, setCopyProgress] = useState<{
    opId: string;
    mode: string;
    current: string;
    done: number;
    total: number;
  } | null>(null);
  const [showProgress, setShowProgress] = useState(false);
  const [folderOpts, setFolderOpts] = useState<FolderOpts>(INITIAL_FOLDER_OPTS);
  const [showFolderOpts, setShowFolderOpts] = useState(false);
  const [shareItems, setShareItems] = useState<FsItem[] | null>(null);
  const [showShortcutWizard, setShowShortcutWizard] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [batchItems, setBatchItems] = useState<FsItem[] | null>(null);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [tagRules, setTagRules] = useState<TagRule[]>(() => {
    try {
      const raw = localStorage.getItem("mse-tag-rules");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [tagRulesAuto, setTagRulesAuto] = useState<boolean>(
    () => localStorage.getItem("mse-tag-rules-auto") !== "0",
  );
  const [showTagRules, setShowTagRules] = useState(false);
  const [showNetDrive, setShowNetDrive] = useState(false);
  const [mappedDrives, setMappedDrives] = useState<MappedDrive[]>([]);
  const [contentHits, setContentHits] = useState<ContentHit[]>([]);
  const [contentScanned, setContentScanned] = useState(0);
  const [contentLoading, setContentLoading] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem("mse-tag-rules", JSON.stringify(tagRules));
    } catch {}
  }, [tagRules]);
  useEffect(() => {
    try {
      localStorage.setItem("mse-tag-rules-auto", tagRulesAuto ? "1" : "0");
    } catch {}
  }, [tagRulesAuto]);
  const [iconTheme, setIconTheme] = useState<IconTheme>(() =>
    localStorage.getItem("mse-icon-theme") === "fill" ? "fill" : "stroke",
  );
  useEffect(() => {
    try {
      localStorage.setItem("mse-icon-theme", iconTheme);
    } catch {}
  }, [iconTheme]);
  const [updateState, setUpdateState] = useState<UpdateState | null>(null);
  const manualCheckRef = useRef(false);
  const closedTabsRef = useRef<{ loc: string; view: ViewMode; sortKey: SortKey; sortDir: 1 | -1; groupBy: GroupBy }[]>([]);

  const anchorRef = useRef<string | null>(null);
  const loadedTickRef = useRef<Record<string, number>>({});
  const typeBufRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const toastTimer = useRef<number | undefined>(undefined);
  const refreshTimer = useRef<number | undefined>(undefined);

  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];

  // Remember view settings per folder (restored on navigate/back/forward).
  useEffect(() => {
    saveFolderView(active.loc, {
      view: active.view,
      sortKey: active.sortKey,
      sortDir: active.sortDir,
      groupBy: active.groupBy,
    });
  }, [active.loc, active.view, active.sortKey, active.sortDir, active.groupBy]);

  // Persist tabs for session restore (primary window only; secondary windows
  // opened via "new window" carry an explicit loc param and must not clobber it).
  useEffect(() => {
    if (INITIAL_PARAMS.loc) return;
    const t = window.setTimeout(() => {
      try {
        if (!folderOpts.restoreSession) {
          localStorage.removeItem("mse-session");
          return;
        }
        const payload = {
          tabs: tabs.map((t) => ({
            loc: t.loc,
            view: t.view,
            sortKey: t.sortKey,
            sortDir: t.sortDir,
            groupBy: t.groupBy,
            searchKind: t.searchKind,
            searchDate: t.searchDate,
            searchSize: t.searchSize,
            searchContent: t.searchContent,
            hist: t.hist,
            hi: t.hi,
            pinned: t.pinned,
          })),
          activeIndex: Math.max(0, tabs.findIndex((t) => t.id === activeId)),
        };
        localStorage.setItem("mse-session", JSON.stringify(payload));
      } catch {}
    }, 400);
    return () => window.clearTimeout(t);
  }, [tabs, activeId, folderOpts.restoreSession]);

  // Prefetch installed "Open with" candidates + shell icons for the file whose
  // context menu is opening, so the flyout can render fully populated.
  useEffect(() => {
    const it = ctx?.item;
    const api = window.winApi?.fs;
    if (!it?.absPath || it.kind !== "file" || !api) return;
    const extKey = (it.ext ?? "").toUpperCase();
    if (extKey && !(extKey in defaultAppByExt)) {
      api
        .getDefaultApp(extKey)
        .then((r) => setDefaultAppByExt((m) => ({ ...m, [extKey]: r })))
        .catch(() => {});
    }
    if (!(it.absPath in appsByPath)) {
      const p = it.absPath;
      api
        .openWithApps(p)
        .then(async (r) => {
          const enriched = api.getFileIcon
            ? await Promise.all(
                r.map(async (a) => {
                  if (!a.icon) return a;
                  try {
                    const iconPath = await api.getFileIcon!(a.icon);
                    return { ...a, iconUrl: iconPath ? mediaUrlForPath(iconPath) : undefined };
                  } catch {
                    return a;
                  }
                }),
              )
            : r;
          setAppsByPath((m) => ({ ...m, [p]: enriched }));
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx?.item?.id]);

  // Detect optional shell integrations (WinRAR context menu).
  useEffect(() => {
    const api = window.winApi?.fs;
    if (!api?.getArchiveTools) return;
    let cancelled = false;
    api
      .getArchiveTools()
      .then((r) => {
        if (cancelled) return;
        setWinrarExe(r?.winrar ?? null);
        if (r?.winrar && api.getFileIcon) {
          api
            .getFileIcon(r.winrar)
            .then((iconPath) => {
              if (!cancelled && iconPath) setWinrarIcon(mediaUrlForPath(iconPath));
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Prefetch Google Drive offline/pinned state for the context-menu item.
  useEffect(() => {
    const it = ctx?.item;
    const api = window.winApi?.fs;
    if (!it?.absPath || !api?.isDrivePinned || !isGoogleDrivePath(it.absPath, sys)) return;
    if (it.absPath in drivePinnedByPath) return;
    const p = it.absPath;
    api
      .isDrivePinned(p)
      .then((v) => setDrivePinnedByPath((m) => ({ ...m, [p]: v })))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx?.item?.id]);
  const kindTitle = (l: string): string => {
    switch (l) {
      case "KindPictures":
        return tr("kind_pictures");
      case "KindDocuments":
        return tr("kind_documents");
      case "KindVideos":
        return tr("kind_videos");
      case "KindMusic":
        return tr("kind_music");
      case "KindArchives":
        return tr("kind_archives");
      default:
        return l;
    }
  };
  const kindDef = (l: string): { dirs: string[]; exts: string[] } | null => {
    if (!sys) return null;
    switch (l) {
      case "KindPictures":
        return { dirs: [sys.folders.pictures], exts: ["jpg", "jpeg", "png", "gif", "webp", "bmp", "avif", "svg", "tif", "tiff", "heic"] };
      case "KindDocuments":
        return { dirs: [sys.folders.documents, sys.folders.desktop], exts: ["doc", "docx", "xls", "xlsx", "ppt", "pptx", "pdf", "txt", "md", "csv", "rtf", "odt", "ods", "odp"] };
      case "KindVideos":
        return { dirs: [sys.folders.videos], exts: ["mp4", "mkv", "webm", "mov", "avi", "wmv", "m4v"] };
      case "KindMusic":
        return { dirs: [sys.folders.music], exts: ["mp3", "wav", "flac", "ogg", "m4a", "aac", "opus"] };
      case "KindArchives":
        return { dirs: [sys.folders.downloads, sys.folders.documents, sys.folders.desktop], exts: ["zip", "rar", "7z", "tar", "gz", "bz2", "xz"] };
      default:
        return null;
    }
  };
  const sidebarTagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [k, m] of Object.entries(store.meta)) {
      if (!k.startsWith("p:")) continue;
      for (const tid of m.tags) counts[tid] = (counts[tid] ?? 0) + 1;
    }
    return counts;
  }, [store.meta]);

  const viewData: FolderView = useMemo(() => {
    const loc = active.loc;
    if (!HAS_FS || !sys) {
      if (loc === "Shelf") return { ...getView(loc), title: tr("nav_shelf") };
      if (loc === "GlobalSearch") return { ...getView(loc), title: tr("search_global") };
      if (loc.startsWith("Kind")) return { ...getView(loc), title: kindTitle(loc) };
      if (loc.startsWith("tag:")) return { ...getView(loc), title: store.tags.find((tg) => tg.id === loc.slice(4))?.name ?? loc };
      if (loc.startsWith("usage:")) return { ...getView(loc), title: tr("diskUsage_title", { name: loc.slice(6).split(/[\\/]/).filter(Boolean).pop() ?? loc.slice(6) }) };
      return getView(loc);
    }
    const searching = active.search.trim().length > 0 && folderOpts.recursiveSearch;
    const p = pathOfLoc(loc);
    if (p) {
      return buildDirView(
        p,
        sys,
        searching ? dirCache[`search:${loc}`] ?? [] : dirCache[loc] ?? [],
      );
    }
    if (isZipLoc(loc)) {
      const parts = zipLocParts(loc);
      if (parts) {
        const all = zipEntries[parts.zipPath] ?? [];
        const items = searching ? zipFlatItems(all, parts.zipPath) : (dirCache[loc] ?? []);
        return buildZipView(parts.zipPath, parts.inner, sys, items);
      }
    }
    if (loc === "Home") {
      if (searching) {
        return { ...getView("Home"), kind: "folder", items: dirCache[`search:${loc}`] ?? [] };
      }
      const pinnedItems: FsItem[] = pinned.flatMap((p) => {
        if (Object.values(sys.folders).some((f) => samePath(f, p.path))) return [];
        const isFile = p.kind === "file";
        return [
          {
            id: `pin:${p.path}`,
            name: p.name,
            kind: isFile ? ("file" as const) : ("folder" as const),
            type: isFile ? tr("type_file") : tr("type_folderFile"),
            ext: isFile ? p.name.split(".").pop()?.toUpperCase() : undefined,
            absPath: p.path,
            target: isFile ? undefined : dirLoc(p.path),
          },
        ];
      });
      return {
        ...getView("Home"),
        items: [...quickAccessItems(sys), ...pinnedItems, ...(dirCache["Home"] ?? [])],
      };
    }
    if (loc === "Gallery") {
      if (searching) {
        return { ...getView("Gallery"), kind: "folder", items: dirCache[`search:${loc}`] ?? [] };
      }
      return { ...getView("Gallery"), items: dirCache["Gallery"] ?? [] };
    }
    if (loc === "This PC") {
      if (searching) {
        return { ...getView("This PC"), kind: "folder", items: dirCache[`search:${loc}`] ?? [] };
      }
      return { ...getView("This PC"), items: thisPcItems(sys) };
    }
    if (loc === "Network") {
      return {
        key: "Network",
        title: "Jaringan",
        kind: "network" as const,
        crumbs: [{ label: "Jaringan", key: "Network" }],
        items: dirCache["Network"] ?? [],
      };
    }
    if (loc === "RecycleBin") {
      return { ...getView("RecycleBin"), items: dirCache["RecycleBin"] ?? [] };
    }
    if (loc === "Shelf") {
      return { ...getView("Shelf"), items: dirCache["Shelf"] ?? [], title: tr("nav_shelf") };
    }
    if (loc === "GlobalSearch") {
      return { ...getView("GlobalSearch"), items: dirCache["GlobalSearch"] ?? [], title: tr("search_global") };
    }
    if (loc.startsWith("Kind")) {
      return { ...getView(loc), items: dirCache[loc] ?? [], title: kindTitle(loc) };
    }
    if (loc.startsWith("tag:")) {
      const tg = store.tags.find((t) => t.id === loc.slice(4));
      return {
        key: loc,
        title: tg?.name ?? loc,
        kind: "folder" as const,
        crumbs: [{ label: tg?.name ?? loc, key: loc }],
        items: dirCache[loc] ?? [],
      };
    }
    if (loc.startsWith("usage:")) {
      const nm = loc.slice(6).split(/[\\/]/).filter(Boolean).pop() ?? loc.slice(6);
      return {
        key: loc,
        title: tr("diskUsage_title", { name: nm }),
        kind: "folder" as const,
        crumbs: [{ label: nm, key: loc }],
        items: dirCache[loc] ?? [],
      };
    }
    return getView(loc);
  }, [active.loc, sys, dirCache, pinned, active.search, folderOpts, zipEntries, lang]);

  const getMetaFor = (item: FsItem) => store.get(metaKeyOf(item, active.loc));

  const tagRuleMatches = (rule: TagRule, item: FsItem): boolean => {
    const pattern = rule.pattern.trim();
    if (!pattern) return false;
    if (rule.kind === "contains") return item.name.toLowerCase().includes(pattern.toLowerCase());
    if (rule.kind === "ext") {
      if (item.kind === "folder" || item.kind === "drive") return false;
      const exts = pattern
        .split(",")
        .map((s) => s.trim().replace(/^\./, "").toLowerCase())
        .filter(Boolean);
      return !!item.ext && exts.includes(item.ext.toLowerCase());
    }
    try {
      return new RegExp(pattern, "i").test(item.name);
    } catch {
      return false;
    }
  };

  /** Adds tags per enabled rules to real-path items; returns touched file count. */
  const applyTagRulesTo = (list: FsItem[], loc: string): number => {
    const enabled = tagRules.filter((r) => r.enabled && store.tags.some((t) => t.id === r.tagId));
    if (!enabled.length) return 0;
    let touched = 0;
    for (const item of list) {
      if (!item.absPath) continue;
      const hits = enabled.filter((r) => tagRuleMatches(r, item));
      if (!hits.length) continue;
      const key = metaKeyOf(item, loc);
      const existing = store.get(key);
      // Tags are single-select: an already-tagged item keeps its current tag.
      if (existing?.tags?.length) continue;
      store.applyMeta(key, { tags: [hits[0].tagId] });
      touched++;
    }
    return touched;
  };

  const tagRuleSigRef = useRef("");
  useEffect(() => {
    if (!tagRulesAuto || !tagRules.some((r) => r.enabled)) return;
    if (isZipLoc(active.loc)) return;
    const list = viewData.items;
    if (!list.length) return;
    const sig = `${active.loc}|${tagRules
      .map((r) => `${r.id}:${r.kind}:${r.pattern}:${r.tagId}:${r.enabled ? 1 : 0}`)
      .join(";")}|${list.map((i) => i.absPath ?? i.id).join(",")}`;
    if (tagRuleSigRef.current === sig) return;
    tagRuleSigRef.current = sig;
    const n = applyTagRulesTo(list, active.loc);
    if (n > 0) showToast(tr("toast_tagRulesAdded", { count: n }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active.loc, viewData, tagRules, tagRulesAuto]);

  const query = active.search.trim().toLowerCase();
  const filtered = !query
    ? viewData.items
    : viewData.items
        .filter((item) => kindMatches(item, active.searchKind))
        .filter((item) => matchesSearchDate(item, active.searchDate))
        .filter((item) => matchesSearchSize(item, active.searchSize))
        .filter((item) => {
        const meta = getMetaFor(item);
        const tagText = meta.tags.map((id) => store.tags.find((t) => t.id === id)?.name ?? "").join(" ");
        const labelText = meta.labels.map((id) => LABELS.find((l) => l.id === id)?.name ?? "").join(" ");
        if (query.startsWith("#")) {
          const needle = query.slice(1);
          return meta.tags.some((id) => {
            const tag = store.tags.find((t) => t.id === id);
            return id.startsWith(needle) || (tag?.name.toLowerCase().startsWith(needle) ?? false);
          });
        }
        if (query.startsWith("@")) {
          const needle = query.slice(1);
          return meta.labels.some((id) => {
            const label = LABELS.find((l) => l.id === id);
            return (
              (label?.name.toLowerCase().startsWith(needle) ?? false) || label?.short.toLowerCase() === needle
            );
          });
        }
        return [item.name, item.type ?? "", meta.comment, tagText, labelText]
          .join(" ")
          .toLowerCase()
          .includes(query);
      });

  const sortedItems = [...filtered].sort((a, b) => {
    if (active.groupBy !== "none") {
      const ga = groupOf(a, active.groupBy);
      const gb = groupOf(b, active.groupBy);
      let primary = ga.ord - gb.ord;
      if (primary === 0 && ga.label !== gb.label) primary = ga.label.localeCompare(gb.label, "id");
      if (primary !== 0) return primary;
    }
    let result = 0;
    switch (active.sortKey) {
      case "name":
        result = a.name.localeCompare(b.name, "id", { numeric: true, sensitivity: "base" });
        break;
      case "date":
        result = (a.ts ?? 0) - (b.ts ?? 0);
        break;
      case "type": {
        const ca = typeCategoryOf(a);
        const cb = typeCategoryOf(b);
        result =
          ca.rank - cb.rank ||
          (a.ext ?? "").localeCompare(b.ext ?? "", "id") ||
          a.name.localeCompare(b.name, "id", { numeric: true, sensitivity: "base" });
        break;
      }
      case "size":
        result = (a.bytes ?? 0) - (b.bytes ?? 0);
        break;
    }
    if (active.sortKey !== "type") {
      // Windows-style: folders first when ascending (all files last), reversed when descending.
      const fa = a.kind === "folder" || a.kind === "drive" ? 0 : 1;
      const fb = b.kind === "folder" || b.kind === "drive" ? 0 : 1;
      if (fa !== fb) result = fa - fb;
    }
    return result * active.sortDir;
  });

  const selected = new Set(active.sel);
  const selectedItems = sortedItems.filter((item) => selected.has(item.id));
  const selectedKeys = selectedItems.map((item) => metaKeyOf(item, active.loc));
  const selectedMetas = selectedKeys.map((key) => store.get(key));
  const selectedTagIds = store.tags
    .filter((tag) => selectedMetas.length > 0 && selectedMetas.every((m) => m.tags.includes(tag.id)))
    .map((tag) => tag.id);
  const selectedLabelIds = LABELS.filter(
    (label) => selectedMetas.length > 0 && selectedMetas.every((m) => m.labels.includes(label.id)),
  ).map((label) => label.id);

  const selectedSize =
    selectedItems.length > 0 &&
    selectedItems.every(
      (i) => (i.kind === "file" || i.kind === "shortcut") && typeof i.bytes === "number",
    )
      ? fmtSize(selectedItems.reduce((a, i) => a + (i.bytes ?? 0), 0))
      : null;

  const historyItems = active.hist
    .slice(0, active.hi)
    .map((loc, i) => ({ title: titleOfLoc(loc, sys), index: i }))
    .reverse();

  useEffect(() => {
    localStorage.setItem("mse-details", panelOpen ? "1" : "0");
  }, [panelOpen]);

  useEffect(() => {
    localStorage.setItem("mse-pinned", JSON.stringify(pinned));
  }, [pinned]);

  useEffect(() => {
    localStorage.setItem("mse-fopt", JSON.stringify(folderOpts));
  }, [folderOpts]);

  useEffect(() => {
    const unsub = window.winApi?.onCopyProgress?.((p) => setCopyProgress(p));
    return () => unsub?.();
  }, []);

  useEffect(() => {
    const api = window.winApi;
    if (!api?.onOpenPath) return;
    const unsub = api.onOpenPath((p) => {
      if (p) void navigateFromText(p);
    });
    const initOpen = (api.initialArgs ?? []).find((a) => a.startsWith("--mse-open="));
    if (initOpen) {
      const p = decodeURIComponent(initOpen.slice("--mse-open=".length));
      if (p) void navigateFromText(p);
    } else if ((api.initialArgs ?? []).includes("--mse-customize")) {
      setTagManager(true);
    }
    return () => unsub?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const api = window.winApi;
    if (!api?.onUpdateEvent) return;
    const offs = [
      api.onUpdateEvent("available", (p) => {
        manualCheckRef.current = false;
        setUpdateState({
          kind: "available",
          version: p.version ?? "",
          releaseNotes: p.releaseNotes ?? "",
        });
      }),
      api.onUpdateEvent("notAvailable", () => {
        if (manualCheckRef.current) {
          manualCheckRef.current = false;
          showToast(tr("toast_updateLatest"));
        }
      }),
      api.onUpdateEvent("progress", (p) =>
        setUpdateState({
          kind: "downloading",
          percent: p.percent ?? 0,
          transferred: p.transferred ?? 0,
          total: p.total ?? 0,
          bytesPerSecond: p.bytesPerSecond ?? 0,
        }),
      ),
      api.onUpdateEvent("downloaded", () => setUpdateState({ kind: "ready" })),
      api.onUpdateEvent("cancelled", () => {
        setUpdateState(null);
        showToast(tr("toast_updateCancelled"));
      }),
      api.onUpdateEvent("error", () => {
        if (manualCheckRef.current) {
          manualCheckRef.current = false;
          showToast(tr("toast_updateCheckFailed"));
        }
      }),
    ];
    return () => offs.forEach((f) => f?.());
  }, []);

  const refreshSys = () => {
    window.winApi?.fs
      ?.systemInfo()
      .then((info) => {
        setActiveSys(info);
        setSys(info);
      })
      .catch(() => {
        /* stay in dummy mode */
      });
  };

  const refreshMappedDrives = async (): Promise<MappedDrive[]> => {
    try {
      const m = (await window.winApi?.fs?.listMappedDrives()) ?? [];
      setMappedDrives(m);
      return m;
    } catch {
      return [];
    }
  };

  // Load real shell folders + drives from the main process (Electron only).
  useEffect(() => {
    if (!HAS_FS) return;
    refreshSys();
    void refreshMappedDrives();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lazily load real directory contents (cached per location until refreshed).
  useEffect(() => {
    if (!HAS_FS || !sys) return;
    const loc = active.loc;
    const p = pathOfLoc(loc);
    const isHome = loc === "Home";
    const isGallery = loc === "Gallery";
    const isRecycle = loc === "RecycleBin";
    const isShelf = loc === "Shelf";
    const isKind = loc.startsWith("Kind");
    const isTagLoc = loc.startsWith("tag:");
    const isUsage = loc.startsWith("usage:");
    const isNetwork = loc === "Network";
    const zipParts = isZipLoc(loc) ? zipLocParts(loc) : null;
    const compRoot = p && isComputerRootPath(p) ? p : null;
    if (!p && !isHome && !isGallery && !isRecycle && !isShelf && !isKind && !isTagLoc && !isUsage && !zipParts && !isNetwork) return;
    if (loadedTickRef.current[loc] === refreshTick) return;
    let cancelled = false;
    setLoadingLoc(loc);
    (async () => {
      try {
        let items: FsItem[];
        if (zipParts) {
          let entries = zipEntries[zipParts.zipPath];
          if (!entries) {
            entries = await fetchZipEntries(zipParts.zipPath);
            if (cancelled) return;
            setZipEntries((c) => ({ ...c, [zipParts.zipPath]: entries }));
          }
          items = zipChildrenOf(entries, zipParts.zipPath, zipParts.inner);
        } else if (compRoot) {
          items = await fetchNetworkShares(compRoot);
        } else if (isNetwork) {
          items = await fetchNetworkComputers();
        } else if (p) items = await fetchDir(p, folderOpts.showHidden, isGoogleDrivePath(p, sys));
        else if (isGallery) items = await fetchGalleryImages(sys.folders.pictures);
        else if (isRecycle) items = await fetchRecycleBin();
        else if (isShelf) {
          const out: FsItem[] = [];
          for (const pth of shelfPaths) {
            const it = await fetchItemByPath(pth);
            if (it) out.push(it);
          }
          items = out;
        } else if (isUsage) {
          const root = loc.slice(6);
          const children = await fetchDir(root, folderOpts.showHidden).catch(() => [] as FsItem[]);
          const sized: FsItem[] = [];
          for (let i = 0; i < children.length; i += 8) {
            const batch = children.slice(i, i + 8);
            const res = await Promise.all(
              batch.map(async (c) => {
                if (c.kind === "file" || !c.absPath) return c;
                const r = await window.winApi?.fs?.dirSize(c.absPath).catch(() => null);
                return r ? { ...c, bytes: r.bytes } : c;
              }),
            );
            sized.push(...res);
          }
          sized.sort((a, b) => (b.bytes || 0) - (a.bytes || 0));
          items = sized;
        } else if (isKind) {
          const def = kindDef(loc);
          items = def ? await fetchByKind(def.dirs, def.exts) : [];
        } else if (isTagLoc) {
          const tagId = loc.slice(4);
          const paths = Object.entries(store.meta)
            .filter(([k, m]) => k.startsWith("p:") && m.tags.includes(tagId))
            .map(([k]) => k.slice(2));
          const out: FsItem[] = [];
          for (const pth of paths) {
            const it = await fetchItemByPath(pth);
            if (it) out.push(it);
          }
          items = out;
        }
        else items = await loadRecent(sys, folderOpts.showHidden);
        if (cancelled) return;
        setDirCache((c) => ({ ...c, [loc]: items }));
        loadedTickRef.current[loc] = refreshTick;
      } catch {
        if (cancelled) return;
        setDirCache((c) => ({ ...c, [loc]: [] }));
        loadedTickRef.current[loc] = refreshTick;
        setErrorLoc((er) => ({
          ...er,
          [loc]: zipParts
            ? tr("toast_zipCorrupt")
            : compRoot
              ? tr("toast_networkUnreachable")
              : tr("toast_folderCannotOpen"),
        }));
      } finally {
        if (!cancelled) {
          setLoadingLoc((cur) => (cur === loc ? null : cur));
          setRefreshing(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [active.loc, sys, refreshTick, zipEntries]);

  // Recursive search (Electron): scan the current subtree once, filter locally.
  useEffect(() => {
    if (!HAS_FS || !sys) return;
    if (!active.search.trim()) return;
    const root = searchRootOf(active.loc, sys);
    if (!root) return;
    if (!folderOpts.recursiveSearch) return;
    const key = `search:${active.loc}`;
    if (loadedTickRef.current[key] === refreshTick) return;
    let cancelled = false;
    setLoadingLoc(key);
    fetchSearch(root, folderOpts.showHidden)
      .then(({ items, truncated }) => {
        if (cancelled) return;
        setDirCache((c) => ({ ...c, [key]: items }));
        loadedTickRef.current[key] = refreshTick;
        if (truncated) showToast(tr("toast_searchLimited"));
      })
      .catch(() => {
        if (cancelled) return;
        setDirCache((c) => ({ ...c, [key]: [] }));
        loadedTickRef.current[key] = refreshTick;
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingLoc((cur) => (cur === key ? null : cur));
          setRefreshing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [active.loc, active.search, sys, refreshTick]);

  // Full-text search inside text files (Electron): debounced, per-tab toggle.
  useEffect(() => {
    if (!HAS_FS || !sys) return;
    const q = active.search.trim();
    if (!active.searchContent || q.length < 2) return;
    const root = searchRootOf(active.loc, sys);
    if (!root) return;
    let cancelled = false;
    setContentLoading(true);
    const t = window.setTimeout(() => {
      window.winApi?.fs
        ?.searchContent(root, q, folderOpts.recursiveSearch)
        .then((r) => {
          if (!cancelled) {
            setContentHits(r.results);
            setContentScanned(r.scanned);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setContentHits([]);
            setContentScanned(0);
          }
        })
        .finally(() => {
          if (!cancelled) setContentLoading(false);
        });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [active.loc, active.search, active.searchContent, sys, folderOpts.recursiveSearch]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    localStorage.setItem("mse-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("mse-accent2", accent);
    const root = document.documentElement.style;
    const color = ACCENT_COLORS[accent];
    if (color) {
      root.setProperty("--accent", color);
      root.setProperty("--accent-soft", `color-mix(in srgb, ${color} 12%, transparent)`);
      root.setProperty("--sel", `color-mix(in srgb, ${color} 12%, transparent)`);
      root.setProperty("--sel-border", `color-mix(in srgb, ${color} 32%, transparent)`);
    } else {
      root.removeProperty("--accent");
      root.removeProperty("--accent-soft");
      root.removeProperty("--sel");
      root.removeProperty("--sel-border");
    }
  }, [accent]);

  useEffect(() => {
    localStorage.setItem("mse-bg", bg);
    document.body.dataset.bg = bg;
  }, [bg]);

  useEffect(() => {
    localStorage.setItem("mse-palette", palette);
    document.documentElement.dataset.pal = palette;
  }, [palette]);

  useEffect(() => {
    localStorage.setItem("mse-scale", String(uiScale));
    const api = window.winApi;
    if (api?.setZoom) api.setZoom(uiScale);
    else document.documentElement.style.zoom = uiScale === 1 ? "" : String(uiScale);
  }, [uiScale]);

  useEffect(() => {
    if (active.loc !== "GlobalSearch") return;
    const q = active.search.trim();
    if (!q) {
      setDirCache((c) => ({ ...c, GlobalSearch: [] }));
      return;
    }
    let cancelled = false;
    const tmr = setTimeout(async () => {
      try {
        const items = (await fetchIndexSearch(q)) ?? (await fetchGlobalSearch(q));
        if (!cancelled) setDirCache((c) => ({ ...c, GlobalSearch: items }));
      } catch {
        if (!cancelled) setDirCache((c) => ({ ...c, GlobalSearch: [] }));
      }
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(tmr);
    };
  }, [active.loc, active.search]);

  useEffect(() => {
    if (active.loc !== "GlobalSearch") return;
    const api = window.winApi?.fs;
    if (!api?.indexStatus || !api?.indexBuild) return;
    let cancelled = false;
    void (async () => {
      const st = await api.indexStatus().catch(() => null);
      if (cancelled || !st || st.built) return;
      const r = await api.indexBuild().catch(() => null);
      if (!cancelled && r) showToast(tr("toast_indexBuilt", { count: r.count.toLocaleString("id-ID") }));
    })();
    return () => {
      cancelled = true;
    };
  }, [active.loc, lang]);

  useEffect(() => {
    document.title = `${viewData.title} - Mikrostock Explorer`;
  }, [viewData.title]);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimer.current);
      window.clearTimeout(refreshTimer.current);
    };
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  };

  const patch = (p: Partial<Tab>) => {
    setTabs((ts) => ts.map((t) => (t.id === activeId ? { ...t, ...p } : t)));
  };

  const navigate = (key: string) => {
    setCtx(null);
    setTabs((ts) =>
      ts.map((t) => {
        if (t.id !== activeId || t.loc === key) return t;
        const hist = [...t.hist.slice(0, t.hi + 1), key];
        return {
          ...t,
          loc: key,
          hist,
          hi: hist.length - 1,
          sel: [],
          search: "",
          searchKind: "all",
          focusId: null,
          ...(folderViewOf(key) ?? {}),
        };
      }),
    );
    anchorRef.current = null;
  };

  const goBack = () => {
    setTabs((ts) =>
      ts.map((t) => {
        if (!(t.id === activeId && t.hi > 0)) return t;
        const loc = t.hist[t.hi - 1];
        return { ...t, hi: t.hi - 1, loc, sel: [], search: "", searchKind: "all", searchDate: "all", searchSize: "all", focusId: null, ...(folderViewOf(loc) ?? {}) };
      }),
    );
  };

  const goForward = () => {
    setTabs((ts) =>
      ts.map((t) => {
        if (!(t.id === activeId && t.hi < t.hist.length - 1)) return t;
        const loc = t.hist[t.hi + 1];
        return { ...t, hi: t.hi + 1, loc, sel: [], search: "", searchKind: "all", searchDate: "all", searchSize: "all", focusId: null, ...(folderViewOf(loc) ?? {}) };
      }),
    );
  };

  const parent = viewData.crumbs.length > 1 ? viewData.crumbs[viewData.crumbs.length - 2] : null;
  const canUp = !!parent?.key;

  // Windows Explorer behavior: "Up one level" keeps the folder we just left
  // selected (and focused) in the parent, instead of clearing the selection.
  const navigateUp = () => {
    const parentKey = parent?.key;
    if (!parentKey) return;
    const curPath = pathOfLoc(active.loc);
    navigate(parentKey);
    if (!curPath) return;
    const parentItems = dirCache[parentKey] ?? [];
    const match = parentItems.find(
      (it) => it.absPath !== undefined && samePath(it.absPath, curPath),
    );
    if (match) {
      patch({ sel: [match.id], focusId: match.id });
      anchorRef.current = match.id;
      focusAndScroll(match.id);
    } else {
      // Parent contents may still be loading: retry once after they arrive.
      window.setTimeout(() => {
        setDirCache((cache) => {
          const items = cache[parentKey] ?? [];
          const m = items.find(
            (it) => it.absPath !== undefined && samePath(it.absPath, curPath),
          );
          if (m) {
            patch({ sel: [m.id], focusId: m.id });
            anchorRef.current = m.id;
            focusAndScroll(m.id);
          }
          return cache;
        });
      }, 400);
    }
  };

  const refresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    window.clearTimeout(refreshTimer.current);
    if (HAS_FS) {
      setErrorLoc((er) => {
        if (!(active.loc in er)) return er;
        const copy = { ...er };
        delete copy[active.loc];
        return copy;
      });
      setRefreshTick((t) => t + 1);
      refreshTimer.current = window.setTimeout(() => setRefreshing(false), 900);
    } else {
      refreshTimer.current = window.setTimeout(() => setRefreshing(false), 650);
    }
  };

  const demoToast = (label: string) =>
    showToast(tr("toast_demoOnly", { label }));

  const openRealFile = (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api || !item.absPath) return;
    api
      .openPath(item.absPath)
      .then((err) => {
        if (err) showToast(tr("toast_cannotOpen", { name: item.name }));
      })
      .catch(() => showToast(tr("toast_cannotOpen", { name: item.name })));
  };

  const openZipEntryFile = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api?.zipOpen || !item.zipPath || !item.zipEntry) {
      showToast(tr("toast_zipBrowser"));
      return;
    }
    try {
      const tmp = await api.zipOpen(item.zipPath, item.zipEntry);
      if (!tmp) throw new Error("empty");
      const err = await api.openPath(tmp);
      if (err) showToast(tr("toast_cannotOpenPlain", { name: item.name }));
    } catch {
      showToast(tr("toast_extractFailedName", { name: item.name }));
    }
  };

  const extractZipToPicked = async (zipPath: string, targets: string[]) => {
    const api = window.winApi?.fs;
    if (!api?.zipExtract || !api.pickFolder) return;
    const dest = await api.pickFolder().catch(() => null);
    if (!dest) return;
    try {
      const created = await api.zipExtract(zipPath, targets, dest);
      if (created.length) {
        pushUndo({
          label: `mengekstrak ${created.length} item dari arsip`,
          undo: [{ k: "trash", paths: created }],
          redo: [{ k: "restoreByOrig", paths: created }],
        });
      }
      showToast(tr("toast_extractedCount", { count: created.length, dest }));
      const destKey = dirLoc(dest);
      if (destKey === active.loc) reloadCurrent();
      else invalidateLoc(destKey);
    } catch {
      showToast(tr("toast_extractFailed"));
    }
  };

  const extractZipItemsToPicked = (items: FsItem[]) => {
    const first = items[0];
    if (!first?.zipPath) return;
    return extractZipToPicked(
      first.zipPath,
      items.map((i) => i.zipEntry ?? ""),
    );
  };

  const openItem = (item: FsItem) => {
    if (item.originalPath) {
      void doRestore([item]);
      return;
    }
    if (item.zipPath && item.zipEntry) {
      if (item.kind === "folder") navigate(zipLoc(item.zipPath, item.zipEntry));
      else void openZipEntryFile(item);
      return;
    }
    if (item.kind === "folder" || item.kind === "drive") {
      if (item.absPath) {
        navigate(dirLoc(item.absPath));
        return;
      }
      navigate(item.target ?? `${active.loc}/${item.name}`);
      return;
    }
    if (item.absPath && item.kind === "file" && item.ext && ["zip", "7z", "rar", "tar", "gz", "bz2", "xz", "zst"].includes(item.ext.toLowerCase())) {
      navigate(zipLoc(item.absPath, ""));
      return;
    }
    if (item.absPath) {
      openRealFile(item);
      return;
    }
    showToast(tr("toast_browserOpen", { name: item.name }));
  };

  const openInNewTab = (item: FsItem) => {
    if (item.kind === "folder" || item.kind === "drive") {
      const loc = item.absPath ? dirLoc(item.absPath) : item.target ?? `${active.loc}/${item.name}`;
      const tab = makeTab(loc, active);
      setTabs((ts) => [...ts, tab]);
      setActiveId(tab.id);
      return;
    }
    openItem(item);
  };

  /* ---------------- real file operations ---------------- */

  const targetsOf = (item?: FsItem): FsItem[] => (item ? [item] : selectedItems);

  const reloadCurrent = () => {
    setRefreshing(true);
    setRefreshTick((t) => t + 1);
  };

  const removeFromCaches = (absPaths: Set<string>) => {
    if (!absPaths.size) return;
    setDirCache((cache) => {
      let changed = false;
      const next: Record<string, FsItem[]> = {};
      for (const [k, list] of Object.entries(cache)) {
        const filtered = list.filter((i) => !(i.absPath && absPaths.has(i.absPath)));
        if (filtered.length !== list.length) changed = true;
        next[k] = filtered;
      }
      return changed ? next : cache;
    });
  };

  const updateInCaches = (oldAbs: string, patchItem: Partial<FsItem>) => {
    setDirCache((cache) => {
      const next: Record<string, FsItem[]> = {};
      for (const [k, list] of Object.entries(cache)) {
        next[k] = list.map((i) => (i.absPath === oldAbs ? { ...i, ...patchItem } : i));
      }
      return next;
    });
  };

  const doCut = (item?: FsItem) => {
    if (active.loc === "RecycleBin" || item?.originalPath) {
      showToast(tr("toast_restoreFirstCopy"));
      return;
    }
    const targets = targetsOf(item).filter((i) => i.absPath);
    if (!targets.length) {
      demoToast(tr("cmd_cut"));
      return;
    }
    setClipboard({ paths: targets.map((i) => i.absPath!), mode: "cut" });
    void window.winApi?.fs?.clipboardSetFiles(targets.map((i) => i.absPath!), true);
  };

  const doCopy = (item?: FsItem) => {
    if (active.loc === "RecycleBin" || item?.originalPath) {
      showToast(tr("toast_restoreFirstCopy"));
      return;
    }
    const targets = targetsOf(item).filter((i) => i.absPath);
    if (!targets.length) {
      demoToast(tr("cmd_copy"));
      return;
    }
    setClipboard({ paths: targets.map((i) => i.absPath!), mode: "copy" });
    void window.winApi?.fs?.clipboardSetFiles(targets.map((i) => i.absPath!), false);
  };

  const canPaste = HAS_FS && !!pathOfLoc(active.loc);

  /** Prefer the live Windows clipboard so files copied in Explorer can be pasted here. */
  const resolveClipboard = async (): Promise<{ paths: string[]; mode: "copy" | "cut" } | null> => {
    const api = window.winApi?.fs;
    if (api) {
      try {
        const os = await api.clipboardGetFiles();
        return os.paths.length ? { paths: os.paths, mode: os.cut ? "cut" : "copy" } : null;
      } catch {}
    }
    return clipboard && clipboard.paths.length ? clipboard : null;
  };

  const doCopyPath = async (item?: FsItem) => {
    const targets = targetsOf(item).filter((i) => i.absPath && !i.zipPath);
    if (!targets.length) {
      demoToast(tr("ctx_copyPath"));
      return;
    }
    const text = targets.map((t) => `"${t.absPath}"`).join("\r\n");
    const ok = await copyTextToClipboard(text);
    showToast(ok ? tr("toast_pathCopied") : tr("toast_pathCopyFailed"));
  };

  const printItem = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api || !item.absPath) {
      demoToast(tr("ctx_print"));
      return;
    }
    const ok = await api.printFile(item.absPath);
    showToast(ok ? tr("toast_printing", { name: item.name }) : tr("toast_printNone"));
  };

  const editItem = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api || !item.absPath) {
      demoToast(tr("ctx_edit"));
      return;
    }
    const ok = await api.editFile(item.absPath);
    if (!ok) showToast(tr("toast_noEditor"));
  };

  const rotateImages = async (item: FsItem, direction: "left" | "right") => {
    const api = window.winApi?.fs;
    const targets = targetsOf(item).filter(
      (t) => t.absPath && !t.zipPath && ["JPG", "JPEG", "JPE"].includes((t.ext ?? "").toUpperCase()),
    );
    if (!api || !targets.length) {
      demoToast(tr("toast_rotatePhotos"));
      return;
    }
    let count = 0;
    for (const t of targets) {
      const res = await api.rotateImage(t.absPath!, direction);
      if (res) count++;
    }
    if (count) {
      showToast(count > 1 ? tr("toast_rotatedCount", { count }) : tr("toast_rotatedOne"));
      reloadCurrent();
    } else {
      showToast(tr("toast_rotateFailed"));
    }
  };

  const setWallpaper = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api || !item.absPath) {
      demoToast(tr("ctx_setWallpaper"));
      return;
    }
    const ok = await api.setWallpaper(item.absPath);
    showToast(ok ? tr("toast_wallpaperOk") : tr("toast_wallpaperFail"));
  };

  const askConflicts = (items: ConflictItem[]) =>
    new Promise<Record<string, CopyDecision> | null>((resolve) => {
      conflictResolverRef.current = resolve;
      setConflictItems(items);
    });

  const resolveConflicts = (d: Record<string, CopyDecision> | null) => {
    setConflictItems(null);
    conflictResolverRef.current?.(d);
    conflictResolverRef.current = null;
  };

  /** Shared paste pipeline: plan -> conflict dialog (if needed) -> planned copy with progress. */
  const executeCopy = async (
    sources: string[],
    destAbs: string,
    mode: "copy" | "move",
    failMessage = tr("toast_processFailed"),
  ): Promise<{ created: string[]; moved: string[] } | null> => {
    const api = window.winApi?.fs;
    if (!api) return null;
    let plan;
    try {
      plan = await api.planCopy(sources, destAbs);
    } catch {
      showToast(failMessage);
      return null;
    }
    if (plan.plan.length === 0) {
      showToast(tr("toast_selfFolder"));
      return null;
    }
    const conflicts = plan.plan.filter((p) => p.conflict);
    let decisions: Record<string, CopyDecision> = {};
    if (conflicts.length) {
      const res = await askConflicts(conflicts);
      if (!res) return null;
      decisions = res;
    }
    const opId = crypto.randomUUID();
    setCopyProgress({ opId, mode, current: sources[0] ?? "", done: 0, total: 0 });
    const timer = window.setTimeout(() => setShowProgress(true), 400);
    setRefreshing(true);
    try {
      const result = await api.copyWithPlan(plan.plan, mode, decisions, opId);
      if (result) {
        const createdAll = result.created;
        if (createdAll.length) {
          if (mode === "copy") {
            pushUndo({
              label: `menyalin ${createdAll.length} item`,
              undo: [{ k: "trash", paths: createdAll }],
              redo: [{ k: "restoreByOrig", paths: createdAll }],
            });
          } else {
            const undoItems = createdAll.map((destPath, i) => ({
              src: destPath,
              destDir: parentDir(sources[i] ?? destPath),
            }));
            const redoItems = createdAll.map((destPath, i) => ({
              src: sources[i] ?? destPath,
              destDir: destAbs,
            }));
            pushUndo({
              label: `memindahkan ${createdAll.length} item`,
              undo: [{ k: "move", items: undoItems }],
              redo: [{ k: "move", items: redoItems }],
            });
          }
        }
      }
      return result;
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? "";
      const cancelled = /cancelled/i.test(msg);
      showToast(cancelled ? tr("toast_opCancelled") : failMessage);
      invalidateLoc(dirLoc(destAbs));
      if (dirLoc(destAbs) === active.loc) reloadCurrent();
      return null;
    } finally {
      window.clearTimeout(timer);
      setShowProgress(false);
      setCopyProgress(null);
      setRefreshing(false);
    }
  };

  const doPaste = async () => {
    const api = window.winApi?.fs;
    const dest = pathOfLoc(active.loc);
    if (!api || !dest) {
      demoToast(tr("cmd_paste"));
      return;
    }
    const clip = await resolveClipboard();
    if (!clip) {
      showToast(tr("toast_clipboardEmpty"));
      return;
    }
    const result = await executeCopy(
      clip.paths,
      dest,
      clip.mode === "cut" ? "move" : "copy",
      tr("toast_pasteFailed"),
    );
    if (!result) return;
    if (clip.mode === "cut") {
      removeFromCaches(new Set(result.moved));
      setClipboard(null);
    }
    patch({ sel: result.created });
    showToast(result.created.length > 1 ? tr("toast_pastedCount", { count: result.created.length }) : tr("toast_pastedOne"));
    reloadCurrent();
  };

  const buildExportRows = async (
    scope: "folder" | "selected",
    includeFolders: boolean,
  ): Promise<ExportRow[]> => {
    let items: FsItem[];
    if (scope === "selected") {
      items = selectedItems;
    } else {
      const root = searchRootOf(active.loc, sys);
      if (HAS_FS && root) items = (await fetchSearch(root, folderOpts.showHidden)).items;
      else items = viewData.items;
    }
    return items
      .filter((i) => includeFolders || (i.kind !== "folder" && i.kind !== "drive"))
      .map((i) => {
        const m = getMetaFor(i);
        return {
          name: i.name,
          path: i.absPath ?? "",
          type: i.type ?? "",
          size: i.bytes ?? 0,
          modified: i.ts ? new Date(i.ts).toISOString() : "",
          tags: m.tags
            .map((id) => store.tags.find((t) => t.id === id)?.name ?? id)
            .filter(Boolean) as string[],
          labels: m.labels
            .map((id) => LABELS.find((l) => l.id === id)?.name ?? id)
            .filter(Boolean) as string[],
          comment: m.comment,
          hasTagsField: true,
          hasLabelsField: true,
          hasCommentField: true,
        };
      });
  };

  const handleExport = async (opts: ExportOptions) => {
    const api = window.winApi?.fs;
    const destDir = destDirNow() ?? sys?.folders.home;
    setShowExport(false);
    if (!api || !destDir) {
      demoToast(tr("dlg_export"));
      return;
    }
    try {
      const allRows = await buildExportRows(opts.scope, opts.includeFolders);
      const profile = stockProfileById(opts.profile);
      const rows =
        opts.format === "stock" && profile.labelName
          ? allRows.filter((r) => r.labels.includes(profile.labelName!))
          : allRows;
      let filename = opts.filename.trim() || `metadata-stok.${opts.format === "json" ? "json" : "csv"}`;
      const ext = opts.format === "json" ? ".json" : ".csv";
      if (!filename.toLowerCase().endsWith(ext)) filename += ext;
      const content =
        opts.format === "stock"
          ? composeStockCsv(rows, opts.profile)
          : opts.format === "csv"
            ? composeMetaCsv(rows)
            : composeMetaJson(rows);
      const dest = `${destDir.replace(/[\\/]+$/, "")}\\${filename}`;
      await api.writeText(dest, content);
      showToast(tr("toast_exportDone", { count: rows.length, filename }));
      reloadCurrent();
    } catch {
      showToast(tr("toast_exportFailed"));
    }
  };

  const planImport = async (filePath: string): Promise<ImportPlan> => {
    const api = window.winApi?.fs;
    if (!api) throw new Error(tr("toast_importElectronOnly"));
    const text = await api.readText(filePath);
    let rows;
    try {
      rows = parseMetaText(text, filePath);
    } catch {
      throw new Error(tr("toast_importUnreadable"));
    }
    const byName = new Map<string, FsItem[]>();
    if (HAS_FS && rows.some((r) => !r.path)) {
      const root = searchRootOf(active.loc, sys);
      if (root) {
        const { items } = await fetchSearch(root, folderOpts.showHidden);
        for (const it of items) {
          const k = it.name.toLowerCase();
          const arr = byName.get(k) ?? [];
          arr.push(it);
          byName.set(k, arr);
        }
      }
    }
    const normKey = (p: string) =>
      `p:${p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()}`;
    const matched: ImportPlan["matched"] = [];
    let unmatched = 0;
    const newTagsSet = new Set<string>();
    const unknownLabelsSet = new Set<string>();
    for (const row of rows) {
      let key: string | null = null;
      if (row.path) key = normKey(row.path);
      else {
        const candidates = byName.get(row.name.toLowerCase());
        if (candidates && candidates.length === 1) key = metaKeyOf(candidates[0], active.loc);
      }
      if (!key) {
        unmatched++;
        continue;
      }
      for (const tn of row.tags) {
        if (!store.tags.some((t) => t.name.toLowerCase() === tn.toLowerCase())) newTagsSet.add(tn);
      }
      for (const ln of row.labels) {
        if (!LABELS.some((l) => l.name.toLowerCase() === ln.toLowerCase())) unknownLabelsSet.add(ln);
      }
      matched.push({
        key,
        name: row.name,
        tags: row.tags,
        labels: row.labels,
        comment: row.comment,
        hasTags: row.hasTagsField,
        hasLabels: row.hasLabelsField,
        hasComment: row.hasCommentField,
      });
    }
    return { matched, unmatched, newTags: [...newTagsSet], unknownLabels: [...unknownLabelsSet] };
  };

  const confirmImport = (plan: ImportPlan) => {
    const idByName = new Map(store.tags.map((t) => [t.name.toLowerCase(), t.id]));
    plan.newTags.forEach((name, i) => {
      const tag: TagDef = {
        id: `custom-${crypto.randomUUID()}`,
        name,
        icon: "sell",
        color: TAG_COLORS[i % TAG_COLORS.length],
        custom: true,
      };
      store.addTag(tag);
      idByName.set(name.toLowerCase(), tag.id);
    });
    for (const m of plan.matched) {
      store.applyMeta(m.key, {
        ...(m.hasTags
          ? {
              tags: m.tags
                .map((n) => idByName.get(n.toLowerCase()))
                .filter((x): x is string => !!x),
            }
          : {}),
        ...(m.hasLabels
          ? {
              labels: m.labels
                .map((n) => LABELS.find((l) => l.name.toLowerCase() === n.toLowerCase())?.id)
                .filter((x): x is string => !!x),
            }
          : {}),
        ...(m.hasComment ? { comment: m.comment } : {}),
      });
    }
    setShowImport(false);
    showToast(
      tr("toast_importDone", { count: plan.matched.length }) + (plan.unmatched ? tr("toast_importSkipped", { count: plan.unmatched }) : "") + ".",
    );
    reloadCurrent();
  };

  const checkForUpdatesManual = async () => {
    const api = window.winApi;
    if (!api?.checkForUpdates) {
      showToast(tr("toast_installedOnly"));
      return;
    }
    manualCheckRef.current = true;
    const packaged = await api.checkForUpdates().catch(() => false);
    if (!packaged) {
      manualCheckRef.current = false;
      showToast(tr("toast_installedOnly"));
    }
  };

  const openShare = (item?: FsItem) => {
    const targets = targetsOf(item);
    if (!targets.length) {
      action("Bagikan");
      return;
    }
    setShareItems(targets);
  };

  const doCreateShortcut = async (item?: FsItem) => {
    const api = window.winApi?.fs;
    const targets = targetsOf(item).filter((i) => i.absPath);
    if (!api || !targets.length) {
      demoToast(tr("ctx_createShortcut"));
      return;
    }
    try {
      const created: string[] = [];
      for (const t of targets) {
        created.push(await api.createShortcut(t.absPath!, parentDir(t.absPath!)));
      }
      patch({ sel: created, focusId: created[0] ?? null });
      showToast(tr("toast_shortcutCreated"));
      reloadCurrent();
    } catch {
      showToast(tr("toast_shortcutFailed"));
    }
  };

  const createShortcutFromWizard = async (target: string, name: string) => {
    const api = window.winApi?.fs;
    const dest = destDirNow();
    setShowShortcutWizard(false);
    if (!api || !dest) {
      demoToast(tr("ctx_createShortcut"));
      return;
    }
    try {
      const created = await api.createShortcutNamed(target.trim(), dest, name.trim());
      patch({ sel: [created], focusId: created });
      showToast(tr("toast_shortcutCreated"));
      reloadCurrent();
    } catch {
      showToast(tr("toast_shortcutFailed"));
    }
  };

  const doPasteShortcut = async () => {
    const api = window.winApi?.fs;
    const dest = pathOfLoc(active.loc);
    if (!api || !dest) {
      demoToast(tr("toast_pasteShortcutAction"));
      return;
    }
    const clip = await resolveClipboard();
    if (!clip) {
      showToast(tr("toast_clipboardEmpty"));
      return;
    }
    try {
      const created: string[] = [];
      for (const p of clip.paths) {
        created.push(await api.createShortcut(p, dest));
      }
      patch({ sel: created, focusId: created[0] ?? null });
      if (created.length) {
        pushUndo({
          label: `membuat ${created.length} pintasan`,
          undo: [{ k: "trash", paths: created }],
          redo: [{ k: "restoreByOrig", paths: created }],
        });
      }
      showToast(tr("toast_pasteShortcutDone"));
      reloadCurrent();
    } catch {
      showToast(tr("toast_shortcutFailed"));
    }
  };

  const askConfirm = (cfg: {
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
  }) =>
    new Promise<boolean>((resolve) => {
      setConfirmState({ ...cfg, resolve });
    });

  const resolveConfirm = (ok: boolean) => {
    confirmState?.resolve(ok);
    setConfirmState(null);
  };

  const removeRecycleFromCache = (infoPaths: Set<string>) => {
    setDirCache((c) => {
      const list = c["RecycleBin"];
      if (!list) return c;
      return { ...c, RecycleBin: list.filter((i) => !i.infoPath || !infoPaths.has(i.infoPath)) };
    });
  };

  const doRestore = async (targets: FsItem[]) => {
    const api = window.winApi?.fs;
    const infos = targets.map((t) => t.infoPath).filter((x): x is string => !!x);
    if (!api || !infos.length) {
      demoToast(tr("ctx_restore"));
      return;
    }
    try {
      const restored = await api.restoreRecycle(infos);
      removeRecycleFromCache(new Set(infos));
      restored.forEach((p) => invalidateLoc(dirLoc(parentDir(p))));
      patch({ sel: [] });
      pushUndo({
        label:
          restored.length > 1
            ? `memulihkan ${restored.length} item`
            : `memulihkan "${targets[0].name}"`,
        undo: [{ k: "trash", paths: restored }],
        redo: [{ k: "restoreByOrig", paths: restored }],
      });
      showToast(restored.length > 1 ? tr("toast_restoredCount", { count: restored.length }) : tr("toast_restoredOne"));
    } catch {
      showToast(tr("toast_restoreFailed"));
    }
  };

  const doDeleteForever = async (targets: FsItem[]) => {
    const api = window.winApi?.fs;
    const infos = targets.map((t) => t.infoPath).filter((x): x is string => !!x);
    if (!api || !infos.length) {
      demoToast(tr("ctx_deleteForever"));
      return;
    }
    const ok = await askConfirm({
      title: tr("confirm_deleteForeverTitle"),
      message:
        targets.length > 1
          ? tr("confirm_deleteForeverMsgCount", { count: targets.length })
          : tr("confirm_deleteForeverMsgOne", { name: targets[0].name }),
      confirmLabel: tr("confirm_deleteForeverTitle"),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteForever(infos);
      removeRecycleFromCache(new Set(infos));
      patch({ sel: [] });
      showToast(tr("toast_deletedForever"));
    } catch {
      showToast(tr("toast_deleteForeverFailed"));
    }
  };

  const doEmptyRecycle = async () => {
    const api = window.winApi?.fs;
    if (!api) {
      demoToast(tr("ctx_emptyRecycle"));
      return;
    }
    const ok = await askConfirm({
      title: tr("ctx_emptyRecycle"),
      message: tr("confirm_emptyRecycleMsg"),
      confirmLabel: tr("confirm_emptyRecycleBtn"),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.emptyRecycle();
      setDirCache((c) => ({ ...c, RecycleBin: [] }));
      loadedTickRef.current["RecycleBin"] = refreshTick;
      patch({ sel: [] });
      showToast(tr("toast_recycleEmptied"));
    } catch {
      showToast(tr("toast_recycleEmptyFailed"));
    }
  };

  const doDelete = async (item?: FsItem) => {
    if (active.loc === "RecycleBin") {
      void doDeleteForever(item ? [item] : selectedItems);
      return;
    }
    const api = window.winApi?.fs;
    const targets = targetsOf(item).filter((i) => i.absPath);
    if (!api || !targets.length) {
      demoToast(tr("cmd_delete"));
      return;
    }
    const paths = targets.map((i) => i.absPath!);
    try {
      await api.trash(paths);
      removeFromCaches(new Set(paths));
      invalidateLoc("RecycleBin");
      patch({ sel: [] });
      pushUndo({
        label:
          paths.length > 1 ? `menghapus ${paths.length} item` : `menghapus "${targets[0].name}"`,
        undo: [{ k: "restoreByOrig", paths }],
        redo: [{ k: "trash", paths }],
      });
      showToast(
        paths.length > 1
          ? tr("toast_toRecycleCount", { count: paths.length })
          : tr("toast_toRecycleOne", { name: targets[0].name }),
      );
    } catch {
      showToast(tr("toast_toRecycleFailed"));
    }
  };

  const doRename = (item?: FsItem) => {
    if (active.loc === "RecycleBin" || item?.originalPath) {
      showToast(tr("toast_restoreFirstRename"));
      return;
    }
    // Multi-selection → batch rename dialog.
    const multi = item
      ? selectedItems.length > 1 && selectedItems.some((s) => s.id === item.id)
        ? selectedItems
        : null
      : selectedItems.length > 1
        ? selectedItems
        : null;
    if (multi) {
      const real = multi.filter((i) => i.absPath);
      if (real.length > 1) {
        setBatchItems(real);
        return;
      }
    }
    const target = item ?? (selectedItems.length === 1 ? selectedItems[0] : undefined);
    if (!target?.absPath) {
      if (!item && selectedItems.length > 1) showToast(tr("toast_selectOneRename"));
      else demoToast(tr("cmd_rename"));
      return;
    }
    setRenamingId(target.id);
  };

  const commitRename = async (item: FsItem, rawName: string) => {
    setRenamingId(null);
    const api = window.winApi?.fs;
    let name = rawName.trim();
    if (!api || !item.absPath || !name) return;
    if (
      folderOpts.hideExtensions &&
      item.ext &&
      (item.kind === "file" || item.kind === "shortcut")
    ) {
      const dot = item.name.lastIndexOf(".");
      const origExt = dot > 0 ? item.name.slice(dot + 1) : item.ext;
      const suffix = "." + origExt.toLowerCase();
      if (!name.toLowerCase().endsWith(suffix)) name = `${name}.${origExt}`;
    }
    if (name === item.name) return;
    const oldPath = item.absPath;
    const oldKey = metaKeyOf(item, active.loc);
    try {
      const newPath = await api.rename(oldPath, name);
      updateInCaches(oldPath, {
        id: newPath,
        name,
        absPath: newPath,
        target: item.kind === "folder" ? dirLoc(newPath) : item.target,
      });
      patch({
        sel: active.sel.map((id) => (id === item.id ? newPath : id)),
        focusId: active.focusId === item.id ? newPath : active.focusId,
      });
      store.renameKey(
        oldKey,
        `p:${newPath.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()}`,
      );
      pushUndo({
        label: `mengganti nama "${item.name}"`,
        undo: [{ k: "rename", pairs: [{ src: newPath, name: item.name }] }],
        redo: [{ k: "rename", pairs: [{ src: oldPath, name }] }],
      });
      showToast(tr("toast_renamedTo", { name }));
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? "";
      showToast(/already exists/i.test(msg) ? tr("toast_nameExists", { name }) : tr("toast_nameInvalid"));
    }
  };

  /* ---------------- batch rename + duplicate finder ---------------- */

  const applyBatchRename = async (pairs: { src: string; name: string }[]) => {
    const api = window.winApi?.fs;
    if (!api) throw new Error(tr("toast_batchRenameElectronOnly"));
    const normKey = (p: string) => `p:${p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()}`;
    const dests = await api.renameMany(pairs);
    pairs.forEach((p, i) => {
      if (dests[i]) store.renameKey(normKey(p.src), normKey(dests[i]));
    });
    const affected = new Set(pairs.map((p) => dirLoc(parentDir(p.src))));
    affected.forEach((loc) => invalidateLoc(loc));
    patch({ sel: dests });
    reloadCurrent();
    pushUndo({
      label: `mengganti nama ${pairs.length} item`,
      undo: [
        {
          k: "rename",
          pairs: pairs.map((p, i) => ({ src: dests[i] ?? p.src, name: lastSegment(p.src) })),
        },
      ],
      redo: [{ k: "rename", pairs }],
    });
    showToast(tr("toast_batchRenamed", { count: pairs.length }));
  };

  const dupRootNow = (): string | null =>
    searchRootOf(active.loc, sys) ?? destDirNow() ?? sys?.folders.home ?? null;

  const scanDuplicates = async () => {
    const api = window.winApi?.fs;
    const root = dupRootNow();
    if (!api || !root) throw new Error(tr("toast_noFolderToScan"));
    return api.findDuplicates(root);
  };

  const scanSimilarDuplicates = async (maxDist: number) => {
    const api = window.winApi?.fs;
    const root = dupRootNow();
    if (!api || !root) throw new Error(tr("toast_noFolderToScan"));
    return api.findSimilarImages(root, maxDist);
  };

  const freeNetLetters = ((): string[] => {
    const used = new Set((sys?.drives ?? []).map((d) => d.letter.toUpperCase()));
    const all = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const pref = ["Z", "Y", "X"];
    return [
      ...pref.filter((l) => !used.has(l)),
      ...all.filter((l) => !used.has(l) && !pref.includes(l)),
    ];
  })();

  const handleMapNetworkDrive = async (opts: {
    letter: string;
    unc: string;
    user?: string;
    password?: string;
    persistent?: boolean;
  }) => {
    const api = window.winApi?.fs;
    if (!api) throw new Error(tr("toast_driveMapElectronOnly"));
    await api.mapNetworkDrive(opts);
    refreshSys();
    await refreshMappedDrives();
    showToast(tr("toast_driveConnected", { letter: opts.letter, unc: opts.unc }));
  };

  const handleDisconnectDrive = async (letter: string) => {
    const api = window.winApi?.fs;
    if (!api) throw new Error(tr("toast_driveUnmapElectronOnly"));
    await api.disconnectNetworkDrive(letter);
    refreshSys();
    await refreshMappedDrives();
    showToast(tr("toast_driveDisconnected", { letter }));
  };

  const trashDuplicates = async (paths: string[]) => {
    const api = window.winApi?.fs;
    if (!api || !paths.length) return;
    const ok = await askConfirm({
      title: "Pindahkan Duplikat",
      message: `${paths.length} file duplikat akan dipindahkan ke Recycle Bin. Satu salinan dari setiap grup tetap disimpan.`,
      confirmLabel: "Pindahkan",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.trash(paths);
      removeFromCaches(new Set(paths));
      invalidateLoc("RecycleBin");
      reloadCurrent();
      showToast(tr("toast_duplicatesMoved", { count: paths.length }));
    } catch {
      showToast(tr("toast_duplicatesFailed"));
    }
  };

  /* ---------------- create / zip / properties ---------------- */

  const destDirNow = (): string | null =>
    pathOfLoc(active.loc) ?? (active.loc === "Gallery" ? sys?.folders.pictures ?? null : null);

  const refreshAfterExternalChange = (absPath: string) => {
    const loc = dirLoc(parentDir(absPath));
    if (loc === active.loc || active.loc === "Gallery") reloadCurrent();
    else invalidateLoc(loc);
  };

  // Paste an image or text from the clipboard as a new file in the current folder.
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (clipboard) return; // internal file clipboard handles Ctrl+V itself
      const cd = e.clipboardData;
      if (!cd) return;
      const img = [...cd.files].find((f) => f.type.startsWith("image/"));
      const text = img ? "" : cd.getData("text/plain");
      if (!img && !text) return;
      const api = window.winApi?.fs;
      const dest = destDirNow();
      if (!api || !dest) {
        demoToast(tr("toast_pasteAsFile"));
        return;
      }
      try {
        let created: string;
        if (img) {
          const ext = (img.type.split("/")[1] || "png").replace("jpeg", "jpg");
          const d = new Date();
          const pad = (n: number) => String(n).padStart(2, "0");
          const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
          const name = `${tr("paste_imageBase")} ${stamp}.${ext}`;
          const full = dest.endsWith("\\") ? dest + name : dest + "\\" + name;
          created = await api.saveBinary(full, await img.arrayBuffer());
          showToast(tr("toast_pasteImageCreated"));
        } else {
          created = await api.createEmpty(dest, "text");
          await api.writeText(created, text);
          showToast(tr("toast_newTextCreated"));
        }
        if (dirLoc(dest) === active.loc || active.loc === "Gallery") {
          reloadCurrent();
          patch({ sel: [created] });
        }
      } catch {
        showToast(tr("toast_pasteFileFailed"));
      }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  });

  const doNew = async (kind: "folder" | "text") => {
    const api = window.winApi?.fs;
    const dest = destDirNow();
    if (!api || !dest) {
      demoToast(tr(kind === "folder" ? "toast_newFolderDemo" : "toast_newTextDemo"));
      return;
    }
    try {
      const created = await api.createEmpty(dest, kind);
      const inCurrentFolder = dirLoc(dest) === active.loc;
      if (inCurrentFolder || active.loc === "Gallery") {
        patch({ sel: [created], focusId: created });
        if (inCurrentFolder) setRenamingId(created);
        reloadCurrent();
      } else {
        invalidateLoc(dirLoc(dest));
      }
      pushUndo({
        label:
          kind === "folder"
            ? `membuat folder "${lastSegment(created)}"`
            : `membuat "${lastSegment(created)}"`,
        undo: [{ k: "trash", paths: [created] }],
        redo: [{ k: "restoreByOrig", paths: [created] }],
      });
      showToast(kind === "folder" ? tr("toast_newItemCreated") : tr("toast_newTextCreated"));
    } catch {
      showToast(tr("toast_newItemFailed"));
    }
  };

  const doZip = async (item?: FsItem) => {
    const api = window.winApi?.fs;
    const targets = targetsOf(item).filter((i) => i.absPath);
    if (!api || !targets.length) {
      demoToast(tr("ctx_compressZip"));
      return;
    }
    const dest = parentDir(targets[0].absPath!);
    setRefreshing(true);
    try {
      const zipPath = await api.zip(targets.map((t) => t.absPath!), dest);
      pushUndo({
        label: `mengompres "${lastSegment(zipPath)}"`,
        undo: [{ k: "trash", paths: [zipPath] }],
        redo: [{ k: "restoreByOrig", paths: [zipPath] }],
      });
      showToast(tr("toast_zipCreated", { name: lastSegment(zipPath) }));
      refreshAfterExternalChange(zipPath);
    } catch {
      showToast(tr("toast_zipFailed"));
      setRefreshing(false);
    }
  };

  const doUnzip = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api || !item.absPath) return;
    const dest = parentDir(item.absPath);
    setRefreshing(true);
    try {
      const out = await api.unzip(item.absPath, dest);
      pushUndo({
        label: `mengekstrak "${item.name}"`,
        undo: [{ k: "trash", paths: [out] }],
        redo: [{ k: "restoreByOrig", paths: [out] }],
      });
      showToast(tr("toast_extractedTo", { name: lastSegment(out) }));
      refreshAfterExternalChange(out);
    } catch {
      showToast(tr("toast_zipExtractFailed"));
      setRefreshing(false);
    }
  };

  const openProperties = (item?: FsItem) => {
    const targets = targetsOf(item);
    if (!targets.length) {
      action("Properti");
      return;
    }
    // Single real file/folder/drive → native Windows property sheet.
    const single = targets.length === 1 ? targets[0] : null;
    const api = window.winApi?.fs;
    if (
      single &&
      api?.openProperties &&
      single.absPath &&
      !single.originalPath &&
      !single.zipPath &&
      (single.kind === "file" || single.kind === "folder" || single.kind === "drive")
    ) {
      void api
        .openProperties(single.absPath)
        .then((ok) => {
          if (!ok) setPropsItems(targets);
        })
        .catch(() => setPropsItems(targets));
      return;
    }
    setPropsItems(targets);
  };

  /* ---------------- drag & drop ---------------- */

  const handleItemDragStart = (item: FsItem, e: ReactDragEvent) => {
    if (!item.absPath) return;
    const multi = selectedItems.length > 1 && selectedItems.some((i) => i.id === item.id);
    const paths = (multi ? selectedItems : [item]).filter((i) => i.absPath).map((i) => i.absPath!);
    // Internal moves must be armed BEFORE the OS drag starts: the drop
    // handlers read dragPaths, which is still null until React commits.
    setDragPaths(paths);
    // Hand the drag to the OS with the real file payload so other apps
    // (upload targets, Explorer, browsers) accept the drop — like Explorer.
    // NOTE: Electron's startDrag must run synchronously inside dragstart,
    // and the HTML5 drag must NOT be preventDefault'ed or the OS drag
    // never takes over (Chrome silently rejects the drop).
    if (window.winApi?.fs?.startDrag) {
      window.winApi.fs.startDrag(paths);
      return;
    }
    setDragPaths(paths);
    e.dataTransfer.setData("text/plain", paths.join("\n"));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleItemDragEnd = () => {
    setDragPaths(null);
    setDropLoc(null);
  };

  const handleDragOverDest = (loc: string | null, e?: ReactDragEvent) => {
    if (!dragPaths) return;
    if (!loc || !e) {
      setDropLoc(null);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = e.ctrlKey ? "copy" : e.shiftKey ? "move" : "move";
    setDropLoc((cur) => (cur === loc ? cur : loc));
  };

  const invalidateLoc = (loc: string) => {
    delete loadedTickRef.current[loc];
    setDirCache((c) => {
      if (!(loc in c)) return c;
      const n = { ...c };
      delete n[loc];
      return n;
    });
  };

  const performDrop = async (sources: string[], destAbs: string, forceMode?: "copy" | "move") => {
    const api = window.winApi?.fs;
    if (!api) return;
    const filt = sources.filter((s) => !samePath(parentDir(s), destAbs));
    if (!filt.length) {
      showToast(tr("toast_alreadyHere"));
      return;
    }
    const sameDrive = filt[0].slice(0, 2).toLowerCase() === destAbs.slice(0, 2).toLowerCase();
    const mode = forceMode ?? (sameDrive ? "move" : "copy");
    const result = await executeCopy(filt, destAbs, mode, tr("toast_moveFailed"));
    if (!result) return;
    if (mode === "move") removeFromCaches(new Set(result.moved));
    invalidateLoc(dirLoc(destAbs));
    showToast(mode === "move" ? tr("toast_movedDone") : tr("toast_copiedDone"));
    reloadCurrent();
  };

  const handleDropDest = (loc: string | null, e: ReactDragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDropLoc(null);
    if (!dragPaths) return;
    const dest = loc ? pathOfLoc(loc) : null;
    if (!dest) return;
    const mode = e.ctrlKey ? "copy" : e.shiftKey ? "move" : undefined;
    const paths = dragPaths;
    setDragPaths(null);
    void performDrop(paths, dest, mode);
  };

  /** Files dropped from outside the app (Explorer/desktop) onto the window. */
  const handleExternalDrop = async (e: ReactDragEvent) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    const api = window.winApi?.fs;
    const getPath = window.winApi?.getPathForFile;
    if (!api || !getPath) return;
    const paths = [...e.dataTransfer.files].map((f) => getPath(f)).filter(Boolean);
    if (!paths.length) return;
    const dest =
      pathOfLoc(active.loc) ?? (active.loc === "Gallery" ? sys?.folders.pictures ?? null : null);
    if (!dest) {
      showToast(tr("toast_openDestFirst"));
      return;
    }
    const filt = paths.filter((p) => !samePath(parentDir(p), dest));
    if (!filt.length) {
      showToast(tr("toast_alreadyHere"));
      return;
    }
    const result = await executeCopy(filt, dest, "copy", tr("toast_copyFailed"));
    if (!result) return;
    if (dirLoc(dest) === active.loc) reloadCurrent();
    else invalidateLoc(dirLoc(dest));
    showToast(result.created.length > 1 ? tr("toast_copiedCount", { count: result.created.length }) : tr("toast_copiedOne"));
  };

  /* ---------------- pin to quick access ---------------- */

  const toggleShelf = (item: FsItem) => {
    if (!item.absPath) {
      demoToast(tr("ctx_addShelf"));
      return;
    }
    const p = item.absPath;
    const exists = shelfPaths.some((x) => samePath(x, p));
    setShelfPaths(exists ? shelfPaths.filter((x) => !samePath(x, p)) : [...shelfPaths, p]);
    showToast(
      exists
        ? tr("toast_shelfRemoved", { name: item.name })
        : tr("toast_shelfAdded", { name: item.name }),
    );
    if (active.loc === "Shelf") reloadCurrent();
  };

  const togglePin = (item: FsItem) => {
    if (!item.absPath || (item.kind !== "folder" && item.kind !== "file")) return;
    const existing = pinned.find((p) => samePath(p.path, item.absPath!));
    if (existing) {
      setPinned((ps) => ps.filter((p) => p !== existing));
      showToast(tr("toast_favRemoved", { name: item.name }));
    } else {
      setPinned((ps) => [
        ...ps,
        { path: item.absPath!, name: item.name, kind: item.kind === "file" ? "file" : "folder" },
      ]);
      showToast(tr("toast_favAdded", { name: item.name }));
    }
  };

  const sendToFolder = async (item: FsItem, folderKey: "desktop" | "documents" | "downloads") => {
    const api = window.winApi?.fs;
    const dest = sys?.folders[folderKey];
    const targets = targetsOf(item)
      .filter((t) => t.absPath && !t.zipPath)
      .map((t) => t.absPath!);
    if (!api?.copyItems || !dest || !targets.length) {
      demoToast(tr("ctx_sendTo"));
      return;
    }
    try {
      const created = await api.copyItems(targets, dest, "copy");
      showToast(
        created.length > 1
          ? tr("toast_sentCount", { count: created.length, dest: lastSegment(dest) })
          : tr("toast_sentOne", { name: item.name, dest: lastSegment(dest) }),
      );
    } catch {
      showToast(tr("toast_sendFailed"));
    }
  };

  const updateFolderOpts = (patchOpts: Partial<FolderOpts>) => {    const next = { ...folderOpts, ...patchOpts };
    setFolderOpts(next);
    if (next.showHidden !== folderOpts.showHidden) {
      loadedTickRef.current = {};
      setDirCache({});
      setRefreshTick((t) => t + 1);
    }
  };

  /** Resolve typed address-bar text ("PC Ini > Gambar", "C:\\Users\\Humas", "Gambar"). */
  const navigateFromText = async (raw: string): Promise<boolean> => {
    if (!HAS_FS || !sys) return false;
    const value = raw.trim().replace(/^"(.*)"$/, "$1").trim();
    if (!value) return false;

    const f = sys.folders;
    const named: { labels: string[]; path: string }[] = [
      { labels: ["desktop"], path: f.desktop },
      { labels: ["dokumen", "documents"], path: f.documents },
      { labels: ["unduhan", "downloads"], path: f.downloads },
      { labels: ["gambar", "pictures"], path: f.pictures },
      { labels: ["musik", "music"], path: f.music },
      { labels: ["video", "videos"], path: f.videos },
      { labels: ["onedrive"], path: f.onedrive },
      ...sys.drives.map((d) => ({
        labels: [
          `${d.letter.toLowerCase()}:`,
          `${(d.label || "Local Disk").toLowerCase()} (${d.letter.toLowerCase()}:)`,
          d.label.toLowerCase(),
        ].filter(Boolean),
        path: d.path,
      })),
    ];

    const finish = async (candidate: string): Promise<boolean> => {
      if (isComputerRootPath(candidate)) {
        navigate(dirLoc(candidate));
        return true;
      }
      const st = await statRealPath(candidate).catch(() => null);
      if (!st) return false;
      navigate(dirLoc(st.isDirectory ? candidate : parentDir(candidate)));
      return true;
    };

    // Absolute path typed directly, e.g. C:\Users\Humas or \\server\share
    if (/^[a-zA-Z]:([\\/]|$)/.test(value) || value.startsWith("\\\\")) {
      return finish(value.replace(/\//g, "\\"));
    }

    const segments = value
      .split(/\s*>\s*/)
      .flatMap((part) => part.split(/[\\/]/))
      .map((s) => s.trim())
      .filter(Boolean);
    if (!segments.length) return false;

    const first = segments[0].toLowerCase();
    if (segments.length === 1 && (first === "beranda" || first === "home")) {
      navigate("Home");
      return true;
    }
    if (segments.length === 1 && (first === "galeri" || first === "gallery")) {
      navigate("Gallery");
      return true;
    }

    let i = 0;
    if (first === "pc ini" || first === "this pc") i = 1;
    const head = (segments[i] ?? "").toLowerCase();
    const hit = named.find((n) => n.labels.includes(head));
    const rest = segments.slice(i + 1);
    if (hit) {
      const full = rest.length ? `${hit.path.replace(/\\+$/, "")}\\${rest.join("\\")}` : hit.path;
      return finish(full);
    }
    if (i === 0 && /^[a-z]:?$/.test(head)) {
      const root = `${head[0].toUpperCase()}:\\`;
      const full = rest.length ? `${root}${rest.join("\\")}` : root;
      return finish(full);
    }
    return false;
  };

  const action = (label: string) => {
    showToast(tr("toast_shellUnavailable", { label }));
  };

  const toggleTagForSelection = (tagId: string) => {
    if (selectedKeys.length) store.toggleTag(selectedKeys, tagId);
  };

  const toggleLabelForSelection = (labelId: string) => {
    if (selectedKeys.length) store.toggleLabel(selectedKeys, labelId);
  };

  const commentForSelection = (text: string) => {
    if (selectedKeys.length === 1) store.setComment(selectedKeys[0], text);
  };

  const openNewTag = () => {
    setTagManager(false);
    setTagDialog({});
  };

  const openManageTags = () => {
    setTagManager(true);
  };

  const openEditTag = (tag: TagDef) => {
    setTagManager(false);
    setTagDialog({ tag });
  };

  const saveTag = (tag: TagDef) => {
    const exists = store.tags.some((t) => t.id === tag.id);
    if (exists) {
      store.updateTag(tag);
    } else {
      store.addTag(tag);
      if (selectedKeys.length) store.toggleTag(selectedKeys, tag.id);
    }
    setTagDialog(null);
    showToast(tr(exists ? "toast_tagUpdated" : "toast_tagCreated", { name: tag.name }));
  };

  const removeTag = (id: string) => {
    const tag = store.tags.find((t) => t.id === id);
    store.deleteTag(id);
    setTagDialog(null);
    setTagManager(false);
    if (tag) showToast(tr("toast_tagDeleted", { name: tag.name }));
  };

  const tagCounts = store.tags.reduce<Record<string, number>>((acc, tag) => {
    acc[tag.id] = Object.values(store.meta).filter((m) => m.tags.includes(tag.id)).length;
    return acc;
  }, {});

  // Windows Explorer slow-click: clicking the already-selected single item
  // again (without modifiers, after a short pause so double-clicks still
  // open) enters inline rename — the same mode as F2 / context-menu rename.
  const lastClickRef = useRef<{ id: string; at: number } | null>(null);

  const selectItem = (item: FsItem, e: ReactMouseEvent) => {
    const now = Date.now();
    const last = lastClickRef.current;
    lastClickRef.current = { id: item.id, at: now };
    if (
      !e.ctrlKey &&
      !e.metaKey &&
      !e.shiftKey &&
      e.button === 0 &&
      active.sel.length === 1 &&
      active.sel[0] === item.id &&
      item.absPath &&
      item.kind !== "drive" &&
      active.loc !== "RecycleBin" &&
      !item.originalPath &&
      last?.id === item.id &&
      now - last.at > 400
    ) {
      doRename(item);
      return;
    }
    const ids = sortedItems.map((i) => i.id);
    if (e.shiftKey && anchorRef.current) {
      const a = ids.indexOf(anchorRef.current);
      const b = ids.indexOf(item.id);
      if (a >= 0 && b >= 0) {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        patch({ sel: ids.slice(lo, hi + 1), focusId: item.id });
        return;
      }
    }
    if (e.ctrlKey || e.metaKey) {
      patch({
        sel: active.sel.includes(item.id) ? active.sel.filter((id) => id !== item.id) : [...active.sel, item.id],
        focusId: item.id,
      });
      anchorRef.current = item.id;
      return;
    }
    patch({ sel: [item.id], focusId: item.id });
    anchorRef.current = item.id;
  };

  const sortBy = (key: SortKey, dir?: 1 | -1) => {
    patch({
      sortKey: key,
      sortDir: dir ?? (active.sortKey === key ? ((active.sortDir === 1 ? -1 : 1) as 1 | -1) : 1),
    });
  };

  const openWithAppPath = async (item: FsItem, exe: string) => {
    const api = window.winApi?.fs;
    if (!api?.openWith || !item.absPath) return;
    const ok = await api.openWith(exe, item.absPath).catch(() => false);
    if (!ok) showToast(tr("toast_appNotFound", { exe }));
  };

  const pickAndOpenWith = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api?.pickApp || !item.absPath) return;
    const app = await api.pickApp().catch(() => null);
    if (app) await openWithAppPath(item, app);
  };

  const openWithEntryApp = async (item: FsItem, app: OpenWithAppEntry) => {
    const api = window.winApi?.fs;
    if (!api?.openWithEntry || !item.absPath) return;
    const ok = await api.openWithEntry(app, item.absPath).catch(() => false);
    if (!ok) showToast(tr("toast_cannotOpenWith", { name: item.name, app: app.label }));
  };

  const openStoreForExtension = (ext: string) => {
    const api = window.winApi?.fs;
    const query = ext ? `${ext} file` : "file viewer";
    if (api?.openStoreSearch) {
      void api.openStoreSearch(query);
      return;
    }
    window.open(`ms-windows-store://search/?query=${encodeURIComponent(query)}`, "_blank");
  };

  const winrarRunFromMenu = async (
    item: FsItem,
    mode: "open" | "extract-dialog" | "extract-to" | "extract-here",
  ) => {
    const api = window.winApi?.fs;
    if (!api?.winrar || !item.absPath) return;
    const ok = await api.winrar(item.absPath, mode).catch(() => false);
    if (!ok) {
      showToast(tr("toast_winrarNotFound"));
      return;
    }
    const stem = item.name.replace(/\.[^.]+$/, "");
    if (mode === "extract-to") showToast(tr("toast_extractingTo", { name: stem }));
    else if (mode === "extract-here") showToast(tr("toast_extractingHere", { name: item.name }));
    else if (mode === "extract-dialog") showToast(tr("toast_openingExtractDialog"));
    if (mode !== "open") {
      window.setTimeout(() => refreshAfterExternalChange(item.absPath!), 2500);
    }
  };

  const appMenuGlyph = (app: OpenWithAppEntry): string => {
    const id = `${app.appId ?? ""} ${app.progId ?? ""} ${app.exe ?? ""} ${app.label}`.toLowerCase();
    if (id.includes("zunevideo") || id.includes("movies & tv")) return "m:movie";
    if (id.includes("zunemusic") || id.includes("media player")) return "m:play_circle";
    if (id.includes("photos") || id.includes("photo viewer")) return "m:photo_library";
    if (id.includes("msedge") || id.includes("chrome") || id.includes("firefox")) return "m:public";
    if (id.includes("notepad") || id.includes("text")) return "m:description";
    if (id.includes("winrar") || id.includes("7-zip") || id.includes("7z")) return "m:folder_zip";
    return "m:apps";
  };

  const keywordsForTargets = (item: FsItem): string[] => {
    const seen = new Set<string>();
    for (const t of targetsOf(item)) {
      if (t.kind !== "file" || !t.absPath || t.zipPath) continue;
      for (const w of keywordsFromName(t.name)) seen.add(w);
    }
    return [...seen];
  };

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (window.winApi?.copyText) return await window.winApi.copyText(text);
    } catch {}
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };

  const copyKeywordsFor = async (item: FsItem) => {
    const kws = keywordsForTargets(item);
    if (!kws.length) return;
    if (await copyTextToClipboard(kws.join(", "))) {
      showToast(tr("toast_keywordsCopied", { kws: kws.join(", ") }));
    } else {
      showToast(tr("toast_clipboardFailed"));
    }
  };

  const saveKeywordsAsComment = (item: FsItem) => {
    const kws = keywordsForTargets(item);
    if (!kws.length) return;
    const text = kws.join(", ");
    for (const t of targetsOf(item)) {
      if (t.kind !== "file" || !t.absPath || t.zipPath) continue;
      store.setComment(metaKeyOf(t, active.loc), text);
    }
    showToast(tr("toast_keywordsCommented", { count: kws.length }));
  };

  const driveCopyLink = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!item.absPath) return;
    let link: string | null = null;
    try {
      link = (await api?.getDriveLink(item.absPath)) ?? null;
    } catch {}
    const copied = await copyTextToClipboard(link ?? item.absPath);
    if (copied) {
      showToast(
        link
          ? tr("toast_driveLinkCopied")
          : tr("toast_driveIdFallback"),
      );
    } else {
      showToast(tr("toast_clipboardFailed"));
    }
  };

  const driveAddShortcut = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api?.createShortcut || !item.absPath) return;
    try {
      const p = await api.createShortcut(item.absPath, parentDir(item.absPath));
      showToast(tr("toast_shortcutMadeAt", { name: lastSegment(p) }));
      reloadCurrent();
    } catch {
      showToast(tr("toast_shortcutFailed"));
    }
  };

  const driveToggleOffline = async (item: FsItem) => {
    const api = window.winApi?.fs;
    if (!api?.setDrivePinned || !item.absPath) return;
    const next = !drivePinnedByPath[item.absPath];
    const ok = await api.setDrivePinned(item.absPath, next).catch(() => false);
    if (ok) {
      setDrivePinnedByPath((m) => ({ ...m, [item.absPath!]: next }));
      showToast(next ? tr("toast_offlineOn") : tr("toast_offlineOff"));
    } else {
      showToast(tr("toast_offlineFailed"));
    }
  };

  const openTerminalFor = async (dirPath: string) => {
    const api = window.winApi?.fs;
    if (!api?.openTerminalIn) return;
    const ok = await api.openTerminalIn(dirPath).catch(() => false);
    if (!ok) showToast(tr("toast_terminalFailed"));
  };

  const writeMetadataToFiles = async (item: FsItem) => {
    const api = window.winApi?.fs;
    const targets = targetsOf(item).filter(
      (t) =>
        t.absPath &&
        !t.zipPath &&
        ["JPG", "JPEG", "PNG"].includes((t.ext ?? "").toUpperCase()),
    );
    if (!api?.writeImageMetadata || !targets.length) return;
    const confirmed = await askConfirm({
      title: "Tulis Metadata ke File",
      message: `Tag dan komentar akan ditulis sebagai IPTC (kata kunci & keterangan) langsung ke ${targets.length} file asli. Lanjutkan?`,
      confirmLabel: "Tulis",
    });
    if (!confirmed) return;
    let done = 0;
    for (const t of targets) {
      const m = getMetaFor(t);
      const kws = [
        ...new Set([
          ...m.tags
            .map((id) => store.tags.find((tt) => tt.id === id)?.name)
            .filter((x): x is string => !!x)
            .map((n) => n.toLowerCase()),
          ...keywordsFromName(t.name),
        ]),
      ];
      try {
        await api.writeImageMetadata(t.absPath!, {
          keywords: kws,
          caption: m.comment,
          title: titleFromName(t.name),
        });
        done++;
      } catch {}
    }
    showToast(
      done
        ? tr("toast_iptcWritten", { count: done })
        : tr("toast_iptcNone"),
    );
  };

  const tabPathOf = (loc: string): string => {
    const zp = zipLocParts(loc);
    if (zp) return zp.zipPath + (zp.inner ? `\\${zp.inner.replace(/\//g, "\\")}` : "");
    return pathOfLoc(loc) ?? titleOfLoc(loc, sys);
  };

  const importIptcFor = async (item: FsItem) => {
    const api = window.winApi?.fs;
    const targets = targetsOf(item).filter(
      (t) =>
        t.absPath &&
        !t.zipPath &&
        ["JPG", "JPEG", "PNG"].includes((t.ext ?? "").toUpperCase()),
    );
    if (!api?.readImageMetadata || !targets.length) return;
    const idByName = new Map(store.tags.map((t) => [t.name.toLowerCase(), t.id]));
    let colorIdx = store.tags.filter((t) => t.custom).length;
    let importedFiles = 0;
    let importedKeywords = 0;
    for (const t of targets) {
      let meta: { title: string; caption: string; keywords: string[] };
      try {
        meta = await api.readImageMetadata(t.absPath!);
      } catch {
        continue;
      }
      if (!meta.keywords.length && !meta.caption && !meta.title) continue;
      for (const kw of meta.keywords) {
        const key = kw.toLowerCase();
        if (!idByName.has(key)) {
          const tag: TagDef = {
            id: `custom-${crypto.randomUUID()}`,
            name: kw,
            icon: "sell",
            color: TAG_COLORS[colorIdx++ % TAG_COLORS.length],
            custom: true,
          };
          store.addTag(tag);
          idByName.set(key, tag.id);
        }
      }
      const existing = getMetaFor(t);
      const mergedTags = [
        ...new Set([
          ...existing.tags,
          ...meta.keywords
            .map((k) => idByName.get(k.toLowerCase()))
            .filter((x): x is string => !!x),
        ]),
      ];
      const captionText = meta.caption || (!existing.comment ? meta.title : "");
      store.applyMeta(metaKeyOf(t, active.loc), {
        tags: mergedTags,
        ...(captionText ? { comment: captionText } : {}),
      });
      importedFiles++;
      importedKeywords += meta.keywords.length;
    }
    showToast(
      importedFiles
        ? tr("toast_iptcImported", { count: importedFiles, keywords: importedKeywords })
        : tr("toast_iptcNotFound"),
    );
  };

  const openNewWindow = (
    loc: string,
    inherit?: { view: ViewMode; sortKey: SortKey; sortDir: 1 | -1; groupBy: GroupBy },
  ) => {
    const api = window.winApi;
    if (!api?.newWindow) {
      demoToast(tr("toast_newWindow"));
      return;
    }
    void api.newWindow({ loc, ...inherit });
  };

  const createTab = () => {
    const tab = makeTab(active.loc, active);
    setTabs((ts) => [...ts, tab]);
    setActiveId(tab.id);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      showToast(tr("toast_lastTab"));
      return;
    }
    const index = tabs.findIndex((t) => t.id === id);
    const closing = tabs[index];
    if (closing?.pinned) {
      showToast(tr("toast_unpinFirst"));
      return;
    }
    if (closing) {
      closedTabsRef.current.push({
        loc: closing.loc,
        view: closing.view,
        sortKey: closing.sortKey,
        sortDir: closing.sortDir,
        groupBy: closing.groupBy,
      });
    }
    const next = tabs.filter((t) => t.id !== id);
    if (id === activeId) setActiveId(next[Math.max(0, index - 1)].id);
    setTabs(next);
  };

  const pinTab = (id: string) => {
    setTabs((ts) => {
      const target = ts.find((t) => t.id === id);
      if (!target) return ts;
      const rest = ts.filter((t) => t.id !== id);
      const firstUnpinned = rest.findIndex((t) => !t.pinned);
      const pinnedTarget = { ...target, pinned: true };
      if (firstUnpinned < 0) return [...rest, pinnedTarget];
      return [...rest.slice(0, firstUnpinned), pinnedTarget, ...rest.slice(firstUnpinned)];
    });
  };

  const unpinTab = (id: string) => {
    setTabs((ts) => ts.map((t) => (t.id === id ? { ...t, pinned: false } : t)));
  };

  const reorderTab = (id: string, toIndex: number) => {
    setTabs((ts) => {
      const from = ts.findIndex((t) => t.id === id);
      if (from < 0) return ts;
      const pinnedCount = ts.filter((t) => t.pinned).length;
      const target = Math.max(pinnedCount, Math.min(toIndex, ts.length - 1));
      if (target === from) return ts;
      const next = [...ts];
      const [moved] = next.splice(from, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const tearOffTab = (id: string) => {
    const t = tabs.find((x) => x.id === id);
    if (!t || t.pinned) return;
    if (!window.winApi?.newWindow) {
      showToast(tr("toast_tearOffElectron"));
      return;
    }
    openNewWindow(t.loc, {
      view: t.view,
      sortKey: t.sortKey,
      sortDir: t.sortDir,
      groupBy: t.groupBy,
    });
    window.setTimeout(() => {
      const next = tabs.filter((x) => x.id !== id);
      if (!next.length) {
        window.winApi?.close();
        return;
      }
      setTabs(next);
      if (id === activeId) {
        const idx = tabs.findIndex((x) => x.id === id);
        setActiveId(next[Math.max(0, Math.min(idx - 1, next.length - 1))].id);
      }
    }, 150);
  };

  const reopenClosedTab = () => {
    const prev = closedTabsRef.current.pop();
    if (!prev) {
      showToast(tr("toast_noClosedTabs"));
      return;
    }
    const tab = makeTab(prev.loc, prev as unknown as Tab);
    setTabs((ts) => [...ts, tab]);
    setActiveId(tab.id);
  };

  const cycleTab = (dir: 1 | -1) => {
    const idx = tabs.findIndex((t) => t.id === activeId);
    if (idx < 0 || tabs.length < 2) return;
    setActiveId(tabs[(idx + dir + tabs.length) % tabs.length].id);
  };

  const makeTabEntries = (id: string): CtxEntry[] => {
    const idx = tabs.findIndex((t) => t.id === id);
    const t = tabs[idx];
    if (!t) return [];
    const pushClosed = (tab: Tab) =>
      closedTabsRef.current.push({
        loc: tab.loc,
        view: tab.view,
        sortKey: tab.sortKey,
        sortDir: tab.sortDir,
        groupBy: tab.groupBy,
      });
    return [
      {
        type: "item",
        label: tr("refresh"),
        icon: G.refresh,
        onClick: () => {
          if (id === activeId) refresh();
          else invalidateLoc(t.loc);
        },
      },
      {
        type: "item",
        label: tr("tab_duplicate"),
        onClick: () => {
          const nt = makeTab(t.loc, t);
          setTabs((ts) => [...ts, nt]);
          setActiveId(nt.id);
        },
      },
      {
        type: "item",
        label: tr("ctx_openNewWindow"),
        icon: G.folderOpen,
        onClick: () =>
          openNewWindow(t.loc, {
            view: t.view,
            sortKey: t.sortKey,
            sortDir: t.sortDir,
            groupBy: t.groupBy,
          }),
      },
      {
        type: "item",
        label: t.pinned ? tr("tab_unpin") : tr("tab_pin"),
        icon: t.pinned ? G.unpin : G.pin,
        onClick: () => (t.pinned ? unpinTab(id) : pinTab(id)),
      },
      { type: "sep" },
      {
        type: "item",
        label: tr("tab_close"),
        icon: G.close,
        disabled: t.pinned,
        onClick: () => closeTab(id),
      },
      {
        type: "item",
        label: tr("tab_closeOthers"),
        disabled: tabs.length < 2,
        onClick: () => {
          tabs.forEach((tb) => {
            if (tb.id !== id && !tb.pinned) pushClosed(tb);
          });
          setTabs(tabs.filter((tb) => tb.id === id || tb.pinned));
          setActiveId(id);
        },
      },
      {
        type: "item",
        label: tr("tab_closeRight"),
        disabled: idx === tabs.length - 1,
        onClick: () => {
          const right = tabs.slice(idx + 1);
          right.filter((tb) => !tb.pinned).forEach(pushClosed);
          const removedActive = right.some((tb) => tb.id === activeId && !tb.pinned);
          setTabs((ts) => [...ts.slice(0, idx + 1), ...ts.slice(idx + 1).filter((tb) => tb.pinned)]);
          if (removedActive) setActiveId(id);
        },
      },
    ];
  };

  const makeEntries = (item?: FsItem, legacy = false): CtxEntry[] => {
    if (item) {
      if (item.originalPath) {
        return [
          { type: "item", label: tr("ctx_restore"), bold: true, onClick: () => void doRestore([item]) },
          {
            type: "item",
            label: tr("ctx_deleteForever"),
            danger: true,
            onClick: () => void doDeleteForever([item]),
          },
          { type: "sep" },
          {
            type: "item",
            label: tr("ctx_properties"),
            icon: G.properties,
            shortcut: "Alt+Enter",
            onClick: () => openProperties(item),
          },
        ];
      }
      if (item.zipPath && item.zipEntry) {
        const zipEntriesMenu: CtxEntry[] = [];
        if (item.kind === "folder") {
          zipEntriesMenu.push({
            type: "item",
            label: tr("ctx_open"),
            bold: true,
            icon: G.folderOpen,
            onClick: () => navigate(zipLoc(item.zipPath!, item.zipEntry!)),
          });
        } else {
          zipEntriesMenu.push({
            type: "item",
            label: tr("ctx_open"),
            bold: true,
            onClick: () => void openZipEntryFile(item),
          });
        }
        zipEntriesMenu.push(
          {
            type: "item",
            label: tr("ctx_extractTo"),
            icon: G.folderOpen,
            onClick: () => {
              const targets =
                selectedItems.length > 1 && selectedItems.some((s) => s.id === item.id)
                  ? selectedItems.filter((s) => s.zipPath === item.zipPath)
                  : [item];
              void extractZipItemsToPicked(targets);
            },
          },
          { type: "sep" },
          {
            type: "item",
            label: tr("ctx_properties"),
            icon: G.properties,
            shortcut: "Alt+Enter",
            onClick: () => openProperties(item),
          },
        );
        return zipEntriesMenu;
      }
      const extKey = (item.ext ?? "").toUpperCase();
      const rawDefaultName = extKey ? defaultAppByExt[extKey]?.name : undefined;
      const defaultAppName =
        rawDefaultName &&
        !/value not set/i.test(rawDefaultName) &&
        !rawDefaultName.startsWith("AppX")
          ? rawDefaultName.replace(new RegExp(`\\.${extKey}$`, "i"), "")
          : "aplikasi bawaan";
      const keywordEntries: CtxEntry[] = keywordsForTargets(item).length
        ? [
            {
              type: "item",
              label: tr("ctx_copyKeywords"),
              onClick: () => void copyKeywordsFor(item),
            },
            {
              type: "item",
              label: tr("ctx_saveKeywords"),
              onClick: () => saveKeywordsAsComment(item),
            },
            { type: "sep" },
          ]
        : [];
      const archiveExts = new Set([
        "ZIP", "RAR", "7Z", "TAR", "GZ", "BZ2", "XZ", "CAB", "ISO", "IMG", "Z", "LZH",
      ]);
      const isArchive = item.kind === "file" && archiveExts.has(extKey);
      const hasDefaultApp =
        !!rawDefaultName && !/value not set/i.test(rawDefaultName) && !rawDefaultName.startsWith("AppX");
      const appList = item.absPath ? appsByPath[item.absPath] ?? [] : [];
      const defaultProgId = (extKey ? defaultAppByExt[extKey]?.progId : "") ?? "";
      const matchingDefault = defaultProgId
        ? appList.find((a) => a.progId?.toLowerCase() === defaultProgId.toLowerCase())
        : undefined;
      const resolvedDefaultName = matchingDefault?.label ?? defaultAppName;
      const otherApps = appList.filter(
        (a) =>
          !(defaultProgId && a.progId && a.progId.toLowerCase() === defaultProgId.toLowerCase()),
      );
      const isFavorite = !!item.absPath && pinned.some((p) => samePath(p.path, item.absPath!));
      const openWithChildren: CtxEntry[] = [
        {
          type: "item",
          label: resolvedDefaultName,
          bold: true,
          checked: hasDefaultApp,
          image: matchingDefault?.iconUrl,
          icon: matchingDefault?.iconUrl
            ? undefined
            : matchingDefault
              ? appMenuGlyph(matchingDefault)
              : "m:apps",
          onClick: () => openRealFile(item),
        },
        ...otherApps.map((a) => ({
          type: "item" as const,
          label: a.label,
          image: a.iconUrl,
          icon: a.iconUrl ? undefined : appMenuGlyph(a),
          onClick: () => void openWithEntryApp(item, a),
        })),
        { type: "sep" },
        {
          type: "item",
          label: tr("ctx_storeSearch"),
          icon: "m:storefront",
          onClick: () => openStoreForExtension(extKey.toLowerCase()),
        },
        {
          type: "item",
          label: tr("ctx_otherApp"),
          icon: "m:apps",
          onClick: () => void pickAndOpenWith(item),
        },
      ];
      const archiveStem = item.name.replace(/\.[^.]+$/, "");
      const winrarChildren: CtxEntry[] =
        isArchive && winrarExe
          ? [
              {
                type: "item",
                label: tr("ctx_openWinrar"),
                image: winrarIcon ?? undefined,
                icon: winrarIcon ? undefined : "m:folder_zip",
                onClick: () => void winrarRunFromMenu(item, "open"),
              },
              {
                type: "item",
                label: tr("ctx_extractFile"),
                icon: G.folderOpen,
                onClick: () => void winrarRunFromMenu(item, "extract-dialog"),
              },
              {
                type: "item",
                label: tr("ctx_extractToFolder", { name: archiveStem }),
                icon: G.newFolder,
                onClick: () => void winrarRunFromMenu(item, "extract-to"),
              },
              {
                type: "item",
                label: tr("ctx_extractHere"),
                icon: G.download,
                onClick: () => void winrarRunFromMenu(item, "extract-here"),
              },
            ]
          : [];
      return [
        { type: "item", label: tr("ctx_open"), bold: true, onClick: () => openItem(item) },
        ...(item.kind === "drive" &&
        item.absPath &&
        mappedDrives.some((d) => d.letter.toLowerCase() === item.absPath![0].toLowerCase())
          ? [
              {
                type: "item" as const,
                label: tr("ctx_disconnectDrive"),
                danger: true,
                onClick: () => {
                  const l = item.absPath![0].toUpperCase();
                  void handleDisconnectDrive(l).catch((e) =>
                    showToast(e instanceof Error ? e.message : tr("toast_driveDisconnectFailed")),
                  );
                },
              },
            ]
          : []),
        ...(item.absPath && (isImageItem(item) || isVideoItem(item))
          ? [
              {
                type: "item" as const,
                label: tr("ctx_preview"),
                icon: G.view,
                onClick: () => setPreviewId(item.id),
              },
            ]
          : []),
        {
          type: "item",
          label: tr("ctx_openNewWindow"),
          onClick: () => {
            if ((item.kind === "folder" || item.kind === "drive") && item.absPath) {
              openNewWindow(dirLoc(item.absPath));
            } else {
              openInNewTab(item);
            }
          },
        },
        { type: "sep" },
        ...(item.kind === "file" && item.absPath
          ? [
              {
                type: "item" as const,
                label: tr("ctx_openWith"),
                icon: "m:open_in_new",
                children: openWithChildren,
              },
              { type: "sep" as const },
            ]
          : []),
        ...(item.kind === "file" && item.absPath && !item.zipPath && isImageItem(item)
          ? [
              {
                type: "item" as const,
                label: tr("ctx_edit"),
                icon: "m:edit",
                onClick: () => void editItem(item),
              },
              {
                type: "item" as const,
                label: tr("ctx_print"),
                icon: "m:print",
                onClick: () => void printItem(item),
              },
              ...(ROTATABLE_EXTS.has((item.ext ?? "").toUpperCase())
                ? [
                    {
                      type: "item" as const,
                      label: tr("ctx_rotateRight"),
                      icon: "m:rotate_right",
                      onClick: () => void rotateImages(item, "right"),
                    },
                    {
                      type: "item" as const,
                      label: tr("ctx_rotateLeft"),
                      icon: "m:rotate_left",
                      onClick: () => void rotateImages(item, "left"),
                    },
                  ]
                : []),
              { type: "sep" as const },
            ]
          : item.kind === "file" &&
              item.absPath &&
              !item.zipPath &&
              PRINTABLE_EXTS.has((item.ext ?? "").toUpperCase())
            ? [
                {
                  type: "item" as const,
                  label: tr("ctx_print"),
                  icon: "m:print",
                  onClick: () => void printItem(item),
                },
                { type: "sep" as const },
              ]
            : []),
        ...keywordEntries,
        ...(targetsOf(item).some(
          (t) =>
            t.absPath &&
            !t.zipPath &&
            ["JPG", "JPEG", "PNG"].includes((t.ext ?? "").toUpperCase()),
        )
          ? [
              {
                type: "item" as const,
                label: tr("ctx_writeIptc"),
                onClick: () => void writeMetadataToFiles(item),
              },
              {
                type: "item" as const,
                label: tr("ctx_importIptc"),
                onClick: () => void importIptcFor(item),
              },
            ]
          : []),
        ...(item.absPath && isGoogleDrivePath(item.absPath, sys)
          ? [
              { type: "sep" as const },
              {
                type: "item" as const,
                label: "Open with Google Drive",
                onClick: () => {
                  if (item.kind === "folder" || item.kind === "drive") {
                    window.open("https://drive.google.com", "_blank");
                  } else {
                    openRealFile(item);
                  }
                },
              },
              {
                type: "item" as const,
                label: "Copy link to clipboard",
                onClick: () => void driveCopyLink(item),
              },
              {
                type: "item" as const,
                label: "Share with Google Drive",
                onClick: () => window.open("https://drive.google.com", "_blank"),
              },
              {
                type: "item" as const,
                label: "Add shortcut to Google Drive",
                onClick: () => void driveAddShortcut(item),
              },
              {
                type: "item" as const,
                label: `${tr("ctx_offlineAccess")}: ${drivePinnedByPath[item.absPath] ? tr("ctx_active") : tr("ctx_inactive")}`,
                onClick: () => void driveToggleOffline(item),
              },
              { type: "sep" as const },
            ]
          : []),
        { type: "item", quick: true, label: tr("cmd_cut"), icon: G.cut, shortcut: "Ctrl+X", onClick: () => doCut(item) },
        { type: "item", quick: true, label: tr("cmd_copy"), icon: G.copy, shortcut: "Ctrl+C", onClick: () => doCopy(item) },
        {
          type: "item",
          label: tr("cmd_paste"),
          icon: G.paste,
          shortcut: "Ctrl+V",
          disabled: !canPaste,
          onClick: () => void doPaste(),
        },
        { type: "sep" },
        { type: "item", label: tr("ctx_createShortcut"), icon: G.openNewWindow, onClick: () => void doCreateShortcut(item) },
        {
          type: "item",
          label: tr("ctx_copyPath"),
          icon: "m:link",
          shortcut: "Ctrl+Shift+C",
          onClick: () => void doCopyPath(item),
        },
        ...(item.absPath && (item.kind === "folder" || item.kind === "file")
          ? [
              {
                type: "item" as const,
                label: isFavorite ? tr("ctx_removeFavorite") : tr("ctx_addFavorite"),
                icon: "m:star",
                onClick: () => togglePin(item),
              },
            ]
          : []),
        ...(item.absPath && (item.kind === "folder" || item.kind === "file")
          ? [
              {
                type: "item" as const,
                label: shelfPaths.some((p) => samePath(p, item.absPath!))
                  ? tr("ctx_removeShelf")
                  : tr("ctx_addShelf"),
                icon: G.folderOpen,
                onClick: () => toggleShelf(item),
              },
            ]
          : []),
        ...(item.absPath && item.kind === "folder"
          ? [
              {
                type: "item" as const,
                label: pinned.some((p) => samePath(p.path, item.absPath!))
                  ? tr("ctx_unpinQuick")
                  : tr("ctx_pinQuick"),
                icon: G.pin,
                onClick: () => togglePin(item),
              },
              {
                type: "item" as const,
                label: tr("ctx_openTerminal"),
                onClick: () => void openTerminalFor(item.absPath!),
              },
              {
                type: "item" as const,
                label: tr("ctx_diskUsage"),
                onClick: () => navigate(`usage:${item.absPath}`),
              },
            ]
          : []),
        ...(item.absPath
          ? [
              item.ext === "ZIP"
                ? {
                    type: "item" as const,
                    label: tr("ctx_extractAll"),
                    icon: G.folderOpen,
                    onClick: () => void doUnzip(item),
                  }
                : {
                    type: "item" as const,
                    label: tr("ctx_compressZip"),
                    icon: "m:archive",
                    onClick: () => void doZip(item),
                  },
            ]
          : []),
        ...(winrarChildren.length
          ? [
              {
                type: "item" as const,
                label: "WinRAR",
                image: winrarIcon ?? undefined,
                icon: winrarIcon ? undefined : "m:folder_zip",
                children: winrarChildren,
              },
            ]
          : []),
        { type: "item", quick: true, label: tr("cmd_rename"), icon: G.rename, shortcut: "F2", onClick: () => doRename(item) },
        { type: "item", label: tr("cmd_share"), icon: G.share, onClick: () => openShare(item) },
        { type: "item", quick: true, label: tr("cmd_delete"), icon: G.delete, shortcut: "Del", danger: true, onClick: () => void doDelete(item) },
        { type: "sep" },
        {
          type: "item",
          label: tr("ctx_tagLabel"),
          icon: "m:sell",
          onClick: () => setPanelOpen(true),
        },
        {
          type: "item",
          label: tr("pane_comment"),
          icon: "m:comment",
          onClick: () => setPanelOpen(true),
        },
        ...(legacy
          ? [
              { type: "sep" as const },
              {
                type: "item" as const,
                label: tr("ctx_sendTo"),
                icon: G.share,
                children: [
                  {
                    type: "item" as const,
                    label: tr("nav_desktop"),
                    icon: G.desktop,
                    onClick: () => void sendToFolder(item, "desktop"),
                  },
                  {
                    type: "item" as const,
                    label: tr("nav_documents"),
                    icon: G.document,
                    onClick: () => void sendToFolder(item, "documents"),
                  },
                  {
                    type: "item" as const,
                    label: tr("nav_downloads"),
                    icon: G.download,
                    onClick: () => void sendToFolder(item, "downloads"),
                  },
                  {
                    type: "item" as const,
                    label: tr("ctx_compressedFolder"),
                    icon: "m:folder_zip",
                    onClick: () => void doZip(item),
                  },
                ],
              },
            ]
          : []),
        ...(legacy && item.absPath && isImageItem(item)
          ? [
              {
                type: "item" as const,
                label: tr("ctx_setWallpaper"),
                icon: "m:wallpaper",
                onClick: () => void setWallpaper(item),
              },
            ]
          : []),
        { type: "sep" },
        { type: "item", label: tr("ctx_properties"), icon: G.properties, shortcut: "Alt+Enter", onClick: () => openProperties(item) },
        ...(legacy
          ? []
          : [
              { type: "sep" as const },
              {
                type: "item" as const,
                label: tr("ctx_showMore"),
                icon: G.more,
                keepOpen: true,
                onClick: () => setCtx((c) => (c ? { ...c, legacy: true } : c)),
              },
            ]),
      ];
    }
    return [
      ...(isZipLoc(active.loc) && zipLocParts(active.loc)
        ? [
            {
              type: "item" as const,
              label: tr("ctx_extractAll"),
              icon: G.folderOpen,
              onClick: () => {
                const parts = zipLocParts(active.loc);
                if (parts) void extractZipToPicked(parts.zipPath, [""]);
              },
            },
            { type: "sep" as const },
          ]
        : []),
      ...(active.loc === "RecycleBin"
        ? [
            {
              type: "item" as const,
              label: tr("ctx_emptyRecycle"),
              icon: G.delete,
              danger: true,
              onClick: () => void doEmptyRecycle(),
            },
            { type: "sep" as const },
          ]
        : []),
      {
        type: "item",
        label: tr("view_medium"),
        icon: G.grid,
        checked: active.view === "medium",
        onClick: () => patch({ view: "medium" }),
      },
      {
        type: "item",
        label: tr("view_list"),
        icon: G.list,
        checked: active.view === "list",
        onClick: () => patch({ view: "list" }),
      },
      {
        type: "item",
        label: tr("view_details"),
        icon: G.details,
        checked: active.view === "details",
        onClick: () => patch({ view: "details" }),
      },
      {
        type: "item",
        label: tr("view_content"),
        icon: G.document,
        checked: active.view === "content",
        onClick: () => patch({ view: "content" }),
      },
      { type: "sep" },
      { type: "item", label: tr("refresh"), icon: G.refresh, shortcut: "F5", onClick: refresh },
      ...(destDirNow()
        ? [
            {
              type: "item" as const,
              label: tr("ctx_openTerminal"),
              onClick: () => void openTerminalFor(destDirNow()!),
            },
          ]
        : []),
      {
        type: "item",
        label: tr("cmd_paste"),
        icon: G.paste,
        disabled: !canPaste,
        onClick: () => void doPaste(),
      },
      { type: "sep" },
      {
        type: "item",
        label: tr("ctx_newFolder"),
        icon: G.add,
        shortcut: "Ctrl+Shift+N",
        onClick: () => void doNew("folder"),
      },
      {
        type: "item",
        label: tr("ctx_newText"),
        icon: G.document,
        onClick: () => void doNew("text"),
      },
      { type: "item", label: tr("ctx_properties"), icon: G.properties, shortcut: "Alt+Enter", onClick: () => openProperties() },
      ...(legacy
        ? []
        : [
            { type: "sep" as const },
            {
              type: "item" as const,
              label: tr("ctx_showMore"),
              icon: G.more,
              keepOpen: true,
              onClick: () => setCtx((c) => (c ? { ...c, legacy: true } : c)),
            },
          ]),
    ];
  };

  /* ---------------- keyboard navigation ---------------- */

  const spatialNext = (key: string, currentId: string, els: HTMLElement[]): string | undefined => {
    const byId = new Map(els.map((el) => [el.dataset.itemId as string, el]));
    const cur = byId.get(currentId);
    if (!cur) return undefined;
    const c = cur.getBoundingClientRect();
    const ccx = c.left + c.width / 2;
    const ccy = c.top + c.height / 2;
    let best: { id: string; score: number } | undefined;
    for (const el of els) {
      const id = el.dataset.itemId;
      if (!id || id === currentId) continue;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let primary: number;
      let cross: number;
      if (key === "ArrowRight") {
        if (cx <= ccx + 4) continue;
        primary = r.left - c.right;
        cross = Math.abs(cy - ccy);
      } else if (key === "ArrowLeft") {
        if (cx >= ccx - 4) continue;
        primary = c.left - r.right;
        cross = Math.abs(cy - ccy);
      } else if (key === "ArrowDown") {
        if (cy <= ccy + 4) continue;
        primary = r.top - c.bottom;
        cross = Math.abs(cx - ccx);
      } else {
        if (cy >= ccy - 4) continue;
        primary = c.top - r.bottom;
        cross = Math.abs(cx - ccx);
      }
      const score = Math.max(primary, -4) + cross * 3;
      if (!best || score < best.score) best = { id, score };
    }
    return best?.id;
  };

  const pageJump = (dir: 1 | -1, currentId: string, els: HTMLElement[]): string | undefined => {
    const byId = new Map(els.map((el) => [el.dataset.itemId as string, el]));
    const cur = byId.get(currentId);
    if (!cur) return undefined;
    const c = cur.getBoundingClientRect();
    const ccx = c.left + c.width / 2;
    const ccy = c.top + c.height / 2;
    const scroller = cur.closest<HTMLElement>(".content-scroll, .details-body");
    const vh = (scroller?.clientHeight ?? window.innerHeight) * 0.9;
    const targetY = ccy + dir * vh;
    let best: { id: string; score: number } | undefined;
    for (const el of els) {
      const id = el.dataset.itemId;
      if (!id || id === currentId) continue;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (dir > 0 ? cy <= ccy + 4 : cy >= ccy - 4) continue;
      const score = Math.abs(cy - targetY) + Math.abs(cx - ccx) * 2;
      if (!best || score < best.score) best = { id, score };
    }
    return best?.id;
  };

  const focusAndScroll = (id: string) => {
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ block: "nearest" });
    });
  };

  const applyFocusMove = (targetId: string, extend: boolean, moveOnly: boolean) => {
    const ids = sortedItems.map((i) => i.id);
    let sel = active.sel;
    if (extend) {
      const anchor =
        anchorRef.current && ids.includes(anchorRef.current)
          ? anchorRef.current
          : active.focusId ?? targetId;
      const a = ids.indexOf(anchor);
      const b = ids.indexOf(targetId);
      sel = a >= 0 && b >= 0 ? ids.slice(Math.min(a, b), Math.max(a, b) + 1) : [targetId];
      if (!anchorRef.current) anchorRef.current = anchor;
    } else if (!moveOnly) {
      sel = [targetId];
      anchorRef.current = targetId;
    }
    patch({ focusId: targetId, sel });
    focusAndScroll(targetId);
  };

  const moveFocus = (key: string, extend: boolean, moveOnly: boolean) => {
    const els = [...document.querySelectorAll<HTMLElement>("[data-item-id]")];
    if (!els.length || !sortedItems.length) return;
    const currentId =
      active.focusId && els.some((el) => el.dataset.itemId === active.focusId)
        ? active.focusId
        : sortedItems[0].id;
    let targetId: string | undefined;
    if (key === "Home") targetId = sortedItems[0].id;
    else if (key === "End") targetId = sortedItems[sortedItems.length - 1].id;
    else if (key === "PageDown") targetId = pageJump(1, currentId, els);
    else if (key === "PageUp") targetId = pageJump(-1, currentId, els);
    else targetId = spatialNext(key, currentId, els);
    if (!targetId) return;
    applyFocusMove(targetId, extend, moveOnly);
  };

  const toggleFocusSelection = () => {
    const id = active.focusId;
    if (!id) return;
    patch({
      sel: active.sel.includes(id) ? active.sel.filter((x) => x !== id) : [...active.sel, id],
    });
  };

  const typeAhead = (ch: string) => {
    const now = Date.now();
    const buf = typeBufRef.current;
    const text = now - buf.at < 900 ? buf.text + ch.toLowerCase() : ch.toLowerCase();
    typeBufRef.current = { text, at: now };
    const allSame = text.split("").every((c) => c === text[0]);
    const prefix = allSame ? text[0] : text;
    if (!sortedItems.length) return;
    const startIdx = active.focusId ? sortedItems.findIndex((i) => i.id === active.focusId) : -1;
    for (let k = 1; k <= sortedItems.length; k++) {
      const idx = (startIdx + k + sortedItems.length) % sortedItems.length;
      if (sortedItems[idx].name.toLowerCase().startsWith(prefix)) {
        const id = sortedItems[idx].id;
        anchorRef.current = id;
        patch({ focusId: id, sel: [id] });
        focusAndScroll(id);
        return;
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.tagName === "INPUT" || el.tagName === "TEXTAREA";
      const inModal = !!(
        tagDialog ||
        tagManager ||
        propsItems ||
        showFolderOpts ||
        shareItems ||
        conflictItems ||
        showShortcutWizard ||
        showExport ||
        showImport ||
        batchItems ||
        showDuplicates ||
        showTagRules ||
        showNetDrive ||
        updateState ||
        confirmState
      );
      if (e.key === "Escape" && (tagDialog || tagManager || propsItems)) {
        e.preventDefault();
        setTagDialog(null);
        setTagManager(false);
        setPropsItems(null);
        return;
      }
      if (e.key === "Escape" && (batchItems || showDuplicates || showExport || showImport || showTagRules || showNetDrive)) {
        e.preventDefault();
        setBatchItems(null);
        setShowDuplicates(false);
        setShowExport(false);
        setShowImport(false);
        setShowTagRules(false);
        setShowNetDrive(false);
        return;
      }
      if (e.key === "F5") {
        e.preventDefault();
        refresh();
      } else if (e.ctrlKey && e.key.toLowerCase() === "f" && !typing) {
        e.preventDefault();
        setSearchFocusSignal((n) => n + 1);
      } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        setFocusSignal((n) => n + 1);
      } else if (e.ctrlKey && e.key.toLowerCase() === "a" && !typing) {
        e.preventDefault();
        if (viewData.kind !== "home") patch({ sel: sortedItems.map((i) => i.id) });
      } else if (e.ctrlKey && e.shiftKey && !inModal && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        reopenClosedTab();
      } else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        void doNew("folder");
      } else if (
        e.ctrlKey &&
        e.shiftKey &&
        !typing &&
        /^Digit[1-8]$/.test(e.code)
      ) {
        e.preventDefault();
        const order: ViewMode[] = ["xlarge", "large", "medium", "small", "list", "details", "tiles", "content"];
        patch({ view: order[Number(e.code.slice(5)) - 1], sel: [] });
      } else if (e.ctrlKey && e.key.toLowerCase() === "n" && !typing) {
        e.preventDefault();
        openNewWindow(active.loc, {
          view: active.view,
          sortKey: active.sortKey,
          sortDir: active.sortDir,
          groupBy: active.groupBy,
        });
      } else if (e.ctrlKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        createTab();
      } else if (e.ctrlKey && e.key.toLowerCase() === "w") {
        e.preventDefault();
        closeTab(activeId);
      } else if (e.altKey && e.key === "ArrowUp") {
        e.preventDefault();
        if (parent?.key) navigate(parent.key);
      } else if (e.altKey && e.key === "Enter" && !typing) {
        e.preventDefault();
        openProperties();
      } else if (
        !typing &&
        !inModal &&
        (e.key.startsWith("Arrow") ||
          e.key === "Home" ||
          e.key === "End" ||
          e.key === "PageDown" ||
          e.key === "PageUp")
      ) {
        e.preventDefault();
        moveFocus(e.key, e.shiftKey, e.ctrlKey || e.metaKey);
      } else if (!typing && !inModal && e.key === " " && active.focusId) {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
          toggleFocusSelection();
        } else {
          const it = sortedItems.find((i) => i.id === active.focusId);
          if (it) setPreviewId(it.id);
        }
      } else if (!typing && !inModal && e.key === "Enter" && active.focusId) {
        const ae = document.activeElement as HTMLElement | null;
        if (!ae?.dataset?.itemId) {
          const it = sortedItems.find((i) => i.id === active.focusId);
          if (it) {
            e.preventDefault();
            openItem(it);
          }
        }
      } else if (
        !typing &&
        !inModal &&
        e.key.length === 1 &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        typeAhead(e.key);
      } else if (e.key === "Escape") {
        if (el.tagName === "TEXTAREA") {
          el.blur();
        } else {
          patch({ sel: [] });
          setCtx(null);
        }
      } else if (e.ctrlKey && e.key === "Tab") {
        e.preventDefault();
        cycleTab(e.shiftKey ? -1 : 1);
      } else if (e.key === "Delete" && !typing) {
        e.preventDefault();
        void doDelete();
      } else if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === "x") {
        e.preventDefault();
        doCut();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && !typing && e.key.toLowerCase() === "c") {
        e.preventDefault();
        void doCopyPath();
      } else if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === "c") {
        e.preventDefault();
        doCopy();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && !typing && e.key.toLowerCase() === "v") {
        e.preventDefault();
        void doPasteShortcut();
      } else if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === "v") {
        e.preventDefault();
        void doPaste();
      } else if (e.key === "Backspace" && !typing) {
        e.preventDefault();
        goBack();
      } else if (e.altKey && e.key === "ArrowLeft") {
        goBack();
      } else if (e.altKey && e.key === "ArrowRight") {
        goForward();
      } else if (
        e.ctrlKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z" &&
        !typing
      ) {
        e.preventDefault();
        void runUndo();
      } else if (
        !typing &&
        ((e.ctrlKey && e.key.toLowerCase() === "y") ||
          (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "z"))
      ) {
        e.preventDefault();
        void runRedo();
      } else if (e.key === "F2" && active.sel.length > 0) {
        e.preventDefault();
        doRename();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onDividerDown = (e: ReactMouseEvent) => {
    const host = hostRef.current;
    if (!host) return;
    e.preventDefault();
    const rect = host.getBoundingClientRect();
    const startX = e.clientX;
    const startRatio = splitRatio;
    const move = (ev: MouseEvent) => {
      const r = startRatio + (ev.clientX - startX) / rect.width;
      setSplitRatio(Math.min(0.85, Math.max(0.15, r)));
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  const toggleSplit = () => {
    if (!splitOpen) {
      const startLoc = pathOfLoc(active.loc) ? active.loc : sys?.folders.home ?? active.loc;
      setPane2((p) => ({ ...p, loc: p.loc || startLoc }));
    }
    setSplitOpen((o) => !o);
  };

  useEffect(() => {
    if (splitOpen && splitSync) setPane2((p) => (p.loc === active.loc ? p : { ...p, loc: active.loc }));
  }, [active.loc, splitOpen, splitSync]);

  const paletteCommands = [
    { id: "nav-home", label: tr("nav_home"), run: () => navigate("Home") },
    { id: "nav-gallery", label: tr("nav_gallery"), run: () => navigate("Gallery") },
    ...(sys
      ? [
          { id: "nav-desktop", label: tr("nav_desktop"), run: () => navigate(sys.folders.desktop) },
          { id: "nav-downloads", label: tr("nav_downloads"), run: () => navigate(sys.folders.downloads) },
          { id: "nav-documents", label: tr("nav_documents"), run: () => navigate(sys.folders.documents) },
          { id: "nav-pictures", label: tr("nav_pictures"), run: () => navigate(sys.folders.pictures) },
          { id: "nav-music", label: tr("nav_music"), run: () => navigate(sys.folders.music) },
          { id: "nav-videos", label: tr("nav_videos"), run: () => navigate(sys.folders.videos) },
        ]
      : []),
    { id: "nav-pc", label: tr("nav_thisPC"), run: () => navigate("This PC") },
    { id: "nav-network", label: tr("nav_network"), run: () => navigate("Network") },
    { id: "nav-recycle", label: tr("nav_recycle"), run: () => navigate("RecycleBin") },
    { id: "nav-shelf", label: tr("nav_shelf"), run: () => navigate("Shelf") },
    { id: "kind-pictures", label: tr("kind_pictures"), run: () => navigate("KindPictures") },
    { id: "kind-documents", label: tr("kind_documents"), run: () => navigate("KindDocuments") },
    { id: "kind-videos", label: tr("kind_videos"), run: () => navigate("KindVideos") },
    { id: "kind-music", label: tr("kind_music"), run: () => navigate("KindMusic") },
    { id: "kind-archives", label: tr("kind_archives"), run: () => navigate("KindArchives") },
    { id: "global-search", label: tr("search_global"), run: () => { navigate("GlobalSearch"); setSearchFocusSignal((n) => n + 1); } },
    { id: "build-index", label: tr("index_build"), run: () => { void window.winApi?.fs?.indexBuild?.().then((r) => r && showToast(tr("toast_indexBuilt", { count: r.count.toLocaleString("id-ID") }))); } },
    { id: "workspaces", label: tr("ws_title"), run: () => setShowWorkspaces(true) },
    ...workspaces.map((ws) => ({ id: `ws-${ws.name}`, label: ws.name, run: () => applyWorkspace(ws) })),
    { id: "new-folder", label: tr("cmd_newTitle"), shortcut: "Ctrl+Shift+N", run: () => void doNew("folder") },
    { id: "new-text", label: tr("new_text"), run: () => void doNew("text") },
    { id: "refresh", label: tr("refresh"), shortcut: "F5", run: () => refresh() },
    { id: "select-all", label: tr("select_all"), shortcut: "Ctrl+A", run: () => { if (viewData.kind !== "home") patch({ sel: sortedItems.map((i) => i.id) }); } },
    { id: "invert", label: tr("invert"), run: () => patch({ sel: sortedItems.filter((i) => !active.sel.includes(i.id)).map((i) => i.id) }) },
    { id: "sort-name", label: tr("sort_name"), run: () => sortBy("name") },
    { id: "sort-date", label: tr("sort_date"), run: () => sortBy("date") },
    { id: "sort-type", label: tr("sort_type"), run: () => sortBy("type") },
    { id: "sort-size", label: tr("sort_size"), run: () => sortBy("size") },
    { id: "view-xlarge", label: tr("view_xlarge"), run: () => patch({ view: "xlarge" }) },
    { id: "view-large", label: tr("view_large"), run: () => patch({ view: "large" }) },
    { id: "view-medium", label: tr("view_medium"), run: () => patch({ view: "medium" }) },
    { id: "view-small", label: tr("view_small"), run: () => patch({ view: "small" }) },
    { id: "view-list", label: tr("view_list"), run: () => patch({ view: "list" }) },
    { id: "view-details", label: tr("view_details"), run: () => patch({ view: "details" }) },
    { id: "view-tiles", label: tr("view_tiles"), run: () => patch({ view: "tiles" }) },
    { id: "view-content", label: tr("view_content"), run: () => patch({ view: "content" }) },
    { id: "split-view", label: tr("view_split"), run: () => toggleSplit() },
    { id: "toggle-panel", label: tr("view_detailsPane"), run: () => setPanelOpen((o) => !o) },
    { id: "export", label: tr("dlg_export"), run: () => setShowExport(true) },
    { id: "import", label: tr("dlg_import"), run: () => setShowImport(true) },
    { id: "duplicates", label: tr("dlg_duplicates"), run: () => setShowDuplicates(true) },
    { id: "tag-rules", label: tr("dlg_tagRulesTitle"), run: () => setShowTagRules(true) },
    { id: "net-drive", label: tr("dlg_netDrive"), run: () => setShowNetDrive(true) },
    { id: "folder-options", label: tr("options"), run: () => setShowFolderOpts(true) },
    { id: "manage-tags", label: tr("manage_tags"), run: () => setTagManager(true) },
    { id: "new-tag", label: tr("new_tag"), run: () => openNewTag() },
    { id: "customize", label: tr("tools_customize"), run: () => setShowCustomize(true) },
    { id: "check-updates", label: tr("check_update"), run: () => void checkForUpdatesManual() },
    { id: "empty-recycle", label: tr("ctx_emptyRecycle"), run: () => void doEmptyRecycle() },
    { id: "changelog", label: tr("about_changelog"), run: () => setShowChangelog(true) },
    { id: "theme-light", label: tr("theme_light"), run: () => setTheme("light") },
    { id: "theme-dark", label: tr("theme_dark"), run: () => setTheme("dark") },
    { id: "theme-darkgray", label: tr("theme_darkGray"), run: () => setTheme("darkgray") },
    { id: "theme-system", label: tr("theme_system"), run: () => setTheme("system") },
    ...LANGUAGES.map((l) => ({ id: `lang-${l.code}`, label: l.label, run: () => changeLang(l.code) })),
    ...(selectedItems.length >= 1
      ? [{ id: "properties", label: tr("ctx_properties"), shortcut: "Alt+Enter", run: () => setPropsItems(selectedItems) }]
      : []),
  ];

  return (
    <IconThemeProvider value={iconTheme}>
      <TranslateContext.Provider value={tr}>
    <div
      className="app"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => void handleExternalDrop(e)}
    >
      <TitleBar
        tabs={tabs.map((t) => ({
          id: t.id,
          title: titleOfLoc(t.loc, sys),
          pinned: t.pinned,
          path: tabPathOf(t.loc),
          count: dirCache[t.loc]?.length,
        }))}
        activeId={activeId}
        onSelect={setActiveId}
        onClose={closeTab}
        onNew={createTab}
        onTabContextMenu={(id, e) => {
          e.preventDefault();
          setTabCtx({ x: e.clientX, y: e.clientY, id });
        }}
        onTabMiddleClick={(id) => closeTab(id)}
        onTearOff={tearOffTab}
        onReorder={reorderTab}
        t={tr}
      />

      <CommandBar
        hasSelection={active.sel.length > 0}
        viewMode={active.view}
        sortKey={active.sortKey}
        sortDir={active.sortDir}
        tags={store.tags}
        selectedTagIds={selectedTagIds}
        selectedLabelIds={selectedLabelIds}
        panelOpen={panelOpen}
        onSort={sortBy}
        groupBy={active.groupBy}
        onGroupBy={(g) => patch({ groupBy: g })}
        onView={(mode) => patch({ view: mode, sel: [] })}

        canPaste={canPaste}
        onCut={() => doCut()}
        onCopy={() => doCopy()}
        onPaste={() => void doPaste()}
        onRename={() => doRename()}
        onDelete={() => void doDelete()}
        onNewFolder={() => void doNew("folder")}
        onNewText={() => void doNew("text")}
        onFolderOptions={() => setShowFolderOpts(true)}
        onNewShortcut={() => setShowShortcutWizard(true)}
        onShare={() => openShare()}
        onCheckUpdate={() => void checkForUpdatesManual()}
        onExportMeta={() => setShowExport(true)}
        onImportMeta={() => setShowImport(true)}
        onDuplicates={() => setShowDuplicates(true)}
              onTagRules={() => setShowTagRules(true)}
              onMapNetworkDrive={() => setShowNetDrive(true)}
              iconThemeFilled={iconTheme === "fill"}
              onToggleIconTheme={() =>
                setIconTheme((t) => (t === "fill" ? "stroke" : "fill"))
              }
        onUndo={() => void runUndo()}
        onRedo={() => void runRedo()}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        duplicatesDisabled={!window.winApi?.fs}
        onSelectAll={() => {
          if (viewData.kind !== "home") patch({ sel: sortedItems.map((i) => i.id) });
        }}
        onInvert={() => {
          if (viewData.kind !== "home") {
            patch({ sel: sortedItems.filter((i) => !selected.has(i.id)).map((i) => i.id) });
          }
        }}
        onRefresh={refresh}
        onToggleTag={toggleTagForSelection}
        onToggleLabel={toggleLabelForSelection}
        onNewTag={openNewTag}
        onManageTags={openManageTags}
        onTogglePanel={() => setPanelOpen((open) => !open)}
        theme={theme}
        onTheme={(t) => setTheme(t)}
          accent={accent}
          onAccent={(c) => setAccent(c)}
          bg={bg}
          onBg={(b) => setBg(b)}
          scale={uiScale}
          onScale={(s) => setUiScale(s)}
          hiddenCmds={hiddenCmds}
          onCustomize={() => setShowCustomize(true)}
          splitOpen={splitOpen}
          onToggleSplit={toggleSplit}
          palette={palette}
          onPalette={(c) => setPalette(c)}
        t={tr}
        lang={lang}
        onLang={changeLang}
        onOpenChangelog={() => setShowChangelog(true)}
      />

      <AddressBar
        crumbs={viewData.crumbs}
        canBack={active.hi > 0}
        canForward={active.hi < active.hist.length - 1}
        canUp={canUp}
        onBack={goBack}
        onForward={goForward}
        onUp={navigateUp}
        onRefresh={refresh}
        refreshing={refreshing}
        onNavigate={navigate}
        onNavigateText={navigateFromText}
        dropLoc={dropLoc}
        onDragOverDest={handleDragOverDest}
        onDropDest={handleDropDest}
        history={historyItems}
        onJumpHistory={(index) => {
          setTabs((ts) =>
            ts.map((t) =>
              t.id === activeId ? { ...t, hi: index, loc: t.hist[index], sel: [], search: "", searchKind: "all", searchDate: "all", searchSize: "all", focusId: null } : t,
            ),
          );
        }}
        searchFocusSignal={searchFocusSignal}
        search={active.search}
        onSearch={(q) => patch({ search: q, sel: [] })}
        focusSignal={focusSignal}
        onInvalidPath={(value) => showToast(tr("toast_notFoundDemo", { value }))}
        t={tr}
      />

      <div className="workspace">
        <NavPane
          current={active.loc}
          onNavigate={navigate}
          resolveLoc={(k) => locFor(k, sys)}
          drives={HAS_FS ? (sys?.drives ?? []) : null}
          dropLoc={dropLoc}
          onDragOverDest={handleDragOverDest}
          onDropDest={handleDropDest}
          openTabs={tabs.map((tb) => ({
            id: tb.id,
            title:
              tb.loc === "Home"
                ? tr("nav_home")
                : tb.loc === "Gallery"
                  ? tr("nav_gallery")
                  : tb.loc === "RecycleBin"
                    ? tr("nav_recycle")
                    : tb.loc === "Shelf"
                      ? tr("nav_shelf")
                      : tb.loc === "GlobalSearch"
                        ? tr("search_global")
                        : tb.loc === "Network"
                          ? tr("nav_network")
                          : pathOfLoc(tb.loc)
                            ? tb.loc.split(/[\\/]/).filter(Boolean).pop() ?? tb.loc
                            : tb.loc,
          }))}
          activeTabId={activeId}
          onSelectTab={(id) => setActiveId(id)}
          onCloseTab={closeTab}
          workspaces={workspaces}
          onApplyWorkspace={(name) => {
            const ws = workspaces.find((w) => w.name === name);
            if (ws) applyWorkspace(ws);
          }}
          onOpenWorkspaces={() => setShowWorkspaces(true)}
          tags={store.tags.map((tg) => ({ ...tg, count: sidebarTagCounts[tg.id] ?? 0 }))}
          onOpenTag={(id) => navigate(`tag:${id}`)}
          onOpenSettings={() => setShowSettings(true)}
          t={tr}
        />
        <main className="content-host" ref={hostRef}>
          <div key={activeId} className="content-main tab-fade" style={splitOpen ? { flexGrow: splitRatio * 100 } : undefined}>
            <Content
              view={viewData}
              items={sortedItems}
              mode={active.view}
              selected={selected}
              query={active.search}
              sortKey={active.sortKey}
              sortDir={active.sortDir}
              tags={store.tags}
              metaOf={getMetaFor}
              onSelect={selectItem}
              onOpen={openItem}
              onContext={(e, item) => {
                e.preventDefault();
                e.stopPropagation();
                if (item && !active.sel.includes(item.id)) patch({ sel: [item.id] });
                setCtx({ x: e.clientX, y: e.clientY, item });
              }}
              onSort={(key) => sortBy(key)}
              onClearSelection={() => patch({ sel: [] })}
              loading={loadingLoc === active.loc || loadingLoc === "search:" + active.loc}
              error={errorLoc[active.loc] ?? null}
              onRetry={refresh}
              searchKind={active.searchKind}
              onSearchKind={(k) => patch({ searchKind: k })}
              searchDate={active.searchDate}
              onSearchDate={(d) => patch({ searchDate: d })}
              searchSize={active.searchSize}
              searchContentOn={active.searchContent && !!active.search.trim()}
              onToggleSearchContent={(v) => patch({ searchContent: v })}
              contentHits={contentHits}
              contentScanned={contentScanned}
              contentLoading={contentLoading}
              onOpenHit={(hit) =>
                openItem({
                  id: hit.path,
                  name: hit.name,
                  kind: "file",
                  ext: hit.name.split(".").pop()?.toUpperCase(),
                  absPath: hit.path,
                })
              }
              onSearchSize={(s) => patch({ searchSize: s })}
              onRestoreSelected={() => void doRestore(selectedItems)}
              onDeleteForeverSelected={() => void doDeleteForever(selectedItems)}
              onEmptyRecycle={() => void doEmptyRecycle()}
              renamingId={renamingId}
              onCommitRename={commitRename}
              onCancelRename={() => setRenamingId(null)}
              groupBy={active.groupBy}
              hideExtensions={folderOpts.hideExtensions}
              docPreviews={folderOpts.docPreviews}
              focusId={active.focusId}
              onMarqueeSelect={(ids) => patch({ sel: ids, focusId: ids[0] ?? null })}
              onItemDragStart={handleItemDragStart}
              onItemDragEnd={handleItemDragEnd}
              onDragOverDest={handleDragOverDest}
              onDropDest={handleDropDest}
              dropLoc={dropLoc}
              t={tr}
            />
          </div>
          {splitOpen && (
            <>
            <div className="split-divider" onMouseDown={onDividerDown} />
            <SplitPane
              style={{ flexGrow: (1 - splitRatio) * 100 }}
              onViewChange={(v) => setPane2((p) => ({ ...p, view: v }))}
              loc={pane2.loc}
              view={pane2.view}
              sortKey={pane2.sortKey}
              sortDir={pane2.sortDir}
              groupBy={pane2.groupBy}
              tags={store.tags}
              metaOf={(item) => store.get(metaKeyOf(item, pane2.loc))}
              hideExtensions={folderOpts.hideExtensions}
              showHidden={folderOpts.showHidden}
              sync={splitSync}
              fallbackPath={sys?.folders.home ?? null}
              onNavigate={(loc) => setPane2((p) => ({ ...p, loc }))}
              onOpen={(item) => openItem(item)}
              onContext={(e, item) => {
                e.preventDefault();
                e.stopPropagation();
                if (item) patch({ sel: [item.id] });
                setCtx({ x: e.clientX, y: e.clientY, item });
              }}
              onSortChange={(key) =>
                setPane2((p) =>
                  p.sortKey === key
                    ? { ...p, sortDir: (p.sortDir === 1 ? -1 : 1) as 1 | -1 }
                    : { ...p, sortKey: key, sortDir: 1 as const },
                )
              }
              onToggleSync={() => setSplitSync((s) => !s)}
              onCloseSplit={() => setSplitOpen(false)}
              tr={tr}
            />
            </>
          )}
          {panelOpen && (
            <DetailsPane
              items={selectedItems}
              tags={store.tags}
              metaOf={getMetaFor}
              location={viewData.crumbs.map((c) => c.label).join(" / ")}
              docPreviews={folderOpts.docPreviews}
              onToggleTag={toggleTagForSelection}
              onToggleLabel={toggleLabelForSelection}
              onComment={commentForSelection}
              onNewTag={openNewTag}
              onManageTags={openManageTags}
              onClose={() => setPanelOpen(false)}
              onPreview={(item) => {
                if (item.absPath) openRealFile(item);
              }}
              t={tr}
            />
          )}
        </main>
      </div>

      <StatusBar
        count={sortedItems.length}
        selectedCount={active.sel.length}
        selectedSize={selectedSize}
        mode={active.view}
        onMode={(mode) => patch({ view: mode })}
        t={tr}
      />

      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          entries={makeEntries(ctx.item, ctx.legacy)}
          onClose={() => setCtx(null)}
        />
      )}

      {tabCtx && (
        <ContextMenu x={tabCtx.x} y={tabCtx.y} entries={makeTabEntries(tabCtx.id)} onClose={() => setTabCtx(null)} />
      )}

      <Suspense fallback={null}>
      {propsItems && (
        <PropertiesDialog
          items={propsItems}
          tags={store.tags}
          metaOf={getMetaFor}
          onClose={() => setPropsItems(null)}
        />
      )}

      {tagDialog && (
        <TagDialog
          key={tagDialog.tag?.id ?? "new"}
          initial={tagDialog.tag}
          onSave={saveTag}
          onDelete={removeTag}
          onClose={() => setTagDialog(null)}
        />
      )}

      {tagManager && (
        <TagManager
          tags={store.tags}
          counts={tagCounts}
          onCreate={openNewTag}
          onEdit={openEditTag}
          onDelete={(tag) => removeTag(tag.id)}
          onClose={() => setTagManager(false)}
        />
      )}

      {previewId &&
        (() => {
          const mediaItems = sortedItems.filter((i) => isImageItem(i) || isVideoItem(i));
          if (!mediaItems.some((i) => i.id === previewId)) return null;
          return (
            <Preview
              items={mediaItems}
              currentId={previewId}
              onClose={() => setPreviewId(null)}
              onSelect={setPreviewId}
              onOpenExternal={(it) => {
                setPreviewId(null);
                openRealFile(it);
              }}
            />
          );
        })()}

      {updateState && (
        <UpdateDialog
          state={updateState}
          onDownload={() => void window.winApi?.downloadUpdate?.()}
          onCancelDownload={() => void window.winApi?.cancelUpdate?.()}
          onInstall={() => void window.winApi?.installUpdate?.()}
          onClose={() => setUpdateState(null)}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger}
          onResolve={resolveConfirm}
        />
      )}

      {showFolderOpts && (
        <FolderOptionsDialog
          opts={folderOpts}
          onChange={updateFolderOpts}
          iconTheme={iconTheme}
          onIconTheme={setIconTheme}
          onClose={() => setShowFolderOpts(false)}
          t={tr}
          lang={lang}
          onLang={changeLang}
        />
      )}

      {showChangelog && <ChangelogDialog lang={lang} t={tr} onClose={() => setShowChangelog(false)} />}

      {batchItems && (
        <BatchRenameDialog
          items={batchItems}
          onApply={applyBatchRename}
          onClose={() => setBatchItems(null)}
        />
      )}

      {showDuplicates && (
        <DuplicateDialog
          rootLabel={dupRootNow() ?? "—"}
          onScan={scanDuplicates}
          onScanSimilar={scanSimilarDuplicates}
          onTrash={trashDuplicates}
          onClose={() => setShowDuplicates(false)}
        />
      )}

      {showTagRules && (
        <TagRulesDialog
          rules={tagRules}
          tags={store.tags}
          autoApply={tagRulesAuto}
          onAutoApply={setTagRulesAuto}
          onChange={setTagRules}
          onApplyNow={() => {
            const n = applyTagRulesTo(viewData.items, active.loc);
            showToast(
              n > 0
                ? `Aturan tag diterapkan: tag ditambahkan ke ${n} item.`
                : tr("toast_rulesNone"),
            );
          }}
          onClose={() => setShowTagRules(false)}
        />
      )}

      {showNetDrive && (
        <NetworkDriveDialog
          freeLetters={freeNetLetters}
          initialMapped={mappedDrives}
          onLoadMapped={refreshMappedDrives}
          onMap={handleMapNetworkDrive}
          onDisconnect={handleDisconnectDrive}
          onClose={() => setShowNetDrive(false)}
        />
      )}

      {showExport && (
        <ExportDialog
          destLabel={destDirNow() ?? sys?.folders.home ?? "—"}
          hasSelection={selectedItems.length > 0}
          onExport={(opts) => void handleExport(opts)}
          onClose={() => setShowExport(false)}
        />
      )}

      {showImport && (
        <ImportDialog
          onLoad={planImport}
          onConfirm={confirmImport}
          onClose={() => setShowImport(false)}
        />
      )}

      {showShortcutWizard && (
        <ShortcutWizard
          onClose={() => setShowShortcutWizard(false)}
          onCreate={(target, name) => void createShortcutFromWizard(target, name)}
        />
      )}

      {shareItems && (
        <ShareDialog
          items={shareItems}
          tags={store.tags}
          metaOf={getMetaFor}
          onClose={() => setShareItems(null)}
          onOpenDefault={(it) => {
            setShareItems(null);
            openRealFile(it);
          }}
        />
      )}

      {paletteOpen && (
        <CommandPalette
          commands={paletteCommands}
          onClose={() => setPaletteOpen(false)}
        />
      )}

      {showWorkspaces && (
        <WorkspacesDialog
          workspaces={workspaces}
          onSave={saveWorkspace}
          onApply={applyWorkspace}
          onDelete={deleteWorkspace}
          onClose={() => setShowWorkspaces(false)}
        />
      )}

      {showSettings && (
        <SettingsDialog
          theme={theme}
          onTheme={setTheme}
          palette={palette}
          onPalette={setPalette}
          accent={accent}
          onAccent={setAccent}
          bg={bg}
          onBg={setBg}
          scale={uiScale}
          onScale={setUiScale}
          lang={lang}
          onLang={changeLang}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showCustomize && (
        <CustomizeDialog
          hiddenCmds={hiddenCmds}
          onToggle={(id) =>
            setHiddenCmds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
          }
          onReset={() => setHiddenCmds([])}
          onClose={() => setShowCustomize(false)}
        />
      )}

      {conflictItems && <ConflictDialog items={conflictItems} onResolve={resolveConflicts} />}
      </Suspense>

      {showProgress &&
        copyProgress &&
        (() => {
          const pct =
            copyProgress.total > 0
              ? Math.min(100, Math.round((copyProgress.done / copyProgress.total) * 100))
              : 0;
          return (
            <div className="copy-progress" role="status">
              <div className="copy-progress-head">
                <span>{copyProgress.mode === "move" ? tr("copy_moving") : tr("copy_copying")}</span>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => void window.winApi?.fs?.cancelCopy(copyProgress.opId)}
                >
                  {tr("cancel")}
                </button>
              </div>
              <div className="copy-progress-file" title={copyProgress.current}>
                {lastSegment(copyProgress.current)}
              </div>
              <div className="copy-bar">
                <span style={{ width: `${pct}%` }} />
              </div>
              <div className="copy-progress-meta">
                {copyProgress.total > 0
                  ? `${fmtSize(copyProgress.done)} dari ${fmtSize(copyProgress.total)} · ${pct}%`
                  : "Memproses…"}
              </div>
            </div>
          );
        })()}

      {toast && (
        <div className="toast" role="status">
          <Icon g={G.info} size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
      </TranslateContext.Provider>
    </IconThemeProvider>
  );
}
