export function fmtDate(ts?: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}.${p(d.getMinutes())}`;
}

export function fmtSize(bytes?: number): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} byte`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb).toLocaleString("id-ID")} KB`;
  const mb = kb / 1024;
  if (mb < 1024)
    return `${mb.toLocaleString("id-ID", { maximumFractionDigits: mb < 10 ? 2 : 1 })} MB`;
  const gb = mb / 1024;
  return `${gb.toLocaleString("id-ID", { maximumFractionDigits: 2 })} GB`;
}

export function fmtCapacity(bytes?: number): string {
  if (bytes == null) return "";
  const gb = bytes / 1024 ** 3;
  return `${gb.toLocaleString("id-ID", { maximumFractionDigits: gb < 10 ? 1 : 0 })} GB`;
}
