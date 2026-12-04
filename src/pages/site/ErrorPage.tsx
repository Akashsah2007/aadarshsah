import { isRouteErrorResponse, useRouteError } from "react-router";
import NotFoundPage from "./NotFound";

/* Shown if a page crashes or a route can't be loaded (e.g. after a deploy, an old admin bundle). */
export default function ErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  return (
    <main className="not-found">
      <div className="container not-found-inner">
        <p className="slate">
          <b>SC 500</b>Lost signal
        </p>
        <h1 className="t-display not-found-title">
          Something <span className="text-teal">went wrong.</span>
        </h1>
        <p className="lead">Please reload the page. If it keeps happening, try again in a moment.</p>
        <div className="hero-cta">
          <button type="button" className="btn" onClick={() => location.reload()}>
            Reload
          </button>
          <a href="/" className="btn btn--ghost">
            Back to home
          </a>
        </div>
      </div>
    </main>
  );
}
