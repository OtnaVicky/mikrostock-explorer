import { G, Icon, MSym } from "../icons";
import { LABELS, type TagDef } from "../meta";
import type { GroupBy, SortKey, Theme, ViewMode } from "../types";
import { LabelBadge } from "./Chip";
import { MenuButton, MenuItem, MenuSeparator } from "./Menu";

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
  onAction: (label: string) => void;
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
}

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
  onAction,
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
}: Props) {
  return (
    <div className="commandbar">
      <MenuButton
        className="cmd-new"
        title="Buat item baru"
        menu={(close) => (
          <>
            <MenuItem
              icon={G.newFolder}
              label="Folder"
              shortcut="Ctrl+Shift+N"
              onClick={() => {
                close();
                onNewFolder();
              }}
            />
            <MenuItem
              icon={G.document}
              label="Dokumen teks"
              onClick={() => {
                close();
                onNewText();
              }}
            />
            <MenuItem
              icon={G.share}
              label="Pintasan"
              onClick={() => {
                close();
                onNewShortcut();
              }}
            />
          </>
        )}
      >
        <Icon g={G.add} size={16} />
        <span>Baru</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <div className="cmd-sep" />

      <button
        type="button"
        className="cmd-icon"
        title="Potong (Ctrl+X)"
        disabled={!hasSelection}
        onClick={() => onCut()}
      >
        <Icon g={G.cut} size={16} />
      </button>
      <button
        type="button"
        className="cmd-icon"
        title="Salin (Ctrl+C)"
        disabled={!hasSelection}
        onClick={() => onCopy()}
      >
        <Icon g={G.copy} size={16} />
      </button>
      <button
        type="button"
        className="cmd-icon"
        title="Tempel (Ctrl+V)"
        disabled={!canPaste}
        onClick={() => onPaste()}
      >
        <Icon g={G.paste} size={16} />
      </button>

      <div className="cmd-sep" />

      <button
        type="button"
        className="cmd-icon"
        title="Ganti nama (F2)"
        disabled={!hasSelection}
        onClick={() => onRename()}
      >
        <Icon g={G.rename} size={16} />
      </button>
      <button type="button" className="cmd-icon" title="Bagikan" disabled={!hasSelection} onClick={() => onShare()}>
        <Icon g={G.share} size={16} />
      </button>
      <button
        type="button"
        className="cmd-icon"
        title="Hapus (Del)"
        disabled={!hasSelection}
        onClick={() => onDelete()}
      >
        <Icon g={G.delete} size={16} />
      </button>

      <div className="cmd-sep" />

      <MenuButton
        className="cmd-label"
        title="Beri tag pada item terpilih"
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
              label="Tag baru…"
              iconNode={<MSym name="add" size={15} />}
              onClick={() => {
                close();
                onNewTag();
              }}
            />
            <MenuItem
              label="Kelola tag…"
              iconNode={<MSym name="tune" size={15} />}
              onClick={() => {
                close();
                onManageTags();
              }}
            />
          </>
        )}
      >
        <MSym name="sell" size={16} />
        <span>Tag</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <MenuButton
        className="cmd-label"
        title="Beri label marketplace"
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
        <MSym name="storefront" size={16} />
        <span>Label</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <div className="cmd-spacer" />

      <MenuButton
        className="cmd-label"
        title="Urutkan"
        menu={(close) => (
          <>
            <MenuItem
              label="Nama"
              checked={sortKey === "name"}
              onClick={() => {
                onSort("name");
                close();
              }}
            />
            <MenuItem
              label="Tanggal diubah"
              checked={sortKey === "date"}
              onClick={() => {
                onSort("date");
                close();
              }}
            />
            <MenuItem
              label="Jenis"
              checked={sortKey === "type"}
              onClick={() => {
                onSort("type");
                close();
              }}
            />
            <MenuItem
              label="Ukuran"
              checked={sortKey === "size"}
              onClick={() => {
                onSort("size");
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label="Naik"
              checked={sortDir === 1}
              onClick={() => {
                onSort(sortKey, 1);
                close();
              }}
            />
            <MenuItem
              label="Turun"
              checked={sortDir === -1}
              onClick={() => {
                onSort(sortKey, -1);
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label="Tidak dikelompokkan"
              checked={groupBy === "none"}
              onClick={() => {
                onGroupBy("none");
                close();
              }}
            />
            <MenuItem
              label="Nama"
              checked={groupBy === "name"}
              onClick={() => {
                onGroupBy("name");
                close();
              }}
            />
            <MenuItem
              label="Tanggal diubah"
              checked={groupBy === "date"}
              onClick={() => {
                onGroupBy("date");
                close();
              }}
            />
            <MenuItem
              label="Jenis"
              checked={groupBy === "type"}
              onClick={() => {
                onGroupBy("type");
                close();
              }}
            />
            <MenuItem
              label="Ukuran"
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
        <span>Urutkan</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <MenuButton
        className="cmd-label"
        title="Tampilkan"
        menu={(close) => (
          <>
            <MenuItem
              label="Ikon ekstra besar"
              checked={viewMode === "xlarge"}
              onClick={() => {
                onView("xlarge");
                close();
              }}
            />
            <MenuItem
              label="Ikon besar"
              checked={viewMode === "large"}
              onClick={() => {
                onView("large");
                close();
              }}
            />
            <MenuItem
              label="Ikon sedang"
              checked={viewMode === "medium"}
              onClick={() => {
                onView("medium");
                close();
              }}
            />
            <MenuItem
              label="Ikon kecil"
              checked={viewMode === "small"}
              onClick={() => {
                onView("small");
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label="Daftar"
              checked={viewMode === "list"}
              onClick={() => {
                onView("list");
                close();
              }}
            />
            <MenuItem
              label="Detail"
              checked={viewMode === "details"}
              onClick={() => {
                onView("details");
                close();
              }}
            />
            <MenuItem
              label="Ubin"
              checked={viewMode === "tiles"}
              onClick={() => {
                onView("tiles");
                close();
              }}
            />
            <MenuItem
              label="Konten"
              checked={viewMode === "content"}
              onClick={() => {
                onView("content");
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label="Panel detail"
              icon={G.details}
              checked={panelOpen}
              onClick={() => {
                onTogglePanel();
                close();
              }}
            />
            <MenuItem
              label="Segarkan"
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
        <span>Tampilkan</span>
        <Icon g={G.chevronDown} size={9} />
      </MenuButton>

      <MenuButton
        className="cmd-more"
        align="right"
        title="Opsi lainnya"
        menu={(close) => (
          <>
            <MenuItem
              label="Pilih semua"
              icon={G.selectAll}
              shortcut="Ctrl+A"
              onClick={() => {
                onSelectAll();
                close();
              }}
            />
            <MenuItem
              label="Balikkan pilihan"
              onClick={() => {
                onInvert();
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label="Segarkan"
              icon={G.refresh}
              onClick={() => {
                onRefresh();
                close();
              }}
            />
            <MenuItem
              label="Urungkan"
              icon={G.undo}
              shortcut="Ctrl+Z"
              disabled={!canUndo}
              onClick={() => {
                close();
                onUndo();
              }}
            />
            <MenuItem
              label="Ulangi"
              icon={G.redo}
              shortcut="Ctrl+Y"
              disabled={!canRedo}
              onClick={() => {
                close();
                onRedo();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label="Periksa pembaruan"
              iconNode={<MSym name="autorenew" size={16} />}
              onClick={() => {
                close();
                onCheckUpdate();
              }}
            />
            <MenuItem
              label="Ekspor metadata…"
              iconNode={<MSym name="download" size={16} />}
              onClick={() => {
                close();
                onExportMeta();
              }}
            />
            <MenuItem
              label="Impor metadata…"
              iconNode={<MSym name="upload" size={16} />}
              onClick={() => {
                close();
                onImportMeta();
              }}
            />
            <MenuItem
              label="Cari file duplikat…"
              iconNode={<MSym name="content_copy" size={16} />}
              disabled={duplicatesDisabled}
              onClick={() => {
                close();
                onDuplicates();
              }}
            />
            <MenuItem
              label="Aturan tag otomatis…"
              iconNode={<MSym name="sell" size={16} />}
              onClick={() => {
                close();
                onTagRules();
              }}
            />
            <MenuItem
              label="Petakan drive jaringan…"
              iconNode={<Icon g={G.folderOpen} size={16} />}
              onClick={() => {
                close();
                onMapNetworkDrive();
              }}
            />
            <MenuItem
              label="Tema ikon gradasi"
              iconNode={<Icon g={G.picture} size={16} />}
              checked={iconThemeFilled}
              onClick={() => {
                close();
                onToggleIconTheme();
              }}
            />
            <MenuItem
              label="Opsi"
              iconNode={<MSym name="tune" size={16} />}
              onClick={() => {
                close();
                onFolderOptions();
              }}
            />
            <MenuItem
              label="Kelola tag…"
              iconNode={<MSym name="sell" size={16} />}
              onClick={() => {
                close();
                onManageTags();
              }}
            />
            <MenuItem
              label="Tag baru…"
              iconNode={<MSym name="add" size={16} />}
              onClick={() => {
                close();
                onNewTag();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label="Tema terang"
              icon={G.sun}
              checked={theme === "light"}
              onClick={() => {
                onTheme("light");
                close();
              }}
            />
            <MenuItem
              label="Tema gelap"
              icon={G.moon}
              checked={theme === "dark"}
              onClick={() => {
                onTheme("dark");
                close();
              }}
            />
            <MenuItem
              label="Tema sistem"
              iconNode={<MSym name="contrast" size={16} />}
              checked={theme === "system"}
              onClick={() => {
                onTheme("system");
                close();
              }}
            />
            <MenuSeparator />
            <MenuItem
              label="Tentang Mikrostock Explorer"
              icon={G.info}
              onClick={() => {
                close();
                onAction("Mikrostock Explorer 0.21.0 - tiruan UI, bukan bagian dari Microsoft.");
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
