import { useEffect, useState } from "react";
import { useTranslate } from "../i18n";
import { STOCK_PROFILES } from "../fs";
import { G, Icon, MSym } from "../icons";

export interface ExportOptions {
  format: "csv" | "json" | "stock";
  profile: string;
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
  const t = useTranslate();
  const [format, setFormat] = useState<"csv" | "json" | "stock">("csv");
  const [profileId, setProfileId] = useState("generic");
  const [scope, setScope] = useState<"folder" | "selected">("folder");
  const [includeFolders, setIncludeFolders] = useState(false);
  const [filename, setFilename] = useState("metadata-stok.csv");
  const [nameTouched, setNameTouched] = useState(false);

  useEffect(() => {
    if (!nameTouched) {
      if (format === "json") setFilename("metadata-stok.json");
      else if (format === "stock" && profileId !== "generic") setFilename(`${profileId}.csv`);
      else setFilename("metadata-stok.csv");
    }
  }, [format, profileId, nameTouched]);

  const activeProfile = STOCK_PROFILES.find((p) => p.id === profileId) ?? STOCK_PROFILES[0];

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
        aria-label={t("dlg_export")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="download" size={30} />
          <div className="props-titlebox">
            <div className="props-name">{t("dlg_export")}</div>
            <div className="props-sub">{t("dlg_exportSub")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="dialog-field">
          <span>{t("dlg_format")}</span>
          <div className="fopt-group">
            <label className="fopt-row" style={{ marginTop: 0 }}>
              <input
                type="radio"
                name="exp-format"
                checked={format === "csv"}
                onChange={() => setFormat("csv")}
              />
              {t("dlg_formatCsv")}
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
              {t("dlg_formatStock")}
            </label>
          </div>
        </div>

        {format === "stock" && (
          <div className="dialog-field">
            <span>{t("dlg_marketplace")}</span>
            <select
              className="fopt-select"
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              aria-label={t("dlg_marketplaceTarget")}
            >
              {STOCK_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <p className="fopt-note" style={{ marginLeft: 0 }}>
              {activeProfile.labelName
                ? t("dlg_exportProfileNote", { label: activeProfile.labelName, limit: activeProfile.keywordLimit })
                : t("dlg_exportAllInScope")}
            </p>
          </div>
        )}

        <div className="dialog-field">
          <span>{t("dlg_scope")}</span>
          <div className="fopt-group">
            <label className="fopt-row" style={{ marginTop: 0 }}>
              <input
                type="radio"
                name="exp-scope"
                checked={scope === "folder"}
                onChange={() => setScope("folder")}
              />
              {t("dlg_scopeFolder")}
            </label>
            <label className="fopt-row">
              <input
                type="radio"
                name="exp-scope"
                disabled={!hasSelection}
                checked={scope === "selected"}
                onChange={() => setScope("selected")}
              />
              {t("dlg_scopeSelected")}{hasSelection ? "" : ` (${t("dlg_pickFirst")})`}
            </label>
          </div>
        </div>

        <label className="fopt-row">
          <input
            type="checkbox"
            checked={includeFolders}
            onChange={(e) => setIncludeFolders(e.target.checked)}
          />
          {t("dlg_includeFolders")}
        </label>

        <div className="dialog-field">
          <span>{t("dlg_fileName")}</span>
          <input
            value={filename}
            spellCheck={false}
            onChange={(e) => {
              setFilename(e.target.value);
              setNameTouched(true);
            }}
          />
          <p className="fopt-note" style={{ marginLeft: 0 }}>
            {t("dlg_savedAt", { dest: destLabel })}
          </p>
        </div>

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            {t("cancel")}
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            onClick={() => onExport({ format, profile: profileId, scope, includeFolders, filename: filename.trim() || `metadata-stok.${format === "json" ? "json" : "csv"}` })}
          >
            {t("dlg_exportBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}
