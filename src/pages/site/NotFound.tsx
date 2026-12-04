import { ArrowRight } from "lucide-react";
import Link from "@/components/Link";
import { useDocumentMeta } from "@/site/SiteData";

/* Standalone 404, or `embedded` inside the site layout (unknown project or discipline). */
export default function NotFoundPage({ embedded = false }: { embedded?: boolean }) {
  useDocumentMeta("Page not found");
  const Wrapper = embedded ? "div" : "main";
  return (
    <Wrapper className={`not-found${embedded ? " not-found--embedded" : ""}`}>
      <div className="container not-found-inner">
        <div className="not-found-copy">
          <p className="slate">
            <b>SC 404</b>Missing scene
          </p>
          <h1 className="t-display not-found-title">
            Cut <span className="text-teal">from the edit.</span>
          </h1>
          <p className="lead">This frame didn&apos;t make the final cut — the page may have moved or never existed.</p>
          <div className="hero-cta">
            <Link href="/" className="btn">
              Back to home <ArrowRight />
            </Link>
            <Link href="/work" className="btn btn--ghost">
              See the work
            </Link>
          </div>
        </div>
        {/* A strip of film with one frame cut out. */}
        <svg className="not-found-strip" viewBox="0 0 220 420" aria-hidden="true">
          <rect x="0" y="0" width="220" height="420" rx="6" fill="var(--teal)" />
          {Array.from({ length: 14 }, (_, i) => (
            <g key={i} fill="var(--paper)" opacity=".85">
              <rect x="10" y={12 + i * 29} width="12" height="16" rx="2" />
              <rect x="198" y={12 + i * 29} width="12" height="16" rx="2" />
            </g>
          ))}
          <rect x="36" y="16" width="148" height="112" fill="var(--teal-deep)" stroke="var(--champagne)" strokeOpacity=".4" />
          <rect x="36" y="292" width="148" height="112" fill="var(--teal-deep)" stroke="var(--champagne)" strokeOpacity=".4" />
          <path d="M60 104l26-30 18 18 22-28 34 40z" fill="var(--patina)" opacity=".8" />
          <circle cx="150" cy="44" r="9" fill="var(--champagne)" opacity=".8" />
          <path d="M60 380l30-36 20 20 24-30 30 46z" fill="var(--patina)" opacity=".8" />
          <rect x="36" y="154" width="148" height="112" fill="var(--paper)" stroke="var(--brass)" strokeDasharray="5 5" />
          <text x="110" y="206" textAnchor="middle" fontFamily="var(--font-display)" fontSize="28" fill="var(--teal)">
            404
          </text>
          <text x="110" y="232" textAnchor="middle" fontFamily="var(--font-body)" fontSize="9" letterSpacing="2" fill="var(--brass-ink)">
            FRAME MISSING
          </text>
          <path d="M28 146h164M28 274h164" stroke="var(--brass)" strokeWidth="1.5" strokeDasharray="2 4" />
        </svg>
      </div>
    </Wrapper>
  );
}
