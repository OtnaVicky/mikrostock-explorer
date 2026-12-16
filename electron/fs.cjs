"use strict";

/**
 * Pure-Node filesystem helpers for the main process.
 * Kept free of Electron imports so it can be unit-tested with plain `node`.
 */

const fs = require("node:fs");
const fsp = fs.promises;
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const zlib = require("node:zlib");
const { once } = require("node:events");
const { exec, execFile, execFileSync, spawn } = require("node:child_process");

const IMAGE_EXTS = new Set([
  "jpg", "jpeg", "png", "gif", "webp", "bmp", "avif", "svg", "ico", "tif", "tiff",
]);

const SKIP_NAMES = new Set(["desktop.ini", "thumbs.db"]);

function isImagePath(p) {
  return IMAGE_EXTS.has(path.extname(String(p)).slice(1).toLowerCase());
}

const VIDEO_EXTS = new Set(["mp4", "webm", "mov", "m4v", "mkv"]);

function isVideoPath(p) {
  return VIDEO_EXTS.has(path.extname(String(p)).slice(1).toLowerCase());
}

function isMediaPath(p) {
  return isImagePath(p) || isVideoPath(p) || String(p).toLowerCase().endsWith(".pdf");
}

/** stat() that resolves to null instead of throwing (with optional hard timeout). */
function statSafe(p, timeoutMs = 900) {
  const attempt = (async () => {
    try {
      return await fsp.stat(p);
    } catch {
      return null;
    }
  })();
  if (!timeoutMs) return attempt;
  return Promise.race([
    attempt,
    new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

function toRawItem(absPath, name, stat) {
  const isDirectory = stat ? stat.isDirectory() : false;
  const ext = isDirectory ? "" : path.extname(name).slice(1).toUpperCase();
  return {
    name,
    path: absPath,
    isDirectory,
    size: !isDirectory && stat ? stat.size : 0,
    mtime: stat ? Math.round(stat.mtimeMs) : 0,
    birthtime: stat ? Math.round(stat.birthtimeMs) : 0,
    atime: stat ? Math.round(stat.atimeMs) : 0,
    ext: ext || "",
  };
}

/** True for folders backed by Google Drive or OneDrive sync. */
function isCloudPathInternal(p) {
  const s = String(p);
  if (/\\Google\\DriveFS\\/i.test(s) || /\\Google Drive\\/i.test(s)) return true;
  const lower = s.toLowerCase();
  for (const key of ["OneDriveCommercial", "OneDrive", "OneDriveConsumer"]) {
    const root = process.env[key];
    if (root && lower.startsWith(path.resolve(root).toLowerCase())) return true;
  }
  return false;
}

/** Parse `attrib` output into name(lower) -> "pinned" | "online". */
function parseAttribCloud(text) {
  const map = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    // Attribute letters come first (one per column), then the full path.
    const pm = /(?:^|\s)([A-Za-z]:[\\/]|\\\\[^\s\\]+)(.*)$/.exec(line);
    if (!pm) continue;
    const flags = line
      .slice(0, pm.index)
      .split(/\s+/)
      .filter((t) => /^[A-Z]$/.test(t));
    const full = `${pm[1]}${pm[2]}`.trim();
    const name = full.split(/[\\/]/).filter(Boolean).pop();
    if (!name) continue;
    let state = null;
    if (flags.includes("P")) state = "pinned";
    else if (flags.includes("U")) state = "online";
    if (state) map.set(name.toLowerCase(), state);
  }
  return map;
}

async function cloudStatesOf(dir) {
  const out = await execFileP("attrib.exe", [`${dir}\\*`], { timeout: 15000 });
  return parseAttribCloud(out);
}

/**
 * List a directory. Returns RawItem[]:
 * { name, path (absolute), isDirectory, size, mtime (ms), ext (uppercase, "" for folders) }
 * Dot-prefixed names and shell artefacts (desktop.ini, Thumbs.db) are skipped,
 * matching Explorer's default "hide hidden/system" behaviour.
 */
async function listDir(dir, includeHidden = false, cloudHint = false) {
  const abs = path.resolve(String(dir));
  const entries = await fsp.readdir(abs, { withFileTypes: true });
  const items = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(abs, entry.name);
      let stat = null;
      try {
        stat = await fsp.stat(full);
      } catch {
        stat = null;
      }
      if (stat) {
        return toRawItem(full, entry.name, stat);
      }
      // Broken symlink etc. — fall back to the dirent type.
      return {
        name: entry.name,
        path: full,
        isDirectory: entry.isDirectory(),
        size: 0,
        mtime: 0,
        birthtime: 0,
        atime: 0,
        ext: entry.isDirectory() ? "" : path.extname(entry.name).slice(1).toUpperCase(),
      };
    }),
  );
  const filtered = items.filter(
    (item) =>
      (includeHidden || !item.name.startsWith(".")) && !SKIP_NAMES.has(item.name.toLowerCase()),
  );
  if (cloudHint || isCloudPathInternal(abs)) {
    try {
      const states = await cloudStatesOf(abs);
      for (const item of filtered) {
        const st = states.get(item.name.toLowerCase());
        if (st) item.cloud = st;
      }
    } catch {}
  }
  return filtered;
}

/** Stat a single path. RawItem shape, or null when it does not exist. */
async function statItem(p) {
  const abs = path.resolve(String(p));
  const stat = await statSafe(abs, 0);
  if (!stat) return null;
  return toRawItem(abs, path.basename(abs) || abs, stat);
}

/**
 * Collect image files under `root` (breadth-first), for the Gallery view.
 * Stops at `maxDepth` directory levels or `maxItems` images.
 */
async function listImagesRecursive(root, maxDepth = 2, maxItems = 600) {
  const abs = path.resolve(String(root));
  const results = [];
  const queue = [{ dir: abs, depth: 0 }];
  while (queue.length && results.length < maxItems) {
    const { dir, depth } = queue.shift();
    let items;
    try {
      items = await listDir(dir);
    } catch {
      continue;
    }
    for (const item of items) {
      if (item.isDirectory) {
        if (depth < maxDepth) queue.push({ dir: item.path, depth: depth + 1 });
      } else if (isImagePath(item.path)) {
        results.push(item);
        if (results.length >= maxItems) break;
      }
    }
  }
  return results;
}

/* ------------------------------------------------------------------ */
/*  Recursive search (folder subtree walk with a safety cap)           */
/* ------------------------------------------------------------------ */

const SEARCH_SKIP_DIRS = new Set(["appdata", "node_modules", "$recycle.bin", "system volume information"]);

async function searchRecursive(root, cap = 30000, includeHidden = false) {
  const absRoot = path.resolve(String(root));
  const items = [];
  let truncated = false;
  const stack = [absRoot];
  while (stack.length && !truncated) {
    const dir = stack.pop();
    let list;
    try {
      list = await listDir(dir, includeHidden);
    } catch {
      continue;
    }
    for (const item of list) {
      items.push(item);
      if (items.length >= cap) {
        truncated = true;
        break;
      }
      if (item.isDirectory && !SEARCH_SKIP_DIRS.has(item.name.toLowerCase())) {
        stack.push(item.path);
      }
    }
  }
  return { items, truncated };
}

/* ------------------------------------------------------------------ */
/*  System info: shell folders (registry) + drives (fs + fsutil)      */
/* ------------------------------------------------------------------ */

const DOWNLOADS_GUID = "{374DE290-123F-4565-9164-39C4925E467B}";

function expandEnv(s) {
  return s.replace(/%([^%]+)%/g, (_, name) => process.env[name] ?? `%${name}%`);
}

/** Read "User Shell Folders" from HKCU — respects redirection, ~50ms. */
function queryShellFolders() {
  return new Promise((resolve) => {
    execFile(
      "reg.exe",
      ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders"],
      { timeout: 3000, windowsHide: true, maxBuffer: 1024 * 64 },
      (err, stdout) => {
        if (err || !stdout) return resolve(null);
        const values = {};
        for (const line of stdout.split(/\r?\n/)) {
          const m = line.match(/^\s+(.+?)\s+REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/);
          if (m) values[m[1].trim().toLowerCase()] = expandEnv(m[2].trim());
        }
        resolve(values);
      },
    );
  });
}

function fallbackFolders() {
  const home = os.homedir();
  const join = (...parts) => path.join(home, ...parts);
  return {
    home,
    desktop: join("Desktop"),
    documents: join("Documents"),
    downloads: join("Downloads"),
    pictures: join("Pictures"),
    music: join("Music"),
    videos: join("Videos"),
    onedrive: process.env.OneDrive || join("OneDrive"),
  };
}

function foldersFromRegistry(values) {
  const fb = fallbackFolders();
  if (!values) return fb;
  const pick = (...keys) => {
    for (const key of keys) {
      const v = values[key.toLowerCase()];
      if (v) return v;
    }
    return null;
  };
  return {
    home: process.env.USERPROFILE || fb.home,
    desktop: pick("Desktop") || fb.desktop,
    documents: pick("Personal") || fb.documents,
    downloads: pick(DOWNLOADS_GUID) || fb.downloads,
    pictures: pick("My Pictures") || fb.pictures,
    music: pick("My Music") || fb.music,
    videos: pick("My Video") || fb.videos,
    onedrive: process.env.OneDrive || fb.onedrive,
  };
}

/** Volume label via fsutil (fast, ~40ms). localized output tolerated. */
function driveLabel(letter) {
  return new Promise((resolve) => {
    execFile(
      "fsutil.exe",
      ["fsinfo", "volumeinfo", `${letter}:`],
      { timeout: 2000, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) return resolve("");
        const line = stdout
          .split(/\r?\n/)
          .find((l) => /volume name|nama volume/i.test(l));
        if (!line) return resolve("");
        const idx = line.indexOf(":");
        resolve(idx >= 0 ? line.slice(idx + 1).trim() : "");
      },
    );
  });
}

/** Enumerate drives A–Z by probing roots (parallel, per-drive timeouts). */
async function listDrives() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const found = await Promise.all(
    letters.map(async (letter) => {
      const root = `${letter}:\\`;
      const stat = await statSafe(root, 900);
      if (!stat || !stat.isDirectory()) return null;
      const [sf, label] = await Promise.all([
        typeof fsp.statfs === "function"
          ? Promise.race([
              fsp.statfs(root).catch(() => null),
              new Promise((resolve) => setTimeout(() => resolve(null), 900)),
            ])
          : Promise.resolve(null),
        driveLabel(letter),
      ]);
      return {
        letter,
        path: root,
        label,
        total: sf ? sf.blocks * sf.bsize : 0,
        free: sf ? sf.bfree * sf.bsize : 0,
        type: 3,
      };
    }),
  );
  const drives = found.filter(Boolean);
  try {
    const mapped = await listMappedDrives();
    for (const d of drives) {
      const m = mapped.find((x) => x.letter === d.letter);
      if (m) {
        d.type = 4; // DRIVE_REMOTE
        if (!d.label) d.label = m.unc.split(/[\\/]/).filter(Boolean).pop() ?? "";
      }
    }
  } catch {}
  return drives;
}

let infoPromise = null;

/**
 * { folders: {home, desktop, documents, downloads, pictures, music, videos, onedrive},
 *   drives: [{ letter, path, label, total, free, type }] }
 * Cached for the session.
 */
function getSystemInfo() {
  if (!infoPromise) {
    infoPromise = (async () => {
      const [values, drives] = await Promise.all([queryShellFolders(), listDrives()]);
      return { folders: foldersFromRegistry(values), drives };
    })();
  }
  return infoPromise;
}

