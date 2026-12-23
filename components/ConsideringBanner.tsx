import { Sparkles } from "lucide-react";

/** The blue notice, on a year or a film, that Rich's nominations for the year aren't settled yet. */
export function ConsideringBanner({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-start gap-3 border-2 border-dashed border-sky-500/40 bg-sky-500/[0.04] rounded-[14px] px-4 py-3 text-sm ${className}`}>
      <Sparkles aria-hidden className="w-4 h-4 mt-0.5 flex-shrink-0 text-sky-400" />
      <span className="text-sky-200/90 [&_a]:font-semibold [&_a]:text-sky-300 [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-sky-200">
        <span className="font-semibold text-sky-300">{title}</span>{" "}— {children}
      </span>
    </div>
  );
}
