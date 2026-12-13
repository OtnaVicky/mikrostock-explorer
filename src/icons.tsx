import { createContext, useContext, useId, type CSSProperties, type ReactNode } from "react";
import type { FsItem } from "./data";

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

export function FolderIcon({ size = 48 }: { size?: number }) {
  const isFill = useIconTheme() === "fill";
  const raw = useId();
  const uid = raw.replace(/[^a-zA-Z0-9]/g, "");
  const back = `fb${uid}`;
  const front = `ff${uid}`;
  const blue = `fbl${uid}`;
  const frontPath =
    "M5.5 20.8h37l-1.9 16.4a4.6 4.6 0 0 1-4.6 4H12a4.6 4.6 0 0 1-4.6-4z";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={back} x1="24" y1="9" x2="24" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor={isFill ? "#FBD37C" : "#F8C55A"} />
          <stop offset="1" stopColor={isFill ? "#EE9B2E" : "#E9A436"} />
        </linearGradient>
        <linearGradient id={front} x1="24" y1="20" x2="24" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor={isFill ? "#FFECB3" : "#FFE08A"} />
          <stop offset="0.55" stopColor={isFill ? "#FFD35C" : "#FFC93C"} />
          <stop offset="1" stopColor={isFill ? "#FFB800" : "#F7B733"} />
        </linearGradient>
        <linearGradient id={blue} x1="24" y1="33" x2="24" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor={isFill ? "#4FB3FF" : "#3B9BE4"} />
          <stop offset="1" stopColor="#0F6CBD" />
        </linearGradient>
        <clipPath id={`fc${uid}`}>
          <path d={frontPath} />
        </clipPath>
      </defs>
      <path
        d="M5.5 20.8V14a4.5 4.5 0 0 1 4.5-4.5h9.2c1.2 0 2.4.5 3.3 1.4l2.3 2.3c.9.9 2 1.4 3.3 1.4h10.9a4.5 4.5 0 0 1 4.5 4.5v1.7z"
        fill={`url(#${back})`}
      />
      <path d={frontPath} fill={`url(#${front})`} />
      <g clipPath={`url(#fc${uid})`}>
        <rect x="4" y="33.2" width="40" height="8.5" fill={`url(#${blue})`} />
        <rect x="4" y="20.8" width="40" height="3" fill="#FFFFFF" opacity="0.2" />
      </g>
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

export function FileIcon({ item, size = 16 }: { item: FsItem; size?: number }) {
  const theme = useIconTheme();
  if (isGoogleDriveItem(item)) return <GoogleDriveIcon size={size} />;
  if (isOneDriveItem(item)) return <OneDriveIcon size={size} />;
  if (item.kind === "folder") return <FolderIcon size={size} />;
  if (item.kind === "drive") return <DriveIcon size={size} />;
  if (item.kind === "shortcut") return <ShortcutIcon size={size} />;
  if (theme === "fill") return <FillFileIcon item={item} size={size} />;

  const ext = (item.ext ?? "").toUpperCase();
  const accent = ACCENT[ext] ?? "#5C6B7A";
  const badge = BADGE[ext];

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d={PAGE} fill="#FFFFFF" stroke="rgba(0,0,0,.22)" strokeWidth="1.1" />
      <path d="M18.3 2.6 25.4 9.7h-5.2a1.9 1.9 0 0 1-1.9-1.9z" fill="#DDDDDD" stroke="rgba(0,0,0,.14)" strokeWidth="0.9" />
      <FileArt ext={ext} accent={accent} />
      {badge && (
        <>
          <rect x="9.4" y="18.4" width="13.2" height="8.2" rx="1.6" fill={badge.bg} />
          <text
            x="16"
            y="24.9"
            textAnchor="middle"
            fontSize={badge.label.length > 1 ? 5.2 : 6.6}
            fontFamily="Segoe UI, sans-serif"
            fontWeight="700"
            fill="#FFFFFF"
          >
            {badge.label}
          </text>
        </>
      )}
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
