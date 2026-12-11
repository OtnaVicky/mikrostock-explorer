import { useState } from "react";
import type { ImportPlan } from "../fs";
import { G, Icon, MSym } from "../icons";

interface Props {
  onLoad: (path: string) => Promise<ImportPlan>;
  onConfirm: (plan: ImportPlan) => void;
  onClose: () => void;
}

export function ImportDialog({ onLoad, onConfirm, onClose }: Props) {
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
      setError(e instanceof Error ? e.message : "File tidak dapat dibaca.");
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
        aria-label="Impor metadata"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="upload" size={30} />
          <div className="props-titlebox">
            <div className="props-name">Impor metadata</div>
            <div className="props-sub">Terapkan tag, label, dan komentar dari file CSV/JSON ekspor</div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="dialog-field">
          <span>File metadata (CSV/JSON):</span>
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
              Telusuri…
            </button>
            <button
              type="button"
              className="dialog-btn"
              disabled={!path.trim() || loading}
              onClick={() => void load()}
            >
              {loading ? "Memuat…" : "Muat"}
            </button>
          </div>
          {error && <div className="wizard-status bad">{error}</div>}
        </div>

        {plan && (
          <>
            <dl className="props-rows" style={{ marginTop: 14 }}>
              <dt>Akan diperbarui</dt>
              <dd>{plan.matched.length} item</dd>
              <dt>Dilewati</dt>
              <dd>{plan.unmatched} item (tidak ditemukan)</dd>
              <dt>Tag baru</dt>
              <dd>{plan.newTags.length ? plan.newTags.join(", ") : "—"}</dd>
              <dt>Label tak dikenal</dt>
              <dd>{plan.unknownLabels.length ? `${plan.unknownLabels.join(", ")} (diabaikan)` : "—"}</dd>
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
                {plan.matched.length > 6 && <div>…dan {plan.matched.length - 6} lainnya</div>}
              </div>
            )}
          </>
        )}

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            disabled={!plan || plan.matched.length === 0}
            onClick={() => plan && onConfirm(plan)}
          >
            Impor
          </button>
        </div>
      </div>
    </div>
  );
}
