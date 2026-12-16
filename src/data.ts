export type ItemKind = "folder" | "file" | "drive" | "shortcut";

export interface FsItem {
  id: string;
  name: string;
  kind: ItemKind;
  /** Uppercase extension, e.g. "DOCX" */
  ext?: string;
  bytes?: number;
  /** modified timestamp (ms) */
  ts?: number;
  /** created timestamp (ms) */
  created?: number;
  /** last accessed timestamp (ms) */
  accessed?: number;
  type?: string;
  /** location key to open a folder/drive */
  target?: string;
  /** CSS background used as a fake photo thumbnail */
  thumb?: string;
  /** absolute real path (Electron mode) — identity for metadata + thumbnails */
  absPath?: string;
  /** original location for Recycle Bin items */
  originalPath?: string;
  /** $I info file path for Recycle Bin items */
  infoPath?: string;
  /** fake filesystem path shown as subtitle */
  path?: string;
  totalBytes?: number;
  freeBytes?: number;
  /** cloud sync state: pinned = selalu di perangkat, online = hanya di cloud */
  cloud?: "pinned" | "online";
  /** archive the item lives in (virtual ZIP entries only) */
  zipPath?: string;
  /** full entry name / folder prefix inside the archive */
  zipEntry?: string;
}

export interface Crumb {
  label: string;
  key?: string;
}

export type ViewKind = "home" | "folder" | "pc" | "gallery" | "network" | "recycle" | "zip";

export interface FolderView {
  key: string;
  title: string;
  kind: ViewKind;
  crumbs: Crumb[];
  items: FsItem[];
}

const at = (iso: string) => new Date(iso).getTime();

const TYPE_BY_EXT: Record<string, string> = {
  DOCX: "Dokumen Microsoft Word",
  DOC: "Dokumen Microsoft Word",
  XLSX: "Lembar Kerja Microsoft Excel",
  XLS: "Lembar Kerja Microsoft Excel",
  PPTX: "Presentasi Microsoft PowerPoint",
  PDF: "File PDF",
  TXT: "File teks",
  JPG: "Gambar JPEG",
  JPEG: "Gambar JPEG",
  PNG: "Gambar PNG",
  MP3: "File audio MP3",
  WAV: "File audio WAV",
  MP4: "File video MP4",
  MKV: "File video MKV",
  ZIP: "File ZIP terkompresi",
  RAR: "File RAR terkompresi",
  ISO: "File Gambar ISO",
  EXE: "Aplikasi",
  LNK: "Pintasan",
  SYS: "File sistem",
  INI: "File konfigurasi",
  JSON: "File JSON",
  MD: "Dokumen Markdown",
};

export function typeOf(ext?: string): string {
  if (!ext) return "File";
  return TYPE_BY_EXT[ext] ?? `File ${ext}`;
}

let seq = 0;
const uid = (name: string) => `${name.replace(/\s+/g, "-").toLowerCase()}-${seq++}`;

const folder = (name: string, date: string, target?: string): FsItem => ({
  id: uid(name),
  name,
  kind: "folder",
  type: "Folder File",
  ts: at(date),
  target,
});

const file = (name: string, ext: string, bytes: number, date: string, extra: Partial<FsItem> = {}): FsItem => ({
  id: uid(name),
  name,
  kind: "file",
  ext,
  bytes,
  ts: at(date),
  type: typeOf(ext),
  ...extra,
});

const image = (name: string, bytes: number, date: string, thumb: string): FsItem =>
  file(name, name.split(".").pop()!.toUpperCase(), bytes, date, { thumb });

const shortcut = (name: string, date: string): FsItem => ({
  id: uid(name),
  name,
  kind: "shortcut",
  ext: "LNK",
  ts: at(date),
  type: "Pintasan",
});

const THUMBS = {
  sunset: "linear-gradient(180deg,#ffd894 0%,#ffad70 30%,#f2745f 56%,#5a4679 100%)",
  mountain: "linear-gradient(180deg,#d8ecff 0%,#a9d1ef 42%,#7ea87c 62%,#3d6647 100%)",
  ocean: "linear-gradient(180deg,#c8ecff 0%,#83d2ea 38%,#2f9fc6 58%,#17617e 100%)",
  cat: "linear-gradient(135deg,#f8ddb8 0%,#e3a56d 48%,#8a5836 100%)",
  night: "linear-gradient(180deg,#0c1428 0%,#24345b 52%,#54306f 100%)",
  flower: "linear-gradient(135deg,#ffe7f2 0%,#ffa8c9 44%,#8b3f64 100%)",
  city: "linear-gradient(180deg,#e2ebf6 0%,#8fa9c6 58%,#3f5470 100%)",
  forest: "linear-gradient(180deg,#e2f1e5 0%,#94c9a6 46%,#2c6448 100%)",
} as const;

