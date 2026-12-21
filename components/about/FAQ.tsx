"use client";
// The FAQ, shown as a section of the About page (merged per Rich, Dec 2026). The questions and answers are
// unchanged; to give the FAQ its own page again, render <FAQ /> from app/faq/page.tsx and drop its redirect.

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus, Film, Star, Trophy, Search } from "lucide-react";
import { GradeHex } from "@/components/home/YearLens";
import { HexIcon } from "@/components/admit-one/hex-icon";

// ─── FAQ Data ─────────────────────────────────────────────────────────────────

interface FAQItem {
  question: string;
  answer: React.ReactNode;
}

interface FAQSection {
  title: string;
  icon: React.ElementType;
  items: FAQItem[];
}

const FAQ_SECTIONS: FAQSection[] = [
  {
    title: "About Rich Picks",
    icon: Film,
    items: [
      {
        question: "What is Rich Picks?",
        answer: "Rich Picks is a personal film awards and ranking archive that tracks my top films, grades, and award picks across multiple categories each year. It serves as both a historical record of my film opinions and an alternative perspective to the major ceremonies like the Oscars, BAFTAs, and Golden Globes.",
      },
      {
        question: "Who decides the winners?",
        answer: "All picks, grades, and rankings are my personal opinions based on my own viewing experience and critical assessment. There is no voting body for a consensus-based award; there is only one person's curated perspective on cinema.",
      },
      {
        question: "How far back does the archive go?",
        answer: "While the archive includes data reaching back to the beginning of the major awards for cinema in 1928, Rich Picks reaches back to 2005, the first year I started giving my own awards for the best films of the year.",
      },
      {
        question: "How often is the site updated?",
        answer: "New reviews and grades are added throughout the year as I watch films. Annual nominations are typically finalized in early January following each film year, with final picks announced later each spring.",
      },
    ],
  },
  {
    title: "Grading System",
    icon: Star,
    items: [
      {
        question: "How does the letter grade system work?",
        answer: "Films are graded on a traditional academic scale from A+ (masterpiece) to F- (unwatchable). The grades reflect my overall assessment of a film's quality and therefore take into account direction, performances, screenplay, music, technical craft, cultural import, and emotional impact. An A+ is reserved for truly exceptional films, while anything below C- indicates significant issues.",
      },
      {
        question: "What does each grade letter mean?",
        answer: (
          <div className="flex flex-col gap-4 mt-2">
            <div className="flex items-start sm:items-center gap-3">
              <div className="mt-1 sm:mt-0"><GradeHex grade="A" /></div>
              <span>: an excellent film with outstanding qualities.</span>
            </div>
            <div className="flex items-start sm:items-center gap-3">
              <div className="mt-1 sm:mt-0"><GradeHex grade="B" /></div>
              <span>: a good film that succeeds in most areas.</span>
            </div>
            <div className="flex items-start sm:items-center gap-3">
              <div className="mt-1 sm:mt-0"><GradeHex grade="C" /></div>
              <span>: an average or mixed film, with notable strengths and weaknesses.</span>
            </div>
            <div className="flex items-start sm:items-center gap-3">
              <div className="mt-1 sm:mt-0"><GradeHex grade="D" /></div>
              <span>: a below-average film with significant problems.</span>
            </div>
            <div className="flex items-start sm:items-center gap-3">
              <div className="mt-1 sm:mt-0"><GradeHex grade="F" /></div>
              <span>: a failed film with almost no redeeming qualities.</span>
            </div>
          </div>
        ),
      },
      {
        question: "Can grades change over time?",
        answer: "Very rarely. If I rewatch a film and my opinion significantly shifts, I may update the grade. However, the original grade at time of first viewing is typically preserved, with any revision noted in the review.",
      },
    ],
  },
  {
    title: "Award Categories",
    icon: Trophy,
    items: [
      {
        question: "What categories do Rich Picks cover?",
        answer: "Rich Picks covers 23 major categories including Best Picture, Best Director, the four standard acting categories (Actor, Actress, Supporting Actor, Supporting Actress), Best Original and Adapted Screenplay, Best Animated Feature, Best International Feature, Best Documentary, Best Cinematography, Best Production Design, Best Visual Effects, Best Score, and Best Sound Mixing and Editing.",
      },
      {
        question: "How are nominees selected?",
        answer: "Nominees are selected based purely on their own within-category merits especially among their peers in any given year. I typically select 5 nominees per category, but sometimes select fewer than 5 nominees in a category if fewer than 5 films in that category for that year merit the distinction.",
      },
      {
        question: "How do Rich Picks compare with other major awards, like the Oscars and the BAFTAs?",
        answer: "Throughout the site, you can see badges indicating when a Rich Pick nominee or winner also received recognition from the Academy of Motion Picture Arts and Sciences (Oscars), the Hollywood Foreign Press Association (Globe), the British Academy of Film and Television Arts (BAFTAs), Film Independent (Spirit), or any of the major guilds (e.g., the Screen Actors Guild [SAG], the Directors Guild of America [DGA]). Gold badges indicate wins at those ceremonies, while outlined badges indicate nominations only.",
      },
    ],
  },
  {
    title: "Using the Site",
    icon: Search,
    items: [
      {
        question: "How do I explore by year?",
        answer: "Click on any year hexagon on the homepage or navigate to the Years section. Each year page shows my Top 10 films for that year along with all award category winners and nominees.",
      },
      {
        question: "How do I explore by category?",
        answer: "Visit the Categories section to see all 23 award categories. Click on any category to view its complete history of winners and nominees across all years in the database.",
      },
      {
        question: "Can I see a specific film's full awards history?",
        answer: "Yes! Click on any film title throughout the site to view its dedicated page, which shows every category the film was nominated in, whether it won the Rich Pick, and how it fared at other major award ceremonies.",
      },
      {
        question: "What do the award badges mean?",
        answer: "The small badges next to nominees (e.g., Oscar, Globe, SAG, DGA, BAFTA, Spirit) indicate recognition from other awarding bodies. A filled/gold badge means the nominee won that award, while an outlined badge means they were nominated but didn't win. Click or hover above any badge to see the full nominee and winner list for that external award.",
      },
    ],
  },
];

