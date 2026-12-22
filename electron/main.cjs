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

/* ---------------- Explorer plugin CLI (headless tag/label ops) ----------------
 * Invoked by the Explorer shell extension: `Mikrostock Explorer.exe
 * --mse-tag <tagId|-> <paths…>` etc. Runs before any window/single-instance
 * logic and exits without starting the UI. */

const tagCli = require("./tag-cli.cjs");
const isTagCli =
  process.argv.includes("--mse-tag") ||
  process.argv.includes("--mse-label") ||
  process.argv.includes("--mse-tags");
const storeFileForCli = () => path.join(app.getPath("userData"), "mse-store.json");

if (isTagCli) {
  tagCli
    .runTagCli(process.argv, storeFileForCli())
    .catch(() => process.exit(1));
}
/* --mse-open <path>: open the app at a folder (used by "Buka di Mikrostock…") */
const mseOpenIdx = process.argv.indexOf("--mse-open");
const mseOpenPath =
  mseOpenIdx >= 0 && process.argv[mseOpenIdx + 1] && !process.argv[mseOpenIdx + 1].startsWith("--")
    ? process.argv[mseOpenIdx + 1]
    : null;
const mseCustomize = process.argv.includes("--mse-customize");
const mseOpenTagIdx = process.argv.indexOf("--mse-open-tag");
const mseOpenTagPath =
  mseOpenTagIdx >= 0 && process.argv[mseOpenTagIdx + 1] && !process.argv[mseOpenTagIdx + 1].startsWith("--")
    ? process.argv[mseOpenTagIdx + 1]
    : null;
const mseTagMenuIdx = process.argv.indexOf("--mse-tag-menu");
const mseTagMenuPath =
  mseTagMenuIdx >= 0 && process.argv[mseTagMenuIdx + 1] && !process.argv[mseTagMenuIdx + 1].startsWith("--")
    ? process.argv[mseTagMenuIdx + 1]
    : null;
const mseLabelMenuIdx = process.argv.indexOf("--mse-label-menu");
const mseLabelMenuPath =
  mseLabelMenuIdx >= 0 && process.argv[mseLabelMenuIdx + 1] && !process.argv[mseLabelMenuIdx + 1].startsWith("--")
    ? process.argv[mseLabelMenuIdx + 1]
    : null;

/* ---------------- single instance ---------------- */