/* ------------------------------------------------------------------ */
/*  Folder contents                                                    */
/* ------------------------------------------------------------------ */

const desktopItems: FsItem[] = [
  folder("Tugas Kuliah", "2026-12-08T19:20:00", "Documents/Kuliah"),
  folder("Kerjaan", "2026-12-05T10:05:00", "Documents/Pekerjaan"),
  image("Screenshot 2026-12-09 141022.png", 438_271, "2026-12-09T14:10:00", THUMBS.city),
  file("Catatan.txt", "TXT", 2_048, "2026-12-07T22:41:00"),
  shortcut("Microsoft Edge", "2026-11-28T09:12:00"),
  shortcut("Steam", "2026-10-14T18:33:00"),
  file("Rekaman Zoom 2026-12-02.mp4", "MP4", 87_240_704, "2026-12-02T15:58:00"),
];

const downloadItems: FsItem[] = [
  file("VSCodeUserSetup-x64-1.96.exe", "EXE", 96_468_992, "2026-12-08T21:02:00"),
  file("ubuntu-24.04-desktop-amd64.iso", "ISO", 6_120_652_800, "2026-12-06T23:14:00"),
  image("foto_liburan.jpg", 3_624_960, "2026-11-30T08:45:00", THUMBS.sunset),
  file("project-baru.zip", "ZIP", 12_582_912, "2026-11-27T13:22:00"),
  file("Laporan Final.docx", "DOCX", 1_843_200, "2026-12-09T09:31:00"),
  file("lagu-favorit.mp3", "MP3", 7_864_320, "2026-11-19T19:07:00"),
];

const documentItems: FsItem[] = [
  folder("Kuliah", "2026-12-08T19:22:00", "Documents/Kuliah"),
  folder("Pekerjaan", "2026-12-05T10:06:00", "Documents/Pekerjaan"),
  folder("Keuangan", "2026-11-21T16:40:00", "Documents/Keuangan"),
  file("Laporan Tahunan 2026.docx", "DOCX", 2_469_888, "2026-12-09T21:14:00"),
  file("Proposal Proyek.pdf", "PDF", 1_152_614, "2026-12-08T11:35:00"),
  file("Budget 2026.xlsx", "XLSX", 497_664, "2026-12-04T14:02:00"),
  file("Catatan Rapat.txt", "TXT", 4_096, "2026-12-03T09:48:00"),
  file("Presentasi Q4.pptx", "PPTX", 9_122_816, "2026-11-29T17:26:00"),
];

const pictureItems: FsItem[] = [
  folder("Kamera", "2026-12-01T10:12:00", "Pictures/Kamera"),
  folder("Screenshots", "2026-12-09T14:10:00", "Pictures/Screenshots"),
  folder("Wallpaper", "2026-11-15T08:30:00", "Pictures/Wallpaper"),
  image("senja-di-pantai.jpg", 4_823_040, "2026-12-02T17:44:00", THUMBS.sunset),
  image("gunung-rinjani.jpg", 5_662_720, "2026-11-26T06:12:00", THUMBS.mountain),
  image("laut-biru.jpg", 3_355_443, "2026-11-24T13:20:00", THUMBS.ocean),
  image("kucing-oren.png", 1_887_436, "2026-11-20T20:15:00", THUMBS.cat),
  image("langit-malam.jpg", 6_291_456, "2026-11-18T22:05:00", THUMBS.night),
  image("bunga-tulip.jpg", 2_621_440, "2026-11-11T09:36:00", THUMBS.flower),
  image("kota-di-sore.jpg", 4_194_304, "2026-11-05T16:52:00", THUMBS.city),
];

