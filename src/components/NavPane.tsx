import { useState, type DragEvent as ReactDragEvent, type ReactNode } from "react";
import { dirLoc, driveLabel, isDirLoc, isUnderPath, pathOfLoc, type DriveInfo } from "../fs";
import { DriveIcon, G, GoogleDriveIcon, Icon, OneDriveIcon, SpecialFolderIcon } from "../icons";
import type { TranslateFn } from "../i18n";

interface NavRowProps {
  icon: ReactNode;
  label: string;
  active?: boolean;
  depth?: number;
  dropHighlight?: boolean;
  onClick: () => void;
  onDragOver?: (e: ReactDragEvent) => void;
  onDragLeave?: () => void;
  onDrop?: (e: ReactDragEvent) => void;
}

function NavRow({ icon, label, active, depth = 0, dropHighlight, onClick, onDragOver, onDragLeave, onDrop }: NavRowProps) {
  return (
    <button
      type="button"
      className={"navrow" + (active ? " active" : "") + (dropHighlight ? " drop-target" : "")}
      style={{ paddingLeft: 12 + depth * 16 }}
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      title={label}
    >
      <span className="navrow-icon">{icon}</span>
      <span className="navrow-label">{label}</span>
    </button>
  );
}

interface Props {
  current: string;
  onNavigate: (key: string) => void;
  /** Translate a logical key ("Desktop", "OneDrive", …) to the real location. */
  resolveLoc: (key: string) => string;
  /** Real drives in Electron mode; null in browser/dummy mode. */
  drives: DriveInfo[] | null;
  /** Location key currently highlighted as a drop target (drag & drop). */
  dropLoc: string | null;
  onDragOverDest: (loc: string | null, e?: ReactDragEvent) => void;
  onDropDest: (loc: string | null, e: ReactDragEvent) => void;
  openTabs?: { id: string; title: string }[];
  activeTabId?: string | null;
  onSelectTab?: (id: string) => void;
  onCloseTab?: (id: string) => void;
  workspaces?: { name: string; locs: string[] }[];
  onApplyWorkspace?: (name: string) => void;
  onOpenWorkspaces?: () => void;
  t: TranslateFn;
}

