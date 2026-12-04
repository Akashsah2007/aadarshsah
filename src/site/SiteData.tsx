import { createContext, useContext, useEffect } from "react";
import type { SitePayload } from "@/lib/payloads";
import { useApi } from "@/lib/useApi";
import { pageTitle } from "@/lib/seo";

/*
 * The public site's content. On first load it comes embedded in the HTML
 * (window.__BOOT__); if you arrive from the admin it's fetched from /api/site.
 */
const SiteDataContext = createContext<SitePayload | null>(null);

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const boot = typeof window !== "undefined" ? window.__BOOT__ : undefined;
  const { data } = useApi<SitePayload>(boot ? null : "/api/site");
  const site = boot ?? data;
  if (!site) return <div className="boot-loading" aria-busy="true" />;
  return <SiteDataContext.Provider value={site}>{children}</SiteDataContext.Provider>;
}

export function useSite(): SitePayload {
  const site = useContext(SiteDataContext);
  if (!site) throw new Error("useSite must be used inside SiteDataProvider");
  return site;
}

/** A page's title as "Page — Owner name" (the same wording the server sends), plus its description. */
export function usePageMeta(page: string, description?: string) {
  const { content } = useSite();
  useDocumentMeta(pageTitle(page, content.profile.name), description);
}

/** Sets the tab title and meta description while a page is shown. */
export function useDocumentMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title;
    if (description === undefined) return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = description;
  }, [title, description]);
}
