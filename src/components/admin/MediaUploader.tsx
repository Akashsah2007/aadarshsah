import { useRef, useState } from "react";
import { Check, LoaderCircle, RotateCcw, TriangleAlert, Upload, X } from "lucide-react";
import type { UploadedMedia } from "@/admin/actions";
import { toast, trackUpload } from "@/admin/feedback";
import { ACCEPTED, fitPhoto, goesToCloudinary, inspectFile, setUploadPlan, stripPhotoMetadata, uploadBlob } from "@/lib/upload-client";
import type { StoragePayload } from "@/lib/payloads";
import { formatBytes, ratioLabel } from "@/lib/format";
import { faststart, isHevc, videoCodec } from "@/lib/mp4";
import { api } from "@/lib/api";
import { useRefresh } from "@/lib/useApi";
import { LinkBox, type AttachLink } from "./LinkBox";

type Attach = (m: UploadedMedia) => Promise<{ ok: boolean; error?: string }>;

interface Job {
  id: number;
  file: File;
  progress: number;
  status: "reading" | "uploading" | "saving" | "done" | "error" | "cancelled";
  detail?: string;
  warning?: string;
}

let jobSeq = 1;

/*
 * HEVC (H.265) won't play in most browsers, so it's refused with a clear fix. Other MP4/MOV
 * files are reordered so playback starts before the whole file has downloaded (no re-encoding).
 */
async function prepareVideo(file: File): Promise<File> {
  // Very large files are left as they are rather than held in the browser's memory.
  if (file.size > 400 * 1024 * 1024) return file;
  const buf = await file.arrayBuffer();
  if (isHevc(videoCodec(buf))) {
    throw new Error("This video is HEVC (H.265), which most browsers can't play. Export it as MP4 with H.264 (1080p is plenty) and upload that.");
  }
  const fixed = faststart(buf);
  return fixed ? new File([fixed], file.name, { type: file.type }) : file;
}

