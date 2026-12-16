import { G, Icon, MSym } from "../icons";
import { LABELS, type TagDef } from "../meta";
import type { GroupBy, SortKey, Theme, ViewMode } from "../types";
import { LabelBadge } from "./Chip";
import { MenuButton, MenuItem, MenuSeparator } from "./Menu";
import { LANGUAGES, type LangCode, type MsgKey, type TranslateFn } from "../i18n";
import appLogo from "../assets/app-logo.png";

interface Props {
  hasSelection: boolean;
  viewMode: ViewMode;
  sortKey: SortKey;
  sortDir: 1 | -1;
  tags: TagDef[];
  selectedTagIds: string[];
  selectedLabelIds: string[];
  panelOpen: boolean;
  onSort: (key: SortKey, dir?: 1 | -1) => void;
  groupBy: GroupBy;
  onGroupBy: (g: GroupBy) => void;
  onView: (mode: ViewMode) => void;

  onNewFolder: () => void;
  onNewText: () => void;
  onNewShortcut: () => void;
  onFolderOptions: () => void;
  onShare: () => void;
  onCheckUpdate: () => void;
  onExportMeta: () => void;
  onImportMeta: () => void;
  onDuplicates: () => void;
  onTagRules: () => void;
  onMapNetworkDrive: () => void;
  iconThemeFilled: boolean;
  onToggleIconTheme: () => void;
  duplicatesDisabled?: boolean;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  canPaste: boolean;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onRename: () => void;
  onDelete: () => void;
  onSelectAll: () => void;
  onInvert: () => void;
  onRefresh: () => void;
  onToggleTag: (id: string) => void;
  onToggleLabel: (id: string) => void;
  onNewTag: () => void;
  onManageTags: () => void;
  onTogglePanel: () => void;
  theme: Theme;
  onTheme: (t: Theme) => void;
  accent: string;
  onAccent: (c: string) => void;
  bg: string;
  onBg: (b: string) => void;
  scale: number;
  onScale: (s: number) => void;
  hiddenCmds: string[];
  onCustomize: () => void;
  splitOpen: boolean;
  onToggleSplit: () => void;
  palette: string;
  onPalette: (c: string) => void;
  t: TranslateFn;
  lang: LangCode;
  onLang: (l: LangCode) => void;
  onOpenChangelog: () => void;
}

export const ACCENT_OPTIONS = ["orange", "blue", "teal", "violet", "rose", "green"] as const;
export const BG_OPTIONS = ["default", "solid", "sky", "mint", "graphite"] as const;
export const SCALE_OPTIONS = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
export const PALETTES: { code: string; label: string }[] = [
  { code: "rustyglass", label: "Rusty Glass" },
  { code: "carbon", label: "Carbon" },
  { code: "charcoal", label: "Charcoal" },
  { code: "deep-tide", label: "Deep Tide" },
  { code: "espresso", label: "Espresso" },
  { code: "fjord", label: "Fjord" },
  { code: "glacier", label: "Glacier" },
  { code: "graphite", label: "Graphite" },
  { code: "ink", label: "Ink" },
  { code: "obsidian", label: "Obsidian" },
  { code: "onyx", label: "Onyx" },
  { code: "paper", label: "Paper" },
  { code: "sage", label: "Sage" },
  { code: "smoke", label: "Smoke" },
  { code: "storm", label: "Storm" },
  { code: "vampire", label: "Vampire" },
];

