import { Link as RouterLink, useLocation, type LinkProps } from "react-router";

/*
 * Internal link. Accepts `href` like a plain anchor, navigates without a page
 * reload (with a short cross-fade where the browser supports view transitions),
 * and smooth-scrolls when it points at a section on the current page.
 */
type Props = Omit<LinkProps, "to"> & { href: string; prefetch?: boolean };

export default function Link({ href, prefetch: _prefetch, onClick, viewTransition, ...rest }: Props) {
  const location = useLocation();
  void _prefetch;
  const samePageHash = href.includes("#") && (href.split("#")[0] || location.pathname) === location.pathname;
  return (
    <RouterLink
      to={href}
      viewTransition={viewTransition ?? !samePageHash}
      onClick={(e) => {
        onClick?.(e);
        const [pathPart, hash] = href.split("#");
        if (!hash || e.defaultPrevented) return;
        if ((pathPart || location.pathname) === location.pathname) {
          const el = document.getElementById(hash);
          if (el) {
            e.preventDefault();
            el.scrollIntoView({ behavior: "smooth" });
            history.replaceState(null, "", `#${hash}`);
          }
        }
      }}
      {...rest}
    />
  );
}
