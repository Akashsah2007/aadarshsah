import type { SiteCopy, Tool } from "@/lib/content-types";
import { Slate } from "@/components/site/Slate";
import { Accent } from "@/components/site/Accent";
import { ToolIcon } from "@/components/graphics/ToolIcon";

/* Laid out like a film's end credits: what it's for, then the name. */
export function Tools({ tools, copy }: { tools: Tool[]; copy: SiteCopy }) {
  if (!tools.length) return null;
  return (
    <section className="section tools" id="tools" aria-labelledby="tools-title">
      <div className="container">
        <header className="tools-head" data-reveal>
          <Slate label={copy.toolsLabel} />
          <h2 id="tools-title" className="h-section">
            <Accent text={copy.toolsTitle} />
          </h2>
          {copy.toolsLede && <p className="body-muted">{copy.toolsLede}</p>}
        </header>

        <dl className="credits">
          {tools.map((t, i) => (
            <div key={t.name} className="credit" data-reveal style={{ "--d": i % 4 } as React.CSSProperties}>
              <dt>{t.use}</dt>
              <dd>
                <ToolIcon name={t.name} className="credit-icon" />
                <span>{t.name}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
