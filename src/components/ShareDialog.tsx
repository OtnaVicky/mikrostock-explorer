import { useState } from "react";
import type { FsItem } from "../data";
import { fmtDate, fmtSize } from "../format";
import { FileIcon, G, Icon, MSym } from "../icons";
import { LABELS, type ItemMeta, type TagDef } from "../meta";

interface Props {
  items: FsItem[];
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  onClose: () => void;
  onOpenDefault: (item: FsItem) => void;
}

export function ShareDialog({ items, tags, metaOf, onClose, onOpenDefault }: Props) {
  const [status, setStatus] = useState("");
  const single = items.length === 1 ? items[0] : null;
  const api = window.winApi?.fs;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setStatus(`Disalin: ${label}`);
  };

  const summaryOf = (item: FsItem): string => {
    const m = metaOf(item);
    const lines = [item.name];
    if (item.absPath) lines.push(`Jalur: ${item.absPath}`);
    if (typeof item.bytes === "number") lines.push(`Ukuran: ${fmtSize(item.bytes)}`);
    if (item.ts) lines.push(`Diubah: ${fmtDate(item.ts)}`);
    const tagNames = m.tags
      .map((id) => tags.find((t) => t.id === id)?.name)
      .filter((n): n is string => !!n);
    const labelNames = m.labels
      .map((id) => LABELS.find((l) => l.id === id)?.name)
      .filter((n): n is string => !!n);
    if (tagNames.length) lines.push(`Tag: ${tagNames.join(", ")}`);
    if (labelNames.length) lines.push(`Label: ${labelNames.join(", ")}`);
    if (m.comment.trim()) lines.push(`Komentar: ${m.comment.trim()}`);
    return lines.join("\n");
  };

  const openWith = async (appPath: string) => {
    if (!single?.absPath || !api) return;
    try {
      await api.openWith(appPath, single.absPath);
      setStatus(`Membuka dengan ${appPath.split("\\").pop()}…`);
    } catch {
      setStatus("Aplikasi tidak dapat dijalankan.");
    }
  };

  const pickAndOpen = async () => {
    if (!single?.absPath || !api) return;
    const picked = await api.pickApp().catch(() => null);
    if (picked) await openWith(picked);
  };

  const apps: { name: string; path: string; icon: string }[] = [
    { name: "Notepad", path: "C:\\Windows\\System32\\notepad.exe", icon: "edit_note" },
    { name: "Paint", path: "C:\\Windows\\System32\\mspaint.exe", icon: "brush" },
  ];

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog share-dialog"
        role="dialog"
        aria-label="Bagikan"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          {single ? <FileIcon item={single} size={34} /> : <MSym name="checklist" size={30} />}
          <div className="props-titlebox">
            <div className="props-name">Bagikan</div>
            <div className="props-sub" title={single ? single.name : undefined}>
              {single ? single.name : `${items.length} item`}
            </div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="share-list">
          <button
            type="button"
            className="share-row"
            onClick={() =>
              void copyText(
                items.map((i) => i.absPath ?? i.name).join("\n"),
                items.length > 1 ? "jalur file" : "jalur file",
              )
            }
          >
            <MSym name="link" size={18} />
            <span>Salin jalur file</span>
          </button>
          <button
            type="button"
            className="share-row"
            onClick={() => void copyText(items.map(summaryOf).join("\n\n"), "ringkasan")}
          >
            <MSym name="notes" size={18} />
            <span>Salin ringkasan (tag, label, komentar)</span>
          </button>
        </div>

        {single && single.kind === "file" && (
          <>
            <div className="props-meta-title">Buka dengan</div>
            <div className="share-list">
              <button
                type="button"
                className="share-row"
                onClick={() => {
                  onOpenDefault(single);
                }}
              >
                <MSym name="open_in_new" size={18} />
                <span>Aplikasi default</span>
              </button>
              {apps.map((a) => (
                <button key={a.name} type="button" className="share-row" onClick={() => void openWith(a.path)}>
                  <MSym name={a.icon} size={18} />
                  <span>{a.name}</span>
                </button>
              ))}
              <button type="button" className="share-row" onClick={() => void pickAndOpen()}>
                <MSym name="apps" size={18} />
                <span>Pilih aplikasi lain…</span>
              </button>
            </div>
          </>
        )}

        <div className="dialog-actions">
          <span className="props-status">{status}</span>
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
