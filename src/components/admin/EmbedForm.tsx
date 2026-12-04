import { useRef } from "react";
import { Link2, LoaderCircle } from "lucide-react";
import { useSubmit, type EmbedState } from "@/admin/actions";

/* Paste a YouTube / Vimeo link. Keeps what you typed if the link is rejected. */
export function EmbedForm({
  action,
  compact = false,
}: {
  action: (prev: EmbedState, fd: FormData) => Promise<EmbedState>;
  compact?: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const { state, onSubmit, pending, formProps } = useSubmit<EmbedState & { message?: string }>(
    async (prev, fd) => {
      const result = await action(prev, fd);
      if (result.ok) form.current?.reset();
      return { ...result, message: result.ok ? "Video link added." : result.error };
    },
    {},
    "Video link added."
  );

  return (
    <form ref={form} onSubmit={onSubmit} className={`a-embed${compact ? " a-embed--compact" : ""}`} {...formProps}>
      <p className="a-embed-title">
        <Link2 /> {compact ? "…or use a YouTube / Vimeo link" : "Or link a YouTube / Vimeo video"}
      </p>
      <div className="a-row">
        <label className={`a-field a-field--grow${state.error ? " has-error" : ""}`}>
          <span className="sr-only">Video link</span>
          <input name="url" type="url" placeholder="https://youtu.be/… or https://vimeo.com/…" required aria-invalid={!!state.error} />
        </label>
        <label className="a-field">
          <span className="sr-only">Shape</span>
          <select name="shape" defaultValue="auto">
            <option value="auto">Auto shape</option>
            <option value="landscape">Landscape 16:9</option>
            <option value="portrait">Vertical 9:16</option>
            <option value="square">Square 1:1</option>
            <option value="4:5">Portrait 4:5</option>
          </select>
        </label>
        <button className="a-btn" disabled={pending}>
          {pending && <LoaderCircle className="spin" />} Add link
        </button>
      </div>
      {state.error && (
        <p className="a-field-error" role="alert">
          {state.error}
        </p>
      )}
      {!compact && (
        <small className="a-hint">YouTube Shorts are detected as vertical automatically. Large films are best hosted on YouTube or Vimeo.</small>
      )}
    </form>
  );
}
