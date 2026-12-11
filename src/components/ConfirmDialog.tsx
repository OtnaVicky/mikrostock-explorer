interface Props {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onResolve: (ok: boolean) => void;
}

export function ConfirmDialog({ title, message, confirmLabel, danger, onResolve }: Props) {
  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onResolve(false);
      }}
    >
      <div
        className="dialog confirm-dialog"
        role="alertdialog"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 className="dialog-title">{title}</h2>
        <p className="dialog-sub">{message}</p>
        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={() => onResolve(false)}>
            Batal
          </button>
          <button
            type="button"
            className={"dialog-btn" + (danger ? " danger" : " primary")}
            onClick={() => onResolve(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
