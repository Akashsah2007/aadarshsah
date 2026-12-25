import type { SiteCopy } from "@/lib/content-types";
import { ALL_TEXT, type TextDef, type TextPage } from "@/lib/ui-text";
import { More } from "./More";

/*
 * The wording that belongs to one page of the site editor: the main lines first, the many small
 * labels folded away. Fields are named "copy.…"; saveContentAction stores them with the site's wording.
 */
export function CopyFields({ page, copy }: { page: TextPage; copy: SiteCopy }) {
  const here = ALL_TEXT.filter(([, def]) => def.page === page);
  const small = here.filter(([, def]) => !def.main);
  const field = ([key, def]: [keyof SiteCopy, TextDef]) => (
    <label key={key} className="a-field">
      <span>{def.label}</span>
      {def.long ? (
        <textarea name={`copy.${key}`} defaultValue={copy[key]} rows={3} maxLength={400} />
      ) : (
        <input name={`copy.${key}`} defaultValue={copy[key]} maxLength={200} />
      )}
    </label>
  );
  return (
    <>
      {here.filter(([, def]) => def.main).map(field)}
      {small.length > 0 && (
        <More title="Buttons and small labels" note={`${small.length} more words you can change. Empty one to bring back the original.`}>
          <div className="a-copy-grid">{small.map(field)}</div>
        </More>
      )}
    </>
  );
}
