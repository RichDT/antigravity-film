"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { HexIcon } from "@/components/admit-one/hex-icon";
import {
  Film,
  Award,
  Calendar,
  Search,
  ChevronLeft,
  MessageSquare,
  Bug,
  HelpCircle,
  AlertTriangle,
  Sparkles,
  Send,
  CheckCircle2,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type FeedbackType = "thought" | "question" | "bug" | "factual_error";

interface FormState {
  type: FeedbackType | null;
  subject: string;
  body: string;
  email: string;
  pageUrl: string;
}

// ─── Feedback Types ───────────────────────────────────────────────────────────

const FEEDBACK_TYPES: {
  id: FeedbackType;
  label: string;
  icon: React.ElementType;
  description: string;
  placeholder: string;
  subjectPlaceholder: string;
}[] = [
  {
    id: "thought",
    label: "Share a Thought",
    icon: Sparkles,
    description: "A reaction, opinion, or idea about the site or its picks",
    placeholder: "Tell me what's on your mind — agreement, disagreement, a film you think deserves more recognition, or anything else...",
    subjectPlaceholder: "e.g. Thoughts on the 2023 picks",
  },
  {
    id: "question",
    label: "Ask a Question",
    icon: HelpCircle,
    description: "Something you'd like to understand better about how this site works",
    placeholder: "What would you like to know? Check the FAQ first — if your question isn't answered there, I'd love to hear it.",
    subjectPlaceholder: "e.g. How are nominees selected?",
  },
  {
    id: "bug",
    label: "Report a Bug",
    icon: Bug,
    description: "Something broken, behaving unexpectedly, or not displaying correctly",
    placeholder: "Describe what happened, what you expected to happen, and how to reproduce it if possible...",
    subjectPlaceholder: "e.g. Popover not appearing on mobile",
  },
  {
    id: "factual_error",
    label: "Flag a Factual Error",
    icon: AlertTriangle,
    description: "An incorrect name, date, credit, or other factual detail",
    placeholder: "Describe the error and, if you know it, what the correct information should be...",
    subjectPlaceholder: "e.g. Incorrect director credit for Parasite",
  },
];

// ─── Type Selector Card ───────────────────────────────────────────────────────

function TypeCard({
  type,
  isSelected,
  onSelect,
}: {
  type: typeof FEEDBACK_TYPES[0];
  isSelected: boolean;
  onSelect: () => void;
}) {
  const Icon = type.icon;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      className={`stock w-full text-left p-4 rounded-[14px] transition-all duration-200 group ${
        isSelected ? "ring-2 ring-primary" : "hover:bg-[color-mix(in_srgb,var(--stock)_88%,white)]"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-10 clip-hexagon flex items-center justify-center flex-shrink-0 transition-colors ${
            isSelected ? "bg-primary" : "bg-muted group-hover:bg-primary/40"
          }`}
        >
          <Icon className={`w-4 h-4 transition-colors ${isSelected ? "text-ink" : "text-ink-muted"}`} />
        </div>
        <div className="min-w-0">
          <div className="font-display text-lg font-black uppercase leading-none">
            {type.label}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {type.description}
          </div>
        </div>
      </div>
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function FeedbackPage() {
  const [form, setForm] = useState<FormState>({
    type: null,
    subject: "",
    body: "",
    email: "",
    pageUrl: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedType = FEEDBACK_TYPES.find((t) => t.id === form.type) || null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.type || !form.subject || !form.body) return;
    setIsSubmitting(true);
    
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        console.error("Failed to submit feedback");
      }
    } catch (err) {
      console.error("Error submitting feedback:", err);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleReset() {
    setForm({ type: null, subject: "", body: "", email: "", pageUrl: "" });
    setSubmitted(false);
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="pt-10 pb-2 px-5 md:px-10">
        <div className="max-w-3xl mx-auto">
          <Link href="/" className="touch-target inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
            <ChevronLeft className="w-4 h-4" /> Back to Home
          </Link>
          <div className="flex items-center gap-4">
            <HexIcon icon={MessageSquare} tone="gold" size="lg" />
            <div>
              <h1 className="font-display text-6xl md:text-7xl font-black uppercase leading-[0.85] text-balance">
                Get in Touch
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Thoughts, questions, bugs, or errors — all welcome
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Form / Confirmation */}
      <div className="px-5 md:px-10 py-10">
        <div className="max-w-3xl mx-auto">
          <AnimatePresence mode="wait">
            {submitted ? (
              /* ── Confirmation ── */
              <motion.div
                key="confirmation"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
                className="flex flex-col items-center text-center py-16"
              >
                <div className="mb-6"><HexIcon icon={CheckCircle2} tone="gold" size="lg" /></div>
                <h2 className="font-display text-4xl font-black uppercase leading-none mb-3">
                  Message received
                </h2>
                <p className="text-muted-foreground leading-relaxed max-w-md mb-8">
                  Thank you for taking the time to reach out. I read every submission personally and will follow up if a reply seems warranted.
                </p>
                <button
                  onClick={handleReset}
                  className="text-sm text-accent hover:text-accent/80 underline underline-offset-4 transition-colors"
                >
                  Submit another message
                </button>
              </motion.div>
            ) : (
              /* ── Form ── */
              <motion.form
                key="form"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
                onSubmit={handleSubmit}
                className="space-y-10"
              >
                {/* Step 1: Type selection */}
                <section>
                  <div className="flex items-center gap-3 mb-5">
                    <span className="w-6 h-7 clip-hexagon bg-primary flex items-center justify-center font-display text-sm font-black text-ink flex-shrink-0">
                      1
                    </span>
                    <h2 className="font-display text-2xl font-black uppercase leading-none">
                      What kind of message is this?
                    </h2>
                    <div aria-hidden className="flex-1 border-t border-dashed border-foreground/25" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {FEEDBACK_TYPES.map((type) => (
                      <TypeCard
                         key={type.id}
                        type={type}
                        isSelected={form.type === type.id}
                        onSelect={() => setForm((f) => ({ ...f, type: type.id, subject: "", body: "" }))}
                      />
                    ))}
                  </div>
                </section>

                {/* Step 2: Details — only show when type is selected */}
                <AnimatePresence>
                  {form.type && (
                    <motion.section
                      key="details"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.35 }}
                    >
                      <div className="flex items-center gap-3 mb-5">
                        <span className="w-6 h-7 clip-hexagon bg-primary flex items-center justify-center font-display text-sm font-black text-ink flex-shrink-0">
                          2
                        </span>
                        <h2 className="font-display text-2xl font-black uppercase leading-none">
                          Tell me more
                        </h2>
                        <div aria-hidden className="flex-1 border-t border-dashed border-foreground/25" />
                      </div>

                      <div className="space-y-4">
                        {/* Subject */}
                        <div>
                          <label className="block text-[10px] uppercase tracking-ticket text-muted-foreground mb-1.5">
                            Subject <span className="text-primary">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={form.subject}
                            onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                            placeholder={selectedType?.subjectPlaceholder}
                            className="stock w-full border border-border rounded-[10px] px-4 py-3 text-sm placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
                          />
                        </div>

                        {/* Body */}
                        <div>
                          <label className="block text-[10px] uppercase tracking-ticket text-muted-foreground mb-1.5">
                            Message <span className="text-primary">*</span>
                          </label>
                          <textarea
                            required
                            rows={6}
                            value={form.body}
                            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                            placeholder={selectedType?.placeholder}
                            className="stock w-full border border-border rounded-[10px] px-4 py-3 text-sm placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary transition-colors resize-none leading-relaxed"
                          />
                        </div>

                        {/* Conditional: page URL for bugs/errors */}
                        {(form.type === "bug" || form.type === "factual_error") && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.25 }}
                          >
                            <label className="block text-[10px] uppercase tracking-ticket text-muted-foreground mb-1.5">
                              {form.type === "bug" ? "Page where this occurred" : "Page with the error"}
                              <span className="text-muted-foreground/50 ml-1 normal-case">(optional)</span>
                            </label>
                            <input
                              type="url"
                              value={form.pageUrl}
                              onChange={(e) => setForm((f) => ({ ...f, pageUrl: e.target.value }))}
                              placeholder="https://www.richpicks.app/year/2023"
                              className="stock w-full border border-border rounded-[10px] px-4 py-3 text-sm placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary transition-colors font-mono"
                            />
                          </motion.div>
                        )}
                      </div>
                    </motion.section>
                  )}
                </AnimatePresence>

                {/* Step 3: Contact — only show once body is non-empty */}
                <AnimatePresence>
                  {form.type && form.body.length > 10 && (
                    <motion.section
                      key="contact"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.35 }}
                    >
                      <div className="flex items-center gap-3 mb-5">
                        <span className="w-6 h-7 clip-hexagon bg-primary flex items-center justify-center font-display text-sm font-black text-ink flex-shrink-0">
                          3
                        </span>
                        <h2 className="font-display text-2xl font-black uppercase leading-none">
                          How can I reach you back?
                        </h2>
                        <div aria-hidden className="flex-1 border-t border-dashed border-foreground/25" />
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase tracking-ticket text-muted-foreground mb-1.5">
                          Email address
                          <span className="text-muted-foreground/50 ml-1 normal-case">(optional — leave blank to submit anonymously)</span>
                        </label>
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                          placeholder="you@example.com"
                          className="stock w-full border border-border rounded-[10px] px-4 py-3 text-sm placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
                        />
                        <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                          Your email is only used to reply to your message and will never be shared.
                        </p>
                      </div>
                    </motion.section>
                  )}
                </AnimatePresence>

                {/* Submit */}
                <AnimatePresence>
                  {form.type && form.subject && form.body.length > 10 && (
                    <motion.div
                      key="submit"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center justify-between pt-2 border-t border-border/50"
                    >
                      <p className="text-xs text-muted-foreground">
                        Fields marked <span className="text-primary">*</span> are required
                      </p>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-ink font-semibold uppercase tracking-ticket text-sm rounded-md hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                      >
                        {isSubmitting ? (
                          <>
                            <span className="w-4 h-4 border-2 border-ink/30 border-t-ink rounded-full animate-spin" />
                            Sending
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            Send Message
                          </>
                        )}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
