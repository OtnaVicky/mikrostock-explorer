const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("winApi", {
  minimize: () => ipcRenderer.send("window:minimize"),
  toggleMaximize: () => ipcRenderer.send("window:toggle-maximize"),
  close: () => ipcRenderer.send("window:close"),
  getWindowBounds: () => ipcRenderer.invoke("window:bounds"),
  copyText: (text) => ipcRenderer.invoke("app:copy-text", text),
  newWindow: (opts) => ipcRenderer.invoke("window:new", opts),
  isMaximized: () => ipcRenderer.invoke("window:is-maximized"),
  setZoom: (factor) => ipcRenderer.send("window:set-zoom", factor),
  onMaximizeChange: (cb) => {
    const listener = (_event, state) => cb(state);
    ipcRenderer.on("window:state", listener);
    return () => ipcRenderer.removeListener("window:state", listener);
  },
  initialArgs: process.argv.filter((a) => a.startsWith("--mse-")),
  onOpenPath: (cb) => {
    const listener = (_event, p) => cb(p);
    ipcRenderer.on("nav:open-path", listener);
    return () => ipcRenderer.removeListener("nav:open-path", listener);
  },
  fs: {
    listDir: (dir, includeHidden, cloudHint) =>
      ipcRenderer.invoke("fs:list-dir", dir, includeHidden, cloudHint),
    listMappedDrives: () => ipcRenderer.invoke("fs:list-mapped-drives"),
    mapNetworkDrive: (opts) => ipcRenderer.invoke("fs:map-drive", opts),
    disconnectNetworkDrive: (letter) => ipcRenderer.invoke("fs:disconnect-drive", letter),
    searchContent: (root, query, recursive) =>
      ipcRenderer.invoke("fs:search-content", root, query, recursive),
    listImages: (dir) => ipcRenderer.invoke("fs:list-images", dir),
    stat: (p) => ipcRenderer.invoke("fs:stat", p),
    systemInfo: () => ipcRenderer.invoke("fs:system-info"),
    rename: (oldPath, newName) => ipcRenderer.invoke("fs:rename", oldPath, newName),
    copyItems: (sources, destDir, mode) => ipcRenderer.invoke("fs:copy-items", sources, destDir, mode),
    trash: (paths) => ipcRenderer.invoke("fs:trash", paths),
    openPath: (p) => ipcRenderer.invoke("fs:open-path", p),
    createEmpty: (dir, kind) => ipcRenderer.invoke("fs:create-empty", dir, kind),
    dirSize: (dir) => ipcRenderer.invoke("fs:dir-size", dir),
    getAttribs: (p) => ipcRenderer.invoke("fs:get-attribs", p),
    setAttribs: (p, hidden, readonly) => ipcRenderer.invoke("fs:set-attribs", p, hidden, readonly),
    zip: (sources, destDir) => ipcRenderer.invoke("fs:zip", sources, destDir),
    unzip: (zipPath, destDir) => ipcRenderer.invoke("fs:unzip", zipPath, destDir),
    search: (root, includeHidden) => ipcRenderer.invoke("fs:search", root, includeHidden),
    planCopy: (sources, destDir) => ipcRenderer.invoke("fs:plan-copy", sources, destDir),
    copyWithPlan: (plan, mode, decisions, opId) =>
      ipcRenderer.invoke("fs:copy-with-plan", plan, mode, decisions, opId),
    cancelCopy: (opId) => ipcRenderer.invoke("fs:cancel-copy", opId),
    createShortcut: (targetPath, destDir) => ipcRenderer.invoke("fs:create-shortcut", targetPath, destDir),
    createShortcutNamed: (targetPath, destDir, linkName) =>
      ipcRenderer.invoke("fs:create-shortcut-named", targetPath, destDir, linkName),
    pickFile: () => ipcRenderer.invoke("fs:pick-file"),
    openWith: (appPath, filePath) => ipcRenderer.invoke("fs:open-with", appPath, filePath),
    openWithEntry: (entry, filePath) => ipcRenderer.invoke("fs:open-with-entry", entry, filePath),
    getArchiveTools: () => ipcRenderer.invoke("fs:archive-tools"),
    winrar: (p, mode) => ipcRenderer.invoke("fs:winrar", p, mode),
    openStoreSearch: (query) => ipcRenderer.invoke("fs:open-store", query),
    pickApp: () => ipcRenderer.invoke("fs:pick-app"),
    clipboardSetFiles: (paths, cut) => ipcRenderer.invoke("fs:clipboard-set-files", paths, !!cut),
    clipboardGetFiles: () => ipcRenderer.invoke("fs:clipboard-get-files"),
    printFile: (p) => ipcRenderer.invoke("fs:print", p),
    editFile: (p) => ipcRenderer.invoke("fs:edit", p),
    setWallpaper: (p) => ipcRenderer.invoke("fs:wallpaper", p),
    rotateImage: (p, direction) => ipcRenderer.invoke("fs:rotate-image", p, direction),
    startDrag: (paths) => ipcRenderer.invoke("fs:start-drag", paths),
    listRecycleBin: () => ipcRenderer.invoke("fs:list-recycle"),
    restoreRecycle: (infoPaths) => ipcRenderer.invoke("fs:restore-recycle", infoPaths),
    deleteForever: (infoPaths) => ipcRenderer.invoke("fs:delete-forever", infoPaths),
    emptyRecycle: () => ipcRenderer.invoke("fs:empty-recycle"),
    getExif: (p) => ipcRenderer.invoke("fs:get-exif", p),
    writeText: (file, content) => ipcRenderer.invoke("fs:write-text", file, content),
    saveBinary: (file, data) => ipcRenderer.invoke("fs:save-binary", file, data),
    searchGlobal: (q) => ipcRenderer.invoke("fs:search-global", q),
    listKind: (dirs, exts) => ipcRenderer.invoke("fs:list-kind", dirs, exts),
    archiveList: (p) => ipcRenderer.invoke("fs:list-archive-entries", p),
    indexBuild: () => ipcRenderer.invoke("fs:index-build"),
    indexStatus: () => ipcRenderer.invoke("fs:index-status"),
    searchIndex: (q) => ipcRenderer.invoke("fs:search-index", q),
    hashFile: (p) => ipcRenderer.invoke("fs:hash-file", p),
    readText: (file) => ipcRenderer.invoke("fs:read-text", file),
    renameMany: (pairs) => ipcRenderer.invoke("fs:rename-many", pairs),
    findDuplicates: (root) => ipcRenderer.invoke("fs:find-duplicates", root),
    findSimilarImages: (root, maxDist) => ipcRenderer.invoke("fs:find-similar-images", root, maxDist),
    zipList: (zipPath) => ipcRenderer.invoke("fs:zip-list", zipPath),
    zipExtract: (zipPath, targets, destDir) =>
      ipcRenderer.invoke("fs:zip-extract", zipPath, targets, destDir),
    zipOpen: (zipPath, entryName) => ipcRenderer.invoke("fs:zip-open", zipPath, entryName),
    pickFolder: () => ipcRenderer.invoke("fs:pick-folder"),
    listNetworkComputers: () => ipcRenderer.invoke("fs:list-network-computers"),
    listNetworkShares: (host) => ipcRenderer.invoke("fs:list-network-shares", host),
    getFileIcon: (p) => ipcRenderer.invoke("fs:get-file-icon", p),
    getShellThumb: (p) => ipcRenderer.invoke("fs:get-shell-thumb", p),
    getDefaultApp: (ext) => ipcRenderer.invoke("fs:get-default-app", ext),
    openWithApps: (p) => ipcRenderer.invoke("fs:open-with-apps", p),
    writeImageMetadata: (p, meta) => ipcRenderer.invoke("fs:write-image-metadata", p, meta),
    readImageMetadata: (p) => ipcRenderer.invoke("fs:read-image-metadata", p),
    openProperties: (p) => ipcRenderer.invoke("fs:open-properties", p),
    getDriveLink: (p) => ipcRenderer.invoke("fs:get-drive-link", p),
    isDrivePinned: (p) => ipcRenderer.invoke("fs:is-drive-pinned", p),
    setDrivePinned: (p, on) => ipcRenderer.invoke("fs:set-drive-pinned", p, on),
    openTerminalIn: (dir) => ipcRenderer.invoke("fs:open-terminal", dir),
  },
  store: {
    get: () => ipcRenderer.invoke("store:get"),
    set: (data) => ipcRenderer.invoke("store:set", data),
  },
  getPathForFile: (file) => webUtils.getPathForFile(file),
  onCopyProgress: (cb) => {
    const listener = (_event, payload) => cb(payload);
    ipcRenderer.on("copy:progress", listener);
    return () => ipcRenderer.removeListener("copy:progress", listener);
  },
  checkForUpdates: () => ipcRenderer.invoke("update:check"),
  downloadUpdate: () => ipcRenderer.invoke("update:download"),
  cancelUpdate: () => ipcRenderer.invoke("update:cancel"),
  installUpdate: () => ipcRenderer.invoke("update:install"),
  onUpdateEvent: (kind, cb) => {
    const map = {
      available: "update:available",
      notAvailable: "update:not-available",
      progress: "update:progress",
      downloaded: "update:downloaded",
      cancelled: "update:cancelled",
      error: "update:error",
    };
    const channel = map[kind];
    if (!channel) return () => {};
    const listener = (_event, payload) => cb(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
});
