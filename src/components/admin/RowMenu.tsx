import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";

export interface MenuItem {
  label: string;
  icon: React.ReactNode;
  run?: () => void;
  /** Opens a page in a new tab instead of running something. */
  href?: string;
  danger?: boolean;
}

/* The less-used actions of a list row. Fixed to the screen, so a scrolling table can't cut it off. */
export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [at, setAt] = useState<{ right: number; top?: number; bottom?: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!at) return;
    const close = () => setAt(null);
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [at]);

  return (
    <div className="a-rowmenu" ref={ref}>
      <button
        type="button"
        className="a-icon-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={!!at}
        onClick={(e) => {
          if (at) return setAt(null);
          const r = e.currentTarget.getBoundingClientRect();
          const right = Math.max(8, document.documentElement.clientWidth - r.right);
          const room = items.length * 44 + 24;
          setAt(r.bottom + room > window.innerHeight ? { right, bottom: window.innerHeight - r.top + 6 } : { right, top: r.bottom + 6 });
        }}
      >
        <MoreHorizontal />
      </button>
      {at && (
        <div className="a-rowmenu-list" role="menu" style={at}>
          {items.map((i) =>
            i.href ? (
              <a key={i.label} role="menuitem" href={i.href} target="_blank" rel="noopener" onClick={() => setAt(null)}>
                {i.icon} {i.label}
              </a>
            ) : (
              <button
                key={i.label}
                type="button"
                role="menuitem"
                className={i.danger ? "is-danger" : undefined}
                onClick={() => {
                  setAt(null);
                  i.run?.();
                }}
              >
                {i.icon} {i.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
