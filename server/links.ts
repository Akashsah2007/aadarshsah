import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { resolveEmbed, type ParsedEmbed } from "./media";
import { looksLike } from "./media-routes";
import { UPLOAD_TYPES } from "./storage";

/*
 * Pictures and videos added by link. YouTube, Vimeo and direct video files play from where they are;
 * a picture is copied onto the site (the admin's browser uploads it like any other), so it stays
 * when the original page changes.
 */

/** Something wrong with the link itself, said in words the admin can act on. */
export class LinkError extends Error {}

const MAX_PICTURE = 15 * 1000 * 1000;
const VIDEO_FILE: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };

/** Share links that open a viewer page, turned into the file's own address. */
function fileAddress(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new LinkError("That doesn't look like a link. Copy the whole address, starting with https://");
  }
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:") throw new LinkError("The link should start with https://");
  const drive = url.hostname === "drive.google.com" && (url.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get("id"));
  if (drive) return new URL(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(drive)}`);
  if (/(^|\.)dropbox\.com$/.test(url.hostname)) {
    url.searchParams.delete("dl");
    url.searchParams.set("raw", "1");
  }
  return url;
}

function isPrivate(ip: string): boolean {
  const v4 = ip.replace(/^::ffff:/i, "");
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
  }
  // Only ordinary public IPv6 addresses (2000::/3).
  return !/^[23]/.test(ip);
}

/** Only public websites: never this server, its network or a cloud host's internal addresses. */
async function assertPublic(url: URL) {
  if (url.protocol !== "https:" || (url.port && url.port !== "443")) throw new LinkError("That link can't be used here.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const found = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!found.length) throw new LinkError("That website couldn't be found. Check the link.");
  if (found.some((a) => isPrivate(a.address))) throw new LinkError("That link can't be used here.");
}

async function open(start: URL): Promise<Response> {
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
      headers: { Accept: "image/*,video/*;q=0.9,*/*;q=0.5", "User-Agent": "Mozilla/5.0 (compatible; link preview)" },
    }).catch(() => {
      throw new LinkError("That link didn't answer. Try again, or download the file and upload it.");
    });
    const next = res.status >= 300 && res.status < 400 && res.headers.get("location");
    if (!next) return res;
    await res.body?.cancel();
    url = new URL(next, url);
  }
  throw new LinkError("That link redirects too many times.");
}

async function readUpTo(res: Response, max: number): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (!res.body) return Buffer.alloc(0);
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > max) throw new LinkError(`That picture is larger than ${Math.round(max / 1e6)} MB. Use a smaller version.`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const extOf = (url: URL) => url.pathname.split(".").pop()!.toLowerCase();

/** A link straight to a video file, by its name alone. */
function videoByName(url: URL): ParsedEmbed | null {
  const mime = VIDEO_FILE[extOf(url)];
  // The size and length are read by the browser, which can open the file.
  return mime ? { kind: "video", mime, src: url.href, poster: "", width: 0, height: 0 } : null;
}

/** A video to play from where it is: YouTube, Vimeo or a video file. Null for anything else. */
export async function resolveVideo(input: string): Promise<ParsedEmbed | null> {
  const embed = await resolveEmbed(input);
  if (embed) return embed;
  try {
    const url = fileAddress(input);
    const video = videoByName(url);
    if (video) await assertPublic(url);
    return video;
  } catch {
    return null;
  }
}

export type Opened = { video: ParsedEmbed } | { picture: Buffer; mime: string };

/** What a pasted link leads to. */
export async function openLink(input: string): Promise<Opened> {
  const embed = await resolveEmbed(input);
  if (embed) return { video: embed };
  const url = fileAddress(input);
  const res = await open(url);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!res.ok || type === "text/html" || type.startsWith("video/")) await res.body?.cancel().catch(() => {});
  if (!res.ok) {
    throw new LinkError(
      res.status === 404 || res.status === 410
        ? "There's nothing at that link any more."
        : "That website doesn't let other sites open the file. Download it and upload it here instead."
    );
  }
  if (type === "text/html") {
    throw new LinkError("That link opens a web page, not a file. Right-click the picture, choose “Copy image address” and paste that. For a video, use its YouTube or Vimeo link.");
  }
  const video = videoByName(url);
  if (type.startsWith("video/")) {
    if (video) return { video };
    throw new LinkError("That video can't be played from there. Upload the file, or use a YouTube or Vimeo link.");
  }
  const picture = await readUpTo(res, MAX_PICTURE);
  // The file's own first bytes decide what it is, whatever the website calls it.
  const found = Object.entries(UPLOAD_TYPES).find(([, t]) => t.kind === "image" && t.ext !== "avif" && looksLike(picture, t.ext));
  if (found) return { picture, mime: found[0] };
  if (type === "image/avif" && looksLike(picture, "avif")) return { picture, mime: type };
  throw new LinkError("That link isn't a picture or video this site can show. Use JPG, PNG, WebP, GIF or MP4.");
}
