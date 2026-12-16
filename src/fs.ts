import { getView, typeOf, type Crumb, type FolderView, type FsItem } from "./data";
import type { SearchDate, SearchKind, SearchSize } from "./types";

/** True when running inside Electron with the fs bridge exposed (preload.cjs). */
export const HAS_FS = typeof window !== "undefined" && !!window.winApi?.fs;

export type ShellFolders = FsShellFolders;
export type DriveInfo = FsDriveInfo;

export interface SysInfo {
  folders: ShellFolders;
  drives: DriveInfo[];
}

export type SpecialFolderKind =
  | "desktop"
  | "downloads"
  | "documents"
  | "pictures"
  | "music"
  | "videos";

let activeSysFolders: ShellFolders | null = null;

/** Remember known shell folders so folder icons can be personalised anywhere. */
export function setActiveSys(sys: SysInfo | null): void {
  activeSysFolders = sys?.folders ?? null;
}

/** Which special shell folder (if any) does this absolute path represent? */
export function specialFolderKind(absPath?: string): SpecialFolderKind | null {
  if (!absPath || !activeSysFolders) return null;
  const f = activeSysFolders;
  const pairs: [SpecialFolderKind, string][] = [
    ["desktop", f.desktop],
    ["downloads", f.downloads],
    ["documents", f.documents],
    ["pictures", f.pictures],
    ["music", f.music],
    ["videos", f.videos],
  ];
  for (const [kind, p] of pairs) {
    if (p && samePath(absPath, p)) return kind;
  }
  return null;
}

const IMAGE_EXTS = new Set([
  "JPG", "JPEG", "PNG", "GIF", "WEBP", "BMP", "AVIF", "SVG", "ICO", "TIF", "TIFF",
]);

/* ------------------------------------------------------------------ */
/*  Paths & locations                                                  */
/* ------------------------------------------------------------------ */

/** Location key for a real directory: `dir:<encodeURIComponent(absPath)>`. */
export function dirLoc(absPath: string): string {
  return `dir:${encodeURIComponent(absPath)}`;
}

export function isDirLoc(loc: string): boolean {
  return loc.startsWith("dir:");
}

export function pathOfLoc(loc: string): string | null {
  if (!isDirLoc(loc)) return null;
  try {
    return decodeURIComponent(loc.slice(4));
  } catch {
    return null;
  }
}

