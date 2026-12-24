// The category page's Hall of Fame: the top three on a podium of small tickets, the rest in a perforated list.

type HofEntry = { name: string; wins: number; nominations: number };
const MEDAL = ["#d4af37", "#c9c6cf", "#c98b5a"];

export function PodiumHallOfFame({ entries }: { entries: HofEntry[] }) {
  // the steps keep their places whether or not anyone stands on them: second on the left, first in the centre, third on the right
  const steps = [1, 0, 2];
  const height = ["min-h-44", "min-h-40", "min-h-36"];
  return (
    <div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto animate-in fade-in slide-in-from-right-4 duration-500">
      <h3 className="font-display text-2xl font-black uppercase leading-none mb-1">Hall of Fame</h3>
      <p className="text-xs text-muted-foreground mb-4">All-time leading nominees &amp; winners in this category</p>
      <div className="flex items-end gap-2">
        {steps.map(r => {
          const e = entries[r];
          // an empty step: dashed, as nothing is settled there yet
          if (!e) return (
            <div key={r} className={`flex-1 min-w-0 flex flex-col rounded-[12px] overflow-hidden outline-2 outline-dashed -outline-offset-2 outline-foreground/25 bg-foreground/[0.04] ${height[r]}`}>
              <div aria-hidden className="h-2 shrink-0 opacity-40" style={{ background: MEDAL[r] }} />
              <div className="flex-1 flex flex-col gap-1 p-2.5 text-muted-foreground">
                <span className="font-display font-black text-3xl leading-none opacity-60">{r + 1}</span>
                <span className="text-[11px] leading-tight">Still open</span>
              </div>
            </div>
          );
          return (
            <div key={r} className={`stock flex-1 min-w-0 flex flex-col rounded-[12px] overflow-hidden ${height[r]}`}>
              <div className="h-2 shrink-0" style={{ background: MEDAL[r] }} />
              <div className="flex-1 min-h-0 flex flex-col gap-1 p-2.5">
                <span className="font-display font-black text-3xl leading-none">{r + 1}</span>
                <span className="text-[11px] font-medium leading-tight break-words">{e.name}</span>
              </div>
              <div className="relative shrink-0 border-t-2 border-dashed border-perforation px-2.5 py-1.5 text-[10px] tabular-nums flex justify-between">
                <span title="Wins">{e.wins} won</span><span className="text-muted-foreground" title="Nominations">{e.nominations} nom.</span>
              </div>
            </div>
          );
        })}
      </div>
      {entries.length < 3 && (
        <p className="mt-3 text-xs text-muted-foreground">A step is earned with nominations in two or more years.</p>
      )}
      {entries.length > 3 && (
        <div className="stock rounded-[14px] mt-3 divide-y-2 divide-dotted divide-perforation">
          {entries.slice(3).map((e, i) => (
            <div key={e.name} className="px-4 py-2 flex items-center gap-3 text-sm">
              <span className="w-5 font-display font-black text-base text-muted-foreground tabular-nums">{i + 4}</span>
              <span className="flex-1 min-w-0 truncate" title={e.name}>{e.name}</span>
              <span className="text-xs tabular-nums text-accent w-10 text-right">{e.wins} won</span>
              <span className="text-xs tabular-nums text-muted-foreground w-12 text-right">{e.nominations} nom.</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
