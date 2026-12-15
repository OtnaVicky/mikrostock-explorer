import { G, Icon, MSym } from "../icons";
import { useTranslate } from "../i18n";
import type { TagDef } from "../meta";
import { TagChip } from "./Chip";

interface Props {
  tags: TagDef[];
  counts: Record<string, number>;
  onEdit: (tag: TagDef) => void;
  onDelete: (tag: TagDef) => void;
  onCreate: () => void;
  onClose: () => void;
}

export function TagManager({ tags, counts, onEdit, onDelete, onCreate, onClose }: Props) {
  const t = useTranslate();
  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog tag-manager" role="dialog" aria-modal="true" aria-labelledby="tag-manager-title">
        <h2 className="dialog-title" id="tag-manager-title">
          {t("dlg_manageTags")}
        </h2>
        <p className="dialog-sub">{t("dlg_tagManagerNote")}</p>

        <div className="tag-manager-list">
          {tags.map((tag) => (
            <div className="tag-row" key={tag.id}>
              <TagChip tag={tag} />
              <span className="tag-row-count">{t("status_items", { count: counts[tag.id] ?? 0 })}</span>
              <button type="button" className="tag-row-btn" title={t("dlg_editTag")} onClick={() => onEdit(tag)}>
                <MSym name="edit" size={15} />
              </button>
              <button
                type="button"
                className="tag-row-btn danger"
                title={tag.custom ? t("dlg_deleteTag") : t("dlg_builtinNoDelete")}
                disabled={!tag.custom}
                onClick={() => onDelete(tag)}
              >
                <Icon g={G.delete} size={13} />
              </button>
            </div>
          ))}
        </div>

        <div className="dialog-actions">
          <button type="button" className="dialog-btn" onClick={onCreate}>
            <MSym name="add" size={15} />
            <span>{t("dlg_newTagTitle")}</span>
          </button>
          <span className="dialog-gap" />
          <button type="button" className="dialog-btn primary" onClick={onClose}>
            {t("done")}
          </button>
        </div>
      </div>
    </div>
  );
}