/** lowercase, backslashes, no trailing separator (except a drive root). */
export function normPath(p: string): string {
  const s = p.replace(/\//g, "\\").toLowerCase();
  return s.length > 3 ? s.replace(/\\+$/, "") : s;
}

export function samePath(a: string, b: string): boolean {
  return normPath(a) === normPath(b);
}

export function isUnderPath(child: string, parent: string): boolean {
  const c = normPath(child);
  const par = normPath(parent);
  return c === par || c.startsWith(par.endsWith("\\") ? par : `${par}\\`);
}

export function parentDir(p: string): string {
  const s = p.replace(/[\\/]+$/, "");
  const idx = Math.max(s.lastIndexOf("\\"), s.lastIndexOf("/"));
  if (idx < 0) return "";
  if (idx === 2 && /^[a-zA-Z]:/.test(s)) return s.slice(0, 3);
  return s.slice(0, idx);
}

export function lastSegment(p: string): string {
  const s = p.replace(/[\\/]+$/, "");
  const idx = Math.max(s.lastIndexOf("\\"), s.lastIndexOf("/"));
  return idx >= 0 ? s.slice(idx + 1) : s;
}

/* ------------------------------------------------------------------ */
/*  Labels                                                             */
/* ------------------------------------------------------------------ */

export function driveLabel(d: DriveInfo): string {
  return d.label ? `${d.label} (${d.letter}:)` : `Local Disk (${d.letter}:)`;
}

export function friendlyLabel(absPath: string, sys: SysInfo | null): string {
  if (sys) {
    const f = sys.folders;
    const known: [string, string][] = [
      [f.desktop, "Desktop"],
      [f.documents, "Dokumen"],
      [f.downloads, "Unduhan"],
      [f.pictures, "Gambar"],
      [f.music, "Musik"],
      [f.videos, "Video"],
      [f.onedrive, "OneDrive"],
    ];
    for (const [path, label] of known) {
      if (samePath(absPath, path)) return label;
    }
    const drive = sys.drives.find((d) => samePath(d.path, absPath));
    if (drive) return driveLabel(drive);
  }
  return lastSegment(absPath) || absPath;
}

/** Translate a logical key ("Desktop", "OneDrive", …) to its real location. */
export function locFor(logical: string, sys: SysInfo | null): string {
  if (!sys) return logical;
  const map: Record<string, string> = {
    Desktop: sys.folders.desktop,
    Downloads: sys.folders.downloads,
    Documents: sys.folders.documents,
    Pictures: sys.folders.pictures,
    Music: sys.folders.music,
    Videos: sys.folders.videos,
    OneDrive: sys.folders.onedrive,
  };
  const p = map[logical];
  return p ? dirLoc(p) : logical;
}

/* ------------------------------------------------------------------ */
/*  Breadcrumbs & views                                                */
/* ------------------------------------------------------------------ */

function genericCrumbs(absPath: string, sys: SysInfo | null): Crumb[] {
  const parts = absPath.split("\\").filter((p) => p.length > 0);
  const crumbs: Crumb[] = [];
  let acc = "";
  let start = 0;
  if (/^[a-zA-Z]:$/.test(parts[0] ?? "")) {
    acc = `${parts[0]}\\`;
    crumbs.push({ label: friendlyLabel(acc, sys), key: dirLoc(acc) });
    start = 1;
  } else if (absPath.startsWith("\\\\") && parts.length >= 1) {
    crumbs.push({ label: "Jaringan", key: "Network" });
    if (parts.length >= 2) {
      acc = `\\\\${parts[0]}\\${parts[1]}`;
      start = 2;
    } else {
      acc = `\\\\${parts[0]}`;
      start = 1;
    }
    crumbs.push({ label: acc, key: dirLoc(acc) });
  }
  for (let i = start; i < parts.length; i++) {
    acc = acc ? `${acc.replace(/\\+$/, "")}\\${parts[i]}` : parts[i];
    crumbs.push({ label: parts[i], key: dirLoc(acc) });
  }
  return crumbs.length ? crumbs : [{ label: absPath }];
}

export function buildCrumbs(absPath: string, sys: SysInfo | null): Crumb[] {
  if (!sys) return genericCrumbs(absPath, sys);
  const f = sys.folders;

  if (isUnderPath(absPath, f.onedrive)) {
    const crumbs: Crumb[] = [{ label: "OneDrive", key: dirLoc(f.onedrive) }];
    if (samePath(absPath, f.onedrive)) return crumbs;
    const base = f.onedrive.replace(/\\+$/, "");
    let acc = f.onedrive;
    for (const seg of absPath.slice(base.length).split("\\").filter(Boolean)) {
      acc = `${acc.replace(/\\+$/, "")}\\${seg}`;
      crumbs.push({ label: friendlyLabel(acc, sys), key: dirLoc(acc) });
    }
    return crumbs;
  }

  const knownRoots = [f.desktop, f.documents, f.downloads, f.pictures, f.music, f.videos];
  const root = knownRoots.find((r) => isUnderPath(absPath, r));
  if (root) {
    const crumbs: Crumb[] = [
      { label: "PC Ini", key: "This PC" },
      { label: friendlyLabel(root, sys), key: dirLoc(root) },
    ];
    if (samePath(absPath, root)) return crumbs;
    const base = root.replace(/\\+$/, "");
    let acc = root;
    for (const seg of absPath.slice(base.length).split("\\").filter(Boolean)) {
      acc = `${acc.replace(/\\+$/, "")}\\${seg}`;
      crumbs.push({ label: seg, key: dirLoc(acc) });
    }
    return crumbs;
  }

  return genericCrumbs(absPath, sys);
}

export function buildDirView(absPath: string, sys: SysInfo | null, items: FsItem[]): FolderView {
  return {
    key: dirLoc(absPath),
    title: friendlyLabel(absPath, sys),
    kind: "folder",
    crumbs: buildCrumbs(absPath, sys),
    items,
  };
}

export function titleOfLoc(loc: string, sys: SysInfo | null): string {
  const zp = zipLocParts(loc);
  if (zp) return zp.inner ? lastSegment(zp.inner) : lastSegment(zp.zipPath);
  const p = pathOfLoc(loc);
  if (p) return friendlyLabel(p, sys);
  return getView(loc).title;
}

/* ------------------------------------------------------------------ */
/*  ZIP archive locations: `zip:<encoded zipPath>|<encoded inner>`     */
/* ------------------------------------------------------------------ */

export function zipLoc(zipPath: string, inner = ""): string {
  return `zip:${encodeURIComponent(zipPath)}|${encodeURIComponent(inner)}`;
}

export function isZipLoc(loc: string): boolean {
  return loc.startsWith("zip:");
}

export function zipLocParts(loc: string): { zipPath: string; inner: string } | null {
  if (!isZipLoc(loc)) return null;
  const rest = loc.slice(4);
  const bar = rest.indexOf("|");
  if (bar < 0) return null;
  try {
    return {
      zipPath: decodeURIComponent(rest.slice(0, bar)),
      inner: decodeURIComponent(rest.slice(bar + 1)),
    };
  } catch {
    return null;
  }
}

export function buildZipView(zipPath: string, inner: string, sys: SysInfo | null, items: FsItem[]): FolderView {
  const crumbs: Crumb[] = [
    ...buildCrumbs(parentDir(zipPath), sys),
    { label: lastSegment(zipPath), key: zipLoc(zipPath, "") },
  ];
  if (inner) {
    let acc = "";
    for (const seg of inner.split("/").filter(Boolean)) {
      acc = acc ? `${acc}/${seg}` : seg;
      crumbs.push({ label: seg, key: zipLoc(zipPath, acc) });
    }
  }
  return {
    key: zipLoc(zipPath, inner),
    title: inner ? lastSegment(inner) : lastSegment(zipPath),
    kind: "zip",
    crumbs,
    items,
  };
}

export async function fetchZipEntries(zipPath: string): Promise<ZipEntry[]> {
  const api = window.winApi?.fs;
  if (!api) throw new Error("ZIP hanya tersedia di aplikasi Electron.");
  const ext = zipPath.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "zip") return api.zipList(zipPath);
  return api.archiveList(zipPath);
}

