import type { Client, Transaction } from "@libsql/client";
import { DEFAULT_CONTENT } from "@/lib/content-defaults";

/*
 * Work from the owner's earlier portfolio, brought over once as ordinary projects: after that
 * they are edited, hidden or deleted in the admin like any other. The pictures ship with the
 * site (public/freedom-fitness, public/stills); the videos stay on YouTube and Vimeo, except
 * the small showreel file.
 */

const DIR = "/freedom-fitness";
const CLIENT = "Freedom Fitness Janakpurdham";

interface MediaRow {
  kind: "image" | "video" | "embed";
  src: string;
  poster?: string;
  thumb?: string;
  width: number;
  height: number;
  duration?: number;
  alt: string;
}
interface Piece {
  slug: string;
  category: "videography" | "video-editing" | "graphic-design";
  title: string;
  type: string;
  summary: string;
  link?: string;
  /** False for work that belongs in the main portfolio instead of the gym page. */
  gym?: boolean;
  media: MediaRow;
}

const design = (file: string, width: number, height: number, alt: string): MediaRow => ({
  kind: "image",
  src: `${DIR}/${file}.webp`,
  thumb: `${DIR}/${file}-640.webp`,
  width,
  height,
  alt,
});
const youtube = (id: string, alt: string): MediaRow => ({
  kind: "embed",
  src: `https://www.youtube-nocookie.com/embed/${id}`,
  poster: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
  width: 1920,
  height: 1080,
  alt,
});
const vimeo = (id: string, still: string, alt: string): MediaRow => ({
  kind: "embed",
  src: `https://player.vimeo.com/video/${id}`,
  poster: `${DIR}/${still}.webp`,
  thumb: `${DIR}/${still}-640.webp`,
  width: 1280,
  height: 720,
  alt,
});
/** A vertical reel on Vimeo, with a still that ships with the site. */
const reel = (id: string, still: string, duration: number, alt: string): MediaRow => ({
  kind: "embed",
  src: `https://player.vimeo.com/video/${id}`,
  poster: `/stills/${still}.webp`,
  thumb: `/stills/${still}-640.webp`,
  width: 720,
  height: 1280,
  duration,
  alt,
});

const GYM_WORK: Piece[] = [
  {
    slug: "chest-and-triceps-workout",
    category: "videography",
    title: "Chest & Triceps Workout",
    type: "Fitness workout video",
    summary: "A chest and triceps workout at Freedom Fitness Janakpurdham, published on the gym's YouTube channel.",
    media: youtube("f0JUuWcuy9M", "Thumbnail of the chest and triceps workout video"),
  },
  {
    slug: "inside-freedom-fitness",
    category: "videography",
    title: "Inside Freedom Fitness",
    type: "Gym tour",
    summary: "A 35-second walk through the gym, from the sign outside to the training floor.",
    media: vimeo("1176191420", "inside-the-gym", "The reception desk at Freedom Fitness 2, Janakpur"),
  },
  {
    slug: "complete-back-workout",
    category: "videography",
    title: "Complete Back Workout for Beginners",
    type: "Fitness workout video",
    summary: "A back workout for beginners, published on the gym's YouTube channel.",
    media: youtube("GXA7oVpIs1c", "Thumbnail of the back workout video"),
  },
  {
    slug: "gym-motivation",
    category: "videography",
    title: "Gym Motivation",
    type: "Short video",
    summary: "A 13-second captioned clip filmed on the gym floor.",
    media: vimeo("1176191378", "gym-motivation", "A man resting on a bench between sets, with a caption over the picture"),
  },
  {
    slug: "personal-training-poster",
    category: "graphic-design",
    title: "Personal Training Poster",
    type: "Social media poster",
    summary: "A poster for the gym's personal training: workout plans, nutrition guidance and one-on-one coaching.",
    link: "https://www.facebook.com/share/p/1DoYAsVgwy/",
    media: design("personal-training", 1080, 1350, "Freedom Fitness personal training poster in black and orange"),
  },
  {
    slug: "open-the-door-to-discipline",
    category: "graphic-design",
    title: "Open the Door to Discipline",
    type: "Social media post",
    summary: "A membership post with the gym's entrance seen through an open door.",
    link: "https://www.facebook.com/share/p/18QmVbh7bt/",
    media: design("open-the-door", 1080, 1080, "Two open doors leading to the gym's entrance, with the words Join now"),
  },
  {
    slug: "about-and-services-poster",
    category: "graphic-design",
    title: "About & Services Poster",
    type: "Social media poster",
    summary: "A poster introducing the gym and listing its training services.",
    link: "https://www.facebook.com/share/p/1DeDTLGgYT/",
    media: design("about-and-services", 1080, 1350, "Freedom Fitness poster with an introduction and a list of services"),
  },
  {
    slug: "happy-holi-2082",
    category: "graphic-design",
    title: "Happy Holi 2082",
    type: "Festival post",
    summary: "A Holi greeting for the gym's social pages.",
    link: "https://www.facebook.com/share/p/188Jnn3PWa/",
    media: design("holi-2082", 1080, 1080, "Holi greeting with an athlete using battle ropes among clouds of colour"),
  },
  {
    slug: "gym-birthday-post",
    category: "graphic-design",
    title: "Birthday Post",
    type: "Social media post",
    summary: "A birthday greeting from the gym for its social pages.",
    link: "https://www.facebook.com/share/p/1GrMna5jBN/",
    media: design("birthday-post", 1080, 1080, "Birthday greeting from Freedom Fitness with balloons and presents"),
  },
];

