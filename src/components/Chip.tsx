import type { CSSProperties } from "react";
import { G, Icon, MSym } from "../icons";
import type { LabelDef, TagDef } from "../meta";

export function TagChip({
  tag,
  partial,
  onRemove,
  onAdd,
}: {
  tag: TagDef;
  partial?: boolean;
  onRemove?: () => void;
  onAdd?: () => void;
}) {
  return (
    <span
      className={"tag-chip" + (partial ? " partial" : "")}
      style={{ "--tag": tag.color } as CSSProperties}
      title={partial ? `${tag.name} — dipakai sebagian item` : tag.name}
    >
      <MSym name={tag.icon} size={12} fill />
      <span className="tag-chip-name">{tag.name}</span>
      {onRemove && (
        <button
          type="button"
          className="tag-chip-x"
          title={`Lepas tag ${tag.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          <Icon g={G.close} size={8} />
        </button>
      )}
      {onAdd && (
        <button
          type="button"
          className="tag-chip-x"
          title={`Tambahkan tag ${tag.name} ke semua item`}
          onClick={(e) => {
            e.stopPropagation();
            onAdd();
          }}
        >
          <Icon g={G.add} size={8} />
        </button>
      )}
    </span>
  );
}

export function TagDot({ tag }: { tag: TagDef }) {
  return <span className="tag-dot" style={{ background: tag.color }} title={tag.name} />;
}

export function LabelBadge({ label, size = 18 }: { label: LabelDef; size?: number }) {
  const long = label.short.length > 2;
  return (
    <span
      // Semua label memakai latar bulat; warnanya mengikuti agensi masing-masing.
      className={"label-badge lb-circle" + (long ? " lb-long" : "")}
      style={
        {
          "--lb": label.color,
          width: size,
          height: size,
          fontSize: Math.round(size * (long ? 0.34 : 0.44)),
        } as CSSProperties
      }
      title={label.name}
      aria-label={label.name}
    >
      {label.short}
    </span>
  );
}
