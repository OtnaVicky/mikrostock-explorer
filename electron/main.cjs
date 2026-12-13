const { app, BrowserWindow, ipcMain, shell, protocol, net, nativeImage, dialog, screen, clipboard } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const crypto = require("node:crypto");
const { pathToFileURL } = require("node:url");
const fsApi = require("./fs.cjs");

let autoUpdater = null;
try {
  autoUpdater = require("electron-updater").autoUpdater;
} catch {
  autoUpdater = null;
}
if (autoUpdater) {
  autoUpdater.autoDownload = false;
  autoUpdater.allowPrerelease = false;
}

// Serve local image files to the renderer through media:// (thumbnails).
protocol.registerSchemesAsPrivileged([
  { scheme: "media", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

/** All open explorer windows. */
const windows = new Set();
/** @type {BrowserWindow | null} */
let lastFocusedWin = null;
let updateCheckScheduled = false;

function broadcast(channel, payload) {
  for (const w of windows) {
    if (!w.isDestroyed()) w.webContents.send(channel, payload);
  }
}

/* ---------------- single instance ---------------- */

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}
app.on("second-instance", () => {
  const target =
    lastFocusedWin && !lastFocusedWin.isDestroyed() ? lastFocusedWin : [...windows][0];
  if (!target) return;
  if (target.isMinimized()) target.restore();
  target.focus();
});

/* ---------------- window state (bounds + maximized) ---------------- */

const windowStatePath = () => path.join(app.getPath("userData"), "window-state.json");

function loadWindowState() {
  try {
    const raw = JSON.parse(fs.readFileSync(windowStatePath(), "utf8"));
    if (!["x", "y", "width", "height"].every((k) => Number.isFinite(raw[k]))) return null;
    return {
      x: raw.x,
      y: raw.y,
      width: Math.max(760, raw.width),
      height: Math.max(500, raw.height),
      maximized: !!raw.maximized,
      displayId: typeof raw.displayId === "number" ? raw.displayId : null,
    };
  } catch {
    return null;
  }
}

function rectOnScreen(b) {
  return screen.getAllDisplays().some((d) => {
    const w = d.workArea;
    return b.x < w.x + w.width && b.x + b.width > w.x && b.y < w.y + w.height && b.y + b.height > w.y;
  });
}

/* ---------------- thumbnail cache (downscaled JPEGs in userData) ---------------- */

const thumbDir = () => path.join(app.getPath("userData"), "thumbs");
const thumbInFlight = new Map();
const thumbQueue = [];
let thumbActive = 0;

async function generateThumb(src, out) {
  try {
    const img = nativeImage.createFromPath(src);
    if (img.isEmpty()) return null;
    const { width } = img.getSize();
    const resized = width > 480 ? img.resize({ width: 480, quality: "better" }) : img;
    await fsp.mkdir(thumbDir(), { recursive: true });
    await fsp.writeFile(out, resized.toJPEG(82));
    return out;
  } catch {
    return null;
  }
}

function pumpThumbQueue() {
  while (thumbActive < 4 && thumbQueue.length > 0) {
    const job = thumbQueue.shift();
    thumbActive += 1;
    generateThumb(job.src, job.out).then((result) => {
      thumbActive -= 1;
      job.resolve(result);
      pumpThumbQueue();
    });
  }
}

function enqueueThumb(src, out) {
  return new Promise((resolve) => {
    thumbQueue.push({ src, out, resolve });
    pumpThumbQueue();
  });
}

/** Resolve a cached thumbnail path for an image (generating it if needed). */
async function thumbFor(filePath) {
  const st = await fsApi.statItem(filePath).catch(() => null);
  if (!st) return null;
  const hash = crypto
    .createHash("sha1")
    .update(`${filePath}|${st.size}|${st.mtime}`)
    .digest("hex");
  const out = path.join(thumbDir(), `${hash}.jpg`);
  if (fs.existsSync(out)) return out;
  if (!thumbInFlight.has(hash)) {
    const p = enqueueThumb(filePath, out).then((r) => {
      thumbInFlight.delete(hash);
      return r;
    });
    thumbInFlight.set(hash, p);
  }
  return thumbInFlight.get(hash);
}

function createWindow(opts = {}) {
  const isPrimary = windows.size === 0;
  let initBounds = null;
  if (opts.bounds) {
    initBounds = opts.bounds;
  } else if (isPrimary) {
    const savedState = loadWindowState();
    if (savedState) {
      const disp =
        savedState.displayId != null
          ? screen.getAllDisplays().find((d) => d.id === savedState.displayId)
          : null;
      if (disp) {
        const w = disp.workArea;
        const onDisp =
          savedState.x < w.x + w.width &&
          savedState.x + savedState.width > w.x &&
          savedState.y < w.y + w.height &&
          savedState.y + savedState.height > w.y;
        if (onDisp) initBounds = savedState;
      }
      if (!initBounds && rectOnScreen(savedState)) initBounds = savedState;
    }
  }
  if (!initBounds && opts.cascadeFrom) {
    const from = opts.cascadeFrom;
    const wa = screen.getDisplayMatching(from).workArea;
    const b = {
      x: from.x + 36,
      y: from.y + 36,
      width: Math.min(from.width, 1280),
      height: Math.min(from.height, 820),
    };
    if (b.x + b.width > wa.x + wa.width || b.y + b.height > wa.y + wa.height) {
      b.x = from.x;
      b.y = from.y;
    }
    initBounds = b;
  }
  const win = new BrowserWindow({
    ...(initBounds
      ? { x: initBounds.x, y: initBounds.y, width: initBounds.width, height: initBounds.height }
      : { width: 1280, height: 820 }),
    minWidth: 760,
    minHeight: 500,
    frame: false,
    show: false,
    backgroundColor: "#f3f3f3",
    icon: path.join(__dirname, "..", "build", "icon.ico"),
    title: "Mikrostock Explorer",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  windows.add(win);
  win.on("focus", () => {
    lastFocusedWin = win;
  });

  const query = {};
  for (const k of ["loc", "view", "sortKey", "sortDir", "groupBy"]) {
    if (opts[k] !== undefined && opts[k] !== null && opts[k] !== "") query[k] = String(opts[k]);
  }
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    const u = new URL(devUrl);
    for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
    win.loadURL(u.toString());
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"), { query });
  }

  win.once("ready-to-show", () => {
    if (!win) return;
    win.show();
    if (initBounds && initBounds.maximized) win.maximize();
    if (autoUpdater && app.isPackaged && !updateCheckScheduled) {
      updateCheckScheduled = true;
      setTimeout(() => {
        autoUpdater.checkForUpdates().catch(() => {});
      }, 5000);
    }
  });

  const sendState = () => {
    if (!win || win.isDestroyed()) return;
    win.webContents.send("window:state", { maximized: win.isMaximized() });
  };

  let saveTimer = null;
  const saveBounds = () => {
    if (!win || win.isDestroyed()) return;
    try {
      const maximized = win.isMaximized();
      const b = maximized ? win.getNormalBounds() : win.getBounds();
      fs.mkdirSync(path.dirname(windowStatePath()), { recursive: true });
      fs.writeFileSync(
        windowStatePath(),
        JSON.stringify({
          x: b.x,
          y: b.y,
          width: b.width,
          height: b.height,
          maximized,
          displayId: screen.getDisplayMatching(b).id,
        }),
      );
    } catch {}
  };
  const scheduleSave = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveBounds, 250);
  };
  win.on("resize", scheduleSave);
  win.on("move", scheduleSave);
  win.on("maximize", () => {
    sendState();
    saveBounds();
  });
  win.on("unmaximize", () => {
    sendState();
    saveBounds();
  });
  win.on("close", () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveBounds();
  });

  // Open real links in the system browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  win.on("closed", () => {
    windows.delete(win);
    if (lastFocusedWin === win) lastFocusedWin = null;
  });
  return win;
}