/* ------------------------------------------------------------------ */
/*  JSON file storage (atomic writes)                                  */
/* ------------------------------------------------------------------ */

async function readJsonFile(file) {
  try {
    return JSON.parse(await fsp.readFile(file, "utf8"));
  } catch {
    return null;
  }
}

async function writeJsonAtomic(file, value) {
  const dir = path.dirname(file);
  await fsp.mkdir(dir, { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  await fsp.writeFile(tmp, JSON.stringify(value), "utf8");
  await fsp.rename(tmp, file);
}

/* ------------------------------------------------------------------ */
/*  File operations: rename, copy/move                                 */
/* ------------------------------------------------------------------ */

function uniqueDest(dir, base) {
  const ext = path.extname(base);
  const stem = ext ? base.slice(0, -ext.length) : base;
  let candidate = path.join(dir, base);
  let n = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${stem} (${n})${ext}`);
    n += 1;
  }
  return candidate;
}

async function copyRecursive(src, dest) {
  const stat = await fsp.stat(src);
  if (stat.isDirectory()) {
    await fsp.mkdir(dest, { recursive: false });
    for (const name of await fsp.readdir(src)) {
      await copyRecursive(path.join(src, name), path.join(dest, name));
    }
  } else {
    await fsp.copyFile(src, dest);
  }
}

/**
 * Copy or move items into destDir, auto-renaming on collision ("nama (2).ext").
 * Returns the resulting destination paths. Throws (with .code) on failure —
 * EINSIDE when a folder would end up inside itself.
 */
async function copyItems(sources, destDir, mode) {
  const destAbs = path.resolve(String(destDir));
  const out = [];
  for (const srcRaw of sources) {
    const src = path.resolve(String(srcRaw));
    const stat = await fsp.stat(src);
    const rel = path.relative(src, destAbs);
    const insideItself =
      stat.isDirectory() && rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
    if (insideItself) {
      const e = new Error("A folder cannot be copied or moved into itself.");
      e.code = "EINSIDE";
      throw e;
    }
    const dest = uniqueDest(destAbs, path.basename(src));
    if (mode === "move") {
      try {
        await fsp.rename(src, dest);
      } catch (e) {
        if (e && e.code === "EXDEV") {
          await copyRecursive(src, dest);
          await fsp.rm(src, { recursive: true, force: true });
        } else {
          throw e;
        }
      }
    } else {
      await copyRecursive(src, dest);
    }
    out.push(dest);
  }
  return out;
}

/** Rename within the same directory. Returns the new absolute path. */
async function renameItem(oldPath, newName) {
  const name = String(newName).trim();
  if (!name || /[\\\/:*?"<>|]/.test(name) || name === "." || name === "..") {
    const e = new Error("Invalid file name.");
    e.code = "EINVAL";
    throw e;
  }
  const src = path.resolve(String(oldPath));
  const dest = path.join(path.dirname(src), name);
  const ci = (p) => p.replace(/\//g, "\\").toLowerCase();
  if (ci(dest) !== ci(src) && fs.existsSync(dest)) {
    const e = new Error(`"${name}" already exists in this folder.`);
    e.code = "EEXIST";
    throw e;
  }
  await fsp.rename(src, dest);
  return dest;
}

/* ------------------------------------------------------------------ */
/*  Creation, folder size, attributes, ZIP                             */
/* ------------------------------------------------------------------ */

function execFileP(file, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, ...opts }, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
      } else {
        resolve(stdout);
      }
    });
  });
}

async function createEmptyItem(dir, kind) {
  const destDir = path.resolve(String(dir));
  const base = kind === "folder" ? "Folder baru" : "Dokumen teks.txt";
  const dest = uniqueDest(destDir, base);
  if (kind === "folder") {
    await fsp.mkdir(dest, { recursive: false });
  } else {
    await fsp.writeFile(dest, "", "utf8");
  }
  return dest;
}

async function dirSize(root, cap = 20000) {
  let bytes = 0;
  let files = 0;
  let truncated = false;
  const stack = [path.resolve(String(root))];
  while (stack.length && !truncated) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;
      if (files >= cap) {
        truncated = true;
        break;
      }
      const full = path.join(dir, e.name);
      try {
        const st = await fsp.stat(full);
        if (st.isDirectory()) stack.push(full);
        else {
          bytes += st.size;
          files += 1;
        }
      } catch {}
    }
  }
  return { bytes, files, truncated };
}

async function getAttribs(p) {
  try {
    const stdout = await execFileP("attrib.exe", [String(p)], { timeout: 8000 });
    const target = String(p);
    const line = stdout.split(/\r?\n/).find((l) => l.includes(target)) ?? "";
    const flags = line.slice(0, Math.max(0, line.indexOf(target))).toUpperCase();
    return { hidden: flags.includes("H"), readonly: flags.includes("R") };
  } catch {
    return null;
  }
}

async function setAttribs(p, hidden, readonly) {
  const args = [`${hidden ? "+" : "-"}H`, `${readonly ? "+" : "-"}R`, String(p)];
  await execFileP("attrib.exe", args, { timeout: 8000 });
  return getAttribs(p);
}

function psQuote(s) {
  return "'" + String(s).replace(/'/g, "''") + "'";
}

function runPowerShellScript(script) {
  return execFileP(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script],
    { timeout: 180000, maxBuffer: 1024 * 1024 },
  );
}

async function zipItems(sources, destDir) {
  const list = (Array.isArray(sources) ? sources : []).map(String);
  if (!list.length) throw new Error("zipItems: no sources");
  const destAbs = path.resolve(String(destDir));
  const base = path.basename(list[0]) || "Arsip";
  const zipPath = uniqueDest(destAbs, `${base}.zip`);
  const paths = list.map(psQuote).join(",");
  const script = `Compress-Archive -Path ${paths} -DestinationPath ${psQuote(zipPath)} -Force`;
  await runPowerShellScript(script);
  return zipPath;
}

function uniqueDestFolder(dir, stem) {
  let candidate = path.join(dir, stem);
  let n = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${stem} (${n})`);
    n += 1;
  }
  return candidate;
}

async function unzipItem(zipPath, destDir) {
  const src = path.resolve(String(zipPath));
  const destAbs = path.resolve(String(destDir));
  const stem = path.basename(src).replace(/\.zip$/i, "") || "HasilEkstrak";
  const dest = uniqueDestFolder(destAbs, stem);
  await fsp.mkdir(dest, { recursive: true });
  const script = `Expand-Archive -LiteralPath ${psQuote(src)} -DestinationPath ${psQuote(dest)} -Force`;
  await runPowerShellScript(script);
  return dest;
}

/* ------------------------------------------------------------------ */
/*  Planned copy/move with conflict decisions + progress + cancel      */
/* ------------------------------------------------------------------ */

const cancelledOps = new Set();

function cancelCopy(opId) {
  if (opId) cancelledOps.add(String(opId));
}

function cancelledError(created, moved) {
  const err = new Error("cancelled");
  err.code = "ECANCELLED";
  err.created = created;
  err.moved = moved;
  return err;
}

async function streamCopyFile(src, dest, hooks) {
  const rs = fs.createReadStream(src);
  const ws = fs.createWriteStream(dest);
  try {
    for await (const chunk of rs) {
      if (hooks?.shouldCancel?.()) {
        rs.destroy();
        ws.destroy();
        throw cancelledError([], []);
      }
      if (!ws.write(chunk)) await once(ws, "drain");
      hooks?.onFile?.(src, chunk.length);
    }
    ws.end();
    await once(ws, "finish");
  } catch (e) {
    rs.destroy();
    ws.destroy();
    throw e;
  }
}

async function copyRecursiveP(src, dest, hooks) {
  const st = await fsp.stat(src);
  if (st.isDirectory()) {
    await fsp.mkdir(dest, { recursive: true });
    for (const name of await fsp.readdir(src)) {
      if (hooks?.shouldCancel?.()) throw cancelledError([], []);
      await copyRecursiveP(path.join(src, name), path.join(dest, name), hooks);
    }
  } else if (st.size > 16 * 1024 * 1024) {
    await streamCopyFile(src, dest, hooks);
  } else {
    await fsp.copyFile(src, dest);
    hooks?.onFile?.(src, st.size);
  }
}

async function planCopy(sources, destDir) {
  const destAbs = path.resolve(String(destDir));
  const plan = [];
  const invalid = [];
  for (const srcRaw of Array.isArray(sources) ? sources : []) {
    const src = path.resolve(String(srcRaw));
    let st = null;
    try {
      st = await fsp.stat(src);
    } catch {
      continue;
    }
    const dest = path.join(destAbs, path.basename(src));
    if (st.isDirectory()) {
      const rel = path.relative(src, destAbs);
      if (rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel)) {
        invalid.push(src);
        continue;
      }
    }
    plan.push({ src, dest, conflict: fs.existsSync(dest), isDirectory: st.isDirectory() });
  }
  return { plan, invalid };
}

async function copyWithPlan(plan, mode, decisions = {}, opId = "", onProgress = null) {
  const created = [];
  const moved = [];
  const claimed = new Set();
  const ci = (p) => path.resolve(p).toLowerCase();
  const isCancelled = () => !!opId && cancelledOps.has(String(opId));
  const sizes = new Map();
  let total = 0;
  for (const e of plan) {
    try {
      const st = await fsp.stat(e.src);
      const sz = st.isDirectory() ? (await dirSize(e.src, 50000)).bytes : st.size;
      sizes.set(e.src, sz);
      total += sz;
    } catch {}
  }
  let done = 0;
  const hooks = {
    shouldCancel: isCancelled,
    onFile: (file, size) => {
      done += size;
      onProgress?.(file, done, total);
    },
  };
  try {
    for (const entry of plan) {
      if (isCancelled()) throw cancelledError(created, moved);
      const decision =
        entry.conflict || claimed.has(ci(entry.dest)) ? decisions[entry.src] ?? "both" : "both";
      if (decision === "skip") continue;
      let dest = entry.dest;
      if (decision === "both" && (fs.existsSync(dest) || claimed.has(ci(dest)))) {
        dest = uniqueDest(path.dirname(dest), path.basename(dest));
      }
      claimed.add(ci(dest));
      if (mode === "move") {
        let renamed = false;
        try {
          await fsp.rename(entry.src, dest);
          renamed = true;
        } catch {
          await copyRecursiveP(entry.src, dest, hooks);
          await fsp.rm(entry.src, { recursive: true, force: true });
        }
        if (renamed) {
          done += sizes.get(entry.src) ?? 0;
          onProgress?.(entry.src, done, total);
        }
        moved.push(entry.src);
      } else {
        await copyRecursiveP(entry.src, dest, hooks);
      }
      created.push(dest);
    }
  } catch (e) {
    if (e && e.code === "ECANCELLED") {
      e.created = created;
      e.moved = moved;
    }
    throw e;
  } finally {
    if (opId) cancelledOps.delete(String(opId));
  }
  return { created, moved };
}

/* ------------------------------------------------------------------ */
/*  Shortcuts (.lnk via WScript.Shell) and open-with                   */
/* ------------------------------------------------------------------ */

async function makeLnk(target, linkPath) {
  const script =
    `$s=(New-Object -ComObject WScript.Shell).CreateShortcut(${psQuote(linkPath)});` +
    `$s.TargetPath=${psQuote(target)};` +
    `$s.WorkingDirectory=${psQuote(path.dirname(target))};` +
    `$s.Save()`;
  await runPowerShellScript(script);
  return linkPath;
}