const REELS: Piece[] = [
  {
    slug: "wedding-reel",
    category: "video-editing",
    title: "Wedding Reel",
    type: "Reel",
    summary: "A 29-second vertical cut of a wedding, from the procession to the stage.",
    gym: false,
    media: reel("1176189462", "wedding-reel", 29, "Bride and groom walking hand in hand"),
  },
  {
    slug: "why-always-gym",
    category: "video-editing",
    title: "Why Always Gym?",
    type: "Reel",
    summary: "A 17-second captioned reel from the training floor at Freedom Fitness.",
    media: reel("1176191998", "why-always-gym", 17, "A member training on a cable machine"),
  },
  {
    slug: "training-and-food-explained",
    category: "video-editing",
    title: "Training & Food, Explained",
    type: "Reel",
    summary: "A 56-second talking reel on training and food, with animated graphics.",
    media: reel("1176192035", "training-and-food", 56, "A trainer at the gym's reception desk"),
  },
];

/** Each part runs once, in order; a part that has run is remembered in the meta table under its key. */
const PARTS: { key: string; run: (tx: Transaction) => Promise<void> }[] = [
  {
    key: "gym_import",
    run: async (tx) => {
      await addPieces(tx, GYM_WORK);
      await fillSlot(tx, "experience", design("logo", 1200, 800, "Freedom Fitness logo"));
    },
  },
  {
    key: "reels_import",
    run: async (tx) => {
      await addPieces(tx, REELS);
      await fillSlot(tx, "showreel", {
        kind: "video",
        src: "/stills/showreel.mp4",
        poster: "/stills/showreel.webp",
        width: 360,
        height: 640,
        duration: 22,
        alt: "Showreel",
      });
    },
  },
];

const value = async (db: Pick<Client, "execute">, sql: string, args: (string | number)[] = []) =>
  Object.values((await db.execute({ sql, args })).rows[0] ?? {})[0];

/** Only on the site that already shows work for this gym, never on a fresh or demo one. */
export async function importEarlierWork(c: Client): Promise<void> {
  const keys = PARTS.map((p) => `'${p.key}'`).join(", ");
  const pending = `SELECT (SELECT COUNT(*) FROM meta WHERE key IN (${keys})) < ${PARTS.length}
    AND EXISTS (SELECT 1 FROM projects WHERE collab = 1 AND is_sample = 0 AND deleted_at IS NULL AND client LIKE '%Freedom Fitness%')`;
  if (!(await value(c, pending))) return;
  const tx = await c.transaction("write");
  try {
    for (const part of PARTS) {
      // Asked inside the transaction: two servers may start at the same moment.
      if (await value(tx, "SELECT 1 FROM meta WHERE key = ?", [part.key])) continue;
      await part.run(tx);
      await tx.execute({ sql: "INSERT INTO meta (key, value) VALUES (?, datetime('now'))", args: [part.key] });
      console.log(`Added earlier work (${part.key}).`);
    }
    await tx.commit();
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  } finally {
    tx.close();
  }
}

async function addPieces(tx: Transaction, pieces: Piece[]) {
  let order = Number(await value(tx, "SELECT COALESCE(MAX(sort_order), 0) FROM projects"));
  for (const p of pieces) {
    if (await value(tx, "SELECT 1 FROM projects WHERE slug = ? UNION SELECT 1 FROM media WHERE src = ?", [p.slug, p.media.src])) continue;
    const gym = p.gym !== false;
    const res = await tx.execute({
      sql: `INSERT INTO projects (slug, category, title, type, summary, client, collab, published, sort_order, link)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      args: [p.slug, p.category, p.title, p.type, p.summary, gym ? CLIENT : "", gym ? 1 : 0, ++order, p.link ?? ""],
    });
    await addMedia(tx, p.media, Number(res.lastInsertRowid));
  }
}

/** Puts a picture or video in a section (the gym's logo, the showreel), unless one has been chosen already. */
async function fillSlot(tx: Transaction, section: "experience" | "showreel", media: MediaRow) {
  const raw = await value(tx, "SELECT value FROM settings WHERE key = ?", [section]);
  const content = (typeof raw === "string" ? JSON.parse(raw) : { ...DEFAULT_CONTENT[section] }) as { mediaId?: number | null };
  if (content.mediaId) return;
  const id = await addMedia(tx, media, null);
  await tx.execute({
    sql: `INSERT INTO settings (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    args: [section, JSON.stringify({ ...content, mediaId: id })],
  });
}

const MIME = { image: "image/webp", video: "video/mp4", embed: "" };

async function addMedia(tx: Transaction, m: MediaRow, projectId: number | null): Promise<number> {
  const res = await tx.execute({
    sql: `INSERT INTO media (project_id, slot, kind, src, poster, thumb, width, height, duration, mime, alt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [projectId, projectId ? "primary" : "site", m.kind, m.src, m.poster ?? "", m.thumb ?? "", m.width, m.height, m.duration ?? 0, MIME[m.kind], m.alt],
  });
  return Number(res.lastInsertRowid);
}
