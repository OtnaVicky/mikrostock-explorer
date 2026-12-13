import { useEffect, useMemo, useState } from "react";
import type { FsItem } from "../data";
import { G, Icon, MSym } from "../icons";

interface Props {
  items: FsItem[];
  onApply: (pairs: { src: string; name: string }[]) => Promise<void>;
  onClose: () => void;
}

interface Row {
  item: FsItem;
  newName: string;
  changed: boolean;
  error: string | null;
}

const splitName = (item: FsItem): { base: string; ext: string } => {
  if (item.kind === "folder") return { base: item.name, ext: "" };
  const dot = item.name.lastIndexOf(".");
  if (dot > 0) return { base: item.name.slice(0, dot), ext: item.name.slice(dot + 1) };
  return { base: item.name, ext: "" };
};

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function BatchRenameDialog({ items, onApply, onClose }: Props) {
  const [mode, setMode] = useState<"replace" | "enumerate" | "exifdate">("replace");
  const [exifTemplate, setExifTemplate] = useState("{YYYY}-{MM}-{DD}_{hh}{mm}{ss}_{original}");
  const [exifTs, setExifTs] = useState<Record<string, number>>({});
  const [exifLoading, setExifLoading] = useState(false);

  // Fetch EXIF capture dates for the "Tanggal EXIF" mode (JPEG/TIFF).
  useEffect(() => {
    if (mode !== "exifdate") return;
    const api = window.winApi?.fs;
    const targets = items.filter((i) => i.absPath && i.kind === "file");
    if (!api?.getExif || !targets.length) return;
    let cancelled = false;
    setExifLoading(true);
    void (async () => {
      const found: Record<string, number> = {};
      for (const t of targets) {
        try {
          const ex = await api.getExif(t.absPath!);
          const ts = (ex as { dateTakenTs?: number } | null)?.dateTakenTs;
          if (typeof ts === "number" && ts > 0) found[t.id] = ts;
        } catch {}
      }
      if (!cancelled) {
        setExifTs((prev) => ({ ...prev, ...found }));
        setExifLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, items]);
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [useRegex, setUseRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [template, setTemplate] = useState("{original} ({n})");
  const [startNum, setStartNum] = useState(1);
  const [pad, setPad] = useState(0);
  const [checked, setChecked] = useState<Set<string>>(() => new Set(items.map((i) => i.id)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const changedOf = (item: FsItem, newName: string) => newName !== item.name;

  const { rows, regexError } = useMemo((): { rows: Row[]; regexError: string } => {
    let regex: RegExp | null = null;
    let regErr = "";
    if (mode === "replace" && find) {
      try {
        regex = new RegExp(useRegex ? find : escapeRegExp(find), caseSensitive ? "g" : "gi");
      } catch {
        regErr = "Pola regex tidak valid.";
      }
    }
    const seen = new Map<string, number>();
    const out: Row[] = items.map((item, idx) => {
      const { base, ext } = splitName(item);
      let newBase = base;
      if (mode === "replace") {
        if (regex) {
          newBase = base.replace(regex, useRegex ? replace : replace.replace(/\$/g, "$$$$"));
        }
      } else if (mode === "enumerate") {
        const num = String(startNum + idx).padStart(pad, "0");
        newBase = template.replace(/\{n\}/g, num).replace(/\{original\}/g, base);
      } else {
        // "exifdate": name built from EXIF capture date (fallback: modified time).
        const ts = exifTs[item.id] ?? item.ts ?? 0;
        const d = new Date(ts);
        const p2 = (n: number) => String(n).padStart(2, "0");
        const num = String(startNum + idx).padStart(pad, "0");
        newBase = exifTemplate
          .replace(/\{YYYY\}/g, String(d.getFullYear()))
          .replace(/\{MM\}/g, p2(d.getMonth() + 1))
          .replace(/\{DD\}/g, p2(d.getDate()))
          .replace(/\{hh\}/g, p2(d.getHours()))
          .replace(/\{mm\}/g, p2(d.getMinutes()))
          .replace(/\{ss\}/g, p2(d.getSeconds()))
          .replace(/\{original\}/g, base)
          .replace(/\{n\}/g, num);
      }
      const newName = ext ? `${newBase}.${ext}` : newBase;
      const changed = changedOf(item, newName);
      let err: string | null = null;
      if (!newBase.trim()) err = "Nama kosong";
      else if (/[/\\:*?"<>|]/.test(newName)) err = "Karakter tidak valid";
      const key = newName.toLowerCase();
      if (!err && changed) {
        if (seen.has(key)) err = "Bentrok dengan baris lain";
        else seen.set(key, idx);
      }
      return { item, newName, changed, error: err };
    });
    return { rows: out, regexError: regErr };
  }, [items, mode, find, replace, useRegex, caseSensitive, template, startNum, pad, exifTemplate, exifTs]);

  const applyPairs = rows.filter((r) => checked.has(r.item.id) && r.changed && !r.error);
  const blockingError = rows.some((r) => checked.has(r.item.id) && r.changed && r.error);

  const toggle = (id: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const apply = async () => {
    if (!applyPairs.length || blockingError || busy) return;
    setBusy(true);
    setError("");
    try {
      await onApply(applyPairs.map((r) => ({ src: r.item.absPath!, name: r.newName })));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengganti nama. Ada nama yang bentrok dengan file yang sudah ada.");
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
        className="dialog props-dialog batch-dialog"
        role="dialog"
        aria-label="Ganti nama banyak item"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="drive_file_rename_outline" size={30} />
          <div className="props-titlebox">
            <div className="props-name">Ganti nama banyak item</div>
            <div className="props-sub">{items.length} item terpilih</div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose} disabled={busy}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="fopt-group" role="tablist" aria-label="Mode ganti nama">
          <label className="fopt-row" style={{ marginTop: 0 }}>
            <input type="radio" name="batch-mode" checked={mode === "replace"} onChange={() => setMode("replace")} />
            Cari dan ganti teks pada nama
          </label>
          <label className="fopt-row">
            <input type="radio" name="batch-mode" checked={mode === "enumerate"} onChange={() => setMode("enumerate")} />
            Beri nomor berurutan dari templat
          </label>
          <label className="fopt-row">
            <input type="radio" name="batch-mode" checked={mode === "exifdate"} onChange={() => setMode("exifdate")} />
            Berdasarkan tanggal EXIF foto
          </label>
        </div>

        {mode === "replace" ? (
          <>
            <div className="dialog-field">
              <span>Cari:</span>
              <input value={find} spellCheck={false} placeholder="Teks yang dicari pada nama file…" onChange={(e) => setFind(e.target.value)} />
            </div>
            <div className="dialog-field">
              <span>Ganti dengan:</span>
              <input value={replace} spellCheck={false} placeholder="Teks pengganti ($1, $2… bila regex)" onChange={(e) => setReplace(e.target.value)} />
            </div>
            <label className="fopt-row">
              <input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} />
              Gunakan pola regex (grup: $1, $2, …)
            </label>
            <label className="fopt-row">
              <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
              Bedakan huruf besar/kecil
            </label>
          </>
        ) : mode === "enumerate" ? (
          <>
            <div className="dialog-field">
              <span>Templat nama:</span>
              <input value={template} spellCheck={false} onChange={(e) => setTemplate(e.target.value)} />
              <p className="fopt-note" style={{ marginLeft: 0 }}>
                Token: {"{n}"} = nomor urut, {"{original}"} = nama lama (tanpa ekstensi).
              </p>
            </div>
            <div className="wizard-loc-row">
              <label className="batch-num-label">
                Mulai dari
                <input
                  type="number"
                  value={startNum}
                  min={0}
                  onChange={(e) => setStartNum(Number(e.target.value) || 0)}
                />
              </label>
              <label className="batch-num-label">
                Nol di depan
                <select value={pad} onChange={(e) => setPad(Number(e.target.value))}>
                  <option value={0}>Tidak ada</option>
                  <option value={2}>2 digit (01)</option>
                  <option value={3}>3 digit (001)</option>
                  <option value={4}>4 digit (0001)</option>
                </select>
              </label>
            </div>
          </>
        ) : (
          <>
            <div className="dialog-field">
              <span>Templat tanggal:</span>
              <input value={exifTemplate} spellCheck={false} onChange={(e) => setExifTemplate(e.target.value)} />
              <p className="fopt-note" style={{ marginLeft: 0 }}>
                Token: {"{YYYY} {MM} {DD} {hh} {mm} {ss}"} dari EXIF DateTimeOriginal, {"{original}"} = nama lama,{" "}
                {"{n}"} = nomor urut.
                {exifLoading ? " Membaca EXIF…" : ""}
              </p>
            </div>
            <div className="dialog-field">
              <span>Preset:</span>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setExifTemplate(e.target.value);
                }}
              >
                <option value="">Pilih preset…</option>
                <option value="{YYYY}-{MM}-{DD}_{hh}{mm}{ss}_{original}">2026-12-13_143022_asli</option>
                <option value="IMG_{YYYY}{MM}{DD}_{hh}{mm}{ss}_{n}">IMG_20261213_143022_1</option>
                <option value="{YYYY}{MM}{DD} - {original}">{`20261213 - asli`}</option>
                <option value="{YYYY}-{MM}-{DD}">{`2026-12-13 (tanggal saja)`}</option>
              </select>
            </div>
            <div className="wizard-loc-row">
              <label className="batch-num-label">
                Mulai dari
                <input
                  type="number"
                  value={startNum}
                  min={0}
                  onChange={(e) => setStartNum(Number(e.target.value) || 0)}
                />
              </label>
              <label className="batch-num-label">
                Nol di depan
                <select value={pad} onChange={(e) => setPad(Number(e.target.value))}>
                  <option value={0}>Tidak ada</option>
                  <option value={2}>2 digit (01)</option>
                  <option value={3}>3 digit (001)</option>
                  <option value={4}>4 digit (0001)</option>
                </select>
              </label>
            </div>
            <p className="fopt-note" style={{ marginLeft: 0 }}>
              Foto tanpa EXIF memakai tanggal modifikasi file. Gabungkan {"{original}"} atau {"{n}"} bila beberapa foto
              berbagi detik yang sama agar tidak bentrok.
            </p>
          </>
        )}

        {regexError && <div className="wizard-status bad">{regexError}</div>}
        {error && <div className="wizard-status bad">{error}</div>}

        <div className="batch-list" aria-label="Pratinjau nama baru">
          {rows.map((r) => (
            <div key={r.item.id} className={`batch-row${r.changed ? " changed" : ""}`}>
              <input
                type="checkbox"
                checked={checked.has(r.item.id)}
                disabled={!r.changed}
                onChange={() => toggle(r.item.id)}
                aria-label={`Pilih ${r.item.name}`}
              />
              <span className="batch-old">{r.item.name}</span>
              <span className="batch-arrow">→</span>
              <span className="batch-new">{r.newName}</span>
              {r.error && <span className="batch-err">{r.error}</span>}
            </div>
          ))}
        </div>

        <div className="dialog-actions">
          <span className="batch-summary">
            {applyPairs.length} dari {rows.length} item akan diganti namanya
          </span>
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            disabled={!applyPairs.length || blockingError || busy}
            onClick={() => void apply()}
          >
            {busy ? "Mengganti…" : "Ganti nama"}
          </button>
        </div>
      </div>
    </div>
  );
}
