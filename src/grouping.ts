import type { FsItem } from "./data";
import type { GroupBy } from "./types";

export interface GroupInfo {
  key: string;
  label: string;
  ord: number;
}

const DAY = 86_400_000;

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function dateGroup(ts?: number): GroupInfo {
  if (!ts) return { key: "none", label: "Tidak bertanggal", ord: 90 };
  const now = new Date();
  const d = new Date(ts);
  const diff = Math.floor((startOfDay(now.getTime()) - startOfDay(ts)) / DAY);
  if (diff <= 0) return { key: "today", label: "Hari ini", ord: 0 };
  if (diff === 1) return { key: "yesterday", label: "Kemarin", ord: 1 };
  if (diff <= 7) return { key: "thisweek", label: "Minggu ini", ord: 2 };
  if (diff <= 14) return { key: "lastweek", label: "Minggu lalu", ord: 3 };
  const monthDiff = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
  if (monthDiff === 0) return { key: "thismonth", label: "Bulan ini", ord: 4 };
  if (monthDiff === 1) return { key: "lastmonth", label: "Bulan lalu", ord: 5 };
  const raw = d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  return {
    key: `m-${d.getFullYear()}-${d.getMonth()}`,
    label: raw.charAt(0).toUpperCase() + raw.slice(1),
    ord: 5 + monthDiff,
  };
}

function sizeGroup(item: FsItem): GroupInfo {
  if (item.kind === "folder" || item.kind === "drive") {
    return { key: "folder", label: "Folder", ord: 0 };
  }
  const b = item.bytes ?? 0;
  if (b < 1024 * 1024) return { key: "lt1m", label: "Kurang dari 1 MB", ord: 1 };
  if (b < 100 * 1024 * 1024) return { key: "1_100m", label: "1 MB – 100 MB", ord: 2 };
  if (b < 1024 * 1024 * 1024) return { key: "100m_1g", label: "100 MB – 1 GB", ord: 3 };
  return { key: "gt1g", label: "Lebih dari 1 GB", ord: 4 };
}

/** Bucket an item for "Kelompokkan menurut" (group-by headers). */
export function groupOf(item: FsItem, groupBy: GroupBy): GroupInfo {
  switch (groupBy) {
    case "date":
      return dateGroup(item.ts);
    case "size":
      return sizeGroup(item);
    case "type": {
      const label = item.type ?? "File";
      return { key: `t:${label.toLowerCase()}`, label, ord: 0 };
    }
    case "name": {
      const ch = (item.name.match(/^[A-Za-z]/)?.[0] ?? "").toUpperCase();
      return ch
        ? { key: ch, label: ch, ord: ch.charCodeAt(0) }
        : { key: "other", label: "Lainnya", ord: 999 };
    }
    default:
      return { key: "", label: "", ord: 0 };
  }
}