export function CommandBar({
  hasSelection,
  viewMode,
  sortKey,
  sortDir,
  tags,
  selectedTagIds,
  selectedLabelIds,
  panelOpen,
  onSort,
  groupBy,
  onGroupBy,
  onView,
  onNewFolder,
  onNewText,
  onFolderOptions,
  onNewShortcut,
  onShare,
  onCheckUpdate,
  onExportMeta,
  onImportMeta,
  onDuplicates,
  onTagRules,
  onMapNetworkDrive,
  iconThemeFilled,
  onToggleIconTheme,
  duplicatesDisabled,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  canPaste,
  onCut,
  onCopy,
  onPaste,
  onRename,
  onDelete,
  onSelectAll,
  onInvert,
  onRefresh,
  onToggleTag,
  onToggleLabel,
  onNewTag,
  onManageTags,
  onTogglePanel,
  theme,
  onTheme,
  accent,
  onAccent,
  bg,
  onBg,
  scale,
  onScale,
  hiddenCmds,
  onCustomize,
  splitOpen,
  onToggleSplit,
  palette,
  onPalette,
  t,
  lang,
  onLang,
  onOpenChangelog,
}: Props) {
  return (
    <div className="commandbar" data-hide={hiddenCmds.join(" ")}>
      <MenuButton
        className="cmd-new cmd-hide-new"
        title={t("cmd_newTitle")}
        menu={(close) => (
          <>
            <MenuItem
              icon={G.newFolder}
              label={t("new_folder")}
              shortcut="Ctrl+Shift+N"
              onClick={() => {
                close();
                onNewFolder();
              }}
            />
            <MenuItem
              icon={G.document}
              label={t("new_text")}
              onClick={() => {
                close();
                onNewText();
              }}
            />
            <MenuItem
              icon={G.share}
              label={t("new_shortcut")}
              onClick={() => {
                close();
                onNewShortcut();
              }}
            />
          </>
        )}
      >
        <Icon g={G.add} size={16} />
        <span>{t("cmd_new")}</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <div className="cmd-sep" />

      <button
        type="button"
        className="cmd-icon"
        title={`${t("cmd_cut")} (Ctrl+X)`}
        disabled={!hasSelection}
        onClick={() => onCut()}
      >
        <Icon g={G.cut} size={16} />
      </button>
      <button
        type="button"
        className="cmd-icon"
        title={`${t("cmd_copy")} (Ctrl+C)`}
        disabled={!hasSelection}
        onClick={() => onCopy()}
      >
        <Icon g={G.copy} size={16} />
      </button>
      <button
        type="button"
        className="cmd-icon"
        title={`${t("cmd_paste")} (Ctrl+V)`}
        disabled={!canPaste}
        onClick={() => onPaste()}
      >
        <Icon g={G.paste} size={16} />
      </button>

      <div className="cmd-sep" />

      <button
        type="button"
        className="cmd-icon"
        title={`${t("cmd_rename")} (F2)`}
        disabled={!hasSelection}
        onClick={() => onRename()}
      >
        <Icon g={G.rename} size={16} />
      </button>
      <button type="button" className="cmd-icon" title={t("cmd_share")} disabled={!hasSelection} onClick={() => onShare()}>
        <Icon g={G.share} size={16} />
      </button>
      <button
        type="button"
        className="cmd-icon"
        title={`${t("cmd_delete")} (Del)`}
        disabled={!hasSelection}
        onClick={() => onDelete()}
      >
        <Icon g={G.delete} size={16} />
      </button>

      <div className="cmd-sep" />

      <MenuButton
        className="cmd-label cmd-hide-tag"
        title={t("cmd_tagTitle")}
        disabled={!hasSelection}
        menu={(close) => (
          <>
            {tags.map((tag) => (
              <MenuItem
                key={tag.id}
                label={tag.name}
                checked={selectedTagIds.includes(tag.id)}
                iconNode={<MSym name={tag.icon} size={15} fill style={{ color: tag.color }} />}
                onClick={() => {
                  onToggleTag(tag.id);
                  close();
                }}
              />
            ))}
            <MenuSeparator />
            <MenuItem
              label={t("new_tag")}
              iconNode={<MSym name="add" size={15} />}
              onClick={() => {
                close();
                onNewTag();
              }}
            />
            <MenuItem
              label={t("manage_tags")}
              iconNode={<MSym name="tune" size={15} />}
              onClick={() => {
                close();
                onManageTags();
              }}
            />
          </>
        )}
      >
        <MSym name="sell" size={16} fill />
        <span>{t("cmd_tag")}</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <MenuButton
        className="cmd-label cmd-hide-label"
        title={t("cmd_labelTitle")}
        disabled={!hasSelection}
        menu={(close) => (
          <>
            {LABELS.map((label) => (
              <MenuItem
                key={label.id}
                label={label.name}
                checked={selectedLabelIds.includes(label.id)}
                iconNode={<LabelBadge label={label} size={16} />}
                onClick={() => {
                  onToggleLabel(label.id);
                  close();
                }}
              />
            ))}
          </>
        )}
      >
        <MSym name="storefront" size={16} fill />
        <span>{t("cmd_label")}</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <div className="cmd-spacer" />

      <MenuButton
        className="cmd-label cmd-hide-sort"
        align="right"
        title={t("cmd_sort")}
        menu={(close) => (
          <>
            <MenuItem
              label={t("sort_name")}
              checked={sortKey === "name"}
              onClick={() => {
                onSort("name");
                close();
              }}
            />
            <MenuItem
              label={t("sort_date")}
              checked={sortKey === "date"}
              onClick={() => {
                onSort("date");
                close();
              }}
            />
            <MenuItem
              label={t("sort_type")}
              checked={sortKey === "type"}
              onClick={() => {
                onSort("type");
                close();
              }}
            />
            <MenuItem
              label={t("sort_size")}
              checked={sortKey === "size"}
              onClick={() => {
                onSort("size");
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label={t("sort_asc")}
              checked={sortDir === 1}
              onClick={() => {
                onSort(sortKey, 1);
                close();
              }}
            />
            <MenuItem
              label={t("sort_desc")}
              checked={sortDir === -1}
              onClick={() => {
                onSort(sortKey, -1);
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label={t("group_none")}
              checked={groupBy === "none"}
              onClick={() => {
                onGroupBy("none");
                close();
              }}
            />
            <MenuItem
              label={t("sort_name")}
              checked={groupBy === "name"}
              onClick={() => {
                onGroupBy("name");
                close();
              }}
            />
            <MenuItem
              label={t("sort_date")}
              checked={groupBy === "date"}
              onClick={() => {
                onGroupBy("date");
                close();
              }}
            />
            <MenuItem
              label={t("sort_type")}
              checked={groupBy === "type"}
              onClick={() => {
                onGroupBy("type");
                close();
              }}
            />
            <MenuItem
              label={t("sort_size")}
              checked={groupBy === "size"}
              onClick={() => {
                onGroupBy("size");
                close();
              }}
            />
          </>
        )}
      >
        <Icon g={G.sort} size={16} />
        <span>{t("cmd_sort")}</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <MenuButton
        className="cmd-label cmd-hide-view"
        align="right"
        title={t("cmd_view")}
        menu={(close) => (
          <>
            <MenuItem
              label={t("view_xlarge")}
              checked={viewMode === "xlarge"}
              onClick={() => {
                onView("xlarge");
                close();
              }}
            />
            <MenuItem
              label={t("view_large")}
              checked={viewMode === "large"}
              onClick={() => {
                onView("large");
                close();
              }}
            />
            <MenuItem
              label={t("view_medium")}
              checked={viewMode === "medium"}
              onClick={() => {
                onView("medium");
                close();
              }}
            />
            <MenuItem
              label={t("view_small")}
              checked={viewMode === "small"}
              onClick={() => {
                onView("small");
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label={t("view_list")}
              checked={viewMode === "list"}
              onClick={() => {
                onView("list");
                close();
              }}
            />
            <MenuItem
              label={t("view_details")}
              checked={viewMode === "details"}
              onClick={() => {
                onView("details");
                close();
              }}
            />
            <MenuItem
              label={t("view_tiles")}
              checked={viewMode === "tiles"}
              onClick={() => {
                onView("tiles");
                close();
              }}
            />
            <MenuItem
              label={t("view_content")}
              checked={viewMode === "content"}
              onClick={() => {
                onView("content");
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label={t("view_detailsPane")}
              icon={G.details}
              checked={panelOpen}
              onClick={() => {
                onTogglePanel();
                close();
              }}
            />
            <MenuItem
              label={t("view_split")}
              checked={splitOpen}
              onClick={() => {
                onToggleSplit();
                close();
              }}
            />
            <MenuItem
              label={t("refresh")}
              icon={G.refresh}
              onClick={() => {
                onRefresh();
                close();
              }}
            />
          </>
        )}
      >
        <Icon g={G.view} size={16} />
        <span>{t("cmd_view")}</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <MenuButton
        className="cmd-more"
        align="right"
        title={t("more_options")}
        menu={(close) => (
          <>
            <MenuItem
              label={t("cat_selection")}
              icon={G.selectAll}
              submenu={[
                { label: t("select_all"), icon: G.selectAll, shortcut: "Ctrl+A", onClick: () => { onSelectAll(); close(); } },
                { label: t("invert"), onClick: () => { onInvert(); close(); } },
              ]}
            />
            <MenuItem
              label={t("cat_edit")}
              icon={G.rename}
              submenu={[
                { label: t("refresh"), icon: G.refresh, onClick: () => { onRefresh(); close(); } },
                { label: t("undo"), icon: G.undo, shortcut: "Ctrl+Z", disabled: !canUndo, onClick: () => { close(); onUndo(); } },
                { label: t("redo"), icon: G.redo, shortcut: "Ctrl+Y", disabled: !canRedo, onClick: () => { close(); onRedo(); } },
              ]}
            />
            <MenuSeparator />
            <MenuItem
              label={t("cat_data")}
              iconNode={<MSym name="download" size={16} />}
              submenu={[
                { label: t("check_update"), iconNode: <MSym name="autorenew" size={16} />, onClick: () => { close(); onCheckUpdate(); } },
                { label: t("export_meta"), iconNode: <MSym name="download" size={16} />, onClick: () => { close(); onExportMeta(); } },
                { label: t("import_meta"), iconNode: <MSym name="upload" size={16} />, onClick: () => { close(); onImportMeta(); } },
                { label: t("find_duplicates"), iconNode: <MSym name="content_copy" size={16} />, disabled: duplicatesDisabled, onClick: () => { close(); onDuplicates(); } },
              ]}
            />
            <MenuItem
              label={t("cat_tools")}
              iconNode={<MSym name="tune" size={16} />}
              submenu={[
                { label: t("tag_rules"), iconNode: <MSym name="sell" size={16} />, onClick: () => { close(); onTagRules(); } },
                { label: t("map_network"), icon: G.folderOpen, onClick: () => { close(); onMapNetworkDrive(); } },
                { label: t("icon_theme_grad"), icon: G.picture, checked: iconThemeFilled, onClick: () => { close(); onToggleIconTheme(); } },
                         { label: t("options"), iconNode: <MSym name="tune" size={16} />, onClick: () => { close(); onFolderOptions(); } },
                { label: t("tools_customize"), iconNode: <MSym name="tune" size={16} />, onClick: () => { close(); onCustomize(); } },
                { label: t("manage_tags"), iconNode: <MSym name="sell" size={16} />, onClick: () => { close(); onManageTags(); } },
                { label: t("new_tag"), iconNode: <MSym name="add" size={16} />, onClick: () => { close(); onNewTag(); } },
              ]}
            />
            <MenuSeparator />
            <MenuItem
              label={t("cat_theme")}
              iconNode={<MSym name="contrast" size={16} />}
              submenu={[
                { label: t("theme_light"), icon: G.sun, checked: theme === "light", onClick: () => { onTheme("light"); close(); } },
                { label: t("theme_dark"), icon: G.moon, checked: theme === "dark", onClick: () => { onTheme("dark"); close(); } },
                { label: t("theme_system"), iconNode: <MSym name="contrast" size={16} />, checked: theme === "system", onClick: () => { onTheme("system"); close(); } },
                { label: t("theme_darkGray"), icon: G.moon, checked: theme === "darkgray", onClick: () => { onTheme("darkgray"); close(); } },
              ]}
            />
            <MenuItem
              label={t("theme_palette")}
              iconNode={<MSym name="palette" size={16} />}
              submenu={PALETTES.map((p) => ({
                label: p.label,
                checked: palette === p.code,
                onClick: () => { onPalette(p.code); close(); },
              }))}
            />
            <MenuItem
              label={t("theme_accent")}
              iconNode={<MSym name="palette" size={16} />}
              submenu={ACCENT_OPTIONS.map((a) => ({
                label: t(`accent_${a}` as MsgKey),
                checked: accent === a,
                onClick: () => { onAccent(a); close(); },
              }))}
            />
            <MenuItem
              label={t("theme_background")}
              icon={G.picture}
              submenu={BG_OPTIONS.map((b) => ({
                label: t(`bg_${b}` as MsgKey),
                checked: bg === b,
                onClick: () => { onBg(b); close(); },
              }))}
            />
            <MenuItem
              label={t("theme_scale")}
              submenu={SCALE_OPTIONS.map((s) => ({
                label: `${Math.round(s * 100)}%`,
                checked: scale === s,
                onClick: () => { onScale(s); close(); },
              }))}
            />
            <MenuItem
              label={t("language")}
              icon={G.network}
              submenu={LANGUAGES.map((l) => ({
                label: l.label,
                checked: lang === l.code,
                onClick: () => { onLang(l.code); close(); },
              }))}
            />
            <MenuSeparator />
            <MenuItem
              label={t("about_changelog")}
              iconNode={<img src={appLogo} width={16} height={15} alt="" draggable={false} style={{ objectFit: "contain" }} />}
              onClick={() => {
                close();
                onOpenChangelog();
              }}
            />
          </>
        )}

      >
        <Icon g={G.more} size={16} />
      </MenuButton>
    </div>
  );
}
