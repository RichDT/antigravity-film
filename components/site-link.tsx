"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * The site's link. Next.js preloads every link that scrolls into view, which on a page with hundreds of film and
 * person links means hundreds of requests at once. This one preloads only when someone points at, touches, or tabs to it.
 */
export default function Link({ onMouseEnter, onTouchStart, onFocus, ...props }: ComponentProps<typeof NextLink>) {
  const [wanted, setWanted] = useState(false);
  return (
    <NextLink
      prefetch={wanted ? null : false}
      {...props}
      onMouseEnter={e => { setWanted(true); onMouseEnter?.(e); }}
      onTouchStart={e => { setWanted(true); onTouchStart?.(e); }}
      onFocus={e => { setWanted(true); onFocus?.(e); }}
    />
  );
}
