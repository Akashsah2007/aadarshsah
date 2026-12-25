import { ed, EDITING } from "@/lib/edit";

/* A text that shares its element with an icon or other text. Plain text for visitors; in the visual editor, something to click and type on. */
export function T({ k, children }: { k: string; children: React.ReactNode }) {
  return EDITING ? <span {...ed(k)}>{children}</span> : children;
}
