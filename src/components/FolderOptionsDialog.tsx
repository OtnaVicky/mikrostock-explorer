import { useState } from "react";
import type { FolderOpts } from "../types";
import { G, Icon, MSym, type IconTheme } from "../icons";

interface Props {
  opts: FolderOpts;
  onChange: (patch: Partial<FolderOpts>) => void;
  iconTheme?: IconTheme;
  onIconTheme?: (t: IconTheme) => void;
  onClose: () => void;
}

export function FolderOptionsDialog({ opts, onChange, iconTheme = "stroke", onIconTheme, onClose }: Props) {
  const [tab, setTab] = useState<"umum" | "tampilan" | "pencarian">("tampilan");

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog"
        role="dialog"
        aria-label="Opsi folder"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="folder_open" size={30} />
          <div className="props-titlebox">
            <div className="props-name">Opsi folder</div>
            <div className="props-sub">Tampilan dan perilaku penelusuran</div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="props-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "umum"}
            className={tab === "umum" ? "active" : ""}
            onClick={() => setTab("umum")}
          >
            Umum
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "tampilan"}
            className={tab === "tampilan" ? "active" : ""}
            onClick={() => setTab("tampilan")}
          >
            Tampilan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pencarian"}
            className={tab === "pencarian" ? "active" : ""}
            onClick={() => setTab("pencarian")}
          >
            Pencarian
          </button>
        </div>

        {tab === "umum" && (
          <div className="fopt-section">
            <label className="fopt-label" htmlFor="fopt-startup">
              Buka File Explorer ke:
            </label>
            <select
              id="fopt-startup"
              className="fopt-select"
              value={opts.startup}
              onChange={(e) => onChange({ startup: e.target.value })}
            >
              <option value="Home">Beranda</option>
              <option value="Gallery">Galeri</option>
              <option value="This PC">PC Ini</option>
            </select>
            <p className="fopt-note">Berlaku mulai aplikasi dibuka berikutnya.</p>
            <label className="fopt-row">
              <input
                type="checkbox"
                checked={opts.restoreSession}
                onChange={(e) => onChange({ restoreSession: e.target.checked })}
              />
              Pulihkan tab dari sesi terakhir saat aplikasi dibuka
            </label>
          </div>
        )}

        {tab === "tampilan" && (
          <div className="fopt-section">
            <label className="fopt-row">
              <input
                type="checkbox"
                checked={opts.hideExtensions}
                onChange={(e) => onChange({ hideExtensions: e.target.checked })}
              />
              Sembunyikan ekstensi untuk jenis file yang dikenal
            </label>
            <label className="fopt-row">
              <input
                type="checkbox"
                checked={opts.showHidden}
                onChange={(e) => onChange({ showHidden: e.target.checked })}
              />
              Tampilkan file, folder, dan drive tersembunyi
            </label>
            <p className="fopt-note">
              File tersembunyi adalah file yang namanya diawali titik atau memiliki atribut Tersembunyi.
              Pengaturan ini langsung berlaku.
            </p>
            <label className="fopt-row">
              <input
                type="checkbox"
                checked={opts.docPreviews}
                onChange={(e) => onChange({ docPreviews: e.target.checked })}
              />
              Tampilkan pratinjau halaman pertama PDF
            </label>
            <p className="fopt-note">
              Jika dimatikan, berkas PDF memakai ikon Acrobat. Pratinjau yang gagal selalu kembali ke
              ikon Acrobat, bukan ikon generik Windows.
            </p>
            <div className="fopt-label" style={{ marginTop: 14 }}>
              Tema ikon file
            </div>
            <label className="fopt-row">
              <input
                type="radio"
                name="fopt-icon-theme"
                checked={iconTheme === "stroke"}
                onChange={() => onIconTheme?.("stroke")}
              />
              Garis (Stroke) — gaya terang seperti sekarang
            </label>
            <label className="fopt-row">
              <input
                type="radio"
                name="fopt-icon-theme"
                checked={iconTheme === "fill"}
                onChange={() => onIconTheme?.("fill")}
              />
              Isi gradasi (Fill) — warna gradasi penuh ala ikon Windows 11
            </label>
            <p className="fopt-note">Berlaku langsung untuk semua ikon berkas, folder, dan drive.</p>
          </div>
        )}

        {tab === "pencarian" && (
          <div className="fopt-section">
            <label className="fopt-row">
              <input
                type="checkbox"
                checked={opts.recursiveSearch}
                onChange={(e) => onChange({ recursiveSearch: e.target.checked })}
              />
              Selalu cari di subfolder (rekursif)
            </label>
            <p className="fopt-note">
              Jika nonaktif, pencarian hanya memeriksa item di folder yang sedang dibuka.
            </p>
          </div>
        )}

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn primary" onClick={onClose}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
