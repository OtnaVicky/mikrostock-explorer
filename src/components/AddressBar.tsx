import { Fragment, useEffect, useLayoutEffect, useRef, useState, type DragEvent as ReactDragEvent } from "react";
import { resolvePath, type Crumb } from "../data";
import { isDirLoc, pathOfLoc, zipLocParts } from "../fs";
import type { TranslateFn } from "../i18n";
import { G, Icon } from "../icons";

interface Props {
  crumbs: Crumb[];
  canBack: boolean;
  canForward: boolean;
  canUp: boolean;
  onBack: () => void;
  onForward: () => void;
  onUp: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  onNavigate: (key: string) => void;
  /** Try to navigate from free-typed text (real paths / friendly names). */
  onNavigateText?: (value: string) => Promise<boolean>;
  /** Location key highlighted as drag&drop target. */
  dropLoc?: string | null;
  onDragOverDest?: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest?: (loc: string | null, e: ReactDragEvent) => void;
  /** Back-button history entries (latest first). */
  history?: { title: string; index: number }[];
  onJumpHistory?: (index: number) => void;
  /** Increment to move focus into the search box (Ctrl+F). */
  searchFocusSignal?: number;
  search: string;
  onSearch: (q: string) => void;
  focusSignal: number;
  onInvalidPath: (value: string) => void;
  t: TranslateFn;
}

function loadSearchHistory(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem("mse-search-history") || "[]");
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string").slice(0, 12) : [];
  } catch {
    return [];
  }
}

/** Strip surrounding quotes from a pasted "Copy as path" value. */
function stripOuterQuotes(v: string): string {
  return v.trim().replace(/^"(.*)"$/, "$1");
}

/** Real editable path for the current location (falls back to crumb labels). */
function editablePathText(crumbs: Crumb[]): string {
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const k = crumbs[i].key;
    if (k && isDirLoc(k)) {
      const p = pathOfLoc(k);
      if (p) return p;
    }
  }
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const k = crumbs[i].key;
    const zp = k ? zipLocParts(k) : null;
    if (zp) return zp.inner ? `${zp.zipPath}\\${zp.inner.replace(/\//g, "\\")}` : zp.zipPath;
  }
  return crumbs.map((c) => c.label).join(" > ");
}

