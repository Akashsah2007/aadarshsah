import { useId, useState } from "react";
import { Plus } from "lucide-react";
import type { Faq as FaqContent } from "@/lib/content-types";
import { paragraphs } from "@/lib/format";
import { Accent } from "@/components/site/Accent";
import { ed, itemMark } from "@/lib/edit";

/* Questions and answers, edited in Admin → Edit site → Questions. One answer is open at a time. */
export function Faq({ faq }: { faq: FaqContent }) {
  const [open, setOpen] = useState(0);
  const id = useId();
  if (!faq.items.length) return null;

  return (
    <section className="section faq" id="faq" aria-labelledby="faq-title">
      <div className="container faq-grid">
        <header className="faq-head" data-reveal>
          <h2 id="faq-title" className="h-section" {...ed("faq.title")}>
            <Accent text={faq.title} />
          </h2>
        </header>

        <div className="faq-list">
          {faq.items.map((item, i) => {
            const isOpen = open === i;
            return (
              <div key={i} className="faq-item" data-open={isOpen || undefined} data-reveal style={{ "--d": Math.min(i, 5) } as React.CSSProperties} {...itemMark("faq.items", i)}>
                <h3>
                  <button type="button" id={`${id}-q${i}`} aria-expanded={isOpen} aria-controls={`${id}-a${i}`} onClick={() => setOpen(isOpen ? -1 : i)}>
                    <span className="faq-q" {...ed(`faq.items.${i}.q`)}>{item.q}</span>
                    <span className="faq-icon" aria-hidden="true">
                      <Plus />
                    </span>
                  </button>
                </h3>
                <div className="faq-panel" id={`${id}-a${i}`} role="region" aria-labelledby={`${id}-q${i}`} inert={!isOpen}>
                  <div className="faq-answer" {...ed(`faq.items.${i}.a`, true)}>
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
