import { fmtSize } from "../format";
import { G, Icon, MSym } from "../icons";
import { useTranslate } from "../i18n";

export type UpdateState =
  | { kind: "available"; version: string; releaseNotes: string }
  | { kind: "downloading"; percent: number; transferred: number; total: number; bytesPerSecond: number }
  | { kind: "ready" };

interface Props {
  state: UpdateState;
  onDownload: () => void;
  onCancelDownload: () => void;
  onInstall: () => void;
  onClose: () => void;
}

export function UpdateDialog({ state, onDownload, onCancelDownload, onInstall, onClose }: Props) {
  const t = useTranslate();
  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog update-dialog"
        role="dialog"
        aria-label={t("dlg_updateTitle")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="autorenew" size={30} />
          <div className="props-titlebox">
            <div className="props-name">
              {state.kind === "ready" ? t("dlg_updateReady") : t("dlg_updateAvailable")}
            </div>
            <div className="props-sub">
              {state.kind === "available" && t("dlg_updateVersion", { version: state.version })}
              {state.kind === "downloading" && t("dlg_updating")}
              {state.kind === "ready" && t("dlg_downloadDone")}
            </div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        {state.kind === "available" && (
          <>
            {state.releaseNotes && <div className="update-notes">{state.releaseNotes}</div>}
            <div className="dialog-actions">
              <div className="dialog-gap" />
              <button type="button" className="dialog-btn" onClick={onClose}>
                {t("dlg_later")}
              </button>
              <button type="button" className="dialog-btn primary" onClick={onDownload}>
                {t("dlg_download")}
              </button>
            </div>
          </>
        )}

        {state.kind === "downloading" && (
          <>
            <div className="copy-bar update-bar">
              <span style={{ width: `${Math.round(state.percent)}%` }} />
            </div>
            <div className="copy-progress-meta">
              {t("dlg_ofSize", { from: fmtSize(state.transferred), to: fmtSize(state.total) })} · {Math.round(state.percent)}%
            </div>
            <div className="dialog-actions">
              <div className="dialog-gap" />
              <button type="button" className="dialog-btn" onClick={onCancelDownload}>
                {t("dlg_cancelDownload")}
              </button>
            </div>
          </>
        )}

        {state.kind === "ready" && (
          <>
            <p className="dialog-sub">
              {t("dlg_updateRestartNote")}
            </p>
            <div className="dialog-actions">
              <div className="dialog-gap" />
              <button type="button" className="dialog-btn" onClick={onClose}>
                {t("dlg_later")}
              </button>
              <button type="button" className="dialog-btn primary" onClick={onInstall}>
                {t("dlg_restartInstall")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
