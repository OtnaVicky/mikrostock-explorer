import type { TagDef } from "../meta";
import { G, Icon, MSym } from "../icons";
import { useTranslate, type MsgKey } from "../i18n";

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

const KIND_LABEL: Record<TagRule["kind"], MsgKey> = {
  contains: "dlg_ruleContains",
  ext: "dlg_ruleExt",
  regex: "dlg_ruleRegex",
};

const KIND_PLACEHOLDER: Record<TagRule["kind"], MsgKey> = {
  contains: "dlg_rulePhContains",
  ext: "dlg_rulePhExt",
  regex: "dlg_rulePhRegex",
};

export function TagRulesDialog({ rules, tags, autoApply, onAutoApply, onChange, onApplyNow, onClose }: Props) {
  const t = useTranslate();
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
        aria-label={t("dlg_tagRulesTitle")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="props-head">
          <MSym name="sell" size={30} />
          <div className="props-titlebox">
            <div className="props-name">{t("dlg_tagRulesTitle")}</div>
            <div className="props-sub">{t("dlg_tagRulesSub")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="tagrules-list">
          {rules.length === 0 && (
            <p className="fopt-note" style={{ marginLeft: 0 }}>
              {t("dlg_ruleEmpty")}
            </p>
          )}
          {rules.map((r) => (
            <div key={r.id} className="tagrules-row">
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={(e) => patch(r.id, { enabled: e.target.checked })}
                aria-label={t("dlg_enableRule")}
              />
              <select
                value={r.kind}
                onChange={(e) => patch(r.id, { kind: e.target.value as TagRule["kind"] })}
                aria-label={t("dlg_ruleKindAria")}
              >
                {(Object.keys(KIND_LABEL) as TagRule["kind"][]).map((k) => (
                  <option key={k} value={k}>
                    {t(KIND_LABEL[k])}
                  </option>
                ))}
              </select>
              <input
                className="tagrules-pattern"
                value={r.pattern}
                spellCheck={false}
                placeholder={t(KIND_PLACEHOLDER[r.kind])}
                onChange={(e) => patch(r.id, { pattern: e.target.value })}
                aria-label={t("dlg_patternAria")}
              />
              <span className="tagrules-arrow">→</span>
              <select
                value={r.tagId}
                onChange={(e) => patch(r.id, { tagId: e.target.value })}
                aria-label={t("dlg_addedTagAria")}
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
                title={t("dlg_deleteRule")}
                onClick={() => onChange(rules.filter((x) => x.id !== r.id))}
              >
                <MSym name="delete" size={16} />
              </button>
            </div>
          ))}
        </div>

        <button type="button" className="dialog-btn" onClick={addRule} disabled={tags.length === 0}>
          {t("dlg_addRule")}
        </button>

        <label className="fopt-row" style={{ marginTop: 10 }}>
          <input type="checkbox" checked={autoApply} onChange={(e) => onAutoApply(e.target.checked)} />
          {t("dlg_autoApply")}
        </label>
        <p className="fopt-note" style={{ marginLeft: 0 }}>
          {t("dlg_ruleNote")}
        </p>

        <div className="dialog-actions">
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onApplyNow} disabled={!rules.some((r) => r.enabled)}>
            {t("dlg_applyNow")}
          </button>
          <button type="button" className="dialog-btn primary" onClick={onClose}>
            {t("done")}
          </button>
        </div>
      </div>
    </div>
  );
}
