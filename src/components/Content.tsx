import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent, type MouseEvent, type CSSProperties, type ReactNode, type UIEvent } from "react";
import type { FsItem, FolderView } from "../data";
import { fmtCapacity, fmtDate, fmtSize } from "../format";
import { dirLoc, isKnownExt, isVideoItem, mediaSrcFor, mediaUrlForPath, shellThumbEligible, specialFolderKind } from "../fs";
import { groupOf } from "../grouping";
import { DriveIcon, FOLDER_DEFAULT_ICON, FOLDER_TAG_ICONS, FileIcon, G, GoogleDriveIcon, Icon, MSym, brandKindOf, isGoogleDriveItem } from "../icons";
import { LABELS, type ItemMeta, type LabelDef, type TagDef } from "../meta";
import type { GroupBy, SearchDate, SearchKind, SearchSize, SortKey, ViewMode } from "../types";
import { useScrollMetrics } from "../virtual";
import { LabelBadge, TagChip } from "./Chip";
import { MenuButton, MenuItem } from "./Menu";
import { VideoPoster } from "./VideoPoster";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

/* ---------------- virtualization metrics (must match styles.css) ---------------- */

/** Width / height of one tile per icon density. */
const GRID_METRICS: Record<string, { col: number; row: number }> = {
  small: { col: 92, row: 118 },
  medium: { col: 144, row: 170 },
  large: { col: 184, row: 204 },
  xlarge: { col: 248, row: 236 },
};
const GRID_GAP_X = 4;
const GRID_GAP_Y = 2;
const GRID_PAD_X = 4;
const GRID_PAD_Y = 4;
const GRID_PAD_BOTTOM = 16;
const GRID_HEAD_H = 32;
/** Only rows within this distance of the viewport are mounted. */
const OVERSCAN = 420;
/** Height of one row in the Detail table. */
const DETAIL_ROW_H = 28;
const DETAIL_HEAD_H = 33;
/** Height of one row in the Konten view. */
const CONTENT_ROW_H = 56;
const CONTENT_HEAD_H = 30;
/** Row geometry for Ubin (Tiles). */
const TILE_ROW_STEP = 78;
const TILE_ROW_H = 72;
const TILE_HEAD_H = 33;
/** Daftar column geometry (must match .list-cols). */
const LIST_ROW_H = 26;
const LIST_COL_W = 232;
const LIST_COL_GAP = 12;
const LIST_PAD_Y = 14;

/**
 * Row geometry for the Konten/Ubin/Daftar views, whose virtualization is not
 * wired yet. Kept together with the grid/detail metrics above so the values
 * stay in one place when those views are migrated.
 */
export const PENDING_VIEW_METRICS = {
  contentRowH: CONTENT_ROW_H,
  contentHeadH: CONTENT_HEAD_H,
  tileRowStep: TILE_ROW_STEP,
  tileRowH: TILE_ROW_H,
  tileHeadH: TILE_HEAD_H,
  listRowH: LIST_ROW_H,
  listColW: LIST_COL_W,
  listColGap: LIST_COL_GAP,
  listPadY: LIST_PAD_Y,
} as const;

interface ContentProps {
  view: FolderView;
  items: FsItem[];
  mode: ViewMode;
  selected: Set<string>;
  query: string;
  sortKey: SortKey;
  sortDir: 1 | -1;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  onSelect: (item: FsItem, e: MouseEvent) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
  onSort: (key: SortKey) => void;
  onClearSelection: () => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  renamingId?: string | null;
  onCommitRename?: (item: FsItem, name: string) => void;
  onCancelRename?: () => void;
  onMarqueeSelect?: (ids: string[]) => void;
  onItemDragStart?: (item: FsItem, e: ReactDragEvent) => void;
  onItemDragEnd?: () => void;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  dropLoc?: string | null;
  groupBy?: GroupBy;
  hideExtensions?: boolean;
  docPreviews?: boolean;
  searchKind?: SearchKind;
  onSearchKind?: (kind: SearchKind) => void;
  searchDate?: SearchDate;
  onSearchDate?: (d: SearchDate) => void;
  searchSize?: SearchSize;
  onSearchSize?: (s: SearchSize) => void;
  /** Full-text search mode: show content hits instead of name-filtered items. */
  searchContentOn?: boolean;
  onToggleSearchContent?: (v: boolean) => void;
  contentHits?: ContentHit[];
  contentScanned?: number;
  contentLoading?: boolean;
  onOpenHit?: (hit: ContentHit) => void;
  onRestoreSelected?: () => void;
  onDeleteForeverSelected?: () => void;
  onEmptyRecycle?: () => void;
  focusId?: string | null;
}

function displayName(item: FsItem, hideExt: boolean): string {
  if (!hideExt) return item.name;
  if (item.kind !== "file" && item.kind !== "shortcut") return item.name;
  const ext = item.ext;
  if (!ext || !isKnownExt(ext)) return item.name;
  const suffix = "." + ext.toLowerCase();
  return item.name.toLowerCase().endsWith(suffix) ? item.name.slice(0, -suffix.length) : item.name;
}

function sortIndicator(key: SortKey, sortKey: SortKey, sortDir: 1 | -1) {
  if (key !== sortKey) return null;
  return <Icon g={sortDir === 1 ? G.chevronUp : G.chevronDown} size={9} className="sort-arrow" />;
}

/* ------------------------------------------------------------------ */

/** Resolve an item's tag/label ids to their definitions (order preserved). */
function marksOf(item: FsItem, tags: TagDef[], metaOf: (item: FsItem) => ItemMeta) {
  const meta = metaOf(item);
  return {
    meta,
    tagDefs: meta.tags.map((id) => tags.find((t) => t.id === id)).filter((t): t is TagDef => !!t),
    labelDefs: meta.labels
      .map((id) => LABELS.find((l) => l.id === id))
      .filter((l): l is LabelDef => !!l),
  };
}

/** Folder body color: the first tag's color, tinted folders only. */
function folderTintOf(item: FsItem, tags: TagDef[], metaOf: (item: FsItem) => ItemMeta): string | undefined {
  if (item.kind !== "folder") return undefined;
  return marksOf(item, tags, metaOf).tagDefs[0]?.color;
}

/** Custom folder artwork for a folder: its first tag's icon, else the default. */
function folderAssetOf(item: FsItem, tags: TagDef[], metaOf: (item: FsItem) => ItemMeta): string | undefined {
  if (item.kind !== "folder" || specialFolderKind(item.absPath)) return undefined;
  const first = marksOf(item, tags, metaOf).tagDefs[0];
  return (first && FOLDER_TAG_ICONS[first.id]) || FOLDER_DEFAULT_ICON;
}

function ItemMarks({
  item,
  tags,
  metaOf,
  hideLabels = false,
}: {
  item: FsItem;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  /** Folders show their labels in the middle of the folder art instead. */
  hideLabels?: boolean;
}) {
  const { tagDefs, labelDefs } = marksOf(item, tags, metaOf);
  // Folder icons already show Selesai/Berjalan/Belum via their artwork,
  // so their pills under the folder name are redundant and hidden.
  const visibleTagDefs =
    item.kind === "folder"
      ? tagDefs.filter((t) => t.id !== "selesai" && t.id !== "berjalan" && t.id !== "belum")
      : tagDefs;
  const shownTotal = visibleTagDefs.length + (hideLabels ? 0 : labelDefs.length);
  if (!shownTotal) return <span className="marks marks-empty" />;

  const budget = 4;
  const shownTags = visibleTagDefs.slice(0, budget);
  const shownLabels = hideLabels
    ? []
    : labelDefs.slice(0, Math.max(0, budget - shownTags.length));
  const hidden = shownTotal - shownTags.length - shownLabels.length;
  return (
    <span className="marks">
      {shownTags.map((t) => (
        <span
          key={t.id}
          className="mark-tag"
          style={{ background: t.color } as CSSProperties}
          title={t.name}
          aria-label={t.name}
        >
          <MSym name={t.icon} size={12} fill />
        </span>
      ))}
      {shownLabels.map((l) => (
        <LabelBadge key={l.id} label={l} size={18} />
      ))}
      {hidden > 0 && <span className="marks-more">+{hidden}</span>}
    </span>
  );
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

/* ---------------- real shell icons (exe/lnk) ---------------- */

const SHELL_ICON_EXTS = new Set(["EXE", "DLL", "MSI", "SCR", "COM", "CPL"]);

function eligibleShellIcon(item: FsItem): boolean {
  return (
    !!item.absPath &&
    (item.kind === "shortcut" || (item.ext ? SHELL_ICON_EXTS.has(item.ext.toUpperCase()) : false))
  );
}

const shellIconCache = new Map<string, string | null>();

function ShellIcon({
  item,
  size,
  className,
}: {
  item: FsItem;
  size: number;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(() =>
    item.absPath ? shellIconCache.get(item.absPath) ?? null : null,
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const api = window.winApi?.fs;
    if (!api?.getFileIcon || !item.absPath) return;
    if (shellIconCache.has(item.absPath)) {
      setSrc(shellIconCache.get(item.absPath)!);
      return;
    }
    let cancelled = false;
    api
      .getFileIcon(item.absPath)
      .then((p) => {
        const url = p ? mediaUrlForPath(p) : null;
        shellIconCache.set(item.absPath!, url);
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        shellIconCache.set(item.absPath!, null);
      });
    return () => {
      cancelled = true;
    };
  }, [item.absPath]);
  if (src && !failed) {
    return (
      <img
        className={className}
        src={src}
        alt=""
        draggable={false}
        loading="lazy"
        decoding="async"
        style={{ width: size, height: size }}
        onError={() => setFailed(true)}
      />
    );
  }
  return <FileIcon item={item} size={size} />;
}

const shellThumbCache = new Map<string, string | null>();

export function ShellThumbImage({
  item,
  className,
  width,
  height,
  iconSize,
}: {
  item: FsItem;
  className?: string;
  width?: number;
  height?: number;
  iconSize: number;
}) {
  const cacheKey = item.absPath ? `${item.absPath}|${item.ts ?? 0}` : "";
  const [src, setSrc] = useState<string | null>(() =>
    cacheKey ? shellThumbCache.get(cacheKey) ?? null : null,
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const api = window.winApi?.fs;
    if (!api?.getShellThumb || !item.absPath) return;
    if (shellThumbCache.has(cacheKey)) {
      setSrc(shellThumbCache.get(cacheKey)!);
      return;
    }
    let cancelled = false;
    api
      .getShellThumb(item.absPath)
      .then((p) => {
        const url = p ? mediaUrlForPath(p) : null;
        shellThumbCache.set(cacheKey, url);
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        shellThumbCache.set(cacheKey, null);
      });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, item.absPath]);
  if (src && !failed) {
    return (
      <img
        className={className}
        src={src}
        alt=""
        draggable={false}
        loading="lazy"
        decoding="async"
        style={width && height ? { width, height } : undefined}
        onError={() => setFailed(true)}
      />
    );
  }
  return <FileIcon item={item} size={iconSize} />;
}