const senderWindow = (e) => BrowserWindow.fromWebContents(e.sender);

ipcMain.on("window:minimize", (e) => senderWindow(e)?.minimize());
ipcMain.on("window:toggle-maximize", (e) => {
  const w = senderWindow(e);
  if (!w) return;
  if (w.isMaximized()) w.unmaximize();
  else w.maximize();
});
ipcMain.on("window:close", (e) => senderWindow(e)?.close());
ipcMain.handle("window:is-maximized", (e) => {
  const w = senderWindow(e);
  return w ? w.isMaximized() : false;
});
ipcMain.handle("window:new", (e, opts) => {
  const from = senderWindow(e);
  const base = from && !from.isDestroyed() ? from.getBounds() : undefined;
  const w = createWindow({ ...(opts ?? {}), cascadeFrom: base });
  return !!w;
});

// Real filesystem access (see fs.cjs).
ipcMain.handle("fs:list-dir", (_e, dir, includeHidden) =>
  fsApi.listDir(String(dir), !!includeHidden),
);
ipcMain.handle("fs:list-images", (_e, dir) => fsApi.listImagesRecursive(String(dir)));
ipcMain.handle("fs:stat", (_e, p) => fsApi.statItem(String(p)));
ipcMain.handle("fs:system-info", () => fsApi.getSystemInfo());
ipcMain.handle("fs:rename", (_e, oldPath, newName) =>
  fsApi.renameItem(String(oldPath), String(newName)),
);
ipcMain.handle("fs:copy-items", (_e, sources, destDir, mode) =>
  fsApi.copyItems(Array.isArray(sources) ? sources.map(String) : [], String(destDir), mode === "move" ? "move" : "copy"),
);
ipcMain.handle("fs:trash", async (_e, paths) => {
  const list = Array.isArray(paths) ? paths.map(String) : [];
  for (const p of list) await shell.trashItem(p);
  return true;
});
ipcMain.handle("fs:open-path", async (_e, p) => {
  const err = await shell.openPath(String(p));
  return err ? err : null;
});

