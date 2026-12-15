import { useEffect, useState } from "react";
import { useTranslate } from "../i18n";
import { lastSegment, statRealPath } from "../fs";
import { G, Icon, MSym } from "../icons";

interface Props {
  onClose: () => void;
  onCreate: (target: string, name: string) => void;
}

export function ShortcutWizard({ onClose, onCreate }: Props) {
  const t = useTranslate();
  const [target, setTarget] = useState("");
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [exists, setExists] = useState<boolean | null>(null);

  useEffect(() => {
    const trimmed = target.trim();
    if (!trimmed) {
      setExists(null);
      return;
    }
    if (!window.winApi?.fs) {
      setExists(null);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(() => {
      statRealPath(trimmed)
        .then((st) => {
          if (alive) setExists(!!st);
        })
        .catch(() => {
          if (alive) setExists(false);
        });
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [target]);

  useEffect(() => {
    if (!nameTouched && target.trim()) {
      const base = lastSegment(target.trim().replace(/[\\/]+$/, ""));
      setName(base ? `${base} - Shortcut` : "");
    }
  }, [target, nameTouched]);

  const pick = async () => {
    const picked = await window.winApi?.fs?.pickFile().catch(() => null);
    if (picked) setTarget(picked);
  };

  const canFinish = target.trim().length > 0 && exists === true && name.trim().length > 0;

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog shortcut-wizard"
        role="dialog"
        aria-label={t("ctx_createShortcut")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="link" size={30} />
          <div className="props-titlebox">
            <div className="props-name">{t("ctx_createShortcut")}</div>
            <div className="props-sub">{t("dlg_shortcutSub")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="dialog-field">
          <span>{t("dlg_shortcutLoc")}</span>
          <div className="wizard-loc-row">
            <input
              value={target}
              spellCheck={false}
              placeholder={t("dlg_shortcutPh")}
              onChange={(e) => setTarget(e.target.value)}
            />
            <button type="button" className="dialog-btn" onClick={() => void pick()}>
              {t("dlg_browse")}
            </button>
          </div>
          {exists === true && <div className="wizard-status ok">{t("dlg_targetFound")}</div>}
          {exists === false && <div className="wizard-status bad">{t("dlg_locNotFound")}</div>}
        </div>

        <div className="dialog-field">
          <span>{t("dlg_shortcutName")}</span>
          <input
            value={name}
            spellCheck={false}
            onChange={(e) => {
              setName(e.target.value);
              setNameTouched(true);
            }}
          />
        </div>

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            disabled={!canFinish}
            onClick={() => onCreate(target.trim(), name.trim())}
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
