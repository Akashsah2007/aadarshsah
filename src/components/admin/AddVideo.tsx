import { useEffect, useId, useState } from "react";
import { Check, ExternalLink, Link2, LoaderCircle, Plus } from "lucide-react";
import Link from "@/components/Link";
import { addVideo, setSectionLink } from "@/admin/actions";
import { linkBody, readLink } from "@/admin/links";
import { CATEGORIES, type CategorySlug } from "@/lib/categories";
import type { VideoInfo } from "@/lib/payloads";

type Place = "work" | "gym" | "showreel";
const PLACES: { id: Place; label: string }[] = [
  { id: "work", label: "My work" },
  { id: "gym", label: "Gym page" },
  { id: "showreel", label: "Showreel" },
];
/** The kinds of work a video can be (a design can't). */
const KINDS = CATEGORIES.filter((c) => c.slug !== "graphic-design");
const LOOKS_LIKE_LINK = /^https?:\/\/[^\s/]+\.[a-z]{2,}\/\S+/i;

/*
 * Paste a link, check the preview, press one button: the video is on the site. Title, picture and
 * shape come with it, so there's nothing to upload and no storage is used.
 */
export function AddVideo({ onAdded }: { onAdded?: () => void }) {
  const id = useId();
  const [url, setUrl] = useState("");
  // The answer for one particular link, so a slow reply to an earlier one is ignored.
  const [found, setFound] = useState<{ url: string; info?: VideoInfo; error?: string } | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [place, setPlace] = useState<Place>("work");
  const [kind, setKind] = useState<CategorySlug>("video-editing");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ title: string; href: string; edit: string } | null>(null);

  const link = url.trim();
  const valid = LOOKS_LIKE_LINK.test(link);
  const current = found?.url === link ? found : null;
  const info = current?.info;

  useEffect(() => {
    if (!valid) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      readLink(link)
        .then((r) => {
          if (!alive) return;
          setFound("video" in r ? { url: link, info: r.video } : { url: link, error: "That's a picture. Open the project it belongs to and paste the link under its pictures." });
        })
        .catch((err) => alive && setFound({ url: link, error: err instanceof Error ? err.message : "Couldn't check that link. Try again." }));
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [link, valid]);

  const name = title ?? info?.title ?? "";
  const taken = place !== "showreel" ? info?.existing : null;
  const problem = error || current?.error || (link && !valid && link.length > 8 ? "That doesn't look like a link. Copy the whole address, starting with https://" : "");

  const reset = () => {
    setUrl("");
    setFound(null);
    setTitle(null);
    setError("");
    setDone(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!info) return;
    setError("");
    setBusy(true);
    if (place === "showreel") {
      const res = await setSectionLink("showreel", linkBody(link, info));
      if (res.ok) setDone({ title: name || "Your showreel", href: "/#showreel", edit: "/admin/content?section=showreel" });
      else setError(res.error ?? "Couldn't add it. Try again.");
    } else {
      const res = await addVideo({ ...linkBody(link, info), title: name, category: kind, gym: place === "gym" });
      if (res.ok) setDone({ title: name, href: res.href!, edit: `/admin/projects/${res.id}` });
      else setError(res.error ?? "Couldn't add it. Try again.");
    }
    setBusy(false);
    onAdded?.();
  };

  return (
    <section className="a-card a-addvideo" id="add-video" aria-labelledby={`${id}-title`}>
      <h2 className="a-card-title" id={`${id}-title`}>
        Add a video
      </h2>
      {done ? (
        <div className="a-addvideo-done" role="status">
          <p>
            <Check aria-hidden="true" /> <strong>{done.title}</strong> is on your site.
          </p>
          <div className="a-addvideo-links">
            <a href={done.href} target="_blank" rel="noopener" className="a-btn a-btn--primary">
              <ExternalLink /> See it
            </a>
            <Link href={done.edit} className="a-btn a-btn--ghost">
              Add details
            </Link>
            <button type="button" className="a-btn a-btn--ghost" onClick={reset}>
              <Plus /> Add another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="a-form">
          <label className={`a-field a-addvideo-url${problem ? " has-error" : ""}`}>
            <span>Link to the video</span>
            <span className="a-addvideo-input">
              {valid && !current ? <LoaderCircle className="spin" aria-hidden="true" /> : <Link2 aria-hidden="true" />}
              <input
                type="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setTitle(null);
                  setError("");
                }}
                placeholder="YouTube, Vimeo or a video file"
                autoComplete="off"
                aria-invalid={!!problem}
              />
            </span>
            {problem && <em role="alert">{problem}</em>}
          </label>

          {info && (
            <div className="a-addvideo-body">
              <span className="a-addvideo-still" style={{ "--r": info.width / info.height } as React.CSSProperties}>
                {info.poster ? <img src={info.poster} alt="" /> : info.kind === "video" ? <video src={`${info.src}#t=0.5`} muted playsInline preload="metadata" /> : <span>No picture yet</span>}
              </span>
              <div className="a-form">
                {info.warning && <p className="a-alert a-alert--error">{info.warning}</p>}
                <Choice legend="Where should it go?" name={`${id}-place`} options={PLACES} value={place} onChange={setPlace} />
                {place !== "showreel" && (
                  <>
                    <label className="a-field">
                      <span>Title</span>
                      <input value={name} onChange={(e) => setTitle(e.target.value)} required maxLength={140} />
                    </label>
                    <Choice
                      legend="What did you do on it?"
                      name={`${id}-kind`}
                      options={KINDS.map((c) => ({ id: c.slug, label: c.label }))}
                      value={kind}
                      onChange={setKind}
                    />
                  </>
                )}
                {taken ? (
                  <p className="a-alert">
                    This video is already on your site, in <Link href={`/admin/projects/${taken.id}`}>{taken.title}</Link>.
                  </p>
                ) : (
                  <button className="a-btn a-btn--primary a-addvideo-go" disabled={busy}>
                    {busy ? <LoaderCircle className="spin" /> : <Check />} {place === "showreel" ? "Use as showreel" : "Add to my site"}
                  </button>
                )}
              </div>
            </div>
          )}
        </form>
      )}
    </section>
  );
}

function Choice<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="a-choice">
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.id}>
          <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
