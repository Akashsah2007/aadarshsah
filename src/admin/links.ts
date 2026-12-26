import type { VideoInfo } from "@/lib/payloads";

/* Adding a picture or video by its link. */

/** A video link as the server records it. */
export interface LinkBody {
  url: string;
  shape?: string;
  /** Read by the browser from a linked video file. */
  width?: number;
  height?: number;
  duration?: number;
}

export type FoundLink = { picture: File } | { video: VideoInfo };

/** Size and length of a video file, as far as this browser can open it. */
function measure(src: string): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const stop = () => {
      window.clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
    };
    const fail = () => {
      stop();
      reject(new Error("That video doesn't play from there. Upload the file, or use a YouTube or Vimeo link."));
    };
    const timer = window.setTimeout(fail, 20_000);
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => {
      const found = { width: video.videoWidth, height: video.videoHeight, duration: Number.isFinite(video.duration) ? video.duration : 0 };
      if (!found.width) return fail();
      stop();
      resolve(found);
    };
    video.onerror = fail;
    video.src = src;
  });
}

/** What a link leads to: a picture to upload, or a video to play from where it is. Throws with a message to show. */
export async function readLink(url: string): Promise<FoundLink> {
  const res = await fetch(`/api/admin/link?url=${encodeURIComponent(url.trim())}`, { credentials: "same-origin" }).catch(() => {
    throw new Error("Couldn't check that link. Check your connection and try again.");
  });
  const type = res.headers.get("content-type")?.split(";")[0] ?? "";
  if (res.ok && type.startsWith("image/")) {
    const name = decodeURIComponent(url.split(/[?#]/)[0].split("/").pop() ?? "").slice(0, 60);
    return { picture: new File([await res.blob()], /\.\w{3,4}$/.test(name) ? name : "Picture from link", { type }) };
  }
  const data = (await res.json().catch(() => ({}))) as VideoInfo & { error?: string };
  if (!res.ok || !data.src) throw new Error(data.error ?? "Couldn't check that link. Try again.");
  return { video: data.kind === "video" ? { ...data, ...(await measure(data.src)) } : data };
}

export const linkBody = (url: string, video: VideoInfo, shape?: string): LinkBody =>
  video.kind === "video" ? { url, width: video.width, height: video.height, duration: video.duration } : { url, shape };
