import { useState } from "react";
import { useTranslate } from "../i18n";
import type { ImportPlan } from "../fs";
import { G, Icon, MSym } from "../icons";

interface Props {
  onLoad: (path: string) => Promise<ImportPlan>;
  onConfirm: (plan: ImportPlan) => void;
  onClose: () => void;
}

export function ImportDialog({ onLoad, onConfirm, onClose }: Props) {
  const t = useTranslate();
  const [path, setPath] = useState("");
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const pick = async () => {
    const picked = await window.winApi?.fs?.pickFile().catch(() => null);
    if (picked) {
      setPath(picked);
      setPlan(null);
      setError("");
    }
  };

  const load = async () => {
    if (!path.trim()) return;
    setLoading(true);
    setError("");
    try {
      const p = await onLoad(path.trim());
      setPlan(p);
    } catch (e) {
      setPlan(null);
      setError(e instanceof Error ? e.message : t("dlg_importUnreadable"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog export-dialog import-dialog"
        role="dialog"
        aria-label={t("dlg_import")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="upload" size={30} />
          <div className="props-titlebox">
            <div className="props-name">{t("dlg_import")}</div>
            <div className="props-sub">{t("dlg_importSub")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="dialog-field">
          <span>{t("dlg_importFile")}</span>
          <div className="wizard-loc-row">
            <input
              value={path}
              spellCheck={false}
              placeholder="C:\…\metadata-stok.csv"
              onChange={(e) => {
                setPath(e.target.value);
                setPlan(null);
                setError("");
              }}
            />
            <button type="button" className="dialog-btn" onClick={() => void pick()}>
              {t("dlg_browse")}
            </button>
            <button
              type="button"
              className="dialog-btn"
              disabled={!path.trim() || loading}
              onClick={() => void load()}
            >
              {loading ? t("dlg_loading") : t("dlg_load")}
            </button>
          </div>
          {error && <div className="wizard-status bad">{error}</div>}
        </div>

        {plan && (
          <>
            <dl className="props-rows" style={{ marginTop: 14 }}>
              <dt>{t("dlg_willUpdate")}</dt>
              <dd>{t("status_items", { count: plan.matched.length })}</dd>
              <dt>{t("dlg_skipped")}</dt>
              <dd>{t("dlg_notFoundItems", { count: plan.unmatched })}</dd>
              <dt>{t("new_tag")}</dt>
              <dd>{plan.newTags.length ? plan.newTags.join(", ") : "—"}</dd>
              <dt>{t("dlg_unknownLabels")}</dt>
              <dd>{plan.unknownLabels.length ? `${plan.unknownLabels.join(", ")} (${t("dlg_ignored")})` : "—"}</dd>
            </dl>
            {plan.matched.length > 0 && (
              <div className="import-preview-list">
                {plan.matched.slice(0, 6).map((m) => (
                  <div key={m.key}>
                    <b>{m.name}</b>
                    {m.hasTags && m.tags.length > 0 ? ` — tag: ${m.tags.join(", ")}` : ""}
                    {m.hasLabels && m.labels.length > 0 ? ` — label: ${m.labels.join(", ")}` : ""}
                  </div>
                ))}
                {plan.matched.length > 6 && <div>{t("dlg_andOthers", { count: plan.matched.length - 6 })}</div>}
              </div>
            )}
          </>
        )}

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            {t("cancel")}
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            disabled={!plan || plan.matched.length === 0}
            onClick={() => plan && onConfirm(plan)}
          >
            {t("dlg_importBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}
