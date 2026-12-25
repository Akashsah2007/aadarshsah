import { useId, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import Link from "@/components/Link";
import type { Faq as FaqContent } from "@/lib/content-types";
import { paragraphs } from "@/lib/format";
import { Slate } from "@/components/site/Slate";
import { Accent } from "@/components/site/Accent";

/* Questions and answers, edited in Admin → Site content → FAQ. One answer is open at a time. */
export function Faq({ faq, askHref = "/contact" }: { faq: FaqContent; askHref?: string }) {
  const [open, setOpen] = useState(0);
  const id = useId();
  if (!faq.items.length) return null;

  return (
    <section className="section faq" id="faq" aria-labelledby="faq-title">
      <div className="container faq-grid">
        <header className="faq-head" data-reveal>
          {faq.label && <Slate label={faq.label} />}
          <h2 id="faq-title" className="h-section">
            <Accent text={faq.title} />
          </h2>
          {faq.lede && <p className="body-muted">{faq.lede}</p>}
          <Link href={askHref} className="link-arrow">
            Ask a question <ArrowRight aria-hidden="true" />
          </Link>
        </header>

        <div className="faq-list">
          {faq.items.map((item, i) => {
            const isOpen = open === i;
            return (
              <div key={i} className="faq-item" data-open={isOpen || undefined} data-reveal style={{ "--d": Math.min(i, 5) } as React.CSSProperties}>
                <h3>
                  <button type="button" id={`${id}-q${i}`} aria-expanded={isOpen} aria-controls={`${id}-a${i}`} onClick={() => setOpen(isOpen ? -1 : i)}>
                    <span className="faq-num" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="faq-q">{item.q}</span>
                    <span className="faq-icon" aria-hidden="true">
                      <Plus />
                    </span>
                  </button>
                </h3>
                <div className="faq-panel" id={`${id}-a${i}`} role="region" aria-labelledby={`${id}-q${i}`} inert={!isOpen}>
                  <div className="faq-answer">
                    {paragraphs(item.a).map((p, j) => (
                      <p key={j}>{p}</p>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
