import { G, Icon, MSym } from "../icons";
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
  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog tag-manager" role="dialog" aria-modal="true" aria-labelledby="tag-manager-title">
        <h2 className="dialog-title" id="tag-manager-title">
          Kelola tag
        </h2>
        <p className="dialog-sub">Tag dipakai bersama di semua folder. Tag bawaan bisa diubah, tag buatanmu bisa dihapus.</p>

        <div className="tag-manager-list">
          {tags.map((tag) => (
            <div className="tag-row" key={tag.id}>
              <TagChip tag={tag} />
              <span className="tag-row-count">{counts[tag.id] ?? 0} item</span>
              <button type="button" className="tag-row-btn" title="Ubah tag" onClick={() => onEdit(tag)}>
                <MSym name="edit" size={15} />
              </button>
              <button
                type="button"
                className="tag-row-btn danger"
                title={tag.custom ? "Hapus tag" : "Tag bawaan tidak bisa dihapus"}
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
            <span>Tag baru</span>
          </button>
          <span className="dialog-gap" />
          <button type="button" className="dialog-btn primary" onClick={onClose}>
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