export function MediaUploader({
  attach,
  attachLink,
  imagesOnly = false,
  multiple = true,
  label = "Drop images or videos here",
  maxMb,
  compact = false,
  added = "added.",
}: {
  attach: Attach;
  /** Adds a video by its link. Without it, only links to pictures are taken. */
  attachLink?: AttachLink;
  imagesOnly?: boolean;
  multiple?: boolean;
  label?: string;
  maxMb: number;
  compact?: boolean;
  /** What the confirmation says after the file's name. */
  added?: string;
}) {
  const refresh = useRefresh();
  const input = useRef<HTMLInputElement>(null);
  const controllers = useRef(new Map<number, AbortController>());
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const accept = (imagesOnly ? ACCEPTED.image : [...ACCEPTED.image, ...ACCEPTED.video]).join(",");

  const update = (id: number, patch: Partial<Job>) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...patch } : j)));

  async function process(job: Job) {
    const ctrl = new AbortController();
    controllers.current.set(job.id, ctrl);
    const { id } = job;
    trackUpload(1);
    try {
      // Photos lose their GPS/camera details before they leave the device.
      let file = await stripPhotoMetadata(job.file);
      // Asked before every upload: the storage that works can change while this page is open.
      const { used, cap, ...plan } = await api<StoragePayload>("/api/admin/storage");
      setUploadPlan(plan);
      const isVideo = file.type.startsWith("video/");
      if (isVideo && plan.maxVideo && file.size > plan.maxVideo) {
        throw new Error(
          `Videos uploaded here can be up to ${Math.floor(plan.maxVideo / 1e6)} MB, and this one is ${formatBytes(file.size)}. Put it on YouTube or Vimeo and paste its link below.`
        );
      }
      // Cloudinary converts every video to web-ready H.264 itself, so only other storage needs the browser-side fixes.
      const cloud = isVideo && goesToCloudinary(file.type);
      if (!cloud && (file.type === "video/mp4" || file.type === "video/quicktime")) file = await prepareVideo(file);
      if (file.size > maxMb * 1024 * 1024) throw new Error(`Larger than ${maxMb} MB — export a smaller file or link it from YouTube/Vimeo.`);
      file = await fitPhoto(file);
      if (used + file.size > cap) {
        throw new Error(
          `Not enough storage: ${Math.round(used / 1e6)} of ${Math.round(cap / 1e6)} MB used, this file is ${Math.round(file.size / 1e6)} MB. Delete unused files or use a YouTube/Vimeo link.`
        );
      }
      if (imagesOnly && !ACCEPTED.image.includes(file.type)) throw new Error("Please choose a photo (JPG, PNG or WebP).");
      const info = await inspectFile(file);
      const big = file.size > 300 * 1024 * 1024;
      update(id, {
        status: "uploading",
        // Very large files: a video link plays faster for visitors and survives a dropped connection.
        warning:
          (cloud ? undefined : info.warning) ??
          (cloud
            ? undefined
            : file.type === "video/quicktime"
            ? "MOV files (especially from iPhones) may not play in every browser — an MP4 (H.264) export is safest."
            : big
              ? "Large file — keep this tab open. For long films, a YouTube/Vimeo link loads faster for visitors."
              : info.kind === "video" && (Math.max(info.width, info.height) > 1920 || file.size > 40 * 1024 * 1024)
                ? "Heavy video: it will load slowly, especially on phones. Exporting at 1080p (H.264) makes it several times faster."
                : undefined),
        detail: info.width ? `${info.width}×${info.height} · ${ratioLabel(info.width, info.height)}` : undefined,
      });
      const main = await uploadBlob(file, file.type, (p) => update(id, { progress: p }), ctrl.signal);
      // Cloudinary makes the poster and small versions itself; other storage gets the ones made in the browser.
      const poster = main.poster ?? (info.preview ? (await uploadBlob(info.preview, info.preview.type, undefined, ctrl.signal)).url : "");
      const thumb = main.thumb ?? (info.thumb ? (await uploadBlob(info.thumb, info.thumb.type, undefined, ctrl.signal)).url : "");
      if (ctrl.signal.aborted) throw new DOMException("Cancelled", "AbortError");
      update(id, { status: "saving", progress: 1 });
      const res = await attach({
        kind: info.kind,
        src: main.url,
        poster,
        thumb,
        width: info.width || main.width || 0,
        height: info.height || main.height || 0,
        duration: info.duration || main.duration || 0,
        mime: main.mime,
        size: main.size,
        alt: "",
      });
      if (!res.ok) throw new Error(res.error || "Couldn't save the upload");
      update(id, { status: "done" });
      toast(`${file.name} ${added}`);
      refresh();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") update(id, { status: "cancelled", detail: "Cancelled" });
      else update(id, { status: "error", detail: err instanceof Error ? err.message : "Upload failed" });
    } finally {
      controllers.current.delete(id);
      trackUpload(-1);
    }
  }

  async function run(files: File[]) {
    const queue: Job[] = files.map((file) => ({ id: jobSeq++, file, progress: 0, status: "reading" }));
    setJobs((js) => [
      ...queue,
      // Keep uploads still in flight; finished ones from earlier batches are cleared.
      ...js.filter((j) => j.status !== "done" && j.status !== "cancelled"),
    ]);
    for (const job of queue) await process(job);
  }

  const retry = (job: Job) => {
    update(job.id, { status: "reading", progress: 0, detail: undefined, warning: undefined });
    void process({ ...job, status: "reading", progress: 0 });
  };

  return (
    <div className={`a-upload${compact ? " a-upload--compact" : ""}`}>
      <div
        className={`a-drop${over ? " is-over" : ""}`}
        // The whole drop zone opens the file picker — on phones there's nothing to drag.
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest("button, input")) input.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const files = [...e.dataTransfer.files];
          if (files.length) void run(multiple ? files : files.slice(0, 1));
        }}
      >
        <Upload />
        <p>
          <strong>{label}</strong>
          <span>
            or{" "}
            <button type="button" className="a-link-btn" data-clean onClick={() => input.current?.click()}>
              browse your files
            </button>
          </span>
        </p>
        <small>
          {imagesOnly ? "JPG, PNG or WebP" : "JPG, PNG, WebP, GIF, MP4, WebM or MOV"}
        </small>
        <input
          ref={input}
          type="file"
          accept={accept}
          multiple={multiple}
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) void run(files);
          }}
        />
      </div>

      <LinkBox
        onPicture={(file) => void run([file])}
        onVideo={
          attachLink &&
          (async (link, video) => {
            const res = await attachLink(link, video);
            if (res.ok) {
              toast(`Video ${added}`);
              refresh();
            }
            return res;
          })
        }
      />

      {jobs.length > 0 && (
        <ul className="a-jobs" aria-live="polite">
          {jobs.map((j) => {
            const busy = j.status === "reading" || j.status === "uploading" || j.status === "saving";
            return (
              <li key={j.id} className={`a-job a-job--${j.status}`}>
                <span className="a-job-icon">
                  {j.status === "done" ? <Check /> : j.status === "error" ? <TriangleAlert /> : j.status === "cancelled" ? <X /> : <LoaderCircle className="spin" />}
                </span>
                <span className="a-job-main">
                  <strong>{j.file.name}</strong>
                  <small>
                    {j.status === "reading" && "Reading file…"}
                    {j.status === "uploading" && `Uploading ${Math.round(j.progress * 100)}% of ${formatBytes(j.file.size)}`}
                    {j.status === "saving" && "Saving…"}
                    {j.status === "done" && "Added"}
                    {(j.status === "error" || j.status === "cancelled") && j.detail}
                    {busy && j.detail ? ` · ${j.detail}` : ""}
                    {j.status === "done" && j.detail ? ` · ${j.detail}` : ""}
                  </small>
                  {j.warning && <small className="a-job-warn">{j.warning}</small>}
                  {(j.status === "uploading" || j.status === "saving") && (
                    <span className="a-progress" role="progressbar" aria-valuenow={Math.round(j.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                      <span style={{ transform: `scaleX(${j.progress})` }} />
                    </span>
                  )}
                </span>
                {j.status === "uploading" && (
                  <button type="button" className="a-icon-btn" data-clean aria-label={`Cancel ${j.file.name}`} title="Cancel" onClick={() => controllers.current.get(j.id)?.abort()}>
                    <X />
                  </button>
                )}
                {(j.status === "error" || j.status === "cancelled") && (
                  <button type="button" className="a-btn a-btn--sm a-btn--ghost" data-clean onClick={() => retry(j)}>
                    <RotateCcw /> Retry
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
