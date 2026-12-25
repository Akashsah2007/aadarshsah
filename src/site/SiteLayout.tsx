import { lazy, Suspense } from "react";
import { Outlet } from "react-router";
import { EDITING } from "@/lib/edit";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { RevealObserver } from "@/components/site/RevealObserver";
import { ShapeDefs } from "@/components/graphics/Shapes";
import { SiteDataProvider, useSite } from "./SiteData";

/* Only loaded inside the admin's visual editor. */
const EditLayer = lazy(() => import("./EditLayer"));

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
      <SiteHeader content={content} />
      <main id="main">
        <Outlet />
      </main>
      <SiteFooter content={content} />
      <RevealObserver />
      {EDITING && (
        <Suspense fallback={null}>
          <EditLayer />
        </Suspense>
      )}
    </>
  );
}
