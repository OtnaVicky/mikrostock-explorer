import { useEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { FolderIcon, G, Icon } from "../icons";
import type { TranslateFn } from "../i18n";

export interface TabInfo {
  id: string;
  title: string;
  pinned?: boolean;
  path?: string;
  count?: number;
}

interface Props {
  tabs: TabInfo[];
  activeId: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNew: () => void;
  onTabContextMenu?: (id: string, e: MouseEvent) => void;
  onTabMiddleClick?: (id: string) => void;
  /** Drag a tab out of the strip to open it in a new window. */
  onTearOff?: (id: string) => void;
  /** Drag a tab horizontally within the strip to reorder it. */
  onReorder?: (id: string, toIndex: number) => void;
  t: TranslateFn;
}

export function TitleBar({ tabs, activeId, onSelect, onClose, onNew, onTabContextMenu, onTabMiddleClick, onTearOff, onReorder, t }: Props) {
  const [maximized, setMaximized] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const [hoverTip, setHoverTip] = useState<{ tab: TabInfo; x: number; y: number } | null>(null);
  const api = window.winApi;

  useEffect(() => {
    const el = tabsRef.current?.querySelector(`[data-tabid="${activeId}"]`);
    el?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [activeId, tabs.length]);

  useEffect(() => {
    if (!api) return;
    api.isMaximized().then(setMaximized).catch(() => {});
    return api.onMaximizeChange((s) => setMaximized(s.maximized));
  }, [api]);

  /* Drag a tab out of the strip (downward or sideways) to tear it off into
     a new window; releasing inside the strip cancels. Pinned tabs stay. */
  const startTabDrag = (tab: TabInfo, e: ReactPointerEvent) => {
    if (e.button !== 0 || tab.pinned || !onTearOff) return;
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let ghost: HTMLDivElement | null = null;
    let tearPreview: HTMLDivElement | null = null;
    let tearSize: { w: number; h: number } | null = null;
    const prevUserSelect = document.body.style.userSelect;
    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 7) {
        dragging = true;
        window.clearTimeout(hoverTimer.current);
        setHoverTip(null);
        document.body.style.userSelect = "none";
        ghost = document.createElement("div");
        ghost.className = "tab-ghost";
        ghost.textContent = tab.title;
        document.body.appendChild(ghost);
      }
      if (ghost) {
        ghost.style.left = `${ev.clientX + 10}px`;
        ghost.style.top = `${ev.clientY + 12}px`;
      }
      // Window preview outline while hovering in the tear-off zone.
      const stripRect = tabsRef.current?.getBoundingClientRect();
      const inTearZone =
        !stripRect || ev.clientY > stripRect.bottom + 6 || ev.clientY < stripRect.top - 6;
      if (inTearZone) {
        if (!tearSize && api?.getWindowBounds) {
          api
            .getWindowBounds()
            .then((b) => {
              if (b) tearSize = { w: b.width, h: b.height };
            })
            .catch(() => {});
        }
        if (!tearPreview) {
          tearPreview = document.createElement("div");
          tearPreview.className = "tear-preview";
          document.body.appendChild(tearPreview);
        }
        const w = Math.min(tearSize?.w ?? 840, window.innerWidth - 16);
        const h = Math.min(tearSize?.h ?? 560, window.innerHeight - 64);
        tearPreview.style.width = `${w}px`;
        tearPreview.style.height = `${h}px`;
        tearPreview.style.left = `${Math.max(8, Math.min(ev.clientX - w / 2, window.innerWidth - w - 8))}px`;
        tearPreview.style.top = `${Math.max(44, Math.min(ev.clientY + 18, window.innerHeight - h - 8))}px`;
      } else if (tearPreview) {
        tearPreview.remove();
        tearPreview = null;
      }
      // Live-reorder while the pointer stays over the strip.
      const container = tabsRef.current;
      if (container && onReorder) {
        const rect = container.getBoundingClientRect();
        if (ev.clientY >= rect.top - 4 && ev.clientY <= rect.bottom + 4) {
          const els = [...container.querySelectorAll<HTMLElement>("[data-tabid]")];
          const curIdx = els.findIndex((el) => el.dataset.tabid === tab.id);
          let target = els.length - 1;
          for (let i = 0; i < els.length; i++) {
            const r = els[i].getBoundingClientRect();
            if (ev.clientX < r.left + r.width / 2) {
              target = i;
              break;
            }
          }
          if (target !== curIdx) onReorder(tab.id, target);
        }
      }
    };
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.style.userSelect = prevUserSelect;
      if (ghost) {
        ghost.remove();
        ghost = null;
      }
      if (tearPreview) {
        tearPreview.remove();
        tearPreview = null;
      }
      if (!dragging) return;
      const rect = tabsRef.current?.getBoundingClientRect();
      const outside = !rect || ev.clientY > rect.bottom + 6 || ev.clientY < rect.top - 6;
      if (outside) onTearOff(tab.id);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <header className="titlebar" onDoubleClick={() => api?.toggleMaximize()}>
      <div className="tabstrip">
        <div className="tabs" ref={tabsRef}>
          {tabs.map((tab) => (
            <div
              key={tab.id}
              data-tabid={tab.id}
              className={
                "tab" +
                (tab.id === activeId ? " active" : "") +
                (tab.pinned ? " pinned" : "")
              }
              onMouseDown={(e) => {
                if (e.button === 0) onSelect(tab.id);
                else if (e.button === 1) onTabMiddleClick?.(tab.id);
              }}
              onPointerDown={(e) => startTabDrag(tab, e)}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                hoverTimer.current = window.setTimeout(() => {
                  setHoverTip({ tab, x: rect.left, y: rect.bottom + 6 });
                }, 550);
              }}
              onMouseLeave={() => {
                window.clearTimeout(hoverTimer.current);
                setHoverTip(null);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                onTabContextMenu?.(tab.id, e);
              }}
              role="tab"
              aria-selected={tab.id === activeId}
            >
              <FolderIcon size={16} />
              <span className="tab-title">{tab.title}</span>
              {tab.pinned ? (
                <span className="tab-pin-icon" title="Tab disematkan">
                  <Icon g={G.pin} size={11} />
                </span>
              ) : (
                <button
                  type="button"
                  className="tab-close"
                  title={t("tab_close")}
                  tabIndex={-1}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose(tab.id);
                  }}
                >
                  <Icon g={G.close} size={10} />
                </button>
              )}
            </div>
          ))}
        </div>
        <button type="button" className="tab-add" title={t("tab_new")} onClick={onNew}>
          <Icon g={G.add} size={14} />
        </button>
      </div>

      {hoverTip && (
        <div
          className="tab-tooltip"
          style={{
            left: Math.min(hoverTip.x, window.innerWidth - 340),
            top: hoverTip.y,
          }}
        >
          <div className="tab-tooltip-title">{hoverTip.tab.title}</div>
          {hoverTip.tab.path && <div className="tab-tooltip-path">{hoverTip.tab.path}</div>}
          {hoverTip.tab.count != null && (
            <div className="tab-tooltip-meta">{hoverTip.tab.count} item</div>
          )}
        </div>
      )}

      <div className="caption">
        <button type="button" className="cap-btn" title="Minimize" onClick={() => api?.minimize()}>
          <Icon g={G.minimize} size={10} />
        </button>
        <button
          type="button"
          className="cap-btn"
          title={maximized ? "Restore" : "Maximize"}
          onClick={() => api?.toggleMaximize()}
        >
          <Icon g={maximized ? G.restore : G.maximize} size={10} />
        </button>
        <button type="button" className="cap-btn close" title="Close" onClick={() => api?.close()}>
          <Icon g={G.close} size={10} />
        </button>
      </div>
    </header>
  );
}
