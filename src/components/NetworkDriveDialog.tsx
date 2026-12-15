import { useEffect, useState } from "react";
import { useTranslate } from "../i18n";
import { G, Icon } from "../icons";

export interface MappedDrive {
  letter: string;
  unc: string;
}

interface Props {
  freeLetters: string[];
  initialMapped: MappedDrive[];
  onLoadMapped: () => Promise<MappedDrive[]>;
  onMap: (opts: {
    letter: string;
    unc: string;
    user?: string;
    password?: string;
    persistent?: boolean;
  }) => Promise<void>;
  onDisconnect: (letter: string) => Promise<void>;
  onClose: () => void;
}

export function NetworkDriveDialog({
  freeLetters,
  initialMapped,
  onLoadMapped,
  onMap,
  onDisconnect,
  onClose,
}: Props) {
  const t = useTranslate();
  const [letter, setLetter] = useState(freeLetters[0] ?? "Z");
  const [unc, setUnc] = useState("");
  const [useCreds, setUseCreds] = useState(false);
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [persistent, setPersistent] = useState(true);
  const [mapped, setMapped] = useState<MappedDrive[]>(initialMapped);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const refreshMapped = async () => {
    try {
      setMapped(await onLoadMapped());
    } catch {}
  };

  useEffect(() => {
    void refreshMapped();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitMap = async () => {
    setError("");
    setStatus("");
    const target = unc.trim();
    if (!/^\\\\[^\\]+\\[^\\]+/.test(target)) {
      setError(t("dlg_uncFormat"));
      return;
    }
    setBusy(true);
    try {
      await onMap({
        letter,
        unc: target,
        user: useCreds && user.trim() ? user.trim() : undefined,
        password: useCreds && password ? password : undefined,
        persistent,
      });
      setStatus(`${t("toast_driveConnected", { letter, unc: target })}.`)
      setPassword("");
      void refreshMapped();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("dlg_netConnectFailed"));
    } finally {
      setBusy(false);
    }
  };

  const submitDisconnect = async (l: string) => {
    setError("");
    setStatus("");
    setBusy(true);
    try {
      await onDisconnect(l);
      setStatus(t("toast_driveDisconnected", { letter: l }));
      void refreshMapped();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("dlg_netDisconnectFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        className="dialog props-dialog batch-dialog"
        role="dialog"
        aria-label={t("dlg_netDrive")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <Icon g={G.folderOpen} size={30} />
          <div className="props-titlebox">
            <div className="props-name">{t("dlg_netDrive")}</div>
            <div className="props-sub">{t("dlg_netDriveSub")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose} disabled={busy}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="dialog-field">
          <span>{t("dlg_drive")}</span>
          <select value={letter} onChange={(e) => setLetter(e.target.value)} disabled={busy || !freeLetters.length}>
            {freeLetters.map((l) => (
              <option key={l} value={l}>
                {l}:
              </option>
            ))}
          </select>
        </div>
        <div className="dialog-field">
          <span>{t("dlg_folderLabel")}</span>
          <input
            value={unc}
            spellCheck={false}
            placeholder="\\server\share"
            onChange={(e) => setUnc(e.target.value)}
            disabled={busy}
          />
        </div>

        <label className="fopt-row">
          <input type="checkbox" checked={useCreds} onChange={(e) => setUseCreds(e.target.checked)} disabled={busy} />
          {t("dlg_diffCred")}
        </label>
        {useCreds && (
          <>
            <div className="dialog-field">
              <span>{t("dlg_username")}</span>
              <input
                value={user}
                spellCheck={false}
                placeholder={t("dlg_userExample")}
                onChange={(e) => setUser(e.target.value)}
                disabled={busy}
              />
            </div>
            <div className="dialog-field">
              <span>{t("dlg_password")}</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
              />
            </div>
          </>
        )}
        <label className="fopt-row">
          <input
            type="checkbox"
            checked={persistent}
            onChange={(e) => setPersistent(e.target.checked)}
            disabled={busy}
          />
          {t("dlg_reconnectLogin")}
        </label>

        {error && <div className="wizard-status bad">{error}</div>}
        {status && <div className="wizard-status ok">{status}</div>}

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose} disabled={busy}>
            {t("cancel")}
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            onClick={() => void submitMap()}
            disabled={busy || !freeLetters.length}
          >
            {busy ? t("dlg_connecting") : t("dlg_connect")}
          </button>
        </div>

        <div className="fopt-group" style={{ marginTop: 14 }}>
          <div className="props-name" style={{ fontSize: 13, marginBottom: 6 }}>
            {t("dlg_netMapped")}
          </div>
          {mapped.length === 0 ? (
            <p className="fopt-note" style={{ marginLeft: 0 }}>
              {t("dlg_netNone")}
            </p>
          ) : (
            mapped.map((d) => (
              <div key={d.letter} className="netdrive-row">
                <span className="netdrive-letter">{d.letter}:</span>
                <span className="netdrive-unc" title={d.unc}>
                  {d.unc}
                </span>
                <button
                  type="button"
                  className="dialog-btn"
                  disabled={busy}
                  onClick={() => void submitDisconnect(d.letter)}
                >
                  {t("dlg_disconnect")}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