export function NavPane({ current, onNavigate, resolveLoc, drives, dropLoc, onDragOverDest, onDropDest, openTabs, activeTabId, onSelectTab, onCloseTab, workspaces, onApplyWorkspace, onOpenWorkspaces, t }: Props) {
  const [onedriveOpen, setOnedriveOpen] = useState(true);
  const [pcOpen, setPcOpen] = useState(true);
  const [tabsOpen, setTabsOpen] = useState(true);
  const [wsOpen, setWsOpen] = useState(true);

  const locActive = (loc: string) => {
    if (isDirLoc(loc)) {
      const cp = pathOfLoc(current);
      const tp = pathOfLoc(loc);
      return !!cp && !!tp && isUnderPath(cp, tp);
    }
    return current === loc || current.startsWith(loc + "/");
  };
  const isActive = (key: string) => locActive(resolveLoc(key));

  const folderRow = (key: string, icon: ReactNode, label: string, depth = 0) => {
    const loc = resolveLoc(key);
    return (
      <NavRow
        key={`${key}-${depth}`}
        icon={icon}
        label={label}
        active={isActive(key)}
        depth={depth}
        dropHighlight={dropLoc === loc}
        onClick={() => onNavigate(loc)}
        onDragOver={(e) => onDragOverDest(loc, e)}
        onDragLeave={() => onDragOverDest(null)}
        onDrop={(e) => onDropDest(loc, e)}
      />
    );
  };

  return (
    <nav className="navpane" aria-label={t("nav_aria")}>
      <div className="nav-scroll">
        <NavRow icon={<Icon g={G.home} size={16} />} label={t("nav_home")} active={current === "Home"} onClick={() => onNavigate("Home")} />
        <NavRow
          icon={<Icon g={G.gallery} size={16} />}
          label={t("nav_gallery")}
          active={current === "Gallery"}
          onClick={() => onNavigate("Gallery")}
        />

        <div className="nav-group">
          <div className="nav-header">
            <button
              type="button"
              className={"nav-header-main" + (dropLoc === resolveLoc("OneDrive") ? " drop-target" : "")}
              onClick={() => onNavigate(resolveLoc("OneDrive"))}
              onDragOver={(e) => onDragOverDest(resolveLoc("OneDrive"), e)}
              onDragLeave={() => onDragOverDest(null)}
              onDrop={(e) => onDropDest(resolveLoc("OneDrive"), e)}
            >
              <OneDriveIcon size={16} />
              <span>OneDrive</span>
            </button>
            <button
              type="button"
              className="nav-header-toggle"
              title={onedriveOpen ? t("nav_collapse") : t("nav_expand")}
              onClick={() => setOnedriveOpen((o) => !o)}
            >
              <Icon g={G.chevronDown} size={10} className={"nav-header-chevron" + (onedriveOpen ? "" : " closed")} />
            </button>
          </div>
          {onedriveOpen && folderRow("OneDrive", <OneDriveIcon size={16} />, "OneDrive - Personal", 1)}
        </div>

        <div className="nav-group">
          {folderRow("Desktop", <SpecialFolderIcon kind="desktop" size={16} />, "Desktop")}
          {folderRow("Downloads", <SpecialFolderIcon kind="downloads" size={16} />, t("nav_downloads"))}
          {folderRow("Documents", <SpecialFolderIcon kind="documents" size={16} />, t("nav_documents"))}
          {folderRow("Pictures", <SpecialFolderIcon kind="pictures" size={16} />, t("nav_pictures"))}
          {folderRow("Music", <SpecialFolderIcon kind="music" size={16} />, t("nav_music"))}
          {folderRow("Videos", <SpecialFolderIcon kind="videos" size={16} />, t("nav_videos"))}
        </div>

        <div className="nav-group">
          <div className="nav-header">
            <button type="button" className="nav-header-main" onClick={() => onNavigate("This PC")}>
              <Icon g={G.pc} size={14} className="nav-header-icon" />
              <span>{t("nav_thisPC")}</span>
            </button>
            <button
              type="button"
              className="nav-header-toggle"
              title={pcOpen ? t("nav_collapse") : t("nav_expand")}
              onClick={() => setPcOpen((o) => !o)}
            >
              <Icon g={G.chevronDown} size={10} className={"nav-header-chevron" + (pcOpen ? "" : " closed")} />
            </button>
          </div>
          {pcOpen && (
            <>
              {folderRow("Desktop", <SpecialFolderIcon kind="desktop" size={16} />, "Desktop", 1)}
              {folderRow("Documents", <SpecialFolderIcon kind="documents" size={16} />, t("nav_documents"), 1)}
              {folderRow("Downloads", <SpecialFolderIcon kind="downloads" size={16} />, t("nav_downloads"), 1)}
              {folderRow("Music", <SpecialFolderIcon kind="music" size={16} />, t("nav_music"), 1)}
              {folderRow("Pictures", <SpecialFolderIcon kind="pictures" size={16} />, t("nav_pictures"), 1)}
              {folderRow("Videos", <SpecialFolderIcon kind="videos" size={16} />, t("nav_videos"), 1)}
              {drives ? (
                drives.map((d) => (
                  <NavRow
                    key={d.letter}
                    icon={
                      /google drive/i.test(d.label) ? (
                        <GoogleDriveIcon size={16} />
                      ) : (
                        <DriveIcon size={16} />
                      )
                    }
                    label={driveLabel(d)}
                    active={locActive(dirLoc(d.path))}
                    depth={1}
                    dropHighlight={dropLoc === dirLoc(d.path)}
                    onClick={() => onNavigate(dirLoc(d.path))}
                    onDragOver={(e) => onDragOverDest(dirLoc(d.path), e)}
                    onDragLeave={() => onDragOverDest(null)}
                    onDrop={(e) => onDropDest(dirLoc(d.path), e)}
                  />
                ))
              ) : (
                <>
                  <NavRow
                    icon={<DriveIcon size={16} />}
                    label={t("nav_localDisk")}
                    active={isActive("C:")}
                    depth={1}
                    onClick={() => onNavigate("C:")}
                  />
                  <NavRow
                    icon={<DriveIcon size={16} />}
                    label="Data (D:)"
                    active={isActive("D:")}
                    depth={1}
                    onClick={() => onNavigate("D:")}
                  />
                </>
              )}
            </>
          )}
        </div>

        <NavRow
          icon={<SpecialFolderIcon kind="recycle" size={16} />}
          label={t("nav_recycle")}
          active={current === "RecycleBin"}
          onClick={() => onNavigate("RecycleBin")}
        />

        <NavRow
          icon={<Icon g={G.folderOpen} size={16} />}
          label={t("nav_shelf")}
          active={current === "Shelf"}
          onClick={() => onNavigate("Shelf")}
        />

        <NavRow
          icon={<SpecialFolderIcon kind="network" size={16} />}
          label={t("nav_network")}
          active={current === "Network"}
          onClick={() => onNavigate("Network")}
        />

        <NavRow
          icon={<Icon g={G.search} size={16} />}
          label={t("search_global")}
          active={current === "GlobalSearch"}
          onClick={() => onNavigate("GlobalSearch")}
        />
        {(openTabs?.length ?? 0) > 0 && (
          <div className="nav-group">
            <div className="nav-header">
              <button type="button" className="nav-header-main" onClick={() => setTabsOpen((o) => !o)}>
                <Icon g={G.folderOpen} size={16} />
                <span>{t("nav_openTabs")}</span>
              </button>
              <button type="button" className="nav-header-toggle" onClick={() => setTabsOpen((o) => !o)} aria-label={t("nav_openTabs")}>
                <Icon g={G.chevronDown} size={10} className={"nav-header-chevron" + (tabsOpen ? "" : " closed")} />
              </button>
            </div>
            {tabsOpen &&
              openTabs!.map((tab) => (
                <div
                  key={tab.id}
                  className={"navtab-row" + (tab.id === activeTabId ? " active" : "")}
                  onClick={() => onSelectTab?.(tab.id)}
                >
                  <Icon g={G.folderOpen} size={13} />
                  <span className="navtab-title">{tab.title}</span>
                  <button
                    type="button"
                    className="navtab-close"
                    title={t("close")}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab?.(tab.id);
                    }}
                  >
                    <Icon g={G.close} size={11} />
                  </button>
                </div>
              ))}
          </div>
        )}

        {(workspaces?.length ?? 0) > 0 && (
          <div className="nav-group">
            <div className="nav-header">
              <button type="button" className="nav-header-main" onClick={() => setWsOpen((o) => !o)}>
                <Icon g={G.folderOpen} size={16} />
                <span>{t("ws_title")}</span>
              </button>
              <button type="button" className="nav-header-toggle" title={t("ws_title")} onClick={() => onOpenWorkspaces?.()}>
                <Icon g={G.add} size={12} />
              </button>
            </div>
            {wsOpen &&
              workspaces!.map((ws) => (
                <NavRow
                  key={ws.name}
                  icon={<Icon g={G.folderOpen} size={16} />}
                  label={ws.name}
                  onClick={() => onApplyWorkspace?.(ws.name)}
                />
              ))}
          </div>
        )}
      </div>
    </nav>
  );
}
