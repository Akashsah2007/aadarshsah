import { useEffect, useRef, useState } from "react";
import { History, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { confirmDialog, toast } from "@/admin/feedback";
import { formatDateTime } from "@/lib/format";

/* Earlier saved versions of one content section, with one-click restore. */
export function HistoryMenu({ section, label, onRestored }: { section: string; label: string; onRestored: () => void }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<{ id: number; savedAt: string }[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    api<{ items: { id: number; savedAt: string }[] }>(`/api/admin/content/${section}/history`)
      .then((r) => alive && setItems(r.items))
      .catch(() => alive && setItems([]));
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      alive = false;
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open, section]);

  const restore = async (id: number, savedAt: string) => {
    setOpen(false);
    const ok = await confirmDialog({
      title: `Restore ${label.toLowerCase()} from ${formatDateTime(savedAt)}?`,
      message: "The text goes back to that version. Your current pictures and videos stay, and today's version is kept in history.",
      confirmLabel: "Restore",
    });
    if (!ok) return;
    try {
      await api(`/api/admin/content/${section}/revert`, { body: { id } });
      toast(`${label} restored — live on the site now.`);
      onRestored();
    } catch {
      toast("Couldn't restore that version.", "error");
    }
  };

  return (
    <div className="a-history" ref={ref}>
      <button type="button" className="a-btn a-btn--ghost a-btn--sm" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <History /> History
      </button>
      {open && (
        <div className="a-history-menu" role="menu">
          {items === null ? (
            <p className="a-hint">Loading…</p>
          ) : items.length === 0 ? (
            <p className="a-hint">No earlier versions yet — they appear here each time you save.</p>
          ) : (
            items.map((v, i) => (
              <button key={v.id} type="button" role="menuitem" onClick={() => restore(v.id, v.savedAt)}>
                <RotateCcw />
                <span>
                  {formatDateTime(v.savedAt)}
                  {i === 0 && <small>the version before your last save</small>}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
