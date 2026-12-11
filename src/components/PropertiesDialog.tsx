import { useEffect, useState } from "react";
import type { FsItem } from "../data";
import { fmtDate, fmtSize } from "../format";
import { fmtExposure, fmtFNumber, fmtFocal, isImageItem, parentDir } from "../fs";
import { FileIcon, G, Icon, MSym } from "../icons";
import { LABELS, type ItemMeta, type LabelDef, type TagDef } from "../meta";
import { LabelBadge, TagChip } from "./Chip";

interface Props {
  items: FsItem[];
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  onClose: () => void;
}

interface Attribs {
  hidden: boolean;
  readonly: boolean;
}

export function PropertiesDialog({ items, tags, metaOf, onClose }: Props) {
  const single = items.length === 1 ? items[0] : null;
  const [tab, setTab] = useState<"umum" | "detail">("umum");
  const [attribs, setAttribs] = useState<Attribs | null>(null);
  const [hidden, setHidden] = useState(false);
  const [readonly, setReadonly] = useState(false);
  const [dirInfo, setDirInfo] = useState<{ bytes: number; files: number; truncated: boolean } | null>(null);
  const [exif, setExif] = useState<ExifInfo | null>(null);
  const [status, setStatus] = useState("");
  const api = window.winApi?.fs;

  useEffect(() => {
    if (!single?.absPath || !api) return;
    let alive = true;
    api
      .getAttribs(single.absPath)
      .then((a) => {
        if (!alive || !a) return;
        setAttribs(a);
        setHidden(a.hidden);
        setReadonly(a.readonly);
      })
      .catch(() => {});
    if (single.kind === "folder") {
      api
        .dirSize(single.absPath)
        .then((d) => {
          if (alive) setDirInfo(d);
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [single, api]);

  useEffect(() => {
    setExif(null);
    if (!single?.absPath || !isImageItem(single) || !api) return;
    let alive = true;
    api
      .getExif(single.absPath)
      .then((e) => {
        if (alive) setExif(e);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [single?.id, single?.absPath, api]);

  const dirty = !!attribs && (hidden !== attribs.hidden || readonly !== attribs.readonly);

  const apply = async (): Promise<boolean> => {
    if (!single?.absPath || !api || !attribs) return true;
    if (!dirty) return true;
    try {
      const res = await api.setAttribs(single.absPath, hidden, readonly);
      if (res) {
        setAttribs(res);
        setHidden(res.hidden);
        setReadonly(res.readonly);
      }
      setStatus("Atribut diterapkan.");
      return true;
    } catch {
      setStatus("Gagal menerapkan atribut.");
      return false;
    }
  };

  const ok = async () => {
    if (await apply()) onClose();
  };

  const sizeText = single
    ? single.kind === "folder"
      ? dirInfo
        ? `${fmtSize(dirInfo.bytes)} (${dirInfo.files.toLocaleString("id-ID")} file${dirInfo.truncated ? ", sebagian" : ""})`
        : "Menghitung…"
      : fmtSize(single.bytes)
    : fmtSize(items.filter((i) => i.kind !== "folder").reduce((a, i) => a + (i.bytes ?? 0), 0));

  const meta = single ? metaOf(single) : null;
  const tagDefs = meta
    ? meta.tags.map((id) => tags.find((t) => t.id === id)).filter((t): t is TagDef => !!t)
    : [];
  const labelDefs = meta
    ? meta.labels.map((id) => LABELS.find((l) => l.id === id)).filter((l): l is LabelDef => !!l)
    : [];

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog props-dialog" role="dialog" aria-label="Properti" onMouseDown={(e) => e.stopPropagation()}>
        <div className="props-head">
          {single ? (
            <FileIcon item={single} size={34} />
          ) : (
            <MSym name="checklist" size={30} />
          )}
          <div className="props-titlebox">
            <div className="props-name" title={single ? single.name : undefined}>
              {single ? single.name : `${items.length} item`}
            </div>
            <div className="props-sub">{single ? single.type : "Berbagai jenis file"}</div>
          </div>
          <button type="button" className="pane-close" title="Tutup" onClick={onClose}>
            <Icon g={G.close} size={12} />
          </button>
        </div>

        <div className="props-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "umum"}
            className={tab === "umum" ? "active" : ""}
            onClick={() => setTab("umum")}
          >
            Umum
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "detail"}
            className={tab === "detail" ? "active" : ""}
            onClick={() => setTab("detail")}
          >
            Detail
          </button>
        </div>

        {tab === "umum" ? (
          <>
            <dl className="props-rows">
              <dt>Jenis</dt>
              <dd>{single ? single.type : "Berbagai jenis file"}</dd>
              {single?.absPath && (
                <>
                  <dt>Lokasi</dt>
                  <dd title={parentDir(single.absPath)}>{parentDir(single.absPath)}</dd>
                </>
              )}
              <dt>Ukuran</dt>
              <dd>{sizeText}</dd>
              {single && (
                <>
                  <dt>Diubah</dt>
                  <dd>{fmtDate(single.ts)}</dd>
                  <dt>Dibuat</dt>
                  <dd>{single.created ? fmtDate(single.created) : "—"}</dd>
                  <dt>Terakhir diakses</dt>
                  <dd>{single.accessed ? fmtDate(single.accessed) : "—"}</dd>
                </>
              )}
            </dl>
            {single?.absPath ? (
              <div className="props-attrs">
                <span className="props-attrs-label">Atribut:</span>
                <label>
                  <input
                    type="checkbox"
                    checked={hidden}
                    disabled={!attribs}
                    onChange={(e) => setHidden(e.target.checked)}
                  />
                  Tersembunyi
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={readonly}
                    disabled={!attribs}
                    onChange={(e) => setReadonly(e.target.checked)}
                  />
                  Hanya-baca
                </label>
              </div>
            ) : (
              <p className="props-note">Atribut hanya tersedia untuk satu item di aplikasi Electron.</p>
            )}
          </>
        ) : (
          <div className="props-detail">
            {single && meta ? (
              <>
                <dl className="props-rows">
                  <dt>Nama</dt>
                  <dd className="props-break" title={single.absPath ?? single.name}>
                    {single.absPath ?? single.name}
                  </dd>
                  <dt>Ukuran</dt>
                  <dd>{sizeText}</dd>
                  <dt>Diubah</dt>
                  <dd>{fmtDate(single.ts)}</dd>
                  {exif?.make || exif?.model ? (
                    <>
                      <dt>Kamera</dt>
                      <dd>{[exif.make, exif.model].filter(Boolean).join(" ")}</dd>
                    </>
                  ) : null}
                  {exif?.lens ? (
                    <>
                      <dt>Lensa</dt>
                      <dd>{exif.lens}</dd>
                    </>
                  ) : null}
                  {exif?.dateTakenTs || exif?.dateTaken ? (
                    <>
                      <dt>Diambil</dt>
                      <dd>{exif.dateTakenTs ? fmtDate(exif.dateTakenTs) : exif.dateTaken}</dd>
                    </>
                  ) : null}
                  {exif?.iso !== undefined ? (
                    <>
                      <dt>ISO</dt>
                      <dd>{exif.iso}</dd>
                    </>
                  ) : null}
                  {exif?.fNumber !== undefined ? (
                    <>
                      <dt>Apertur</dt>
                      <dd>{fmtFNumber(exif.fNumber)}</dd>
                    </>
                  ) : null}
                  {exif?.exposure !== undefined ? (
                    <>
                      <dt>Shutter</dt>
                      <dd>{fmtExposure(exif.exposure)}</dd>
                    </>
                  ) : null}
                  {exif?.focalMm !== undefined ? (
                    <>
                      <dt>Fokal</dt>
                      <dd>{fmtFocal(exif.focalMm, exif.focal35Mm)}</dd>
                    </>
                  ) : null}
                  {exif?.width && exif?.height ? (
                    <>
                      <dt>Resolusi</dt>
                      <dd>
                        {exif.width.toLocaleString("id-ID")} × {exif.height.toLocaleString("id-ID")}
                      </dd>
                    </>
                  ) : null}
                  {exif?.gps ? (
                    <>
                      <dt>GPS</dt>
                      <dd>
                        <a
                          href={`https://www.google.com/maps?q=${exif.gps.lat},${exif.gps.lon}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {exif.gps.lat.toFixed(6)}, {exif.gps.lon.toFixed(6)}
                        </a>
                      </dd>
                    </>
                  ) : null}
                </dl>
                <div className="props-meta-title">Metadata Mikrostocker</div>
                <dl className="props-rows">
                  <dt>Tag</dt>
                  <dd>
                    {tagDefs.length ? (
                      <span className="tag-list">
                        {tagDefs.map((t) => (
                          <TagChip key={t.id} tag={t} />
                        ))}
                      </span>
                    ) : (
                      "—"
                    )}
                  </dd>
                  <dt>Label</dt>
                  <dd>
                    {labelDefs.length ? (
                      <span className="props-labels">
                        {labelDefs.map((l) => (
                          <span key={l.id} className="props-label-item">
                            <LabelBadge label={l} size={15} /> {l.name}
                          </span>
                        ))}
                      </span>
                    ) : (
                      "—"
                    )}
                  </dd>
                  <dt>Komentar</dt>
                  <dd className="props-comment">{meta.comment.trim() ? meta.comment : "—"}</dd>
                </dl>
              </>
            ) : (
              <p className="props-note">Pilih satu item untuk melihat detailnya.</p>
            )}
          </div>
        )}

        <div className="dialog-actions">
          <span className="props-status">{status}</span>
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            Batal
          </button>
          <button type="button" className="dialog-btn" disabled={!dirty} onClick={() => void apply()}>
            Terapkan
          </button>
          <button type="button" className="dialog-btn primary" onClick={() => void ok()}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
