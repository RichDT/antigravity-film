/**
 * Supabase pauses the database for the free plan's over-quota window (egress over the monthly limit):
 * restrictions start 2 Dec 2026 and lift when the quota refills with the billing cycle on 8 Dec 2026.
 * While the pause is on, pre-built pages still serve, but search, sign-in and member features fail.
 * Everything here keys off these dates, so the notices switch themselves on and off: no deploy needed.
 */
export const PAUSE_START = Date.UTC(2026, 11, 2, 0, 0);   // 2 Dec 2026
export const PAUSE_END = Date.UTC(2026, 11, 9, 12, 0);    // a day's margin after the 8 Dec reset

export const inServicePause = (now = Date.now()) => now >= PAUSE_START && now < PAUSE_END;

export const PAUSE_MESSAGE =
  "Search, sign-in, and member features are paused until about December 8. Rich's picks, reviews, and the awards pages are still here.";
