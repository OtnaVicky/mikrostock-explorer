import { useState } from "react";
import { G, Icon } from "../icons";
import { useTranslate } from "../i18n";

export interface Workspace {
  name: string;
  locs: string[];
}

export function WorkspacesDialog({
  workspaces,
  onSave,
  onApply,
  onDelete,
  onClose,
}: {
  workspaces: Workspace[];
  onSave: (name: string) => void;
  onApply: (ws: Workspace) => void;
  onDelete: (name: string) => void;
  onClose: () => void;
}) {
  const t = useTranslate();
  const [name, setName] = useState("");
  const save = () => {
    const n = name.trim();
    if (!n) return;
    onSave(n);
    setName("");
  };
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
        aria-label={t("ws_title")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <div className="props-titlebox">
            <div className="props-name">{t("ws_title")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>
        <div className="palette-save-row">
          <input
            className="palette-save-input"
            value={name}
            placeholder={t("ws_namePh")}
            spellCheck={false}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                save();
              }
            }}
          />
          <button type="button" className="dialog-btn primary" onClick={save} disabled={!name.trim()}>
            {t("ws_saveCurrent")}
          </button>
        </div>
        {workspaces.length === 0 ? (
          <p className="fopt-note" style={{ marginLeft: 0 }}>{t("ws_empty")}</p>
        ) : (
          workspaces.map((ws) => (
            <div key={ws.name} className="ws-row">
              <span className="ws-row-name">{ws.name}</span>
              <span className="ws-row-count">{ws.locs.length}</span>
              <button
                type="button"
                className="dialog-btn"
                onClick={() => {
                  onApply(ws);
                  onClose();
                }}
              >
                {t("ws_apply")}
              </button>
              <button
                type="button"
                className="dialog-btn danger"
                title={t("cmd_delete")}
                onClick={() => onDelete(ws.name)}
              >
                {t("cmd_delete")}
              </button>
            </div>
          ))
        )}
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
