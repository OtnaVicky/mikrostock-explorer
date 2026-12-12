import { useEffect, useState } from "react";
import { G, Icon, MSym } from "../icons";

export interface ExportOptions {
  format: "csv" | "json" | "stock";
  scope: "folder" | "selected";
  includeFolders: boolean;
  filename: string;
}

interface Props {
  destLabel: string;
  hasSelection: boolean;
  onExport: (opts: ExportOptions) => void;
  onClose: () => void;
}

export function ExportDialog({ destLabel, hasSelection, onExport, onClose }: Props) {
  const [format, setFormat] = useState<"csv" | "json" | "stock">("csv");
  const [scope, setScope] = useState<"folder" | "selected">("folder");
  const [includeFolders, setIncludeFolders] = useState(false);
  const [filename, setFilename] = useState("metadata-stok.csv");
  const [nameTouched, setNameTouched] = useState(false);

  useEffect(() => {
    if (!nameTouched) setFilename(format === "json" ? "metadata-stok.json" : "metadata-stok.csv");
  }, [format, nameTouched]);

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog export-dialog"
        role="dialog"
        aria-label="Ekspor metadata"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="download" size={30} />
          <div className="props-titlebox">
            <div className="props-name">Ekspor metadata</div>
            <div className="props-sub">Salin katalog tag, label, dan komentar ke file</div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="dialog-field">
          <span>Format</span>
          <div className="fopt-group">
            <label className="fopt-row" style={{ marginTop: 0 }}>
              <input
                type="radio"
                name="exp-format"
                checked={format === "csv"}
                onChange={() => setFormat("csv")}
              />
              CSV (Excel) — kolom: Nama, Path, Jenis, Ukuran, TanggalDiubah, Tag, Label, Komentar
            </label>
            <label className="fopt-row">
              <input
                type="radio"
                name="exp-format"
                checked={format === "json"}
                onChange={() => setFormat("json")}
              />
              JSON
            </label>
            <label className="fopt-row">
              <input
                type="radio"
                name="exp-format"
                checked={format === "stock"}
                onChange={() => setFormat("stock")}
              />
              Siap unggah (marketplace) — kolom: Nama file, Judul, Deskripsi, Kata kunci, Kategori, Tag internal
            </label>
          </div>
        </div>

        <div className="dialog-field">
          <span>Cakupan</span>
          <div className="fopt-group">
            <label className="fopt-row" style={{ marginTop: 0 }}>
              <input
                type="radio"
                name="exp-scope"
                checked={scope === "folder"}
                onChange={() => setScope("folder")}
              />
              Folder saat ini (termasuk subfolder)
            </label>
            <label className="fopt-row">
              <input
                type="radio"
                name="exp-scope"
                disabled={!hasSelection}
                checked={scope === "selected"}
                onChange={() => setScope("selected")}
              />
              Item yang dipilih{hasSelection ? "" : " (pilih item dulu)"}
            </label>
          </div>
        </div>

        <label className="fopt-row">
          <input
            type="checkbox"
            checked={includeFolders}
            onChange={(e) => setIncludeFolders(e.target.checked)}
          />
          Sertakan folder dalam ekspor
        </label>

        <div className="dialog-field">
          <span>Nama file</span>
          <input
            value={filename}
            spellCheck={false}
            onChange={(e) => {
              setFilename(e.target.value);
              setNameTouched(true);
            }}
          />
          <p className="fopt-note" style={{ marginLeft: 0 }}>
            Disimpan di: {destLabel} — nilai Tag/Label di dalam sel dipisahkan dengan “|”.
          </p>
        </div>

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            onClick={() => onExport({ format, scope, includeFolders, filename: filename.trim() || `metadata-stok.${format}` })}
          >
            Ekspor
          </button>
        </div>
      </div>
    </div>
  );
}
