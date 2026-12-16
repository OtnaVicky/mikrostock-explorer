import { useState, type DragEvent as ReactDragEvent, type ReactNode } from "react";
import { dirLoc, driveLabel, isDirLoc, isUnderPath, pathOfLoc, type DriveInfo } from "../fs";
import { DriveIcon, G, GoogleDriveIcon, Icon, MSym, OneDriveIcon, SpecialFolderIcon } from "../icons";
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

function DriveRow({
  drive,
  active,
  depth = 1,
  dropHighlight,
  onClick,
  onDragOver,
  onDragLeave,
  onDrop,
}: {
  drive: DriveInfo;
  active?: boolean;
  depth?: number;
  dropHighlight?: boolean;
  onClick: () => void;
  onDragOver?: (e: ReactDragEvent) => void;
  onDragLeave?: () => void;
  onDrop?: (e: ReactDragEvent) => void;
}) {
  const usedPct = drive.total > 0 ? Math.max(2, Math.min(100, ((drive.total - drive.free) / drive.total) * 100)) : 0;
  const isGoogle = /google drive/i.test(drive.label || "");
  return (
    <button
      type="button"
      className={"navrow drive-row" + (active ? " active" : "") + (dropHighlight ? " drop-target" : "")}
      style={{ paddingLeft: 12 + depth * 16 }}
      title={drive.label}
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <span className="navrow-icon">{isGoogle ? <GoogleDriveIcon size={16} /> : <DriveIcon size={16} />}</span>
      <span className="drive-row-main">
        <span className="navrow-label">{driveLabel(drive)}</span>
        <span className="drive-bar">
          <span className="drive-bar-fill" style={{ width: `${usedPct}%` }} />
        </span>
      </span>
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
  tags?: { id: string; name: string; color: string; icon: string; count: number }[];
  onOpenTag?: (id: string) => void;
  onOpenSettings?: () => void;
  t: TranslateFn;
}

export function NavPane({ current, onNavigate, resolveLoc, drives, dropLoc, onDragOverDest, onDropDest, openTabs, activeTabId, onSelectTab, onCloseTab, workspaces, onApplyWorkspace, onOpenWorkspaces, tags, onOpenTag, onOpenSettings, t }: Props) {
  const [pcOpen, setPcOpen] = useState(true);
  const googleDrive = drives?.find((d) => /google drive/i.test(d.label || "")) ?? null;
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
        <div className="nav-group">
          <div className="nav-header">
            <span className="nav-header-main nav-header-static">
              <OneDriveIcon size={16} />
              <span>{t("nav_cloud")}</span>
            </span>
          </div>
          {folderRow("OneDrive", <OneDriveIcon size={16} />, "OneDrive")}
          {googleDrive && (
            <NavRow
              icon={<GoogleDriveIcon size={16} />}
              label="Google Drive"
              active={current === dirLoc(googleDrive.path)}
              onClick={() => onNavigate(dirLoc(googleDrive.path))}
            />
          )}
        </div>

        <div className="nav-group">
          <div className="nav-header">
            <span className="nav-header-main nav-header-static">
              <Icon g={G.pin} size={14} />
              <span>{t("nav_pinned")}</span>
            </span>
          </div>
          {folderRow("Desktop", <SpecialFolderIcon kind="desktop" size={16} />, "Desktop")}
          {folderRow("Downloads", <SpecialFolderIcon kind="downloads" size={16} />, t("nav_downloads"))}
          {folderRow("Documents", <SpecialFolderIcon kind="documents" size={16} />, t("nav_documents"))}
          {folderRow("Pictures", <SpecialFolderIcon kind="pictures" size={16} />, t("nav_pictures"))}
          {folderRow("Music", <SpecialFolderIcon kind="music" size={16} />, t("nav_music"))}
          {folderRow("Videos", <SpecialFolderIcon kind="videos" size={16} />, t("nav_videos"))}
        <NavRow
          icon={<Icon g={G.gallery} size={16} />}
          label={t("nav_gallery")}
          active={current === "Gallery"}
          onClick={() => onNavigate("Gallery")}
        />
        </div>

        <div className="nav-group">
          <div className="nav-header">
            <span className="nav-header-main nav-header-static">
              <Icon g={G.folderOpen} size={14} />
              <span>{t("nav_kinds")}</span>
            </span>
          </div>
          <NavRow icon={<SpecialFolderIcon kind="pictures" size={16} />} label={t("kind_pictures")} active={current === "KindPictures"} onClick={() => onNavigate("KindPictures")} />
          <NavRow icon={<SpecialFolderIcon kind="documents" size={16} />} label={t("kind_documents")} active={current === "KindDocuments"} onClick={() => onNavigate("KindDocuments")} />
          <NavRow icon={<SpecialFolderIcon kind="videos" size={16} />} label={t("kind_videos")} active={current === "KindVideos"} onClick={() => onNavigate("KindVideos")} />
          <NavRow icon={<SpecialFolderIcon kind="music" size={16} />} label={t("kind_music")} active={current === "KindMusic"} onClick={() => onNavigate("KindMusic")} />
          <NavRow icon={<Icon g={G.folderOpen} size={16} />} label={t("kind_archives")} active={current === "KindArchives"} onClick={() => onNavigate("KindArchives")} />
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
              {drives ? (
                drives.map((d) => (
                  <DriveRow
                    key={d.letter}
                    drive={d}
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

        {(tags?.length ?? 0) > 0 && (
          <div className="nav-group">
            <div className="nav-header">
              <span className="nav-header-main nav-header-static">
                <MSym name="sell" size={14} />
                <span>{t("pane_tag")}</span>
              </span>
            </div>
            {tags!.map((tg) => (
              <NavRow
                key={tg.id}
                icon={<MSym name={tg.icon} size={15} fill style={{ color: tg.color }} />}
                label={tg.count > 0 ? `${tg.name} (${tg.count})` : tg.name}
                active={current === `tag:${tg.id}`}
                onClick={() => onOpenTag?.(tg.id)}
              />
            ))}
          </div>
        )}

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
      <div className="nav-footer">
        <NavRow icon={<MSym name="tune" size={16} />} label={t("options")} onClick={() => onOpenSettings?.()} />
      </div>
    </nav>
  );
}
