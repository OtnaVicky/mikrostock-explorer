"use strict";
/** Shared tag/label store operations, used by the headless CLI in main.cjs
 *  (invoked by the Explorer plugin). Paths are keyed exactly like the
 *  renderer's metaKeyOf: `p:<lowercased forward-slash path>`.
 */
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");

function metaKeyOfPath(p) {
  return `p:${String(p).replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()}`;
}

function normalizeTags(tags) {
  return Array.isArray(tags) && tags.length ? [tags[0]] : [];
}

async function writeJsonAtomic(file, data) {
  const dir = path.dirname(file);
  await fsp.mkdir(dir, { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  await fsp.writeFile(tmp, JSON.stringify(data), "utf8");
  await fsp.rename(tmp, file);
}

async function loadStore(storeFile) {
  try {
    const raw = JSON.parse(await fsp.readFile(storeFile, "utf8"));
    if (raw && typeof raw === "object") {
      if (!Array.isArray(raw.tags)) raw.tags = [];
      if (!raw.meta || typeof raw.meta !== "object") raw.meta = {};
      return raw;
    }
  } catch {}
  return { tags: [], meta: {} };
}

/** Set (single) tag for each path, or clear when tagId is empty/null/"-".
 *  Returns the number of items changed. Throws on unknown tag id. */
async function setTag(storeFile, paths, tagId) {
  const store = await loadStore(storeFile);
  const clear = !tagId || tagId === "-";
  if (!clear && !store.tags.some((t) => t.id === tagId)) {
    throw new Error(`unknown tag: ${tagId}`);
  }
  let changed = 0;
  for (const p of paths || []) {
    const key = metaKeyOfPath(p);
    const cur = store.meta[key] || { tags: [], labels: [], comment: "" };
    const next = clear ? [] : [tagId];
    if (JSON.stringify(normalizeTags(cur.tags)) !== JSON.stringify(next)) changed++;
    store.meta[key] = { ...cur, tags: next, labels: cur.labels || [], comment: cur.comment || "" };
  }
  await writeJsonAtomic(storeFile, store);
  return changed;
}

/** Toggle one label (multi-select) for each path. Returns changed count. */
async function toggleLabel(storeFile, paths, labelId) {
  const store = await loadStore(storeFile);
  let changed = 0;
  for (const p of paths || []) {
    const key = metaKeyOfPath(p);
    const cur = store.meta[key] || { tags: [], labels: [], comment: "" };
    const labels = Array.isArray(cur.labels) ? [...cur.labels] : [];
    const i = labels.indexOf(labelId);
    if (i >= 0) labels.splice(i, 1);
    else labels.push(labelId);
    changed++;
    store.meta[key] = { ...cur, tags: normalizeTags(cur.tags), labels, comment: cur.comment || "" };
  }
  await writeJsonAtomic(storeFile, store);
  return changed;
}

async function listTags(storeFile) {
  const store = await loadStore(storeFile);
  return store.tags.map((t) => ({ id: t.id, name: t.name, color: t.color || "", icon: t.icon || "" }));
}

async function runTagCli(argv, storeFile) {
  const args = argv.slice(2);
  const flags = [];
  const paths = [];
  for (const a of args) {
    if (a.startsWith("--mse-")) flags.push(a);
    else if (!a.startsWith("--")) paths.push(a);
  }
  const getTag = () => {
    const i = args.findIndex((x) => x === "--mse-tag");
    return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : null;
  };
  const getLabel = () => {
    const i = args.findIndex((x) => x === "--mse-label");
    return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : null;
  };

  if (flags.includes("--mse-tags")) {
    const tags = await listTags(storeFile);
    process.stdout.write(JSON.stringify(tags) + "\n");
    process.exit(0);
  }
  if (flags.includes("--mse-tag")) {
    const tagId = getTag();
    if (!tagId || !paths.length) {
      process.stderr.write("--mse-tag requires a tag id (or '-') and at least one path\n");
      process.exit(2);
    }
    try {
      const n = await setTag(storeFile, paths, tagId);
      process.stdout.write(`ok:${n}\n`);
      process.exit(0);
    } catch (e) {
      process.stderr.write(`error: ${e.message}\n`);
      process.exit(1);
    }
  }
  if (flags.includes("--mse-label")) {
    const labelId = getLabel();
    if (!labelId || !paths.length) {
      process.stderr.write("--mse-label requires a label id and at least one path\n");
      process.exit(2);
    }
    try {
      const n = await toggleLabel(storeFile, paths, labelId);
      process.stdout.write(`ok:${n}\n`);
      process.exit(0);
    } catch (e) {
      process.stderr.write(`error: ${e.message}\n`);
      process.exit(1);
    }
  }
  return false;
}

module.exports = { metaKeyOfPath, loadStore, setTag, toggleLabel, listTags, runTagCli };
