import { G, Icon } from "../icons";
import appLogo from "../assets/app-logo.png";
import type { LangCode, TranslateFn } from "../i18n";
import { CHANGELOG } from "../changelog";
import pkg from "../../package.json";

interface Props {
  lang: LangCode;
  t: TranslateFn;
  onClose: () => void;
}

export function ChangelogDialog({ lang, t, onClose }: Props) {
  const isId = lang === "id";
  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog changelog-dialog"
        role="dialog"
        aria-label={t("changelog_title")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <img src={appLogo} width={36} height={32} alt="" draggable={false} style={{ objectFit: "contain", flex: "none" }} />
          <div className="props-titlebox">
            <div className="props-name">{t("changelog_title")}</div>
            <div className="props-sub">{t("changelog_subtitle")}</div>
            <div className="props-sub">{t("about_desc", { version: pkg.version })}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="changelog-list">
          {CHANGELOG.map((entry) => (
            <section key={entry.version} className="changelog-entry">
              <div className="changelog-head">
                <span className="changelog-version">v{entry.version}</span>
                <span className="changelog-date">{entry.date}</span>
              </div>
              <div className="changelog-title">{isId ? entry.title.id : entry.title.en}</div>
              <ul>
                {(isId ? entry.bullets.id : entry.bullets.en).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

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
