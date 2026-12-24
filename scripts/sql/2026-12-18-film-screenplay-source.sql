-- Whether a film's screenplay is original or adapted, for films where it can't be read off Rich's own
-- picks or the awards bodies that split the category (see lib/screenplay-source.ts for the full order).
--   screenplay_source:       'original' | 'adapted' | NULL (not stored)
--   screenplay_source_basis: 'manual' (Rich set it in admin; beats everything)
--                            'wikipedia' (the article's infobox has a "Based on" field; adapted only)
-- Applied 2026-12-18 (nullable columns, nothing reads them until the code ships).
ALTER TABLE films
  ADD COLUMN IF NOT EXISTS screenplay_source text CHECK (screenplay_source IN ('original', 'adapted')),
  ADD COLUMN IF NOT EXISTS screenplay_source_basis text CHECK (screenplay_source_basis IN ('manual', 'wikipedia'));
