-- The quote from a review shown on the film's homepage ticket, chosen word for word from review_text
-- (… where words are left out). NULL, or no longer matching the review: the opening words show instead.
-- See lib/review-quote.ts. Applied 2026-12-22 (a nullable column; the live site doesn't read it).
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS pull_quote text;
