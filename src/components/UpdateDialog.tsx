import { fmtSize } from "../format";
import { G, Icon, MSym } from "../icons";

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
        aria-label="Pembaruan aplikasi"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="autorenew" size={30} />
          <div className="props-titlebox">
            <div className="props-name">
              {state.kind === "ready" ? "Pembaruan siap dipasang" : "Pembaruan tersedia"}
            </div>
            <div className="props-sub">
              {state.kind === "available" && `Versi ${state.version} telah tersedia`}
              {state.kind === "downloading" && "Mengunduh pembaruan…"}
              {state.kind === "ready" && "Unduhan selesai"}
            </div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        {state.kind === "available" && (
          <>
            {state.releaseNotes && <div className="update-notes">{state.releaseNotes}</div>}
            <div className="dialog-actions">
              <div className="dialog-gap" />
              <button type="button" className="dialog-btn" onClick={onClose}>
                Nanti saja
              </button>
              <button type="button" className="dialog-btn primary" onClick={onDownload}>
                Unduh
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
              {fmtSize(state.transferred)} dari {fmtSize(state.total)} · {Math.round(state.percent)}%
            </div>
            <div className="dialog-actions">
              <div className="dialog-gap" />
              <button type="button" className="dialog-btn" onClick={onCancelDownload}>
                Batalkan unduhan
              </button>
            </div>
          </>
        )}

        {state.kind === "ready" && (
          <>
            <p className="dialog-sub">
              Mikrostock Explorer akan ditutup dan diperbarui ke versi terbaru. Pastikan pekerjaan Anda sudah
              disimpan.
            </p>
            <div className="dialog-actions">
              <div className="dialog-gap" />
              <button type="button" className="dialog-btn" onClick={onClose}>
                Nanti saja
              </button>
              <button type="button" className="dialog-btn primary" onClick={onInstall}>
                Mulai ulang &amp; pasang
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
