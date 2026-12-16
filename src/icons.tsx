import { createContext, useContext, useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import type { FsItem } from "./data";
import { mediaUrlForPath, specialFolderKind, type SpecialFolderKind } from "./fs";
import folderDefaultIcon from "./assets/folder-icons/folder-default.svg";
import folderTagSelesaiIcon from "./assets/folder-icons/tag-selesai.svg";
import folderTagBerjalanIcon from "./assets/folder-icons/tag-berjalan.svg";
import folderTagBelumIcon from "./assets/folder-icons/tag-belum.svg";
import filePdfIcon from "./assets/file-icons/file-pdf.svg";
import fileZipIcon from "./assets/file-icons/file-zip.svg";

/** Custom folder artwork (src/assets/folder-icons): default + per built-in tag. */
export const FOLDER_DEFAULT_ICON = folderDefaultIcon;
export const FOLDER_TAG_ICONS: Record<string, string> = {
  selesai: folderTagSelesaiIcon,
  berjalan: folderTagBerjalanIcon,
  belum: folderTagBelumIcon,
};

/** Custom file-type artwork (src/assets/file-icons) overriding the built-in brand glyphs. */
const CUSTOM_FILE_ICONS: Partial<Record<string, string>> = {
  PDF: filePdfIcon,
  ZIP: fileZipIcon,
  RAR: fileZipIcon,
  "7Z": fileZipIcon,
};

/** Glyphs from the "Segoe Fluent Icons" font that ships with Windows 11. */
export const G = {
  back: "\uE72B",
  forward: "\uE72A",
  up: "\uE74A",
  refresh: "\uE72C",
  search: "\uE721",
  add: "\uE710",
  close: "\uE8BB",
  minimize: "\uE921",
  maximize: "\uE922",
  restore: "\uE923",
  chevronDown: "\uE70D",
  chevronUp: "\uE70E",
  chevronRight: "\uE76C",
  chevronLeft: "\uE76B",
  home: "\uE80F",
  gallery: "\uE8B9",
  cloud: "\uE753",
  pc: "\uE977",
  desktop: "\uE7F4",
  download: "\uE896",
  document: "\uE8A5",
  picture: "\uE8B9",
  music: "\uE8D6",
  video: "\uE714",
  folder: "\uE8B7",
  folderOpen: "\uE838",
  network: "\uE968",
  cut: "\uE8C6",
  copy: "\uE8C8",
  paste: "\uE77F",
  rename: "\uE8AC",
  share: "\uE72D",
  delete: "\uE74D",
  sort: "\uE8CB",
  view: "\uE890",
  more: "\uE712",
  pin: "\uE718",
  unpin: "\uE77A",
  filter: "\uE71C",
  undo: "\uE7A7",
  redo: "\uE7A8",
  details: "\uE946",
  grid: "\uE80A",
  list: "\uE8FD",
  check: "\uE73E",
  selectAll: "\uE8B3",
  newFolder: "\uE8F4",
  openNewWindow: "\uE8A7",
  settings: "\uE713",
  sun: "\uE706",
  moon: "\uE708",
  info: "\uE946",
  share2: "\uE72D",
  properties: "\uE8A0",
  error: "\uE783",
} as const;

export function Icon({
  g,
  size = 16,
  className = "",
  style,
}: {
  g: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={"fi " + className}
      style={{ fontSize: size, width: size, height: size, ...style }}
    >
      {g}
    </span>
  );
}

/**
 * Icon from the Material Symbols Rounded font (Google, Apache-2.0).
 * The font is bundled locally; pass the ligature name, e.g. "check_circle".
 */
export function MSym({
  name,
  size = 16,
  fill = false,
  className = "",
  style,
}: {
  name: string;
  size?: number;
  fill?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={"msym" + (fill ? " fill" : "") + (className ? " " + className : "")}
      style={{ fontSize: size, width: size, height: size, ...style }}
    >
      {name}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Vector icons                                                       */
/* ------------------------------------------------------------------ */

/** File-icon theme: "stroke" = current light page style, "fill" = gradient-filled pages. */
export type IconTheme = "stroke" | "fill";

const IconThemeContext = createContext<IconTheme>("stroke");

export function IconThemeProvider({ value, children }: { value: IconTheme; children: ReactNode }) {
  return <IconThemeContext.Provider value={value}>{children}</IconThemeContext.Provider>;
}

export function useIconTheme(): IconTheme {
  return useContext(IconThemeContext);
}

/** Official Google Drive mark (triangular three-band logo, redrawn geometrically). */
export function GoogleDriveIcon({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <polygon points="24,4 5,38 15.5,32 24,20" fill="#34A853" />
      <polygon points="24,4 24,20 32.5,32 43,38" fill="#FBBC04" />
      <polygon points="5,38 15.5,32 32.5,32 43,38" fill="#4285F4" />
    </svg>
  );
}

/** Official OneDrive mark (blue cloud, redrawn). */
export function OneDriveIcon({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M36.7 21.5c-1.3-4.9-5.8-8.5-11.2-8.5-4.1 0-7.7 2.1-9.8 5.3C11.5 19 8.5 22.1 8.5 26c0 4.4 3.6 8 8 8h20.2c3.9 0 7-3.1 7-7 0-2.9-1.8-5.4-4.3-6.5z"
        fill="#0364B8"
        transform="translate(-1.5,2) scale(0.96)"
      />
      <path d="M14 34h24" stroke="#0364B8" strokeWidth={0} />
    </svg>
  );
}

export function isGoogleDriveItem(item: FsItem): boolean {
  return item.kind === "drive" && /google drive/i.test(item.name);
}

export function isOneDriveItem(item: FsItem): boolean {
  return item.kind === "folder" && /^onedrive/i.test(item.name.trim());
}

/** Mix a hex color toward white (pct > 0) or black (pct < 0). Null when unparseable. */
function tintShade(hex: string, pct: number): string | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const amt = Math.min(1, Math.abs(pct) / 100);
  const target = pct >= 0 ? 255 : 0;
  const ch = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16);
    return Math.round(c + (target - c) * amt).toString(16).padStart(2, "0");
  });
  return `#${ch.join("")}`;
}