async function createShortcut(targetPath, destDir) {
  const target = path.resolve(String(targetPath));
  const destAbs = path.resolve(String(destDir));
  const linkPath = uniqueDest(destAbs, `${path.basename(target)} - Shortcut.lnk`);
  return makeLnk(target, linkPath);
}

async function createShortcutNamed(targetPath, destDir, linkName) {
  const target = path.resolve(String(targetPath));
  const destAbs = path.resolve(String(destDir));
  let base = String(linkName || "").trim() || `${path.basename(target)} - Shortcut`;
  if (!/\.lnk$/i.test(base)) base += ".lnk";
  const linkPath = uniqueDest(destAbs, base);
  return makeLnk(target, linkPath);
}

function openWithApp(appPath, filePath) {
  const child = execFile(String(appPath), [String(filePath)], { windowsHide: false }, () => {});
  child.unref();
  return true;
}

/* ------------------------------------------------------------------ */
/*  EXIF extraction (JPEG APP1 / PNG eXIf / WebP EXIF, minimal TIFF)  */
/* ------------------------------------------------------------------ */

function findJpegExif(buf) {
  let off = 2;
  while (off + 4 <= buf.length) {
    if (buf[off] !== 0xff) break;
    const marker = buf[off + 1];
    if (marker === 0xda) break; // SOS
    const len = buf.readUInt16BE(off + 2);
    if (len < 2) break;
    if (marker === 0xe1 && buf.toString("ascii", off + 4, off + 10) === "Exif\0\0") {
      return buf.subarray(off + 10, off + 2 + len);
    }
    off += 2 + len;
  }
  return null;
}

function findPngExif(buf) {
  let off = 8;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    if (type === "eXIf") return buf.subarray(off + 8, off + 8 + len);
    if (type === "IEND") break;
    off += 12 + len;
  }
  return null;
}

function findWebpExif(buf) {
  let off = 12;
  while (off + 8 <= buf.length) {
    const type = buf.toString("ascii", off, off + 4);
    const len = buf.readUInt32LE(off + 4);
    if (type === "EXIF") return buf.subarray(off + 8, off + 8 + len);
    off += 8 + len + (len % 2);
  }
  return null;
}

function parseTiff(buf) {
  if (!buf || buf.length < 8) return null;
  const le = buf.toString("ascii", 0, 2) === "II";
  if (!le && buf.toString("ascii", 0, 2) !== "MM") return null;
  const u16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const i32 = (o) => (le ? buf.readInt32LE(o) : buf.readInt32BE(o));
  if (u16(2) !== 42) return null;
  const TYPE_SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
  const readValues = (type, count, valueFieldOff) => {
    const elemSize = TYPE_SIZES[type] || 1;
    const size = elemSize * count;
    const off = size <= 4 ? valueFieldOff : u32(valueFieldOff);
    if (off + size > buf.length) return null;
    const out = [];
    for (let i = 0; i < count; i++) {
      const o = off + i * elemSize;
      switch (type) {
        case 3:
          out.push(u16(o));
          break;
        case 4:
          out.push(u32(o));
          break;
        case 9:
          out.push(i32(o));
          break;
        case 1:
        case 6:
        case 7:
          out.push(buf[o]);
          break;
        case 8:
          out.push(le ? buf.readInt16LE(o) : buf.readInt16BE(o));
          break;
        case 5: {
          const n = u32(o);
          const d = u32(o + 4);
          out.push(d ? n / d : 0);
          break;
        }
        case 10: {
          const n = i32(o);
          const d = i32(o + 4);
          out.push(d ? n / d : 0);
          break;
        }
        case 11:
          out.push(le ? buf.readFloatLE(o) : buf.readFloatBE(o));
          break;
        case 12:
          out.push(le ? buf.readDoubleLE(o) : buf.readDoubleBE(o));
          break;
        default:
          out.push(0);
      }
    }
    return out;
  };
  const readIfd = (offset) => {
    const map = new Map();
    if (!offset || offset + 2 > buf.length) return map;
    const count = u16(offset);
    for (let i = 0; i < count; i++) {
      const e = offset + 2 + i * 12;
      if (e + 12 > buf.length) break;
      map.set(u16(e), { type: u16(e + 2), count: u32(e + 4), vOff: e + 8 });
    }
    return map;
  };
  const ascii = (entry) => {
    if (!entry || entry.type !== 2) return "";
    const size = entry.count;
    const off = size <= 4 ? entry.vOff : u32(entry.vOff);
    if (off + size > buf.length) return "";
    return buf
      .toString("ascii", off, off + size)
      .replace(/\0.*$/, "")
      .trim();
  };
  const num = (entry) => {
    if (!entry) return undefined;
    const v = readValues(entry.type, entry.count, entry.vOff);
    return v && v.length ? v[0] : undefined;
  };
  const rationals = (entry) => {
    if (!entry) return [];
    return readValues(entry.type === 10 ? 10 : 5, entry.count, entry.vOff) ?? [];
  };

  const ifd0 = readIfd(u32(4));
  const exifOff = num(ifd0.get(0x8769));
  const gpsOff = num(ifd0.get(0x8825));
  const exif = exifOff ? readIfd(exifOff) : new Map();
  const gps = gpsOff ? readIfd(gpsOff) : new Map();

  const make = ascii(ifd0.get(0x010f));
  const model = ascii(ifd0.get(0x0110));
  const lensMake = ascii(exif.get(0xa433));
  const lensModel = ascii(exif.get(0xa434)) || ascii(ifd0.get(0xa434));
  const dateTakenRaw = ascii(exif.get(0x9003)) || ascii(ifd0.get(0x0132));
  const exposure = num(exif.get(0x829a));
  const fnumber = num(exif.get(0x829d));
  const iso = num(exif.get(0x8827));
  const focal = num(exif.get(0x920a));
  const focal35 = num(exif.get(0xa405));
  const width = num(exif.get(0xa002)) ?? num(ifd0.get(0x0100));
  const height = num(exif.get(0xa003)) ?? num(ifd0.get(0x0101));

  let gpsPoint = null;
  const latRef = ascii(gps.get(0x0001));
  const latParts = rationals(gps.get(0x0002));
  const lonRef = ascii(gps.get(0x0003));
  const lonParts = rationals(gps.get(0x0004));
  if (latParts.length >= 3 && lonParts.length >= 3) {
    const dec = (p, ref) => {
      const v = p[0] + p[1] / 60 + p[2] / 3600;
      return ref === "S" || ref === "W" ? -v : v;
    };
    gpsPoint = { lat: dec(latParts, latRef), lon: dec(lonParts, lonRef) };
  }

  const result = {};
  if (make) result.make = make;
  if (model) result.model = model;
  const lens = [lensMake, lensModel].filter(Boolean).join(" ");
  if (lens) result.lens = lens;
  if (dateTakenRaw) {
    result.dateTaken = dateTakenRaw;
    const m = /^(\d{4}):(\d{2}):(\d{2})[ ](\d{2}):(\d{2}):(\d{2})/.exec(dateTakenRaw);
    if (m) {
      result.dateTakenTs = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
    }
  }
  if (exposure !== undefined) result.exposure = exposure;
  if (fnumber !== undefined) result.fNumber = fnumber;
  if (iso !== undefined) result.iso = iso;
  if (focal !== undefined) result.focalMm = focal;
  if (focal35 !== undefined) result.focal35Mm = focal35;
  if (width && height) {
    result.width = width;
    result.height = height;
  }
  if (gpsPoint) result.gps = gpsPoint;
  return Object.keys(result).length ? result : null;
}

async function getExif(filePath) {
  try {
    const p = path.resolve(String(filePath));
    const fh = await fsp.open(p, "r");
    let buf;
    try {
      const st = await fh.stat();
      const toRead = Math.min(st.size, 1024 * 1024);
      buf = Buffer.alloc(toRead);
      await fh.read(buf, 0, toRead, 0);
    } finally {
      await fh.close();
    }
    let tiff = null;
    if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xd8) {
      tiff = findJpegExif(buf);
    } else if (buf.length >= 8 && buf.toString("ascii", 1, 4) === "PNG") {
      tiff = findPngExif(buf);
    } else if (
      buf.length >= 12 &&
      buf.toString("ascii", 0, 4) === "RIFF" &&
      buf.toString("ascii", 8, 12) === "WEBP"
    ) {
      tiff = findWebpExif(buf);
    }
    return tiff ? parseTiff(tiff) : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Recycle Bin: parse $I info files, restore / delete forever / empty */
/* ------------------------------------------------------------------ */

async function recycleBinRoots() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const checks = await Promise.all(
    letters.map(async (L) => {
      const root = `${L}:\\$Recycle.Bin`;
      const st = await statSafe(root, 600);
      return st && st.isDirectory() ? root : null;
    }),
  );
  return checks.filter(Boolean);
}

function parseInfoFile(buf) {
  if (!buf || buf.length < 28) return null;
  const size = Number(buf.readBigInt64LE(8));
  const ft = buf.readBigInt64LE(16);
  const deletedAt = ft > 0n ? Math.round(Number(ft - 116444736000000000n) / 10000) : 0;
  const pathLen = buf.readInt32LE(24);
  let original = "";
  if (pathLen > 0 && pathLen < 4096 && buf.length >= 28 + pathLen * 2) {
    original = buf.toString("utf16le", 28, 28 + pathLen * 2).replace(/\0.*$/, "");
  }
  if (!original) {
    original = buf.toString("utf16le", 24, Math.min(buf.length, 24 + 520)).replace(/\0.*$/, "");
  }
  return original ? { size, deletedAt, originalPath: original } : null;
}

