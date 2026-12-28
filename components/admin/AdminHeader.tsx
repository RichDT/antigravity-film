"use client";

import type React from "react";
import Link from "@/components/site-link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { HexIcon } from "@/components/admit-one/hex-icon";

const PAGES = [
  ["add-review", "Add Review"], ["nominations", "Nominations"], ["winners", "Winners"], ["share", "Share"],
  ["feedback", "Feedback"], ["moderation", "Moderation"], ["screenplays", "Screenplays"], ["names", "Names"],
] as const;

/** The title, sign-out button, and page menu shared by every admin page. */
export function AdminHeader({ icon, title, sub, active, extra, navEnd }: {
  icon: React.ElementType; title: string; sub?: React.ReactNode; active: (typeof PAGES)[number][0];
  /** Shown beside the title, e.g. counts */ extra?: React.ReactNode;
  /** Shown at the end of the menu */ navEnd?: React.ReactNode;
}) {
  const router = useRouter();
  async function signOut() {
    await createClient().auth.signOut();
    router.push("/admin/login");
    router.refresh();
  }
  return (
    <header className="mb-8">
      <div className="flex items-start gap-4">
        <HexIcon icon={icon} tone="gold" size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl md:text-5xl font-black uppercase leading-[0.95] text-balance">{title}</h1>
          {sub && <p className="mt-1.5 text-sm text-muted-foreground">{sub}</p>}
        </div>
        {extra}
        <button onClick={signOut} className="touch-target shrink-0 inline-flex items-center gap-2 px-2 py-2 text-xs uppercase tracking-ticket text-muted-foreground hover:text-foreground">
          <LogOut className="w-4 h-4" /><span className="max-sm:sr-only">Sign out</span>
        </button>
      </div>
      <nav aria-label="Admin pages" className="mt-6 flex flex-wrap items-center gap-2">
        {PAGES.map(([slug, label]) => (
          <Link key={slug} href={`/admin/${slug}`} aria-current={slug === active ? "page" : undefined}
            className={`px-3 py-1.5 rounded-[6px] border-2 border-dashed text-[10px] uppercase tracking-ticket transition-colors ${
              slug === active ? "border-transparent bg-stock text-ink font-semibold" : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40"}`}>
            {label}
          </Link>
        ))}
        {navEnd}
      </nav>
    </header>
  );
}
