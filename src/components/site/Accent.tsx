/* Renders "Creative *expertise*" with the starred words in the accent colour. */
export function Accent({ text }: { text: string }) {
  const parts = text.split("*");
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <span key={i} className="text-teal">
            {p}
          </span>
        ) : (
          p
        )
      )}
    </>
  );
}

/** Plain text version (for metadata, aria labels). */
export function plain(text: string): string {
  return text.replace(/\*/g, "");
}
