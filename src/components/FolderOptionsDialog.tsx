import { useState } from "react";
import type { FolderOpts } from "../types";
import { G, Icon, MSym, type IconTheme } from "../icons";
import { LANGUAGES, type LangCode, type TranslateFn } from "../i18n";

interface Props {
  opts: FolderOpts;
  onChange: (patch: Partial<FolderOpts>) => void;
  iconTheme?: IconTheme;
  onIconTheme?: (t: IconTheme) => void;
  onClose: () => void;
  t: TranslateFn;
  lang: LangCode;
  onLang: (l: LangCode) => void;
}

export function FolderOptionsDialog({ opts, onChange, iconTheme = "stroke", onIconTheme, onClose, t, lang, onLang }: Props) {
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
        aria-label={t("fopt_title")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="folder_open" size={30} />
          <div className="props-titlebox">
            <div className="props-name">{t("fopt_title")}</div>
            <div className="props-sub">{t("fopt_subtitle")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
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
            {t("fopt_general")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "tampilan"}
            className={tab === "tampilan" ? "active" : ""}
            onClick={() => setTab("tampilan")}
          >
            {t("fopt_display")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pencarian"}
            className={tab === "pencarian" ? "active" : ""}
            onClick={() => setTab("pencarian")}
          >
            {t("fopt_search")}
          </button>
        </div>

        {tab === "umum" && (
          <div className="fopt-section">
            <label className="fopt-label" htmlFor="fopt-startup">
              {t("fopt_startup")}
            </label>
            <select
              id="fopt-startup"
              className="fopt-select"
              value={opts.startup}
              onChange={(e) => onChange({ startup: e.target.value })}
            >
              <option value="Home">{t("nav_home")}</option>
              <option value="Gallery">{t("nav_gallery")}</option>
              <option value="This PC">{t("nav_thisPC")}</option>
            </select>
            <p className="fopt-note">{t("fopt_startupNote")}</p>
            <label className="fopt-row">
              <input
                type="checkbox"
                checked={opts.restoreSession}
                onChange={(e) => onChange({ restoreSession: e.target.checked })}
              />
              {t("fopt_restore")}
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
              {t("fopt_hideExt")}
            </label>
            <label className="fopt-row">
              <input
                type="checkbox"
                checked={opts.showHidden}
                onChange={(e) => onChange({ showHidden: e.target.checked })}
              />
              {t("fopt_showHidden")}
            </label>
            <p className="fopt-note">
              {t("fopt_hiddenNote")}
            </p>
            <label className="fopt-row">
              <input
                type="checkbox"
                checked={opts.docPreviews}
                onChange={(e) => onChange({ docPreviews: e.target.checked })}
              />
              {t("fopt_pdfPreviews")}
            </label>
            <p className="fopt-note">
              {t("fopt_pdfNote")}
            </p>
            <div className="fopt-label" style={{ marginTop: 14 }}>
              {t("fopt_iconTheme")}
            </div>
            <label className="fopt-row">
              <input
                type="radio"
                name="fopt-icon-theme"
                checked={iconTheme === "stroke"}
                onChange={() => onIconTheme?.("stroke")}
              />
              {t("fopt_themeStroke")}
            </label>
            <label className="fopt-row">
              <input
                type="radio"
                name="fopt-icon-theme"
                checked={iconTheme === "fill"}
                onChange={() => onIconTheme?.("fill")}
              />
              {t("fopt_themeFill")}
            </label>
            <p className="fopt-note">{t("fopt_themeNote")}</p>
            <label className="fopt-label" htmlFor="fopt-language" style={{ marginTop: 14 }}>
              {t("fopt_language")}
            </label>
            <select
              id="fopt-language"
              className="fopt-select"
              value={lang}
              onChange={(e) => onLang(e.target.value as LangCode)}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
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
              {t("fopt_recursive")}
            </label>
            <p className="fopt-note">{t("fopt_searchNote")}</p>
          </div>
        )}

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn primary" onClick={onClose}>
            {t("ok")}
          </button>
        </div>
      </div>
    </div>
  );
}
