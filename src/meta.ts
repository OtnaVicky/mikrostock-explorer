/* Metadata for files/folders: tags, marketplace labels and comments. */

export interface TagDef {
  id: string;
  name: string;
  /** Material Symbols Rounded ligature name (Google stock icons). */
  icon: string;
  color: string;
  custom?: boolean;
}

export type LabelShape = "square" | "circle" | "hex";

export interface LabelDef {
  id: string;
  name: string;
  /** 2–3 letter monogram drawn on a self-made badge (no brand logos). */
  short: string;
  color: string;
  shape: LabelShape;
}

export interface ItemMeta {
  tags: string[];
  labels: string[];
  comment: string;
}

export const DEFAULT_TAGS: TagDef[] = [
  { id: "selesai", name: "Selesai", icon: "check_circle", color: "#0F7B0F" },
  { id: "berjalan", name: "Sedang Berjalan", icon: "progress_activity", color: "#0F6CBD" },
  { id: "belum", name: "Belum Selesai", icon: "schedule", color: "#C2410C" },
];

/*  Marketplaces are trademarks of their owners. These are self-made monogram
    badges (shape + initials + a colour), not the official logos.  */
export const LABELS: LabelDef[] = [
  { id: "adobe-stock", name: "Adobe Stock", short: "AS", color: "#B4272C", shape: "square" },
  { id: "shutterstock", name: "Shutterstock", short: "SS", color: "#D93B2B", shape: "circle" },
  { id: "magnific", name: "Magnific", short: "MG", color: "#6D3BF5", shape: "hex" },
  { id: "getty", name: "Getty Images / iStock", short: "GI", color: "#1F2937", shape: "square" },
  { id: "vecteezy", name: "Vecteezy", short: "VZ", color: "#B86E08", shape: "hex" },
  { id: "alamy", name: "Alamy", short: "AL", color: "#2F6FED", shape: "circle" },
  { id: "depositphotos", name: "Depositphotos", short: "DP", color: "#0E8F8F", shape: "square" },
  { id: "pixtastock", name: "PIXTA", short: "PX", color: "#C22A6F", shape: "circle" },
  { id: "123rf", name: "123RF", short: "123", color: "#5B7A0E", shape: "square" },
  { id: "pond5", name: "Pond5", short: "P5", color: "#0B6E7F", shape: "hex" },
];

export const TAG_COLORS = [
  "#0F7B0F",
  "#0E7A6B",
  "#0F6CBD",
  "#4F46E5",
  "#7C3AED",
  "#B4272C",
  "#D6336C",
  "#C2410C",
  "#B45309",
  "#64850B",
  "#475569",
  "#111827",
];

export const TAG_ICON_GROUPS: { label: string; icons: string[] }[] = [
  {
    label: "Status",
    icons: [
      "check_circle",
      "pending",
      "progress_activity",
      "schedule",
      "task_alt",
      "hourglass_top",
      "play_circle",
      "pause_circle",
      "done_all",
      "sync",
      "cancel",
      "do_not_disturb_on",
      "priority_high",
      "flag",
      "star",
      "bookmark",
      "label",
      "sell",
    ],
  },
  {
    label: "Pekerjaan",
    icons: [
      "work",
      "assignment",
      "description",
      "folder",
      "inventory_2",
      "archive",
      "upload",
      "download",
      "visibility",
      "payments",
      "receipt_long",
      "calendar_month",
      "push_pin",
      "send",
      "shopping_cart",
      "verified",
      "new_releases",
      "campaign",
      "trending_up",
      "bug_report",
      "lightbulb",
      "rule",
      "checklist",
      "lock",
    ],
  },
  {
    label: "Media",
    icons: [
      "photo_camera",
      "image",
      "photo_library",
      "movie",
      "music_note",
      "insert_drive_file",
      "draft",
      "brush",
      "palette",
      "edit",
      "design_services",
      "draw",
      "colorize",
      "auto_fix_high",
      "tune",
      "rocket_launch",
    ],
  },
  {
    label: "Umum",
    icons: [
      "favorite",
      "thumb_up",
      "chat_bubble",
      "notes",
      "sticky_note_2",
      "comment",
      "attach_file",
      "link",
      "share",
      "person",
      "group",
      "business",
      "storefront",
      "public",
      "language",
      "apps",
      "category",
      "dashboard",
      "insights",
      "event_available",
      "event_busy",
      "filter_alt",
      "open_in_new",
      "autorenew",
    ],
  },
];
