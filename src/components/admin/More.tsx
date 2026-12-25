import { ChevronDown } from "lucide-react";

/* Folded-away fields: they're still saved with the form, and open by themselves if one needs fixing. */
export function More({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <details className="a-more" onInvalidCapture={(e) => (e.currentTarget.open = true)}>
      <summary>
        <span>
          {title}
          {note && <small>{note}</small>}
        </span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <div className="a-more-body">{children}</div>
    </details>
  );
}
