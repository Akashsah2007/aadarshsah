import Link from "@/components/Link";
import { useLocation } from "react-router";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, House } from "lucide-react";
import { ApertureMark, Wordmark } from "@/components/graphics/Brand";
import { DisciplineGlyph } from "@/components/graphics/Motifs";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import { CATEGORIES } from "@/lib/categories";
import { GYM_PATH } from "@/lib/gym";
import { SOCIAL_LABELS, type Social } from "@/lib/content-types";
import { handleFromUrl } from "@/lib/format";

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

export function SiteHeader({
  socials,
  email,
  tagline,
  gymLabel,
  hasFaq,
}: {
  socials: Social[];
  email: string;
  tagline: string;
  gymLabel: string;
  hasFaq: boolean;
}) {
  const pathname = useLocation().pathname;
  const section = useCurrentSection(pathname);
  const nav = [
    { href: "/#expertise", label: "Expertise" },
    { href: GYM_PATH, label: gymLabel },
    { href: "/#about", label: "About" },
    ...(hasFaq ? [{ href: "/#faq", label: "FAQ" }] : []),
    { href: "/contact", label: "Contact" },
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
                <Link href="/" className={`nav-home${homeActive ? " is-active" : ""}`} aria-current={pathname === "/" ? "page" : undefined}>
                  <House aria-hidden="true" /> Home
                </Link>
              </li>
              <li className="has-menu">
                <Link href="/work" className={workActive ? "is-active" : undefined} aria-current={workActive ? "page" : undefined}>
                  Work <ChevronDown aria-hidden="true" />
                </Link>
                <div className="nav-menu">
                  <ul>
                    {CATEGORIES.map((c) => (
                      <li key={c.slug}>
                        <Link href={`/work/${c.slug}`}>
                          <DisciplineGlyph slug={c.slug} />
                          <span>
                            <small>{c.index}</small>
                            {c.label}
                          </span>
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
                    <Link href={item.href} className={active ? "is-active" : undefined} aria-current={isPage ? "page" : active ? "location" : undefined}>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="header-actions">
            <Link href="/contact" className="btn btn--sm header-cta">
              Start a project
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
              <span className="menu-toggle-label">{open ? "Close" : "Menu"}</span>
            </button>
          </div>
        </div>
      </header>

      <div id="mobile-menu" className={`mobile-menu on-teal${open ? " is-open" : ""}`} hidden={!open}>
        <div className="container mobile-menu-inner">
          <nav aria-label="Mobile">
            <ol className="mobile-nav">
              <li>
                <Link href="/" onClick={() => setOpen(false)}>
                  <small>01</small>Home
                </Link>
              </li>
              <li>
                <Link href="/work">
                  <small>02</small>Work
                </Link>
                <ul className="mobile-sub">
                  {CATEGORIES.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/work/${c.slug}`}>{c.label}</Link>
                    </li>
                  ))}
                </ul>
              </li>
              {nav.map((item, i) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={() => setOpen(false)}>
                    <small>{String(i + 3).padStart(2, "0")}</small>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <div className="mobile-menu-foot">
            <p className="mobile-tagline">{tagline}</p>
            {email && (
              <a href={`mailto:${email}`} className="mobile-email">
                {email}
              </a>
            )}
            <ul className="social-row">
              {socials
                .filter((s) => s.url)
                .map((s) => (
                  <li key={s.platform}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${SOCIAL_LABELS[s.platform]} ${handleFromUrl(s.url)}`} className="social-handle">
                      <SocialIcon platform={s.platform} />
                      <span>{handleFromUrl(s.url)}</span>
                    </a>
                  </li>
                ))}
            </ul>
            <Link href="/contact" className="btn btn--paper" onClick={() => setOpen(false)}>
              Start a project <ArrowRight />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