const gotLock = !isTagCli && app.requestSingleInstanceLock();
if (!gotLock && !isTagCli) {
  app.quit();
}
app.on("second-instance", (_event, argv) => {
  if (!isTagCli && argv) {
    const openIdx = argv.indexOf("--mse-open");
    const tagIdx = argv.indexOf("--mse-tag-menu");
    const labelIdx = argv.indexOf("--mse-label-menu");
    const idx = openIdx >= 0 ? openIdx : tagIdx >= 0 ? tagIdx : labelIdx;
    if (idx >= 0) {
      const p = argv[idx + 1];
      if (p && !p.startsWith("--")) {
        broadcast("nav:open-path", p);
        return;
      }
    }
    if (argv.includes("--mse-customize")) {
      broadcast("nav:customize-tags", true);
      return;
    }
  }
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
      additionalArguments: mseOpenPath
        ? [`--mse-open=${encodeURIComponent(mseOpenPath)}`]
        : mseOpenTagPath
          ? [`--mse-open=${encodeURIComponent(mseOpenTagPath)}`]
          : mseTagMenuPath
            ? [`--mse-open=${encodeURIComponent(mseTagMenuPath)}`, "--mse-customize"]
            : mseLabelMenuPath
              ? [`--mse-open=${encodeURIComponent(mseLabelMenuPath)}`, "--mse-customize"]
              : mseCustomize
                ? ["--mse-customize"]
                : [],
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
ipcMain.handle("window:set-zoom", (e, factor) => {
  const w = senderWindow(e);
  if (!w || w.isDestroyed()) return;
  const f = Math.min(1.5, Math.max(0.8, Number(factor) || 1));
  w.webContents.setZoomLevel(Math.log(f) / Math.log(1.2));
});
ipcMain.handle("window:new", (e, opts) => {
  const from = senderWindow(e);
  const base = from && !from.isDestroyed() ? from.getBounds() : undefined;
  const w = createWindow({ ...(opts ?? {}), cascadeFrom: base });
  return !!w;
});

// Real filesystem access (see fs.cjs).
ipcMain.handle("fs:list-dir", (_e, dir, includeHidden, cloudHint) =>
  fsApi.listDir(String(dir), !!includeHidden, !!cloudHint),
);
ipcMain.handle("fs:list-mapped-drives", () => fsApi.listMappedDrives());
ipcMain.handle("fs:map-drive", (_e, opts) => fsApi.mapNetworkDrive(opts ?? {}));
ipcMain.handle("fs:disconnect-drive", (_e, letter) =>
  fsApi.disconnectNetworkDrive(String(letter)),
);
ipcMain.handle("fs:search-content", (_e, root, query, recursive) =>
  fsApi.searchContent(String(root), String(query), recursive !== false),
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
ipcMain.handle("fs:save-binary", (_e, file, data) =>
  fsApi.saveBinaryFile(String(file), data),
);
ipcMain.handle("fs:search-global", (_e, q) => fsApi.searchGlobalNames(String(q ?? "")));
ipcMain.handle("fs:list-archive-entries", (_e, p) => fsApi.listArchiveEntries(String(p)));
ipcMain.handle("fs:index-build", () => fsApi.buildNameIndex());
ipcMain.handle("fs:index-status", () => fsApi.nameIndexStatus());
ipcMain.handle("fs:search-index", (_e, q) => fsApi.searchIndexNames(String(q ?? "")));
ipcMain.handle("fs:list-kind", (_e, dirs, exts) =>
  fsApi.listByKind(
    Array.isArray(dirs) ? dirs.map(String) : [],
    Array.isArray(exts) ? exts.map(String) : [],
  ),
);
ipcMain.handle("fs:hash-file", (_e, p) => fsApi.hashFileSha256(String(p)));
ipcMain.handle("fs:read-text", (_e, file) => fsApi.readTextFile(String(file)));
ipcMain.handle("fs:rename-many", (_e, pairs) =>
  fsApi.renameMany(Array.isArray(pairs) ? pairs : []),
);
ipcMain.handle("fs:find-duplicates", (_e, root) => fsApi.findDuplicates(String(root)));

/* ---- perceptual (dHash) similar-image finder ---- */
const PHASH_IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "webp", "bmp", "gif", "avif", "tif", "tiff"]);

function dHashOf(img) {
  const small = img.resize({ width: 9, height: 8 });
  const bmp = small.getBitmap();
  const gray = new Float32Array(72);
  for (let i = 0; i < 72; i++) {
    const o = i * 4;
    gray[i] = 0.299 * bmp[o] + 0.587 * bmp[o + 1] + 0.114 * bmp[o + 2];
  }
  let bits = 0n;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits = (bits << 1n) | (gray[y * 9 + x] > gray[y * 9 + x + 1] ? 1n : 0n);
    }
  }
  return bits;
}

function hamming64(a, b) {
  let x = a ^ b;
  let c = 0;
  while (x) {
    x &= x - 1n;
    c++;
  }
  return c;
}

async function findSimilarImages(root, maxDist) {
  const n = Number(maxDist);
  const limit = Number.isFinite(n) ? Math.max(0, Math.min(32, Math.round(n))) : 10;
  const { items } = await fsApi.searchRecursive(String(root), 30000, false);
  const files = items.filter(
    (i) => !i.isDirectory && PHASH_IMAGE_EXTS.has(String(i.path).split(".").pop().toLowerCase()),
  );
  const entries = [];
  for (const f of files) {
    try {
      const img = nativeImage.createFromPath(f.path);
      if (!img || img.isEmpty()) continue;
      entries.push({ path: f.path, size: f.size ?? 0, h: dHashOf(img) });
    } catch {}
    if (entries.length % 25 === 0) await new Promise((r) => setImmediate(r));
  }
  const parent = entries.map((_, i) => i);
  const find = (x) => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    while (parent[x] !== r) {
      const nx = parent[x];
      parent[x] = r;
      x = nx;
    }
    return r;
  };
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      if (hamming64(entries[i].h, entries[j].h) <= limit) {
        const ra = find(i);
        const rb = find(j);
        if (ra !== rb) parent[rb] = ra;
      }
    }
  }
  const byRoot = new Map();
  entries.forEach((e, i) => {
    const r = find(i);
    const arr = byRoot.get(r) ?? [];
    arr.push(e);
    byRoot.set(r, arr);
  });
  const groups = [];
  for (const members of byRoot.values()) {
    if (members.length < 2) continue;
    let maxPair = 0;
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        maxPair = Math.max(maxPair, hamming64(members[i].h, members[j].h));
      }
    }
    const size = Math.round(members.reduce((s, m) => s + m.size, 0) / members.length);
    groups.push({
      hash: "ph-" + members[0].h.toString(16).padStart(14, "0"),
      size,
      files: members.map((m) => m.path).sort(),
      maxDist: maxPair,
    });
  }
  groups.sort((a, b) => b.size * (b.files.length - 1) - a.size * (a.files.length - 1));
  return { groups, scanned: files.length };
}

