import { useEffect, useState } from "react";
import type { FsItem } from "../data";
import { mediaSrcFor } from "../fs";
import { FileIcon } from "../icons";

const videoPosterCache = new Map<string, string>();

export function VideoPoster({
  item,
  className,
  iconSize,
}: {
  item: FsItem;
  className?: string;
  iconSize: number;
}) {
  const src = mediaSrcFor(item, false);
  const [url, setUrl] = useState<string | null>(() =>
    item.absPath ? videoPosterCache.get(item.absPath) ?? null : null,
  );
  useEffect(() => {
    if (!src || !item.absPath || videoPosterCache.has(item.absPath)) return;
    let cancelled = false;
    const v = document.createElement("video");
    v.muted = true;
    v.preload = "metadata";
    v.playsInline = true;
    const onMeta = () => {
      try {
        v.currentTime = Math.min(1, (v.duration || 2) / 2);
      } catch {}
    };
    const onSeeked = () => {
      try {
        const c = document.createElement("canvas");
        const w = 320;
        const h = Math.max(1, Math.round(((v.videoHeight || 180) / (v.videoWidth || 320)) * w));
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(v, 0, 0, w, h);
        const du = c.toDataURL("image/jpeg", 0.72);
        videoPosterCache.set(item.absPath!, du);
        if (!cancelled) setUrl(du);
      } catch {}
    };
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("seeked", onSeeked);
    v.src = src;
    return () => {
      cancelled = true;
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("seeked", onSeeked);
      v.removeAttribute("src");
      v.load();
    };
  }, [src, item.absPath]);
  if (url) return <img className={className} src={url} alt="" draggable={false} loading="lazy" />;
  return <FileIcon item={item} size={iconSize} />;
}