export function AddressBar({
  crumbs,
  canBack,
  canForward,
  canUp,
  onBack,
  onForward,
  onUp,
  onRefresh,
  refreshing,
  onNavigate,
  onNavigateText,
  dropLoc,
  onDragOverDest,
  onDropDest,
  history,
  onJumpHistory,
  searchFocusSignal,
  search,
  onSearch,
  focusSignal,
  onInvalidPath,
  t,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [histOpen, setHistOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  /* Search history + suggestions dropdown */
  const [searchHistory, setSearchHistory] = useState<string[]>(loadSearchHistory);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestIdx, setSuggestIdx] = useState(-1);

  const recordSearch = (raw: string) => {
    const q = raw.trim();
    if (q.length < 2) return;
    setSearchHistory((prev) => {
      const next = [q, ...prev.filter((h) => h.toLowerCase() !== q.toLowerCase())].slice(0, 12);
      try {
        localStorage.setItem("mse-search-history", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) return;
    const t = window.setTimeout(() => recordSearch(q), 2000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    setSuggestIdx(-1);
  }, [search]);

  const suggestions = (
    search.trim()
      ? searchHistory.filter((h) => h.toLowerCase().includes(search.trim().toLowerCase()))
      : searchHistory
  ).slice(0, 8);

  /* Breadcrumb overflow: collapse middle segments behind a » button
     when the path does not fit the address bar width. */
  const boxRef = useRef<HTMLDivElement>(null);
  const wrapRefs = useRef<Array<HTMLElement | null>>([]);
  const widthsRef = useRef<Map<string, number>>(new Map());
  const [hiddenIdx, setHiddenIdx] = useState<number[]>([]);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const crumbsKey = crumbs.map((c) => c.key ?? c.label).join("|");
  const lastKeyRef = useRef(crumbsKey);

  const measure = () => {
    const box = boxRef.current;
    if (!box || editing) return;
    if (lastKeyRef.current !== crumbsKey) {
      lastKeyRef.current = crumbsKey;
      setOverflowOpen(false);
    }
    const keyOf = (c: Crumb) => c.key ?? c.label;
    const widths = crumbs.map((c, i) => {
      const el = wrapRefs.current[i];
      const w = el ? el.offsetWidth : 0;
      if (w > 0) widthsRef.current.set(keyOf(c), w);
      return w > 0 ? w : widthsRef.current.get(keyOf(c)) ?? 0;
    });
    if (widths.some((w) => w === 0)) {
      // Some segments are display:none without cached widths (new path):
      // show everything once so the next measurement sees real widths.
      if (hiddenIdx.length) setHiddenIdx([]);
      return;
    }
    const avail = box.clientWidth - 38; // right padding + edit button
    const total = widths.reduce((a, b) => a + b, 0);
    let next: number[] = [];
    if (total > avail && crumbs.length > 2) {
      const btnW = 36;
      let budget = avail - btnW;
      let used = widths[0];
      const keep = new Set<number>([0]);
      for (let i = crumbs.length - 1; i >= 1; i--) {
        if (used + widths[i] <= budget) {
          keep.add(i);
          used += widths[i];
        } else break;
      }
      next = crumbs.map((_, i) => i).filter((i) => !keep.has(i));
    }
    setHiddenIdx((prev) =>
      prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next,
    );
  };
  const measureRef = useRef(measure);
  measureRef.current = measure;

  useLayoutEffect(() => {
    measure();
  }, [crumbsKey, editing, hiddenIdx]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(() => measureRef.current());
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const currentPathText = editablePathText(crumbs);

  const beginEdit = () => {
    setValue(editablePathText(crumbs));
    setEditing(true);
  };

  useEffect(() => {
    if (focusSignal > 0) beginEdit();
  }, [focusSignal]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  useEffect(() => {
    if (searchFocusSignal && searchFocusSignal > 0) {
      searchRef.current?.focus();
      searchRef.current?.select();
    }
  }, [searchFocusSignal]);

  const commit = async () => {
    const raw = stripOuterQuotes(value);
    if (!raw || raw === currentPathText || raw === crumbs.map((c) => c.label).join(" > ")) {
      setEditing(false);
      return;
    }
    const key = resolvePath(raw);
    if (key) {
      onNavigate(key);
      setEditing(false);
      return;
    }
    if (onNavigateText && (await onNavigateText(raw).catch(() => false))) {
      setEditing(false);
      return;
    }
    onInvalidPath(raw);
  };

  return (
    <div className="addressbar">
      <div className="navbtns">
        <button
          type="button"
          className="navbtn"
          title={t("nav_back")}
          disabled={!canBack}
          onClick={onBack}
          onContextMenu={(e) => {
            e.preventDefault();
            if (history?.length) setHistOpen(true);
          }}
        >
          <Icon g={G.back} size={16} />
        </button>
        {histOpen && history && (
          <>
            <div className="history-scrim" onMouseDown={() => setHistOpen(false)} />
            <div className="history-menu flyout" role="menu">
              {history.map((h) => (
                <button
                  key={h.index}
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    onJumpHistory?.(h.index);
                    setHistOpen(false);
                  }}
                >
                  <span className="menu-item-icon">
                    <Icon g={G.folderOpen} size={14} />
                  </span>
                  <span className="menu-item-label">{h.title}</span>
                </button>
              ))}
            </div>
          </>
        )}
        <button type="button" className="navbtn" title={t("nav_forward")} disabled={!canForward} onClick={onForward}>
          <Icon g={G.forward} size={16} />
        </button>
        <button type="button" className="navbtn" title={t("nav_up")} disabled={!canUp} onClick={onUp}>
          <Icon g={G.up} size={16} />
        </button>
        <button
          type="button"
          className={"navbtn" + (refreshing ? " spinning" : "")}
          title={t("nav_refresh")}
          onClick={onRefresh}
        >
          <Icon g={G.refresh} size={16} />
        </button>
      </div>

      <div className="crumb-box">
        <div
          ref={boxRef}
          className={"breadcrumb" + (editing ? " editing" : "")}
          title={t("addr_editTitle")}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) beginEdit();
          }}
        >
          {editing ? (
            <input
              ref={inputRef}
              className="address-input"
              value={value}
              spellCheck={false}
              placeholder={t("addr_placeholder")}
              title={t("addr_inputTitle")}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void commit();
                if (e.key === "Escape") setEditing(false);
              }}
              onBlur={() => setEditing(false)}
            />
          ) : (
            crumbs.map((crumb, i) => (
              <Fragment key={(crumb.key ?? crumb.label) + i}>
                <span
                  className="crumb-wrap"
                  ref={(el) => {
                    wrapRefs.current[i] = el;
                  }}
                  style={hiddenIdx.includes(i) ? { display: "none" } : undefined}
                >
                  {i > 0 && <Icon g={G.chevronRight} size={10} className="crumb-sep" />}
                  <button
                    type="button"
                    className={
                      "crumb" +
                      (i === crumbs.length - 1 ? " current" : "") +
                      (dropLoc && dropLoc === crumb.key ? " drop-target" : "")
                    }
                    title={
                      i === crumbs.length - 1 ? `${currentPathText} — ${t("addr_editPath")}` : crumb.label === "PC Ini" ? t("nav_thisPC") : crumb.label
                    }
                    onClick={() => {
                      if (i === crumbs.length - 1) beginEdit();
                      else if (crumb.key) onNavigate(crumb.key);
                    }}
                    onDragOver={
                      crumb.key && isDirLoc(crumb.key) && onDragOverDest
                        ? (e) => onDragOverDest(crumb.key!, e)
                        : undefined
                    }
                    onDragLeave={
                      crumb.key && isDirLoc(crumb.key) && onDragOverDest
                        ? () => onDragOverDest(null)
                        : undefined
                    }
                    onDrop={
                      crumb.key && isDirLoc(crumb.key) && onDropDest
                        ? (e) => onDropDest(crumb.key!, e)
                        : undefined
                    }
                  >
                    {i === 0 && <Icon g={crumb.key === "Home" ? G.home : G.pc} size={14} className="crumb-icon" />}
                    <span>{crumb.label === "PC Ini" ? t("nav_thisPC") : crumb.label}</span>
                  </button>
                </span>
                {i === 0 && hiddenIdx.length > 0 && (
                  <button
                    type="button"
                    className="crumb crumb-overflow-btn"
                    title={t("addr_parentFolders")}
                    onClick={() => setOverflowOpen((o) => !o)}
                  >
                    <Icon g={G.chevronRight} size={10} />
                    <Icon g={G.chevronRight} size={10} className="crumb-overflow-second" />
                  </button>
                )}
              </Fragment>
            ))
          )}
        </div>
        {!editing && (
          <button
            type="button"
            className="crumb-edit-btn"
            title={t("addr_editPath")}
            aria-label={t("addr_editAria")}
            onClick={beginEdit}
          >
            <Icon g={G.rename} size={12} />
          </button>
        )}
        {overflowOpen && hiddenIdx.length > 0 && (
          <>
            <div className="history-scrim" onMouseDown={() => setOverflowOpen(false)} />
            <div className="history-menu crumb-overflow-menu flyout" role="menu">
              {hiddenIdx.map((i) => {
                const c = crumbs[i];
                if (!c) return null;
                return (
                  <button
                    key={i}
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      if (c.key) onNavigate(c.key);
                      setOverflowOpen(false);
                    }}
                  >
                    <span className="menu-item-icon">
                      <Icon g={G.folderOpen} size={14} />
                    </span>
                    <span className="menu-item-label">{c.label === "PC Ini" ? t("nav_thisPC") : c.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="searchbox">
        <Icon g={G.search} size={13} className="search-icon" />
        <input
          ref={searchRef}
          value={search}
          placeholder={t("search_placeholder")}
          spellCheck={false}
          title={t("search_title")}
          onChange={(e) => onSearch(e.target.value)}
          onFocus={() => {
            if (searchHistory.length) setSuggestOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && suggestOpen && suggestions.length) {
              e.preventDefault();
              setSuggestIdx((i) => Math.min(i + 1, suggestions.length - 1));
            } else if (e.key === "ArrowUp" && suggestOpen && suggestions.length) {
              e.preventDefault();
              setSuggestIdx((i) => Math.max(i - 1, -1));
            } else if (e.key === "Enter") {
              if (suggestOpen && suggestIdx >= 0 && suggestions[suggestIdx]) {
                onSearch(suggestions[suggestIdx]);
              } else {
                recordSearch(search);
              }
              setSuggestOpen(false);
            } else if (e.key === "Escape") {
              setSuggestOpen(false);
              onSearch("");
              (e.target as HTMLInputElement).blur();
            }
          }}
          aria-label={t("search_aria")}
        />
        {search && (
          <button type="button" className="search-clear" title={t("cmd_delete")} onClick={() => onSearch("")}>
            <Icon g={G.close} size={10} />
          </button>
        )}
        {suggestOpen && suggestions.length > 0 && (
          <>
            <div className="history-scrim" onMouseDown={() => setSuggestOpen(false)} />
            <div className="history-menu search-suggest-menu flyout" role="listbox" aria-label={t("search_suggestions")}>
              <div className="search-suggest-head">
                <span>{t("search_history")}</span>
                <button
                  type="button"
                  className="search-suggest-clear"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setSearchHistory([]);
                    try {
                      localStorage.removeItem("mse-search-history");
                    } catch {}
                    setSuggestOpen(false);
                  }}
                >
                  {t("search_clearHistory")}
                </button>
              </div>
              {suggestions.map((s, i) => (
                <button
                  key={s}
                  type="button"
                  role="option"
                  aria-selected={i === suggestIdx}
                  className={"menu-item" + (i === suggestIdx ? " highlighted" : "")}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onSearch(s);
                    setSuggestOpen(false);
                    searchRef.current?.focus();
                  }}
                >
                  <span className="menu-item-icon">
                    <Icon g={G.search} size={13} />
                  </span>
                  <span className="menu-item-label">{s}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
