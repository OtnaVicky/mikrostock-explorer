import { useCallback, useEffect, useState } from "react";
import { useTranslate } from "../i18n";
import { G, Icon, MSym } from "../icons";

interface Props {
  rootLabel: string;
  onScan: () => Promise<{ groups: DupGroup[]; scanned: number }>;
  onScanSimilar: (maxDist: number) => Promise<{ groups: DupGroup[]; scanned: number }>;
  onTrash: (paths: string[]) => Promise<void>;
  onClose: () => void;
}

const fmtBytes = (n: number): string => {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const baseName = (p: string) => p.split(/[\\/]/).pop() ?? p;
const parentDir = (p: string) => {
  const idx = Math.max(p.lastIndexOf("\\"), p.lastIndexOf("/"));
  return idx > 0 ? p.slice(0, idx) : p;
};

export function DuplicateDialog({ rootLabel, onScan, onScanSimilar, onTrash, onClose }: Props) {
  const t = useTranslate();
  const [mode, setMode] = useState<"exact" | "similar">("exact");
  const [threshold, setThreshold] = useState(10);
  const [phase, setPhase] = useState<"scanning" | "done" | "error">("scanning");
  const [groups, setGroups] = useState<DupGroup[]>([]);
  const [scanned, setScanned] = useState(0);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const scan = useCallback(async () => {
    setPhase("scanning");
    setError("");
    try {
      const r = mode === "similar" ? await onScanSimilar(threshold) : await onScan();
      setGroups(r.groups);
      setScanned(r.scanned);
      setChecked(new Set(r.groups.flatMap((g) => g.files.slice(1))));
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("dlg_scanFailed"));
      setPhase("error");
    }
  }, [onScan, onScanSimilar, mode, threshold]);

  useEffect(() => {
    void scan();
  }, [scan]);

  const totalWasted = groups.reduce((s, g) => s + g.size * (g.files.length - 1), 0);
  const selectedPaths = groups.flatMap((g) => g.files.filter((f) => checked.has(f)));
  const selectedBytes = groups.reduce(
    (s, g) => s + g.size * g.files.filter((f) => checked.has(f)).length,
    0,
  );

  const toggle = (p: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const setGroupChecked = (g: DupGroup, which: "all" | "except-first" | "none") => {
    setChecked((prev) => {
      const next = new Set(prev);
      g.files.forEach((f, i) => {
        const on = which === "all" || (which === "except-first" && i > 0);
        if (on) next.add(f);
        else next.delete(f);
      });
      return next;
    });
  };

  const trash = async () => {
    if (!selectedPaths.length || busy) return;
    setBusy(true);
    try {
      await onTrash(selectedPaths);
      await scan();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        className="dialog props-dialog dup-dialog"
        role="dialog"
        aria-label={t("dlg_duplicates")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="content_copy" size={30} />
          <div className="props-titlebox">
            <div className="props-name">{t("dlg_duplicates")}</div>
            <div className="props-sub">{rootLabel}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose} disabled={busy}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="fopt-group" role="tablist" aria-label={t("dlg_dupMode")}>
          <label className="fopt-row" style={{ marginTop: 0 }}>
            <input
              type="radio"
              name="dup-mode"
              checked={mode === "exact"}
              onChange={() => setMode("exact")}
            />
            {t("dlg_dupExact")}
          </label>
          <label className="fopt-row">
            <input
              type="radio"
              name="dup-mode"
              checked={mode === "similar"}
              onChange={() => setMode("similar")}
            />
            {t("dlg_dupSimilar")}
          </label>
          {mode === "similar" && (
            <label className="fopt-row">
              {t("dlg_dupSimilarity")}
              <select value={threshold} onChange={(e) => setThreshold(Number(e.target.value))}>
                <option value={5}>{t("dlg_dupVerySimilar")}</option>
                <option value={10}>{t("dlg_dupSimilarOpt")}</option>
                <option value={16}>{t("dlg_dupLoose")}</option>
              </select>
            </label>
          )}
        </div>

        {phase === "scanning" && (
          <div className="dup-status">
            <MSym name="progress_activity" size={18} />{" "}
            {mode === "similar" ? t("dlg_dupScanningSimilar") : t("dlg_dupScanning")}
          </div>
        )}

        {phase === "error" && (
          <>
            <div className="wizard-status bad">{error}</div>
            <div className="dialog-actions">
              <div className="dialog-gap" />
              <button type="button" className="dialog-btn" onClick={onClose}>
                {t("close")}
              </button>
              <button type="button" className="dialog-btn primary" onClick={() => void scan()}>
                {t("dlg_retry")}
              </button>
            </div>
          </>
        )}

        {phase === "done" && (
          <>
            <dl className="props-rows">
              <dt>{t("dlg_scannedFiles")}</dt>
              <dd>{scanned}</dd>
              <dt>{t("dlg_dupGroups")}</dt>
              <dd>{groups.length}</dd>
              <dt>{t("dlg_wastedSpace")}</dt>
              <dd>{fmtBytes(totalWasted)}</dd>
              <dt>{t("dlg_selected")}</dt>
              <dd>
                {t("status_items", { count: selectedPaths.length })} ({fmtBytes(selectedBytes)})
              </dd>
            </dl>

            {groups.length === 0 ? (
              <p className="fopt-note" style={{ marginLeft: 0, marginTop: 12 }}>
                {t("dlg_noDuplicates")}
              </p>
            ) : (
              <div className="dup-scroll">
                {groups.map((g) => (
                  <div key={g.hash} className="dup-group">
                    <div className="dup-group-head">
                      <span className="dup-hash">#{g.hash.slice(0, 8)}</span>
                      {g.maxDist != null && <span className="dup-hash">{t("dlg_distance", { dist: g.maxDist })}</span>}
                      <span>
                        {t("dlg_copiesWasted", { size: fmtBytes(g.size), count: g.files.length, wasted: fmtBytes(g.size * (g.files.length - 1)) })}
                      </span>
                      <span className="dialog-gap" />
                      <button type="button" className="dup-mini-btn" onClick={() => setGroupChecked(g, "all")}>
                        {t("chip_all")}
                      </button>
                      <button
                        type="button"
                        className="dup-mini-btn"
                        onClick={() => setGroupChecked(g, "except-first")}
                      >
                        {t("dlg_exceptFirst")}
                      </button>
                      <button type="button" className="dup-mini-btn" onClick={() => setGroupChecked(g, "none")}>
                        {t("dlg_none")}
                      </button>
                    </div>
                    {g.files.map((f) => (
                      <label key={f} className="dup-file">
                        <input
                          type="checkbox"
                          checked={checked.has(f)}
                          onChange={() => toggle(f)}
                          aria-label={`Pilih ${baseName(f)}`}
                        />
                        <span className="dup-name">{baseName(f)}</span>
                        <span className="dup-path" title={f}>
                          {parentDir(f)}
                        </span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            )}

            <div className="dialog-actions">
              <button
                type="button"
                className="dialog-btn"
                disabled={busy}
                onClick={() => void scan()}
                title={t("dlg_rescan")}
              >
                {t("dlg_rescan")}
              </button>
              <div className="dialog-gap" />
              <button type="button" className="dialog-btn" onClick={onClose} disabled={busy}>
                {t("close")}
              </button>
              <button
                type="button"
                className="dialog-btn primary"
                disabled={!selectedPaths.length || busy}
                onClick={() => void trash()}
              >
                {busy ? t("dlg_moving") : t("dlg_moveToBin", { count: selectedPaths.length })}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
