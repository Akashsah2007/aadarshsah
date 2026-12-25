import type { SiteCopy, Tool } from "@/lib/content-types";
import { Accent } from "@/components/site/Accent";
import { ToolIcon } from "@/components/graphics/ToolIcon";
import { ed, itemMark } from "@/lib/edit";

/* Laid out like a film's end credits: what it's for, then the name. */
export function Tools({ tools, copy }: { tools: Tool[]; copy: SiteCopy }) {
  if (!tools.length) return null;
  return (
    <section className="section tools" id="tools" aria-labelledby="tools-title">
      <div className="container">
        <header className="tools-head" data-reveal>
          <h2 id="tools-title" className="h-section" {...ed("copy.toolsTitle")}>
            <Accent text={copy.toolsTitle} />
          </h2>
        </header>

        <dl className="credits">
          {tools.map((t, i) => (
            <div key={i} className="credit" data-reveal style={{ "--d": i % 4 } as React.CSSProperties} {...itemMark("tools", i)}>
              <dt {...ed(`tools.${i}.use`)}>{t.use}</dt>
              <dd>
                <ToolIcon name={t.name} className="credit-icon" />
                <span {...ed(`tools.${i}.name`)}>{t.name}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
