import type { Experience } from "./content-types";

/* The gym collaboration has a page of its own, apart from the main portfolio. */
export const GYM_PATH = "/gym";

export const gymName = (e: Pick<Experience, "organisation">) => e.organisation.trim() || "Gym collaboration";

export const gymDescription = (e: Pick<Experience, "organisation" | "description" | "title">, owner: string) =>
  e.description.trim() || e.title.trim() || `Work by ${owner} for ${gymName(e)}.`;

/**
 * How long it lasted, from the free-text dates, or the number of months when no dates are set.
 * Dates typed like "Aug-17-2025 To Oct-5-2026" are tidied; anything else is shown as written.
 */
export function gymPeriod(e: Pick<Experience, "period" | "months">): string {
  const typed = e.period.trim();
  if (!typed) return gymMonths(e.months);
  return typed.replace(/\b([A-Z][a-z]{2,8})-(\d{1,2})-(\d{4})\b/g, "$1 $2, $3").replace(/(\d{4})\s+to\s+(?=[A-Z])/i, "$1 – ");
}

export const gymMonths = (months: number) => (months > 0 ? `${months} month${months === 1 ? "" : "s"}` : "");