const musicItems: FsItem[] = [
  file("Hindia - Evaluasi.mp3", "MP3", 9_437_184, "2026-12-01T20:18:00"),
  file("Pamungkas - To The Bone.mp3", "MP3", 8_912_896, "2026-11-22T18:04:00"),
  file("Tulus - Hati-Hati di Jalan.mp3", "MP3", 10_223_616, "2026-11-14T21:30:00"),
  file("Nadin Amizah - Bertaut.mp3", "MP3", 8_388_608, "2026-10-30T19:45:00"),
  file("Lo-fi Study Beats.wav", "WAV", 58_720_256, "2026-10-21T07:12:00"),
];

const videoItems: FsItem[] = [
  folder("Rekaman", "2026-12-02T16:10:00", "Videos/Rekaman"),
  file("Liburan Bali 2026.mp4", "MP4", 1_234_567_890, "2026-12-07T20:02:00"),
  file("Tutorial React Dasar.mp4", "MP4", 412_090_368, "2026-11-25T10:41:00"),
  file("Konser 2026.mkv", "MKV", 2_345_678_901, "2026-10-08T22:15:00"),
];

const thisPcItems: FsItem[] = [
  folder("Desktop", "2026-12-09T14:10:00", "Desktop"),
  folder("Dokumen", "2026-12-09T21:14:00", "Documents"),
  folder("Unduhan", "2026-12-08T21:02:00", "Downloads"),
  folder("Gambar", "2026-12-02T17:44:00", "Pictures"),
  folder("Musik", "2026-12-01T20:18:00", "Music"),
  folder("Video", "2026-12-07T20:02:00", "Videos"),
  {
    id: "drive-c",
    name: "Local Disk (C:)",
    kind: "drive",
    type: "Local Disk",
    totalBytes: 511_101_204_480,
    freeBytes: 103_809_564_672,
  },
  {
    id: "drive-d",
    name: "Data (D:)",
    kind: "drive",
    type: "Local Disk",
    totalBytes: 1_000_202_092_544,
    freeBytes: 648_355_921_920,
  },
];

const cDriveItems: FsItem[] = [
  folder("PerfLogs", "2026-09-02T08:00:00"),
  folder("Program Files", "2026-12-05T09:41:00"),
  folder("Program Files (x86)", "2026-12-05T09:41:00"),
  folder("Users", "2026-12-09T21:14:00", "C:/Users"),
  folder("Windows", "2026-12-08T07:12:00"),
  file("pagefile.sys", "SYS", 8_589_934_592, "2026-12-10T07:58:00"),
  file("swapfile.sys", "SYS", 268_435_456, "2026-12-10T07:58:00"),
];

const usersItems: FsItem[] = [
  folder("Humas", "2026-12-09T21:14:00", "C:/Users/Humas"),
  folder("Public", "2026-10-01T11:20:00"),
  folder("Default", "2026-09-02T08:00:00"),
];

const humasItems: FsItem[] = [
  folder("Desktop", "2026-12-09T14:10:00", "Desktop"),
  folder("Documents", "2026-12-09T21:14:00", "Documents"),
  folder("Downloads", "2026-12-08T21:02:00", "Downloads"),
  folder("Music", "2026-12-01T20:18:00", "Music"),
  folder("Pictures", "2026-12-02T17:44:00", "Pictures"),
  folder("Videos", "2026-12-07T20:02:00", "Videos"),
  file("NTUSER.DAT", "INI", 12_582_912, "2026-12-10T08:01:00"),
];

const kuliahItems: FsItem[] = [
  file("Tugas Struktur Data.docx", "DOCX", 512_000, "2026-12-08T19:20:00"),
  file("Makalah Algoritma.pdf", "PDF", 1_048_576, "2026-12-01T10:05:00"),
  file("Jadwal Semester Ganjil.xlsx", "XLSX", 92_160, "2026-11-28T08:30:00"),
  file("Catatan Kuliah.txt", "TXT", 8_192, "2026-11-26T21:12:00"),
  image("Foto Kelas.jpg", 3_145_728, "2026-11-15T15:40:00", THUMBS.forest),
];

const pekerjaanItems: FsItem[] = [
  file("Rencana Proyek Q1 2027.docx", "DOCX", 638_976, "2026-12-05T10:08:00"),
  file("Invoice-2026-012.pdf", "PDF", 204_800, "2026-12-04T17:22:00"),
  file("Data Klien.xlsx", "XLSX", 1_048_576, "2026-11-30T11:40:00"),
  file("Draft Kontrak.pdf", "PDF", 512_000, "2026-11-27T09:15:00"),
];