export async function fetchIndexSearch(query: string): Promise<FsItem[] | null> {
  if (!window.winApi?.fs?.searchIndex) return null;
  const raw = await window.winApi.fs.searchIndex(query);
  return raw ? raw.map(rawToFsItem) : null;
}

/** True for a UNC computer root like `\\HOST` (no share segment yet). */
export function isComputerRootPath(p: string): boolean {
  return /^\\\\[^\\]+\\?$/.test(p);
}

/** True when a path lives on Google Drive (DriveFS folder or a Google Drive mount). */
export function isGoogleDrivePath(p: string, sys?: SysInfo | null): boolean {
  if (/\\Google\\DriveFS\\/i.test(p) || /\\Google Drive\\/i.test(p)) return true;
  if (sys) {
    const m = p.match(/^([a-zA-Z]):\\/);
    if (m) {
      const d = sys.drives.find((d) => d.letter.toLowerCase() === m[1].toLowerCase());
      if (d && /google drive/i.test(d.label)) return true;
    }
  }
  return false;
}

export async function fetchNetworkComputers(): Promise<FsItem[]> {
  const api = window.winApi?.fs;
  if (!api) return [];
  const names = await api.listNetworkComputers();
  return names.map((host) => {
    const unc = `\\\\${host}`;
    return {
      id: `net:${unc}`,
      name: host,
      kind: "drive" as const,
      type: "Komputer",
      absPath: unc,
      target: dirLoc(unc),
    };
  });
}

export async function fetchNetworkShares(uncRoot: string): Promise<FsItem[]> {
  const api = window.winApi?.fs;
  if (!api) return [];
  const host = uncRoot.replace(/\\/g, "");
  const shares = await api.listNetworkShares(host);
  return shares
    .filter((s) => s.type !== "IPC")
    .map((s) => {
      const unc = `\\\\${host}\\${s.name}`;
      return {
        id: `netshare:${unc}`,
        name: s.name,
        kind: "folder" as const,
        type: "Folder Jaringan",
        absPath: unc,
        target: dirLoc(unc),
      };
    });
}

function zipChildItem(zipPath: string, entryPrefix: string, explicit: ZipEntry | undefined, isDir: boolean): FsItem {
  const name = entryPrefix.split("/").pop() ?? entryPrefix;
  const dot = name.lastIndexOf(".");
  const ext = !isDir && dot > 0 ? name.slice(dot + 1).toUpperCase() : undefined;
  return {
    id: `zip:${zipPath}|${entryPrefix}`,
    name,
    kind: isDir ? "folder" : "file",
    ext,
    bytes: explicit && !explicit.isDir ? explicit.size : undefined,
    ts: explicit?.mtime || undefined,
    type: isDir ? "Folder File" : typeOf(ext),
    target: isDir ? zipLoc(zipPath, entryPrefix) : `${zipPath}!${entryPrefix}`,
    zipPath,
    zipEntry: entryPrefix,
  };
}

