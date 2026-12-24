import type React from "react";

/** A category icon in the classic double hexagon: a faint ring around a lighter face. */
export function HexIcon({ icon: Icon, tone = "ink", size = "md" }: { icon: React.ElementType; tone?: "ink" | "page" | "sky" | "gold" | "settled"; size?: "sm" | "md" | "lg" }) {
  const ring = tone === "gold" ? "var(--primary)" : tone === "sky" ? "rgb(3 105 161 / 0.35)" : tone === "settled" ? "rgb(138 100 16 / 0.6)" : tone === "page" ? "var(--border)" : "rgb(58 20 24 / 0.2)";
  const face = tone === "gold" ? "color-mix(in srgb, var(--primary) 18%, var(--background))" : tone === "sky" ? "#e4eef3" : tone === "settled" ? "#faf0d2" : tone === "page" ? "color-mix(in srgb, var(--foreground) 7%, var(--background))" : "color-mix(in srgb, var(--ink) 6%, var(--stock))";
  const iconColor = tone === "gold" ? "text-primary" : tone === "sky" ? "text-sky-700" : tone === "settled" ? "text-[#6f4f0a]" : tone === "page" ? "text-muted-foreground" : "text-ink-muted";
  return (
    <span aria-hidden className={`${size === "sm" ? "w-6 h-7" : size === "lg" ? "w-12 h-14" : "w-8 h-9"} clip-hexagon flex items-center justify-center shrink-0`} style={{ background: ring }}>
      <span className="clip-hexagon flex items-center justify-center" style={{ width: "calc(100% - 3px)", height: "calc(100% - 3px)", background: face }}>
        <Icon className={`${size === "sm" ? "w-3 h-3" : size === "lg" ? "w-6 h-6" : "w-4 h-4"} ${iconColor}`} />
      </span>
    </span>
  );
}

