export type ViewMode = "small" | "medium" | "large" | "xlarge" | "list" | "tiles";
export type SortKey = "name" | "date" | "type" | "size";
export type GroupBy = "none" | SortKey;
export type SearchKind = "all" | "folder" | "document" | "image" | "video" | "music" | "other";

export interface FolderOpts {
  /** Sembunyikan ekstensi file yang dikenal (default Explorer). */
  hideExtensions: boolean;
  /** Tampilkan file/folder tersembunyi (titik & atribut). */
  showHidden: boolean;
  /** Pencarian rekursif ke subfolder. */
  recursiveSearch: boolean;
  /** Lokasi tab pertama saat aplikasi dibuka: "Home" | "Gallery" | "This PC". */
  startup: string;
  /** Pulihkan tab dari sesi terakhir saat aplikasi dibuka. */
  restoreSession: boolean;
}
export type Theme = "light" | "dark" | "system";
