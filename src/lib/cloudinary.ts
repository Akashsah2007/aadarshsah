/*
 * How videos stored in Cloudinary are delivered (shared by the server and the admin uploader):
 * H.264 (plays everywhere, even when the upload was HEVC), at most 1280 px, efficient quality,
 * plus a still frame for the poster and a small one for grids. Photos aren't stored there.
 */
export const CLOUDINARY_VIDEO = {
  play: "c_limit,h_1280,w_1280,q_auto:eco,vc_h264,ac_aac",
  poster: "so_0,c_limit,h_1600,w_1600,q_auto",
  thumb: "so_0,c_limit,h_640,w_640,q_auto",
};

/** Largest video Cloudinary's free plan accepts per upload. */
export const CLOUDINARY_MAX = { video: 100 * 1000 * 1000 };

/** The site's media URLs for one Cloudinary video upload. */
export function cloudinaryUrls(r: { secure_url: string; public_id: string }): { src: string; poster: string; thumb: string } {
  const base = r.secure_url.slice(0, r.secure_url.indexOf("/upload/") + "/upload/".length);
  return {
    src: `${base}${CLOUDINARY_VIDEO.play}/${r.public_id}.mp4`,
    poster: `${base}${CLOUDINARY_VIDEO.poster}/${r.public_id}.jpg`,
    thumb: `${base}${CLOUDINARY_VIDEO.thumb}/${r.public_id}.jpg`,
  };
}