export function zipChildrenOf(entries: ZipEntry[], zipPath: string, inner: string): FsItem[] {
  const prefix = inner ? `${inner}/` : "";
  const byChild = new Map<string, { explicit?: ZipEntry; isDir: boolean }>();
  for (const e of entries) {
    const name = e.name.replace(/\\/g, "/");
    if (prefix && !name.startsWith(prefix)) continue;
    const rest = prefix ? name.slice(prefix.length) : name;
    if (!rest) continue;
    const seg = rest.split("/")[0];
    if (!seg) continue;
    const cur = byChild.get(seg) ?? { explicit: undefined, isDir: false };
    if (rest.includes("/") || e.isDir) cur.isDir = true;
    if (rest === seg || rest === `${seg}/`) cur.explicit = e;
    byChild.set(seg, cur);
  }
  return [...byChild.entries()].map(([seg, info]) =>
    zipChildItem(zipPath, `${prefix}${seg}`, info.explicit, info.isDir),
  );
}

export function zipFlatItems(entries: ZipEntry[], zipPath: string): FsItem[] {
  return entries
    .filter((e) => !e.isDir)
    .map((e) => {
      const full = e.name.replace(/\\/g, "/");
      const item = zipChildItem(zipPath, full, e, false);
      const idx = full.lastIndexOf("/");
      item.path = idx >= 0 ? full.slice(0, idx) : undefined;
      return item;
    });
}

/* ------------------------------------------------------------------ */
/*  Items                                                              */
/* ------------------------------------------------------------------ */

export function rawToFsItem(raw: FsRawItem): FsItem {
  const kind = raw.isDirectory ? "folder" : raw.ext === "LNK" ? "shortcut" : "file";
  return {
    id: raw.path,
    name: raw.name,
    kind,
    ext: raw.isDirectory ? undefined : raw.ext || undefined,
    bytes: raw.isDirectory ? undefined : raw.size,
    ts: raw.mtime || undefined,
    created: raw.birthtime || undefined,
    accessed: raw.atime || undefined,
    type: raw.isDirectory ? "Folder File" : typeOf(raw.ext || undefined),
    absPath: raw.path,
    cloud: raw.cloud === "pinned" || raw.cloud === "online" ? raw.cloud : undefined,
    target: raw.isDirectory ? dirLoc(raw.path) : undefined,
  };
}

export function driveToFsItem(d: DriveInfo): FsItem {
  return {
    id: `drive-${d.letter}`,
    name: driveLabel(d),
    kind: "drive",
    type: "Disk Lokal",
    totalBytes: d.total || undefined,
    freeBytes: d.free || undefined,
    absPath: d.path,
    target: dirLoc(d.path),
  };
}

const QUICK_DEFS: { key: keyof ShellFolders; label: string }[] = [
  { key: "desktop", label: "Desktop" },
  { key: "downloads", label: "Unduhan" },
  { key: "documents", label: "Dokumen" },
  { key: "pictures", label: "Gambar" },
  { key: "music", label: "Musik" },
  { key: "videos", label: "Video" },
];

export function quickAccessItems(sys: SysInfo): FsItem[] {
  return QUICK_DEFS.map(({ key, label }) => {
    const p = sys.folders[key];
    return {
      id: `qa-${key}`,
      name: label,
      kind: "folder" as const,
      type: "Folder File",
      absPath: p,
      path: p,
      target: dirLoc(p),
    };
  });
}

export function thisPcItems(sys: SysInfo): FsItem[] {
  const folders = QUICK_DEFS.map(({ key, label }) => {
    const p = sys.folders[key];
    return {
      id: `pc-${key}`,
      name: label,
      kind: "folder" as const,
      type: "Folder File",
      absPath: p,
      target: dirLoc(p),
    };
  });
  return [...folders, ...sys.drives.map(driveToFsItem)];
}

/* ------------------------------------------------------------------ */
/*  Real thumbnails (media:// protocol served by the main process)     */
/* ------------------------------------------------------------------ */

