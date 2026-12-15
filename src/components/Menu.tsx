import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { G, Icon } from "../icons";

interface MenuButtonProps {
  className?: string;
  title?: string;
  children: ReactNode;
  menu: (close: () => void) => ReactNode;
  align?: "left" | "right";
  disabled?: boolean;
}

export function MenuButton({ className = "", title, children, menu, align = "left", disabled }: MenuButtonProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  // Keep the flyout inside the viewport (at least 8px from either edge).
  useLayoutEffect(() => {
    if (!open || !popRef.current) return;
    const el = popRef.current;
    const r = el.getBoundingClientRect();
    const overRight = r.right - (window.innerWidth - 8);
    if (overRight > 0) el.style.transform = `translateX(${-overRight}px)`;
    else if (r.left < 8) el.style.transform = `translateX(${8 - r.left}px)`;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={"menu-wrap " + className} ref={wrapRef}>
      <button
        type="button"
        title={title}
        className="menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        {children}
      </button>
      {open && (
        <div ref={popRef} className={"flyout" + (align === "right" ? " align-right" : "")} role="menu">
          {menu(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export interface MenuItemDef {
  label: string;
  icon?: string;
  iconNode?: ReactNode;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onClick?: () => void;
}

export function MenuItem({
  icon,
  iconNode,
  label,
  shortcut,
  checked,
  disabled,
  danger,
  onClick,
  submenu,
}: {
  icon?: string;
  iconNode?: ReactNode;
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onClick?: () => void;
  /** Category dropdown: child items shown in a nested flyout. */
  submenu?: MenuItemDef[];
}) {
  const [openSub, setOpenSub] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const [subPos, setSubPos] = useState<{ top: number; left: number } | null>(null);

  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpenSub(false), 180);
  };

  useEffect(() => cancelClose, []);

  // Position the portal submenu next to this item, flipping to the left
  // side when it would overflow the right edge of the viewport.
  useLayoutEffect(() => {
    if (!openSub || !wrapRef.current || !subRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    const s = subRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = r.right;
    if (left + s.width > vw - 8) left = r.left - s.width;
    left = Math.max(8, Math.min(left, vw - 8 - s.width));
    let top = r.top - 6;
    if (top + s.height > vh - 8) top = vh - 8 - s.height;
    top = Math.max(8, top);
    setSubPos({ top, left });
  }, [openSub]);

  const button = (
    <button
      type="button"
      role="menuitem"
      className={"menu-item" + (danger ? " danger" : "")}
      disabled={disabled}
      aria-haspopup={submenu ? "menu" : undefined}
      aria-expanded={submenu ? openSub : undefined}
      onClick={(e) => {
        if (submenu) {
          e.preventDefault();
          setOpenSub((o) => !o);
        } else {
          onClick?.();
        }
      }}
    >
      <span className="menu-item-icon">{iconNode ?? (icon ? <Icon g={icon} size={16} /> : null)}</span>
      <span className="menu-item-label">{label}</span>
      {shortcut && <span className="menu-item-shortcut">{shortcut}</span>}
      {checked && <Icon g={G.check} size={14} className="menu-item-check" />}
      {submenu && <Icon g={G.chevronRight} size={12} className="menu-item-sub-arrow" />}
    </button>
  );
  if (!submenu) return button;
  return (
    <div
      ref={wrapRef}
      className={"menu-item-wrap" + (openSub ? " open" : "")}
      onMouseEnter={() => {
        cancelClose();
        setOpenSub(true);
      }}
      onMouseLeave={scheduleClose}
    >
      {button}
      {openSub &&
        createPortal(
          <div
            ref={subRef}
            className="flyout menu-submenu"
            role="menu"
            style={{
              top: subPos?.top ?? -9999,
              left: subPos?.left ?? -9999,
              visibility: subPos ? "visible" : "hidden",
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
          >
            {submenu.map((it, i) => (
              <MenuItem key={i} {...it} />
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}

export function MenuSeparator() {
  return <div className="menu-sep" role="separator" />;
}
