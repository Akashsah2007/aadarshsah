import { useEffect } from "react";
import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { ApertureMark } from "@/components/graphics/Brand";
import { LoginForm } from "@/components/admin/LoginForm";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import "@/styles/admin.css";

export default function LoginPage() {
  const [params] = useSearchParams();
  const { data } = useApi<{ configured: boolean }>("/api/admin/configured");

  useEffect(() => {
    document.title = "Sign in — Admin · Visuals by Addy";
    // Already signed in? Go straight to the dashboard.
    api("/api/admin/me")
      .then(() => location.replace("/admin"))
      .catch(() => {});
  }, []);

  return (
    <div className="admin-root">
      <main className="login">
        <div className="login-card">
          <div className="clapper" aria-hidden="true" />
          <div className="login-brand">
            <ApertureMark className="login-mark" />
            <div>
              <p className="login-title">Visuals by Addy</p>
              <p className="login-sub">Studio admin</p>
            </div>
          </div>
          {data && !data.configured ? (
            <div className="a-alert">
              <strong>Admin isn&apos;t set up yet.</strong> Add <code>ADMIN_USERNAME</code> and <code>ADMIN_PASSWORD</code> to your
              environment (for example in <code>.env.local</code>), then restart the server.
            </div>
          ) : (
            <LoginForm next={params.get("next") ?? ""} />
          )}
        </div>
        <Link href="/" className="login-back">
          ← Back to the website
        </Link>
      </main>
    </div>
  );
}
