import { useEffect, useRef, useState, type MouseEvent } from "react";
import { FolderIcon, G, Icon } from "../icons";

export interface TabInfo {
  id: string;
  title: string;
  pinned?: boolean;
}

interface Props {
  tabs: TabInfo[];
  activeId: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNew: () => void;
  onTabContextMenu?: (id: string, e: MouseEvent) => void;
  onTabMiddleClick?: (id: string) => void;
}

export function TitleBar({ tabs, activeId, onSelect, onClose, onNew, onTabContextMenu, onTabMiddleClick }: Props) {
  const [maximized, setMaximized] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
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
                  title="Tutup tab"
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
        <button type="button" className="tab-add" title="Tab baru" onClick={onNew}>
          <Icon g={G.add} size={14} />
        </button>
      </div>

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
