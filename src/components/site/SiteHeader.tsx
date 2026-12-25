import Link from "@/components/Link";
import { useLocation } from "react-router";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { ApertureMark, Wordmark } from "@/components/graphics/Brand";
import { DisciplineGlyph } from "@/components/graphics/Motifs";
import { CATEGORIES, disciplineName } from "@/lib/categories";
import { GYM_PATH } from "@/lib/gym";
import type { SiteContent } from "@/lib/content-types";
import { ed } from "@/lib/edit";
import { T } from "@/components/site/T";

/* Which section of the home page is on screen, so the menu can point at it. */
function useCurrentSection(pathname: string): string {
  const [current, setCurrent] = useState({ pathname, id: "" });
  useEffect(() => {
    if (pathname !== "/") return;
    const sections = document.querySelectorAll("main > section");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent({ pathname, id: e.target.id });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sections.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);
  return current.pathname === pathname ? current.id : "";
}

export function SiteHeader({ content }: { content: SiteContent }) {
  const { copy, services } = content;
  const { email } = content.contact;
  const pathname = useLocation().pathname;
  const section = useCurrentSection(pathname);
  const nav = [
    { href: "/#expertise", label: copy.navExpertise, at: "copy.navExpertise" },
    { href: GYM_PATH, label: content.experience.navLabel, at: "experience.navLabel" },
    { href: "/#about", label: copy.navAbout, at: "copy.navAbout" },
    ...(content.faq.items.length > 0 ? [{ href: "/#faq", label: copy.navFaq, at: "copy.navFaq" }] : []),
    { href: "/contact", label: copy.navContact, at: "copy.navContact" },
  ];
  const inSection = nav.some((item) => item.href === `/#${section}`);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);

  // Close the menu whenever the route changes.
  if (open && openedAt !== pathname) {
    setOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.documentElement.classList.add("menu-open");
    window.addEventListener("keydown", onKey);
    // Keep keyboard and screen-reader focus inside the open menu.
    const behind = [...document.querySelectorAll<HTMLElement>("#main, main, .site-footer")];
    behind.forEach((el) => (el.inert = true));
    return () => {
      document.documentElement.classList.remove("menu-open");
      window.removeEventListener("keydown", onKey);
      behind.forEach((el) => (el.inert = false));
    };
  }, [open]);

  const workActive = pathname.startsWith("/work");
  const homeActive = pathname === "/" && !inSection;

  return (
    <>
      <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
        <div className="container header-inner">
          <Link href="/" className="brand" aria-label="Visuals by Addy — home">
            <ApertureMark className="brand-mark" />
            <Wordmark className="brand-word" />
          </Link>

          <nav className="main-nav" aria-label="Main">
            <ul>
              <li>
                <Link href="/" className={homeActive ? "is-active" : undefined} aria-current={pathname === "/" ? "page" : undefined} {...ed("copy.navHome")}>
                  {copy.navHome}
                </Link>
              </li>
              <li className="has-menu">
                <Link href="/work" className={workActive ? "is-active" : undefined} aria-current={workActive ? "page" : undefined}>
                  <T k="copy.navWork">{copy.navWork}</T> <ChevronDown aria-hidden="true" />
                </Link>
                <div className="nav-menu">
                  <ul>
                    {CATEGORIES.map((c) => (
                      <li key={c.slug}>
                        <Link href={`/work/${c.slug}`}>
                          <DisciplineGlyph slug={c.slug} />
                          <span {...ed(`services.disciplines.${c.slug}.title`)}>{disciplineName(services, c.slug)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
              {nav.map((item) => {
                const isPage = item.href === pathname;
                const active = isPage || item.href === `/#${section}`;
                return (
                  <li key={item.href}>
                    <Link href={item.href} className={active ? "is-active" : undefined} aria-current={isPage ? "page" : active ? "location" : undefined} {...ed(item.at)}>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="header-actions">
            <Link href="/contact" className="btn btn--sm header-cta" {...ed("copy.navCta")}>
              {copy.navCta}
            </Link>
            <button
              type="button"
              className="menu-toggle"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => {
                setOpenedAt(pathname);
                setOpen((v) => !v);
              }}
            >
              <span className="menu-toggle-lines" aria-hidden="true" />
              <span className="menu-toggle-label">{open ? copy.menuClose : copy.menuOpen}</span>
            </button>
          </div>
        </div>
      </header>

      <div id="mobile-menu" className={`mobile-menu on-teal${open ? " is-open" : ""}`} hidden={!open}>
        <div className="container mobile-menu-inner">
          <nav aria-label="Mobile">
            <ol className="mobile-nav">
              <li>
                <Link href="/" onClick={() => setOpen(false)} {...ed("copy.navHome")}>
                  {copy.navHome}
                </Link>
              </li>
              <li>
                <Link href="/work" {...ed("copy.navWork")}>
                  {copy.navWork}
                </Link>
                <ul className="mobile-sub">
                  {CATEGORIES.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/work/${c.slug}`} {...ed(`services.disciplines.${c.slug}.title`)}>{disciplineName(services, c.slug)}</Link>
                    </li>
                  ))}
                </ul>
              </li>
              {nav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={() => setOpen(false)} {...ed(item.at)}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <div className="mobile-menu-foot">
            {email && (
              <a href={`mailto:${email}`} className="mobile-email" {...ed("contact.email")}>
                {email}
              </a>
            )}
            <Link href="/contact" className="btn btn--paper" onClick={() => setOpen(false)}>
              <T k="copy.navCta">{copy.navCta}</T> <ArrowRight />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
