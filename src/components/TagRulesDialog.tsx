import type { TagDef } from "../meta";
import { G, Icon, MSym } from "../icons";

export interface TagRule {
  id: string;
  kind: "contains" | "ext" | "regex";
  pattern: string;
  tagId: string;
  enabled: boolean;
}

interface Props {
  rules: TagRule[];
  tags: TagDef[];
  autoApply: boolean;
  onAutoApply: (v: boolean) => void;
  onChange: (rules: TagRule[]) => void;
  onApplyNow: () => void;
  onClose: () => void;
}

const KIND_LABEL: Record<TagRule["kind"], string> = {
  contains: "Nama mengandung",
  ext: "Ekstensi",
  regex: "Regex pada nama",
};

const KIND_PLACEHOLDER: Record<TagRule["kind"], string> = {
  contains: "mis. pantai, IMG_, 2026",
  ext: "mis. jpg, png (pisahkan koma)",
  regex: "mis. ^IMG_\\d+$",
};

export function TagRulesDialog({ rules, tags, autoApply, onAutoApply, onChange, onApplyNow, onClose }: Props) {
  const patch = (id: string, p: Partial<TagRule>) =>
    onChange(rules.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const addRule = () =>
    onChange([
      ...rules,
      {
        id: `rule-${crypto.randomUUID()}`,
        kind: "contains",
        pattern: "",
        tagId: tags[0]?.id ?? "",
        enabled: true,
      },
    ]);

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog props-dialog batch-dialog"
        role="dialog"
        aria-label="Aturan tag otomatis"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="sell" size={30} />
          <div className="props-titlebox">
            <div className="props-name">Aturan tag otomatis</div>
            <div className="props-sub">Tag ditambahkan otomatis bila nama berkas cocok dengan pola</div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="tagrules-list">
          {rules.length === 0 && (
            <p className="fopt-note" style={{ marginLeft: 0 }}>
              Belum ada aturan. Contoh: nama mengandung “pantai” → tag <em>Sedang berjalan</em>; ekstensi “jpg” → tag
              karya baru.
            </p>
          )}
          {rules.map((r) => (
            <div key={r.id} className="tagrules-row">
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={(e) => patch(r.id, { enabled: e.target.checked })}
                aria-label="Aktifkan aturan"
              />
              <select
                value={r.kind}
                onChange={(e) => patch(r.id, { kind: e.target.value as TagRule["kind"] })}
                aria-label="Jenis pola"
              >
                {(Object.keys(KIND_LABEL) as TagRule["kind"][]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
              <input
                className="tagrules-pattern"
                value={r.pattern}
                spellCheck={false}
                placeholder={KIND_PLACEHOLDER[r.kind]}
                onChange={(e) => patch(r.id, { pattern: e.target.value })}
                aria-label="Pola"
              />
              <span className="tagrules-arrow">→</span>
              <select
                value={r.tagId}
                onChange={(e) => patch(r.id, { tagId: e.target.value })}
                aria-label="Tag yang ditambahkan"
              >
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="pane-close"
                title="Hapus aturan"
                onClick={() => onChange(rules.filter((x) => x.id !== r.id))}
              >
                <MSym name="delete" size={16} />
              </button>
            </div>
          ))}
        </div>

        <button type="button" className="dialog-btn" onClick={addRule} disabled={tags.length === 0}>
          + Tambah aturan
        </button>

        <label className="fopt-row" style={{ marginTop: 10 }}>
          <input type="checkbox" checked={autoApply} onChange={(e) => onAutoApply(e.target.checked)} />
          Terapkan otomatis setiap kali folder dibuka
        </label>
        <p className="fopt-note" style={{ marginLeft: 0 }}>
          Aturan hanya menambahkan tag (tidak pernah menghapus). Tag yang sudah ada pada berkas tidak diduplikasi.
        </p>

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onApplyNow} disabled={!rules.some((r) => r.enabled)}>
            Terapkan ke folder ini sekarang
          </button>
          <button type="button" className="dialog-btn primary" onClick={onClose}>
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
