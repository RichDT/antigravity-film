'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { pillClass } from '@/components/admit-one/ticket';

const Ctx = createContext<{ open: boolean; setOpen: (v: boolean) => void }>({ open: false, setOpen: () => {} });
export const useReviewDisclosure = () => useContext(Ctx);

/** The review starts folded away; the ticket's "Read the review" button (or a link to #review) opens it. */
export function ReviewDisclosure({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => { if (window.location.hash === '#review') setOpen(true); };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);
  return <Ctx.Provider value={{ open, setOpen }}>{children}</Ctx.Provider>;
}

export function ReviewToggle() {
  const { open, setOpen } = useReviewDisclosure();
  return (
    <button type="button" aria-expanded={open} aria-controls="review" onClick={() => setOpen(!open)} className={pillClass(true)}>
      {open ? 'Close the review' : 'Read the review'}
      <ChevronDown aria-hidden className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
  );
}
