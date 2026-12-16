import { G, Icon, MSym } from "../icons";
import { LANGUAGES, useTranslate, type LangCode, type MsgKey } from "../i18n";
import { ACCENT_OPTIONS, BG_OPTIONS, PALETTES, SCALE_OPTIONS } from "./CommandBar";
import type { Theme } from "../types";

const ACCENT_COLORS: Record<string, string> = {
  orange: "#e06a26",
  blue: "#0067c0",
  teal: "#0f7b6c",
  violet: "#6d4fc2",
  rose: "#c2185b",
  green: "#2e7d32",
};

export function SettingsDialog({
  theme,
  onTheme,
  palette,
  onPalette,
  accent,
  onAccent,
  bg,
  onBg,
  scale,
  onScale,
  lang,
  onLang,
  onClose,
}: {
  theme: Theme;
  onTheme: (t: Theme) => void;
  palette: string;
  onPalette: (c: string) => void;
  accent: string;
  onAccent: (c: string) => void;
  bg: string;
  onBg: (b: string) => void;
  scale: number;
  onScale: (s: number) => void;
  lang: LangCode;
  onLang: (c: LangCode) => void;
  onClose: () => void;
}) {
  const t = useTranslate();
  const radioRow = (name: string, label: string, checked: boolean, onClick: () => void) => (
    <label className="fopt-row" key={name + label}>
      <input type="radio" name={name} checked={checked} onChange={onClick} />
      {label}
    </label>
  );
  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog settings-dialog"
        role="dialog"
        aria-label={t("options")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="tune" size={30} />
          <div className="props-titlebox">
            <div className="props-name">{t("options")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>
        <div className="settings-body">
          <div className="props-meta-title">{t("cat_theme")}</div>
          {radioRow("set-theme", t("theme_light"), theme === "light", () => onTheme("light"))}
          {radioRow("set-theme", t("theme_dark"), theme === "dark", () => onTheme("dark"))}
          {radioRow("set-theme", t("theme_darkGray"), theme === "darkgray", () => onTheme("darkgray"))}
          {radioRow("set-theme", t("theme_system"), theme === "system", () => onTheme("system"))}

          <div className="props-meta-title">{t("theme_palette")}</div>
          <div className="settings-palette-list">
            {PALETTES.map((p) =>
              radioRow("set-palette", p.label, palette === p.code, () => onPalette(p.code)),
            )}
          </div>

          <div className="props-meta-title">{t("theme_accent")}</div>
          <div className="accent-swatches">
            {ACCENT_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                className={"accent-swatch" + (accent === c ? " active" : "")}
                style={{ background: ACCENT_COLORS[c] }}
                title={t(`accent_${c}` as MsgKey)}
                aria-label={t(`accent_${c}` as MsgKey)}
                aria-pressed={accent === c}
                onClick={() => onAccent(c)}
              />
            ))}
          </div>

          <div className="props-meta-title">{t("theme_background")}</div>
          {BG_OPTIONS.map((b) =>
            radioRow("set-bg", t(`bg_${b}` as MsgKey), bg === b, () => onBg(b)),
          )}

          <div className="props-meta-title">{t("theme_scale")}</div>
          {SCALE_OPTIONS.map((s) =>
            radioRow("set-scale", `${Math.round(s * 100)}%`, scale === s, () => onScale(s)),
          )}

          <div className="props-meta-title">{t("language")}</div>
          {LANGUAGES.map((l) =>
            radioRow("set-lang", l.label, lang === l.code, () => onLang(l.code)),
          )}
        </div>
        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn primary" onClick={onClose}>
            {t("done")}
          </button>
        </div>
      </div>
    </div>
  );
}
