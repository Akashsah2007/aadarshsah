/*
 * How videos stored in Cloudinary are delivered (shared by the server and the admin uploader):
 * H.264 (plays everywhere, even when the upload was HEVC), at most 1280 px, efficient quality,
 * plus a still frame for the poster and a small one for grids.
 */
export const CLOUDINARY_VIDEO = {
  play: "c_limit,h_1280,w_1280,q_auto:eco,vc_h264,ac_aac",
  poster: "so_0,c_limit,h_1600,w_1600,q_auto",
  thumb: "so_0,c_limit,h_640,w_640,q_auto",
};

/* Photos stored there: the original for "View full size", plus a preview and a small still in the best format for each browser. */
export const CLOUDINARY_PHOTO = {
  poster: "c_limit,h_1600,w_1600,q_auto,f_auto",
  thumb: "c_limit,h_640,w_640,q_auto,f_auto",
};

/** Largest files Cloudinary's free plan accepts per upload. Bigger photos are scaled down in the browser first. */
export const CLOUDINARY_MAX = { video: 100 * 1000 * 1000, photo: 10 * 1000 * 1000, photoPixels: 25_000_000 };

/** The site's media URLs for one Cloudinary upload. */
export function cloudinaryUrls(r: { secure_url: string; public_id: string; resource_type?: string; format?: string }): { src: string; poster: string; thumb: string } {
  const base = r.secure_url.slice(0, r.secure_url.indexOf("/upload/") + "/upload/".length);
  if (r.resource_type === "image") {
    const file = `${r.public_id}.${r.format ?? "jpg"}`;
    // GIFs are shown as uploaded, so they stay animated.
    if (r.format === "gif") return { src: base + file, poster: "", thumb: "" };
    return { src: base + file, poster: `${base}${CLOUDINARY_PHOTO.poster}/${file}`, thumb: `${base}${CLOUDINARY_PHOTO.thumb}/${file}` };
  }
  return {
    src: `${base}${CLOUDINARY_VIDEO.play}/${r.public_id}.mp4`,
    poster: `${base}${CLOUDINARY_VIDEO.poster}/${r.public_id}.jpg`,
    thumb: `${base}${CLOUDINARY_VIDEO.thumb}/${r.public_id}.jpg`,
  };
}