export function isImageItem(item: FsItem): boolean {
  return !!item.ext && IMAGE_EXTS.has(item.ext.toUpperCase());
}

const VIDEO_EXTS = new Set(["MP4", "WEBM", "MOV", "M4V", "MKV"]);

export function isVideoItem(item: FsItem): boolean {
  return !!item.ext && VIDEO_EXTS.has(item.ext.toUpperCase());
}

/**
 * media:// URL for an item. By default asks the main process for a cached
 * downscaled thumbnail (fast lists/grids); pass thumb=false for the full
 * original (preview). Videos have no thumbnails — <img> callers get null.
 */
export function mediaSrcFor(item: FsItem, thumb = true): string | null {
  if (!HAS_FS || !item.absPath) return null;
  if (isImageItem(item)) {
    return `media://view?path=${encodeURIComponent(item.absPath)}${thumb ? "&thumb=1" : ""}&v=${item.ts ?? 0}`;
  }
  if (!thumb && isVideoItem(item)) {
    return `media://view?path=${encodeURIComponent(item.absPath)}&v=${item.ts ?? 0}`;
  }
  return null;
}

export function mediaUrlForPath(p: string): string {
  return `media://view?path=${encodeURIComponent(p)}`;
}

const SHELL_THUMB_EXTS = new Set(["PDF"]);

/** Files with a content preview: PDF (halaman pertama via pdf.js). */
export function shellThumbEligible(item: FsItem): boolean {
  return (
    !!item.absPath &&
    item.kind === "file" &&
    !!item.ext &&
    SHELL_THUMB_EXTS.has(item.ext.toUpperCase())
  );
}

/* ------------------------------------------------------------------ */
/*  IPC wrappers                                                       */
/* ------------------------------------------------------------------ */

export async function fetchDir(
  absPath: string,
  includeHidden = false,
  cloudHint = false,
): Promise<FsItem[]> {
  const raw = await window.winApi!.fs!.listDir(absPath, includeHidden, cloudHint);
  return raw.map(rawToFsItem);
}

export async function fetchItemByPath(p: string): Promise<FsItem | null> {
  if (!window.winApi?.fs) return null;
  const raw = await window.winApi.fs.stat(p);
  return raw ? rawToFsItem(raw) : null;
}

export async function fetchGlobalSearch(query: string): Promise<FsItem[]> {
  if (!window.winApi?.fs?.searchGlobal) return [];
  const raw = await window.winApi.fs.searchGlobal(query);
  return raw.map(rawToFsItem);
}

export async function fetchByKind(dirs: string[], exts: string[]): Promise<FsItem[]> {
  if (!window.winApi?.fs?.listKind) return [];
  const raw = await window.winApi.fs.listKind(dirs, exts);
  return raw.map(rawToFsItem);
}

/* ---------------- search ---------------- */

const DOCUMENT_EXTS = new Set([
  "DOC", "DOCX", "XLS", "XLSX", "PPT", "PPTX", "PDF", "TXT", "MD", "CSV", "ODT", "ODS", "ODP", "RTF",
]);
const MUSIC_EXTS = new Set(["MP3", "WAV", "FLAC", "AAC", "OGG", "M4A", "WMA"]);

export function kindMatches(item: FsItem, kind: SearchKind): boolean {
  switch (kind) {
    case "all":
      return true;
    case "folder":
      return item.kind === "folder" || item.kind === "drive";
    case "document":
      return !!item.ext && DOCUMENT_EXTS.has(item.ext.toUpperCase());
    case "image":
      return isImageItem(item);
    case "video":
      return isVideoItem(item);
    case "music":
      return !!item.ext && MUSIC_EXTS.has(item.ext.toUpperCase());
    case "other":
      return (
        item.kind === "file" &&
        !kindMatches(item, "document") &&
        !isImageItem(item) &&
        !isVideoItem(item) &&
        !(item.ext && MUSIC_EXTS.has(item.ext.toUpperCase()))
      );
  }
}

/** Root folder a recursive search scans for the given location (null = no deep search). */
export function matchesSearchDate(item: FsItem, key: SearchDate): boolean {
  if (key === "all") return true;
  if (!item.ts) return false;
  const now = Date.now();
  switch (key) {
    case "today":
      return new Date(item.ts).toDateString() === new Date(now).toDateString();
    case "week":
      return now - item.ts <= 7 * 864e5;
    case "month":
      return now - item.ts <= 30 * 864e5;
    case "year":
      return new Date(item.ts).getFullYear() === new Date(now).getFullYear();
  }
}

