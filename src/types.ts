export type ViewMode =
  | "small"
  | "medium"
  | "large"
  | "xlarge"
  | "list"
  | "details"
  | "tiles"
  | "content";
export type SortKey = "name" | "date" | "type" | "size";
export type GroupBy = "none" | SortKey;
export type SearchKind = "all" | "folder" | "document" | "image" | "video" | "music" | "other";
export type SearchDate = "all" | "today" | "week" | "month" | "year";
export type SearchSize = "all" | "empty" | "tiny" | "small" | "medium" | "large";

export interface FolderOpts {
  /** Sembunyikan ekstensi file yang dikenal (default Explorer). */
  hideExtensions: boolean;
  /** Tampilkan file/folder tersembunyi (titik & atribut). */
  showHidden: boolean;
  /** Tampilkan pratinjau halaman pertama PDF (fallback ke ikon Acrobat). */
  docPreviews: boolean;
  /** Pencarian rekursif ke subfolder. */
  recursiveSearch: boolean;
  /** Lokasi tab pertama saat aplikasi dibuka: "Home" | "Gallery" | "This PC". */
  startup: string;
  /** Pulihkan tab dari sesi terakhir saat aplikasi dibuka. */
  restoreSession: boolean;
}
export type Theme = "light" | "dark" | "darkgray" | "system";
