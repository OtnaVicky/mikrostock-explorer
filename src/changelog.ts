/**
 * Application update log, newest first. Titles and bullets are provided in
 * Indonesian (source) and English; other interface languages fall back to
 * English for entry bodies.
 */
export interface ChangelogEntry {
  version: string;
  date: string;
  title: { id: string; en: string };
  bullets: { id: string[]; en: string[] };
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "1.3.5",
    date: "2026-12-22",
    title: { id: "Perbaikan plugin Explorer (command bar & kolom)", en: "Explorer plugin fix (command bar & columns)" },
    bullets: {
      id: [
        "Memperbaiki deklarasi COM plugin ke bentuk kanonis SDK (IInitializeCommand menerima IPropertyBag; parameter array sebagai IntPtr) dan parser daftar tag dari mse-store.json.",
        "Menambahkan provider command bar (tombol Tag/Label di bilah perintah Explorer) dan properti Mikrostock.Tag / Mikrostock.Label untuk kolom Details.",
      ],
      en: [
        "Fixes the plugin COM declarations to the canonical SDK forms (IInitializeCommand takes an IPropertyBag; array parameters as IntPtr) and the tag-list parser for mse-store.json.",
        "Adds a command-bar provider (Tag/Label buttons in Explorer's command bar) and Mikrostock.Tag / Mikrostock.Label properties for Details columns.",
      ],
    },
  },
  {
    version: "1.3.3",
    date: "2026-12-22",
    title: { id: "Perbaikan handler COM plugin Explorer", en: "Explorer plugin COM handler fix" },
    bullets: {
      id: [
        "Memperbaiki deklarasi IExplorerCommand/IInitializeCommand ke bentuk kanonis SDK (parameter IShellItemArray bertipe interface) dan mengambil path item lewat panggilan v-table mentah — sebelumnya marshaling RCW gagal dan Explorer menyembunyikan menu Tag/Label.",
      ],
      en: [
        "Fixes the IExplorerCommand/IInitializeCommand declarations to the canonical SDK form (typed IShellItemArray parameters) and reads item paths via raw v-table calls — RCW marshaling previously failed and Explorer hid the Tag/Label menus.",
      ],
    },
  },
  {
    version: "1.3.2",
    date: "2026-12-22",
    title: { id: "Perbaikan menu Tag/Label di Explorer", en: "Fix for Tag/Label menus in Explorer" },
    bullets: {
      id: [
        "Memperbaiki flag ECF_HASSUBCOMMANDS (sebelumnya memakai nilai ECF_HIDELABEL yang menyembunyikan label menu) dan menghapus nilai SubCommands kosong di registry yang membuat perintah tersembunyi.",
      ],
      en: [
        "Fixes the ECF_HASSUBCOMMANDS flag (it previously used the ECF_HIDELABEL value, hiding the menu label) and removes the empty SubCommands registry value that hid the commands.",
      ],
    },
  },
  {
    version: "1.3.1",
    date: "2026-12-22",
    title: { id: "Menu Tag & Label langsung di Explorer", en: "Tag & Label menus directly in Explorer" },
    bullets: {
      id: [
        "Menu konteks Windows Explorer kini menampilkan “Tag ▾” dan “Label ▾” langsung sebagai entri terpisah — klik kanan file/folder untuk memilih tag/label tanpa membuka submenu utama.",
        "Memperbaiki GUID COM plugin ke nilai resmi Windows SDK (IExplorerCommand/IInitializeCommand/IShellItemArray) agar handler benar-benar dimuat Explorer.",
      ],
      en: [
        "The Windows Explorer context menu now shows “Tag ▾” and “Label ▾” as separate top-level entries — right-click a file/folder to pick a tag/label without opening the main submenu.",
        "Fixed the plugin COM GUIDs to the official Windows SDK values (IExplorerCommand/IInitializeCommand/IShellItemArray) so Explorer actually loads the handler.",
      ],
    },
  },
  {
    version: "1.3.0",
    date: "2026-12-22",
    title: { id: "Plugin Explorer: Tag & Label di Windows Explorer", en: "Explorer plugin: Tags & Labels in Windows Explorer" },
    bullets: {
      id: [
        "Klik kanan file/folder di Windows Explorer kini memiliki submenu “Mikrostock Explorer”: beri Tag (satu per item), beri Label marketplace, hapus tag, sesuaikan tag, atau buka di aplikasi ini.",
        "Plugin memakai data yang sama (mse-store.json) — tag yang dipasang dari Explorer langsung terlihat di sini, dan sebaliknya.",
        "Juga tersedia menu konteks klasik “Beri Tag Mikrostock…” sebagai cadangan.",
      ],
      en: [
        "Right-clicking files/folders in Windows Explorer now shows a “Mikrostock Explorer” submenu: set a Tag (one per item), set marketplace Labels, clear the tag, customize tags, or open here.",
        "The plugin uses the same data (mse-store.json) — tags set from Explorer appear here immediately, and vice versa.",
        "A classic “Beri Tag Mikrostock…” context verb is included as a fallback.",
      ],
    },
  },
  {
    version: "1.2.3",
    date: "2026-12-21",
    title: { id: "Klik lambat untuk ganti nama", en: "Slow-click to rename" },
    bullets: {
      id: [
        "Mengklik sekali lagi nama file/folder yang sudah terpilih (klik lambat, seperti Windows Explorer) kini membuka mode ganti nama inline.",
      ],
      en: [
        "Clicking the already-selected file/folder name once more (a slow click, like Windows Explorer) now opens inline rename.",
      ],
    },
  },
  {
    version: "1.2.1",
    date: "2026-12-21",
    title: { id: "Seret file ke aplikasi lain kini works", en: "Dragging files to other apps now works" },
    bullets: {
      id: [
        "Menyeret file/folder ke aplikasi lain (unggah, Explorer, browser) sekarang menyerahkan payload file asli ke sistem, seperti di Explorer — sebelumnya hanya Alt+seret yang bekerja.",
      ],
      en: [
        "Dragging files/folders to other apps (uploads, Explorer, browsers) now hands the real file payload to the OS, like in Explorer — previously only Alt+drag worked.",
      ],
    },
  },
  {
    version: "1.2.0",
    date: "2026-12-16",
    title: { id: "Arsip 7z/rar & indeks pencarian", en: "7z/rar archives & search index" },
    bullets: {
      id: [
        "Arsip 7z dan RAR kini dapat dibuka sebagai folder (didukung 7-Zip bawaan aplikasi), bukan hanya zip.",
        "Pencarian Global kini memakai indeks nama file persisten yang dibangun di latar belakang — hasil se-drive lebih cepat.",
      ],
      en: [
        "7z and RAR archives can now be browsed as folders (powered by the bundled 7-Zip), not just ZIP.",
        "Global Search now uses a persistent file-name index built in the background — whole-drive results are much faster.",
      ],
    },
  },
  {
    version: "1.1.2",
    date: "2026-12-16",
    title: { id: "Perbaikan tanggal relatif", en: "Relative-date fix" },
    bullets: {
      id: [
        "Memperbaiki build tampilan Detail untuk timestamp yang kosong (rilis pengganti 1.1.1).",
      ],
      en: [
        "Fixes the Details view build for empty timestamps (replaces 1.1.1).",
      ],
    },
  },
  {
    version: "1.1.1",
    date: "2026-12-16",
    title: { id: "Tanggal relatif & penggunaan disk", en: "Relative dates & disk usage" },
    bullets: {
      id: [
        "Tampilan Detail kini menampilkan tanggal relatif (“2 jam lalu”, “Kemarin 17:40”) seperti RustyFiles.",
        "Menu konteks folder kini memiliki “Tampilkan penggunaan disk” — daftar isi folder terurut dari yang terbesar.",
      ],
      en: [
        "Details view now shows relative dates (“2 hours ago”, “Yesterday 17:40”) like RustyFiles.",
        "Folder context menus gain “Show disk usage” — the folder contents listed largest first.",
      ],
    },
  },
  {
    version: "1.1.0",
    date: "2026-12-16",
    title: { id: "Pengaturan, ikon Windows & animasi tab", en: "Settings, Windows icons & tab animation" },
    bullets: {
      id: [
        "Dialog Pengaturan terpadu (tema, palet, aksen, latar, skala, bahasa) dari footer sidebar.",
        "Ikon file/folder kini dari sistem Windows; menu konteks memiliki baris aksi cepat; perpindahan tab beranimasi.",
        "Jenis File tetap dapat dibuka dari Command Palette; panel Split View punya pemilih tampilan dan divider geser.",
      ],
      en: [
        "Unified Settings dialog (theme, palette, accent, background, scale, language) from the sidebar footer.",
        "File/folder icons now come from Windows; the context menu gains a quick-action row; tab switching is animated.",
        "File kinds remain reachable from the Command Palette; the split pane gains a view switcher and a draggable divider.",
      ],
    },
  },
  {
    version: "1.0.1",
    date: "2026-12-16",
    title: { id: "Sidebar persis RustyFiles", en: "Sidebar exactly like RustyFiles" },
    bullets: {
      id: [
        "Sidebar disamakan persis dengan RustyFiles: header seksi polos yang dapat dilipat (Disematkan, PC Ini, Cloud, Tag).",
        "Entri ganda dihapus: seksi Jenis File dan Google Drive ganda pada Cloud kini hanya tampil sekali di tempatnya masing-masing. Bar kapasitas drive kini dilengkapi teks bebas/total.",
      ],
      en: [
        "The sidebar now matches RustyFiles exactly: plain collapsible section headers (Pinned, This PC, Cloud, Tags).",
        "Duplicate entries removed: the File kinds section and the duplicated Google Drive entry now appear only once each. Drive bars now include free/total text.",
      ],
    },
  },
  {
    version: "1.0.0",
    date: "2026-12-16",
    title: { id: "Versi 1.0 — tema RustyFiles & pencarian global", en: "Version 1.0 — RustyFiles themes & global search" },
    bullets: {
      id: [
        "Tampilan dirombak mengikuti bahasa desain RustyFiles: 16 palet tema bernama (ditambah Rusty Glass bawaan) dengan versi terang & gelap, plus aksen, latar, dan skala antarmuka.",
        "Sidebar baru: Disematkan, Jenis File, Drive dengan bar kapasitas, Cloud, dan Tag — menu Label serta Sesuaikan Tag kita dipertahankan.",
        "Command Palette (Ctrl+Shift+P), Split View dua panel, Shelf (Rak), kustomisasi toolbar, tab sidebar & workspaces, serta Pencarian Global se-drive.",
        "Panel pratinjau kini menampilkan dimensi gambar dan hash SHA-256; ukuran folder dapat dihitung langsung dari tampilan Detail.",
      ],
      en: [
        "The look follows the RustyFiles design language: 16 named theme palettes (plus the built-in Rusty Glass) in light & dark, with accent, background, and interface scale.",
        "New sidebar: Pinned, File kinds, Drives with capacity bars, Cloud, and Tags — our Label menu and Tag customization are preserved.",
        "Command Palette (Ctrl+Shift+P), two-pane Split View, Shelf, toolbar customization, sidebar tabs & workspaces, and whole-drive Global Search.",
        "The preview pane now shows image dimensions and SHA-256 hashes; folder sizes can be calculated right from Details view.",
      ],
    },
  },
  {
    version: "0.50.0",
    date: "2026-12-15",
    title: { id: "Ukuran folder & hash di pratinjau", en: "Folder sizes & hashes in preview" },
    bullets: {
      id: [
        "Kolom Ukuran pada tampilan Detail menampilkan “Hitung ukuran” untuk folder — klik untuk menghitung isi folder.",
        "Panel pratinjau menampilkan dimensi gambar dan tombol hitung hash SHA-256.",
      ],
      en: [
        "The Size column in Details view shows “Calculate size” for folders — click to measure a folder.",
        "The preview pane shows image dimensions and a Calculate SHA-256 hash button.",
      ],
    },
  },
  {
    version: "0.49.0",
    date: "2026-12-15",
    title: { id: "Pencarian global, tab sidebar & workspaces", en: "Global search, sidebar tabs & workspaces" },
    bullets: {
      id: [
        "Halaman Pencarian Global mencari nama file di seluruh drive lokal.",
        "Tab terbuka kini terlihat di sidebar; kumpulan tab dapat disimpan sebagai workspace dan dibuka kembali.",
      ],
      en: [
        "The Global Search page finds file names across all local drives.",
        "Open tabs now appear in the sidebar; tab sets can be saved as workspaces and reopened.",
      ],
    },
  },
  {
    version: "0.48.0",
    date: "2026-12-15",
    title: { id: "Split View dua panel", en: "Two-pane Split View" },
    bullets: {
      id: [
        "Menu Tampilkan kini memiliki “Tampilan terpisah”: panel kedua di samping panel utama.",
        "Mode Sinkron mengikuti folder panel utama; matikan untuk membandingkan dua folder berbeda.",
      ],
      en: [
        "The View menu gains “Split view”: a second pane beside the main one.",
        "Sync mode follows the main pane’s folder; turn it off to compare two different folders.",
      ],
    },
  },
  {
    version: "0.47.0",
    date: "2026-12-15",
    title: { id: "Command Palette, Rak & kustomisasi", en: "Command Palette, Shelf & customization" },
    bullets: {
      id: [
        "Command Palette (Ctrl+Shift+P) untuk menjalankan perintah dan berpindah folder dengan cepat.",
        "“Tambahkan ke rak” di menu konteks mengumpulkan file dari berbagai folder ke halaman Rak. Tombol toolbar dapat disembunyikan lewat Sesuaikan Toolbar.",
      ],
      en: [
        "Command Palette (Ctrl+Shift+P) to run commands and jump to folders quickly.",
        "“Add to shelf” in the context menu collects files from different folders onto the Shelf page. Toolbar buttons can be hidden via Customize Toolbar.",
      ],
    },
  },
  {
    version: "0.46.1",
    date: "2026-12-15",
    title: { id: "Tempel gambar/teks jadi file", en: "Paste image/text as file" },
    bullets: {
      id: [
        "Menempel gambar dari clipboard kini menyimpan file gambar baru di folder saat ini; teks clipboard menjadi file teks.",
      ],
      en: [
        "Pasting an image from the clipboard now saves a new image file in the current folder; clipboard text becomes a text file.",
      ],
    },
  },
  {
    version: "0.46.0",
    date: "2026-12-15",
    title: { id: "Tampilan baru ala Arke", en: "New Arke-inspired look" },
    bullets: {
      id: [
        "Gradasi hangat, sidebar translusen, dan kartu konten membulat dengan bayangan; aksen oranye bawaan.",
        "Pemilih warna aksen, latar jendela, tema abu tua, dan skala antarmuka 80–150%.",
        "Spasi membuka Quick Look; Galeri menjadi masonry per bulan seperti Photos Arke.",
      ],
      en: [
        "Warm gradient frame, translucent sidebar, and a rounded shadowed content card; orange accent by default.",
        "Accent color and window background pickers, a dark-gray theme, and 80–150% interface scaling.",
        "Space opens Quick Look; the Gallery becomes a month-grouped masonry like Arke’s Photos.",
      ],
    },
  },
  {
    version: "0.45.2",
    date: "2026-12-16",
    title: { id: "Log pembaruan dilengkapi", en: "Update log completed" },
    bullets: {
      id: [
        "Entri riwayat untuk versi 0.42.0–0.45.1 ditambahkan ke dialog Tentang & Log Pembaruan.",
        "Sejumlah label kecil yang tertinggal kini juga mengikuti bahasa antarmuka (menu panel detail, lencana cloud, dan label drive).",
      ],
      en: [
        "History entries for versions 0.42.0–0.45.1 have been added to the About & Update Log dialog.",
        "Several small leftover labels now follow the interface language too (details-pane menu, cloud badge, and drive label).",
      ],
    },
  },
  {
    version: "0.45.1",
    date: "2026-12-15",
    title: { id: "Dialog dimuat sesuai kebutuhan", en: "Dialogs load on demand" },
    bullets: {
      id: [
        "16 dialog kini dimuat terpisah saat pertama kali dibuka sehingga start aplikasi terasa lebih ringan.",
        "Label progress penyalinan dan pemindahan item kini mengikuti bahasa antarmuka.",
      ],
      en: [
        "16 dialogs now load separately the first time they open, so app start feels lighter.",
        "Copy and move progress labels now follow the interface language.",
      ],
    },
  },
  {
    version: "0.45.0",
    date: "2026-12-15",
    title: { id: "Terjemahan lengkap enam bahasa", en: "Complete translations in six languages" },
    bullets: {
      id: [
        "Seluruh teks antarmuka — termasuk semua dialog dan pesan notifikasi — kini tersedia penuh dalam Bahasa Indonesia, English, Español, Deutsch, 日本語, dan 简体中文.",
        "Bentuk tunggal dan jamak kini benar sesuai jumlah, misalnya “1 item selected” dan “1 elemento seleccionado”.",
      ],
      en: [
        "Every interface text — including all dialogs and notification messages — is now fully available in Bahasa Indonesia, English, Español, Deutsch, 日本語, and 简体中文.",
        "Singular and plural forms are now correct per count, e.g. “1 item selected” and “1 elemento seleccionado”.",
      ],
    },
  },
  {
    version: "0.44.1",
    date: "2026-12-15",
    title: { id: "Perbaikan dropdown sisi kanan", en: "Right-side dropdown fixes" },
    bullets: {
      id: [
        "Dropdown Urutkan dan Tampilkan tidak lagi keluar dari tepi kanan jendela.",
        "Submenu kategori pada Opsi lainnya (Pilihan, Edit, Data, Alat, Tema, Bahasa) kini terbuka penuh di layar dan dapat diklik.",
      ],
      en: [
        "The Sort and View dropdowns no longer run off the right edge of the window.",
        "Category submenus under Other options (Selection, Edit, Data, Tools, Theme, Language) now open fully on screen and can be clicked.",
      ],
    },
  },
  {
    version: "0.44.0",
    date: "2026-12-15",
    title: { id: "Dialog mengikuti bahasa & grid makin ringan", en: "Dialogs follow the language & lighter grid" },
    bullets: {
      id: [
        "Semua dialog — Ganti Nama Massal, Ekspor/Impor metadata, Properti, Aturan Tag, Drive Jaringan, dan lainnya — serta pesan notifikasi mengikuti bahasa yang dipilih.",
        "Tampilan ikon kini memakai virtualisasi: folder berisi ribuan item menggulir mulus tanpa menggambar semua ikon sekaligus.",
      ],
      en: [
        "All dialogs — Batch Rename, Export/Import metadata, Properties, Tag Rules, Network Drive, and more — plus notification messages now follow the selected language.",
        "Icon view is now virtualized: folders with thousands of items scroll smoothly without drawing every icon at once.",
      ],
    },
  },
  {
    version: "0.43.0",
    date: "2026-12-15",
    title: { id: "Menu Opsi lainnya berkelompok", en: "Grouped Other-options menu" },
    bullets: {
      id: [
        "Menu konteks dan menu Opsi lainnya mengikuti bahasa antarmuka yang dipilih.",
        "Isi Opsi lainnya dikelompokkan menjadi kategori Pilihan, Edit, Data, Alat, Tema, dan Bahasa.",
      ],
      en: [
        "Context menus and the Other-options menu follow the selected interface language.",
        "Other options contents are grouped into Selection, Edit, Data, Tools, Theme, and Language categories.",
      ],
    },
  },
  {
    version: "0.42.0",
    date: "2026-12-15",
    title: { id: "Logo aplikasi di log pembaruan", en: "App logo in the update log" },
    bullets: {
      id: [
        "Logo aplikasi kini tampil di header dialog Tentang & Log Pembaruan dan pada item menunya di Opsi lainnya.",
      ],
      en: [
        "The app logo now appears in the About & Update Log dialog header and on its menu item under Other options.",
      ],
    },
  },
  {
    version: "0.41.0",
    date: "2026-12-15",
    title: { id: "Log Pembaruan & pilihan bahasa", en: "Update log & language options" },
    bullets: {
      id: [
        "Menu baru “Log Pembaruan” di Opsi lainnya — dialog berisi detail perubahan tiap versi.",
        "Bahasa antarmuka dapat dipilih: Bahasa Indonesia, English, Español, Deutsch, 日本語, dan 简体中文 (menu utama, opsi tampilan, dan panel detail).",
      ],
      en: [
        "New “Update Log” menu item under Other options — a dialog listing the changes of every version.",
        "Interface language can be selected: Bahasa Indonesia, English, Español, Deutsch, 日本語, and 简体中文 (main menus, display options, and details pane).",
      ],
    },
  },
  {
    version: "0.40.0",
    date: "2026-12-15",
    title: { id: "Ikon gaya Windows 11 & teks Adobe rapi", en: "Windows 11 style file icons & tidy Adobe text" },
    bullets: {
      id: [
        "Ikon jenis file generik menjadi halaman putih terlipat ala Windows 11 dengan glyph besar di tengah, tanpa badge huruf kecil.",
        "Ikon Word/Excel/PowerPoint menjadi halaman putih berglyph W/X/P berwarna dengan garis isi dokumen.",
        "Teks Adobe (Ps/Ai/Pr/Ae/Xd) dipusatkan secara optis: diperbesar, ditebalkan, tanpa offset letter-spacing.",
      ],
      en: [
        "Generic file icons become folded white Windows 11 pages with a large centered glyph and no small letter badge.",
        "Word/Excel/PowerPoint icons become white pages with their colored W/X/P letter and document lines.",
        "Adobe marks (Ps/Ai/Pr/Ae/Xd) are optically centered: larger, semibold, no letter-spacing offset.",
      ],
    },
  },
  {
    version: "0.39.0",
    date: "2026-12-15",
    title: { id: "Rilis resmi GitHub & bersih-bersih kode", en: "Official GitHub release & code cleanup" },
    bullets: {
      id: [
        "Rilis resmi pertama dari sesi pengembangan ini: installer & portable bertanda tangan (CN=OtnaVicky) lewat CI, lengkap dengan latest.yml untuk auto-update.",
        "Kode mati dibersihkan: prototipe virtualisasi grid IconView serta CSS preview folder yang sudah tidak dipakai dihapus (−293 baris).",
      ],
      en: [
        "First official release of this development round: signed installer & portable via CI, including latest.yml for auto-update.",
        "Dead code removed: the unused IconView grid-virtualization prototype and orphaned folder-preview CSS (−293 lines).",
      ],
    },
  },
  {
    version: "0.38.0",
    date: "2026-12-15",
    title: { id: "Ikon folder desain baru", en: "Redesigned folder artwork" },
    bullets: {
      id: [
        "Ikon folder digambar ulang: siluet folder klasik dengan tab menyatu, folder default dan varian tag Selesai/Berjalan/Belum dari Illustrator.",
        "Posisi baris label disesuaikan ke tengah panel depan folder baru.",
      ],
      en: [
        "Folder artwork redrawn: classic folder silhouette with an integrated tab; default plus Selesai/Berjalan/Belum tag variants from Illustrator.",
        "Label row recentered onto the new front panel.",
      ],
    },
  },
  {
    version: "0.37.0",
    date: "2026-12-15",
    title: { id: "Thumbnail PDF memenuhi bingkai", en: "PDF thumbnail fills its frame" },
    bullets: {
      id: [
        "Thumbnail halaman pertama PDF kini diperbesar 1,2× di dalam area halamannya sehingga margin putih bawaan halaman terpotong dan isi halaman mengisi bingkai sampai ke tepi.",
      ],
      en: [
        "The PDF first-page thumbnail now zooms 1.2× inside the icon page area so the page’s own white margins are cropped and content fills the frame edge to edge.",
      ],
    },
  },
  {
    version: "0.36.0",
    date: "2026-12-15",
    title: { id: "Perbaikan tombol tab baru", en: "New-tab button fix" },
    bullets: {
      id: [
        "Tombol + di strip tab kini berfungsi di Electron: sebelumnya kliknya tertelan area drag jendela karena tidak memiliki `-webkit-app-region: no-drag`.",
      ],
      en: [
        "The + button in the tab strip now works in Electron: clicks were previously swallowed by the window drag region because the button lacked `-webkit-app-region: no-drag`.",
      ],
    },
  },
  {
    version: "0.35.0",
    date: "2026-12-15",
    title: { id: "Perbaikan posisi dua label folder", en: "Two-label folder positioning fix" },
    bullets: {
      id: [
        "Folder dengan tepat dua label marketplace kini mengelompok di tengah panel depan, tidak lagi terlempar ke tepi kiri dan kanan.",
      ],
      en: [
        "Folders with exactly two marketplace labels now group them in the center of the front panel instead of spreading them to opposite edges.",
      ],
    },
  },
  {
    version: "0.34.0",
    date: "2026-12-15",
    title: { id: "Label bulat semua & ikon PDF baru", en: "All-round labels & new PDF icon" },
    bullets: {
      id: [
        "Semua label marketplace kini berlatar bulat seragam, warnanya tetap sesuai agensi masing-masing.",
        "Ikon PDF diganti desain baru (bingkai halaman merah dengan lipatan emas); thumbnail halaman pertama berada di belakang bingkai ikon.",
      ],
      en: [
        "All marketplace labels now use a uniform round background in each agency’s color.",
        "PDF icon replaced with the new design (red page frame with gold fold); the first-page thumbnail sits behind the icon frame.",
      ],
    },
  },
  {
    version: "0.33.0",
    date: "2026-12-15",
    title: { id: "Thumbnail di dalam ikon PDF", en: "Thumbnail inside the PDF icon" },
    bullets: {
      id: [
        "Halaman pertama PDF dirender di dalam area halaman kanan ikon PDF kustom, mengisi area kosong di sebelah kanannya.",
      ],
      en: [
        "The PDF first page is rendered inside the right page area of the custom PDF icon, filling its empty space.",
      ],
    },
  },
  {
    version: "0.32.0",
    date: "2026-12-15",
    title: { id: "Ikon PDF & ZIP/WinRAR kustom", en: "Custom PDF & ZIP/WinRAR icons" },
    bullets: {
      id: [
        "File .pdf, .zip, .rar, dan .7z kini memakai artwork SVG kustom dari Illustrator, menggantikan glyph bawaan Acrobat/WinRAR/7z.",
      ],
      en: [
        ".pdf, .zip, .rar, and .7z files now use custom SVG artwork from Illustrator, replacing the built-in Acrobat/WinRAR/7z glyphs.",
      ],
    },
  },
  {
    version: "0.31.0",
    date: "2026-12-15",
    title: { id: "Tag satu per item & default Sedang", en: "Single-select tags & Medium default" },
    bullets: {
      id: [
        "Tag kini single-select: memilih tag lain menggantikan yang lama, mengklik tag aktif melepasnya; aturan ditegakkan di lapisan penyimpanan termasuk untuk data lama.",
        "Tampilan ikon default berubah dari Ekstra Besar menjadi Sedang, termasuk migrasi satu kali untuk folder dan tab yang tersimpan.",
      ],
      en: [
        "Tags are now single-select: picking another tag replaces the previous one, clicking the active tag clears it; enforced centrally in the store, including legacy data.",
        "Default icon view changed from Extra Large to Medium, with a one-time migration for saved per-folder views and restored tabs.",
      ],
    },
  },
  {
    version: "0.30.0",
    date: "2026-12-15",
    title: { id: "Logo aplikasi baru", en: "New application logo" },
    bullets: {
      id: [
        "Logo aplikasi diganti dengan desain folder kuning berpil hijau-merah-biru, dikemas sebagai icon.ico multi-ukuran (16–256px) untuk exe, installer, dan taskbar.",
      ],
      en: [
        "Application logo replaced with the yellow folder design with a green-red-blue pill, packaged as a multi-size icon.ico (16–256px) for the exe, installer, and taskbar.",
      ],
    },
  },
  {
    version: "0.29.0",
    date: "2026-12-15",
    title: { id: "Thumbnail folder & pill tag folder dihapus", en: "Folder thumbnail & folder tag pills removed" },
    bullets: {
      id: [
        "Thumbnail isi folder yang mengintip dari balik panel depan dihapus karena tidak cocok dengan ikon folder kustom.",
        "Pill indikator tag Selesai/Berjalan/Belum di bawah nama folder dihilangkan (sudah terlihat dari ikon foldernya); pill pada file tidak berubah.",
      ],
      en: [
        "The folder-content thumbnail peeking behind the front panel was removed because it clashed with the custom folder icons.",
        "Tag pills under folder names for Selesai/Berjalan/Belum were removed (already shown by the folder artwork); file pills are unchanged.",
      ],
    },
  },
  {
    version: "0.28.0",
    date: "2026-12-15",
    title: { id: "Ikon folder kustom per tag", en: "Per-tag custom folder icons" },
    bullets: {
      id: [
        "Folder biasa dan folder bertag Selesai/Sedang Berjalan/Belum Selesai kini memakai artwork SVG masing-masing dari Illustrator.",
      ],
      en: [
        "Plain folders and Selesai/Sedang Berjalan/Belum Selesai tagged folders now use their own SVG artwork from Illustrator.",
      ],
    },
  },
  {
    version: "0.27.0",
    date: "2026-12-15",
    title: { id: "Warna tag hanya pada belakang folder", en: "Tag color only on the folder back" },
    bullets: {
      id: [
        "Desain ulang ikon folder seperti referensi yang diberikan, dan warna tag hanya mengubah panel belakang dan tab — panel depan selalu kuning.",
      ],
      en: [
        "Folder icon redesigned after the supplied reference, and tag color now affects only the back panel and tab — the front panel always stays yellow.",
      ],
    },
  },
  {
    version: "0.26.0",
    date: "2026-12-15",
    title: { id: "Folder tanpa bayangan, lebih membulat", en: "Shadowless, taller folder icon" },
    bullets: {
      id: [
        "Efek bayangan di bawah folder dihapus dan bentuk folder diperpanjang mengisi ruang bekas bayangan; rounded sudut dikurangi 60%.",
        "Thumbnail isi folder berada di dalam folder: folder kosong tampil polos, folder berisi menampilkan isinya (fitur ini kemudian dihapus lagi di 0.29.0).",
      ],
      en: [
        "The drop shadow under folders was removed and the folder lengthened to fill its place; corner rounding reduced by 60%.",
        "Folder content thumbnails sat inside the folder: empty folders plain, filled folders showing contents (this was later removed again in 0.29.0).",
      ],
    },
  },
  {
    version: "0.25.0",
    date: "2026-12-15",
    title: { id: "Thumbnail isi folder ala Windows", en: "Windows-style folder content thumbnails" },
    bullets: {
      id: [
        "File pertama di dalam folder (foto/video/dokumen) ditampilkan mengintip dari balik panel depan folder, dimuat malas saat terlihat dan di-cache per folder.",
      ],
      en: [
        "The first file inside a folder (photo/video/document) peeked out behind the front panel, lazily loaded when visible and cached per folder.",
      ],
    },
  },
  {
    version: "0.24.0",
    date: "2026-12-15",
    title: { id: "Bentuk folder membulat & label panel depan", en: "Rounded folder shape & front-panel labels" },
    bullets: {
      id: [
        "Ikon folder digambar ulang menyerupai folder Windows 11 yang lebar dengan sudut lebih membulat.",
        "Label marketplace ditempatkan pada panel depan folder mengikuti penanda referensi, dan tidak keluar dari folder pada skala besar.",
      ],
      en: [
        "Folder icon redrawn to resemble the wide Windows 11 folder with rounder corners.",
        "Marketplace labels placed on the folder front panel following the reference markers, without overflowing at large scales.",
      ],
    },
  },
  {
    version: "0.23.0",
    date: "2026-12-15",
    title: { id: "Pembeda video & skala ikon Explorer", en: "Video filmstrip badge & Explorer icon scales" },
    bullets: {
      id: [
        "Thumbnail video kini berbingkai filmstrip dengan tanda Play, membedakannya jelas dari foto dan file lain di semua tampilan ikon.",
        "Empat skala ikon (Kecil 48px, Sedang 96px, Besar 128px, Ekstra Besar 160px) disamakan proporsinya dengan Explorer, dan urutan menu Tampilkan diselaraskan.",
      ],
      en: [
        "Video thumbnails now carry a filmstrip frame with a play badge, clearly distinguishing them from photos and other files in icon views.",
        "The four icon densities (Small 48px, Medium 96px, Large 128px, Extra Large 160px) match Explorer proportions; the View menu order was aligned too.",
      ],
    },
  },
  {
    version: "0.22.0",
    date: "2026-12-15",
    title: { id: "Address bar paste path & folder berwarna tag", en: "Pasteable address bar & tag-colored folders" },
    bullets: {
      id: [
        "Address bar dapat diklik untuk diedit (klik segmen terakhir, area kosong, tombol pensil, atau Ctrl+L) — tempel path folder lain lalu Enter untuk berpindah, termasuk path bertanda kutip.",
        "Warna folder mengikuti tag pertamanya dan ikon label tampil di tengah folder; tampilan default sementara diubah ke Ekstra Besar (kemudian menjadi Sedang di 0.31.0).",
        "Tampilan Daftar (Detail) mulai tervirtualisasi agar folder besar tetap mulus.",
      ],
      en: [
        "The address bar can be clicked to edit (last segment, empty area, pencil button, or Ctrl+L) — paste another folder path and press Enter to navigate, quoted paths included.",
        "Folder color follows its first tag and label icons appear in the middle of the folder; the default view temporarily became Extra Large (later changed to Medium in 0.31.0).",
        "The Details list was virtualized so large folders stay smooth.",
      ],
    },
  },
  {
    version: "0.21.0",
    date: "2026-12-14",
    title: { id: "Stage 48 — Daftar/Detail/Konten & clipboard asli", en: "Stage 48 — List/Details/Content views & native clipboard" },
    bullets: {
      id: [
        "Tampilan Daftar/Detail/Konten baru, clipboard Windows asli (CF_HDROP), seret file keluar aplikasi, dan perintah Cetak/Edit/Putar foto.",
        "Menu konteks “Tampilkan opsi lainnya” ala menu klasik Windows 10 dengan submenu Kirim ke.",
      ],
      en: [
        "New List/Details/Content views, native Windows clipboard (CF_HDROP), dragging files out of the app, and Print/Edit/Rotate commands.",
        "Legacy “Show more options” context menu in classic Windows 10 style with a Send-to submenu.",
      ],
    },
  },
  {
    version: "0.11.0 – 0.20.0",
    date: "2026-12-12 – 2026-12-14",
    title: { id: "Fondasi aplikasi (Stage 37–47)", en: "Application foundation (Stages 37–47)" },
    bullets: {
      id: [
        "Tag & label marketplace multi-pilih, komentar per file, pencarian rekursif (#tag/@label), ekspor-impor metadata, dan ekspor siap unggah per marketplace.",
        "Tulis/baca metadata IPTC langsung di file, bantuan rename batch (termasuk berbasis tanggal EXIF), deteksi duplikat persis & gambar mirip.",
        "Folder virtual ZIP, Buka dengan dari registry Windows, favorit, integrasi WinRAR, pencarian isi file teks, pemetaan drive jaringan, dan ikon shell asli.",
        "Penandatanganan kode CI (self-signed) dan rilis otomatis dari tag lewat GitHub Actions.",
      ],
      en: [
        "Multi-select tags & marketplace labels, per-file comments, recursive search (#tag/@label), metadata export/import, and per-marketplace ready-to-upload exports.",
        "Read/write IPTC metadata directly in files, EXIF-date batch rename, exact & perceptual duplicate finding.",
        "Virtual ZIP folders, Open-with from the Windows registry, favorites, WinRAR integration, full-text file-content search, network drive mapping, and real shell icons.",
        "CI code signing (self-signed) and automated tag-driven releases via GitHub Actions.",
      ],
    },
  },
];