export function matchesSearchSize(item: FsItem, key: SearchSize): boolean {
  if (key === "all") return true;
  if (item.kind === "folder" || item.kind === "drive") return false;
  const b = item.bytes ?? 0;
  switch (key) {
    case "empty":
      return b === 0;
    case "tiny":
      return b > 0 && b <= 16 * 1024;
    case "small":
      return b > 16 * 1024 && b <= 1024 * 1024;
    case "medium":
      return b > 1024 * 1024 && b <= 128 * 1024 * 1024;
    case "large":
      return b > 128 * 1024 * 1024;
  }
}

export function searchRootOf(loc: string, sys: SysInfo | null): string | null {
  if (!sys) return null;
  const p = pathOfLoc(loc);
  if (p) return p;
  if (loc === "Gallery") return sys.folders.pictures;
  if (loc === "Home" || loc === "This PC") return sys.folders.home;
  return null;
}

export async function fetchSearch(
  root: string,
  includeHidden = false,
): Promise<{ items: FsItem[]; truncated: boolean }> {
  const res = await window.winApi!.fs!.search(root, includeHidden);
  return { items: res.items.map(rawToFsItem), truncated: res.truncated };
}

export async function fetchRecycleBin(): Promise<FsItem[]> {
  const raw = await window.winApi!.fs!.listRecycleBin();
  return raw.map((r) => ({
    ...rawToFsItem(r),
    id: r.infoPath ?? r.path,
    originalPath: r.originalPath,
    infoPath: r.infoPath,
  }));
}

/* ---------------- metadata export/import ---------------- */

export interface ExportRow {
  name: string;
  path: string;
  type: string;
  size: number;
  modified: string;
  tags: string[];
  labels: string[];
  comment: string;
  hasTagsField: boolean;
  hasLabelsField: boolean;
  hasCommentField: boolean;
}

export interface ImportMatch {
  key: string;
  name: string;
  tags: string[];
  labels: string[];
  comment: string;
  hasTags: boolean;
  hasLabels: boolean;
  hasComment: boolean;
}

export interface ImportPlan {
  matched: ImportMatch[];
  unmatched: number;
  newTags: string[];
  unknownLabels: string[];
}

