import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MSym, Icon } from "../icons";

export type CtxEntry =
  | { type: "sep" }
  | {
      type: "item";
      label: string;
      icon?: string;
      /** Cached shell icon URL (media://) for an application. */
      image?: string;
      shortcut?: string;
      disabled?: boolean;
      danger?: boolean;
      bold?: boolean;
      checked?: boolean;
      /** Keep the menu open after activating this entry. */
      keepOpen?: boolean;
      /** Rendering a non-empty children list turns this into a flyout. */
      children?: CtxEntry[];
      onClick?: () => void;
    };

type ItemEntry = Extract<CtxEntry, { type: "item" }>;

function MenuPanel({
  x,
  y,
  entries,
  onClose,
  side = "right",
}: {
  x: number;
  y: number;
  entries: CtxEntry[];
  onClose: () => void;
  side?: "right" | "left";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  const [sub, setSub] = useState<{ index: number; x: number; y: number; side: "right" | "left" } | null>(
    null,
  );

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    const maxX = window.innerWidth - w - 8;
    let nx = side === "left" ? Math.min(x - w + 2, maxX) : Math.min(x, maxX);
    let ny = Math.min(y, window.innerHeight - h - 8);
    nx = Math.max(8, nx);
    ny = Math.max(8, ny);
    setPos({ x: nx, y: ny });
  }, [x, y, side, entries]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest?.(".context-menu")) onClose();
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

  const openSubmenu = (index: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const flip = r.right + 260 > window.innerWidth;
    setSub({
      index,
      x: flip ? r.left : r.right - 2,
      y: r.top - 4,
      side: flip ? "left" : "right",
    });
  };

  const active = sub ? entries[sub.index] : undefined;
  const activeChildren = active && active.type === "item" ? active.children : undefined;

  return (
    <>
      <div ref={ref} className="flyout context-menu" style={{ left: pos.x, top: pos.y }} role="menu">
        {entries.map((entry, i) => {
          if (entry.type === "sep") return <div className="menu-sep" key={i} role="separator" />;
          const item = entry as ItemEntry;
          const hasChildren = !!item.children?.length;
          return (
            <button
              key={i}
              type="button"
              role="menuitem"
              aria-haspopup={hasChildren ? "menu" : undefined}
              className={
                "menu-item" +
                (item.danger ? " danger" : "") +
                (item.bold ? " bold" : "") +
                (hasChildren ? " has-submenu" : "")
              }
              title={item.label}
              disabled={item.disabled}
              onMouseEnter={(e) => {
                if (hasChildren) openSubmenu(i, e.currentTarget);
                else if (sub) setSub(null);
              }}
              onClick={(e) => {
                if (hasChildren) {
                  openSubmenu(i, e.currentTarget);
                  return;
                }
                item.onClick?.();
                if (!item.keepOpen) onClose();
              }}
            >
              <span className="menu-item-icon">
                {item.image ? (
                  <img className="menu-item-image" src={item.image} alt="" draggable={false} />
                ) : item.icon ? (
                  item.icon.startsWith("m:") ? (
                    <MSym name={item.icon.slice(2)} size={16} />
                  ) : (
                    <Icon g={item.icon} size={16} />
                  )
                ) : null}
              </span>
              <span className="menu-item-label">{item.label}</span>
              {item.shortcut && <span className="menu-item-shortcut">{item.shortcut}</span>}
              {item.checked && <Icon g={"\uE73E"} size={12} className="menu-item-check" />}
              {hasChildren && <Icon g={"\uE76C"} size={10} className="menu-item-arrow" />}
            </button>
          );
        })}
      </div>
      {sub && activeChildren && (
        <MenuPanel
          key={`sub-${sub.index}`}
          x={sub.x}
          y={sub.y}
          side={sub.side}
          entries={activeChildren}
          onClose={onClose}
        />
      )}
    </>
  );
}

export function ContextMenu({
  x,
  y,
  entries,
  onClose,
}: {
  x: number;
  y: number;
  entries: CtxEntry[];
  onClose: () => void;
}) {
  return createPortal(<MenuPanel x={x} y={y} entries={entries} onClose={onClose} />, document.body);
}
