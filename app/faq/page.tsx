import type { Metadata } from "next";
import Link from "next/link";
import { HelpCircle, MessageSquare } from "lucide-react";
import { HexIcon } from "@/components/admit-one/hex-icon";
import { FAQ } from "@/components/faq/FAQ";

export const metadata: Metadata = {
  title: "FAQ · Rich Picks",
  description: "How Rich Picks works: the grades, the categories, the badges, and how to find your way around.",
};

export default function FAQPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-5 md:px-6 pt-10 pb-24">
        <div className="flex items-center gap-4 mb-10">
          <HexIcon icon={HelpCircle} tone="gold" size="lg" />
          <div>
            <h1 className="font-display text-5xl md:text-7xl font-black uppercase leading-[0.98] text-balance">Frequently Asked Questions</h1>
            <p className="mt-3 font-reading text-[17px] text-muted-foreground">Everything you need to know about Rich Picks</p>
          </div>
        </div>
        <FAQ />
        <div className="mt-14 flex flex-col items-center gap-4 text-center">
          <p className="font-reading text-[17px] text-muted-foreground">Have a question that isn’t answered here?</p>
          <Link href="/feedback" className="inline-flex items-center gap-2 h-11 px-6 rounded-md bg-primary text-ink text-sm font-semibold uppercase tracking-ticket">
            <MessageSquare className="w-4 h-4" /> Get in touch
          </Link>
        </div>
      </div>
    </div>
  );
}
