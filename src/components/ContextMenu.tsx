import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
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
      /** Render in the quick-action icon row at the top of the menu. */
      quick?: boolean;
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
  autoFocus = false,
  onBack,
}: {
  x: number;
  y: number;
  entries: CtxEntry[];
  onClose: () => void;
  side?: "right" | "left";
  /** Focus the first enabled entry as soon as the panel mounts. */
  autoFocus?: boolean;
  /** Close this flyout and return focus to its parent entry. */
  onBack?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pos, setPos] = useState({ x, y });
  const [sub, setSub] = useState<{
    index: number;
    x: number;
    y: number;
    side: "right" | "left";
    focus: boolean;
  } | null>(null);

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

  const focusableIndexes = useCallback(
    () =>
      entries
        .map((entry, i) => (entry.type === "item" && !entry.disabled ? i : -1))
        .filter((i) => i >= 0),
    [entries],
  );

  const focusAt = useCallback((index: number) => {
    btnRefs.current[index]?.focus();
  }, []);

  useEffect(() => {
    if (!autoFocus) return;
    const raf = requestAnimationFrame(() => {
      const first = focusableIndexes()[0];
      if (first !== undefined) focusAt(first);
    });
    return () => cancelAnimationFrame(raf);
  }, [autoFocus, focusAt, focusableIndexes]);

  const openSubmenu = (index: number, el: HTMLElement, focus: boolean) => {
    const r = el.getBoundingClientRect();
    const flip = r.right + 260 > window.innerWidth;
    setSub((cur) => {
      if (
        cur &&
        cur.index === index &&
        cur.x === (flip ? r.left : r.right - 2) &&
        cur.y === r.top - 4 &&
        cur.side === (flip ? "left" : "right")
      ) {
        return cur.focus === focus ? cur : { ...cur, focus: cur.focus || focus };
      }
      return {
        index,
        x: flip ? r.left : r.right - 2,
        y: r.top - 4,
        side: flip ? "left" : "right",
        focus,
      };
    });
  };

  const activate = (index: number) => {
    const entry = entries[index];
    if (!entry || entry.type !== "item" || entry.disabled) return;
    if (entry.children?.length) {
      const el = btnRefs.current[index];
      if (el) openSubmenu(index, el, true);
      return;
    }
    entry.onClick?.();
    if (!entry.keepOpen) onClose();
  };

  const moveFocus = (dir: 1 | -1) => {
    const list = focusableIndexes();
    if (!list.length) return;
    const current = btnRefs.current.findIndex((b) => b === document.activeElement);
    const pos = list.indexOf(current);
    let next: number;
    if (pos < 0) next = dir === 1 ? list[0] : list[list.length - 1];
    else next = list[(pos + dir + list.length) % list.length];
    focusAt(next);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      moveFocus(e.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      e.stopPropagation();
      const list = focusableIndexes();
      if (list.length) focusAt(e.key === "Home" ? list[0] : list[list.length - 1]);
      return;
    }
    if (e.key === "ArrowRight") {
      const index = btnRefs.current.findIndex((b) => b === document.activeElement);
      const entry = index >= 0 ? entries[index] : null;
      if (entry && entry.type === "item" && entry.children?.length) {
        e.preventDefault();
        e.stopPropagation();
        const el = btnRefs.current[index];
        if (el) openSubmenu(index, el, true);
      }
      return;
    }
    if (e.key === "ArrowLeft" && onBack) {
      e.preventDefault();
      e.stopPropagation();
      onBack();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      const index = btnRefs.current.findIndex((b) => b === document.activeElement);
      if (index >= 0) {
        e.preventDefault();
        e.stopPropagation();
        activate(index);
      }
    }
  };

  const active = sub ? entries[sub.index] : undefined;
  const activeChildren = active && active.type === "item" ? active.children : undefined;

  return (
    <>
      <div
        ref={ref}
        className="flyout context-menu"
        style={{ left: pos.x, top: pos.y }}
        role="menu"
        onKeyDown={onKeyDown}
      >
        {(() => {
          const quicks = entries.filter((e): e is ItemEntry => e.type === "item" && !!e.quick);
          if (!quicks.length) return null;
          return (
            <div className="ctx-quick-row">
              {quicks.map((item, qi) => (
                <button
                  key={qi}
                  type="button"
                  className={"ctx-quick-btn" + (item.danger ? " danger" : "")}
                  title={item.label}
                  disabled={item.disabled}
                  onClick={() => {
                    item.onClick?.();
                    if (!item.keepOpen) onClose();
                  }}
                >
                  <span className="menu-item-icon">
                    {item.image ? (
                      <img className="menu-item-image" src={item.image} alt="" draggable={false} />
                    ) : item.icon ? (
                      item.icon.startsWith("m:") ? (
                        <MSym name={item.icon.slice(2)} size={18} />
                      ) : (
                        <Icon g={item.icon} size={18} />
                      )
                    ) : null}
                  </span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          );
        })()}
        {entries.map((entry, i) => {
          if (entry.type === "item" && entry.quick) return null;
          if (entry.type === "sep") return <div className="menu-sep" key={i} role="separator" />;
          const item = entry as ItemEntry;
          const hasChildren = !!item.children?.length;
          return (
            <button
              key={i}
              ref={(el) => {
                btnRefs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              aria-haspopup={hasChildren ? "menu" : undefined}
              aria-expanded={hasChildren ? sub?.index === i : undefined}
              className={
                "menu-item" +
                (item.danger ? " danger" : "") +
                (item.bold ? " bold" : "") +
                (hasChildren ? " has-submenu" : "")
              }
              title={item.label}
              disabled={item.disabled}
              onMouseEnter={(e) => {
                if (hasChildren) openSubmenu(i, e.currentTarget, false);
                else if (sub) setSub(null);
              }}
              onClick={(e) => {
                if (hasChildren) {
                  openSubmenu(i, e.currentTarget, true);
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
          autoFocus={sub.focus}
          onBack={() => {
            const index = sub.index;
            setSub(null);
            requestAnimationFrame(() => focusAt(index));
          }}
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
  /* Keyboard entry point: the first arrow press after a right-click moves
     focus into the menu (same as Explorer). */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const panels = [...document.querySelectorAll<HTMLElement>(".context-menu")];
      const last = panels[panels.length - 1];
      if (!last || last.contains(document.activeElement)) return;
      const items = [...last.querySelectorAll<HTMLButtonElement>(".menu-item:not(:disabled)")];
      if (!items.length) return;
      e.preventDefault();
      (e.key === "ArrowDown" ? items[0] : items[items.length - 1]).focus();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  return createPortal(<MenuPanel x={x} y={y} entries={entries} onClose={onClose} />, document.body);
}
