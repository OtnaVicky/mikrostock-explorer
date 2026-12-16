import { useEffect, useState, type ReactNode } from "react";
import type { FsItem } from "../data";
import { fmtDate, fmtSize } from "../format";
import {
  fmtExposure,
  fmtFNumber,
  fmtFocal,
  isImageItem,
  isVideoItem,
  mediaSrcFor,
  parentDir,
  shellThumbEligible,
} from "../fs";
import { FileIcon, G, Icon, MSym } from "../icons";
import { LABELS, type ItemMeta, type TagDef } from "../meta";
import { LabelBadge, TagChip } from "./Chip";
import { DocThumbImage } from "./Content";
import { MenuButton, MenuItem, MenuSeparator } from "./Menu";
import type { TranslateFn } from "../i18n";
import { VideoPoster } from "./VideoPoster";

interface Props {
  items: FsItem[];
  tags: TagDef[];
  metaOf: (item: FsItem) => ItemMeta;
  location: string;
  docPreviews?: boolean;
  onToggleTag: (tagId: string) => void;
  onToggleLabel: (labelId: string) => void;
  onComment: (text: string) => void;
  onNewTag: () => void;
  onManageTags: () => void;
  onClose: () => void;
  /** Open the full-size preview (lightbox) for the single selected item. */
  onPreview?: (item: FsItem) => void;
  t: TranslateFn;
}

const TEXT_PREVIEW_EXTS = new Set([
  "TXT", "MD", "LOG", "JSON", "CSV", "TS", "TSX", "JS", "JSX", "PY",
  "HTML", "CSS", "XML", "YML", "YAML", "INI", "CPP", "H", "JAVA", "GO", "RS",
]);

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="pane-section">
      <div className="pane-section-head">
        <span>{title}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

