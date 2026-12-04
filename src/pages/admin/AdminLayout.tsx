import { createContext, useContext, useEffect } from "react";
import { Outlet } from "react-router";
import { ExternalLink, LogOut } from "lucide-react";
import Link from "@/components/Link";
import { ApertureMark } from "@/components/graphics/Brand";
import { AdminNav, AdminTabBar } from "@/components/admin/AdminNav";
import { logout } from "@/admin/actions";
import { FeedbackHost } from "@/admin/feedback";
import type { AdminMe } from "@/lib/payloads";
import { setUploadTarget } from "@/lib/upload-client";
import { useApi } from "@/lib/useApi";
import "@/styles/admin.css";

/* Who's signed in, plus counts for the sidebar. Every admin page sits inside this. */
const AdminContext = createContext<{ me: AdminMe; refreshMe: () => void } | null>(null);

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used inside AdminLayout");
  return ctx;
}

export function useAdminTitle(title: string) {
  if (typeof document !== "undefined") document.title = `${title} — Admin · Visuals by Addy`;
}

export default function AdminLayout() {
  // A 401 here sends you to sign-in (handled in lib/api).
  const { data: me, reload } = useApi<AdminMe>("/api/admin/me");

  // Keep the new-enquiry count fresh: every minute while visible, and on returning to the tab.
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && reload();
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [reload]);

  if (me) setUploadTarget(me.uploadTo, me.videosTo);

  if (!me) return <div className="admin-root a-loading a-loading--page" aria-busy="true" />;

  return (
    <AdminContext.Provider value={{ me, refreshMe: reload }}>
      <div className="admin-root">
        <a href="#admin-main" className="skip-link">
          Skip to content
        </a>
        <div className="admin">
          <aside className="a-side">
            <Link href="/admin" className="a-brand">
              <ApertureMark className="a-brand-mark" />
              <span>
                Visuals by Addy
                <small>Studio admin</small>
              </span>
            </Link>
            <AdminNav newEnquiries={me.newEnquiries} />
            <div className="a-side-foot">
              <a href="/" target="_blank" rel="noopener" className="a-side-link">
                <ExternalLink /> View website
              </a>
              <button type="button" className="a-side-link" onClick={() => logout()}>
                <LogOut /> Sign out
              </button>
            </div>
          </aside>
          <main className="a-main" id="admin-main">
            <Outlet />
          </main>
        </div>
        <AdminTabBar newEnquiries={me.newEnquiries} />
        <FeedbackHost />
      </div>
    </AdminContext.Provider>
  );
}

/* Shared loading / error states for admin pages. */
export function AdminLoading() {
  return (
    <div className="a-loading" aria-busy="true" aria-label="Loading">
      <span className="a-skel a-skel--title" />
      <span className="a-skel" />
      <span className="a-skel a-skel--short" />
    </div>
  );
}

export function AdminError({ message }: { message: string }) {
  return <p className="a-alert a-alert--error">{message}</p>;
}
