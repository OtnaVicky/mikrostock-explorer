import { useEffect, useState } from "react";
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
      setError("Alamat folder harus berbentuk \\\\server\\share.");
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
      setStatus(`Drive ${letter}: terhubung ke ${target}.`);
      setPassword("");
      void refreshMapped();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghubungkan drive jaringan.");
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
      setStatus(`Drive ${l}: diputuskan.`);
      void refreshMapped();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memutuskan drive jaringan.");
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
        aria-label="Drive jaringan"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <Icon g={G.folderOpen} size={30} />
          <div className="props-titlebox">
            <div className="props-name">Drive Jaringan</div>
            <div className="props-sub">Petakan atau putuskan drive jaringan</div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose} disabled={busy}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="dialog-field">
          <span>Drive:</span>
          <select value={letter} onChange={(e) => setLetter(e.target.value)} disabled={busy || !freeLetters.length}>
            {freeLetters.map((l) => (
              <option key={l} value={l}>
                {l}:
              </option>
            ))}
          </select>
        </div>
        <div className="dialog-field">
          <span>Folder:</span>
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
          Sambungkan dengan kredensial berbeda
        </label>
        {useCreds && (
          <>
            <div className="dialog-field">
              <span>Nama pengguna:</span>
              <input
                value={user}
                spellCheck={false}
                placeholder="mis. DOMAIN\user atau user"
                onChange={(e) => setUser(e.target.value)}
                disabled={busy}
              />
            </div>
            <div className="dialog-field">
              <span>Kata sandi:</span>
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
          Sambungkan ulang saat masuk Windows
        </label>

        {error && <div className="wizard-status bad">{error}</div>}
        {status && <div className="wizard-status ok">{status}</div>}

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button
            type="button"
            className="dialog-btn primary"
            onClick={() => void submitMap()}
            disabled={busy || !freeLetters.length}
          >
            {busy ? "Menghubungkan…" : "Sambungkan"}
          </button>
        </div>

        <div className="fopt-group" style={{ marginTop: 14 }}>
          <div className="props-name" style={{ fontSize: 13, marginBottom: 6 }}>
            Drive jaringan terpetakan
          </div>
          {mapped.length === 0 ? (
            <p className="fopt-note" style={{ marginLeft: 0 }}>
              Belum ada drive jaringan yang terpetakan.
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
                  Putuskan
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
