/*
 * Page titles and descriptions, shared by the server (first HTML response) and the
 * browser (after navigation), so search engines see the same words either way.
 * Every title carries the owner's name, so the site ranks for searches of it.
 */

export const SITE_NAME = "Visuals by Addy";

export const pageTitle = (page: string, name: string) => `${page} — ${name}`;

export const workDescription = (name: string) => `Videography, video editing, motion graphics and graphic design projects by ${name}.`;

export const contactDescription = (name: string) =>
  `Start a videography, video editing, motion graphics or graphic design project with ${name}.`;

export const categoryDescription = (label: string, name: string, discipline?: string) => discipline || `${label} projects by ${name}.`;

export const projectDescription = (title: string, label: string, name: string, summary?: string) =>
  summary || `${title} — ${label.toLowerCase()} by ${name}.`;