function FolderBase({ size = 48, emblem, tint }: { size?: number; emblem?: ReactNode; tint?: string }) {
  const isFill = useIconTheme() === "fill";
  const raw = useId();
  const uid = raw.replace(/[^a-zA-Z0-9]/g, "");
  const back = `fb${uid}`;
  const front = `ff${uid}`;
  const gloss = `fg${uid}`;
  const clip = `fc${uid}`;
  const tab = `ft${uid}`;
  const frontPath =
    "M8.4 28h31.6a2 2 0 0 1 2 2v10.8a2.2 2.2 0 0 1-2.2 2.2H8.4a2.2 2.2 0 0 1-2.2-2.2V30a2 2 0 0 1 2.2-2z";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={back} x1="24" y1="9" x2="24" y2="45" gradientUnits="userSpaceOnUse">
          <stop stopColor={tintShade(tint ?? "", 38) ?? (isFill ? "#F6B23C" : "#F7C55C")} />
          <stop offset="1" stopColor={tintShade(tint ?? "", -6) ?? (isFill ? "#D98206" : "#E9A82C")} />
        </linearGradient>
        <linearGradient id={front} x1="24" y1="28" x2="24" y2="43" gradientUnits="userSpaceOnUse">
          <stop stopColor={isFill ? "#FFDF7E" : "#FFEBA4"} />
          <stop offset="0.55" stopColor={isFill ? "#FFC22E" : "#FFD45E"} />
          <stop offset="1" stopColor={isFill ? "#F09A00" : "#F7B733"} />
        </linearGradient>
        <linearGradient id={tab} x1="20" y1="6" x2="20" y2="14.5" gradientUnits="userSpaceOnUse">
          <stop stopColor={tintShade(tint ?? "", 14) ?? "#FBBF24"} />
          <stop offset="1" stopColor={tintShade(tint ?? "", -8) ?? "#F59E0B"} />
        </linearGradient>
        <linearGradient id={gloss} x1="24" y1="28" x2="24" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity={isFill ? "0.42" : "0.5"} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={clip}>
          <path d={frontPath} />
        </clipPath>
      </defs>
      <path
        d="M6.4 9h35.2a2.4 2.4 0 0 1 2.4 2.4v31.2a2.4 2.4 0 0 1-2.4 2.4H6.4a2.4 2.4 0 0 1-2.4-2.4V11.4A2.4 2.4 0 0 1 6.4 9z"
        fill={`url(#${back})`}
      />
      <path
        d="M12 14.5V9a3 3 0 0 1 3-3h4.6c1.5 0 2.9.6 3.9 1.7l2.1 2.3c.8.9 2 1.4 3.2 1.4H30v3.1z"
        fill={`url(#${tab})`}
      />
      <path d={frontPath} fill={`url(#${front})`} />
      <g clipPath={`url(#${clip})`}>
        <rect x="6" y="28" width="36" height="8" fill={`url(#${gloss})`} />
        <rect x="6" y="38" width="36" height="5" fill="#8A4B00" fillOpacity={isFill ? "0.16" : "0.08"} />
      </g>
      <path
        d="M10 30.5h28"
        stroke="#FFFFFF"
        strokeOpacity={isFill ? "0.5" : "0.62"}
        strokeWidth="1"
        strokeLinecap="round"
      />
      {emblem}
    </svg>
  );
}

export function FolderIcon({ size = 48, tint }: { size?: number; tint?: string }) {
  return <FolderBase size={size} tint={tint} />;
}

type SpecialEmblemKind = SpecialFolderKind | "recycle" | "network";

