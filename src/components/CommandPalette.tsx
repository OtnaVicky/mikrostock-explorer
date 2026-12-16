import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslate } from "../i18n";

export interface PaletteCommand {
  id: string;
  label: string;
  iconNode?: ReactNode;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({
  commands,
  onClose,
}: {
  commands: PaletteCommand[];
  onClose: () => void;
}) {
  const t = useTranslate();
  const [query, setQuery] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => setIdx(0), [query]);

  const exec = (c?: PaletteCommand) => {
    if (!c) return;
    onClose();
    c.run();
  };

  return (
    <div
      className="dialog-scrim palette-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="palette"
        role="dialog"
        aria-label={t("palette_placeholder")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          className="palette-input"
          value={query}
          placeholder={t("palette_placeholder")}
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIdx((i) => Math.min(filtered.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIdx((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              exec(filtered[idx]);
            } else if (e.key === "Escape") {
              e.preventDefault();
              onClose();
            }
          }}
        />
        <div className="palette-list">
          {filtered.length === 0 && <div className="palette-empty">{t("palette_noResults")}</div>}
          {filtered.map((c, i) => (
            <button
              type="button"
              key={c.id}
              className={"palette-item" + (i === idx ? " active" : "")}
              onMouseEnter={() => setIdx(i)}
              onClick={() => exec(c)}
            >
              <span className="palette-item-icon">{c.iconNode}</span>
              <span className="palette-item-label">{c.label}</span>
              {c.shortcut && <span className="palette-item-shortcut">{c.shortcut}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