/* ---------------- real PDF first-page render (pdf.js) ---------------- */

let pdfjsMod: typeof import("pdfjs-dist") | null = null;
let pdfjsLoading: Promise<typeof import("pdfjs-dist")> | null = null;

/** pdf.js dimuat sesuai kebutuhan: tidak ada biaya saat pratinjau dimatikan. */
function loadPdfjs() {
  if (pdfjsMod) return Promise.resolve(pdfjsMod);
  if (!pdfjsLoading) {
    pdfjsLoading = import("pdfjs-dist").then((mod) => {
      try {
        mod.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      } catch {}
      pdfjsMod = mod;
      return mod;
    });
  }
  return pdfjsLoading;
}

const pdfThumbCache = new Map<string, string | null>();

function PdfThumbImage({
  item,
  className,
  iconSize,
}: {
  item: FsItem;
  className?: string;
  iconSize: number;
}) {
  const cacheKey = item.absPath ? `${item.absPath}|${item.ts ?? 0}` : "";
  const [src, setSrc] = useState<string | null>(() =>
    cacheKey ? pdfThumbCache.get(cacheKey) ?? null : null,
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!item.absPath) return;
    if (pdfThumbCache.has(cacheKey)) {
      setSrc(pdfThumbCache.get(cacheKey)!);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const pdfjsLib = await loadPdfjs();
        const res = await fetch(mediaUrlForPath(item.absPath!));
        const data = new Uint8Array(await res.arrayBuffer());
        const pdf = await pdfjsLib.getDocument({ data }).promise;
        const page = await pdf.getPage(1);
        const baseVp = page.getViewport({ scale: 1 });
        const scale = 320 / baseVp.width;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no 2d context");
        await page.render({ canvasContext: ctx, viewport }).promise;
        const url = canvas.toDataURL("image/jpeg", 0.8);
        pdfThumbCache.set(cacheKey, url);
        if (!cancelled) setSrc(url);
        await pdf.destroy().catch(() => {});
      } catch {
        pdfThumbCache.set(cacheKey, null);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cacheKey, item.absPath]);
  if (src && !failed) {
    return (
      <img
        className={`${className ?? ""} pdf-thumb-img`}
        src={src}
        alt=""
        draggable={false}
        loading="lazy"
        decoding="async"
      />
    );
  }
  return <FileIcon item={item} size={iconSize} />;
}

/** Custom PDF artwork with the first page rendered inside its right-hand page area. */
function PdfIconThumb({
  item,
  iconSize,
  docPreviews,
}: {
  item: FsItem;
  iconSize: number;
  docPreviews?: boolean;
}) {
  return (
    <span className="pdf-icon-frame">
      {docPreviews !== false && (
        <span className="pdf-frame-thumb" aria-hidden="true">
          <PdfThumbImage item={item} className="pdf-frame-img" iconSize={iconSize} />
        </span>
      )}
      <FileIcon item={item} size={iconSize} />
    </span>
  );
}

export function DocThumbImage(props: {
  item: FsItem;
  className?: string;
  width?: number;
  height?: number;
  iconSize: number;
  docPreviews?: boolean;
}) {
  const ext = (props.item.ext ?? "").toUpperCase();
  if (ext === "PDF") {
    // Pratinjau halaman pertama mengikuti opsi; jika gagal selalu kembali ke
    // ikon Acrobat, bukan ikon generik Windows.
    if (props.docPreviews !== false) {
      return <PdfThumbImage item={props.item} className={props.className} iconSize={props.iconSize} />;
    }
    return <FileIcon item={props.item} size={props.iconSize} />;
  }
  // Types with their own app/brand icon always use it instead of the generic
  // Windows thumbnail (which renders a dull placeholder for most documents).
  if (brandKindOf(ext)) {
    return <FileIcon item={props.item} size={props.iconSize} />;
  }
  return (
    <ShellThumbImage
      item={props.item}
      className={props.className}
      width={props.width}
      height={props.height}
      iconSize={props.iconSize}
    />
  );
}

function RenameInput({
  item,
  initialName,
  onCommit,
  onCancel,
}: {
  item: FsItem;
  initialName?: string;
  onCommit: (name: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initialName ?? item.name);
  const doneRef = useRef(false);
  const commit = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onCommit(value);
  };
  const cancel = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onCancel();
  };
  return (
    <input
      className="rename-input"
      value={value}
      autoFocus
      spellCheck={false}
      aria-label="Nama baru"
      onChange={(e) => setValue(e.target.value)}
      onFocus={(e) => {
        const v = e.currentTarget.value;
        const dot = v.lastIndexOf(".");
        e.currentTarget.setSelectionRange(0, item.kind === "folder" ? v.length : dot > 0 ? dot : v.length);
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          cancel();
        }
      }}
      onBlur={commit}
    />
  );
}

/** Cloud sync badge: pinned = selalu di perangkat, online = hanya di cloud. */
function CloudBadge({ state }: { state: "pinned" | "online" }) {
  return (
    <span
      className={`cloud-badge ${state}`}
      title={state === "pinned" ? "Selalu tersedia di perangkat (offline)" : "Hanya di cloud (online)"}
    >
      {state === "pinned" ? (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v10m0 0l-4-4m4 4l4-4" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#5b5fc7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.5 18.5a4.5 4.5 0 0 0 .42-8.98 6 6 0 0 0-11.7 1.62A4 4 0 0 0 7 18.5h10.5z" />
        </svg>
      )}
    </span>
  );
}

/** Play sign overlay marking a thumbnail as video (vs. photo/other files). */
function PlayBadge() {
  return (
    <span className="video-play-badge" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M8 5v14l11-7z" />
      </svg>
    </span>
  );
}

/** Filmstrip frame (sprocket holes on both edges) + play sign for videos. */
function VideoFrame({ children }: { children: ReactNode }) {
  return (
    <span className="video-frame">
      {children}
      <PlayBadge />
    </span>
  );
}

function Tile({
  item,
  selected,
  tags,
  metaOf,
  renamingId,
  hideExtensions,
  docPreviews = true,
  onCommitRename,
  onCancelRename,
  dropLoc,
  focusId,
  onItemDragStart,
  onItemDragEnd,
  onDragOverDest,
  onDropDest,
  onSelect,
  onOpen,
  onContext,
  style,
}: {
  item: FsItem;
  selected: boolean;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  renamingId?: string | null;
  hideExtensions?: boolean;
  docPreviews?: boolean;
  onCommitRename?: (item: FsItem, name: string) => void;
  onCancelRename?: () => void;
  dropLoc?: string | null;
  focusId?: string | null;
  onItemDragStart?: (item: FsItem, e: ReactDragEvent) => void;
  onItemDragEnd?: () => void;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  onSelect: (item: FsItem, e: MouseEvent) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
  style?: CSSProperties;
}) {
  const destLoc =
    (item.kind === "folder" || item.kind === "drive") && item.absPath ? dirLoc(item.absPath) : null;
  const { tagDefs, labelDefs } = marksOf(item, tags, metaOf);
  const isFolder = item.kind === "folder";
  const folderTint = isFolder ? tagDefs[0]?.color : undefined;
  const isSpecialFolder = isFolder && !!specialFolderKind(item.absPath);
  const folderAsset =
    isFolder && !isSpecialFolder
      ? (tagDefs[0] && FOLDER_TAG_ICONS[tagDefs[0].id]) || FOLDER_DEFAULT_ICON
      : undefined;
  return (
    <div
      className={
        "tile" +
        (selected ? " selected" : "") +
        (destLoc && dropLoc === destLoc ? " drop-target" : "") +
        (focusId === item.id ? " focused" : "")
      }
      style={style}
      tabIndex={0}
      title={item.name}
      data-item-id={item.id}
      draggable={!!item.absPath && !item.originalPath && renamingId !== item.id}
      onClick={(e) => onSelect(item, e)}
      onDoubleClick={() => onOpen(item)}
      onContextMenu={(e) => onContext(e, item)}
      onDragStart={(e) => onItemDragStart?.(item, e)}
      onDragEnd={() => onItemDragEnd?.()}
      onDragOver={destLoc ? (e) => onDragOverDest?.(destLoc, e) : undefined}
      onDragLeave={destLoc ? () => onDragOverDest?.(null) : undefined}
      onDrop={destLoc ? (e) => onDropDest?.(destLoc, e) : undefined}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen(item);
      }}
    >
      <div className="tile-art">
        {isFolder ? (
          <FileIcon item={item} size={56} tint={folderTint} asset={folderAsset} />
        ) : mediaSrcFor(item) ? (
          <img className="tile-thumb tile-thumb-img" src={mediaSrcFor(item)!} alt="" draggable={false} loading="lazy" decoding="async" />
        ) : isVideoItem(item) ? (
          <VideoFrame><VideoPoster item={item} className="tile-thumb tile-thumb-img" iconSize={56} /></VideoFrame>
        ) : item.thumb ? (
          <div className="tile-thumb" style={{ background: item.thumb }} />
        ) : shellThumbEligible(item) ? (
          <PdfIconThumb item={item} iconSize={56} docPreviews={docPreviews} />
        ) : eligibleShellIcon(item) ? (
          <ShellIcon item={item} size={56} className="shell-icon-img" />
        ) : (
          <FileIcon item={item} size={56} />
        )}
        {item.cloud && <CloudBadge state={item.cloud} />}
        {isFolder && labelDefs.length > 0 && (
          <span
            className={
              "folder-labels" +
              (labelDefs.length > 3 ? " has-more" : "") +
              (labelDefs.length === 2 ? " count-2" : "") +
              (!isSpecialFolder ? " on-custom-icon" : "")
            }
            title={labelDefs.map((l) => l.name).join(", ")}
            aria-label={labelDefs.map((l) => l.name).join(", ")}
          >
            {labelDefs.slice(0, 3).map((l) => (
              <LabelBadge key={l.id} label={l} size={23} />
            ))}
            {labelDefs.length > 3 && <span className="folder-labels-more">+{labelDefs.length - 3}</span>}
          </span>
        )}
      </div>
      {renamingId === item.id && onCommitRename ? (
        <RenameInput
          item={item}
          initialName={displayName(item, !!hideExtensions)}
          onCommit={(n) => onCommitRename(item, n)}
          onCancel={onCancelRename ?? (() => {})}
        />
      ) : (
        <div className="tile-name">{displayName(item, !!hideExtensions)}</div>
      )}
      <ItemMarks item={item} tags={tags} metaOf={metaOf} hideLabels={isFolder} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface IconViewProps {
  items: FsItem[];
  viewKind: FolderView["kind"];
  mode: ViewMode;
  groupBy?: GroupBy;
  selected: Set<string>;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  renamingId?: string | null;
  hideExtensions?: boolean;
  docPreviews?: boolean;
  focusId?: string | null;
  dropLoc?: string | null;
  emptyText: string;
  onCommitRename?: (item: FsItem, name: string) => void;
  onCancelRename?: () => void;
  onItemDragStart?: (item: FsItem, e: ReactDragEvent) => void;
  onItemDragEnd?: () => void;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  onMarqueeStart?: (e: MouseEvent) => void;
  onSelect: (item: FsItem, e: MouseEvent) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
}

