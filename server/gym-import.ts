import type { Client, Transaction } from "@libsql/client";

/*
 * The Freedom Fitness work from the owner's earlier portfolio, brought over once as ordinary
 * gym projects: after that they are edited, hidden or deleted in the admin like any other.
 * The pictures ship with the site (public/freedom-fitness); the videos stay on YouTube and Vimeo.
 */

const DONE = "gym_import";
const DIR = "/freedom-fitness";
const CLIENT = "Freedom Fitness Janakpurdham";

interface Piece {
  slug: string;
  category: "videography" | "graphic-design";
  title: string;
  type: string;
  summary: string;
  link?: string;
  media: { kind: "image" | "embed"; src: string; poster?: string; thumb?: string; width: number; height: number; alt: string };
}

const design = (file: string, width: number, height: number, alt: string): Piece["media"] => ({
  kind: "image",
  src: `${DIR}/${file}.webp`,
  thumb: `${DIR}/${file}-640.webp`,
  width,
  height,
  alt,
});
const youtube = (id: string, alt: string): Piece["media"] => ({
  kind: "embed",
  src: `https://www.youtube-nocookie.com/embed/${id}`,
  poster: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
  width: 1920,
  height: 1080,
  alt,
});
const vimeo = (id: string, still: string, alt: string): Piece["media"] => ({
  kind: "embed",
  src: `https://player.vimeo.com/video/${id}`,
  poster: `${DIR}/${still}.webp`,
  thumb: `${DIR}/${still}-640.webp`,
  width: 1280,
  height: 720,
  alt,
});

const PIECES: Piece[] = [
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

const value = async (db: Pick<Client, "execute">, sql: string, args: (string | number)[] = []) =>
  Object.values((await db.execute({ sql, args })).rows[0] ?? {})[0];

/** Runs once, and only on a site that already shows work for this gym (never on a fresh or demo one). */
export async function importGymWork(c: Client): Promise<void> {
  const state = `SELECT (SELECT COUNT(*) FROM meta WHERE key = '${DONE}') = 0
    AND EXISTS (SELECT 1 FROM projects WHERE collab = 1 AND is_sample = 0 AND deleted_at IS NULL AND client LIKE '%Freedom Fitness%')`;
  if (!(await value(c, state))) return;
  const tx = await c.transaction("write");
  try {
    // Asked again inside the transaction: two servers may start at the same moment.
    if (!(await value(tx, state))) return void (await tx.rollback());
    await addPieces(tx);
    await setLogo(tx);
    await tx.execute({ sql: "INSERT INTO meta (key, value) VALUES (?, datetime('now'))", args: [DONE] });
    await tx.commit();
    console.log("Added the earlier Freedom Fitness work to the gym page.");
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  } finally {
    tx.close();
  }
}

async function addPieces(tx: Transaction) {
  let order = Number(await value(tx, "SELECT COALESCE(MAX(sort_order), 0) FROM projects"));
  for (const p of PIECES) {
    if (await value(tx, "SELECT 1 FROM projects WHERE slug = ? UNION SELECT 1 FROM media WHERE src = ?", [p.slug, p.media.src])) continue;
    const res = await tx.execute({
      sql: `INSERT INTO projects (slug, category, title, type, summary, client, collab, published, sort_order, link)
            VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
      args: [p.slug, p.category, p.title, p.type, p.summary, CLIENT, ++order, p.link ?? ""],
    });
    await addMedia(tx, p.media, Number(res.lastInsertRowid));
  }
}

/** The gym's logo, unless one has been chosen already. */
async function setLogo(tx: Transaction) {
  const raw = await value(tx, "SELECT value FROM settings WHERE key = 'experience'");
  if (typeof raw !== "string") return;
  const experience = JSON.parse(raw) as { mediaId?: number | null };
  if (experience.mediaId) return;
  const id = await addMedia(tx, design("logo", 1200, 800, "Freedom Fitness logo"), null);
  await tx.execute({
    sql: "UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = 'experience'",
    args: [JSON.stringify({ ...experience, mediaId: id })],
  });
}

async function addMedia(tx: Transaction, m: Piece["media"], projectId: number | null): Promise<number> {
  const res = await tx.execute({
    sql: `INSERT INTO media (project_id, slot, kind, src, poster, thumb, width, height, mime, alt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [projectId, projectId ? "primary" : "site", m.kind, m.src, m.poster ?? "", m.thumb ?? "", m.width, m.height, m.kind === "image" ? "image/webp" : "", m.alt],
  });
  return Number(res.lastInsertRowid);
}
