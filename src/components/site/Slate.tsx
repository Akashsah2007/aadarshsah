/* Plain section label, e.g. "Selected work" — the small accent-coloured eyebrow above a heading. */
export function Slate({ label }: { label: string }) {
  return <p className="slate">{label}</p>;
}