/**
 * Icon/grid view. Only the tile rows intersecting the viewport (plus a small
 * overscan) are mounted, so folders with thousands of items stay responsive.
 */
/* Grid virtualisasi disiapkan untuk migrasi berikutnya; grid lama masih dipakai. */
export function IconView({
  items,
  viewKind,
  mode,
  groupBy,
  selected,
  tags,
  metaOf,
  renamingId,
  hideExtensions,
  docPreviews,
  focusId,
  dropLoc,
  emptyText,
  onCommitRename,
  onCancelRename,
  onItemDragStart,
  onItemDragEnd,
  onDragOverDest,
  onDropDest,
  onMarqueeStart,
  onSelect,
  onOpen,
  onContext,
}: IconViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { metrics, metricsRef, sync } = useScrollMetrics(scrollRef);

  const isPc = viewKind === "pc";
  const gridItems = useMemo(
    () => (isPc ? items.filter((i) => i.kind !== "drive") : items),
    [items, isPc],
  );

  const cell = GRID_METRICS[mode] ?? GRID_METRICS.large;
  const rowH = cell.row + GRID_GAP_Y;
  const available = Math.max(0, metrics.width - 16);
  const cols = Math.max(
    1,
    Math.floor((available - GRID_PAD_X * 2 + GRID_GAP_X) / (cell.col + GRID_GAP_X)),
  );

  const layout = useMemo(() => {
    type Row = { key: string; label?: string; y: number; items: FsItem[] };
    const rows: Row[] = [];
    const pos = new Map<string, { x: number; y: number }>();
    let y = GRID_PAD_Y;
    for (let i = 0; i < gridItems.length; i++) {
      const item = gridItems[i];
      if (groupBy && groupBy !== "none") {
        const g = groupOf(item, groupBy);
        const prev = i > 0 ? groupOf(gridItems[i - 1], groupBy) : null;
        if (!prev || prev.key !== g.key) {
          rows.push({ key: `h:${g.key}:${i}`, label: g.label, y, items: [] });
          y += GRID_HEAD_H;
        }
      }
      let last = rows[rows.length - 1];
      if (!last || last.label !== undefined || last.items.length >= cols) {
        last = { key: `r:${i}`, y, items: [] };
        rows.push(last);
        y += rowH;
      }
      pos.set(item.id, { x: GRID_PAD_X + last.items.length * (cell.col + GRID_GAP_X), y: last.y });
      last.items.push(item);
    }
    return { rows, pos, height: y + GRID_PAD_BOTTOM };
  }, [gridItems, groupBy, cols, rowH, cell.col]);

  const minY = metrics.top - OVERSCAN;
  const maxY = metrics.top + metrics.height + OVERSCAN;
  const visibleRows = layout.rows.filter((r) => r.y + rowH >= minY && r.y <= maxY);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !focusId) return;
    const p = layout.pos.get(focusId);
    if (!p) return;
    const m = metricsRef.current;
    if (p.y < m.top || p.y + rowH > m.top + m.height) {
      el.scrollTop = Math.max(0, p.y - Math.floor(m.height / 3));
      sync();
    }
  }, [focusId, layout, rowH, metricsRef, sync]);

  return (
    <div
      className="content-scroll"
      ref={scrollRef}
      data-nav="grid"
      data-cols={cols}
      onMouseDown={onMarqueeStart}
      onContextMenu={(e) => onContext(e)}
    >
      {isPc && (
        <div className="group-head">
          <h2>Folder</h2>
        </div>
      )}
      {gridItems.length > 0 && (
        <div className={"grid virtual density-" + mode} style={{ height: layout.height }}>
          {visibleRows.map((row) =>
            row.label !== undefined ? (
              <div
                key={row.key}
                className="group-head-row vg-head"
                style={{ top: row.y, left: GRID_PAD_X, right: GRID_PAD_X }}
              >
                {row.label}
              </div>
            ) : (
              row.items.map((item) => {
                const p = layout.pos.get(item.id)!;
                return (
                  <Tile
                    key={item.id}
                    item={item}
                    style={{ left: p.x, top: p.y, width: cell.col }}
                    selected={selected.has(item.id)}
                    tags={tags}
                    metaOf={metaOf}
                    renamingId={renamingId}
                    hideExtensions={hideExtensions}
                    docPreviews={docPreviews}
                    focusId={focusId}
                    onCommitRename={onCommitRename}
                    onCancelRename={onCancelRename}
                    dropLoc={dropLoc}
                    onItemDragStart={onItemDragStart}
                    onItemDragEnd={onItemDragEnd}
                    onDragOverDest={onDragOverDest}
                    onDropDest={onDropDest}
                    onSelect={onSelect}
                    onOpen={onOpen}
                    onContext={onContext}
                  />
                );
              })
            ),
          )}
        </div>
      )}

      {isPc && (
        <>
          <div className="group-head">
            <h2>Perangkat dan drive</h2>
          </div>
          <div className="drive-grid">
            {items
              .filter((i) => i.kind === "drive")
              .map((item) => (
                <DriveCard
                  key={item.id}
                  item={item}
                  dropLoc={dropLoc}
                  onDragOverDest={onDragOverDest}
                  onDropDest={onDropDest}
                  onOpen={onOpen}
                  onContext={onContext}
                />
              ))}
          </div>
        </>
      )}

      {items.length === 0 && (
        <div className="empty-state">
          <Icon g={G.folderOpen} size={44} className="empty-icon" />
          <p>{emptyText}</p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Details-view columns (picker + persisted widths)                   */
/* ------------------------------------------------------------------ */

type ColId = "name" | "marks" | "modified" | "created" | "accessed" | "type" | "size" | "comment";

interface ColDef {
  id: ColId;
  label: string;
  width: number;
  sort?: SortKey;
  flex?: boolean;
}

const ALL_COLS: ColDef[] = [
  { id: "name", label: "Nama", width: 0, sort: "name", flex: true },
  { id: "marks", label: "Tag & label", width: 156 },
  { id: "modified", label: "Tanggal diubah", width: 148, sort: "date" },
  { id: "created", label: "Tanggal dibuat", width: 148 },
  { id: "accessed", label: "Terakhir diakses", width: 148 },
  { id: "type", label: "Jenis", width: 138, sort: "type" },
  { id: "size", label: "Ukuran", width: 82, sort: "size" },
  { id: "comment", label: "Komentar", width: 180 },
];

const DEFAULT_COLS: ColId[] = ["name", "marks", "modified", "type", "size"];

interface ColState {
  visible: ColId[];
  widths: Partial<Record<ColId, number>>;
}

function loadColState(): ColState {
  try {
    const raw = JSON.parse(localStorage.getItem("mse-cols") || "null");
    if (raw && Array.isArray(raw.visible)) {
      const visible = ALL_COLS.map((c) => c.id).filter((id) => raw.visible.includes(id));
      if (!visible.includes("name")) visible.unshift("name");
      const widths: Partial<Record<ColId, number>> = {};
      if (raw.widths && typeof raw.widths === "object") {
        for (const c of ALL_COLS) {
          const w = raw.widths[c.id];
          if (typeof w === "number" && w >= 40) widths[c.id] = w;
        }
      }
      return { visible: visible.length ? visible : DEFAULT_COLS, widths };
    }
  } catch {}
  return { visible: DEFAULT_COLS, widths: {} };
}

/* ---------------- column filters (details view) ---------------- */

const NO_VALUE = "(Tidak ada)";

function colValuesOf(col: ColId, item: FsItem, meta: ItemMeta, tags: TagDef[]): string[] {
  switch (col) {
    case "name":
      return [item.name];
    case "marks": {
      const vals = [
        ...meta.tags.map((id) => tags.find((t) => t.id === id)?.name).filter((x): x is string => !!x),
        ...meta.labels.map((id) => LABELS.find((l) => l.id === id)?.name).filter((x): x is string => !!x),
      ];
      return vals.length ? vals : [NO_VALUE];
    }
    case "modified":
      return [item.ts ? fmtDate(item.ts) : NO_VALUE];
    case "created":
      return [item.created ? fmtDate(item.created) : NO_VALUE];
    case "accessed":
      return [item.accessed ? fmtDate(item.accessed) : NO_VALUE];
    case "type":
      return [item.type || NO_VALUE];
    case "size":
      return [item.kind === "folder" || item.kind === "drive" ? NO_VALUE : fmtSize(item.bytes)];
    case "comment":
      return [meta.comment || NO_VALUE];
    default:
      return [];
  }
}

function loadColFilters(): Record<string, string[]> {
  try {
    const raw = JSON.parse(localStorage.getItem("mse-colfilters") || "null");
    if (raw && typeof raw === "object") {
      const out: Record<string, string[]> = {};
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (Array.isArray(v)) out[k] = v.filter((x) => typeof x === "string");
      }
      return out;
    }
  } catch {}
  return {};
}

function DetailsList({
  items,
  selected,
  sortKey,
  sortDir,
  tags,
  metaOf,
  renamingId,
  hideExtensions,
  onCommitRename,
  onCancelRename,
  dropLoc,
  focusId,
  onItemDragStart,
  onItemDragEnd,
  onDragOverDest,
  onDropDest,
  groupBy,
  onMarqueeStart,
  onSort,
  onSelect,
  onOpen,
  onContext,
  emptyText,
  showPath,
}: {
  items: FsItem[];
  selected: Set<string>;
  sortKey: SortKey;
  sortDir: 1 | -1;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  renamingId?: string | null;
  hideExtensions?: boolean;
  onCommitRename?: (item: FsItem, name: string) => void;
  onCancelRename?: () => void;
  dropLoc?: string | null;
  focusId?: string | null;
  onItemDragStart?: (item: FsItem, e: ReactDragEvent) => void;
  onItemDragEnd?: () => void;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  onMarqueeStart?: (e: MouseEvent) => void;
  groupBy?: GroupBy;
  onSort: (key: SortKey) => void;
  onSelect: (item: FsItem, e: MouseEvent) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
  emptyText: string;
  showPath?: boolean;
}) {
  const [colState, setColState] = useState<ColState>(loadColState);
  const [colMenu, setColMenu] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem("mse-cols", JSON.stringify(colState));
      } catch {}
    }, 250);
    return () => window.clearTimeout(t);
  }, [colState]);

  const visibleDefs = ALL_COLS.filter((c) => colState.visible.includes(c.id));
  const colTemplate = visibleDefs
    .map((c) => (c.flex ? "minmax(180px, 1fr)" : `${colState.widths[c.id] ?? c.width}px`))
    .join(" ");

  const startResize = (colId: ColId, e: MouseEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const def = ALL_COLS.find((c) => c.id === colId);
    const startX = e.clientX;
    const startWidth = colState.widths[colId] ?? def?.width ?? 100;
    const onMove = (ev: globalThis.MouseEvent) => {
      const next = Math.max(52, startWidth + ev.clientX - startX);
      setColState((s) => ({ ...s, widths: { ...s.widths, [colId]: next } }));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const toggleCol = (id: ColId) => {
    if (id === "name") return;
    setColState((s) => {
      const set = new Set(s.visible);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return { ...s, visible: ALL_COLS.map((c) => c.id).filter((x) => set.has(x)) };
    });
  };

  /* column filters: item passes a column while at least one of its values
     is not excluded; unchecked values are stored as exclusions. */
  const [colFilters, setColFilters] = useState<Record<string, string[]>>(loadColFilters);
  const [filterMenu, setFilterMenu] = useState<{ col: ColId; x: number; y: number } | null>(null);
  const [filterQuery, setFilterQuery] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem("mse-colfilters", JSON.stringify(colFilters));
      } catch {}
    }, 250);
    return () => window.clearTimeout(t);
  }, [colFilters]);

  const filteredItems = useMemo(() => {
    const active = visibleDefs.filter((c) => (colFilters[c.id]?.length ?? 0) > 0);
    if (!active.length) return items;
    return items.filter((item) => {
      const meta = metaOf(item);
      return active.every((c) => {
        const ex = colFilters[c.id];
        return colValuesOf(c.id, item, meta, tags).some((v) => !ex.includes(v));
      });
    });
  }, [items, visibleDefs, colFilters, metaOf, tags]);

  const filterValues = useMemo(() => {
    if (!filterMenu) return [] as { value: string; count: number }[];
    const counts = new Map<string, number>();
    for (const item of items) {
      for (const v of colValuesOf(filterMenu.col, item, metaOf(item), tags)) {
        counts.set(v, (counts.get(v) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value, "id", { numeric: true }));
  }, [filterMenu, items, metaOf, tags]);

  const toggleFilterValue = (col: ColId, value: string) => {
    setColFilters((prev) => {
      const ex = new Set(prev[col] ?? []);
      if (ex.has(value)) ex.delete(value);
      else ex.add(value);
      return { ...prev, [col]: [...ex] };
    });
  };

  const openFilter = (col: ColId, e: MouseEvent<HTMLElement>) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setFilterMenu({ col, x: rect.left, y: rect.bottom + 4 });
    setFilterQuery("");
  };

  /* ---- virtualized rows: only entries near the viewport are mounted ---- */
  const bodyRef = useRef<HTMLDivElement>(null);
  const { metrics, metricsRef, sync } = useScrollMetrics(bodyRef);

  const entries = useMemo(() => {
    type Entry = { key: string; y: number; h: number; head?: string; item?: FsItem };
    const out: Entry[] = [];
    let y = 0;
    filteredItems.forEach((item, idx) => {
      const g = groupBy && groupBy !== "none" ? groupOf(item, groupBy) : null;
      const prevG = g && idx > 0 ? groupOf(filteredItems[idx - 1], groupBy!) : null;
      if (g && (!prevG || prevG.key !== g.key)) {
        out.push({ key: `h:${g.key}:${idx}`, y, h: DETAIL_HEAD_H, head: g.label });
        y += DETAIL_HEAD_H;
      }
      out.push({ key: item.id, y, h: DETAIL_ROW_H, item });
      y += DETAIL_ROW_H;
    });
    return { list: out, total: y, index: new Map(out.filter((e) => e.item).map((e) => [e.item!.id, e])) };
  }, [filteredItems, groupBy]);

  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el || !focusId) return;
    const e = entries.index.get(focusId);
    if (!e) return;
    const m = metricsRef.current;
    if (e.y < m.top || e.y + DETAIL_ROW_H > m.top + m.height) {
      el.scrollTop = Math.max(0, e.y - Math.floor(m.height / 3));
      sync();
    }
  }, [focusId, entries, metricsRef, sync]);

  const minY = metrics.top - OVERSCAN;
  const maxY = metrics.top + metrics.height + OVERSCAN;
  const visibleEntries = entries.list.filter((e) => e.y + e.h >= minY && e.y <= maxY);
  const firstY = visibleEntries.length ? visibleEntries[0].y : 0;
  const lastEntry = visibleEntries[visibleEntries.length - 1];
  const bottomH = lastEntry ? Math.max(0, entries.total - (lastEntry.y + lastEntry.h)) : 0;

  const renderRow = (item: FsItem) => {
    const meta = metaOf(item);
    const tag = meta.tags
      .map((id) => tags.find((t) => t.id === id))
      .find((t): t is TagDef => !!t);
    const labels = meta.labels
      .map((id) => LABELS.find((l) => l.id === id))
      .filter((l): l is LabelDef => !!l);
    const extra = Math.max(0, meta.tags.length - 1) + Math.max(0, labels.length - 2);
    const destLoc =
      (item.kind === "folder" || item.kind === "drive") && item.absPath
        ? dirLoc(item.absPath)
        : null;
    return (
      <div
        key={item.id}
        className={
          "drow" +
          (selected.has(item.id) ? " selected" : "") +
          (destLoc && dropLoc === destLoc ? " drop-target" : "") +
          (focusId === item.id ? " focused" : "")
        }
        style={{ gridTemplateColumns: colTemplate }}
        tabIndex={0}
        data-item-id={item.id}
        draggable={!!item.absPath && !item.originalPath && renamingId !== item.id}
        onMouseDown={(e) => {
          if (e.button === 0 || e.ctrlKey) onSelect(item, e);
        }}
        onDoubleClick={() => onOpen(item)}
        onContextMenu={(e) => onContext(e, item)}
        onDragStart={(e) => onItemDragStart?.(item, e)}
        onDragEnd={() => onItemDragEnd?.()}
        onDragOver={destLoc ? (e) => onDragOverDest?.(destLoc, e) : undefined}
        onDragLeave={destLoc ? () => onDragOverDest?.(null) : undefined}
        onDrop={destLoc ? (e) => onDropDest?.(destLoc, e) : undefined}
        onKeyDown={(e) => {
          if (e.key === "Enter") onOpen(item);
        }}
      >
        {visibleDefs.map((c) => {
          switch (c.id) {
            case "name":
              return (
                <div key={c.id} className="dcell dcol-name">
                  {mediaSrcFor(item) ? (
                    <img className="mini-thumb mini-thumb-img" src={mediaSrcFor(item)!} alt="" draggable={false} loading="lazy" decoding="async" />
                  ) : isVideoItem(item) && item.absPath ? (
                    <VideoPoster item={item} className="mini-thumb mini-thumb-img" iconSize={17} />
                  ) : item.thumb ? (
                    <span className="mini-thumb" style={{ background: item.thumb }} />
                  ) : eligibleShellIcon(item) ? (
                    <ShellIcon item={item} size={17} className="shell-icon-img" />
                  ) : (
                    <FileIcon item={item} size={17} tint={folderTintOf(item, tags, metaOf)} asset={folderAssetOf(item, tags, metaOf)} />
                  )}
                  <span className="dname">
                    {renamingId === item.id && onCommitRename ? (
                      <RenameInput
                        item={item}
                        initialName={displayName(item, !!hideExtensions)}
                        onCommit={(n) => onCommitRename(item, n)}
                        onCancel={onCancelRename ?? (() => {})}
                      />
                    ) : (
                      <>
                        <span className="dname-text">{displayName(item, !!hideExtensions)}</span>
                        {showPath && item.path && <span className="dname-path">{item.path}</span>}
                      </>
                    )}
                  </span>
                </div>
              );
            case "marks":
              return (
                <div key={c.id} className="dcell dmarks">
                  {!tag && labels.length === 0 ? (
                    <span className="dnone">—</span>
                  ) : (
                    <>
                      {tag && <TagChip tag={tag} />}
                      {labels.slice(0, 2).map((label) => (
                        <LabelBadge key={label.id} label={label} size={15} />
                      ))}
                      {extra > 0 && <span className="dmore">+{extra}</span>}
                    </>
                  )}
                </div>
              );
            case "modified":
              return (
                <div key={c.id} className="dcell dsecondary">
                  {fmtDate(item.ts)}
                </div>
              );
            case "created":
              return (
                <div key={c.id} className="dcell dsecondary">
                  {item.created ? fmtDate(item.created) : "—"}
                </div>
              );
            case "accessed":
              return (
                <div key={c.id} className="dcell dsecondary">
                  {item.accessed ? fmtDate(item.accessed) : "—"}
                </div>
              );
            case "type":
              return (
                <div key={c.id} className="dcell dsecondary">
                  {item.type}
                </div>
              );
            case "size":
              return (
                <div key={c.id} className="dcell dsize">
                  {item.kind === "folder" || item.kind === "drive" ? "" : fmtSize(item.bytes)}
                </div>
              );
            case "comment":
              return (
                <div key={c.id} className="dcell dsecondary dcomment" title={meta.comment || undefined}>
                  {meta.comment || "—"}
                </div>
              );
            default:
              return null;
          }
        })}
      </div>
    );
  };

  return (
    <>
    <div className="details">
      <div
        className="details-head"
        style={{ gridTemplateColumns: colTemplate }}
        title="Klik kanan untuk memilih kolom yang ditampilkan"
        onContextMenu={(e) => {
          e.preventDefault();
          setColMenu({ x: e.clientX, y: e.clientY });
        }}
      >
        {visibleDefs.map((c) => {
          const resizer = !c.flex ? (
            <span
              className="col-resizer"
              onMouseDown={(e) => startResize(c.id, e)}
              onClick={(e) => e.stopPropagation()}
            />
          ) : null;
          const inner = (
            <>
              <span>{c.label}</span>
              {c.sort && sortIndicator(c.sort, sortKey, sortDir)}
              {resizer}
              <span
                className={"col-filter-btn" + ((colFilters[c.id]?.length ?? 0) > 0 ? " active" : "")}
                role="button"
                title={`Filter ${c.label}`}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  openFilter(c.id, e);
                }}
              >
                <Icon g={G.filter} size={11} />
              </span>
            </>
          );
          const cls =
            "dcol" +
            (c.id === "name" ? " dcol-name" : "") +
            (c.id === "size" ? " dcol-size" : "");
          return c.sort ? (
            <button key={c.id} type="button" className={cls} onClick={() => onSort(c.sort!)}>
              {inner}
            </button>
          ) : (
            <div key={c.id} className={cls}>
              {inner}
            </div>
          );
        })}
      </div>
      <div ref={bodyRef} className="details-body" onMouseDown={onMarqueeStart} onContextMenu={(e) => onContext(e)}>
        {items.length === 0 ? (
          <div className="empty-state">
            <Icon g={G.folderOpen} size={44} className="empty-icon" />
            <p>{emptyText}</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="empty-state">
            <Icon g={G.filter} size={44} className="empty-icon" />
            <p>Tidak ada item yang cocok dengan filter kolom.</p>
          </div>
        ) : (
          <>
            <div className="vd-spacer" style={{ height: firstY }} />
            {visibleEntries.map((e) =>
              e.head !== undefined ? (
                <div key={e.key} className="group-row vd-head">
                  {e.head}
                </div>
              ) : (
                renderRow(e.item!)
              ),
            )}
            <div className="vd-spacer" style={{ height: bottomH }} />
          </>
        )}
      </div>
    </div>
    {colMenu && (
      <>
        <div
          className="col-picker-backdrop"
          onMouseDown={() => setColMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setColMenu(null);
          }}
        />
        <div
          className="flyout col-picker"
          style={{
            left: Math.min(colMenu.x, window.innerWidth - 240),
            top: Math.min(colMenu.y, window.innerHeight - 340),
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="col-picker-title">Kolom yang ditampilkan</div>
          {ALL_COLS.map((c) => (
            <label key={c.id} className="menu-item col-picker-row">
              <input
                type="checkbox"
                checked={colState.visible.includes(c.id)}
                disabled={c.id === "name"}
                onChange={() => toggleCol(c.id)}
              />
              <span>{c.label}</span>
            </label>
          ))}
        </div>
      </>
    )}
    {filterMenu && (
      <>
        <div
          className="col-picker-backdrop"
          onMouseDown={() => setFilterMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setFilterMenu(null);
          }}
        />
        <div
          className="flyout col-filter-menu"
          style={{
            left: Math.min(filterMenu.x, window.innerWidth - 290),
            top: Math.min(filterMenu.y, window.innerHeight - 400),
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="col-picker-title">
            Filter: {ALL_COLS.find((c) => c.id === filterMenu.col)?.label}
          </div>
          <input
            className="col-filter-search"
            value={filterQuery}
            placeholder="Cari nilai…"
            spellCheck={false}
            onChange={(e) => setFilterQuery(e.target.value)}
          />
          <div className="col-filter-actions">
            <button
              type="button"
              className="dup-mini-btn"
              onClick={() => setColFilters((p) => ({ ...p, [filterMenu.col]: [] }))}
            >
              Pilih semua
            </button>
            <span className="col-filter-count">
              {filteredItems.length} dari {items.length} item
            </span>
          </div>
          <div className="col-filter-list">
            {filterValues
              .filter((v) => !filterQuery || v.value.toLowerCase().includes(filterQuery.toLowerCase()))
              .slice(0, 300)
              .map((v) => (
                <label key={v.value} className="menu-item col-picker-row">
                  <input
                    type="checkbox"
                    checked={!(colFilters[filterMenu.col]?.includes(v.value) ?? false)}
                    onChange={() => toggleFilterValue(filterMenu.col, v.value)}
                  />
                  <span className="col-filter-val">{v.value}</span>
                  <span className="col-filter-n">{v.count}</span>
                </label>
              ))}
            {filterValues.length === 0 && <div className="col-filter-none">Tidak ada nilai</div>}
          </div>
        </div>
      </>
    )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Tiles view                                                          */
/* ------------------------------------------------------------------ */

function TilesList({
  items,
  selected,
  tags,
  metaOf,
  renamingId,
  hideExtensions,
  docPreviews = true,
  onCommitRename,
  onCancelRename,
  dropLoc,
  focusId,
  onItemDragStart,
  onItemDragEnd,
  onDragOverDest,
  onDropDest,
  groupBy,
  onMarqueeStart,
  onSelect,
  onOpen,
  onContext,
  emptyText,
}: {
  items: FsItem[];
  selected: Set<string>;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  renamingId?: string | null;
  hideExtensions?: boolean;
  docPreviews?: boolean;
  onCommitRename?: (item: FsItem, name: string) => void;
  onCancelRename?: () => void;
  dropLoc?: string | null;
  focusId?: string | null;
  onItemDragStart?: (item: FsItem, e: ReactDragEvent) => void;
  onItemDragEnd?: () => void;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  onMarqueeStart?: (e: MouseEvent) => void;
  groupBy?: GroupBy;
  onSelect: (item: FsItem, e: MouseEvent) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
  emptyText: string;
}) {
  return (
    <div className="tiles" onMouseDown={onMarqueeStart} onContextMenu={(e) => onContext(e)}>
      {items.length === 0 ? (
        <div className="empty-state">
          <Icon g={G.folderOpen} size={44} className="empty-icon" />
          <p>{emptyText}</p>
        </div>
      ) : (
        items.map((item, idx) => {
          const destLoc =
            (item.kind === "folder" || item.kind === "drive") && item.absPath
              ? dirLoc(item.absPath)
              : null;
          const g = groupBy && groupBy !== "none" ? groupOf(item, groupBy) : null;
          const prevG = g && idx > 0 ? groupOf(items[idx - 1], groupBy!) : null;
          const showHead = !!g && (!prevG || prevG.key !== g.key);
          const isDrive = item.kind === "drive";
          return (
            <Fragment key={item.id}>
              {showHead && <div className="group-row">{g?.label}</div>}
              <div
                className={
                  "tile-row" +
                  (selected.has(item.id) ? " selected" : "") +
                  (destLoc && dropLoc === destLoc ? " drop-target" : "") +
                  (focusId === item.id ? " focused" : "")
                }
                tabIndex={0}
                data-item-id={item.id}
                draggable={!!item.absPath && !item.originalPath && renamingId !== item.id}
                onMouseDown={(e) => {
                  if (e.button === 0 || e.ctrlKey) onSelect(item, e);
                }}
                onDoubleClick={() => onOpen(item)}
                onContextMenu={(e) => onContext(e, item)}
                onDragStart={(e) => onItemDragStart?.(item, e)}
                onDragEnd={() => onItemDragEnd?.()}
                onDragOver={destLoc ? (e) => onDragOverDest?.(destLoc, e) : undefined}
                onDragLeave={destLoc ? () => onDragOverDest?.(null) : undefined}
                onDrop={destLoc ? (e) => onDropDest?.(destLoc, e) : undefined}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onOpen(item);
                }}
              >
                <div className="tile-row-icon">
                  {mediaSrcFor(item) ? (
                    <img className="tile-row-thumb" src={mediaSrcFor(item)!} alt="" draggable={false} loading="lazy" decoding="async" />
                  ) : isVideoItem(item) ? (
                    <VideoFrame><VideoPoster item={item} className="tile-row-thumb" iconSize={40} /></VideoFrame>
                  ) : isDrive ? (
                    isGoogleDriveItem(item) ? (
                      <GoogleDriveIcon size={40} />
                    ) : (
                      <DriveIcon size={40} />
                    )
                  ) : shellThumbEligible(item) ? (
                    <PdfIconThumb item={item} iconSize={40} docPreviews={docPreviews} />
                  ) : eligibleShellIcon(item) ? (
                    <ShellIcon item={item} size={40} className="shell-icon-img" />
                  ) : (
                    <FileIcon item={item} size={40} tint={folderTintOf(item, tags, metaOf)} asset={folderAssetOf(item, tags, metaOf)} />
                  )}
                  {item.cloud && <CloudBadge state={item.cloud} />}
                </div>
                <div className="tile-row-text">
                  <div className="tile-row-name">
                    {renamingId === item.id && onCommitRename ? (
                      <RenameInput
                        item={item}
                        initialName={displayName(item, !!hideExtensions)}
                        onCommit={(n) => onCommitRename(item, n)}
                        onCancel={onCancelRename ?? (() => {})}
                      />
                    ) : (
                      <span className="tile-row-name-text">{displayName(item, !!hideExtensions)}</span>
                    )}
                    <ItemMarks item={item} tags={tags} metaOf={metaOf} />
                  </div>
                  <div className="tile-row-meta">Jenis: {item.type}</div>
                  {isDrive ? (
                    <div className="tile-row-meta">
                      {fmtCapacity(item.freeBytes ?? 0)} tersedia dari {fmtCapacity(item.totalBytes ?? 0)}
                    </div>
                  ) : (
                    <>
                      <div className="tile-row-meta">
                        Ukuran: {item.kind === "folder" ? "—" : fmtSize(item.bytes)}
                      </div>
                      <div className="tile-row-meta">Tanggal diubah: {fmtDate(item.ts)}</div>
                    </>
                  )}
                </div>
              </div>
            </Fragment>
          );
        })
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function groupedSections(items: FsItem[], groupBy?: GroupBy) {
  if (!groupBy || groupBy === "none") return null;
  const out: { key: string; label: string; items: FsItem[] }[] = [];
  for (const item of items) {
    const g = groupOf(item, groupBy);
    const last = out[out.length - 1];
    if (last && last.key === g.key) last.items.push(item);
    else out.push({ key: g.key, label: g.label, items: [item] });
  }
  return out;
}

/** Windows 11 "Daftar" — compact, icon + name, columns flowing top-down. */
function CompactList({
  items,
  selected,
  tags,
  metaOf,
  renamingId,
  hideExtensions,
  onCommitRename,
  onCancelRename,
  dropLoc,
  focusId,
  onItemDragStart,
  onItemDragEnd,
  onDragOverDest,
  onDropDest,
  groupBy,
  onMarqueeStart,
  onSelect,
  onOpen,
  onContext,
  emptyText,
}: {
  items: FsItem[];
  selected: Set<string>;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  renamingId?: string | null;
  hideExtensions?: boolean;
  onCommitRename?: (item: FsItem, name: string) => void;
  onCancelRename?: () => void;
  dropLoc?: string | null;
  focusId?: string | null;
  onItemDragStart?: (item: FsItem, e: ReactDragEvent) => void;
  onItemDragEnd?: () => void;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  groupBy?: GroupBy;
  onMarqueeStart?: (e: MouseEvent) => void;
  onSelect: (item: FsItem, e: MouseEvent) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
  emptyText: string;
}) {
  const row = (item: FsItem) => {
    const destLoc =
      (item.kind === "folder" || item.kind === "drive") && item.absPath
        ? dirLoc(item.absPath)
        : null;
    return (
      <div
        key={item.id}
        className={
          "list-row" +
          (selected.has(item.id) ? " selected" : "") +
          (destLoc && dropLoc === destLoc ? " drop-target" : "") +
          (focusId === item.id ? " focused" : "")
        }
        tabIndex={0}
        data-item-id={item.id}
        draggable={!!item.absPath && !item.originalPath && renamingId !== item.id}
        onMouseDown={(e) => {
          if (e.button === 0 || e.ctrlKey) onSelect(item, e);
        }}
        onDoubleClick={() => onOpen(item)}
        onContextMenu={(e) => onContext(e, item)}
        onDragStart={(e) => onItemDragStart?.(item, e)}
        onDragEnd={() => onItemDragEnd?.()}
        onDragOver={destLoc ? (e) => onDragOverDest?.(destLoc, e) : undefined}
        onDragLeave={destLoc ? () => onDragOverDest?.(null) : undefined}
        onDrop={destLoc ? (e) => onDropDest?.(destLoc, e) : undefined}
        onKeyDown={(e) => {
          if (e.key === "Enter") onOpen(item);
        }}
      >
        {mediaSrcFor(item) ? (
          <img className="mini-thumb mini-thumb-img" src={mediaSrcFor(item)!} alt="" draggable={false} loading="lazy" decoding="async" />
        ) : isVideoItem(item) && item.absPath ? (
          <VideoPoster item={item} className="mini-thumb mini-thumb-img" iconSize={17} />
        ) : item.thumb ? (
          <span className="mini-thumb" style={{ background: item.thumb }} />
        ) : eligibleShellIcon(item) ? (
          <ShellIcon item={item} size={17} className="shell-icon-img" />
        ) : (
          <FileIcon item={item} size={17} tint={folderTintOf(item, tags, metaOf)} asset={folderAssetOf(item, tags, metaOf)} />
        )}
        {renamingId === item.id && onCommitRename ? (
          <RenameInput
            item={item}
            initialName={displayName(item, !!hideExtensions)}
            onCommit={(n) => onCommitRename(item, n)}
            onCancel={onCancelRename ?? (() => {})}
          />
        ) : (
          <>
            <span className="list-name">{displayName(item, !!hideExtensions)}</span>
            <ItemMarks item={item} tags={tags} metaOf={metaOf} />
          </>
        )}
      </div>
    );
  };

  const sections = groupedSections(items, groupBy);
  return (
    <div className="listview" onMouseDown={onMarqueeStart} onContextMenu={(e) => onContext(e)}>
      {items.length === 0 ? (
        <div className="empty-state">
          <Icon g={G.folderOpen} size={44} className="empty-icon" />
          <p>{emptyText}</p>
        </div>
      ) : sections ? (
        sections.map((sec) => (
          <Fragment key={sec.key}>
            <div className="list-group-head">{sec.label}</div>
            <div className="list-cols">{sec.items.map(row)}</div>
          </Fragment>
        ))
      ) : (
        <div className="list-cols">{items.map(row)}</div>
      )}
    </div>
  );
}

/** Windows 11 "Konten" — thumbnail with name and metadata lines. */
function ContentView({
  items,
  selected,
  metaOf,
  tags,
  renamingId,
  hideExtensions,
  docPreviews = true,
  onCommitRename,
  onCancelRename,
  dropLoc,
  focusId,
  onItemDragStart,
  onItemDragEnd,
  onDragOverDest,
  onDropDest,
  groupBy,
  onMarqueeStart,
  onSelect,
  onOpen,
  onContext,
  emptyText,
}: {
  items: FsItem[];
  selected: Set<string>;
  metaOf: (item: FsItem) => ItemMeta;
  tags: TagDef[];
  renamingId?: string | null;
  hideExtensions?: boolean;
  docPreviews?: boolean;
  onCommitRename?: (item: FsItem, name: string) => void;
  onCancelRename?: () => void;
  dropLoc?: string | null;
  focusId?: string | null;
  onItemDragStart?: (item: FsItem, e: ReactDragEvent) => void;
  onItemDragEnd?: () => void;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  groupBy?: GroupBy;
  onMarqueeStart?: (e: MouseEvent) => void;
  onSelect: (item: FsItem, e: MouseEvent) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
  emptyText: string;
}) {
  const row = (item: FsItem) => {
    const destLoc =
      (item.kind === "folder" || item.kind === "drive") && item.absPath
        ? dirLoc(item.absPath)
        : null;
    const isDrive = item.kind === "drive";
    return (
      <div
        key={item.id}
        className={
          "content-row" +
          (selected.has(item.id) ? " selected" : "") +
          (destLoc && dropLoc === destLoc ? " drop-target" : "") +
          (focusId === item.id ? " focused" : "")
        }
        tabIndex={0}
        data-item-id={item.id}
        draggable={!!item.absPath && !item.originalPath && renamingId !== item.id}
        onMouseDown={(e) => {
          if (e.button === 0 || e.ctrlKey) onSelect(item, e);
        }}
        onDoubleClick={() => onOpen(item)}
        onContextMenu={(e) => onContext(e, item)}
        onDragStart={(e) => onItemDragStart?.(item, e)}
        onDragEnd={() => onItemDragEnd?.()}
        onDragOver={destLoc ? (e) => onDragOverDest?.(destLoc, e) : undefined}
        onDragLeave={destLoc ? () => onDragOverDest?.(null) : undefined}
        onDrop={destLoc ? (e) => onDropDest?.(destLoc, e) : undefined}
        onKeyDown={(e) => {
          if (e.key === "Enter") onOpen(item);
        }}
      >
        <div className="content-thumb">
          {mediaSrcFor(item) ? (
            <img className="content-thumb-img" src={mediaSrcFor(item)!} alt="" draggable={false} loading="lazy" decoding="async" />
          ) : isVideoItem(item) ? (
            <VideoFrame><VideoPoster item={item} className="content-thumb-img" iconSize={40} /></VideoFrame>
          ) : isDrive ? (
            isGoogleDriveItem(item) ? (
              <GoogleDriveIcon size={44} />
            ) : (
              <DriveIcon size={44} />
            )
          ) : shellThumbEligible(item) ? (
            <PdfIconThumb item={item} iconSize={44} docPreviews={docPreviews} />
          ) : eligibleShellIcon(item) ? (
            <ShellIcon item={item} size={44} className="shell-icon-img" />
          ) : (
            <FileIcon item={item} size={44} tint={folderTintOf(item, tags, metaOf)} asset={folderAssetOf(item, tags, metaOf)} />
          )}
          {item.cloud && <CloudBadge state={item.cloud} />}
        </div>
        <div className="content-main">
          {renamingId === item.id && onCommitRename ? (
            <RenameInput
              item={item}
              initialName={displayName(item, !!hideExtensions)}
              onCommit={(n) => onCommitRename(item, n)}
              onCancel={onCancelRename ?? (() => {})}
            />
          ) : (
            <div className="content-name">{displayName(item, !!hideExtensions)}</div>
          )}
          <div className="content-sub">
            {isDrive
              ? `${fmtCapacity(item.freeBytes ?? 0)} tersedia dari ${fmtCapacity(item.totalBytes ?? 0)}`
              : `${item.type ?? ""}${item.kind === "folder" ? "" : ` · ${fmtSize(item.bytes)}`}`}
          </div>
          <ItemMarks item={item} tags={tags} metaOf={metaOf} />
        </div>
        {!isDrive && <div className="content-date">{fmtDate(item.ts)}</div>}
      </div>
    );
  };

  const sections = groupedSections(items, groupBy);
  return (
    <div className="contentview" onMouseDown={onMarqueeStart} onContextMenu={(e) => onContext(e)}>
      {items.length === 0 ? (
        <div className="empty-state">
          <Icon g={G.folderOpen} size={44} className="empty-icon" />
          <p>{emptyText}</p>
        </div>
      ) : sections ? (
        sections.map((sec) => (
          <Fragment key={sec.key}>
            <div className="list-group-head">{sec.label}</div>
            {sec.items.map(row)}
          </Fragment>
        ))
      ) : (
        items.map(row)
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function DriveCard({
  item,
  dropLoc,
  onDragOverDest,
  onDropDest,
  onOpen,
  onContext,
}: {
  item: FsItem;
  dropLoc?: string | null;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  onOpen: (i: FsItem) => void;
  onContext: (e: MouseEvent, i?: FsItem) => void;
}) {
  const total = item.totalBytes ?? 0;
  const free = item.freeBytes ?? 0;
  const used = total > 0 ? Math.min(100, ((total - free) / total) * 100) : 0;
  const destLoc = item.absPath ? dirLoc(item.absPath) : null;
  return (
    <div
      className={"drive-card" + (destLoc && dropLoc === destLoc ? " drop-target" : "")}
      data-item-id={item.id}
      onDoubleClick={() => onOpen(item)}
      onContextMenu={(e) => onContext(e, item)}
      onDragOver={destLoc ? (e) => onDragOverDest?.(destLoc, e) : undefined}
      onDragLeave={destLoc ? () => onDragOverDest?.(null) : undefined}
      onDrop={destLoc ? (e) => onDropDest?.(destLoc, e) : undefined}
    >
      <DriveIcon size={40} />
      <div className="drive-info">
        <div className="drive-name">{item.name}</div>
        <div className="drive-bar">
          <span style={{ width: `${used}%` }} />
        </div>
        <div className="drive-free">
          {fmtCapacity(free)} tersedia dari {fmtCapacity(total)}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function HomeView({
  quickAccess,
  favorites,
  recent,
  hideExtensions,
  onOpen,
  onContext,
}: {
  quickAccess: FsItem[];
  favorites: FsItem[];
  recent: FsItem[];
  hideExtensions?: boolean;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
}) {
  const card = (item: FsItem) => (
    <button
      type="button"
      key={item.id}
      className="qa-card"
      onDoubleClick={() => onOpen(item)}
      onClick={() => onOpen(item)}
      onContextMenu={(e) => onContext(e, item)}
      title={item.path ?? item.absPath}
    >
      <FileIcon item={item} size={32} />
      <span className="qa-text">
        <span className="qa-name">{displayName(item, !!hideExtensions)}</span>
        <span className="qa-path">{item.path ?? item.absPath}</span>
      </span>
    </button>
  );

  return (
    <div className="home">
      <h1 className="page-title">Beranda</h1>

      {favorites.length > 0 && (
        <>
          <div className="section-head">
            <h2>Favorit</h2>
          </div>
          <div className="qa-grid">{favorites.map(card)}</div>
        </>
      )}

      <div className="section-head">
        <h2>Akses cepat</h2>
        <button type="button" className="mini-btn" title="Sematkan folder">
          <Icon g={G.pin} size={13} />
        </button>
      </div>
      <div className="qa-grid">
        {quickAccess.map(card)}
      </div>


      <div className="section-head">
        <h2>Terbaru</h2>
      </div>
      <div className="recent">
        <div className="recent-head">
          <span>Nama</span>
          <span>Tanggal diubah</span>
          <span>Jenis</span>
          <span className="dsize">Ukuran</span>
        </div>
        {recent.map((item) => (
          <div className="recent-row" key={item.id} onDoubleClick={() => onOpen(item)}>
            <div className="recent-name">
              {mediaSrcFor(item) ? (
                <img className="mini-thumb mini-thumb-img" src={mediaSrcFor(item)!} alt="" draggable={false} loading="lazy" decoding="async" />
              ) : item.thumb ? (
                <span className="mini-thumb" style={{ background: item.thumb }} />
              ) : (
                <FileIcon item={item} size={20} />
              )}
              <span className="recent-text">
                <span className="recent-title">{displayName(item, !!hideExtensions)}</span>
                <span className="recent-path">{item.path}</span>
              </span>
            </div>
            <span>{fmtDate(item.ts)}</span>
            <span>{item.type}</span>
            <span className="dsize">{fmtSize(item.bytes)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

function groupByMonth(items: FsItem[]): { key: string; label: string; items: FsItem[] }[] {
  const groups = new Map<string, { label: string; sort: number; items: FsItem[] }>();
  for (const item of items) {
    let key = "none";
    let label = "Tidak bertanggal";
    let sort = -1;
    if (item.ts) {
      const d = new Date(item.ts);
      const y = d.getFullYear();
      const m = d.getMonth();
      key = `${y}-${m}`;
      const raw = d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
      label = raw.charAt(0).toUpperCase() + raw.slice(1);
      sort = y * 12 + m;
    }
    const g = groups.get(key) ?? { label, sort, items: [] };
    g.items.push(item);
    groups.set(key, g);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1].sort - a[1].sort)
    .map(([key, g]) => ({ key, label: g.label, items: g.items }));
}

function railLabel(key: string): string {
  const m = /^(\d+)-(\d+)$/.exec(key);
  if (!m) return "—";
  const d = new Date(Number(m[1]), Number(m[2]));
  const mon = d.toLocaleDateString("id-ID", { month: "short" }).replace(/\.$/, "");
  return `${mon} ${String(m[1]).slice(2)}`;
}

function GalleryGrid({
  items,
  selected,
  tags,
  metaOf,
  onMarqueeStart,
  onItemDragStart,
  onItemDragEnd,
  activeGroup,
  onSelectGroup,
  hideExtensions,
  focusId,
  onSelect,
  onOpen,
  onContext,
  emptyText,
}: {
  items: FsItem[];
  selected: Set<string>;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  onMarqueeStart?: (e: MouseEvent) => void;
  onItemDragStart?: (item: FsItem, e: ReactDragEvent) => void;
  onItemDragEnd?: () => void;
  activeGroup?: string | null;
  onSelectGroup?: (key: string) => void;
  hideExtensions?: boolean;
  focusId?: string | null;
  onSelect: (item: FsItem, e: MouseEvent) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
  emptyText: string;
}) {
  if (items.length === 0) {
    return (
      <div className="empty-state">
        <Icon g={G.picture} size={44} className="empty-icon" />
        <p>{emptyText}</p>
      </div>
    );
  }
  const groups = groupByMonth(items);
  return (
    <>
    <div className="gallery-grid" onMouseDown={onMarqueeStart}>
      {groups.map((g) => (
        <Fragment key={g.key}>
          <div className="gallery-group-head" data-group-head={g.key}>{g.label}</div>
          {g.items.map((item) => (
            <div
              key={item.id}
              className={
                "gallery-card" +
                (selected.has(item.id) ? " selected" : "") +
                (focusId === item.id ? " focused" : "")
              }
              data-item-id={item.id}
              draggable={!!item.absPath}
              onClick={(e) => onSelect(item, e)}
              onDoubleClick={() => onOpen(item)}
              onContextMenu={(e) => onContext(e, item)}
              onDragStart={(e) => onItemDragStart?.(item, e)}
              onDragEnd={() => onItemDragEnd?.()}
            >
          <div
            className={"gallery-thumb" + (isVideoItem(item) ? " video-strip" : "")}
            style={{ background: item.thumb ?? "#d8d8d8" }}
          >
            {mediaSrcFor(item) && (
              <img className="gallery-thumb-img" src={mediaSrcFor(item)!} alt="" draggable={false} loading="lazy" decoding="async" />
            )}
            {isVideoItem(item) && <PlayBadge />}
            <span className="gallery-marks">
              <ItemMarks item={item} tags={tags} metaOf={metaOf} />
            </span>
          </div>
          <div className="gallery-name">{displayName(item, !!hideExtensions)}</div>
            </div>
          ))}
        </Fragment>
      ))}
    </div>
    {groups.length > 1 && (
      <div className="gallery-timeline">
        <div className="gallery-timeline-inner">
          {groups.map((g) => (
            <button
              key={g.key}
              type="button"
              className={"gallery-tick" + (activeGroup === g.key ? " active" : "")}
              title={g.label}
              onClick={() => onSelectGroup?.(g.key)}
            >
              {railLabel(g.key)}
            </button>
          ))}
        </div>
      </div>
    )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function SearchChips({
  kind,
  onKind,
  date,
  onDate,
  size,
  onSize,
  contentOn,
  onToggleContent,
}: {
  kind: SearchKind;
  onKind?: (k: SearchKind) => void;
  date?: SearchDate;
  onDate?: (d: SearchDate) => void;
  size?: SearchSize;
  onSize?: (s: SearchSize) => void;
  contentOn?: boolean;
  onToggleContent?: (v: boolean) => void;
}) {
  const defs: { key: SearchKind; label: string }[] = [
    { key: "all", label: "Semua" },
    { key: "folder", label: "Folder" },
    { key: "document", label: "Dokumen" },
    { key: "image", label: "Gambar" },
    { key: "video", label: "Video" },
    { key: "music", label: "Musik" },
    { key: "other", label: "Lainnya" },
  ];
  const dateDefs: { key: SearchDate; label: string }[] = [
    { key: "all", label: "Semua waktu" },
    { key: "today", label: "Hari ini" },
    { key: "week", label: "7 hari terakhir" },
    { key: "month", label: "30 hari terakhir" },
    { key: "year", label: "Tahun ini" },
  ];
  const sizeDefs: { key: SearchSize; label: string }[] = [
    { key: "all", label: "Semua ukuran" },
    { key: "empty", label: "Kosong (0 B)" },
    { key: "tiny", label: "Sangat kecil (≤16 KB)" },
    { key: "small", label: "Kecil (16 KB–1 MB)" },
    { key: "medium", label: "Sedang (1–128 MB)" },
    { key: "large", label: "Besar (>128 MB)" },
  ];
  const curDate = date ?? "all";
  const curSize = size ?? "all";
  return (
    <div className="search-chips" role="group" aria-label="Filter pencarian">
      {defs.map((d) => (
        <button
          key={d.key}
          type="button"
          className={"search-chip" + (kind === d.key ? " active" : "")}
          onClick={() => onKind?.(d.key)}
        >
          {d.label}
        </button>
      ))}
      <MenuButton
        className="cmd-label search-filter-btn"
        title="Filter tanggal diubah"
        menu={(close) => (
          <>
            {dateDefs.map((d) => (
              <MenuItem
                key={d.key}
                label={d.label}
                checked={curDate === d.key}
                onClick={() => {
                  onDate?.(d.key);
                  close();
                }}
              />
            ))}
          </>
        )}
      >
        <span>Tanggal: {dateDefs.find((d) => d.key === curDate)?.label}</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>
      <MenuButton
        className="cmd-label search-filter-btn"
        title="Filter ukuran file"
        menu={(close) => (
          <>
            {sizeDefs.map((d) => (
              <MenuItem
                key={d.key}
                label={d.label}
                checked={curSize === d.key}
                onClick={() => {
                  onSize?.(d.key);
                  close();
                }}
              />
            ))}
          </>
        )}
      >
        <span>Ukuran: {sizeDefs.find((d) => d.key === curSize)?.label}</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>
      {onToggleContent && (
        <button
          type="button"
          className={"search-chip" + (contentOn ? " active" : "")}
          title="Sertakan pencarian di dalam isi file teks"
          onClick={() => onToggleContent(!contentOn)}
        >
          Isi file
        </button>
      )}
    </div>
  );
}

function highlightSnippet(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
  const parts = text.split(re);
  return parts.map((p, i) =>
    p.toLowerCase() === q.toLowerCase() ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>,
  );
}

function ContentHitsList({
  hits,
  scanned,
  loading,
  query,
  onOpenHit,
}: {
  hits: ContentHit[];
  scanned: number;
  loading: boolean;
  query: string;
  onOpenHit?: (hit: ContentHit) => void;
}) {
  return (
    <div className="content-scroll">
      <div className="content-hits">
        <div className="content-hit-path">
          {loading
            ? "Mencari di dalam isi file…"
            : `${hits.length} hasil dalam isi file · dipindai ${scanned} file teks`}
        </div>
        {hits.map((h) => {
          const ext = h.name.split(".").pop()?.toUpperCase();
          const item: FsItem = { id: h.path, name: h.name, kind: "file", ext, absPath: h.path };
          const idx = Math.max(h.path.lastIndexOf("\\"), h.path.lastIndexOf("/"));
          return (
            <button key={h.path} type="button" className="content-hit" onClick={() => onOpenHit?.(h)}>
              <FileIcon item={item} size={32} />
              <span className="content-hit-main">
                <span className="content-hit-name">{h.name}</span>
                <div className="content-hit-path">{idx > 0 ? h.path.slice(0, idx) : ""}</div>
                <div className="content-hit-snippet">{highlightSnippet(h.snippet, query)}</div>
              </span>
            </button>
          );
        })}
        {!loading && hits.length === 0 && (
          <p className="fopt-note" style={{ marginLeft: 0, marginTop: 8 }}>
            Tidak ada file teks yang berisi “{query}”.
          </p>
        )}
      </div>
    </div>
  );
}

export function Content({
  view,
  items,
  mode,
  selected,
  query,
  sortKey,
  sortDir,
  tags,
  metaOf,
  onSelect,
  onOpen,
  onContext,
  onSort,
  onClearSelection,
  loading,
  error,
  onRetry,
  renamingId,
  onCommitRename,
  onCancelRename,
  onMarqueeSelect,
  onItemDragStart,
  onItemDragEnd,
  onDragOverDest,
  onDropDest,
  dropLoc,
  groupBy,
  hideExtensions = false,
  docPreviews = true,
  searchKind = "all",
  onSearchKind,
  searchDate,
  onSearchDate,
  searchSize,
  onSearchSize,
  searchContentOn = false,
  onToggleSearchContent,
  contentHits,
  contentScanned = 0,
  contentLoading = false,
  onOpenHit,
  onRestoreSelected,
  onDeleteForeverSelected,
  onEmptyRecycle,
  focusId,
}: ContentProps) {
  const emptyText = query
    ? "Tidak ada item yang cocok dengan penelusuran Anda."
    : view.kind === "network"
      ? "Tidak ada komputer jaringan yang ditemukan di jaringan Anda."
      : "Folder ini kosong.";

  /* ---- marquee (rubber-band) selection ---- */
  const [marqueeRect, setMarqueeRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const startMarquee = (e: MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-item-id]")) return;
    const container = e.currentTarget as HTMLElement;
    const els = [...container.querySelectorAll<HTMLElement>("[data-item-id]")].map((el) => ({
      el,
      id: el.dataset.itemId ?? "",
    }));
    const state = {
      x1: e.clientX,
      y1: e.clientY,
      additive: e.ctrlKey || e.metaKey,
      base: new Set(selected),
      els,
      moved: false,
    };
    const move = (ev: globalThis.MouseEvent) => {
      if (Math.abs(ev.clientX - state.x1) < 4 && Math.abs(ev.clientY - state.y1) < 4) return;
      state.moved = true;
      const x = Math.min(state.x1, ev.clientX);
      const y = Math.min(state.y1, ev.clientY);
      const w = Math.abs(ev.clientX - state.x1);
      const h = Math.abs(ev.clientY - state.y1);
      setMarqueeRect({ x, y, w, h });
      const hits: string[] = [];
      for (const { el, id } of state.els) {
        const r = el.getBoundingClientRect();
        if (r.left < x + w && r.right > x && r.top < y + h && r.bottom > y) hits.push(id);
      }
      onMarqueeSelect?.(state.additive ? [...new Set([...state.base, ...hits])] : hits);
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      setMarqueeRect(null);
      if (!state.moved) onClearSelection();
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  const marqueeOverlay = marqueeRect ? (
    <div
      className="marquee"
      style={{ left: marqueeRect.x, top: marqueeRect.y, width: marqueeRect.w, height: marqueeRect.h }}
    />
  ) : null;

  /* ---- gallery timeline rail ---- */
  const [activeGroup, setActiveGroup] = useState<string | null>(null);

  const onGalleryScroll = (e: UIEvent<HTMLDivElement>) => {
    const sc = e.currentTarget;
    const heads = [...sc.querySelectorAll<HTMLElement>("[data-group-head]")];
    let current: string | undefined;
    for (const h of heads) {
      if (h.offsetTop <= sc.scrollTop + 110) current = h.dataset.groupHead;
      else break;
    }
    if (current && current !== activeGroup) setActiveGroup(current);
  };

  const scrollToGroup = (key: string) => {
    document.querySelector(`[data-group-head="${key}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveGroup(key);
  };

  if (error && view.kind !== "home") {
    return (
      <div className="content-scroll" onContextMenu={(e) => onContext(e)}>
        <div className="empty-state">
          <Icon g={G.folderOpen} size={44} className="empty-icon" />
          <p>{error}</p>
          {onRetry && (
            <button type="button" className="mini-btn" onClick={onRetry}>
              Coba lagi
            </button>
          )}
        </div>
      </div>
    );
  }

  if (loading && view.kind !== "home" && items.length === 0) {
    return (
      <div className="content-loading">
        <Icon g={G.refresh} size={22} className="load-spin" />
        <p>Memuat…</p>
      </div>
    );
  }

  if (view.kind === "home") {
    return (
      <div className="content-scroll" onContextMenu={(e) => onContext(e)}>
        <HomeView
          quickAccess={items.filter((i) => i.kind === "folder" && !i.id.startsWith("pin:"))}
          favorites={items.filter((i) => i.id.startsWith("pin:"))}
          recent={items.filter((i) => i.kind !== "folder" && !i.id.startsWith("pin:"))}
          hideExtensions={hideExtensions}
          onOpen={onOpen}
          onContext={onContext}
        />
      </div>
    );
  }

  if (view.kind === "gallery") {
    return (
      <div className="content-scroll" onContextMenu={(e) => onContext(e)} onScroll={onGalleryScroll}>
        {marqueeOverlay}
        {query && (
        <SearchChips
          kind={searchKind}
          onKind={onSearchKind}
          date={searchDate}
          onDate={onSearchDate}
          size={searchSize}
          onSize={onSearchSize}
        />
      )}
        <div className="gallery">
          <h1 className="page-title">Galeri</h1>
          <GalleryGrid
            items={items}
            selected={selected}
            tags={tags}
            metaOf={metaOf}
            onMarqueeStart={startMarquee}
            onItemDragStart={onItemDragStart}
            onItemDragEnd={onItemDragEnd}
            activeGroup={activeGroup}
            onSelectGroup={scrollToGroup}
            hideExtensions={hideExtensions}
            onSelect={onSelect}
            onOpen={onOpen}
            onContext={onContext}
            emptyText={emptyText}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="content">
      {marqueeOverlay}
      {query && (
        <SearchChips
          kind={searchKind}
          onKind={onSearchKind}
          date={searchDate}
          onDate={onSearchDate}
          size={searchSize}
          onSize={onSearchSize}
          contentOn={searchContentOn}
          onToggleContent={onToggleSearchContent}
        />
      )}
      {view.kind === "recycle" && (
        <div className="recycle-bar">
          <span className="recycle-bar-title">Recycle Bin</span>
          <button
            type="button"
            className="mini-btn recycle-btn"
            disabled={!selected.size}
            onClick={onRestoreSelected}
          >
            Pulihkan
          </button>
          <button
            type="button"
            className="mini-btn recycle-btn"
            disabled={!selected.size}
            onClick={onDeleteForeverSelected}
          >
            Hapus permanen
          </button>
          <div className="dialog-gap" />
          <button type="button" className="mini-btn recycle-btn danger" onClick={onEmptyRecycle}>
            Kosongkan Recycle Bin
          </button>
        </div>
      )}
      {searchContentOn && query ? (
        <ContentHitsList
          hits={contentHits ?? []}
          scanned={contentScanned}
          loading={contentLoading}
          query={query}
          onOpenHit={onOpenHit}
        />
      ) : mode === "tiles" ? (
        <TilesList
          items={items}
          selected={selected}
          tags={tags}
          metaOf={metaOf}
          onSelect={onSelect}
          onOpen={onOpen}
          onContext={onContext}
          emptyText={emptyText}
          renamingId={renamingId}
          onCommitRename={onCommitRename}
          onCancelRename={onCancelRename}
          dropLoc={dropLoc}
          onItemDragStart={onItemDragStart}
          onItemDragEnd={onItemDragEnd}
          onDragOverDest={onDragOverDest}
          onDropDest={onDropDest}
          onMarqueeStart={startMarquee}
          groupBy={groupBy}
          hideExtensions={hideExtensions}
          docPreviews={docPreviews}
          focusId={focusId}
        />
      ) : mode === "details" ? (
        <DetailsList
          items={items}
          selected={selected}
          sortKey={sortKey}
          sortDir={sortDir}
          tags={tags}
          metaOf={metaOf}
          onSort={onSort}
          onSelect={onSelect}
          onOpen={onOpen}
          onContext={onContext}
          emptyText={emptyText}
          renamingId={renamingId}
          onCommitRename={onCommitRename}
          onCancelRename={onCancelRename}
          dropLoc={dropLoc}
          onItemDragStart={onItemDragStart}
          onItemDragEnd={onItemDragEnd}
          onDragOverDest={onDragOverDest}
          onDropDest={onDropDest}
          onMarqueeStart={startMarquee}
          groupBy={groupBy}
          hideExtensions={hideExtensions}
          focusId={focusId}
        />
      ) : mode === "list" ? (
        <CompactList
          items={items}
          selected={selected}
          tags={tags}
          metaOf={metaOf}
          onSelect={onSelect}
          onOpen={onOpen}
          onContext={onContext}
          emptyText={emptyText}
          renamingId={renamingId}
          onCommitRename={onCommitRename}
          onCancelRename={onCancelRename}
          dropLoc={dropLoc}
          onItemDragStart={onItemDragStart}
          onItemDragEnd={onItemDragEnd}
          onDragOverDest={onDragOverDest}
          onDropDest={onDropDest}
          onMarqueeStart={startMarquee}
          groupBy={groupBy}
          hideExtensions={hideExtensions}
          focusId={focusId}
        />
      ) : mode === "content" ? (
        <ContentView
          items={items}
          selected={selected}
          tags={tags}
          metaOf={metaOf}
          onSelect={onSelect}
          onOpen={onOpen}
          onContext={onContext}
          emptyText={emptyText}
          renamingId={renamingId}
          onCommitRename={onCommitRename}
          onCancelRename={onCancelRename}
          dropLoc={dropLoc}
          onItemDragStart={onItemDragStart}
          onItemDragEnd={onItemDragEnd}
          onDragOverDest={onDragOverDest}
          onDropDest={onDropDest}
          onMarqueeStart={startMarquee}
          groupBy={groupBy}
          hideExtensions={hideExtensions}
          docPreviews={docPreviews}
          focusId={focusId}
        />
      ) : (
        <div className="content-scroll" onMouseDown={startMarquee} onContextMenu={(e) => onContext(e)}>
          {view.kind === "pc" && (
            <div className="group-head">
              <h2>Folder</h2>
            </div>
          )}
          <div className={"grid density-" + mode}>
            {items
              .filter((i) => view.kind !== "pc" || i.kind !== "drive")
              .map((item, idx, arr) => {
                const g = groupBy && groupBy !== "none" ? groupOf(item, groupBy) : null;
                const prevG = g && idx > 0 ? groupOf(arr[idx - 1], groupBy!) : null;
                const showHead = !!g && (!prevG || prevG.key !== g.key);
                return (
                  <Fragment key={item.id}>
                    {showHead && <div className="group-head-row">{g!.label}</div>}
                <Tile
                  key={item.id}
                  item={item}
                  selected={selected.has(item.id)}
                  tags={tags}
                  metaOf={metaOf}
                  renamingId={renamingId}
                  hideExtensions={hideExtensions}
                  docPreviews={docPreviews}
                  focusId={focusId}
                  onCommitRename={onCommitRename}
                  onCancelRename={onCancelRename}
                  dropLoc={dropLoc}
                  onItemDragStart={onItemDragStart}
                  onItemDragEnd={onItemDragEnd}
                  onDragOverDest={onDragOverDest}
                  onDropDest={onDropDest}
                  onSelect={onSelect}
                  onOpen={onOpen}
                  onContext={onContext}
                />
                  </Fragment>
                );
              })}
          </div>

          {view.kind === "pc" && (
            <>
              <div className="group-head">
                <h2>Perangkat dan drive</h2>
              </div>
              <div className="drive-grid">
                {items
                  .filter((i) => i.kind === "drive")
                  .map((item) => (
                    <DriveCard
                      key={item.id}
                      item={item}
                      dropLoc={dropLoc}
                      onDragOverDest={onDragOverDest}
                      onDropDest={onDropDest}
                      onOpen={onOpen}
                      onContext={onContext}
                    />
                  ))}
              </div>
            </>
          )}

          {items.length === 0 && (
            <div className="empty-state">
              <Icon g={G.folderOpen} size={44} className="empty-icon" />
              <p>{emptyText}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