export function DetailsPane({
  items,
  tags,
  metaOf,
  location,
  docPreviews = true,
  onToggleTag,
  onToggleLabel,
  onComment,
  onNewTag,
  onManageTags,
  onClose,
  onPreview,
  t,
}: Props) {
  const single = items.length === 1 ? items[0] : null;
  const singleMedia = single ? mediaSrcFor(single) : null;
  const [exif, setExif] = useState<ExifInfo | null>(null);
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const [hashVal, setHashVal] = useState<string | null>(null);
  const [hashBusy, setHashBusy] = useState(false);
  useEffect(() => {
    setImgDims(null);
    setHashVal(null);
    if (!single?.absPath || single.kind !== "file") return;
    if (isImageItem(single)) {
      const url = mediaSrcFor(single);
      if (url) {
        const im = new Image();
        im.onload = () => setImgDims({ w: im.naturalWidth, h: im.naturalHeight });
        im.src = url;
      }
    }
  }, [single?.id, single?.absPath, single?.kind]);

  useEffect(() => {
    setExif(null);
    if (!single?.absPath || !isImageItem(single)) return;
    let alive = true;
    window.winApi?.fs
      ?.getExif(single.absPath)
      .then((e) => {
        if (alive) setExif(e);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [single?.id, single?.absPath]);

  const [textPreview, setTextPreview] = useState<string | null>(null);
  useEffect(() => {
    setTextPreview(null);
    if (!single?.absPath || single.kind !== "file") return;
    const ext = (single.ext ?? "").toUpperCase();
    if (!TEXT_PREVIEW_EXTS.has(ext)) return;
    if ((single.bytes ?? 0) > 1024 * 1024) return;
    let alive = true;
    window.winApi?.fs
      ?.readText(single.absPath)
      .then((txt) => {
        if (alive) setTextPreview(txt.slice(0, 2500));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [single?.id]);
  const metas = items.map(metaOf);
  const tagState = (id: string): "none" | "some" | "all" => {
    if (!metas.length) return "none";
    const count = metas.filter((m) => m.tags.includes(id)).length;
    return count === metas.length ? "all" : count > 0 ? "some" : "none";
  };
  const labelState = (id: string): "none" | "some" | "all" => {
    if (!metas.length) return "none";
    const count = metas.filter((m) => m.labels.includes(id)).length;
    return count === metas.length ? "all" : count > 0 ? "some" : "none";
  };

  const shownTags = tags
    .map((tag) => ({ tag, state: tagState(tag.id) }))
    .filter((entry) => entry.state !== "none");
  const shownLabels = LABELS.map((label) => ({ label, state: labelState(label.id) })).filter(
    (entry) => entry.state !== "none",
  );

  return (
    <aside className="details-pane" aria-label={t("view_detailsPane")}>
      <div className="pane-head">
        <span className="pane-title">Detail</span>
        <button type="button" className="pane-close" title={t("pane_close")} onClick={onClose}>
          <Icon g={G.close} size={12} />
        </button>
      </div>

      <div className="pane-scroll">
        {items.length === 0 ? (
          <div className="pane-empty">
            <MSym name="sell" size={30} />
            <p>{t("pane_emptyHint")}</p>
            <p className="pane-empty-tip">
              {t("pane_tips")}
            </p>
          </div>
        ) : (
          <>
            {single ? (
              <div className="pane-preview">
                {singleMedia ? (
                  <div
                    className="pane-thumb clickable"
                    title={t("pane_openDefault")}
                    onClick={() => onPreview?.(single)}
                  >
                    <img className="pane-thumb-img" src={singleMedia} alt="" draggable={false} />
                  </div>
                ) : isVideoItem(single) && single.absPath ? (
                  <div
                    className="pane-thumb clickable"
                    title={t("pane_openDefault")}
                    onClick={() => onPreview?.(single)}
                  >
                    <VideoPoster item={single} className="pane-thumb-img" iconSize={60} />
                  </div>
                ) : shellThumbEligible(single) ? (
                  <div
                    className="pane-thumb clickable"
                    title={t("pane_openDefault")}
                    onClick={() => onPreview?.(single)}
                  >
                    <DocThumbImage item={single} className="pane-thumb-img shell-thumb-img" iconSize={60} docPreviews={docPreviews} />
                  </div>
                ) : single.thumb ? (
                  <div className="pane-thumb" style={{ background: single.thumb }} />
                ) : textPreview != null ? (
                  <pre className="pane-text-preview">{textPreview}</pre>
                ) : (
                  <div className="pane-art">
                    <FileIcon item={single} size={60} />
                  </div>
                )}
                <div className="pane-name" title={single.name}>
                  {single.name}
                </div>
                <div className="pane-sub">{single.type}</div>
              </div>
            ) : (
              <div className="pane-preview">
                <div className="pane-art">
                  <MSym name="checklist" size={34} />
                </div>
                <div className="pane-name">{t("status_selected", { count: items.length })}</div>
                <div className="pane-sub">{t("pane_multiHint")}</div>
              </div>
            )}

            <Section
              title={t("pane_tag")}
              action={
                <MenuButton
                  className="pane-add"
                  align="right"
                  title={t("pane_addTag")}
                  menu={(close) => (
                    <>
                      {tags.map((tag) => (
                        <MenuItem
                          key={tag.id}
                          label={tag.name}
                          checked={tagState(tag.id) === "all"}
                          iconNode={<MSym name={tag.icon} size={15} fill style={{ color: tag.color }} />}
                          onClick={() => {
                            onToggleTag(tag.id);
                            close();
                          }}
                        />
                      ))}
                      <MenuSeparator />
                      <MenuItem
                        label={t("new_tag")}
                        iconNode={<MSym name="add" size={15} />}
                        onClick={() => {
                          close();
                          onNewTag();
                        }}
                      />
                      <MenuItem
                        label={t("manage_tags")}
                        iconNode={<MSym name="tune" size={15} />}
                        onClick={() => {
                          close();
                          onManageTags();
                        }}
                      />
                    </>
                  )}
                >
                  <Icon g={G.add} size={12} />
                </MenuButton>
              }
            >
              {shownTags.length > 0 ? (
                <div className="tag-list">
                  {shownTags.map(({ tag, state }) => (
                    <TagChip
                      key={tag.id}
                      tag={tag}
                      partial={state === "some"}
                      onRemove={state === "all" ? () => onToggleTag(tag.id) : undefined}
                      onAdd={state === "some" ? () => onToggleTag(tag.id) : undefined}
                    />
                  ))}
                </div>
              ) : (
                <p className="pane-hint">{t("pane_noTag")}</p>
              )}
            </Section>

            <Section title={t("pane_label")}>
              <div className="label-grid">
                {LABELS.map((label) => {
                  const state = labelState(label.id);
                  const on = state === "all";
                  return (
                    <button
                      key={label.id}
                      type="button"
                      className={"label-toggle" + (on ? " on" : "") + (state === "some" ? " partial" : "")}
                      title={`${label.name}${on ? " — aktif" : state === "some" ? " — sebagian" : ""}`}
                      onClick={() => onToggleLabel(label.id)}
                    >
                      <LabelBadge label={label} size={22} />
                    </button>
                  );
                })}
              </div>
              <p className="pane-hint">
                {shownLabels.length > 0
                  ? shownLabels.map((l) => l.label.name).join(", ")
                  : t("pane_noLabel")}
              </p>
            </Section>

            <Section title={t("pane_comment")}>
              {single ? (
                <>
                  <textarea
                    className="pane-comment"
                    value={metas[0].comment}
                    placeholder={t("pane_commentPlaceholder")}
                    spellCheck={false}
                    onChange={(e) => onComment(e.target.value)}
                  />
                  <p className="pane-hint">{t("pane_savedNote")}</p>
                </>
              ) : (
                <p className="pane-hint">{t("pane_oneComment")}</p>
              )}
            </Section>

            {single && (
              <Section title={t("pane_info")}>
                <dl className="pane-info">
                  <dt>{t("pane_date")}</dt>
                  <dd>{fmtDate(single.ts)}</dd>
                  <dt>{t("pane_type")}</dt>
                  <dd>{single.type}</dd>
                  {single.kind === "file" && (
                    <>
                      <dt>{t("pane_size")}</dt>
                      <dd>{fmtSize(single.bytes)}</dd>
                    </>
                  )}
                  {imgDims && (
                    <>
                      <dt>{t("pane_dimensions")}</dt>
                      <dd>
                        {imgDims.w.toLocaleString("id-ID")} × {imgDims.h.toLocaleString("id-ID")}
                      </dd>
                    </>
                  )}
                  {single.kind === "file" && single.absPath && (
                    <>
                      <dt>{t("pane_hashLabel")}</dt>
                      <dd>
                        {hashVal ? (
                          <span className="pane-hash">{hashVal}</span>
                        ) : (
                          <button
                            type="button"
                            className="calc-size-btn"
                            disabled={hashBusy}
                            onClick={async () => {
                              setHashBusy(true);
                              try {
                                const h = await window.winApi?.fs?.hashFile(single.absPath!);
                                if (h) setHashVal(h);
                              } finally {
                                setHashBusy(false);
                              }
                            }}
                          >
                            {t("pane_hash")}
                          </button>
                        )}
                      </dd>
                    </>
                  )}
                  {exif && (
                    <>
                      {(exif.make || exif.model) && (
                        <>
                          <dt>{t("pane_camera")}</dt>
                          <dd>{[exif.make, exif.model].filter(Boolean).join(" ")}</dd>
                        </>
                      )}
                      {exif.lens && (
                        <>
                          <dt>{t("pane_lens")}</dt>
                          <dd>{exif.lens}</dd>
                        </>
                      )}
                      {(exif.dateTakenTs || exif.dateTaken) && (
                        <>
                          <dt>{t("pane_taken")}</dt>
                          <dd>{exif.dateTakenTs ? fmtDate(exif.dateTakenTs) : exif.dateTaken}</dd>
                        </>
                      )}
                      {exif.iso !== undefined && (
                        <>
                          <dt>ISO</dt>
                          <dd>{exif.iso}</dd>
                        </>
                      )}
                      {exif.fNumber !== undefined && (
                        <>
                          <dt>{t("pane_aperture")}</dt>
                          <dd>{fmtFNumber(exif.fNumber)}</dd>
                        </>
                      )}
                      {exif.exposure !== undefined && (
                        <>
                          <dt>Shutter</dt>
                          <dd>{fmtExposure(exif.exposure)}</dd>
                        </>
                      )}
                      {exif.focalMm !== undefined && (
                        <>
                          <dt>{t("pane_focal")}</dt>
                          <dd>{fmtFocal(exif.focalMm, exif.focal35Mm)}</dd>
                        </>
                      )}
                      {exif.width && exif.height && (
                        <>
                          <dt>{t("pane_resolution")}</dt>
                          <dd>
                            {exif.width.toLocaleString("id-ID")} × {exif.height.toLocaleString("id-ID")}
                          </dd>
                        </>
                      )}
                      {exif.gps && (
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
                      )}
                    </>
                  )}
                  <dt>{t("pane_location")}</dt>
                  <dd>{single.absPath ? parentDir(single.absPath) : location}</dd>
                </dl>
              </Section>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