async function listRecycleBin() {
  const out = [];
  for (const root of await recycleBinRoots()) {
    let sids = [];
    try {
      sids = await fsp.readdir(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const sid of sids) {
      if (!sid.isDirectory()) continue;
      const sidDir = path.join(root, sid.name);
      let files = [];
      try {
        files = await fsp.readdir(sidDir);
      } catch {
        continue;
      }
      for (const f of files) {
        if (!f.startsWith("$I")) continue;
        const infoPath = path.join(sidDir, f);
        const dataPath = path.join(sidDir, "$R" + f.slice(2));
        let parsed = null;
        try {
          parsed = parseInfoFile(await fsp.readFile(infoPath));
        } catch {
          continue;
        }
        if (!parsed) continue;
        const dst = await statSafe(dataPath, 0);
        if (!dst) continue;
        out.push({
          name: path.basename(parsed.originalPath),
          path: dataPath,
          infoPath,
          originalPath: parsed.originalPath,
          isDirectory: dst.isDirectory(),
          size: dst.isDirectory() ? 0 : dst.size,
          mtime: parsed.deletedAt,
          deletedAt: parsed.deletedAt,
          ext: dst.isDirectory() ? "" : path.extname(parsed.originalPath).slice(1).toUpperCase(),
        });
      }
    }
  }
  return out;
}

async function restoreRecycle(infoPaths) {
  const restored = [];
  for (const infoPathRaw of Array.isArray(infoPaths) ? infoPaths : []) {
    const infoPath = path.resolve(String(infoPathRaw));
    let parsed = null;
    try {
      parsed = parseInfoFile(await fsp.readFile(infoPath));
    } catch {
      continue;
    }
    if (!parsed) continue;
    const dataPath = path.join(path.dirname(infoPath), "$R" + path.basename(infoPath).slice(2));
    const dest0 = path.resolve(parsed.originalPath);
    const parent = path.dirname(dest0);
    await fsp.mkdir(parent, { recursive: true });
    const dest = fs.existsSync(dest0) ? uniqueDest(parent, path.basename(dest0)) : dest0;
    let renamed = false;
    for (let attempt = 0; attempt < 6 && !renamed; attempt++) {
      try {
        await fsp.rename(dataPath, dest);
        renamed = true;
      } catch (e) {
        if (e && e.code === "EXDEV") {
          await copyRecursive(dataPath, dest);
          await fsp.rm(dataPath, { recursive: true, force: true });
          renamed = true;
        } else if (
          e &&
          (e.code === "EBUSY" || e.code === "EPERM" || e.code === "EACCES") &&
          attempt < 5
        ) {
          await delay(400); // transient AV/indexer lock on the $R file — retry
        } else {
          throw e;
        }
      }
    }
    await fsp.rm(infoPath, { force: true });
    restored.push(dest);
  }
  return restored;
}

async function deleteRecycleForever(infoPaths) {
  let count = 0;
  for (const infoPathRaw of Array.isArray(infoPaths) ? infoPaths : []) {
    const infoPath = path.resolve(String(infoPathRaw));
    const dataPath = path.join(path.dirname(infoPath), "$R" + path.basename(infoPath).slice(2));
    await fsp.rm(dataPath, { recursive: true, force: true });
    await fsp.rm(infoPath, { force: true });
    count += 1;
  }
  return count;
}

async function emptyRecycleBin() {
  let count = 0;
  for (const root of await recycleBinRoots()) {
    let sids = [];
    try {
      sids = await fsp.readdir(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const sid of sids) {
      if (!sid.isDirectory()) continue;
      const sidDir = path.join(root, sid.name);
      let files = [];
      try {
        files = await fsp.readdir(sidDir);
      } catch {
        continue;
      }
      for (const f of files) {
        if (/^\$[RI]/.test(f)) {
          await fsp.rm(path.join(sidDir, f), { recursive: true, force: true });
          count += 1;
        }
      }
    }
  }
  return count;
}

async function writeTextFile(file, content) {
  const dest = path.resolve(String(file));
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  await fsp.writeFile(dest, String(content ?? ""), "utf8");
  return dest;
}

async function saveBinaryFile(file, data) {
  let dest = path.resolve(String(file));
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  if (fs.existsSync(dest)) {
    const ext = path.extname(dest);
    const base = dest.slice(0, dest.length - ext.length);
    for (let i = 1; ; i++) {
      const cand = `${base} (${i})${ext}`;
      if (!fs.existsSync(cand)) {
        dest = cand;
        break;
      }
    }
  }
  await fsp.writeFile(dest, Buffer.from(data));
  return dest;
}

async function listByKind(dirs, exts, maxItems = 800, maxDepth = 3) {
  const extSet = new Set((exts || []).map((e) => String(e).toLowerCase().replace(/^\./, "")));
  const out = [];
  const queue = [];
  for (const d of dirs || []) if (d) queue.push({ dir: path.resolve(String(d)), depth: 0 });
  const skip = new Set(["system volume information", "$recycle.bin", "node_modules"]);
  while (queue.length > 0 && out.length < maxItems) {
    const { dir, depth } = queue.shift();
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (out.length >= maxItems) break;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (depth < maxDepth && !skip.has(ent.name.toLowerCase())) queue.push({ dir: full, depth: depth + 1 });
      } else if (ent.isFile()) {
        const ext = path.extname(ent.name).slice(1).toLowerCase();
        if (extSet.has(ext)) out.push(full);
      }
    }
  }
  const raws = [];
  for (let i = 0; i < out.length; i += 32) {
    const batch = await Promise.all(out.slice(i, i + 32).map((p) => statItem(p).catch(() => null)));
    for (const r of batch) if (r) raws.push(r);
  }
  return raws;
}

async function hashFileSha256(file) {
  const crypto = require("node:crypto");
  const hash = crypto.createHash("sha256");
  const stream = fs.createReadStream(path.resolve(String(file)));
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest("hex");
}

function find7z() {
  const bundled = path.join(__dirname, "bin", "7z.exe").replace(/app\.asar([\\/])/i, "app.asar.unpacked$1");
  if (fs.existsSync(bundled)) return bundled;
  const pf = process.env["ProgramFiles"] || "C:\\Program Files";
  const p1 = path.join(pf, "7-Zip", "7z.exe");
  if (fs.existsSync(p1)) return p1;
  const pf86 = process.env["ProgramFiles(x86)"];
  if (pf86) {
    const p2 = path.join(pf86, "7-Zip", "7z.exe");
    if (fs.existsSync(p2)) return p2;
  }
  return "7z";
}

async function listArchiveEntries(filePath) {
  const exe = find7z();
  let out;
  try {
    out = await execFileP(exe, ["l", "-slt", "--", String(filePath)], { timeout: 120000, windowsHide: true });
  } catch {
    throw new Error("archive list failed");
  }
  const entries = [];
  let inList = false;
  for (const block of out.split(/\r?\n\r?\n/)) {
    if (block.startsWith("----------")) {
      inList = true;
      continue;
    }
    if (!inList) continue;
    const fields = {};
    for (const line of block.split(/\r?\n/)) {
      const eq = line.indexOf(" = ");
      if (eq > 0) fields[line.slice(0, eq).trim()] = line.slice(eq + 3).trim();
    }
    if (!fields.Path) continue;
    const attrs = fields.Attributes || "";
    const isDir = attrs.startsWith("D") || fields.Folder === "+";
    let mtime = fields.Modified ? Date.parse(fields.Modified.replace(" ", "T")) : 0;
    if (Number.isNaN(mtime) && fields.Modified) {
      const m = fields.Modified.match(/(\d{4})-(\d{2})-(\d{2})[ ](\d{2}):(\d{2}):(\d{2})/);
      if (m) mtime = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
    }
    entries.push({
      name: fields.Path.replace(/\\/g, "/"),
      isDir,
      size: parseInt(fields.Size || "0", 10) || 0,
      compressedSize: parseInt(fields["Packed Size"] || "0", 10) || 0,
      mtime: Number.isNaN(mtime) ? 0 : mtime,
      method: 0,
    });
  }
  return entries;
}

let nameIndexCache = null;

function nameIndexPath() {
  const os = require("node:os");
  return path.join(os.homedir(), "AppData", "Roaming", "mikrostock-explorer", "name-index.gz");
}

async function loadNameIndex() {
  if (nameIndexCache) return nameIndexCache;
  try {
    const zlib = require("node:zlib");
    const gz = await fsp.readFile(nameIndexPath());
    const text = zlib.gunzipSync(gz).toString("utf8");
    nameIndexCache = text ? text.split("\n") : [];
    return nameIndexCache;
  } catch {
    return null;
  }
}

