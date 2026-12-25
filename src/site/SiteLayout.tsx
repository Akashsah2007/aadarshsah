import { Outlet } from "react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { RevealObserver } from "@/components/site/RevealObserver";
import { ShapeDefs } from "@/components/graphics/Shapes";
import { SiteDataProvider, useSite } from "./SiteData";

export function SiteLayout() {
  return (
    <SiteDataProvider>
      <SiteChrome />
    </SiteDataProvider>
  );
}

function SiteChrome() {
  const { content } = useSite();
  return (
    <>
      <ShapeDefs />
      <span id="top" />
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader socials={content.contact.socials} email={content.contact.email} tagline={content.profile.tagline} gymLabel={content.experience.navLabel} hasFaq={content.faq.items.length > 0} />
      <main id="main">
        <Outlet />
      </main>
      <SiteFooter content={content} />
      <RevealObserver />
    </>
  );
}
