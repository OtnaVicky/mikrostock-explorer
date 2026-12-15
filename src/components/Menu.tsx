import { useEffect, useRef, useState, type ReactNode } from "react";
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
        <div className={"flyout" + (align === "right" ? " align-right" : "")} role="menu">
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
      className={"menu-item-wrap" + (openSub ? " open" : "")}
      onMouseEnter={() => setOpenSub(true)}
      onMouseLeave={() => setOpenSub(false)}
    >
      {button}
      <div className="flyout menu-submenu" role="menu">
        {submenu.map((it, i) => (
          <MenuItem key={i} {...it} />
        ))}
      </div>
    </div>
  );
}

export function MenuSeparator() {
  return <div className="menu-sep" role="separator" />;
}