// Tag/label/comment metadata persisted in userData/mse-store.json.
const storeFilePath = () => path.join(app.getPath("userData"), "mse-store.json");
ipcMain.handle("store:get", () => fsApi.readJsonFile(storeFilePath()));
ipcMain.handle("store:set", async (_e, data) => {
  await fsApi.writeJsonAtomic(storeFilePath(), data ?? {});
  return true;
});
ipcMain.handle("fs:create-empty", (_e, dir, kind) =>
  fsApi.createEmptyItem(String(dir), kind === "folder" ? "folder" : "text"),
);
ipcMain.handle("fs:dir-size", (_e, dir) => fsApi.dirSize(String(dir)));
ipcMain.handle("fs:get-attribs", (_e, p) => fsApi.getAttribs(String(p)));
ipcMain.handle("fs:set-attribs", (_e, p, hidden, readonly) =>
  fsApi.setAttribs(String(p), !!hidden, !!readonly),
);
ipcMain.handle("fs:zip", (_e, sources, destDir) =>
  fsApi.zipItems(Array.isArray(sources) ? sources.map(String) : [], String(destDir)),
);
ipcMain.handle("fs:unzip", (_e, zipPath, destDir) =>
  fsApi.unzipItem(String(zipPath), String(destDir)),
);
ipcMain.handle("fs:search", (_e, root, includeHidden) =>
  fsApi.searchRecursive(String(root), 30000, !!includeHidden),
);
ipcMain.handle("fs:plan-copy", (_e, sources, destDir) =>
  fsApi.planCopy(Array.isArray(sources) ? sources.map(String) : [], String(destDir)),
);
ipcMain.handle("fs:copy-with-plan", (_e, plan, mode, decisions, opId) => {
  const m = mode === "move" ? "move" : "copy";
  let lastEmit = 0;
  return fsApi.copyWithPlan(
    Array.isArray(plan) ? plan : [],
    m,
    decisions ?? {},
    String(opId ?? ""),
    (current, done, total) => {
      const now = Date.now();
      if (now - lastEmit < 80) return;
      lastEmit = now;
      broadcast("copy:progress", {
        opId: String(opId ?? ""),
        mode: m,
        current,
        done,
        total,
      });
    },
  );
});
ipcMain.handle("fs:cancel-copy", (_e, opId) => {
  fsApi.cancelCopy(String(opId ?? ""));
  return true;
});
ipcMain.handle("fs:create-shortcut", (_e, targetPath, destDir) =>
  fsApi.createShortcut(String(targetPath), String(destDir)),
);
ipcMain.handle("fs:create-shortcut-named", (_e, targetPath, destDir, linkName) =>
  fsApi.createShortcutNamed(String(targetPath), String(destDir), String(linkName ?? "")),
);
ipcMain.handle("fs:pick-file", async () => {
  const focused = BrowserWindow.getFocusedWindow();
  const res = await dialog.showOpenDialog(focused ?? [...windows][0] ?? null, {
    properties: ["openFile", "openDirectory"],
  });
  return res.canceled ? null : res.filePaths[0] ?? null;
});
ipcMain.handle("fs:list-recycle", () => fsApi.listRecycleBin());
ipcMain.handle("fs:restore-recycle", (_e, infoPaths) =>
  fsApi.restoreRecycle(Array.isArray(infoPaths) ? infoPaths.map(String) : []),
);
ipcMain.handle("fs:delete-forever", (_e, infoPaths) =>
  fsApi.deleteRecycleForever(Array.isArray(infoPaths) ? infoPaths.map(String) : []),
);
ipcMain.handle("fs:empty-recycle", () => fsApi.emptyRecycleBin());
ipcMain.handle("fs:get-exif", (_e, p) => fsApi.getExif(String(p)));
ipcMain.handle("fs:write-text", (_e, file, content) =>
  fsApi.writeTextFile(String(file), String(content ?? "")),
);
ipcMain.handle("fs:read-text", (_e, file) => fsApi.readTextFile(String(file)));
ipcMain.handle("fs:rename-many", (_e, pairs) =>
  fsApi.renameMany(Array.isArray(pairs) ? pairs : []),
);
ipcMain.handle("fs:find-duplicates", (_e, root) => fsApi.findDuplicates(String(root)));
ipcMain.handle("fs:zip-list", (_e, zipPath) => fsApi.listZipEntries(String(zipPath)));
ipcMain.handle("fs:zip-extract", (_e, zipPath, targets, destDir) =>
  fsApi.extractZipEntries(String(zipPath), Array.isArray(targets) ? targets.map(String) : [], String(destDir)),
);
ipcMain.handle("fs:zip-open", async (_e, zipPath, entryName) => {
  const h = crypto.createHash("sha1").update(String(zipPath)).digest("hex").slice(0, 12);
  const dir = path.join(app.getPath("userData"), "zip-temp", h);
  await fsp.mkdir(dir, { recursive: true });
  const created = await fsApi.extractZipEntries(String(zipPath), [String(entryName)], dir);
  const rel = String(entryName).split("/").join(path.sep);
  return created.find((p) => p.endsWith(rel)) ?? created[0] ?? null;
});
ipcMain.handle("fs:pick-folder", async () => {
  const focused = BrowserWindow.getFocusedWindow();
  const res = await dialog.showOpenDialog(focused ?? [...windows][0] ?? null, {
    properties: ["openDirectory", "createDirectory"],
  });
  return res.canceled ? null : res.filePaths[0] ?? null;
});
ipcMain.handle("fs:list-network-computers", () => fsApi.listNetworkComputers());
ipcMain.handle("fs:list-network-shares", (_e, host) => fsApi.listNetworkShares(String(host)));