const keuanganItems: FsItem[] = [
  file("Budget 2027.xlsx", "XLSX", 486_400, "2026-11-21T16:40:00"),
  file("Rekening Koran Nov.pdf", "PDF", 307_200, "2026-11-15T14:05:00"),
  file("Pajak 2026.xlsx", "XLSX", 215_040, "2026-11-02T10:30:00"),
];

const screenshotsItems: FsItem[] = [
  image("Screenshot 2026-12-09 141022.png", 438_271, "2026-12-09T14:10:00", THUMBS.city),
  image("Screenshot 2026-12-08 093311.png", 292_864, "2026-12-08T09:33:00", THUMBS.flower),
  image("Screenshot 2026-12-01 201544.png", 512_000, "2026-12-01T20:15:00", THUMBS.night),
];

const rekamanItems: FsItem[] = [
  file("Rekaman Zoom 2026-12-02.mp4", "MP4", 87_240_704, "2026-12-02T16:10:00"),
  file("Rekaman Rapat 2026-11-18.mp4", "MP4", 154_140_672, "2026-11-18T11:30:00"),
];

const networkItems: FsItem[] = [
  { id: "net-nas", name: "NAS-Rumah (\\\\192.168.1.10)", kind: "drive", type: "Folder Jaringan", ts: at("2026-12-09T20:00:00") },
  { id: "net-printer", name: "Printer Dapur (\\\\192.168.1.20)", kind: "drive", type: "Printer Jaringan", ts: at("2026-11-30T08:00:00") },
];

/* ------------------------------------------------------------------ */
/*  Home / Gallery                                                     */
/* ------------------------------------------------------------------ */

export const QUICK_ACCESS: FsItem[] = [
  { ...folder("Desktop", "2026-12-09T14:10:00", "Desktop"), path: "C:\\Users\\Humas\\Desktop" },
  { ...folder("Unduhan", "2026-12-08T21:02:00", "Downloads"), path: "C:\\Users\\Humas\\Downloads" },
  { ...folder("Dokumen", "2026-12-09T21:14:00", "Documents"), path: "C:\\Users\\Humas\\Documents" },
  { ...folder("Gambar", "2026-12-02T17:44:00", "Pictures"), path: "C:\\Users\\Humas\\Pictures" },
  { ...folder("Musik", "2026-12-01T20:18:00", "Music"), path: "C:\\Users\\Humas\\Music" },
  { ...folder("Video", "2026-12-07T20:02:00", "Videos"), path: "C:\\Users\\Humas\\Videos" },
];

export const RECENT_FILES: FsItem[] = [
  { ...file("Laporan Tahunan 2026.docx", "DOCX", 2_469_888, "2026-12-09T21:14:00"), path: "Dokumen" },
  { ...file("Laporan Final.docx", "DOCX", 1_843_200, "2026-12-09T09:31:00"), path: "Unduhan" },
  { ...image("Screenshot 2026-12-09 141022.png", 438_271, "2026-12-09T14:10:00", THUMBS.city), path: "Desktop" },
  { ...file("Tugas Struktur Data.docx", "DOCX", 512_000, "2026-12-08T19:20:00"), path: "Dokumen\\Kuliah" },
  { ...file("VSCodeUserSetup-x64-1.96.exe", "EXE", 96_468_992, "2026-12-08T21:02:00"), path: "Unduhan" },
  { ...file("Proposal Proyek.pdf", "PDF", 1_152_614, "2026-12-08T11:35:00"), path: "Dokumen" },
];

export const GALLERY_ITEMS: FsItem[] = [
  ...pictureItems.filter((i) => !!i.thumb),
  ...screenshotsItems,
  ...desktopItems.filter((i) => !!i.thumb),
  ...downloadItems.filter((i) => !!i.thumb),
]
  .filter((item, index, all) => all.findIndex((other) => other.name === item.name) === index)
  .sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));

/* ------------------------------------------------------------------ */
/*  View registry                                                      */
/* ------------------------------------------------------------------ */

const pcCrumbs: Crumb[] = [{ label: "PC Ini", key: "This PC" }];

