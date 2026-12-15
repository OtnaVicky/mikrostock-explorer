import { useEffect, useState } from "react";
import { useTranslate } from "../i18n";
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
  const t = useTranslate();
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
      setStatus(t("dlg_attrApplied"));
      return true;
    } catch {
      setStatus(t("dlg_attrFailed"));
      return false;
    }
  };

  const ok = async () => {
    if (await apply()) onClose();
  };

  const sizeText = single
    ? single.kind === "folder"
      ? dirInfo
        ? `${fmtSize(dirInfo.bytes)} (${t("dlg_filesCount", { count: dirInfo.files.toLocaleString("id-ID") })}${dirInfo.truncated ? t("dlg_partial") : ""})`
        : t("dlg_calculating")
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
      <div className="dialog props-dialog" role="dialog" aria-label={t("ctx_properties")} onMouseDown={(e) => e.stopPropagation()}>
        <div className="props-head">
          {single ? (
            <FileIcon item={single} size={34} />
          ) : (
            <MSym name="checklist" size={30} />
          )}
          <div className="props-titlebox">
            <div className="props-name" title={single ? single.name : undefined}>
              {single ? single.name : t("status_items", { count: items.length })}
            </div>
            <div className="props-sub">{single ? single.type : t("dlg_variousTypes")}</div>
          </div>
          <button type="button" className="pane-close" title={t("close")} onClick={onClose}>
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
            {t("fopt_general")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "detail"}
            className={tab === "detail" ? "active" : ""}
            onClick={() => setTab("detail")}
          >
            {t("view_details")}
          </button>
        </div>

        {tab === "umum" ? (
          <>
            <dl className="props-rows">
              <dt>{t("pane_type")}</dt>
              <dd>{single ? single.type : t("dlg_variousTypes")}</dd>
              {single?.absPath && (
                <>
                  <dt>{t("pane_location")}</dt>
                  <dd title={parentDir(single.absPath)}>{parentDir(single.absPath)}</dd>
                </>
              )}
              <dt>{t("pane_size")}</dt>
              <dd>{sizeText}</dd>
              {single && (
                <>
                  <dt>{t("dlg_modified")}</dt>
                  <dd>{fmtDate(single.ts)}</dd>
                  <dt>{t("col_created")}</dt>
                  <dd>{single.created ? fmtDate(single.created) : "—"}</dd>
                  <dt>{t("col_accessed")}</dt>
                  <dd>{single.accessed ? fmtDate(single.accessed) : "—"}</dd>
                </>
              )}
            </dl>
            {single?.absPath ? (
              <div className="props-attrs">
                <span className="props-attrs-label">{t("dlg_attributes")}</span>
                <label>
                  <input
                    type="checkbox"
                    checked={hidden}
                    disabled={!attribs}
                    onChange={(e) => setHidden(e.target.checked)}
                  />
                  {t("dlg_hiddenAtt")}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={readonly}
                    disabled={!attribs}
                    onChange={(e) => setReadonly(e.target.checked)}
                  />
                  {t("dlg_readOnly")}
                </label>
              </div>
            ) : (
              <p className="props-note">{t("dlg_attrNote")}</p>
            )}
          </>
        ) : (
          <div className="props-detail">
            {single && meta ? (
              <>
                <dl className="props-rows">
                  <dt>{t("sort_name")}</dt>
                  <dd className="props-break" title={single.absPath ?? single.name}>
                    {single.absPath ?? single.name}
                  </dd>
                  <dt>{t("pane_size")}</dt>
                  <dd>{sizeText}</dd>
                  <dt>{t("dlg_modified")}</dt>
                  <dd>{fmtDate(single.ts)}</dd>
                  {exif?.make || exif?.model ? (
                    <>
                      <dt>{t("pane_camera")}</dt>
                      <dd>{[exif.make, exif.model].filter(Boolean).join(" ")}</dd>
                    </>
                  ) : null}
                  {exif?.lens ? (
                    <>
                      <dt>{t("pane_lens")}</dt>
                      <dd>{exif.lens}</dd>
                    </>
                  ) : null}
                  {exif?.dateTakenTs || exif?.dateTaken ? (
                    <>
                      <dt>{t("pane_taken")}</dt>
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
                      <dt>{t("pane_aperture")}</dt>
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
                      <dt>{t("pane_focal")}</dt>
                      <dd>{fmtFocal(exif.focalMm, exif.focal35Mm)}</dd>
                    </>
                  ) : null}
                  {exif?.width && exif?.height ? (
                    <>
                      <dt>{t("pane_resolution")}</dt>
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
                <div className="props-meta-title">{t("dlg_metaTitle")}</div>
                <dl className="props-rows">
                  <dt>{t("pane_tag")}</dt>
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
                  <dt>{t("pane_label")}</dt>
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
                  <dt>{t("pane_comment")}</dt>
                  <dd className="props-comment">{meta.comment.trim() ? meta.comment : "—"}</dd>
                </dl>
              </>
            ) : (
              <p className="props-note">{t("dlg_selectOneDetail")}</p>
            )}
          </div>
        )}

        <div className="dialog-actions">
          <span className="props-status">{status}</span>
          <div className="dialog-gap" />
          <button type="button" className="dialog-btn" onClick={onClose}>
            {t("cancel")}
          </button>
          <button type="button" className="dialog-btn" disabled={!dirty} onClick={() => void apply()}>
            {t("apply")}
          </button>
          <button type="button" className="dialog-btn primary" onClick={() => void ok()}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