/* Shell icon cache: extract associated icon of an exe/lnk to PNG (userData/icons). */
const iconInFlight = new Map();
async function shellIconFor(filePath) {
  const st = await fsApi.statItem(filePath).catch(() => null);
  if (!st) return null;
  const hash = crypto
    .createHash("sha1")
    .update(`${filePath}|${st.size}|${st.mtime}`)
    .digest("hex");
  const out = path.join(app.getPath("userData"), "icons", `${hash}.png`);
  if (fs.existsSync(out)) return out;
  if (!iconInFlight.has(hash)) {
    const p = (async () => {
      try {
        await fsp.mkdir(path.dirname(out), { recursive: true });
        await fsApi.extractShellIcon(filePath, out);
        return fs.existsSync(out) ? out : null;
      } catch {
        return null;
      } finally {
        iconInFlight.delete(hash);
      }
    })();
    iconInFlight.set(hash, p);
  }
  return iconInFlight.get(hash);
}
ipcMain.handle("fs:get-file-icon", (_e, p) => shellIconFor(String(p)));

/* Shell thumbnail cache (PDF/Office first-page previews via Windows handlers). */
const shellThumbInFlight = new Map();
async function shellThumbFor(filePath) {
  const st = await fsApi.statItem(filePath).catch(() => null);
  if (!st) return null;
  const hash = crypto
    .createHash("sha1")
    .update(`${filePath}|${st.size}|${st.mtime}`)
    .digest("hex");
  const out = path.join(app.getPath("userData"), "shell-thumbs", `${hash}.png`);
  if (fs.existsSync(out)) return out;
  if (!shellThumbInFlight.has(hash)) {
    const p = (async () => {
      try {
        await fsp.mkdir(path.dirname(out), { recursive: true });
        await fsApi.extractShellThumb(filePath, out);
        return fs.existsSync(out) ? out : null;
      } catch {
        return null;
      } finally {
        shellThumbInFlight.delete(hash);
      }
    })();
    shellThumbInFlight.set(hash, p);
  }
  return shellThumbInFlight.get(hash);
}
ipcMain.handle("fs:get-shell-thumb", (_e, p) => shellThumbFor(String(p)));
ipcMain.handle("fs:get-default-app", (_e, ext) => fsApi.getDefaultApp(String(ext)));
ipcMain.handle("fs:open-with-apps", (_e, p) => fsApi.openWithApps(String(p)));
ipcMain.handle("fs:write-image-metadata", (_e, p, meta) =>
  fsApi.writeImageMetadata(String(p), meta ?? {}),
);
ipcMain.handle("fs:read-image-metadata", (_e, p) => fsApi.readImageMetadata(String(p)));
ipcMain.handle("fs:open-properties", (_e, p) => fsApi.openPropertiesNative(String(p)));
ipcMain.handle("fs:get-drive-link", (_e, p) => fsApi.getDriveLink(String(p)));
ipcMain.handle("fs:is-drive-pinned", (_e, p) => fsApi.isDrivePinned(String(p)));
ipcMain.handle("fs:set-drive-pinned", (_e, p, on) => fsApi.setDrivePinned(String(p), !!on));
ipcMain.handle("fs:open-terminal", (_e, dir) => fsApi.openTerminalIn(String(dir)));
ipcMain.handle("window:bounds", (e) => {
  const w = senderWindow(e);
  return w && !w.isDestroyed() ? w.getBounds() : null;
});
ipcMain.handle("app:copy-text", (_e, text) => {
  clipboard.writeText(String(text ?? ""));
  return true;
});
ipcMain.handle("update:check", async () => {
  if (!autoUpdater || !app.isPackaged) return false;
  try {
    await autoUpdater.checkForUpdates();
    return true;
  } catch {
    return false;
  }
});
ipcMain.handle("update:download", () => {
  if (autoUpdater && app.isPackaged) autoUpdater.downloadUpdate().catch(() => {});
  return true;
});
ipcMain.handle("update:cancel", () => {
  if (autoUpdater && app.isPackaged) autoUpdater.cancelDownload?.();
  return true;
});
ipcMain.handle("update:install", () => {
  if (autoUpdater && app.isPackaged) setTimeout(() => autoUpdater.quitAndInstall(), 150);
  return true;
});