async function buildNameIndex() {
  const drives = (await listDrives()).filter((d) => d.type === 3);
  const skip = new Set(["system volume information", "$recycle.bin", "recovery", "windows", "program files", "program files (x86)", "programdata", "node_modules"]);
  const CAP = 1500000;
  const all = [];
  const queue = drives.map((d) => d.path);
  const worker = async () => {
    while (queue.length > 0) {
      if (all.length >= CAP) return;
      const dir = queue.shift();
      let entries;
      try {
        entries = await fsp.readdir(dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const ent of entries) {
        if (all.length >= CAP) return;
        const full = path.join(dir, ent.name);
        all.push(full);
        if (ent.isDirectory() && !skip.has(ent.name.toLowerCase())) queue.push(full);
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  const file = nameIndexPath();
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const zlib = require("node:zlib");
  await fsp.writeFile(file, zlib.gzipSync(Buffer.from(all.join("\n"), "utf8")));
  nameIndexCache = all;
  return { count: all.length, truncated: all.length >= CAP };
}

async function searchIndexNames(query, limit = 1500) {
  const idx = await loadNameIndex();
  if (!idx) return null;
  const q = String(query ?? "").toLowerCase().trim();
  if (!q) return [];
  const matched = [];
  for (const p of idx) {
    if (p.toLowerCase().includes(q)) {
      matched.push(p);
      if (matched.length >= limit) break;
    }
  }
  const out = [];
  for (let i = 0; i < matched.length; i += 32) {
    const batch = await Promise.all(matched.slice(i, i + 32).map((p) => statItem(p).catch(() => null)));
    for (const r of batch) if (r) out.push(r);
  }
  return out;
}

async function nameIndexStatus() {
  const file = nameIndexPath();
  try {
    const st = await fsp.stat(file);
    return { built: true, count: nameIndexCache ? nameIndexCache.length : null, builtAt: st.mtimeMs };
  } catch {
    return { built: false, count: null, builtAt: null };
  }
}

async function searchGlobalNames(query, limit = 1500) {
  const q = String(query ?? "").toLowerCase().trim();
  if (!q) return [];
  const drives = (await listDrives()).filter((d) => d.type === 3);
  const skip = new Set(["system volume information", "$recycle.bin", "recovery"]);
  const matched = [];
  const deadline = Date.now() + 25000;
  const queue = drives.map((d) => d.path);
  const worker = async () => {
    while (queue.length > 0) {
      if (matched.length >= limit || Date.now() > deadline) return;
      const dir = queue.shift();
      let entries;
      try {
        entries = await fsp.readdir(dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const ent of entries) {
        if (matched.length >= limit) return;
        const full = path.join(dir, ent.name);
        if (ent.name.toLowerCase().includes(q)) matched.push(full);
        if (ent.isDirectory() && !skip.has(ent.name.toLowerCase())) queue.push(full);
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  const out = [];
  for (let i = 0; i < matched.length; i += 32) {
    const batch = matched.slice(i, i + 32);
    const raws = await Promise.all(batch.map((p) => statItem(p).catch(() => null)));
    for (const r of raws) if (r) out.push(r);
  }
  return out;
}

async function readTextFile(file, maxBytes = 10 * 1024 * 1024) {
  const p = path.resolve(String(file));
  const st = await fsp.stat(p);
  if (st.size > maxBytes) throw new Error("file too large");
  return fsp.readFile(p, "utf8");
}

/* ------------------------------------------------------------------ */
/*  Batch rename (two-phase, collision-safe) + duplicate finder        */
/* ------------------------------------------------------------------ */

async function renameMany(pairs) {
  const list = Array.isArray(pairs) ? pairs : [];
  const prepared = [];
  for (const p of list) {
    const src = path.resolve(String(p.src));
    const name = String(p.name || "").trim();
    if (!name || /[\\\/:*?"<>|]/.test(name)) {
      const e = new Error("invalid name");
      e.code = "EINVAL";
      throw e;
    }
    prepared.push({ src, name, dir: path.dirname(src), tmp: null });
  }
  const finals = new Map();
  for (const p of prepared) {
    const key = path.join(p.dir, p.name).toLowerCase();
    if (finals.has(key)) {
      const e = new Error("duplicate target");
      e.code = "EDUP";
      throw e;
    }
    finals.set(key, p);
  }
  const srcSet = new Set(prepared.map((p) => p.src.toLowerCase()));
  for (const p of prepared) {
    const dest = path.join(p.dir, p.name);
    if (!srcSet.has(dest.toLowerCase()) && fs.existsSync(dest)) {
      const e = new Error("target exists");
      e.code = "EEXIST";
      throw e;
    }
  }
  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i];
    p.tmp = path.join(p.dir, `.mse-rename-${process.pid}-${i}.tmp`);
    await fsp.rename(p.src, p.tmp);
  }
  const out = [];
  for (const p of prepared) {
    const dest = path.join(p.dir, p.name);
    await fsp.rename(p.tmp, dest);
    out.push(dest);
  }
  return out;
}

async function hashFile(p) {
  const hash = crypto.createHash("sha256");
  const stream = fs.createReadStream(p);
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest("hex");
}

async function findDuplicates(root, cap = 30000) {
  const { items } = await searchRecursive(root, cap, false);
  const files = items.filter((i) => !i.isDirectory);
  const bySize = new Map();
  for (const f of files) {
    const arr = bySize.get(f.size) ?? [];
    arr.push(f);
    bySize.set(f.size, arr);
  }
  const groups = [];
  for (const [size, arr] of bySize) {
    if (arr.length < 2) continue;
    const byHash = new Map();
    for (const f of arr) {
      let h;
      try {
        h = await hashFile(f.path);
      } catch {
        continue;
      }
      const l = byHash.get(h) ?? [];
      l.push(f.path);
      byHash.set(h, l);
    }
    for (const [hash, paths] of byHash) {
      if (paths.length > 1) groups.push({ hash, size, files: paths.sort() });
    }
  }
  groups.sort((a, b) => b.size * (b.files.length - 1) - a.size * (a.files.length - 1));
  return { groups, scanned: files.length };
}

/* ------------------------------------------------------------------ */
/*  ZIP archives: central-directory listing + entry extraction         */
/* ------------------------------------------------------------------ */

function dosDateTimeToTs(date, time) {
  const year = ((date >> 9) & 0x7f) + 1980;
  const month = ((date >> 5) & 0x0f) || 1;
  const day = (date & 0x1f) || 1;
  const hour = (time >> 11) & 0x1f;
  const minute = (time >> 5) & 0x3f;
  const second = (time & 0x1f) * 2;
  return new Date(year, month - 1, day, hour, minute, second).getTime();
}

function findZipEocd(buf) {
  const start = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= start; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      const commentLen = buf.readUInt16LE(i + 20);
      if (i + 22 + commentLen === buf.length) return i;
    }
  }
  return -1;
}

async function readZipCentral(zipPath) {
  const buf = await fsp.readFile(zipPath);
  const eocd = findZipEocd(buf);
  if (eocd < 0) {
    const e = new Error("not a zip archive");
    e.code = "EINVAL";
    throw e;
  }
  let count = buf.readUInt16LE(eocd + 10);
  let cdSize = buf.readUInt32LE(eocd + 12);
  let cdOffset = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    const loc = eocd - 20;
    if (loc < 0 || buf.readUInt32LE(loc) !== 0x07064b50) {
      const e = new Error("zip64 locator missing");
      e.code = "EINVAL";
      throw e;
    }
    const eocd64 = Number(buf.readBigUInt64LE(loc + 8));
    count = Number(buf.readBigUInt64LE(eocd64 + 32));
    cdSize = Number(buf.readBigUInt64LE(eocd64 + 40));
    cdOffset = Number(buf.readBigUInt64LE(eocd64 + 48));
  }
  const entries = [];
  let p = cdOffset;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) break;
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const time = buf.readUInt16LE(p + 12);
    const date = buf.readUInt16LE(p + 14);
    let compressed = buf.readUInt32LE(p + 20);
    let size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    let localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen).replace(/\\/g, "/");
    let ep = p + 46 + nameLen;
    const extraEnd = ep + extraLen;
    while (ep + 4 <= extraEnd) {
      const id = buf.readUInt16LE(ep);
      const len = buf.readUInt16LE(ep + 2);
      if (id === 0x0001) {
        let q = ep + 4;
        if (size === 0xffffffff) {
          size = Number(buf.readBigUInt64LE(q));
          q += 8;
        }
        if (compressed === 0xffffffff) {
          compressed = Number(buf.readBigUInt64LE(q));
          q += 8;
        }
        if (localOffset === 0xffffffff) localOffset = Number(buf.readBigUInt64LE(q));
      }
      ep += 4 + len;
    }
    entries.push({
      name,
      isDir: name.endsWith("/"),
      method,
      flags,
      size,
      compressedSize: compressed,
      mtime: dosDateTimeToTs(date, time),
      localOffset,
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return { buf, entries };
}

async function listZipEntries(zipPath) {
  const { entries } = await readZipCentral(path.resolve(String(zipPath)));
  return entries.map(({ name, isDir, size, compressedSize, mtime, method }) => ({
    name,
    isDir,
    size,
    compressedSize,
    mtime,
    method,
  }));
}

function zipEntryData(buf, entry) {
  const p = entry.localOffset;
  if (p + 30 > buf.length || buf.readUInt32LE(p) !== 0x04034b50) {
    const e = new Error("local header rusak");
    e.code = "EINVAL";
    throw e;
  }
  if (entry.flags & 0x1) {
    const e = new Error("entri terenkripsi");
    e.code = "EENCRYPTED";
    throw e;
  }
  const nameLen = buf.readUInt16LE(p + 26);
  const extraLen = buf.readUInt16LE(p + 28);
  const dataStart = p + 30 + nameLen + extraLen;
  const raw = buf.subarray(dataStart, dataStart + entry.compressedSize);
  if (entry.method === 0) return Buffer.from(raw);
  if (entry.method === 8) return zlib.inflateRawSync(raw);
  const e = new Error(`metode kompresi tidak didukung (${entry.method})`);
  e.code = "EUNSUPPORTED";
  throw e;
}

async function extractZipEntries(zipPath, targets, destDir) {
  const absZip = path.resolve(String(zipPath));
  const dest = path.resolve(String(destDir));
  const { buf, entries } = await readZipCentral(absZip);
  const wanted = (Array.isArray(targets) ? targets : []).map((t) => String(t).replace(/\/+$/, ""));
  const match = (name) =>
    wanted.some((t) => t === "" || name === t || name.startsWith(t + "/"));
  await fsp.mkdir(dest, { recursive: true });
  const created = [];
  for (const entry of entries) {
    if (!match(entry.name)) continue;
    const rel = entry.name
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .split("/")
      .filter((s) => s && s !== "." && s !== "..")
      .join(path.sep);
    if (!rel) continue;
    const outPath = path.join(dest, rel);
    if (entry.isDir) {
      await fsp.mkdir(outPath, { recursive: true });
      continue;
    }
    await fsp.mkdir(path.dirname(outPath), { recursive: true });
    await fsp.writeFile(outPath, zipEntryData(buf, entry));
    created.push(outPath);
  }
  return created;
}

/* ------------------------------------------------------------------ */
/*  Network (SMB): enumerate computers and their shares via `net view` */
/* ------------------------------------------------------------------ */

async function listNetworkComputers() {
  let out = "";
  try {
    out = await execFileP("net.exe", ["view"], { timeout: 30000 });
  } catch {
    return [];
  }
  const names = [];
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/^\\\\([^\s\\]+)/);
    if (m) names.push(m[1]);
  }
  return [...new Set(names)];
}

async function listNetworkShares(host) {
  const h = String(host).replace(/\\/g, "").trim();
  if (!h) return [];
  const out = await execFileP("net.exe", ["view", `\\\\${h}`], { timeout: 20000 });
  const lines = out.split(/\r?\n/);
  const sepIdx = lines.findIndex((l) => /^-{10,}\s*$/.test(l.trim()));
  if (sepIdx < 0) return [];
  const shares = [];
  for (let i = sepIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || line.startsWith("The command")) break;
    const parts = line.trim().split(/\s+/);
    if (parts.length >= 2) shares.push({ name: parts[0], type: parts[1] });
    else if (parts.length === 1) shares.push({ name: parts[0], type: "Disk" });
  }
  return shares;
}

/** PowerShell scripts live in app.asar.unpacked when packaged (see asarUnpack). */
function ps1Script(name) {
  return path.join(__dirname, name).replace(/app\.asar([\\/])/i, "app.asar.unpacked$1");
}

async function extractShellIcon(filePath, outPng) {
  const script = ps1Script("extract-icon.ps1");
  await execFileP(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", String(filePath), "-Out", String(outPng)],
    { timeout: 15000 },
  );
  return outPng;
}

async function extractShellThumb(filePath, outPng) {
  const script = ps1Script("extract-thumb.ps1");
  await execFileP(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", String(filePath), "-Size", "256", "-Out", String(outPng)],
    { timeout: 20000 },
  );
  return outPng;
}

/** Opens the native Windows property sheet (shell verb) in a detached helper. */
function openPropertiesNative(filePath) {
  try {
    const script = ps1Script("properties.ps1");
    if (!fs.existsSync(script)) return false;
    const child = spawn(
      "powershell.exe",
      ["-STA", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", String(filePath)],
      // NOTE: no `detached: true` — a detached (console-less) child silently
      // fails to show the shell property sheet. unref() is enough.
      { stdio: "ignore", windowsHide: false },
    );
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

/* ---------------- "Open with" (default app + candidates) ---------------- */

const TEXT_EXTS_SET = new Set([
  "txt", "md", "log", "json", "csv", "ts", "tsx", "js", "jsx", "py",
  "html", "css", "xml", "yml", "yaml", "ini", "cpp", "h", "java", "go", "rs",
]);
const AUDIO_EXTS_SET = new Set(["mp3", "wav", "flac", "ogg", "m4a", "aac", "wma"]);

async function getDefaultApp(ext) {
  const e = String(ext || "").toLowerCase().replace(/^\./, "");
  if (!e) return null;
  try {
    const out = await execFileP(
      "reg.exe",
      ["query", `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.${e}\\UserChoice`, "/v", "ProgId"],
      { timeout: 8000 },
    );
    const m = out.match(/ProgId\s+REG_SZ\s+(.+)/);
    if (!m) return null;
    const progId = m[1].trim();
    let name = progId;
    try {
      const out2 = await execFileP("reg.exe", ["query", `HKCR\\${progId}`, "/ve"], { timeout: 8000 });
      const m2 = out2.match(/REG_SZ\s+(.+)/);
      if (m2) name = m2[1].trim();
    } catch {}
    return { progId, name };
  } catch {
    return null;
  }
}

async function openWithApps(filePath) {
  const p = String(filePath);
  const ext = path.extname(p).slice(1).toLowerCase();
  const script = ps1Script("open-with.ps1");
  if (fs.existsSync(script)) {
    try {
      const out = await execFileP(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", p],
        { timeout: 20000, maxBuffer: 1024 * 1024 },
      );
      const text = String(out || "").trim();
      if (text) {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          return parsed
            .map((a) => ({
              label: String(a?.label || "").trim(),
              exe: String(a?.exe || ""),
              progId: String(a?.progId || ""),
              appId: String(a?.appId || ""),
              command: String(a?.command || ""),
              icon: String(a?.exe || ""),
            }))
            .filter((a) => a.label && (a.exe || a.progId || a.appId));
        }
      }
    } catch {}
  }

  // Fallback when the registry probe is unavailable.
  let candidates = [];
  if (isImagePath(p)) candidates = [["Paint", "mspaint.exe"]];
  else if (isVideoPath(p) || AUDIO_EXTS_SET.has(ext)) candidates = [["Media Player", "wmplayer.exe"]];
  else if (TEXT_EXTS_SET.has(ext)) candidates = [["Notepad", "notepad.exe"]];
  else if (ext === "pdf") candidates = [["Microsoft Edge", "msedge.exe"]];
  else if (ext === "zip") candidates = [["File Explorer", "explorer.exe"]];
  const out = [];
  for (const [label, exe] of candidates) {
    try {
      await execFileP("where.exe", [exe], { timeout: 5000 });
      out.push({ label, exe, progId: "", appId: "", command: "", icon: exe });
    } catch {}
  }
  return out;
}

function expandAssocCommand(command, filePath) {
  const file = String(filePath);
  let out = String(command || "").trim();
  if (!out) return "";
  out = out.replace(/"%(?:1|l|L)"/g, () => `"${file}"`);
  out = out.replace(/%(?:1|l|L|\*)/g, () => `"${file}"`);
  return out;
}

/** Launch a specific "Open with" candidate returned by openWithApps(). */
function openWithEntry(entry, filePath) {
  const e = entry && typeof entry === "object" ? entry : {};
  const file = String(filePath);
  const exe = String(e.exe || "");
  const command = String(e.command || "");
  const progId = String(e.progId || "");
  const appId = String(e.appId || "");

  try {
    const packaged = appId.includes("!");
    if (packaged && fs.existsSync(ps1Script("open-app.ps1"))) {
      const script = ps1Script("open-app.ps1");
      const args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", file, "-AppId", appId];
      const child = spawn("powershell.exe", args, { stdio: "ignore", windowsHide: true });
      child.on("error", () => {});
      child.unref();
      return true;
    }
    if (command) {
      const line = expandAssocCommand(command, file);
      if (line) {
        const child = exec(line, { windowsHide: false }, () => {});
        child.unref();
        return true;
      }
    }
    if (exe) return openWithApp(exe, file);
    if (appId || progId) {
      const script = ps1Script("open-app.ps1");
      if (fs.existsSync(script)) {
        const args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", file];
        if (appId) args.push("-AppId", appId);
        else args.push("-ProgId", progId);
        const child = spawn("powershell.exe", args, { stdio: "ignore", windowsHide: true });
        child.on("error", () => {});
        child.unref();
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/* ---------------- WinRAR integration ---------------- */

function findWinRAR() {
  const candidates = [
    path.join(process.env.ProgramFiles || "C:\\Program Files", "WinRAR", "WinRAR.exe"),
    path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "WinRAR", "WinRAR.exe"),
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch {}
  }
  for (const key of ["HKLM\\SOFTWARE\\WinRAR", "HKLM\\SOFTWARE\\WOW6432Node\\WinRAR", "HKCU\\SOFTWARE\\WinRAR"]) {
    try {
      const out = execFileSync(
        "reg.exe",
        ["query", key, "/v", "exe64"],
        { encoding: "utf8", timeout: 4000, windowsHide: true },
      );
      const m = String(out).match(/exe64\s+REG_SZ\s+(.+)/i);
      if (m && fs.existsSync(m[1].trim())) return m[1].trim();
    } catch {}
  }
  return null;
}

function getArchiveTools() {
  return { winrar: findWinRAR() };
}

function winrarRun(archive, mode) {
  const exe = findWinRAR();
  if (!exe) return false;
  const src = path.resolve(String(archive));
  const dir = path.dirname(src);
  const stem = path.basename(src, path.extname(src));
  let args;
  switch (String(mode)) {
    case "open":
      args = [src];
      break;
    case "extract-dialog":
      args = ["x", src];
      break;
    case "extract-to":
      args = ["x", "-y", src, path.join(dir, stem) + path.sep];
      break;
    case "extract-here":
    default:
      args = ["x", "-y", src];
      break;
  }
  try {
    const child = spawn(exe, args, { cwd: dir, stdio: "ignore", windowsHide: false });
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

/* ---------------- open terminal in folder ---------------- */

function terminalLaunchFor(dirPath) {
  const cwd = path.resolve(String(dirPath));
  const wtPath = path.join(os.homedir(), "AppData", "Local", "Microsoft", "WindowsApps", "wt.exe");
  if (fs.existsSync(wtPath)) return { file: "wt.exe", args: ["-d", cwd], cwd };
  return { file: "powershell.exe", args: [], cwd };
}

async function openTerminalIn(dirPath) {
  const { file, args, cwd } = terminalLaunchFor(dirPath);
  try {
    const child = execFile(file, args, { cwd, windowsHide: false });
    child.unref();
    return true;
  } catch {
    return false;
  }
}

/* ---------------- write IPTC metadata into JPEG/PNG ---------------- */

function iptcDataset(record, dataset, data) {
  const payload = Buffer.isBuffer(data) ? data : Buffer.from(String(data), "utf8");
  const len = payload.length;
  let header;
  if (len < 32768) {
    header = Buffer.from([0x1c, record, dataset, (len >> 8) & 0xff, len & 0xff]);
  } else {
    header = Buffer.from([0x1c, record, dataset, 0x80 | ((2 >> 8) & 0xff), 2 & 0xff, (len >> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff]);
  }
  return Buffer.concat([header, payload]);
}

function buildIptcBlock(meta) {
  const parts = [];
  // Announce UTF-8 (ESC % G) so non-ASCII captions survive in strict readers.
  parts.push(iptcDataset(1, 90, Buffer.from([0x1b, 0x25, 0x47])));
  if (meta.title) parts.push(iptcDataset(2, 5, String(meta.title).slice(0, 64)));
  if (meta.caption) parts.push(iptcDataset(2, 120, String(meta.caption).slice(0, 2000)));
  for (const kw of meta.keywords ?? []) {
    const k = String(kw).trim();
    if (k) parts.push(iptcDataset(2, 25, k.slice(0, 64)));
  }
  return Buffer.concat(parts);
}

function photoshopIptcResource(iptc) {
  const name = Buffer.from([0]);
  const namePadded = name.length % 2 === 0 ? name : Buffer.concat([name, Buffer.from([0])]);
  const sizeBuf = Buffer.alloc(4);
  sizeBuf.writeUInt32BE(iptc.length, 0);
  const dataPadded = iptc.length % 2 === 1 ? Buffer.concat([iptc, Buffer.from([0])]) : iptc;
  return Buffer.concat([Buffer.from("8BIM", "ascii"), Buffer.from([0x04, 0x04]), namePadded, sizeBuf, dataPadded]);
}

function rebuildPhotoshopBlock(oldBlock, iptc) {
  // oldBlock: bytes after "Photoshop 3.0\0" header (or null). Drop old IPTC (0x0404).
  const kept = [];
  if (oldBlock) {
    let p = 0;
    while (p + 11 <= oldBlock.length) {
      if (oldBlock.toString("ascii", p, p + 4) !== "8BIM") break;
      const resId = oldBlock.readUInt16BE(p + 4);
      let q = p + 6;
      const nameLen = oldBlock[q];
      q += 1 + nameLen;
      if ((1 + nameLen) % 2 !== 0) q += 1;
      if (q + 4 > oldBlock.length) break;
      const size = oldBlock.readUInt32BE(q);
      q += 4;
      const dataStart = q;
      q += size + (size % 2);
      if (resId !== 0x0404) kept.push(oldBlock.subarray(p, q));
      p = dataStart + size + (size % 2);
    }
  }
  return Buffer.concat([Buffer.from("Photoshop 3.0\0", "ascii"), ...kept, photoshopIptcResource(iptc)]);
}

async function writeJpegIptc(filePath, meta) {
  const buf = await fsp.readFile(filePath);
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    const e = new Error("bukan file JPEG");
    e.code = "EINVAL";
    throw e;
  }
  const iptc = buildIptcBlock(meta);
  const psBlock = rebuildPhotoshopBlock(null, iptc);
  // Walk segments: remember insert position (after APP0 if present) and any
  // existing APP13 Photoshop segment to replace.
  let insertAt = 2;
  let app13Range = null;
  let p = 2;
  while (p + 4 <= buf.length) {
    if (buf[p] !== 0xff) break;
    const marker = buf[p + 1];
    if (marker === 0xda || marker === 0xd9) break; // SOS/EOI: scan data follows
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      p += 2;
      continue;
    }
    const len = buf.readUInt16BE(p + 2);
    if (len < 2 || p + 2 + len > buf.length) break;
    if (marker === 0xe0 && insertAt === 2) insertAt = p + 2 + len;
    if (marker === 0xed && buf.toString("ascii", p + 4, p + 4 + 14) === "Photoshop 3.0\0") {
      app13Range = [p, p + 2 + len];
    }
    p += 2 + len;
  }
  const segLen = psBlock.length + 2;
  if (segLen > 0xffff) {
    const e = new Error("metadata terlalu besar untuk satu segmen JPEG");
    e.code = "ETOOBIG";
    throw e;
  }
  const segHeader = Buffer.from([0xff, 0xed, (segLen >> 8) & 0xff, segLen & 0xff]);
  const segment = Buffer.concat([segHeader, psBlock]);
  let out;
  if (app13Range) {
    out = Buffer.concat([buf.subarray(0, app13Range[0]), segment, buf.subarray(app13Range[1])]);
  } else {
    out = Buffer.concat([buf.subarray(0, insertAt), segment, buf.subarray(insertAt)]);
  }
  await fsp.writeFile(filePath, out);
  return out.length;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngTextChunk(keyword, text) {
  const data = Buffer.concat([Buffer.from(keyword, "latin1"), Buffer.from([0]), Buffer.from(String(text), "utf8")]);
  const type = Buffer.from("tEXt", "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([type, data])), 0);
  return Buffer.concat([len, type, data, crc]);
}

async function writePngText(filePath, meta) {
  const buf = await fsp.readFile(filePath);
  const SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 8 || SIG.some((b, i) => buf[i] !== b)) {
    const e = new Error("bukan file PNG");
    e.code = "EINVAL";
    throw e;
  }
  const dropKeys = new Set(["keywords", "description", "title", "caption", "comment"]);
  const chunks = [];
  let insertAt = -1;
  let p = 8;
  while (p + 12 <= buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString("ascii", p + 4, p + 8);
    const chunkEnd = p + 12 + len;
    if (chunkEnd > buf.length) break;
    if (type === "IHDR") insertAt = chunkEnd;
    if (type === "IEND") break;
    let keep = true;
    if (type === "tEXt" || type === "iTXt" || type === "zTXt") {
      const nul = buf.indexOf(0, p + 8);
      if (nul > 0 && nul < p + 8 + len) {
        const key = buf.toString("latin1", p + 8, nul).toLowerCase();
        if (dropKeys.has(key)) keep = false;
      }
    }
    if (keep) chunks.push(buf.subarray(p, chunkEnd));
    p = chunkEnd;
  }
  if (insertAt < 0) {
    const e = new Error("chunk IHDR tidak ditemukan");
    e.code = "EINVAL";
    throw e;
  }
  const fresh = [];
  if (meta.title) fresh.push(pngTextChunk("Title", String(meta.title).slice(0, 200)));
  if (meta.caption) fresh.push(pngTextChunk("Description", String(meta.caption).slice(0, 2000)));
  const kws = (meta.keywords ?? []).map((k) => String(k).trim()).filter(Boolean);
  if (kws.length) fresh.push(pngTextChunk("Keywords", kws.join(", ")));
  // Reassemble: walk original again, inserting fresh chunks right after IHDR.
  const outParts = [buf.subarray(0, 8)];
  p = 8;
  let inserted = false;
  while (p + 12 <= buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString("ascii", p + 4, p + 8);
    const chunkEnd = p + 12 + len;
    if (chunkEnd > buf.length) break;
    let keep = true;
    if (type === "tEXt" || type === "iTXt" || type === "zTXt") {
      const nul = buf.indexOf(0, p + 8);
      if (nul > 0 && nul < p + 8 + len) {
        const key = buf.toString("latin1", p + 8, nul).toLowerCase();
        if (dropKeys.has(key)) keep = false;
      }
    }
    if (keep) outParts.push(buf.subarray(p, chunkEnd));
    if (type === "IHDR") {
      outParts.push(...fresh);
      inserted = true;
    }
    p = chunkEnd;
    if (type === "IEND") break;
  }
  if (!inserted) outParts.push(...fresh);
  const out = Buffer.concat(outParts);
  await fsp.writeFile(filePath, out);
  return out.length;
}

async function writeImageMetadata(filePath, meta) {
  const p = String(filePath);
  const lower = p.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return writeJpegIptc(p, meta ?? {});
  if (lower.endsWith(".png")) return writePngText(p, meta ?? {});
  const e = new Error("penulisan metadata hanya mendukung JPEG dan PNG");
  e.code = "EUNSUPPORTED";
  throw e;
}

/* ---------------- mapped network drives (net use) ---------------- */

function parseNetUse(text) {
  const drives = [];
  for (const line of String(text).split(/\r?\n/)) {
    const m = /(?:^|\s)([A-Za-z]):\s{2,}(\\\\\S+)/.exec(line);
    if (m) drives.push({ letter: m[1].toUpperCase(), unc: m[2] });
  }
  return drives;
}

function friendlyNetError(output) {
  const t = String(output || "");
  const sysErr = /System error\s+(\d+)/i.exec(t);
  const code = sysErr ? sysErr[1] : "";
  const known = {
    "53": "Jaringan tidak ditemukan — periksa alamat server dan bagikan (share).",
    "67": "Nama jaringan tidak ditemukan — periksa nama server dan share.",
    "85": "Huruf drive tersebut sudah dipakai. Pilih huruf lain.",
    "86": "Kata sandi salah untuk drive jaringan ini.",
    "1219": "Sesi yang ada dengan kredensial berbeda sudah terhubung ke server yang sama. Putuskan sambungan lain dulu.",
    "1326": "Nama pengguna atau kata sandi tidak dikenal di server.",
  };
  if (known[code]) return known[code];
  if (/already been used|already exists/i.test(t)) return known["85"];
  if (/access is denied/i.test(t)) return "Akses ditolak oleh server jaringan.";
  return t.trim() || "Operasi drive jaringan gagal.";
}

async function listMappedDrives() {
  const stdout = await execFileP("net.exe", ["use"], { timeout: 15000 });
  return parseNetUse(stdout);
}

async function mapNetworkDrive(opts) {
  const letter = String(opts?.letter || "").replace(/[^A-Za-z]/g, "").toUpperCase();
  const unc = String(opts?.unc || "").trim();
  if (!letter) throw new Error("Huruf drive tidak valid.");
  if (!/^\\\\[^\\]+\\[^\\]+/.test(unc)) {
    throw new Error("Alamat jaringan harus berbentuk \\\\server\\share.");
  }
  const args = ["use", `${letter}:`, unc];
  if (opts?.user) args.push(`/user:${opts.user}`);
  if (opts?.user && opts?.password) args.push(String(opts.password));
  args.push(opts?.persistent === false ? "/persistent:no" : "/persistent:yes");
  try {
    const stdout = await execFileP("net.exe", args, { timeout: 45000 });
    infoPromise = null; // drives changed — refresh system info
    return { ok: true, output: String(stdout).trim() };
  } catch (e) {
    throw new Error(friendlyNetError(`${e.stdout || ""}\n${e.stderr || ""}\n${e.message || ""}`));
  }
}

async function disconnectNetworkDrive(letter) {
  const l = String(letter || "").replace(/[^A-Za-z]/g, "").toUpperCase();
  if (!l) throw new Error("Huruf drive tidak valid.");
  try {
    await execFileP("net.exe", ["use", `${l}:`, "/delete", "/y"], { timeout: 30000 });
    infoPromise = null;
    return { ok: true };
  } catch (e) {
    throw new Error(friendlyNetError(`${e.stdout || ""}\n${e.stderr || ""}\n${e.message || ""}`));
  }
}

/* ---------------- full-text search inside text files ---------------- */

const CONTENT_TEXT_EXTS = new Set([
  "txt", "md", "log", "json", "csv", "ts", "tsx", "js", "jsx", "mjs", "cjs", "py", "rb", "go", "rs",
  "java", "c", "h", "cpp", "hpp", "cs", "php", "html", "htm", "css", "scss", "xml", "yml", "yaml",
  "toml", "ini", "sql", "sh", "ps1", "bat", "vue", "svelte", "kt", "swift", "lua", "pl", "r", "dart",
  "ex", "exs", "erl", "hs", "clj", "groovy", "gradle", "properties", "conf", "cfg", "text",
]);

function contentSnippet(text, idx, qlen) {
  const start = Math.max(0, idx - 50);
  const end = Math.min(text.length, idx + qlen + 70);
  const slice = text.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${slice}${end < text.length ? "…" : ""}`;
}

async function searchContent(root, query, recursive = true, cap = 200) {
  const q = String(query || "").trim();
  if (q.length < 2) return { results: [], scanned: 0 };
  const needle = q.toLowerCase();
  let files;
  if (recursive) {
    const { items } = await searchRecursive(String(root), 30000, false);
    files = items.filter((i) => !i.isDirectory);
  } else {
    const items = await listDir(String(root), false);
    files = items.filter((i) => !i.isDirectory);
  }
  const results = [];
  let scanned = 0;
  for (const f of files) {
    const ext = String(f.path).split(".").pop().toLowerCase();
    if (!CONTENT_TEXT_EXTS.has(ext)) continue;
    if (!f.size || f.size > 2 * 1024 * 1024) continue;
    let buf;
    try {
      buf = await fsp.readFile(f.path);
    } catch {
      continue;
    }
    if (buf.subarray(0, 4096).includes(0)) continue; // looks binary
    scanned++;
    const text = buf.toString("utf8");
    const idx = text.toLowerCase().indexOf(needle);
    if (idx < 0) continue;
    results.push({
      path: f.path,
      name: path.basename(f.path),
      snippet: contentSnippet(text, idx, q.length),
      size: f.size,
      mtime: f.mtime,
    });
    if (results.length >= cap) break;
  }
  return { results, scanned };
}

/* ---------------- Google Drive helpers ---------------- */

async function getDriveLink(filePath) {
  const p = String(filePath);
  try {
    const txt = (await fsp.readFile(`${p}.id`, "utf8")).trim();
    if (/^[\w-]{10,}$/.test(txt)) return `https://drive.google.com/file/d/${txt}/view`;
  } catch {}
  return null;
}

async function isDrivePinned(filePath) {
  try {
    const out = await execFileP("attrib.exe", [String(filePath)], { timeout: 8000 });
    const line = out.split(/\r?\n/).find((l) => l.includes(String(filePath)));
    if (!line) return false;
    const flags = line.slice(0, line.indexOf(String(filePath)));
    return /(^|\s)P(?=\s|$)/.test(flags);
  } catch {
    return false;
  }
}

async function setDrivePinned(filePath, on) {
  try {
    await execFileP("attrib.exe", [on ? "+P" : "-P", String(filePath)], { timeout: 8000 });
    return true;
  } catch {
    return false;
  }
}

/* ---------------- read IPTC metadata from JPEG/PNG ---------------- */

function parseIptcDatasets(buf) {
  const out = { title: "", caption: "", keywords: [] };
  let p = 0;
  while (p + 5 <= buf.length) {
    if (buf[p] !== 0x1c) {
      p++;
      continue;
    }
    const rec = buf[p + 1];
    const ds = buf[p + 2];
    let len = buf.readUInt16BE(p + 3);
    let dataStart = p + 5;
    if (len & 0x8000) {
      const lenBytes = len & 0x7fff;
      if (lenBytes < 1 || lenBytes > 4 || dataStart + lenBytes > buf.length) break;
      len = 0;
      for (let i = 0; i < lenBytes; i++) len = len * 256 + buf[dataStart + i];
      dataStart += lenBytes;
    }
    if (dataStart + len > buf.length) break;
    const text = buf.toString("utf8", dataStart, dataStart + len).trim();
    if (rec === 2 && ds === 5 && text) out.title = text;
    else if (rec === 2 && ds === 120 && text) out.caption = text;
    else if (rec === 2 && ds === 25 && text) {
      for (const part of text.split(/[,;]/)) {
        const t = part.trim();
        if (t) out.keywords.push(t);
      }
    }
    p = dataStart + len;
  }
  return out;
}

function extractPhotoshopIptc(psPayload) {
  let p = 0;
  while (p + 11 <= psPayload.length) {
    if (psPayload.toString("ascii", p, p + 4) !== "8BIM") break;
    const resId = psPayload.readUInt16BE(p + 4);
    let q = p + 6;
    const nameLen = psPayload[q];
    q += 1 + nameLen;
    if ((1 + nameLen) % 2 !== 0) q += 1;
    if (q + 4 > psPayload.length) break;
    const size = psPayload.readUInt32BE(q);
    q += 4;
    if (resId === 0x0404) return psPayload.subarray(q, q + size);
    p = q + size + (size % 2);
  }
  return null;
}

function readJpegIptc(buf) {
  const out = { title: "", caption: "", keywords: [] };
  let p = 2;
  while (p + 4 <= buf.length) {
    if (buf[p] !== 0xff) break;
    const marker = buf[p + 1];
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      p += 2;
      continue;
    }
    const len = buf.readUInt16BE(p + 2);
    if (len < 2 || p + 2 + len > buf.length) break;
    if (marker === 0xed && buf.toString("ascii", p + 4, p + 4 + 14) === "Photoshop 3.0\0") {
      const iptc = extractPhotoshopIptc(buf.subarray(p + 4 + 14, p + 2 + len));
      if (iptc) {
        const parsed = parseIptcDatasets(iptc);
        out.title = parsed.title;
        out.caption = parsed.caption;
        out.keywords = parsed.keywords;
      }
    }
    p += 2 + len;
  }
  return out;
}

function applyPngText(out, keyRaw, text) {
  const key = String(keyRaw).toLowerCase();
  const v = String(text).trim();
  if (!v) return;
  if (key === "title") out.title = v;
  else if (key === "description" || key === "caption" || key === "comment") out.caption = v;
  else if (key === "keywords") {
    for (const part of v.split(/[,;]/)) {
      const t = part.trim();
      if (t) out.keywords.push(t);
    }
  }
}

function readPngTexts(buf) {
  const out = { title: "", caption: "", keywords: [] };
  let p = 8;
  while (p + 12 <= buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString("ascii", p + 4, p + 8);
    const end = p + 12 + len;
    if (end > buf.length) break;
    const chunk = buf.subarray(p + 8, p + 8 + len);
    if (type === "tEXt") {
      const nul = chunk.indexOf(0);
      if (nul > 0) applyPngText(out, chunk.toString("latin1", 0, nul), chunk.toString("utf8", nul + 1));
    } else if (type === "zTXt") {
      const nul = chunk.indexOf(0);
      if (nul > 0 && chunk[nul + 1] === 0) {
        try {
          applyPngText(out, chunk.toString("latin1", 0, nul), zlib.inflateSync(chunk.subarray(nul + 2)).toString("utf8"));
        } catch {}
      }
    } else if (type === "iTXt") {
      const nul = chunk.indexOf(0);
      if (nul > 0) {
        const key = chunk.toString("latin1", 0, nul);
        const compressed = chunk[nul + 1] === 1;
        let q = nul + 3;
        const langEnd = chunk.indexOf(0, q);
        if (langEnd >= 0) {
          const transEnd = chunk.indexOf(0, langEnd + 1);
          if (transEnd >= 0) {
            let data = chunk.subarray(transEnd + 1);
            if (compressed) {
              try {
                data = zlib.inflateSync(data);
              } catch {}
            }
            applyPngText(out, key, data.toString("utf8"));
          }
        }
      }
    }
    if (type === "IEND") break;
    p = end;
  }
  return out;
}

async function readImageMetadata(filePath) {
  const p = String(filePath);
  const lower = p.toLowerCase();
  const buf = await fsp.readFile(p);
  let result;
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) result = readJpegIptc(buf);
  else if (lower.endsWith(".png")) result = readPngTexts(buf);
  else {
    const e = new Error("pembacaan metadata hanya mendukung JPEG dan PNG");
    e.code = "EUNSUPPORTED";
    throw e;
  }
  const seen = new Set();
  const keywords = [];
  for (const k of result.keywords) {
    const t = String(k).trim();
    const id = t.toLowerCase();
    if (t && !seen.has(id)) {
      seen.add(id);
      keywords.push(t);
    }
  }
  return { title: result.title || "", caption: result.caption || "", keywords };
}

/* ---------------- native clipboard (CF_HDROP), shell verbs, rotate ---------------- */

/** Put files on the Windows clipboard as a file drop list (Explorer-compatible). */
async function clipboardSetFiles(paths, cut = false) {
  const list = (Array.isArray(paths) ? paths : []).filter(
    (p) => typeof p === "string" && p && fs.existsSync(p),
  );
  if (!list.length) return false;
  const script = ps1Script("clipboard-files.ps1");
  if (!fs.existsSync(script)) return false;
  const args = ["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-File", script, "-Mode", "set"];
  if (cut) args.push("-Cut");
  args.push("-Paths", ...list);
  try {
    await execFileP("powershell.exe", args, { timeout: 15000, windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

/** Read a file drop list from the clipboard, including the cut/copy effect. */
async function clipboardGetFiles() {
  const script = ps1Script("clipboard-files.ps1");
  if (!fs.existsSync(script)) return { paths: [], cut: false };
  try {
    const out = await execFileP(
      "powershell.exe",
      ["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-File", script, "-Mode", "get"],
      { timeout: 15000, windowsHide: true, maxBuffer: 1024 * 1024 },
    );
    const text = String(out || "").trim();
    const start = text.indexOf("{");
    const parsed = start >= 0 ? JSON.parse(text.slice(start)) : null;
    const paths = Array.isArray(parsed?.paths) ? parsed.paths.filter((p) => typeof p === "string" && p) : [];
    return { paths: paths.filter((p) => fs.existsSync(p)), cut: !!parsed?.cut };
  } catch {
    return { paths: [], cut: false };
  }
}

/** Run a Windows shell verb (Print, Edit, setdesktopwallpaper, …). */
async function runShellVerb(filePath, verb) {
  const script = ps1Script("shell-verb.ps1");
  if (!fs.existsSync(script)) return false;
  try {
    const out = await execFileP(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", String(filePath), "-Verb", String(verb)],
      { timeout: 25000, windowsHide: true },
    );
    const text = String(out || "").trim();
    if (!text) return true;
    try {
      return !!JSON.parse(text).ok;
    } catch {
      return true;
    }
  } catch {
    return false;
  }
}

function rotateOrientation(cur, right) {
  const cw = { 1: 6, 2: 7, 3: 8, 4: 5, 5: 2, 6: 3, 7: 4, 8: 1 };
  const ccw = { 1: 8, 2: 5, 3: 6, 4: 7, 5: 4, 6: 1, 7: 2, 8: 3 };
  return (right ? cw : ccw)[cur] ?? cur;
}

/**
 * Rotate a JPEG by updating its EXIF Orientation tag (lossless, metadata kept).
 * Returns the new orientation, or null when the file is not a JPEG.
 */
function rotateJpeg(filePath, direction = "right") {
  const p = String(filePath);
  if (![".jpg", ".jpeg", ".jpe"].includes(path.extname(p).toLowerCase())) return null;
  let buf;
  try {
    buf = fs.readFileSync(p);
  } catch {
    return null;
  }
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  const right = direction !== "left";

  let off = 2;
  let exifOff = -1;
  let exifLen = 0;
  let tiffStart = -1;
  while (off + 4 <= buf.length) {
    if (buf[off] !== 0xff) break;
    const marker = buf[off + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      off += 2;
      continue;
    }
    if (marker === 0xda) break;
    const len = buf.readUInt16BE(off + 2);
    if (len < 2) break;
    if (marker === 0xe1 && len >= 8 && buf.toString("latin1", off + 4, off + 10) === "Exif\0\0") {
      exifOff = off;
      exifLen = len;
      tiffStart = off + 10;
      break;
    }
    off += 2 + len;
  }

  const writeOut = (data) => {
    try {
      fs.writeFileSync(p, data);
      return true;
    } catch {
      return false;
    }
  };

  if (exifOff < 0) {
    // No EXIF at all: insert a tiny APP1 segment with Orientation = rotated(1).
    const value = rotateOrientation(1, right);
    const tiff = Buffer.alloc(26);
    tiff.write("II", 0, "latin1");
    tiff.writeUInt16LE(42, 2);
    tiff.writeUInt32LE(8, 4);
    tiff.writeUInt16LE(1, 8);
    tiff.writeUInt16LE(0x0112, 10);
    tiff.writeUInt16LE(3, 12);
    tiff.writeUInt32LE(1, 14);
    tiff.writeUInt16LE(value, 18);
    tiff.writeUInt32LE(0, 22);
    const payload = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
    const seg = Buffer.alloc(4 + payload.length);
    seg[0] = 0xff;
    seg[1] = 0xe1;
    seg.writeUInt16BE(payload.length + 2, 2);
    payload.copy(seg, 4);
    let insertAt = 2;
    if (buf.length > 20 && buf[2] === 0xff && buf[3] === 0xe0) {
      const app0Len = buf.readUInt16BE(4);
      const end = 4 + app0Len;
      if (end <= buf.length) insertAt = end;
    }
    const out = Buffer.concat([buf.subarray(0, insertAt), seg, buf.subarray(insertAt)]);
    return writeOut(out) ? value : null;
  }

  if (tiffStart + 8 > buf.length) return null;
  const order = buf.toString("latin1", tiffStart, tiffStart + 2);
  if (order !== "II" && order !== "MM") return null;
  const le = order === "II";
  const r16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const r32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const ifd0 = tiffStart + r32(tiffStart + 4);
  if (ifd0 + 2 > buf.length) return null;
  const count = r16(ifd0);
  if (count > 512 || ifd0 + 2 + count * 12 + 4 > buf.length) return null;

  for (let i = 0; i < count; i++) {
    const e = ifd0 + 2 + i * 12;
    if (r16(e) !== 0x0112) continue;
    if (r16(e + 2) !== 3 || r32(e + 4) < 1) return null;
    const cur = r16(e + 8);
    const next = rotateOrientation(cur, right);
    if (next === cur) return cur;
    const out = Buffer.from(buf);
    if (le) out.writeUInt16LE(next, e + 8);
    else out.writeUInt16BE(next, e + 8);
    return writeOut(out) ? next : null;
  }

  // EXIF exists without an Orientation tag: append a fresh IFD0 and repoint
  // the TIFF header. Existing data stays in place, so no offsets shift.
  const payload = buf.subarray(exifOff + 4, exifOff + 2 + exifLen);
  const trailing = buf.subarray(exifOff + 2 + exifLen);
  const nextIfd = r32(ifd0 + 2 + count * 12);
  const newValue = rotateOrientation(1, right);
  const entries = [];
  for (let i = 0; i < count; i++) entries.push(Buffer.from(buf.subarray(ifd0 + 2 + i * 12, ifd0 + 2 + (i + 1) * 12)));
  const added = Buffer.alloc(12);
  if (le) {
    added.writeUInt16LE(0x0112, 0);
    added.writeUInt16LE(3, 2);
    added.writeUInt32LE(1, 4);
    added.writeUInt16LE(newValue, 8);
  } else {
    added.writeUInt16BE(0x0112, 0);
    added.writeUInt16BE(3, 2);
    added.writeUInt32BE(1, 4);
    added.writeUInt16BE(newValue, 8);
  }
  let insertIdx = entries.length;
  for (let i = 0; i < entries.length; i++) {
    const tag = le ? entries[i].readUInt16LE(0) : entries[i].readUInt16BE(0);
    if (tag > 0x0112) {
      insertIdx = i;
      break;
    }
  }
  entries.splice(insertIdx, 0, added);
  const ifdData = Buffer.alloc(2 + entries.length * 12 + 4);
  if (le) {
    ifdData.writeUInt16LE(entries.length, 0);
    let pos = 2;
    for (const e of entries) {
      e.copy(ifdData, pos);
      pos += 12;
    }
    ifdData.writeUInt32LE(nextIfd, pos);
  } else {
    ifdData.writeUInt16BE(entries.length, 0);
    let pos = 2;
    for (const e of entries) {
      e.copy(ifdData, pos);
      pos += 12;
    }
    ifdData.writeUInt32BE(nextIfd, pos);
  }
  const pad = payload.length % 2 === 0 ? 0 : 1;
  const newIfdOffset = payload.length + pad; // relative to payload start
  const newPayload = Buffer.concat([payload, Buffer.alloc(pad), ifdData]);
  if (newIfdOffset - 6 > 0xffffffff) return null;
  if (le) newPayload.writeUInt32LE(newIfdOffset - 6, 10);
  else newPayload.writeUInt32BE(newIfdOffset - 6, 10);
  if (newPayload.length + 2 > 0xffff) return null;
  const seg = Buffer.alloc(4 + newPayload.length);
  seg[0] = 0xff;
  seg[1] = 0xe1;
  seg.writeUInt16BE(newPayload.length + 2, 2);
  newPayload.copy(seg, 4);
  const out = Buffer.concat([buf.subarray(0, exifOff), seg, trailing]);
  return writeOut(out) ? newValue : null;
}

module.exports = {
  listDir,
  parseAttribCloud,
  isCloudPathInternal,
  parseNetUse,
  listMappedDrives,
  mapNetworkDrive,
  disconnectNetworkDrive,
  searchContent,
  statItem,
  listImagesRecursive,
  getSystemInfo,
  copyItems,
  renameItem,
  createEmptyItem,
  dirSize,
  getAttribs,
  setAttribs,
  zipItems,
  unzipItem,
  searchRecursive,
  planCopy,
  copyWithPlan,
  cancelCopy,
  createShortcut,
  createShortcutNamed,
  openWithApp,
  listRecycleBin,
  restoreRecycle,
  deleteRecycleForever,
  emptyRecycleBin,
  getExif,
  writeTextFile,
  saveBinaryFile,
  searchGlobalNames,
  listByKind,
  listArchiveEntries,
  buildNameIndex,
  searchIndexNames,
  nameIndexStatus,
  hashFileSha256,
  readTextFile,
  renameMany,
  findDuplicates,
  listZipEntries,
  extractZipEntries,
  listNetworkComputers,
  listNetworkShares,
  extractShellIcon,
  extractShellThumb,
  openPropertiesNative,
  getDefaultApp,
  openWithApps,
  openWithEntry,
  getArchiveTools,
  winrarRun,
  writeImageMetadata,
  readImageMetadata,
  getDriveLink,
  isDrivePinned,
  setDrivePinned,
  terminalLaunchFor,
  openTerminalIn,
  readJsonFile,
  writeJsonAtomic,
  isImagePath,
  isVideoPath,
  isMediaPath,
  clipboardSetFiles,
  clipboardGetFiles,
  runShellVerb,
  rotateJpeg,
  IMAGE_EXTS,
};
