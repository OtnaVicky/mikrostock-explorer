import { G, Icon } from "../icons";
import { useTranslate } from "../i18n";

export function CustomizeDialog({
  hiddenCmds,
  onToggle,
  onReset,
  onClose,
}: {
  hiddenCmds: string[];
  onToggle: (id: string) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const t = useTranslate();
  const items: { id: string; label: string }[] = [
    { id: "new", label: t("cmd_new") },
    { id: "tag", label: t("cmd_tag") },
    { id: "label", label: t("cmd_label") },
    { id: "sort", label: t("cmd_sort") },
    { id: "view", label: t("cmd_view") },
  ];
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
        aria-label={t("tools_customize")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <div className="props-titlebox">
            <div className="props-name">{t("tools_customize")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>
        {items.map((it) => (
          <label key={it.id} className="fopt-row">
            <input
              type="checkbox"
              checked={!hiddenCmds.includes(it.id)}
              onChange={() => onToggle(it.id)}
            />
            {it.label}
          </label>
        ))}
        <div className="dialog-actions">
          <button type="button" className="dialog-btn" onClick={onReset}>
            {t("customize_reset")}
          </button>
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn primary" onClick={onClose}>
            {t("done")}
          </button>
        </div>
      </div>
    </div>
  );
}
