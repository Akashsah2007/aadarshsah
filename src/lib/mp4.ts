/*
 * Browser-side MP4/MOV helpers, run before a video is uploaded.
 *  - videoCodec: which codec the video track uses (HEVC won't play in most browsers).
 *  - faststart: moves the index ('moov') ahead of the media data ('mdat') so playback can
 *    start as soon as the first bytes arrive. No re-encoding: the bytes are only reordered
 *    and the chunk offsets in the index are shifted to match (what qt-faststart does).
 */

interface Box {
  type: string;
  start: number;
  size: number;
  header: number;
}

function topLevelBoxes(view: DataView): Box[] | null {
  const boxes: Box[] = [];
  let pos = 0;
  while (pos + 8 <= view.byteLength) {
    let size = view.getUint32(pos);
    let header = 8;
    if (size === 1) {
      if (pos + 16 > view.byteLength) return null;
      size = Number(view.getBigUint64(pos + 8));
      header = 16;
    } else if (size === 0) size = view.byteLength - pos;
    if (size < header || pos + size > view.byteLength) return null;
    boxes.push({ type: String.fromCharCode(view.getUint8(pos + 4), view.getUint8(pos + 5), view.getUint8(pos + 6), view.getUint8(pos + 7)), start: pos, size, header });
    pos += size;
  }
  return boxes;
}

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "udta", "mvex"]);

/* Visits every box inside `moov`, depth first. */
function walk(view: DataView, start: number, end: number, visit: (type: string, start: number, header: number, size: number) => void) {
  let pos = start;
  while (pos + 8 <= end) {
    let size = view.getUint32(pos);
    let header = 8;
    if (size === 1) {
      size = Number(view.getBigUint64(pos + 8));
      header = 16;
    } else if (size === 0) size = end - pos;
    if (size < header || pos + size > end) return;
    const type = String.fromCharCode(view.getUint8(pos + 4), view.getUint8(pos + 5), view.getUint8(pos + 6), view.getUint8(pos + 7));
    visit(type, pos, header, size);
    if (CONTAINERS.has(type)) walk(view, pos + header, pos + size, visit);
    pos += size;
  }
}

/** The video track's codec as its four-letter code (e.g. "avc1", "hvc1"), or null if it can't be read. */
export function videoCodec(buf: ArrayBuffer): string | null {
  const view = new DataView(buf);
  const moov = topLevelBoxes(view)?.find((b) => b.type === "moov");
  if (!moov) return null;
  let codec: string | null = null;
  walk(view, moov.start + moov.header, moov.start + moov.size, (type, start, header) => {
    // stsd: version/flags (4), entry count (4), then sample entries whose type is the codec.
    if (type === "stsd" && !codec) {
      const entry = start + header + 8;
      const c = String.fromCharCode(view.getUint8(entry + 4), view.getUint8(entry + 5), view.getUint8(entry + 6), view.getUint8(entry + 7));
      if (["avc1", "avc3", "hvc1", "hev1", "av01", "vp09", "mp4v"].includes(c)) codec = c;
    }
  });
  return codec;
}

export const isHevc = (codec: string | null) => codec === "hvc1" || codec === "hev1";

/** The file rearranged so the index comes first, or null when it already does (or can't be safely rearranged). */
export function faststart(buf: ArrayBuffer): ArrayBuffer | null {
  const view = new DataView(buf);
  const boxes = topLevelBoxes(view);
  if (!boxes) return null;
  const moovIndex = boxes.findIndex((b) => b.type === "moov");
  const mdatIndex = boxes.findIndex((b) => b.type === "mdat");
  if (moovIndex < 0 || mdatIndex < 0 || moovIndex < mdatIndex) return null;

  const moov = boxes[moovIndex];
  const shift = moov.size;
  const moovCopy = new Uint8Array(buf.slice(moov.start, moov.start + moov.size));
  const mv = new DataView(moovCopy.buffer);
  let ok = true;
  walk(mv, moov.header, moov.size, (type, start, header) => {
    if (type !== "stco" && type !== "co64") return;
    const count = mv.getUint32(start + header + 4);
    const first = start + header + 8;
    for (let i = 0; i < count; i++) {
      if (type === "stco") {
        const next = mv.getUint32(first + i * 4) + shift;
        // 32-bit offsets can't grow past 4 GB; leave such files alone.
        if (next > 0xffffffff) ok = false;
        else mv.setUint32(first + i * 4, next);
      } else {
        mv.setBigUint64(first + i * 8, mv.getBigUint64(first + i * 8) + BigInt(shift));
      }
    }
  });
  if (!ok) return null;

  // Everything before the media data stays first, then the index, then the rest (minus the old index).
  const out = new Uint8Array(buf.byteLength);
  let at = 0;
  const copy = (b: Box) => {
    out.set(new Uint8Array(buf, b.start, b.size), at);
    at += b.size;
  };
  boxes.slice(0, mdatIndex).forEach(copy);
  out.set(moovCopy, at);
  at += moovCopy.byteLength;
  boxes.slice(mdatIndex).forEach((b, i) => i + mdatIndex !== moovIndex && copy(b));
  return out.buffer;
}