ipcMain.handle("fs:find-similar-images", (_e, root, maxDist) =>
  findSimilarImages(String(root), maxDist),
);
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
const shellThumbGeneric = new Set();

/**
 * Windows often returns a small associated icon centred inside a large padded
 * 256x256 canvas instead of a real document preview. Those look like dull grey
 * boxes in the grid, so they are rejected and the caller falls back to our own
 * brand icon.
 */
function shellThumbIsGenericIcon(file) {
  try {
    const img = nativeImage.createFromPath(file);
    if (img.isEmpty()) return true;
    const { width: w, height: h } = img.getSize();
    if (!w || !h) return true;
    const bmp = img.getBitmap();
    if (!bmp || !bmp.length) return false;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (bmp[(y * w + x) * 4 + 3] > 16) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return true;
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    return cw * ch < w * h * 0.34 && cw < w * 0.7 && ch < h * 0.7;
  } catch {
    return false;
  }
}

async function shellThumbFor(filePath) {
  const st = await fsApi.statItem(filePath).catch(() => null);
  if (!st) return null;
  const hash = crypto
    .createHash("sha1")
    .update(`${filePath}|${st.size}|${st.mtime}`)
    .digest("hex");
  const out = path.join(app.getPath("userData"), "shell-thumbs", `${hash}.png`);
  if (shellThumbGeneric.has(hash)) return null;
  if (fs.existsSync(out)) return out;
  if (!shellThumbInFlight.has(hash)) {
    const p = (async () => {
      try {
        await fsp.mkdir(path.dirname(out), { recursive: true });
        await fsApi.extractShellThumb(filePath, out);
        if (!fs.existsSync(out)) return null;
        if (shellThumbIsGenericIcon(out)) {
          shellThumbGeneric.add(hash);
          await fsp.unlink(out).catch(() => {});
          return null;
        }
        return out;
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
ipcMain.handle("fs:open-with-entry", (_e, entry, filePath) =>
  fsApi.openWithEntry(entry, String(filePath)),
);
ipcMain.handle("fs:archive-tools", () => fsApi.getArchiveTools());
ipcMain.handle("fs:winrar", (_e, p, mode) => fsApi.winrarRun(String(p), String(mode)));
ipcMain.handle("fs:open-store", (_e, query) => {
  const q = encodeURIComponent(String(query || "").trim());
  const url = `ms-windows-store://search/?query=${q}`;
  return shell.openExternal(url).then(() => true).catch(() => false);
});
ipcMain.handle("fs:pick-app", async () => {
  const focused = BrowserWindow.getFocusedWindow();
  const res = await dialog.showOpenDialog(focused ?? [...windows][0] ?? null, {
    properties: ["openFile"],
    filters: [{ name: "Aplikasi", extensions: ["exe", "bat", "cmd", "com", "scr"] }],
  });
  return res.canceled ? null : res.filePaths[0] ?? null;
});
ipcMain.handle("fs:clipboard-set-files", (_e, paths, cut) =>
  fsApi.clipboardSetFiles(Array.isArray(paths) ? paths.map(String) : [], !!cut),
);
ipcMain.handle("fs:clipboard-get-files", () => fsApi.clipboardGetFiles());
ipcMain.handle("fs:print", (_e, p) => fsApi.runShellVerb(String(p), "Print"));
ipcMain.handle("fs:edit", (_e, p) => fsApi.runShellVerb(String(p), "Edit"));
ipcMain.handle("fs:wallpaper", (_e, p) => fsApi.runShellVerb(String(p), "setdesktopwallpaper"));
ipcMain.handle("fs:rotate-image", async (_e, p, direction) => {
  try {
    return await fsApi.rotateJpeg(String(p), String(direction || "right"));
  } catch {
    return null;
  }
});
ipcMain.handle("fs:start-drag", (e, paths) => {
  const files = (Array.isArray(paths) ? paths : [])
    .map(String)
    .filter((p) => {
      try {
        return !!p && fs.existsSync(p);
      } catch {
        return false;
      }
    });
  if (!files.length) return false;
  try {
    let icon = nativeImage.createFromPath(path.join(__dirname, "..", "build", "icon.ico"));
    if (icon.isEmpty()) icon = nativeImage.createFromPath(process.execPath);
    e.sender.startDrag({ files, icon });
    return true;
  } catch {
    return false;
  }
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
  if (gotLock && !isTagCli) createWindow();
  app.on("activate", () => {
    if (gotLock && !isTagCli && BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (isTagCli) return;
  if (process.platform !== "darwin") app.quit();
});
