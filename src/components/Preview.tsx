import { useEffect } from "react";
import { useTranslate } from "../i18n";
import type { FsItem } from "../data";
import { fmtDate, fmtSize } from "../format";
import { isVideoItem, mediaSrcFor, parentDir } from "../fs";
import { G, Icon } from "../icons";

interface Props {
  /** Media items (images/videos) of the current view, in display order. */
  items: FsItem[];
  currentId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  onOpenExternal: (item: FsItem) => void;
}

export function Preview({ items, currentId, onClose, onSelect, onOpenExternal }: Props) {
  const t = useTranslate();
  const index = Math.max(
    0,
    items.findIndex((i) => i.id === currentId),
  );
  const item = items[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowLeft" && index > 0) {
        e.stopPropagation();
        onSelect(items[index - 1].id);
      } else if (e.key === "ArrowRight" && index < items.length - 1) {
        e.stopPropagation();
        onSelect(items[index + 1].id);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [index, items, onClose, onSelect]);

  if (!item) return null;
  const src = mediaSrcFor(item, false);

  return (
    <div
      className="preview-scrim"
      role="dialog"
      aria-label={`${t("ctx_preview")} ${item.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button type="button" className="preview-close" title={`${t("close")} (Esc)`} onClick={onClose}>
        <Icon g={G.close} size={14} />
      </button>
      {index > 0 && (
        <button
          type="button"
          className="preview-nav prev"
          title={t("preview_prev")}
          onClick={() => onSelect(items[index - 1].id)}
        >
          <Icon g={G.chevronLeft} size={20} />
        </button>
      )}
      <figure className="preview-box" onMouseDown={(e) => e.stopPropagation()}>
        {src &&
          (isVideoItem(item) ? (
            <video className="preview-media" src={src} controls autoPlay />
          ) : (
            <img className="preview-media" src={src} alt={item.name} draggable={false} />
          ))}
        <figcaption className="preview-caption">
          <div className="preview-meta">
            <span className="preview-name" title={item.name}>
              {item.name}
            </span>
            <span className="preview-sub">
              {fmtSize(item.bytes)} · {fmtDate(item.ts)}
              {item.absPath ? ` · ${parentDir(item.absPath)}` : ""}
            </span>
          </div>
          <span className="preview-count">
            {index + 1} / {items.length}
          </span>
          <button
            type="button"
            className="preview-open"
            title={t("preview_openDefault")}
            onClick={() => onOpenExternal(item)}
          >
            {t("preview_openDefault")}
          </button>
        </figcaption>
      </figure>
      {index < items.length - 1 && (
        <button
          type="button"
          className="preview-nav next"
          title={t("preview_next")}
          onClick={() => onSelect(items[index + 1].id)}
        >
          <Icon g={G.chevronRight} size={20} />
        </button>
      )}
    </div>
  );
}
