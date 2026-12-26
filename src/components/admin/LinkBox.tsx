import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { linkBody, readLink, type LinkBody } from "@/admin/links";
import type { VideoInfo } from "@/lib/payloads";

export type AttachLink = (link: LinkBody, video: VideoInfo) => Promise<{ ok?: boolean; error?: string }>;

const PLAYER = /^https?:\/\/([a-z-]+\.)*(youtube\.com|youtu\.be|vimeo\.com)\//i;

/*
 * Paste a link instead of uploading. A picture is copied onto the site like an upload; a video plays from
 * where it is. Not a <form>, because some upload boxes sit inside one. What you pasted stays if it fails.
 */
export function LinkBox({ onPicture, onVideo }: { onPicture: (file: File) => void; onVideo?: AttachLink }) {
  const [url, setUrl] = useState("");
  const [shape, setShape] = useState("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const link = url.trim();

  const add = async () => {
    if (!link || busy) return;
    setBusy(true);
    setError("");
    try {
      const found = await readLink(link);
      if ("picture" in found) onPicture(found.picture);
      else if (!onVideo) throw new Error("This spot takes a photo, so paste a link to a picture.");
      else {
        const res = await onVideo(linkBody(link, found.video, shape), found.video);
        if (!res.ok) throw new Error(res.error ?? "Couldn't add it. Try again.");
      }
      setUrl("");
      setShape("auto");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't add it. Try again.");
    }
    setBusy(false);
  };

  return (
    <div className="a-linkbox" data-clean>
      <label className={`a-field${error ? " has-error" : ""}`}>
        <span>Or paste a link</span>
        <input
          type="url"
          value={url}
          placeholder={onVideo ? "Picture, YouTube, Vimeo or video file" : "Link to a picture"}
          autoComplete="off"
          aria-invalid={!!error}
          onChange={(e) => {
            setUrl(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            void add();
          }}
        />
      </label>
      {onVideo && PLAYER.test(link) && (
        <label className="a-field">
          <span>Shape</span>
          <select value={shape} onChange={(e) => setShape(e.target.value)}>
            <option value="auto">Automatic</option>
            <option value="landscape">Landscape 16:9</option>
            <option value="portrait">Vertical 9:16</option>
            <option value="square">Square 1:1</option>
            <option value="4:5">Portrait 4:5</option>
          </select>
        </label>
      )}
      <button type="button" className="a-btn" onClick={() => void add()} disabled={busy || !link}>
        {busy && <LoaderCircle className="spin" />} Add
      </button>
      {error && (
        <em className="a-field-error" role="alert">
          {error}
        </em>
      )}
    </div>
  );
}