// ─── Components ───────────────────────────────────────────────────────────────

function FAQAccordionItem({ item, isOpen, onToggle, id }: { item: FAQItem; isOpen: boolean; onToggle: () => void; id: string }) {
  return (
    <div className="border-t-2 border-dotted border-perforation first:border-t-0">
      <button onClick={onToggle} aria-expanded={isOpen} aria-controls={id}
        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left group hover:bg-secondary transition-colors">
        <h3 className="text-[15px] font-semibold leading-snug group-hover:text-accent transition-colors">{item.question}</h3>
        <span aria-hidden className={`w-7 h-8 clip-hexagon shrink-0 flex items-center justify-center transition-colors ${isOpen ? "bg-primary" : "bg-muted group-hover:bg-primary/40"}`}>
          {isOpen ? <Minus className="w-3.5 h-3.5 text-ink" /> : <Plus className="w-3.5 h-3.5 text-ink-muted" />}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }} className="overflow-hidden">
            <div className="px-5 pb-5 pr-14 text-sm text-muted-foreground leading-relaxed">{item.answer}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FAQ() {
  const [open, setOpen] = useState<string | null>("0-0");
  return (
    <div className="space-y-10">
      {FAQ_SECTIONS.map((section, si) => (
        <section key={section.title}>
          <h3 className="flex items-center gap-2.5 mb-3">
            <HexIcon icon={section.icon} tone="page" size="sm" />
            <span className="font-display text-2xl font-black uppercase leading-none">{section.title}</span>
            <span aria-hidden className="flex-1 border-t border-border" />
          </h3>
          <div className="stock rounded-[14px] overflow-hidden">
            {section.items.map((item, ii) => {
              const k = `${si}-${ii}`;
              return <FAQAccordionItem key={k} id={`faq-${k}`} item={item} isOpen={open === k} onToggle={() => setOpen(open === k ? null : k)} />;
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
