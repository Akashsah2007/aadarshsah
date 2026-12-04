import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { ExternalLink, FileText, FolderOpen, Inbox, LayoutDashboard, LogOut, MoreHorizontal, Settings } from "lucide-react";
import Link from "@/components/Link";
import { logout } from "@/admin/actions";

const ITEMS = [
  { href: "/admin", label: "Dashboard", short: "Home", icon: LayoutDashboard, exact: true },
  { href: "/admin/projects", label: "Projects", short: "Projects", icon: FolderOpen },
  { href: "/admin/enquiries", label: "Enquiries", short: "Inbox", icon: Inbox },
  { href: "/admin/content", label: "Site content", short: "Content", icon: FileText },
  { href: "/admin/settings", label: "Settings", short: "Settings", icon: Settings },
];

const isActive = (pathname: string, href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));

/* Sidebar navigation (tablet and desktop). */
export function AdminNav({ newEnquiries }: { newEnquiries: number }) {
  const pathname = useLocation().pathname;
  return (
    <nav className="a-nav" aria-label="Admin">
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = isActive(pathname, href, exact);
        return (
          <Link key={href} href={href} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
            <Icon />
            <span>{label}</span>
            {href === "/admin/enquiries" && newEnquiries > 0 && (
              <b className="a-count" aria-label={`${newEnquiries} new`}>
                {newEnquiries}
              </b>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/* Phone navigation: four labelled tabs within thumb reach, the rest under "More". */
export function AdminTabBar({ newEnquiries }: { newEnquiries: number }) {
  const pathname = useLocation().pathname;
  const [open, setOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const moreActive = isActive(pathname, "/admin/settings");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (!sheetRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <nav className="a-tabbar" aria-label="Admin">
      {ITEMS.slice(0, 4).map(({ href, short, icon: Icon, exact }) => {
        const active = isActive(pathname, href, exact);
        return (
          <Link key={href} href={href} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
            <span className="a-tab-icon">
              <Icon />
              {href === "/admin/enquiries" && newEnquiries > 0 && <b className="a-count">{newEnquiries}</b>}
            </span>
            {short}
          </Link>
        );
      })}
      <div className="a-tab-more" ref={sheetRef}>
        <button
          type="button"
          className={moreActive ? "is-active" : undefined}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="a-tab-icon">
            <MoreHorizontal />
          </span>
          More
        </button>
        {open && (
          <div className="a-sheet" role="menu">
            <Link href="/admin/settings" role="menuitem" onClick={() => setOpen(false)}>
              <Settings /> Settings
            </Link>
            <a href="/" target="_blank" rel="noopener" role="menuitem" onClick={() => setOpen(false)}>
              <ExternalLink /> View website
            </a>
            <button type="button" role="menuitem" onClick={() => logout()}>
              <LogOut /> Sign out
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
