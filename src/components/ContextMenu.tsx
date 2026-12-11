import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MSym, Icon } from "../icons";

export type CtxEntry =
  | { type: "sep" }
  | {
      type: "item";
      label: string;
      icon?: string;
      shortcut?: string;
      disabled?: boolean;
      danger?: boolean;
      bold?: boolean;
      onClick: () => void;
    };

export function ContextMenu({ x, y, entries, onClose }: { x: number; y: number; entries: CtxEntry[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    setPos({
      x: Math.min(x, window.innerWidth - w - 8),
      y: Math.min(y, window.innerHeight - h - 8),
    });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("blur", onClose);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  return createPortal(
    <div ref={ref} className="flyout context-menu" style={{ left: pos.x, top: pos.y }} role="menu">
      {entries.map((entry, i) =>
        entry.type === "sep" ? (
          <div className="menu-sep" key={i} role="separator" />
        ) : (
          <button
            key={i}
            type="button"
            role="menuitem"
            className={"menu-item" + (entry.danger ? " danger" : "") + (entry.bold ? " bold" : "")}
            disabled={entry.disabled}
            onClick={() => {
              entry.onClick();
              onClose();
            }}
          >
            <span className="menu-item-icon">
              {entry.icon ? (
                entry.icon.startsWith("m:") ? (
                  <MSym name={entry.icon.slice(2)} size={16} />
                ) : (
                  <Icon g={entry.icon} size={16} />
                )
              ) : null}
            </span>
            <span className="menu-item-label">{entry.label}</span>
            {entry.shortcut && <span className="menu-item-shortcut">{entry.shortcut}</span>}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}
