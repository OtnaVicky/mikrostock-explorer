import { useEffect, useRef, useState } from "react";
import type { FsItem } from "./data";
import { DEFAULT_TAGS, type ItemMeta, type TagDef } from "./meta";

const TAGS_KEY = "mse-tags";
const META_KEY = "mse-meta";

const EMPTY_META: ItemMeta = { tags: [], labels: [], comment: "" };

/** Tags are single-select: an item carries at most one tag at a time. */
function normalizeTags(tags: string[] | undefined): string[] {
  return tags?.length ? [tags[0]] : [];
}

function normalizeMetaRecord(record: Record<string, ItemMeta>): Record<string, ItemMeta> {
  const out: Record<string, ItemMeta> = {};
  for (const [key, value] of Object.entries(record)) {
    out[key] = { ...value, tags: normalizeTags(value?.tags) };
  }
  return out;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * A stable identity for an item's metadata.
 * Folders that point at a location key share metadata everywhere they appear,
 * and files are matched by name so the same file shows up tagged in
 * Beranda / Galeri / folders. This is a demo UI, so names are unique enough.
 */
export function metaKeyOf(item: FsItem, loc: string): string {
  if (item.absPath) {
    return `p:${item.absPath.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()}`;
  }
  if (item.kind === "drive") return `d:${item.id}`;
  if (item.kind === "folder") return item.target ? `f:${item.target}` : `f:${loc}/${item.name}`;
  if (item.kind === "shortcut") return `s:${item.name}`;
  return `x:${item.name.toLowerCase()}`;
}

const SEED_META: Record<string, ItemMeta> = {
  "x:gunung-rinjani.jpg": {
    tags: ["selesai"],
    labels: ["adobe-stock", "shutterstock"],
    comment: "Sudah diunggah ke Adobe Stock dan Shutterstock. Menunggu review.",
  },
  "x:senja-di-pantai.jpg": {
    tags: ["berjalan"],
    labels: ["vecteezy"],
    comment: "Revisi warna langit dulu sebelum dikirim ke Vecteezy.",
  },
  "x:laut-biru.jpg": {
    tags: ["selesai"],
    labels: ["adobe-stock"],
    comment: "Diterima Adobe Stock, 12 Des 2026.",
  },
  "x:kucing-oren.png": {
    tags: ["belum"],
    labels: [],
    comment: "",
  },
  "x:screenshot 2026-12-09 141022.png": {
    tags: ["selesai"],
    labels: ["123rf"],
    comment: "Mockup dashboard untuk portofolio.",
  },
  "x:laporan final.docx": {
    tags: ["berjalan"],
    labels: [],
    comment: "Revisi bab 3 belum selesai.",
  },
  "f:Documents/Pekerjaan": {
    tags: ["berjalan"],
    labels: [],
    comment: "Folder proyek yang sedang aktif.",
  },
};

export interface MetaStore {
  tags: TagDef[];
  meta: Record<string, ItemMeta>;
  get: (key: string) => ItemMeta;
  toggleTag: (keys: string[], tagId: string) => void;
  toggleLabel: (keys: string[], labelId: string) => void;
  setComment: (key: string, text: string) => void;
  renameKey: (oldKey: string, newKey: string) => void;
  applyMeta: (key: string, patchMeta: Partial<ItemMeta>) => void;
  addTag: (tag: TagDef) => void;
  updateTag: (tag: TagDef) => void;
  deleteTag: (id: string) => void;
}

function mergeTagDefs(stored: TagDef[]): TagDef[] {
  const merged = DEFAULT_TAGS.map((def) => {
    const saved = stored.find((t) => t.id === def.id);
    return saved ? { ...def, ...saved, custom: false } : def;
  });
  const customs = stored.filter((t) => !DEFAULT_TAGS.some((def) => def.id === t.id));
  return [...merged, ...customs];
}

/** Electron exposes a JSON-file store in userData; there it is authoritative. */
const HAS_STORE = typeof window !== "undefined" && !!window.winApi?.store;

export function useMetaStore(): MetaStore {
  const [tags, setTags] = useState<TagDef[]>(() => mergeTagDefs(readJson<TagDef[]>(TAGS_KEY, [])));

  const [meta, setMeta] = useState<Record<string, ItemMeta>>(() =>
    normalizeMetaRecord(readJson<Record<string, ItemMeta> | null>(META_KEY, null) ?? SEED_META),
  );

  const storeReadyRef = useRef(false);
  const saveTimerRef = useRef<number | undefined>(undefined);

  // Electron: load userData/mse-store.json; migrate localStorage state on first run.
  useEffect(() => {
    if (!HAS_STORE) return;
    let alive = true;
    const api = window.winApi!.store!;
    api
      .get()
      .then(async (data) => {
        if (!alive) return;
        if (data && Array.isArray(data.tags) && data.meta && typeof data.meta === "object") {
          setTags(mergeTagDefs(data.tags));
          setMeta(normalizeMetaRecord(data.meta));
        } else {
          await api.set({ tags, meta }).catch(() => {});
        }
        storeReadyRef.current = true;
      })
      .catch(() => {
        storeReadyRef.current = true;
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist: JSON file (debounced) under Electron, localStorage in the browser.
  useEffect(() => {
    if (!HAS_STORE) {
      localStorage.setItem(TAGS_KEY, JSON.stringify(tags));
      localStorage.setItem(META_KEY, JSON.stringify(meta));
      return;
    }
    if (!storeReadyRef.current) return;
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      window.winApi!.store!.set({ tags, meta }).catch(() => {});
    }, 250);
  }, [tags, meta]);

  const get = (key: string): ItemMeta => meta[key] ?? EMPTY_META;

  const write = (keys: string[], fn: (current: ItemMeta) => ItemMeta) => {
    if (!keys.length) return;
    setMeta((prev) => {
      const copy = { ...prev };
      for (const key of keys) {
        const next = { ...fn(copy[key] ?? EMPTY_META) };
        next.tags = normalizeTags(next.tags);
        if (!next.tags.length && !next.labels.length && !next.comment.trim()) {
          delete copy[key];
        } else {
          copy[key] = next;
        }
      }
      return copy;
    });
  };

  /** Single-select: clicking the active tag clears it, any other tag replaces it. */
  const toggleTag = (keys: string[], tagId: string) => {
    const all = keys.length > 0 && keys.every((key) => (meta[key] ?? EMPTY_META).tags.includes(tagId));
    write(keys, (m) => ({
      ...m,
      tags: all ? [] : [tagId],
    }));
  };

  const toggleLabel = (keys: string[], labelId: string) => {
    const all = keys.length > 0 && keys.every((key) => (meta[key] ?? EMPTY_META).labels.includes(labelId));
    write(keys, (m) => ({
      ...m,
      labels: all ? m.labels.filter((id) => id !== labelId) : Array.from(new Set([...m.labels, labelId])),
    }));
  };

  const setComment = (key: string, text: string) => {
    write([key], (m) => ({ ...m, comment: text }));
  };

  /** Move metadata from one key to another (used when a file is renamed). */
  const renameKey = (oldKey: string, newKey: string) => {
    if (oldKey === newKey) return;
    setMeta((prev) => {
      if (!(oldKey in prev)) return prev;
      const copy = { ...prev, [newKey]: prev[oldKey] };
      delete copy[oldKey];
      return copy;
    });
  };

  /** Set selected metadata fields at once (used by metadata import). */
  const applyMeta = (key: string, patchMeta: Partial<ItemMeta>) => {
    write([key], (m) => ({
      tags: patchMeta.tags ?? m.tags,
      labels: patchMeta.labels ?? m.labels,
      comment: patchMeta.comment ?? m.comment,
    }));
  };

  const addTag = (tag: TagDef) => setTags((list) => [...list, tag]);

  const updateTag = (tag: TagDef) =>
    setTags((list) => list.map((current) => (current.id === tag.id ? { ...current, ...tag } : current)));

  const deleteTag = (id: string) => {
    setTags((list) => list.filter((tag) => tag.id !== id));
    setMeta((prev) => {
      const copy: Record<string, ItemMeta> = {};
      for (const [key, value] of Object.entries(prev)) {
        const next = { ...value, tags: value.tags.filter((tagId) => tagId !== id) };
        if (next.tags.length || next.labels.length || next.comment.trim()) copy[key] = next;
      }
      return copy;
    });
  };

  return { tags, meta, get, toggleTag, toggleLabel, setComment, renameKey, applyMeta, addTag, updateTag, deleteTag };
}