if (autoUpdater) {
  const sendUpdate = (channel, payload) => {
    broadcast(channel, payload);
  };
  autoUpdater.on("update-available", (info) =>
    sendUpdate("update:available", {
      version: info.version,
      releaseNotes: Array.isArray(info.releaseNotes)
        ? info.releaseNotes.map((n) => n.note).join("\n")
        : "",
    }),
  );
  autoUpdater.on("update-not-available", (info) =>
    sendUpdate("update:not-available", { version: info?.version ?? "" }),
  );
  autoUpdater.on("download-progress", (p) =>
    sendUpdate("update:progress", {
      percent: p.percent,
      transferred: p.transferred,
      total: p.total,
      bytesPerSecond: p.bytesPerSecond,
    }),
  );
  autoUpdater.on("update-downloaded", () => sendUpdate("update:downloaded", {}));
  autoUpdater.on("update-cancelled", () => sendUpdate("update:cancelled", {}));
  autoUpdater.on("error", (err) => sendUpdate("update:error", { message: String(err?.message ?? err) }));
}
ipcMain.handle("fs:open-with", (_e, appPath, filePath) =>
  fsApi.openWithApp(String(appPath), String(filePath)),
);
ipcMain.handle("fs:pick-app", async () => {
  const focused = BrowserWindow.getFocusedWindow();
  const res = await dialog.showOpenDialog(focused ?? [...windows][0] ?? null, {
    properties: ["openFile"],
    filters: [{ name: "Aplikasi", extensions: ["exe", "bat", "cmd", "com", "scr"] }],
  });
  return res.canceled ? null : res.filePaths[0] ?? null;
});

app.whenReady().then(() => {
  protocol.handle("media", async (request) => {
    const url = new URL(request.url);
    const p = url.searchParams.get("path");
    if (!p || !fsApi.isMediaPath(p)) return new Response(null, { status: 403 });
    try {
      if (url.searchParams.get("thumb") === "1" && fsApi.isImagePath(p)) {
        const tp = await thumbFor(p);
        if (tp) return net.fetch(pathToFileURL(tp).toString());
      }
      return net.fetch(pathToFileURL(p).toString());
    } catch {
      return new Response(null, { status: 404 });
    }
  });
  if (gotLock) createWindow();
  app.on("activate", () => {
    if (gotLock && BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
