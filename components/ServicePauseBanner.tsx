'use client';

import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { inServicePause, PAUSE_MESSAGE } from '@/lib/service-pause';

/** A site-wide note during the database pause. Checks the date in the browser, so cached pages show it too. */
export function ServicePauseBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(inServicePause()); }, []);
  if (!show) return null;
  return (
    <div role="status" className="border-b border-border bg-card/80 px-4 py-2 text-center text-xs text-muted-foreground">
      <Info className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5 text-accent" />
      {PAUSE_MESSAGE}
    </div>
  );
}
