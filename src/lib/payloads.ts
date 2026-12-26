import type { CategorySlug } from "./categories";
import type { ProjectCardData } from "./cards";
import type { SiteContent } from "./content-types";
import type { Enquiry, EnquiryStatus, Media, MediaLite, Project, ProjectWithMedia } from "./types";

/* JSON shapes exchanged between the Express API and the React app. */

/** Everything the public site needs; embedded in the HTML on first load. */
export interface SitePayload {
  content: SiteContent;
  counts: Record<string, number>;
  slots: {
    hero: MediaLite | null;
    about: MediaLite | null;
    experience: MediaLite | null;
    /** Proof-of-work letter for the collaboration. */
    letter: MediaLite | null;
    certificate: MediaLite | null;
    contact: MediaLite | null;
    showreel: MediaLite | null;
    disciplines: Partial<Record<CategorySlug, MediaLite | null>>;
  };
  projects: ProjectCardData[];
  /** The project itself, when the page first opened was a project's own. */
  project?: ProjectPayload;
}

export interface ProjectPayload {
  project: ProjectWithMedia;
  prev: ProjectCardData | null;
  next: ProjectCardData | null;
  /** True when an unpublished project is shown to a signed-in admin. */
  draft: boolean;
}

/** Where uploads go right now, and the largest file each place takes (null = the site's own limit). */
export interface UploadPlan {
  /** Photos: this server, or straight to Vercel Blob or Cloudinary. */
  uploadTo: "server" | "blob" | "cloudinary";
  /** Videos go straight to Cloudinary when it works; otherwise the same place as photos. */
  videosTo: "cloudinary" | null;
  maxPhoto: number | null;
  maxVideo: number | null;
}

export interface StoragePayload extends UploadPlan {
  used: number;
  cap: number;
}

export interface AdminMe extends UploadPlan {
  ok: true;
  name: string;
  newEnquiries: number;
  maxUploadMb: number;
}

/** Uploads whose files can't be loaded, with where in the admin to replace each one. */
export interface MediaHealthPayload {
  checked: number;
  missing: { id: number; kind: string; label: string; href: string }[];
}

export interface DashboardPayload {
  name: string;
  published: number;
  total: number;
  collab: number;
  counts: Record<EnquiryStatus | "all", number>;
  recent: Enquiry[];
  /** Enquiry notification emails that couldn't be sent in the last week. */
  failedEmails: number;
  samples: number;
  checklist: { done: boolean; label: string; href: string }[];
}

export interface EnquiriesPayload {
  items: Enquiry[];
  counts: Record<EnquiryStatus | "all", number>;
}

export interface AdminContentPayload {
  content: SiteContent;
  /** Current media in each section slot, keyed by target ("profile", "discipline:videography"…). */
  slots: Record<string, Media | null>;
  maxUploadMb: number;
}

export interface SettingsPayload {
  provider: "resend" | "smtp" | null;
  /** Where the active email settings come from: environment variables win over the admin form. */
  mailSource: "env" | "admin" | null;
  /** The form's saved values (secrets are never sent back, only whether one is stored). */
  mailForm: {
    provider: "smtp" | "resend";
    host: string;
    port: number;
    user: string;
    from: string;
    to: string;
    hasPassword: boolean;
    hasResendKey: boolean;
  };
  smtpHost: string;
  recipient: string;
  dataDir: string;
  files: number;
  bytes: number;
  maxUploadBytes: number;
  /** Automatic daily copies of the database (DATA_DIR/snapshots, last 7 kept). */
  snapshots: { count: number; latest: string | null };
  samples: number;
}

export type AdminProject = Project;

/** Everything the visual editor starts from: the site as visitors get it, and what's in each picture slot. */
export interface EditorPayload {
  site: SitePayload;
  slots: Record<string, Media | null>;
}

/** What a pasted video link points to. (A link to a picture answers with the picture itself.) */
export interface VideoInfo {
  /** A YouTube or Vimeo player, or a video file played from where it is. */
  kind: "embed" | "video";
  /** The player's or file's address. */
  src: string;
  title: string;
  poster: string;
  width: number;
  height: number;
  warning: string;
  /** The project already showing it, if any. */
  duration: number;
  existing: { id: number; title: string } | null;
}

export interface FormResult {
  ok?: boolean;
  message?: string;
  error?: string;
  errors?: Record<string, string>;
  id?: number;
}
