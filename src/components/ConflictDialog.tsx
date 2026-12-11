import { useState } from "react";
import { lastSegment, type ConflictItem, type CopyDecision } from "../fs";
import { MSym } from "../icons";

interface Props {
  items: ConflictItem[];
  onResolve: (decisions: Record<string, CopyDecision> | null) => void;
}

export function ConflictDialog({ items, onResolve }: Props) {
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
        aria-label="File sudah ada di tujuan"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 className="dialog-title">File sudah ada di folder tujuan</h2>
        <p className="dialog-sub">Pilih tindakan untuk setiap item yang bentrok nama:</p>

        <div className="conflict-quick">
          <span className="conflict-quick-label">Terapkan ke semua:</span>
          <button type="button" className="mini-btn" onClick={() => setAll("replace")}>
            Gantikan
          </button>
          <button type="button" className="mini-btn" onClick={() => setAll("skip")}>
            Lewati
          </button>
          <button type="button" className="mini-btn" onClick={() => setAll("both")}>
            Biarkan keduanya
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
                  <span>Sumber: {it.src}</span>
                  <span>Tujuan: {it.dest}</span>
                </div>
              </div>
              <select
                className="conflict-select"
                value={decisions[it.src] ?? "both"}
                aria-label={`Tindakan untuk ${lastSegment(it.src)}`}
                onChange={(e) => setOne(it.src, e.target.value as CopyDecision)}
              >
                <option value="both">Biarkan keduanya</option>
                <option value="replace">Gantikan</option>
                <option value="skip">Lewati</option>
              </select>
            </div>
          ))}
        </div>

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={() => onResolve(null)}>
            Batal
          </button>
          <button type="button" className="dialog-btn primary" onClick={() => onResolve(decisions)}>
            Lanjutkan
          </button>
        </div>
      </div>
    </div>
  );
}
