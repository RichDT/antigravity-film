import { type ReviewSource, orderedSources, apaDate, archiveUrl } from "@/lib/review-sources";

/** APA reference list under a review: the sources behind its author–date citations.
 *  Each entry keeps author, date, headline and outlet, so it still identifies the article if the link dies. */
export function ReviewReferences({ sources }: { sources: ReviewSource[] }) {
  if (!sources.length) return null;
  const linkClass = "underline decoration-primary/50 decoration-1 underline-offset-[3px] hover:decoration-primary hover:text-primary transition-colors";
  return (
    <section aria-labelledby="review-references" className="mt-10 border-t border-dashed border-foreground/35 pt-6">
      <h3 id="review-references" className="mb-3 text-xs uppercase tracking-ticket text-muted-foreground">References</h3>
      <ol className="flex flex-col gap-3 font-review text-[15px] leading-relaxed text-foreground/80">
        {orderedSources(sources).map(({ source: s, id, suffix }) => (
          // APA's hanging indent; scroll-mt clears the sticky header when a citation jumps here
          <li key={id} id={id} className="scroll-mt-28 pl-8 -indent-8 break-words target:text-primary">
            {s.author} ({apaDate(s)}{suffix}). {s.title}{/[.?!][’”"']*$/.test(s.title) ? "" : "."} <em>{s.outlet}</em>.{" "}
            {s.url && (
              <>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className={linkClass}>{s.url}</a>
                <span className="whitespace-nowrap text-sm text-muted-foreground"> (<a href={archiveUrl(s)} target="_blank" rel="noopener noreferrer" className={linkClass}>archived copy</a>)</span>
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
