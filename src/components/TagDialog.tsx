import { useState } from "react";
import { useTranslate } from "../i18n";
import { G, Icon, MSym } from "../icons";
import { TAG_COLORS, TAG_ICON_GROUPS, type TagDef } from "../meta";
import { TagChip } from "./Chip";

interface Props {
  /** Existing tag when editing, undefined when creating. */
  initial?: TagDef;
  defaultColor?: string;
  onSave: (tag: TagDef) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

export function TagDialog({ initial, defaultColor, onSave, onDelete, onClose }: Props) {
  const t = useTranslate();
  const [name, setName] = useState(initial?.name ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? "label");
  const [color, setColor] = useState(initial?.color ?? defaultColor ?? TAG_COLORS[0]);
  const [group, setGroup] = useState(0);

  const trimmed = name.trim();
  const preview: TagDef = {
    id: initial?.id ?? "preview",
    name: trimmed || t("dlg_tagName"),
    icon,
    color,
    custom: true,
  };

  const save = () => {
    if (!trimmed) return;
    onSave({
      ...preview,
      name: trimmed,
      id: initial?.id ?? `custom-${crypto.randomUUID()}`,
      custom: initial ? initial.custom : true,
    });
  };

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="tag-dialog-title">
        <h2 className="dialog-title" id="tag-dialog-title">
          {initial ? t("dlg_editTag") : t("dlg_newTagTitle")}
        </h2>
        <p className="dialog-sub">{t("dlg_tagDialogSub")}</p>

        <div className="dialog-preview">
          <TagChip tag={preview} />
        </div>

        <label className="dialog-field">
          <span>{t("sort_name")}</span>
          <input
            autoFocus
            value={name}
            maxLength={28}
            placeholder={t("dlg_tagExample")}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
            }}
          />
        </label>

        <div className="dialog-field">
          <span>{t("dlg_icon")}</span>
          <div className="icon-groups">
            {TAG_ICON_GROUPS.map((g, i) => (
              <button
                key={g.label}
                type="button"
                className={"icon-group-tab" + (i === group ? " active" : "")}
                onClick={() => setGroup(i)}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="icon-grid">
            {TAG_ICON_GROUPS[group].icons.map((n) => (
              <button
                key={n}
                type="button"
                className={"icon-cell" + (n === icon ? " active" : "")}
                title={n.replace(/_/g, " ")}
                onClick={() => setIcon(n)}
              >
                <MSym name={n} size={20} />
              </button>
            ))}
          </div>
        </div>

        <div className="dialog-field">
          <span>{t("dlg_color")}</span>
          <div className="color-grid">
            {TAG_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={"color-cell" + (c === color ? " active" : "")}
                style={{ background: c }}
                title={c}
                onClick={() => setColor(c)}
              />
            ))}
            <label className="color-custom" title={t("dlg_colorCustom")}>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
              <MSym name="palette" size={15} />
            </label>
          </div>
        </div>

        <div className="dialog-actions">
          {initial && onDelete && (
            <button type="button" className="dialog-btn danger" onClick={() => onDelete(initial.id)}>
              <Icon g={G.delete} size={14} />
              <span>{t("cmd_delete")}</span>
            </button>
          )}
          <span className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            {t("cancel")}
          </button>
          <button type="button" className="dialog-btn primary" disabled={!trimmed} onClick={save}>
            {t("save")}
          </button>
        </div>
      </div>
    </div>
  );
}
