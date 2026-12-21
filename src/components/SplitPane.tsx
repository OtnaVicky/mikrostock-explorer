import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { getView, type FsItem } from "../data";
import { dirLoc, fetchDir, pathOfLoc, samePath } from "../fs";
import { G, Icon } from "../icons";
import type { ItemMeta, TagDef } from "../meta";
import type { GroupBy, SortKey, ViewMode } from "../types";
import type { MsgKey, TranslateFn } from "../i18n";
import { DetailsList, IconView, TilesList } from "./Content";

interface SplitPaneProps {
  loc: string;
  view: ViewMode;
  sortKey: SortKey;
  sortDir: 1 | -1;
  groupBy: GroupBy;
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  hideExtensions?: boolean;
  showHidden?: boolean;
  sync: boolean;
  fallbackPath: string | null;
  onNavigate: (loc: string) => void;
  onOpen: (item: FsItem) => void;
  onContext: (e: MouseEvent, item?: FsItem) => void;
  onSortChange: (key: SortKey) => void;
  onToggleSync: () => void;
  onCloseSplit: () => void;
  onViewChange: (v: ViewMode) => void;
  style?: CSSProperties;
  tr: TranslateFn;
}

export function SplitPane({
  loc,
  view,
  sortKey,
  sortDir,
  groupBy,
  tags,
  metaOf,
  hideExtensions,
  showHidden,
  sync,
  fallbackPath,
  onNavigate,
  onOpen,
  onContext,
  onSortChange,
  onToggleSync,
  onCloseSplit,
  onViewChange,
  style,
  tr,
}: SplitPaneProps) {
  const [items, setItems] = useState<FsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [focusId, setFocusId] = useState<string | null>(null);
  const anchorRef = useRef<string | null>(null);

  const curPath = pathOfLoc(loc) ?? fallbackPath;

  useEffect(() => {
    let cancelled = false;
    if (!curPath) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchDir(curPath, !!showHidden)
      .then((it) => {
        if (!cancelled) {
          setItems(it);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [curPath, showHidden]);

  const prevLocRef = useRef<string | null>(null);
  useEffect(() => {
    setSelected(new Set());
    setFocusId(null);
    anchorRef.current = null;
    // Keep the folder we just left selected when going up one level.
    if (prevLocRef.current && pathOfLoc(prevLocRef.current) && pathOfLoc(loc) === parentPathOf(prevLocRef.current)) {
      const gone = pathOfLoc(prevLocRef.current)!;
      const retry = () => {
        const m = items.find((it) => it.absPath !== undefined && samePath(it.absPath, gone));
        if (m) {
          setSelected(new Set([m.id]));
          setFocusId(m.id);
          anchorRef.current = m.id;
          requestAnimationFrame(() => {
            document
              .querySelector<HTMLElement>(`[data-item-id="${CSS.escape(m.id)}"]`)
              ?.scrollIntoView({ block: "nearest" });
          });
          return true;
        }
        return false;
      };
      retry();
      if (!retry()) window.setTimeout(retry, 400);
    }
    prevLocRef.current = loc;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc]);

  function parentPathOf(p: string): string {
    return p.replace(/[\\/]+$/, "").split(/[\\/]/).slice(0, -1).join("\\");
  }

  const sorted = useMemo(() => {
    const arr = [...items];
    arr.sort((a, b) => {
      let r = 0;
      if (sortKey === "name") r = a.name.localeCompare(b.name);
      else if (sortKey === "date") r = (a.ts || 0) - (b.ts || 0);
      else if (sortKey === "type") r = (a.ext || "").localeCompare(b.ext || "") || a.name.localeCompare(b.name);
      else if (sortKey === "size") r = (a.bytes || 0) - (b.bytes || 0);
      return r * sortDir;
    });
    return arr;
  }, [items, sortKey, sortDir]);

  const select = (item: FsItem, e: MouseEvent) => {
    setFocusId(item.id);
    const idx = sorted.findIndex((i) => i.id === item.id);
    if (e.shiftKey && anchorRef.current != null) {
      const a = sorted.findIndex((i) => i.id === anchorRef.current);
      if (a >= 0 && idx >= 0) {
        const s = Math.min(a, idx);
        const en = Math.max(a, idx);
        setSelected(new Set(sorted.slice(s, en + 1).map((i) => i.id)));
        return;
      }
    }
    if (e.ctrlKey || e.metaKey) {
      setSelected((prev) => {
        const n = new Set(prev);
        if (n.has(item.id)) n.delete(item.id);
        else n.add(item.id);
        return n;
      });
      anchorRef.current = item.id;
    } else {
      setSelected(new Set([item.id]));
      anchorRef.current = item.id;
    }
  };

  const open = (item: FsItem) => {
    if (item.kind === "folder" && item.absPath) onNavigate(dirLoc(item.absPath));
    else onOpen(item);
  };

  const cycleView = () => {
    const order: ViewMode[] = ["medium", "large", "xlarge", "small", "list", "tiles", "details"];
    const next = order[(order.indexOf(view) + 1) % order.length] ?? "medium";
    onViewChange(next);
  };

  const crumbs = getView(loc).crumbs;
  const parentPath = curPath ? curPath.replace(/[\\/]+$/, "").split(/[\\/]/).slice(0, -1).join("\\") : "";
  const emptyText = tr("empty_folder");

  return (
    <div className="split-pane" style={style}>
      <div className="split-head">
        {parentPath && parentPath !== curPath && (
          <button
            type="button"
            className="mini-btn"
            title={tr("nav_up")}
            onClick={() => onNavigate(dirLoc(parentPath))}
          >
            <Icon g={G.up} size={13} />
          </button>
        )}
        <div className="split-crumbs">
          {crumbs.map((c, i) => (
            <button
              key={i}
              type="button"
              className="split-crumb"
              onClick={() => c.key && onNavigate(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="split-spacer" />
        <button
          type="button"
          className="mini-btn split-view-btn"
          title={tr(`view_${view}` as MsgKey)}
          onClick={cycleView}
        >
          <Icon g={G.view} size={13} />
        </button>
        <button
          type="button"
          className={"dialog-btn split-sync-btn" + (sync ? " active" : "")}
          title={tr("split_sync")}
          aria-pressed={sync}
          onClick={onToggleSync}
        >
          {tr("split_sync")}
        </button>
        <button type="button" className="mini-btn" title={tr("close")} onClick={onCloseSplit}>
          <Icon g={G.close} size={13} />
        </button>
      </div>
      <div className="split-body">
        {loading ? (
          <div className="empty-state">
            <p>{tr("dlg_loading")}</p>
          </div>
        ) : view === "details" ? (
          <DetailsList
            items={sorted}
            selected={selected}
            sortKey={sortKey}
            sortDir={sortDir}
            tags={tags}
            metaOf={metaOf}
            hideExtensions={hideExtensions}
            focusId={focusId}
            groupBy={groupBy}
            onSort={onSortChange}
            onSelect={select}
            onOpen={open}
            onContext={onContext}
            emptyText={emptyText}
            tr={tr}
          />
        ) : view === "tiles" || view === "list" ? (
          <TilesList
            items={sorted}
            selected={selected}
            tags={tags}
            metaOf={metaOf}
            hideExtensions={hideExtensions}
            focusId={focusId}
            groupBy={groupBy}
            onSelect={select}
            onOpen={open}
            onContext={onContext}
            emptyText={emptyText}
          />
        ) : (
          <IconView
            items={sorted}
            viewKind="folder"
            mode={view === "content" ? "medium" : view}
            groupBy={groupBy}
            selected={selected}
            tags={tags}
            metaOf={metaOf}
            hideExtensions={hideExtensions}
            focusId={focusId}
            emptyText={emptyText}
            onSelect={select}
            onOpen={open}
            onContext={onContext}
          />
        )}
      </div>
    </div>
  );
}