function csvAllRows(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQ = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ";" || ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function parseMetaText(text: string, filename: string): ExportRow[] {
  const isJson =
    filename.toLowerCase().endsWith(".json") || text.trim().startsWith("[");
  if (isJson) {
    const arr = JSON.parse(text) as Record<string, unknown>[];
    if (!Array.isArray(arr)) throw new Error("Format JSON tidak dikenali.");
    const pick = (o: Record<string, unknown>, ...keys: string[]) => {
      for (const k of keys) if (k in o) return o[k];
      return undefined;
    };
    const strArr = (v: unknown): string[] =>
      Array.isArray(v) ? v.map(String) : typeof v === "string" && v ? [v] : [];
    return arr.map((o) => ({
      name: String(pick(o, "name", "Nama") ?? ""),
      path: String(pick(o, "path", "Path", "Jalur") ?? ""),
      type: String(pick(o, "type", "Jenis") ?? ""),
      size: Number(pick(o, "size", "Ukuran") ?? 0) || 0,
      modified: String(pick(o, "modified", "TanggalDiubah") ?? ""),
      tags: strArr(pick(o, "tags", "Tag")),
      labels: strArr(pick(o, "labels", "Label")),
      comment: String(pick(o, "comment", "Komentar") ?? ""),
      hasTagsField: "tags" in o || "Tag" in o,
      hasLabelsField: "labels" in o || "Label" in o,
      hasCommentField: "comment" in o || "Komentar" in o,
    }));
  }
  const rows = csvAllRows(text);
  if (rows.length < 1) throw new Error("File kosong.");
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iName = col("nama", "name");
  const iPath = col("path", "jalur");
  const iType = col("jenis", "type");
  const iSize = col("ukuran", "size");
  const iDate = col("tanggaldiubah", "modified", "tanggal");
  const iTags = col("tag", "tags");
  const iLabels = col("label", "labels");
  const iComment = col("komentar", "comment");
  if (iName < 0 && iPath < 0) throw new Error("Header CSV tidak dikenali.");
  const splitCell = (v: string | undefined) =>
    (v ?? "")
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
  return rows.slice(1).map((r) => ({
    name: (iName >= 0 ? r[iName] : "")?.trim() ?? "",
    path: (iPath >= 0 ? r[iPath] : "")?.trim() ?? "",
    type: (iType >= 0 ? r[iType] : "")?.trim() ?? "",
    size: Number((iSize >= 0 ? r[iSize] : "") ?? 0) || 0,
    modified: (iDate >= 0 ? r[iDate] : "")?.trim() ?? "",
    tags: splitCell(iTags >= 0 ? r[iTags] : undefined),
    labels: splitCell(iLabels >= 0 ? r[iLabels] : undefined),
    comment: (iComment >= 0 ? r[iComment] : "") ?? "",
    hasTagsField: iTags >= 0,
    hasLabelsField: iLabels >= 0,
    hasCommentField: iComment >= 0,
  }));
}

export function composeMetaCsv(rows: ExportRow[]): string {
  const esc = (v: string) => (/[";,\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const header = "Nama;Path;Jenis;Ukuran;TanggalDiubah;Tag;Label;Komentar";
  const lines = rows.map((r) =>
    [r.name, r.path, r.type, String(r.size || ""), r.modified, r.tags.join("|"), r.labels.join("|"), r.comment]
      .map((c) => esc(String(c)))
      .join(";"),
  );
  return "﻿" + [header, ...lines].join("\r\n") + "\r\n";
}

export function composeMetaJson(rows: ExportRow[]): string {
  return JSON.stringify(
    rows.map(({ hasTagsField: _t, hasLabelsField: _l, hasCommentField: _c, ...r }) => r),
    null,
    2,
  );
}

/** Split a file name into lowercase keyword tokens (camelCase/snake/kebab aware). */
export function keywordsFromName(name: string): string[] {
  const base = name.replace(/\.[^.]*$/, "");
  const spaced = base
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of spaced.split(/[^A-Za-z0-9]+/)) {
    const w = raw.toLowerCase();
    if (w.length < 2 || seen.has(w)) continue;
    seen.add(w);
    out.push(w);
  }
  return out;
}

/** Human-readable title from a file name (underscores/hyphens become spaces). */
export function titleFromName(name: string): string {
  return name
    .replace(/\.[^.]*$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface StockProfile {
  id: string;
  label: string;
  /** Marketplace label name; rows are filtered to items carrying it (when set). */
  labelName?: string;
  keywordLimit: number;
  columns: string[];
  row: (r: ExportRow, keywords: string[], title: string) => string[];
}

function stockKeywordsFor(r: ExportRow, limit: number): string[] {
  const set = new Set<string>(keywordsFromName(r.name));
  for (const t of r.tags) set.add(t.toLowerCase());
  for (const w of r.comment.split(/[^A-Za-z0-9]+/)) {
    if (w.length >= 3) set.add(w.toLowerCase());
  }
  return [...set].slice(0, limit);
}

const otherLabels = (r: ExportRow, own: string, max: number): string =>
  r.labels.filter((l) => l !== own).slice(0, max).join("|");

export const STOCK_PROFILES: StockProfile[] = [
  {
    id: "generic",
    label: "Generik (semua marketplace)",
    keywordLimit: 49,
    columns: ["filename", "title", "description", "keywords", "category", "internal_tags"],
    row: (r, kw, title) => [r.name, title, r.comment, kw.join(", "), r.labels[0] ?? "", r.tags.join("|")],
  },
  {
    id: "adobe-stock",
    label: "Adobe Stock",
    labelName: "Adobe Stock",
    keywordLimit: 49,
    columns: ["filename", "title", "keywords", "category"],
    row: (r, kw, title) => [r.name, title, kw.join(", "), otherLabels(r, "Adobe Stock", 1)],
  },
  {
    id: "shutterstock",
    label: "Shutterstock",
    labelName: "Shutterstock",
    keywordLimit: 50,
    columns: ["filename", "description", "keywords", "categories"],
    row: (r, kw, title) => [r.name, r.comment || title, kw.join(", "), otherLabels(r, "Shutterstock", 2)],
  },
  {
    id: "getty",
    label: "Getty Images / iStock",
    labelName: "Getty Images / iStock",
    keywordLimit: 50,
    columns: ["filename", "title", "description", "keywords"],
    row: (r, kw, title) => [r.name, title, r.comment, kw.join(", ")],
  },
  {
    id: "vecteezy",
    label: "Vecteezy",
    labelName: "Vecteezy",
    keywordLimit: 49,
    columns: ["filename", "title", "keywords"],
    row: (r, kw, title) => [r.name, title, kw.join(", ")],
  },
  {
    id: "alamy",
    label: "Alamy",
    labelName: "Alamy",
    keywordLimit: 50,
    columns: ["filename", "title", "keywords"],
    row: (r, kw, title) => [r.name, title, kw.join(", ")],
  },
  {
    id: "depositphotos",
    label: "Depositphotos",
    labelName: "Depositphotos",
    keywordLimit: 50,
    columns: ["filename", "title", "description", "keywords"],
    row: (r, kw, title) => [r.name, title, r.comment, kw.join(", ")],
  },
  {
    id: "123rf",
    label: "123RF",
    labelName: "123RF",
    keywordLimit: 50,
    columns: ["filename", "title", "description", "keywords"],
    row: (r, kw, title) => [r.name, title, r.comment, kw.join(", ")],
  },
  {
    id: "pond5",
    label: "Pond5",
    labelName: "Pond5",
    keywordLimit: 50,
    columns: ["filename", "title", "description", "keywords"],
    row: (r, kw, title) => [r.name, title, r.comment, kw.join(", ")],
  },
  {
    id: "pixtastock",
    label: "PIXTA",
    labelName: "PIXTA",
    keywordLimit: 49,
    columns: ["filename", "title", "keywords"],
    row: (r, kw, title) => [r.name, title, kw.join(", ")],
  },
  {
    id: "magnific",
    label: "Magnific",
    labelName: "Magnific",
    keywordLimit: 49,
    columns: ["filename", "title", "description", "keywords"],
    row: (r, kw, title) => [r.name, title, r.comment, kw.join(", ")],
  },
];

export function stockProfileById(id: string): StockProfile {
  return STOCK_PROFILES.find((p) => p.id === id) ?? STOCK_PROFILES[0];
}

/** Marketplace-ready upload CSV for the given profile (see STOCK_PROFILES). */
export function composeStockCsv(rows: ExportRow[], profileId = "generic"): string {
  const profile = stockProfileById(profileId);
  const esc = (v: string) => (/[";,\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = rows.map((r) => {
    const kw = stockKeywordsFor(r, profile.keywordLimit);
    return profile.row(r, kw, titleFromName(r.name)).map((c) => esc(String(c))).join(";");
  });
  return "﻿" + [profile.columns.join(";"), ...lines].join("\r\n") + "\r\n";
}

const EXTRA_KNOWN_EXTS = new Set([
  "EXE", "MSI", "ZIP", "RAR", "7Z", "ISO", "LNK", "JSON", "HTML", "HTM", "XML", "CSS", "JS", "TS",
  "EXE", "DLL", "SYS", "INI", "LOG",
]);

/** Whether Explorer would hide this extension behind "known file types". */
export function isKnownExt(ext?: string): boolean {
  if (!ext) return false;
  const e = ext.toUpperCase();
  return (
    DOCUMENT_EXTS.has(e) ||
    MUSIC_EXTS.has(e) ||
    IMAGE_EXTS.has(e) ||
    VIDEO_EXTS.has(e) ||
    EXTRA_KNOWN_EXTS.has(e)
  );
}

export type CopyDecision = "replace" | "skip" | "both";

export function fmtExposure(v: number): string {
  return v >= 1 ? `${v >= 10 ? Math.round(v) : v.toFixed(1)} dtk` : `1/${Math.round(1 / v)}`;
}

export function fmtFNumber(v: number): string {
  return `f/${v < 10 ? v.toFixed(1) : Math.round(v)}`;
}

export function fmtFocal(mm: number, eq?: number): string {
  const base = `${Math.round(mm)} mm`;
  return eq && Math.round(eq) !== Math.round(mm) ? `${base} (setara 35mm: ${Math.round(eq)} mm)` : base;
}

export interface ConflictItem {
  src: string;
  dest: string;
  conflict: boolean;
  isDirectory: boolean;
}

export async function fetchGalleryImages(picturesPath: string): Promise<FsItem[]> {
  const raw = await window.winApi!.fs!.listImages(picturesPath);
  return raw.map(rawToFsItem);
}

export async function statRealPath(p: string): Promise<FsRawItem | null> {
  return window.winApi!.fs!.stat(p);
}
