// Opening letter for Rich's reviews: a torn-off ticket stub in the site's rose stock, printed with an
// oxblood Fraunces capital (the review font). The laurel vine, the logo's leaf, is planned around each
// letter's shape — through its counter where it has one, otherwise across its strokes — passing
// alternately in front of and behind the letter. Geometry: initials-data.ts, from
// scripts/generate-review-initials.js.
import { INITIALS } from './initials-data';

// The stub's outline, with a notch punched in each side so the page shows through
const STUB = 'M10 0H110A10 10 0 0 1 120 10V71A9 9 0 0 0 120 89V150A10 10 0 0 1 110 160H10A10 10 0 0 1 0 150V89A9 9 0 0 0 0 71V10A10 10 0 0 1 10 0Z';

export function ReviewInitial({ letter }: { letter: string }) {
  const g = INITIALS[letter.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()];
  return (
    <span className="float-left mr-4 mt-1.5 mb-1">
      <svg viewBox="0 0 120 160" className="block w-[5.7rem] h-[7.6rem] md:w-[6.75rem] md:h-[9rem]" aria-hidden="true"
        style={{ ['--ini-gold' as string]: '#b08a22', ['--ini-ground' as string]: 'var(--stock)' }}>
        <defs><pattern id="initial-paper" width="455" height="455" patternUnits="userSpaceOnUse"><image href="/textures/paper.png" width="455" height="455" /></pattern></defs>
        <path d={STUB} fill="var(--stock)" />
        <path d={STUB} fill="url(#initial-paper)" />
        <rect x="6" y="6" width="108" height="148" rx="6" fill="none" stroke="var(--ink)" strokeOpacity=".35" strokeDasharray="3 2.6" />
        {g ? (
          <>
            <g dangerouslySetInnerHTML={{ __html: g.back }} />
            {/* edged in the stub's colour, so the vine reads as passing behind the letter */}
            <path d={g.d} fill="var(--ink)" stroke="var(--stock)" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round" />
            <g dangerouslySetInnerHTML={{ __html: g.front }} />
          </>
        ) : (
          <text x="60" y="86" textAnchor="middle" dominantBaseline="central" fill="var(--ink)"
            style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', fontWeight: 600, fontSize: 110 }}>{letter}</text>
        )}
      </svg>
      <span className="sr-only">{letter}</span>
    </span>
  );
}
