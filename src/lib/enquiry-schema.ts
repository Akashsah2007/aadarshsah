/* Shared between the form (client) and the action (server). */

export const SERVICE_OPTIONS = [
  { value: "videography", label: "Videography" },
  { value: "video-editing", label: "Video Editing" },
  { value: "motion-graphics", label: "Motion Graphics" },
  { value: "graphic-design", label: "Graphic Design" },
  { value: "multiple", label: "More than one" },
  { value: "not-sure", label: "Not sure yet" },
] as const;

export type EnquiryField =
  | "name"
  | "email"
  | "phone"
  | "company"
  | "service"
  | "budget"
  | "deadline"
  | "description"
  | "reference";

export const ENQUIRY_FIELDS: EnquiryField[] = [
  "name",
  "email",
  "phone",
  "company",
  "service",
  "budget",
  "deadline",
  "description",
  "reference",
];

export type EnquiryState =
  | { status: "idle" }
  | { status: "error"; message: string; errors: Partial<Record<EnquiryField, string>>; values: Partial<Record<EnquiryField, string>> }
  | { status: "success"; ref: string; name: string };

export function serviceLabel(value: string): string {
  return SERVICE_OPTIONS.find((o) => o.value === value)?.label ?? value;
}