export const VIEWS: Record<string, FolderView> = {
  Home: {
    key: "Home",
    title: "Beranda",
    kind: "home",
    crumbs: [{ label: "Beranda", key: "Home" }],
    items: [...QUICK_ACCESS, ...RECENT_FILES],
  },
  Gallery: {
    key: "Gallery",
    title: "Galeri",
    kind: "gallery",
    crumbs: [{ label: "Beranda", key: "Home" }, { label: "Galeri", key: "Gallery" }],
    items: GALLERY_ITEMS,
  },
  OneDrive: {
    key: "OneDrive",
    title: "OneDrive",
    kind: "folder",
    crumbs: [{ label: "OneDrive", key: "OneDrive" }],
    items: [
      folder("Dokumen", "2026-12-07T10:12:00"),
      folder("Gambar", "2026-12-03T18:30:00"),
      folder("Cadangan Ponsel", "2026-11-29T07:20:00"),
      file("CV Humas 2026.docx", "DOCX", 348_160, "2026-12-08T09:15:00"),
      file("Scan KTP.jpg", "JPG", 1_572_864, "2026-10-12T13:40:00", { thumb: THUMBS.city }),
    ],
  },
  Desktop: {
    key: "Desktop",
    title: "Desktop",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Desktop", key: "Desktop" }],
    items: desktopItems,
  },
  Downloads: {
    key: "Downloads",
    title: "Unduhan",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Unduhan", key: "Downloads" }],
    items: downloadItems,
  },
  Documents: {
    key: "Documents",
    title: "Dokumen",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Dokumen", key: "Documents" }],
    items: documentItems,
  },
  "Documents/Kuliah": {
    key: "Documents/Kuliah",
    title: "Kuliah",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Dokumen", key: "Documents" }, { label: "Kuliah", key: "Documents/Kuliah" }],
    items: kuliahItems,
  },
  "Documents/Pekerjaan": {
    key: "Documents/Pekerjaan",
    title: "Pekerjaan",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Dokumen", key: "Documents" }, { label: "Pekerjaan", key: "Documents/Pekerjaan" }],
    items: pekerjaanItems,
  },
  "Documents/Keuangan": {
    key: "Documents/Keuangan",
    title: "Keuangan",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Dokumen", key: "Documents" }, { label: "Keuangan", key: "Documents/Keuangan" }],
    items: keuanganItems,
  },
  Pictures: {
    key: "Pictures",
    title: "Gambar",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Gambar", key: "Pictures" }],
    items: pictureItems,
  },
  "Pictures/Screenshots": {
    key: "Pictures/Screenshots",
    title: "Screenshots",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Gambar", key: "Pictures" }, { label: "Screenshots", key: "Pictures/Screenshots" }],
    items: screenshotsItems,
  },
  "Pictures/Kamera": {
    key: "Pictures/Kamera",
    title: "Kamera",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Gambar", key: "Pictures" }, { label: "Kamera", key: "Pictures/Kamera" }],
    items: pictureItems.filter((i) => !!i.thumb).slice(0, 4),
  },
  "Pictures/Wallpaper": {
    key: "Pictures/Wallpaper",
    title: "Wallpaper",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Gambar", key: "Pictures" }, { label: "Wallpaper", key: "Pictures/Wallpaper" }],
    items: [image("wallpaper-gunung.jpg", 4_718_592, "2026-11-15T08:30:00", THUMBS.mountain)],
  },
  Music: {
    key: "Music",
    title: "Musik",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Musik", key: "Music" }],
    items: musicItems,
  },
  Videos: {
    key: "Videos",
    title: "Video",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Video", key: "Videos" }],
    items: videoItems,
  },
  "Videos/Rekaman": {
    key: "Videos/Rekaman",
    title: "Rekaman",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Video", key: "Videos" }, { label: "Rekaman", key: "Videos/Rekaman" }],
    items: rekamanItems,
  },
  "This PC": {
    key: "This PC",
    title: "PC Ini",
    kind: "pc",
    crumbs: pcCrumbs,
    items: thisPcItems,
  },
  "C:": {
    key: "C:",
    title: "Disk Lokal (C:)",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Disk Lokal (C:)", key: "C:" }],
    items: cDriveItems,
  },
  "C:/Users": {
    key: "C:/Users",
    title: "Users",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Disk Lokal (C:)", key: "C:" }, { label: "Users", key: "C:/Users" }],
    items: usersItems,
  },
  "C:/Users/Humas": {
    key: "C:/Users/Humas",
    title: "Humas",
    kind: "folder",
    crumbs: [
      ...pcCrumbs,
      { label: "Disk Lokal (C:)", key: "C:" },
      { label: "Users", key: "C:/Users" },
      { label: "Humas", key: "C:/Users/Humas" },
    ],
    items: humasItems,
  },
  "D:": {
    key: "D:",
    title: "Data (D:)",
    kind: "folder",
    crumbs: [...pcCrumbs, { label: "Data (D:)", key: "D:" }],
    items: [
      folder("Backup", "2026-12-01T09:00:00"),
      folder("Film", "2026-11-20T20:30:00"),
      folder("Project", "2026-12-07T15:12:00"),
      file("backup-2026-12-01.zip", "ZIP", 4_294_967_296, "2026-12-01T09:02:00"),
    ],
  },
  RecycleBin: {
    key: "RecycleBin",
    title: "Recycle Bin",
    kind: "recycle",
    crumbs: [{ label: "Recycle Bin", key: "RecycleBin" }],
    items: [
      {
        id: "rb-1",
        name: "laporan-lama.docx",
        kind: "file",
        ext: "DOCX",
        bytes: 512_000,
        ts: at("2026-12-09T10:00:00"),
        type: "Dokumen Microsoft Word",
        originalPath: "C:\\Users\\Humas\\Documents\\laporan-lama.docx",
      },
      {
        id: "rb-2",
        name: "foto-liburan.jpg",
        kind: "file",
        ext: "JPG",
        bytes: 3_624_960,
        ts: at("2026-12-08T08:45:00"),
        type: "Gambar JPEG",
        thumb: THUMBS.sunset,
        originalPath: "C:\\Users\\Humas\\Pictures\\foto-liburan.jpg",
      },
    ],
  },
  Shelf: {
    key: "Shelf",
    title: "Shelf",
    kind: "folder",
    crumbs: [{ label: "Shelf", key: "Shelf" }],
    items: [],
  },
  KindPictures: {
    key: "KindPictures",
    title: "Pictures",
    kind: "folder",
    crumbs: [{ label: "Pictures", key: "KindPictures" }],
    items: [],
  },
  KindDocuments: {
    key: "KindDocuments",
    title: "Documents",
    kind: "folder",
    crumbs: [{ label: "Documents", key: "KindDocuments" }],
    items: [],
  },
  KindVideos: {
    key: "KindVideos",
    title: "Videos",
    kind: "folder",
    crumbs: [{ label: "Videos", key: "KindVideos" }],
    items: [],
  },
  KindMusic: {
    key: "KindMusic",
    title: "Music",
    kind: "folder",
    crumbs: [{ label: "Music", key: "KindMusic" }],
    items: [],
  },
  KindArchives: {
    key: "KindArchives",
    title: "Archives",
    kind: "folder",
    crumbs: [{ label: "Archives", key: "KindArchives" }],
    items: [],
  },
  GlobalSearch: {
    key: "GlobalSearch",
    title: "Global Search",
    kind: "folder",
    crumbs: [{ label: "Global Search", key: "GlobalSearch" }],
    items: [],
  },
  Network: {
    key: "Network",
    title: "Jaringan",
    kind: "network",
    crumbs: [{ label: "Jaringan", key: "Network" }],
    items: networkItems,
  },
};

export function getView(key: string): FolderView {
  const found = VIEWS[key];
  if (found) return found;

  const parts = key.split("/");
  const crumbs: Crumb[] = [...pcCrumbs];
  let acc = "";
  for (const part of parts) {
    acc = acc ? `${acc}/${part}` : part;
    crumbs.push({ label: VIEWS[acc]?.title ?? part, key: acc });
  }
  const title = crumbs[crumbs.length - 1].label;
  return {
    key,
    title,
    kind: "folder",
    crumbs,
    items: [],
  };
}

/** Resolve a typed path like "Dokumen/Kuliah" or "dokumen" to a view key. */
export function resolvePath(raw: string): string | null {
  const input = raw.trim().replace(/\\/g, "/").replace(/\s*>\s*/g, "/").toLowerCase();
  if (!input) return null;
  const direct = Object.keys(VIEWS).find((k) => k.toLowerCase() === input);
  if (direct) return direct;
  for (const view of Object.values(VIEWS)) {
    if (view.title.toLowerCase() === input) return view.key;
    const last = view.crumbs[view.crumbs.length - 1];
    if (last.label.toLowerCase() === input && last.key) return last.key;
  }
  return null;
}
