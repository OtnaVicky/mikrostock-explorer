import { useState } from "react";
import { useTranslate } from "../i18n";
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
  const t = useTranslate();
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
    setStatus(t("dlg_copiedLabel", { label }));
  };

  const summaryOf = (item: FsItem): string => {
    const m = metaOf(item);
    const lines = [item.name];
    if (item.absPath) lines.push(t("dlg_pathLine", { path: item.absPath }));
    if (typeof item.bytes === "number") lines.push(t("dlg_sizeLine", { size: fmtSize(item.bytes) }));
    if (item.ts) lines.push(t("dlg_modifiedLine", { date: fmtDate(item.ts) }));
    const tagNames = m.tags
      .map((id) => tags.find((t) => t.id === id)?.name)
      .filter((n): n is string => !!n);
    const labelNames = m.labels
      .map((id) => LABELS.find((l) => l.id === id)?.name)
      .filter((n): n is string => !!n);
    if (tagNames.length) lines.push(t("dlg_tagLine", { tags: tagNames.join(", ") }));
    if (labelNames.length) lines.push(t("dlg_labelLine", { labels: labelNames.join(", ") }));
    if (m.comment.trim()) lines.push(t("dlg_commentLine", { comment: m.comment.trim() }));
    return lines.join("\n");
  };

  const openWith = async (appPath: string) => {
    if (!single?.absPath || !api) return;
    try {
      await api.openWith(appPath, single.absPath);
      setStatus(t("dlg_openingWith", { app: appPath.split("\\").pop() ?? appPath }));
    } catch {
      setStatus(t("dlg_appFailed"));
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
        aria-label={t("cmd_share")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          {single ? <FileIcon item={single} size={34} /> : <MSym name="checklist" size={30} />}
          <div className="props-titlebox">
            <div className="props-name">{t("cmd_share")}</div>
            <div className="props-sub" title={single ? single.name : undefined}>
              {single ? single.name : t("status_items", { count: items.length })}
            </div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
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
            <span>{t("dlg_copyPathFile")}</span>
          </button>
          <button
            type="button"
            className="share-row"
            onClick={() => void copyText(items.map(summaryOf).join("\n\n"), "ringkasan")}
          >
            <MSym name="notes" size={18} />
            <span>{t("dlg_copySummary")}</span>
          </button>
        </div>

        {single && single.kind === "file" && (
          <>
            <div className="props-meta-title">{t("ctx_openWith")}</div>
            <div className="share-list">
              <button
                type="button"
                className="share-row"
                onClick={() => {
                  onOpenDefault(single);
                }}
              >
                <MSym name="open_in_new" size={18} />
                <span>{t("dlg_defaultApp")}</span>
              </button>
              {apps.map((a) => (
                <button key={a.name} type="button" className="share-row" onClick={() => void openWith(a.path)}>
                  <MSym name={a.icon} size={18} />
                  <span>{a.name}</span>
                </button>
              ))}
              <button type="button" className="share-row" onClick={() => void pickAndOpen()}>
                <MSym name="apps" size={18} />
                <span>{t("dlg_chooseOtherApp")}</span>
              </button>
            </div>
          </>
        )}

        <div className="dialog-actions">
          <span className="props-status">{status}</span>
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            {t("close")}
          </button>
        </div>
      </div>
    </div>
  );
}
