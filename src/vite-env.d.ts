/// <reference types="vite/client" />
import type { ItemMeta, TagDef } from "./meta";

declare global {
  interface FsRawItem {
    name: string;
    path: string;
    infoPath?: string;
    originalPath?: string;
    deletedAt?: number;
    isDirectory: boolean;
    size: number;
    mtime: number;
    birthtime?: number;
    atime?: number;
    ext: string;
    cloud?: "pinned" | "online";
  }

  interface ContentHit {
    path: string;
    name: string;
    snippet: string;
    size: number;
    mtime: number;
  }

  interface FsDriveInfo {
    letter: string;
    path: string;
    label: string;
    total: number;
    free: number;
    type: number;
  }

  interface FsShellFolders {
    home: string;
    desktop: string;
    documents: string;
    downloads: string;
    pictures: string;
    music: string;
    videos: string;
    onedrive: string;
  }

  interface FsSystemInfo {
    folders: FsShellFolders;
    drives: FsDriveInfo[];
  }

  interface WinApiFs {
    listDir: (dir: string, includeHidden?: boolean, cloudHint?: boolean) => Promise<FsRawItem[]>;
    listMappedDrives: () => Promise<{ letter: string; unc: string }[]>;
    mapNetworkDrive: (opts: {
      letter: string;
      unc: string;
      user?: string;
      password?: string;
      persistent?: boolean;
    }) => Promise<{ ok: boolean; output: string }>;
    disconnectNetworkDrive: (letter: string) => Promise<{ ok: boolean }>;
    searchContent: (
      root: string,
      query: string,
      recursive?: boolean,
    ) => Promise<{ results: ContentHit[]; scanned: number }>;
    listImages: (dir: string) => Promise<FsRawItem[]>;
    stat: (p: string) => Promise<FsRawItem | null>;
    systemInfo: () => Promise<FsSystemInfo>;
    rename: (oldPath: string, newName: string) => Promise<string>;
    copyItems: (sources: string[], destDir: string, mode: "copy" | "move") => Promise<string[]>;
    trash: (paths: string[]) => Promise<boolean>;
    openPath: (p: string) => Promise<string | null>;
    createEmpty: (dir: string, kind: "folder" | "text") => Promise<string>;
    dirSize: (dir: string) => Promise<{ bytes: number; files: number; truncated: boolean }>;
    getAttribs: (p: string) => Promise<{ hidden: boolean; readonly: boolean } | null>;
    setAttribs: (
      p: string,
      hidden: boolean,
      readonly: boolean,
    ) => Promise<{ hidden: boolean; readonly: boolean } | null>;
    zip: (sources: string[], destDir: string) => Promise<string>;
    unzip: (zipPath: string, destDir: string) => Promise<string>;
    search: (root: string, includeHidden?: boolean) => Promise<{ items: FsRawItem[]; truncated: boolean }>;
    planCopy: (
      sources: string[],
      destDir: string,
    ) => Promise<{ plan: CopyPlanEntry[]; invalid: string[] }>;
    copyWithPlan: (
      plan: CopyPlanEntry[],
      mode: "copy" | "move",
      decisions: Record<string, string>,
      opId: string,
    ) => Promise<{ created: string[]; moved: string[] }>;
    cancelCopy: (opId: string) => Promise<boolean>;
    createShortcut: (targetPath: string, destDir: string) => Promise<string>;
    createShortcutNamed: (targetPath: string, destDir: string, linkName: string) => Promise<string>;
    pickFile: () => Promise<string | null>;
    openWith: (appPath: string, filePath: string) => Promise<boolean>;
    openWithEntry: (entry: OpenWithAppEntry, filePath: string) => Promise<boolean>;
    getArchiveTools: () => Promise<{ winrar: string | null }>;
    winrar: (p: string, mode: "open" | "extract-dialog" | "extract-to" | "extract-here") => Promise<boolean>;
    openStoreSearch: (query: string) => Promise<boolean>;
    pickApp: () => Promise<string | null>;
    clipboardSetFiles: (paths: string[], cut: boolean) => Promise<boolean>;
    clipboardGetFiles: () => Promise<{ paths: string[]; cut: boolean }>;
    printFile: (p: string) => Promise<boolean>;
    editFile: (p: string) => Promise<boolean>;
    setWallpaper: (p: string) => Promise<boolean>;
    rotateImage: (p: string, direction: "left" | "right") => Promise<number | null>;
    startDrag: (paths: string[]) => Promise<boolean>;
    listRecycleBin: () => Promise<FsRawItem[]>;
    restoreRecycle: (infoPaths: string[]) => Promise<string[]>;
    deleteForever: (infoPaths: string[]) => Promise<number>;
    emptyRecycle: () => Promise<number>;
    getExif: (p: string) => Promise<ExifInfo | null>;
    writeText: (file: string, content: string) => Promise<string>;
    saveBinary: (file: string, data: ArrayBuffer | Uint8Array) => Promise<string>;
    searchGlobal: (q: string) => Promise<FsRawItem[]>;
    listKind: (dirs: string[], exts: string[]) => Promise<FsRawItem[]>;
    archiveList: (p: string) => Promise<ZipEntry[]>;
    indexBuild: () => Promise<{ count: number; truncated: boolean }>;
    indexStatus: () => Promise<{ built: boolean; count: number | null; builtAt: number | null }>;
    searchIndex: (q: string) => Promise<FsRawItem[] | null>;
    hashFile: (p: string) => Promise<string>;
    readText: (file: string) => Promise<string>;
    renameMany: (pairs: { src: string; name: string }[]) => Promise<string[]>;
    findDuplicates: (root: string) => Promise<{ groups: DupGroup[]; scanned: number }>;
    findSimilarImages: (
      root: string,
      maxDist: number,
    ) => Promise<{ groups: DupGroup[]; scanned: number }>;
    zipList: (zipPath: string) => Promise<ZipEntry[]>;
    zipExtract: (zipPath: string, targets: string[], destDir: string) => Promise<string[]>;
    zipOpen: (zipPath: string, entryName: string) => Promise<string | null>;
    pickFolder: () => Promise<string | null>;
    listNetworkComputers: () => Promise<string[]>;
    listNetworkShares: (host: string) => Promise<NetShare[]>;
    getFileIcon: (p: string) => Promise<string | null>;
    getShellThumb: (p: string) => Promise<string | null>;
    openTerminalIn: (dir: string) => Promise<boolean>;
    getDefaultApp: (ext: string) => Promise<{ progId: string; name: string } | null>;
    openWithApps: (p: string) => Promise<OpenWithAppEntry[]>;
    writeImageMetadata: (
      p: string,
      meta: { keywords: string[]; caption: string; title?: string },
    ) => Promise<number>;
    readImageMetadata: (
      p: string,
    ) => Promise<{ title: string; caption: string; keywords: string[] }>;
    openProperties: (p: string) => Promise<boolean>;
    getDriveLink: (p: string) => Promise<string | null>;
    isDrivePinned: (p: string) => Promise<boolean>;
    setDrivePinned: (p: string, on: boolean) => Promise<boolean>;
  }

  interface DupGroup {
    hash: string;
    size: number;
    files: string[];
    /** Similar-image mode only: largest perceptual distance inside the group. */
    maxDist?: number;
  }

  interface ZipEntry {
    name: string;
    isDir: boolean;
    size: number;
    compressedSize: number;
    mtime: number;
    method: number;
  }

  interface NetShare {
    name: string;
    type: string;
  }

  interface ExifInfo {
    make?: string;
    model?: string;
    lens?: string;
    dateTaken?: string;
    dateTakenTs?: number;
    exposure?: number;
    fNumber?: number;
    iso?: number;
    focalMm?: number;
    focal35Mm?: number;
    width?: number;
    height?: number;
    gps?: { lat: number; lon: number };
  }

  interface CopyPlanEntry {
    src: string;
    dest: string;
    conflict: boolean;
    isDirectory: boolean;
  }

  interface OpenWithAppEntry {
    label: string;
    exe?: string;
    progId?: string;
    appId?: string;
    command?: string;
    icon?: string;
    iconUrl?: string;
  }

  interface StoreData {
    tags: TagDef[];
    meta: Record<string, ItemMeta>;
  }

  interface WinApiStore {
    get: () => Promise<StoreData | null>;
    set: (data: StoreData) => Promise<boolean>;
  }

  interface WinApi {
    minimize: () => void;
    toggleMaximize: () => void;
    close: () => void;
    getWindowBounds: () => Promise<{ x: number; y: number; width: number; height: number } | null>;
    copyText: (text: string) => Promise<boolean>;
    newWindow: (opts: {
      loc?: string;
      view?: string;
      sortKey?: string;
      sortDir?: number;
      groupBy?: string;
    }) => Promise<boolean>;
    isMaximized: () => Promise<boolean>;
    setZoom?: (factor: number) => void;
    onMaximizeChange: (cb: (state: { maximized: boolean }) => void) => () => void;
    initialArgs?: string[];
    onOpenPath?: (cb: (path: string) => void) => () => void;
    fs?: WinApiFs;
    store?: WinApiStore;
    onCopyProgress?: (
      cb: (p: { opId: string; mode: string; current: string; done: number; total: number }) => void,
    ) => () => void;
    getPathForFile?: (file: File) => string;
    checkForUpdates?: () => Promise<boolean>;
    downloadUpdate?: () => Promise<boolean>;
    cancelUpdate?: () => Promise<boolean>;
    installUpdate?: () => Promise<boolean>;
    onUpdateEvent?: (
      kind: "available" | "notAvailable" | "progress" | "downloaded" | "cancelled" | "error",
      cb: (payload: {
        version?: string;
        releaseNotes?: string;
        message?: string;
        percent?: number;
        transferred?: number;
        total?: number;
        bytesPerSecond?: number;
      }) => void,
    ) => () => void;
  }

  interface Window {
    winApi?: WinApi;
  }
}

export {};