function SpecialGlyph({ kind }: { kind: SpecialEmblemKind }) {
  switch (kind) {
    case "desktop":
      return (
        <>
          <rect x="19.4" y="24.2" width="9.2" height="6.2" rx="1.1" fill="#0F6CBD" />
          <path d="M23 30.4v1.3h-2.3v1.1h6.6v-1.1H25v-1.3z" fill="#0F6CBD" />
        </>
      );
    case "downloads":
      return (
        <>
          <path
            d="M24 23.9v6.7M20.8 27.6 24 30.8l3.2-3.2"
            stroke="#0F6CBD"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M20 32.6h8" stroke="#0F6CBD" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case "documents":
      return (
        <>
          <rect x="20.6" y="23.2" width="6.8" height="9.4" rx="1" fill="#2B579A" />
          <rect x="22.2" y="25.8" width="3.6" height="1" rx="0.5" fill="#FFFFFF" />
          <rect x="22.2" y="28" width="3.6" height="1" rx="0.5" fill="#FFFFFF" fillOpacity="0.82" />
          <rect x="22.2" y="30.2" width="2.6" height="1" rx="0.5" fill="#FFFFFF" fillOpacity="0.66" />
        </>
      );
    case "pictures":
      return (
        <>
          <rect x="19.6" y="24" width="8.8" height="7.6" rx="1.2" fill="#0E9BB5" />
          <circle cx="25.4" cy="26.4" r="1" fill="#FFD166" />
          <path d="M20.5 30.7l2.6-3 1.8 2 1.4-1.6 2 2.6z" fill="#FFFFFF" />
        </>
      );
    case "music":
      return (
        <>
          <path
            d="M25.7 28.4v-5.7l3.1-.7v5.5"
            stroke="#7C3AED"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="23.5" cy="29" r="1.7" fill="#7C3AED" />
          <circle cx="26.6" cy="27.9" r="1.7" fill="#7C3AED" />
        </>
      );
    case "videos":
      return (
        <>
          <rect x="19.8" y="24.2" width="8.4" height="7.2" rx="1.8" fill="#EA580C" />
          <path d="M23.3 26.1l3.3 1.8-3.3 1.8z" fill="#FFFFFF" />
        </>
      );
    case "recycle":
      return (
        <>
          <path d="M20.7 24.4h6.6" stroke="#B91C1C" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M22.8 24.4v-1.3h2.4v1.3" stroke="#B91C1C" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          <path
            d="M21.3 24.7l.55 5.7a1 1 0 0 0 1 .9h2.3a1 1 0 0 0 1-.9l.55-5.7"
            stroke="#B91C1C"
            strokeWidth="1.3"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M23.3 26.6v3.1M24.7 26.6v3.1" stroke="#B91C1C" strokeWidth="0.9" strokeLinecap="round" />
        </>
      );
    case "network":
      return (
        <>
          <circle cx="24" cy="28.8" r="4.3" stroke="#0F6CBD" strokeWidth="1.4" fill="none" />
          <ellipse cx="24" cy="28.8" rx="1.9" ry="4.3" stroke="#0F6CBD" strokeWidth="1.1" fill="none" />
          <path d="M19.7 28.8h8.6" stroke="#0F6CBD" strokeWidth="1.1" />
        </>
      );
  }
}

export function SpecialFolderIcon({
  kind,
  size = 48,
  tint,
}: {
  kind: SpecialEmblemKind;
  size?: number;
  tint?: string;
}) {
  if (size < 26) return <CompactSpecialIcon kind={kind} size={size} />;
  return (
    <FolderBase
      size={size}
      tint={tint}
      emblem={
        <g transform="translate(6.2 14.3) scale(0.74)">
          <rect x="16.6" y="21.2" width="14.8" height="14.8" rx="3.8" fill="#FFFFFF" />
          <rect
            x="16.6"
            y="21.2"
            width="14.8"
            height="14.8"
            rx="3.8"
            fill="none"
            stroke="#000000"
            strokeOpacity="0.1"
            strokeWidth="0.8"
          />
          <SpecialGlyph kind={kind} />
        </g>
      }
    />
  );
}

const SPECIAL_ACCENT: Record<SpecialEmblemKind, string> = {
  desktop: "#3B9BF0",
  downloads: "#22B45A",
  documents: "#2B579A",
  pictures: "#0E9BB5",
  music: "#7C3AED",
  videos: "#EA580C",
  recycle: "#8A94A2",
  network: "#3B9BF0",
};

function CompactFolderEmblem({ kind }: { kind: SpecialEmblemKind }) {
  switch (kind) {
    case "documents":
      return (
        <>
          <rect x="12.4" y="14.4" width="7.2" height="9.2" rx="1.1" fill="#FFFFFF" />
          <rect x="14" y="17" width="4" height="1" rx="0.5" fill="#2B579A" />
          <rect x="14" y="19" width="4" height="1" rx="0.5" fill="#2B579A" fillOpacity="0.82" />
          <rect x="14" y="21" width="2.8" height="1" rx="0.5" fill="#2B579A" fillOpacity="0.64" />
        </>
      );
    case "pictures":
      return (
        <>
          <rect x="11.8" y="14.8" width="8.4" height="7.4" rx="1.2" fill="#FFFFFF" />
          <circle cx="17.2" cy="17.4" r="1.1" fill="#0E9BB5" />
          <path d="M12.8 21.2l2.8-3.4 1.9 2.1 1.4-1.7 2.2 3z" fill="#0E9BB5" />
        </>
      );
    case "music":
      return (
        <>
          <path
            d="M17.6 20.4v-6.2l3.4-.8v6"
            stroke="#7C3AED"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="15.2" cy="20.8" r="1.8" fill="#7C3AED" />
          <circle cx="18.6" cy="19.8" r="1.8" fill="#7C3AED" />
        </>
      );
    case "videos":
      return (
        <>
          <rect x="11.8" y="14.8" width="8.4" height="7.4" rx="1.6" fill="#FFFFFF" />
          <path d="M15.2 16.8l3.4 1.9-3.4 1.9z" fill="#EA580C" />
        </>
      );
  }
  return null;
}

function CompactAccentGlyph({ kind }: { kind: SpecialEmblemKind }) {
  const c = SPECIAL_ACCENT[kind];
  switch (kind) {
    case "desktop":
      return (
        <>
          <rect x="6.6" y="7.4" width="18.8" height="12.6" rx="1.9" stroke={c} strokeWidth="2" fill="none" />
          <path d="M13 24.6h6M16 20v4.6" stroke={c} strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "downloads":
      return (
        <>
          <path
            d="M16 6.6v11.6M10.8 13.4 16 18.6l5.2-5.2"
            stroke={c}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M9.4 24.4h13.2" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case "recycle":
      return (
        <>
          <path d="M9.6 10.6h12.8" stroke={c} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M13.2 10.6V8.6h5.6v2" stroke={c} strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <path
            d="M10.4 11.2l.9 11.2a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.9-11.2"
            stroke={c}
            strokeWidth="2"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M14 14.6v6.6M18 14.6v6.6" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case "network":
      return (
        <>
          <circle cx="16" cy="16" r="9.4" stroke={c} strokeWidth="2" fill="none" />
          <ellipse cx="16" cy="16" rx="4.2" ry="9.4" stroke={c} strokeWidth="1.6" fill="none" />
          <path d="M6.4 16h19.2" stroke={c} strokeWidth="1.6" />
        </>
      );
  }
  return null;
}

function CompactSpecialIcon({ kind, size }: { kind: SpecialEmblemKind; size: number }) {
  const raw = useId();
  const gid = "sf" + raw.replace(/[^a-zA-Z0-9]/g, "");
  if (kind === "documents" || kind === "pictures" || kind === "music" || kind === "videos") {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="6" y1="7" x2="24" y2="28" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFD968" />
            <stop offset="1" stopColor="#EFA91B" />
          </linearGradient>
        </defs>
        <path
          d="M3.4 10c0-1.2 1-2.2 2.2-2.2h6.6l2.6 3h11.6c1.2 0 2.2 1 2.2 2.2v11.6c0 1.2-1 2.2-2.2 2.2H5.6c-1.2 0-2.2-1-2.2-2.2z"
          fill={`url(#${gid})`}
          stroke="rgba(140,90,4,.35)"
          strokeWidth="0.8"
        />
        <path d="M3.4 15.2h25.8" stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="0.8" />
        <CompactFolderEmblem kind={kind} />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <CompactAccentGlyph kind={kind} />
    </svg>
  );
}

export function DriveIcon({ size = 48 }: { size?: number }) {
  const isFill = useIconTheme() === "fill";
  const raw = useId();
  const uid = raw.replace(/[^a-zA-Z0-9]/g, "");
  const body = `db${uid}`;
  const top = `dt${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={body} x1="24" y1="18" x2="24" y2="39" gradientUnits="userSpaceOnUse">
          <stop stopColor={isFill ? "#DBEEFF" : "#FFFFFF"} />
          <stop offset="0.5" stopColor={isFill ? "#7FB8EC" : "#E4E4E4"} />
          <stop offset="1" stopColor={isFill ? "#2F7FD0" : "#C6C6C6"} />
        </linearGradient>
        <linearGradient id={top} x1="24" y1="11" x2="24" y2="19" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#EDEDED" />
        </linearGradient>
      </defs>
      <path
        d="M6.5 18.5 16.5 11h25v7.5z"
        fill={`url(#${top})`}
        stroke="rgba(0,0,0,.28)"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 18.5h35v16a4 4 0 0 1-4 4h-27a4 4 0 0 1-4-4z"
        fill={`url(#${body})`}
        stroke="rgba(0,0,0,.3)"
        strokeWidth="1"
      />
      <rect x="10" y="23.5" width="11" height="6.5" rx="1.6" fill={isFill ? "#FFFFFF" : "#2B88D8"} />
      <rect x="24" y="24.8" width="14" height="1.8" rx="0.9" fill="rgba(0,0,0,.18)" />
      <rect x="24" y="28.4" width="10" height="1.8" rx="0.9" fill="rgba(0,0,0,.12)" />
      <circle cx="37" cy="34" r="1.7" fill="#5C9A3C" fillOpacity="0.9" />
    </svg>
  );
}

const PAGE =
  "M9.4 2.6h8.9l7.1 7.1V28a1.9 1.9 0 0 1-1.9 1.9H9.4A1.9 1.9 0 0 1 7.5 28V4.5a1.9 1.9 0 0 1 1.9-1.9z";

const BADGE: Record<string, { bg: string; label: string }> = {
  DOCX: { bg: "#2B579A", label: "W" },
  DOC: { bg: "#2B579A", label: "W" },
  XLSX: { bg: "#217346", label: "X" },
  XLS: { bg: "#217346", label: "X" },
  PPTX: { bg: "#C43E1C", label: "P" },
  PPT: { bg: "#C43E1C", label: "P" },
  PDF: { bg: "#C42B1C", label: "PDF" },
};

function FileArt({ ext, accent }: { ext: string; accent: string }) {
  switch (ext) {
    case "JPG":
    case "JPEG":
    case "PNG":
    case "GIF":
    case "BMP":
    case "WEBP":
      return (
        <>
          <rect x="8" y="6.5" width="17" height="21" fill="#E7F2FC" />
          <circle cx="20.4" cy="12.4" r="2.5" fill="#FFC145" />
          <path d="M8 22.5l5.1-6.4 3.7 3.9 3.1-3.2L26 22.4v3.1a1.5 1.5 0 0 1-1.5 1.5H8z" fill="#6DB1E0" />
          <path d="M8 24.9l5.1-5.8 3.7 3.5 3.1-2.9L26 25v3a1.4 1.4 0 0 1-1.4 1.4H8z" fill="#3F86C0" />
        </>
      );
    case "MP4":
    case "MKV":
    case "AVI":
    case "MOV":
    case "WEBM":
      return (
        <>
          <rect x="8" y="7.5" width="17" height="20" rx="1.5" fill="#22365E" />
          <rect x="8" y="7.5" width="17" height="20" rx="1.5" fill="#5B8DEF" fillOpacity="0.28" />
          <path d="M14.4 13.9l5.4 3.3-5.4 3.3z" fill="#FFFFFF" />
          <rect x="9.7" y="9.8" width="1.7" height="2.1" rx="0.5" fill="#FFFFFF" fillOpacity="0.8" />
          <rect x="9.7" y="14.1" width="1.7" height="2.1" rx="0.5" fill="#FFFFFF" fillOpacity="0.8" />
          <rect x="9.7" y="18.4" width="1.7" height="2.1" rx="0.5" fill="#FFFFFF" fillOpacity="0.8" />
          <rect x="21.6" y="9.8" width="1.7" height="2.1" rx="0.5" fill="#FFFFFF" fillOpacity="0.8" />
          <rect x="21.6" y="14.1" width="1.7" height="2.1" rx="0.5" fill="#FFFFFF" fillOpacity="0.8" />
          <rect x="21.6" y="18.4" width="1.7" height="2.1" rx="0.5" fill="#FFFFFF" fillOpacity="0.8" />
        </>
      );
    case "MP3":
    case "WAV":
    case "FLAC":
    case "AAC":
      return (
        <>
          <circle cx="16.4" cy="18" r="6.4" fill="#7B4DB8" />
          <path d="M17.6 11.4l5-1.1v7.4" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          <circle cx="20.9" cy="18.2" r="2" fill="#FFFFFF" />
          <circle cx="15" cy="19.5" r="2.2" fill="#FFFFFF" />
        </>
      );
    case "ZIP":
    case "RAR":
    case "7Z":
      return (
        <>
          <path d="M8.6 27V12.4a1.7 1.7 0 0 1 1.7-1.7h3.9l1.7 2h6.5a1.7 1.7 0 0 1 1.7 1.7V27z" fill="#F2B63D" />
          <rect x="8" y="15.2" width="17" height="11.8" rx="1.4" fill="#FFD968" stroke="rgba(0,0,0,.14)" strokeWidth="0.8" />
          <rect x="15.7" y="15.2" width="1.6" height="6.4" fill="#8A6414" />
          <rect x="15.05" y="16.3" width="2.9" height="1.4" rx="0.4" fill="#5C4308" />
          <rect x="15.05" y="18.7" width="2.9" height="1.4" rx="0.4" fill="#5C4308" />
          <rect x="15.9" y="21.3" width="1.2" height="2.7" rx="0.6" fill="#5C4308" />
        </>
      );
    case "EXE":
    case "MSI":
      return (
        <>
          <rect x="8.6" y="9.6" width="15.8" height="15.8" rx="2" fill="#EAF2FD" stroke="#2B88D8" strokeOpacity="0.5" strokeWidth="1" />
          <path d="M8.6 11.6a2 2 0 0 1 2-2h11.8a2 2 0 0 1 2 2v2.1H8.6z" fill="#2B88D8" />
          <circle cx="16.5" cy="19.7" r="3.3" fill="none" stroke="#2B88D8" strokeWidth="1.6" />
          <circle cx="16.5" cy="19.7" r="1.1" fill="#2B88D8" />
        </>
      );
    case "JS":
    case "TS":
    case "JSX":
    case "TSX":
    case "JSON":
    case "HTML":
    case "HTM":
    case "CSS":
    case "MD":
    case "XML":
      return (
        <>
          <path d="M13.4 13.4 9.9 17.5l3.5 4.1" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M18.4 13l-2.8 9.1" stroke={accent} strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M19.6 13.4l3.5 4.1-3.5 4.1" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      );
    case "ISO":
      return (
        <>
          <circle cx="16.5" cy="17.6" r="8" fill="#D9DEE6" stroke="rgba(0,0,0,.18)" />
          <circle cx="16.5" cy="17.6" r="3.2" fill="#FFFFFF" stroke="rgba(0,0,0,.18)" />
          <circle cx="16.5" cy="17.6" r="1.1" fill="#9AA4B2" />
        </>
      );
    case "SYS":
    case "INI":
      return (
        <>
          <rect x="11" y="12" width="11" height="1.8" rx="0.9" fill="#9A9A9A" />
          <rect x="11" y="16" width="11" height="1.8" rx="0.9" fill="#9A9A9A" fillOpacity="0.8" />
          <rect x="11" y="20" width="7" height="1.8" rx="0.9" fill="#9A9A9A" fillOpacity="0.6" />
        </>
      );
    default:
      return (
        <>
          <rect x="11" y="13.4" width="11" height="1.8" rx="0.9" fill={accent} fillOpacity="0.85" />
          <rect x="11" y="17.4" width="8.6" height="1.8" rx="0.9" fill={accent} fillOpacity="0.5" />
          <rect x="11" y="21.4" width="10" height="1.8" rx="0.9" fill={accent} fillOpacity="0.32" />
        </>
      );
  }
}

const ACCENT: Record<string, string> = {
  DOCX: "#2B579A",
  DOC: "#2B579A",
  XLSX: "#217346",
  XLS: "#217346",
  PPTX: "#C43E1C",
  PPT: "#C43E1C",
  PDF: "#C42B1C",
  TXT: "#6E6E6E",
  JPG: "#3F86C0",
  PNG: "#3F86C0",
  MP3: "#7B4DB8",
  WAV: "#7B4DB8",
  MP4: "#1B4E8E",
  MKV: "#1B4E8E",
  ZIP: "#B98A18",
  RAR: "#B98A18",
  "7Z": "#B98A18",
  EXE: "#2B88D8",
  MSI: "#2B88D8",
  ISO: "#7C8798",
  JS: "#B58900",
  TS: "#2B6CB0",
  JSX: "#2B6CB0",
  TSX: "#2B6CB0",
  JSON: "#5C6B2A",
  HTML: "#C24E1C",
  HTM: "#C24E1C",
  CSS: "#1B6AC9",
  MD: "#5B7C99",
  XML: "#7A5C2E",
  SYS: "#9A9A9A",
  INI: "#9A9A9A",
};

type FillCategory = "image" | "video" | "audio" | "archive" | "app" | "code" | "pdf" | "doc" | "sheet" | "slides" | "text" | "default";

const FILL_GRADIENTS: Record<FillCategory, [string, string]> = {
  image: ["#34D399", "#0E9BB5"],
  video: ["#8B7CFF", "#3B5BFF"],
  audio: ["#F472B6", "#9333EA"],
  archive: ["#FDBA4C", "#F97316"],
  app: ["#38BDF8", "#2563EB"],
  code: ["#2DD4BF", "#0F766E"],
  pdf: ["#FB7185", "#DC2626"],
  doc: ["#60A5FA", "#1D4ED8"],
  sheet: ["#4ADE80", "#15803D"],
  slides: ["#FB923C", "#EA580C"],
  text: ["#A8B8C8", "#64748B"],
  default: ["#9DB4C8", "#5B7A99"],
};

function fillCategoryOf(ext: string): FillCategory {
  if (["JPG", "JPEG", "PNG", "GIF", "BMP", "WEBP", "AVIF", "TIF", "TIFF", "ICO", "HEIC", "PSD", "AI", "EPS", "SVG"].includes(ext)) return "image";
  if (["MP4", "MKV", "AVI", "MOV", "WEBM", "M4V", "WMV"].includes(ext)) return "video";
  if (["MP3", "WAV", "FLAC", "AAC", "OGG", "OPUS", "M4A"].includes(ext)) return "audio";
  if (["ZIP", "RAR", "7Z", "TAR", "GZ", "BZ2", "XZ", "ISO", "IMG"].includes(ext)) return "archive";
  if (["EXE", "MSI", "COM", "MSC", "BAT", "CMD", "SCR", "APK", "APPX", "MSIX"].includes(ext)) return "app";
  if (["JS", "TS", "JSX", "TSX", "JSON", "HTML", "HTM", "CSS", "XML", "PY", "JAVA", "C", "CPP", "CS", "GO", "RS", "PHP", "RB"].includes(ext)) return "code";
  if (ext === "PDF") return "pdf";
  if (["DOC", "DOCX", "ODT", "RTF"].includes(ext)) return "doc";
  if (["XLS", "XLSX", "ODS", "CSV"].includes(ext)) return "sheet";
  if (["PPT", "PPTX", "ODP"].includes(ext)) return "slides";
  if (["TXT", "MD", "LOG"].includes(ext)) return "text";
  return "default";
}

function FillGlyph({ category }: { category: FillCategory }) {
  switch (category) {
    case "image":
      return (
        <>
          <circle cx="20.2" cy="12.2" r="2.4" fill="#FFFFFF" />
          <path d="M8.5 26.5 14 19l3.6 4.2 3-3.4L24.5 26.5z" fill="#FFFFFF" fillOpacity={0.95} />
        </>
      );
    case "video":
      return <path d="M14.2 13.4l6.6 3.6-6.6 3.6z" fill="#FFFFFF" />;
    case "audio":
      return (
        <>
          <path d="M18.6 20.4v-8.6l5-1.2v7.6" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <circle cx="15" cy="21.4" r="2.4" fill="#FFFFFF" />
          <circle cx="20.9" cy="19.4" r="2.4" fill="#FFFFFF" />
        </>
      );
    case "archive":
      return (
        <>
          <rect x="15.7" y="11.5" width="1.8" height="13" rx="0.6" fill="rgba(0,0,0,0.38)" />
          <rect x="14.9" y="13.4" width="3.4" height="1.3" rx="0.4" fill="#FFFFFF" />
          <rect x="14.9" y="16.6" width="3.4" height="1.3" rx="0.4" fill="#FFFFFF" />
          <rect x="14.9" y="19.8" width="3.4" height="1.3" rx="0.4" fill="#FFFFFF" />
        </>
      );
    case "app":
      return (
        <>
          <rect x="10" y="10.8" width="13" height="12.4" rx="1.8" fill="none" stroke="#FFFFFF" strokeWidth="1.9" />
          <path d="M10 14.6h13" stroke="#FFFFFF" strokeWidth="1.9" />
          <circle cx="16.5" cy="19.4" r="2.6" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
        </>
      );
    case "code":
      return (
        <>
          <path d="M13.2 13.2 9.6 17.4l3.6 4.2" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M18.6 12.6l-2.7 9.4" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M19.8 13.2l3.6 4.2-3.6 4.2" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      );
    default:
      return (
        <>
          <rect x="11" y="13" width="11" height="1.9" rx="0.95" fill="#FFFFFF" fillOpacity={0.92} />
          <rect x="11" y="17" width="8.6" height="1.9" rx="0.95" fill="#FFFFFF" fillOpacity={0.72} />
          <rect x="11" y="21" width="10" height="1.9" rx="0.95" fill="#FFFFFF" fillOpacity={0.52} />
        </>
      );
  }
}

function FillFileIcon({ item, size = 16 }: { item: FsItem; size?: number }) {
  const raw = useId();
  const uid = raw.replace(/[^a-zA-Z0-9]/g, "");
  const gid = `fg${uid}`;
  const ext = (item.ext ?? "").toUpperCase();
  const category = fillCategoryOf(ext);
  const [c1, c2] = FILL_GRADIENTS[category];
  const badge = BADGE[ext];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="16" y1="2" x2="16" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </linearGradient>
      </defs>
      <path d={PAGE} fill={`url(#${gid})`} />
      <path d="M18.3 2.6 25.4 9.7h-5.2a1.9 1.9 0 0 1-1.9-1.9z" fill="#FFFFFF" fillOpacity={0.45} />
      <FillGlyph category={category} />
      {badge && (
        <>
          <rect x="9.4" y="18.4" width="13.2" height="8.2" rx="1.6" fill="#FFFFFF" fillOpacity={0.95} />
          <text
            x="16"
            y="24.9"
            textAnchor="middle"
            fontSize={badge.label.length > 1 ? 5.2 : 6.6}
            fontFamily="Segoe UI, sans-serif"
            fontWeight="700"
            fill={badge.bg}
          >
            {badge.label}
          </text>
        </>
      )}
    </svg>
  );
}

type BrandKind =
  | "winrar"
  | "sevenzip"
  | "photoshop"
  | "illustrator"
  | "acrobat"
  | "word"
  | "excel"
  | "ppt"
  | "vlc"
  | "audio"
  | "notepad"
  | "app"
  | "code"
  | "raw"
  | "premiere"
  | "ae"
  | "xd"
  | "figma"
  | "sketch"
  | "threeD"
  | "font"
  | "book"
  | "android"
  | "disc"
  | "torrent";

const BRAND_BY_EXT: Record<string, BrandKind> = {
  RAR: "winrar",
  ZIP: "winrar",
  "7Z": "sevenzip",
  PSD: "photoshop",
  PSB: "photoshop",
  AI: "illustrator",
  EPS: "illustrator",
  XD: "xd",
  FIG: "figma",
  SKETCH: "sketch",
  BLEND: "threeD",
  OBJ: "threeD",
  STL: "threeD",
  FBX: "threeD",
  "3DS": "threeD",
  PRPROJ: "premiere",
  AEP: "ae",
  CR2: "raw",
  CR3: "raw",
  NEF: "raw",
  ARW: "raw",
  DNG: "raw",
  ORF: "raw",
  RAF: "raw",
  RW2: "raw",
  PEF: "raw",
  SRW: "raw",
  TTF: "font",
  OTF: "font",
  TTC: "font",
  WOFF: "font",
  WOFF2: "font",
  EPUB: "book",
  MOBI: "book",
  AZW3: "book",
  FB2: "book",
  ISO: "disc",
  IMG: "disc",
  DMG: "disc",
  VHD: "disc",
  VHDX: "disc",
  TORRENT: "torrent",
  PDF: "acrobat",
  DOC: "word",
  DOCX: "word",
  ODT: "word",
  RTF: "word",
  XLS: "excel",
  XLSX: "excel",
  ODS: "excel",
  CSV: "excel",
  PPT: "ppt",
  PPTX: "ppt",
  ODP: "ppt",
  MP4: "vlc",
  MKV: "vlc",
  AVI: "vlc",
  MOV: "vlc",
  WEBM: "vlc",
  M4V: "vlc",
  WMV: "vlc",
  MP3: "audio",
  WAV: "audio",
  FLAC: "audio",
  AAC: "audio",
  OGG: "audio",
  OPUS: "audio",
  M4A: "audio",
  TXT: "notepad",
  MD: "notepad",
  LOG: "notepad",
  EXE: "app",
  MSI: "app",
  COM: "app",
  BAT: "app",
  CMD: "app",
  APK: "android",
  APPX: "app",
  MSIX: "app",
  JS: "code",
  TS: "code",
  JSX: "code",
  TSX: "code",
  JSON: "code",
  HTML: "code",
  HTM: "code",
  CSS: "code",
  XML: "code",
  PY: "code",
  JAVA: "code",
  C: "code",
  CPP: "code",
  CS: "code",
  GO: "code",
  RS: "code",
  PHP: "code",
  RB: "code",
};

export function brandKindOf(ext?: string): BrandKind | undefined {
  return BRAND_BY_EXT[(ext ?? "").toUpperCase()];
}

const BRAND_TILE: Partial<Record<BrandKind, { base: string; border: string }>> = {
  photoshop: { base: "#001E36", border: "#31A8FF" },
  illustrator: { base: "#330000", border: "#FF9A00" },
  acrobat: { base: "#B30B00", border: "#F87171" },
  word: { base: "#185ABD", border: "#5B8DEF" },
  excel: { base: "#107C41", border: "#4ADE80" },
  ppt: { base: "#C43E1C", border: "#FB923C" },
  audio: { base: "#7C3AED", border: "#C4B5FD" },
  notepad: { base: "#F7FAFF", border: "#C7D6E6" },
  app: { base: "#2B88D8", border: "#7CC0F0" },
  code: { base: "#1F2937", border: "#475569" },
  sevenzip: { base: "#FFFFFF", border: "#C9D2DD" },
  raw: { base: "#0B1A2B", border: "#4FB3FF" },
  premiere: { base: "#1B0033", border: "#9999FF" },
  ae: { base: "#1F0740", border: "#D8B4FE" },
  xd: { base: "#2E001F", border: "#FF61F6" },
  figma: { base: "#1E1E1E", border: "#52525B" },
  sketch: { base: "#FFFFFF", border: "#E5E7EB" },
  threeD: { base: "#334155", border: "#64748B" },
  font: { base: "#F3F4F6", border: "#CBD5E1" },
  book: { base: "#B45309", border: "#FBBF24" },
  android: { base: "#052E16", border: "#3DDC84" },
  disc: { base: "#F8FAFC", border: "#CBD5E1" },
  torrent: { base: "#0E7490", border: "#67E8F9" },
};

function BrandGlyph({ kind }: { kind: BrandKind }) {
  switch (kind) {
    case "winrar":
      return (
        <g transform="skewX(11)">
          <rect x="3.4" y="8.2" width="6.4" height="17.4" rx="1.3" fill="#1E88E5" />
          <rect x="10.5" y="6.6" width="6.4" height="19" rx="1.3" fill="#43A047" />
          <rect x="17.6" y="8.2" width="6.4" height="17.4" rx="1.3" fill="#F5A623" />
          <rect x="4.3" y="10.4" width="4.6" height="1.5" rx="0.5" fill="#FFFFFF" fillOpacity="0.62" />
          <rect x="11.4" y="8.8" width="4.6" height="1.5" rx="0.5" fill="#FFFFFF" fillOpacity="0.62" />
          <rect x="18.5" y="10.4" width="4.6" height="1.5" rx="0.5" fill="#FFFFFF" fillOpacity="0.62" />
          <rect x="4.3" y="23.7" width="4.6" height="1.3" rx="0.5" fill="#FFFFFF" fillOpacity="0.32" />
          <rect x="11.4" y="23.7" width="4.6" height="1.3" rx="0.5" fill="#FFFFFF" fillOpacity="0.32" />
          <rect x="18.5" y="23.7" width="4.6" height="1.3" rx="0.5" fill="#FFFFFF" fillOpacity="0.32" />
        </g>
      );
    case "sevenzip":
      return (
        <text
          x="16"
          y="21.8"
          textAnchor="middle"
          fontSize="10.4"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontWeight="700"
          fill="#1F2937"
        >
          7z
        </text>
      );
    case "photoshop":
      return (
        <text
          x="16"
          y="16.8"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="12.4"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontWeight="700"
          fill="#31A8FF"
        >
          Ps
        </text>
      );
    case "illustrator":
      return (
        <text
          x="16"
          y="16.8"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="12.4"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontWeight="700"
          fill="#FF9A00"
        >
          Ai
        </text>
      );
    case "acrobat":
      return (
        <>
          <path
            d="M10.6 23.8 15.1 9.1c.2-.7.8-1.1 1.5-1.1h.8c.7 0 1.3.4 1.5 1.1l4.5 14.7"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M12.7 18.4h6.6" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case "word":
    case "excel":
    case "ppt": {
      const letter = kind === "word" ? "W" : kind === "excel" ? "X" : "P";
      return (
        <text
          x="16"
          y="22.2"
          textAnchor="middle"
          fontSize="15"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontWeight="700"
          fill="#FFFFFF"
        >
          {letter}
        </text>
      );
    }
    case "vlc":
      return (
        <>
          <rect x="14.4" y="4" width="3.2" height="2.6" rx="0.9" fill="#FFB74D" />
          <path d="M13.6 6h4.8c.8 0 1.5.6 1.7 1.4l3.9 15.2H8l3.9-15.2c.2-.8.9-1.4 1.7-1.4z" fill="#FF8A00" />
          <path d="M10.9 12.4h10.2l.6 2.6H10.3z" fill="#FFFFFF" fillOpacity="0.92" />
          <path d="M9.9 18.4h12.2l.6 2.6H9.3z" fill="#FFFFFF" fillOpacity="0.92" />
          <rect x="7" y="22.4" width="18" height="4" rx="1.6" fill="#F57C00" />
        </>
      );
    case "audio":
      return (
        <>
          <path
            d="M18.4 20.6V9.5l5.2-1.3v9.6"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="14.4" cy="21.5" r="2.5" fill="#FFFFFF" />
          <circle cx="19.6" cy="20.2" r="2.5" fill="#FFFFFF" />
        </>
      );
    case "notepad":
      return (
        <>
          <rect x="7" y="7.6" width="18" height="4.2" rx="1.5" fill="#4C8DFF" />
          <rect x="7" y="14.4" width="13.4" height="1.9" rx="0.95" fill="#94A3B8" />
          <rect x="7" y="18.4" width="10.6" height="1.9" rx="0.95" fill="#94A3B8" fillOpacity="0.82" />
          <rect x="7" y="22.4" width="12.2" height="1.9" rx="0.95" fill="#94A3B8" fillOpacity="0.64" />
        </>
      );
    case "app":
      return (
        <>
          <rect x="9" y="9" width="6.2" height="6.2" rx="1.3" fill="#FFFFFF" />
          <rect x="16.8" y="9" width="6.2" height="6.2" rx="1.3" fill="#FFFFFF" fillOpacity="0.86" />
          <rect x="9" y="16.8" width="6.2" height="6.2" rx="1.3" fill="#FFFFFF" fillOpacity="0.86" />
          <rect x="16.8" y="16.8" width="6.2" height="6.2" rx="1.3" fill="#FFFFFF" fillOpacity="0.7" />
        </>
      );
    case "code":
      return (
        <>
          <path d="M13.6 11.6 9.4 16l4.2 4.4" stroke="#5EEAD4" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M18.4 11.6 22.6 16l-4.2 4.4" stroke="#5EEAD4" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M17.8 10.4 14.2 21.6" stroke="#FBBF24" strokeWidth="2.1" strokeLinecap="round" />
        </>
      );
    case "raw":
      return (
        <>
          <rect x="8.2" y="12.4" width="15.6" height="10" rx="2.4" fill="none" stroke="#7DD3FC" strokeWidth="1.7" />
          <path d="M12.1 12.4l1.4-2.2h5l1.4 2.2" stroke="#7DD3FC" strokeWidth="1.7" strokeLinejoin="round" fill="none" />
          <circle cx="16" cy="17.4" r="3.1" fill="none" stroke="#7DD3FC" strokeWidth="1.7" />
          <circle cx="16" cy="17.4" r="1.1" fill="#7DD3FC" />
          <rect x="21.2" y="14.2" width="1.2" height="1.2" rx="0.4" fill="#7DD3FC" />
        </>
      );
    case "premiere":
    case "ae":
    case "xd": {
      const label = kind === "premiere" ? "Pr" : kind === "ae" ? "Ae" : "Xd";
      const color = kind === "premiere" ? "#9999FF" : kind === "ae" ? "#D8B4FE" : "#FF61F6";
      return (
        <text
          x="16"
          y="16.8"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="12.4"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontWeight="700"
          fill={color}
        >
          {label}
        </text>
      );
    }
    case "figma":
      return (
        <>
          <circle cx="12.6" cy="10.4" r="2.7" fill="#F24E1E" />
          <circle cx="19.4" cy="10.4" r="2.7" fill="#FF7262" />
          <circle cx="12.6" cy="16" r="2.7" fill="#A259FF" />
          <circle cx="19.4" cy="16" r="2.7" fill="#1ABCFE" />
          <circle cx="12.6" cy="21.6" r="2.7" fill="#0ACF83" />
        </>
      );
    case "sketch":
      return (
        <>
          <path d="M16 7.2 24.4 14.2 16 24.8 7.6 14.2z" fill="#FDB300" />
          <path
            d="M7.6 14.2h16.8M12.4 14.2 16 7.2l3.6 7M12.4 14.2 16 24.8l3.6-10.6"
            stroke="#E09A00"
            strokeWidth="0.7"
            strokeOpacity="0.7"
            fill="none"
          />
        </>
      );
    case "threeD":
      return (
        <>
          <path
            d="M16 7.2 23.6 11.6v8.8L16 24.8 8.4 20.4v-8.8z"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M8.4 11.6 16 16l7.6-4.4M16 16v8.8"
            stroke="#E2E8F0"
            strokeWidth="1.1"
            strokeOpacity="0.75"
            fill="none"
          />
        </>
      );
    case "font":
      return (
        <text
          x="16"
          y="21.4"
          textAnchor="middle"
          fontSize="11.6"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontWeight="700"
          letterSpacing="-0.6"
          fill="#1F2937"
        >
          Aa
        </text>
      );
    case "book":
      return (
        <>
          <path d="M8.6 10.2c2.5-1 5-.8 7.4.9v12.5c-2.4-1.7-4.9-1.9-7.4-.9z" fill="#FFFFFF" />
          <path d="M23.4 10.2c-2.5-1-5-.8-7.4.9v12.5c2.4-1.7 4.9-1.9 7.4-.9z" fill="#FFFFFF" fillOpacity="0.85" />
          <path d="M16 11.1v12.5" stroke="#FDE68A" strokeWidth="0.8" strokeOpacity="0.7" />
        </>
      );
    case "android":
      return (
        <>
          <path d="M10.4 15.4a5.6 5.6 0 0 1 11.2 0v6.3H10.4z" fill="#3DDC84" />
          <circle cx="13.5" cy="17.7" r="1" fill="#052E16" />
          <circle cx="18.5" cy="17.7" r="1" fill="#052E16" />
          <path d="M12.2 10.5 10.9 8.3M19.8 10.5l1.3-2.2" stroke="#3DDC84" strokeWidth="1.2" strokeLinecap="round" />
          <rect x="10.4" y="22.5" width="11.2" height="1.4" rx="0.7" fill="#3DDC84" fillOpacity="0.55" />
        </>
      );
    case "disc":
      return (
        <>
          <circle cx="16" cy="16" r="9.2" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
          <circle cx="16" cy="16" r="5.6" fill="none" stroke="#CBD5E1" strokeWidth="1" />
          <circle cx="16" cy="16" r="3.4" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" />
          <circle cx="16" cy="16" r="1.1" fill="#64748B" />
          <path
            d="M16 6.8a9.2 9.2 0 0 1 8.8 6.5"
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeOpacity="0.8"
            fill="none"
          />
        </>
      );
    case "torrent":
      return (
        <>
          <path
            d="M16 8.8v8.8M12.1 13.8l3.9 3.9 3.9-3.9"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M10.2 21.6h11.6" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </>
      );
  }
}

function BrandFileIcon({ kind, size = 16 }: { kind: BrandKind; size?: number }) {
  const raw = useId();
  const uid = raw.replace(/[^a-zA-Z0-9]/g, "");
  const gloss = `bgl${uid}`;
  const clip = `bcl${uid}`;
  const tile = BRAND_TILE[kind];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gloss} x1="16" y1="3.2" x2="16" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={clip}>
          <rect x="3.2" y="3.2" width="25.6" height="25.6" rx="5.6" />
        </clipPath>
      </defs>
      {tile && (
        <>
          <rect x="3.2" y="3.2" width="25.6" height="25.6" rx="5.6" fill={tile.base} />
          <g clipPath={`url(#${clip})`}>
            <rect x="3.2" y="3.2" width="25.6" height="25.6" fill={`url(#${gloss})`} />
          </g>
        </>
      )}
      <BrandGlyph kind={kind} />
      {tile && (
        <rect
          x="3.2"
          y="3.2"
          width="25.6"
          height="25.6"
          rx="5.6"
          fill="none"
          stroke={tile.border}
          strokeWidth="0.9"
        />
      )}
    </svg>
  );
}

/** Windows 11 Explorer-style document page for Office files: white page, folded corner, big brand letter. */
function Win11OfficeIcon({ kind, size }: { kind: "word" | "excel" | "ppt"; size: number }) {
  const letter = kind === "word" ? "W" : kind === "excel" ? "X" : "P";
  const color = kind === "word" ? "#185ABD" : kind === "excel" ? "#107C41" : "#C43E1C";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M14 4h18l10 10v27a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"
        fill="#FFFFFF"
        stroke="rgba(0,0,0,.16)"
        strokeWidth="0.8"
      />
      <path d="M32 4v7a3 3 0 0 0 3 3h7L32 4z" fill="#E8EDF2" stroke="rgba(0,0,0,.12)" strokeWidth="0.7" />
      <text
        x="25.5"
        y="25"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="19"
        fontFamily="Segoe UI, Arial, sans-serif"
        fontWeight="700"
        fill={color}
      >
        {letter}
      </text>
      <rect x="15" y="34" width="18" height="2" rx="1" fill="#B8C4D4" fillOpacity="0.8" />
      <rect x="15" y="38.5" width="13" height="2" rx="1" fill="#B8C4D4" fillOpacity="0.55" />
    </svg>
  );
}

const shellIconCache = new Map<string, string | null>();

/** Windows shell icon (associated icon) for a real path, cached per path. */
function useShellIconSrc(item: FsItem): string | null {
  const [src, setSrc] = useState<string | null>(() =>
    item.absPath ? shellIconCache.get(item.absPath) ?? null : null,
  );
  useEffect(() => {
    const api = window.winApi?.fs;
    if (!api?.getFileIcon || !item.absPath) return;
    if (shellIconCache.has(item.absPath)) {
      setSrc(shellIconCache.get(item.absPath)!);
      return;
    }
    let alive = true;
    api
      .getFileIcon(item.absPath)
      .then((p) => {
        const url = p ? mediaUrlForPath(p) : null;
        shellIconCache.set(item.absPath!, url);
        if (alive) setSrc(url);
      })
      .catch(() => {
        shellIconCache.set(item.absPath!, null);
      });
    return () => {
      alive = false;
    };
  }, [item.absPath]);
  return src;
}

export function FileIcon({ item, size = 16, tint, asset }: { item: FsItem; size?: number; tint?: string; asset?: string }) {
  const theme = useIconTheme();
  const shellSrc = useShellIconSrc(item);
  const [shellFailed, setShellFailed] = useState(false);
  if (isGoogleDriveItem(item)) return <GoogleDriveIcon size={size} />;
  if (isOneDriveItem(item)) return <OneDriveIcon size={size} />;
  if (shellSrc && !shellFailed && !asset && !tint) {
    return (
      <img
        className={item.kind === "folder" ? "folder-icon-img" : "file-icon-img"}
        src={shellSrc}
        width={size}
        height={size}
        alt=""
        draggable={false}
        onError={() => setShellFailed(true)}
      />
    );
  }
  if (item.kind === "folder") {
    const special = specialFolderKind(item.absPath);
    // Folder sistem tetap bergambar bawaan; folder biasa memakai aset kustom
    // (per tag bila diberikan, selain itu folder-default), tint hanya warisan.
    if (special) return <SpecialFolderIcon kind={special} size={size} />;
    const src = asset ?? (tint ? null : FOLDER_DEFAULT_ICON);
    return src ? (
      <img className="folder-icon-img" src={src} width={size} height={size} alt="" draggable={false} />
    ) : (
      <FolderIcon size={size} tint={tint} />
    );
  }
  if (item.kind === "drive") return <DriveIcon size={size} />;
  if (item.kind === "shortcut") return <ShortcutIcon size={size} />;

  const ext = (item.ext ?? "").toUpperCase();
  const customFileIcon = CUSTOM_FILE_ICONS[ext];
  if (customFileIcon) {
    return <img className="file-icon-img" src={customFileIcon} width={size} height={size} alt="" draggable={false} />;
  }
  const brand = brandKindOf(ext);
  if (brand === "word" || brand === "excel" || brand === "ppt") {
    return <Win11OfficeIcon kind={brand} size={size} />;
  }
  if (brand) return <BrandFileIcon kind={brand} size={size} />;
  if (theme === "fill") return <FillFileIcon item={item} size={size} />;

  const accent = ACCENT[ext] ?? "#5C6B7A";

  // Windows 11 default: folded white page with the type glyph centered (no letter badge).
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M14 4h18l10 10v27a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"
        fill="#FFFFFF"
        stroke="rgba(0,0,0,.16)"
        strokeWidth="0.8"
      />
      <path d="M32 4v7a3 3 0 0 0 3 3h7L32 4z" fill="#E8EDF2" stroke="rgba(0,0,0,.12)" strokeWidth="0.7" />
      <g transform="translate(11.7 12.7) scale(0.81)">
        <FileArt ext={ext} accent={accent} />
      </g>
    </svg>
  );
}

function ShortcutIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d={PAGE} fill="#FFFFFF" stroke="rgba(0,0,0,.22)" strokeWidth="1.1" />
      <path d="M18.3 2.6 25.4 9.7h-5.2a1.9 1.9 0 0 1-1.9-1.9z" fill="#DDDDDD" stroke="rgba(0,0,0,.14)" strokeWidth="0.9" />
      <rect x="9" y="14.4" width="10" height="1.7" rx="0.85" fill="#9BA7B4" />
      <rect x="9" y="18.4" width="7.4" height="1.7" rx="0.85" fill="#9BA7B4" fillOpacity="0.7" />
      <rect x="5.6" y="20.6" width="8" height="8" rx="1.6" fill="#0F6CBD" stroke="#FFFFFF" strokeWidth="1.1" />
      <path d="M8.4 25.8h3.4m0 0v-3m0 3-3.4-3.4" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Thumbnail used for image files (fake photos). Falls back to a metafile icon. */
export function Thumb({ item, radius = 4 }: { item: FsItem; radius?: number }) {
  if (!item.thumb) return <FileIcon item={item} size={16} />;
  return (
    <div
      className="thumb"
      style={{ background: item.thumb, borderRadius: radius }}
      role="img"
      aria-label={item.name}
    />
  );
}
