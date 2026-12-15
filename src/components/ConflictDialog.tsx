import { useState } from "react";
import { useTranslate } from "../i18n";
import { lastSegment, type ConflictItem, type CopyDecision } from "../fs";
import { MSym } from "../icons";

interface Props {
  items: ConflictItem[];
  onResolve: (decisions: Record<string, CopyDecision> | null) => void;
}

export function ConflictDialog({ items, onResolve }: Props) {
  const t = useTranslate();
  const [decisions, setDecisions] = useState<Record<string, CopyDecision>>(() =>
    Object.fromEntries(items.map((i) => [i.src, "both" as CopyDecision])),
  );

  const setAll = (d: CopyDecision) =>
    setDecisions(Object.fromEntries(items.map((i) => [i.src, d])));
  const setOne = (src: string, d: CopyDecision) =>
    setDecisions((prev) => ({ ...prev, [src]: d }));

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onResolve(null);
      }}
    >
      <div
        className="dialog conflict-dialog"
        role="dialog"
        aria-label={t("dlg_conflictTitle")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 className="dialog-title">{t("dlg_conflictHead")}</h2>
        <p className="dialog-sub">{t("dlg_conflictSub")}</p>

        <div className="conflict-quick">
          <span className="conflict-quick-label">{t("dlg_applyAll")}</span>
          <button type="button" className="mini-btn" onClick={() => setAll("replace")}>
            {t("dlg_replace")}
          </button>
          <button type="button" className="mini-btn" onClick={() => setAll("skip")}>
            {t("dlg_skip")}
          </button>
          <button type="button" className="mini-btn" onClick={() => setAll("both")}>
            {t("dlg_keepBoth")}
          </button>
        </div>

        <div className="conflict-list">
          {items.map((it) => (
            <div className="conflict-row" key={it.src}>
              <MSym name={it.isDirectory ? "folder" : "insert_drive_file"} size={20} />
              <div className="conflict-info">
                <div className="conflict-name" title={it.src}>
                  {lastSegment(it.src)}
                </div>
                <div className="conflict-paths">
                  <span>{t("dlg_source")} {it.src}</span>
                  <span>{t("dlg_dest")} {it.dest}</span>
                </div>
              </div>
              <select
                className="conflict-select"
                value={decisions[it.src] ?? "both"}
                aria-label={t("dlg_actionFor", { name: lastSegment(it.src) })}
                onChange={(e) => setOne(it.src, e.target.value as CopyDecision)}
              >
                <option value="both">{t("dlg_keepBoth")}</option>
                <option value="replace">{t("dlg_replace")}</option>
                <option value="skip">{t("dlg_skip")}</option>
              </select>
            </div>
          ))}
        </div>

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={() => onResolve(null)}>
            {t("cancel")}
          </button>
          <button type="button" className="dialog-btn primary" onClick={() => onResolve(decisions)}>
            {t("dlg_continue")}
          </button>
        </div>
      </div>
    </div>
  );
}
