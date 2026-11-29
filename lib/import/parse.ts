/**
 * Readers for other sites' export files. They run in the member's browser: the file itself is never uploaded,
 * and site-specific IDs in it (IMDb's "Const", Letterboxd URIs) are dropped here and never reach our server.
 */

export type ImportSource = 'letterboxd' | 'imdb' | 'csv';

/** One film from an export, merged across that export's files. Ratings are in stars, ½–5. */
export interface ImportItem {
  title: string;
  originalTitle?: string;
  year: number | null;
  directors: string[];
  stars: number | null;
  review: string | null;
  seen: boolean;
  want: boolean;
}

export interface ParseResult {
  items: ImportItem[];
  /** Rows the reader skipped on purpose (TV, no title) — counted so the member sees nothing vanished silently. */
  skipped: { reason: string; count: number }[];
  files: string[];
}

// ── CSV ──────────────────────────────────────────────────────────────────

/** RFC 4180 CSV: quoted fields, doubled quotes, newlines inside quotes, CRLF or LF. Returns rows keyed by header. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(v => v !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(v => v !== '')) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

// ── ZIP (Letterboxd sends a .zip of CSVs) ───────────────────────────────

/** Reads the text files in a .zip using the browser's own decompressor (no library). */
export async function readZip(buf: ArrayBuffer): Promise<Map<string, string>> {
  const v = new DataView(buf);
  const out = new Map<string, string>();
  // End of central directory: scan back from the end for its signature
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('That file isn’t a readable .zip.');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/') || !/\.csv$/i.test(name)) continue;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = new Uint8Array(buf, start, size);
    if (method === 0) out.set(name, dec.decode(data));
    else if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out.set(name, await new Response(stream).text());
    }
  }
  return out;
}

// ── shared helpers ───────────────────────────────────────────────────────

const key = (title: string, year: number | null) => `${title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()}|${year ?? ''}`;
const toYear = (s: string | undefined) => { const n = parseInt(s ?? '', 10); return n >= 1870 && n <= 2100 ? n : null; };
const halfStep = (n: number) => Math.min(5, Math.max(0.5, Math.round(n * 2) / 2));
const toStars = (s: string | undefined) => { const n = parseFloat(s ?? ''); return n > 0 ? halfStep(n) : null; };
/** 1–10 scales (IMDb, Letterboxd's Rating10): 10 → 5 stars, 1 → ½ star. */
const tenToStars = (s: string | undefined) => { const n = parseFloat(s ?? ''); return n >= 1 ? halfStep(n / 2) : null; };
const names = (s: string | undefined) => (s ?? '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 10);

/** Letterboxd reviews are HTML: keep paragraphs and line breaks, drop tags, decode entities. */
export function htmlToText(html: string): string {
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n\n').replace(/<[^>]+>/g, '');
  const el = typeof document !== 'undefined' ? document.createElement('textarea') : null;
  if (el) { el.innerHTML = withBreaks; return el.value.replace(/\n{3,}/g, '\n\n').trim(); }
  return withBreaks.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

class Merger {
  private map = new Map<string, ImportItem & { reviewAt: string; ratedAt: string }>();
  get(title: string, year: number | null) {
    const k = key(title, year);
    let it = this.map.get(k);
    if (!it) { it = { title, year, directors: [], stars: null, review: null, seen: false, want: false, reviewAt: '', ratedAt: '' }; this.map.set(k, it); }
    return it;
  }
  items(): ImportItem[] {
    return [...this.map.values()].map(({ reviewAt: _r, ratedAt: _a, ...it }) => ({ ...it, want: it.want && !it.seen }));
  }
}

// ── Letterboxd ───────────────────────────────────────────────────────────

/** Letterboxd's export: ratings, reviews, diary, watched and watchlist CSVs. The deleted/, likes/ and lists/ folders are ignored. */
export function parseLetterboxd(files: Map<string, string>): ParseResult {
  const pick = (base: string) => [...files.entries()].find(([name]) => {
    const parts = name.toLowerCase().split('/');
    return parts[parts.length - 1] === base && !parts.some(p => ['deleted', 'likes', 'lists', 'orphaned'].includes(p));
  })?.[1];
  const m = new Merger();
  const used: string[] = [];
  let noTitle = 0;
  const each = (base: string, fn: (r: Record<string, string>, it: ReturnType<Merger['get']>) => void) => {
    const text = pick(base);
    if (!text) return;
    used.push(base);
    for (const r of parseCsv(text)) {
      if (!r.Name) { noTitle++; continue; }
      fn(r, m.get(r.Name, toYear(r.Year)));
    }
  };
  each('watched.csv', (_r, it) => { it.seen = true; });
  each('diary.csv', (r, it) => {
    it.seen = true;
    const s = toStars(r.Rating), at = r['Watched Date'] || r.Date || '';
    if (s && at >= it.ratedAt && !it.ratedAt.startsWith('ratings')) { it.stars = s; it.ratedAt = at; }
  });
  each('reviews.csv', (r, it) => {
    it.seen = true;
    const text = r.Review ? htmlToText(r.Review) : '';
    const at = r['Watched Date'] || r.Date || '';
    if (text && at >= it.reviewAt) { it.review = text; it.reviewAt = at; }
  });
  // ratings.csv holds each film's current rating, so it wins over older diary ratings
  each('ratings.csv', (r, it) => { it.seen = true; const s = toStars(r.Rating); if (s) { it.stars = s; it.ratedAt = 'ratings'; } });
  each('watchlist.csv', (_r, it) => { it.want = true; });
  if (!used.length) throw new Error('No Letterboxd files found. Upload the .zip from Letterboxd’s “Export your data”, or the CSV files inside it.');
  return { items: m.items(), skipped: noTitle ? [{ reason: 'rows without a title', count: noTitle }] : [], files: used };
}

// ── IMDb ─────────────────────────────────────────────────────────────────

const IMDB_FILM_TYPES = new Set(['movie', 'short', 'tv movie', 'tv special', 'video', 'tvmovie', 'tvspecial', 'tvshort']);

/** IMDb's ratings, watchlist and list exports (one CSV each). The IMDb ID column is read past and never kept. */
export function parseImdb(files: Map<string, string>): ParseResult {
  const m = new Merger();
  let tv = 0, noTitle = 0;
  const used: string[] = [];
  for (const [name, text] of files) {
    const rows = parseCsv(text);
    if (!rows.length || !('Title' in rows[0])) continue;
    used.push(name.split('/').pop() ?? name);
    const isWatchlist = 'Position' in rows[0] && !rows.some(r => r['Your Rating']);
    for (const r of rows) {
      if (!r.Title) { noTitle++; continue; }
      if (r['Title Type'] && !IMDB_FILM_TYPES.has(r['Title Type'].toLowerCase())) { tv++; continue; }
      const it = m.get(r.Title, toYear(r.Year));
      if (r['Original Title'] && r['Original Title'] !== r.Title) it.originalTitle = r['Original Title'];
      if (!it.directors.length) it.directors = names(r.Directors);
      const s = tenToStars(r['Your Rating']);
      if (s) { it.stars = s; it.seen = true; }
      else if (isWatchlist) it.want = true;
      else it.seen = true;
    }
  }
  if (!used.length) throw new Error('No IMDb files found. Upload the CSV from IMDb’s Export button on your Ratings or Watchlist page.');
  const skipped = [];
  if (tv) skipped.push({ reason: 'TV series and episodes', count: tv });
  if (noTitle) skipped.push({ reason: 'rows without a title', count: noTitle });
  return { items: m.items(), skipped, files: used };
}

// ── Generic CSV (Letterboxd's import layout) ─────────────────────────────

/**
 * Any CSV with a Title column. Understood columns (any order, case-insensitive): Title, Year, Directors,
 * Rating (½–5 stars), Rating10 (1–10), Review, WatchedDate, Watchlist (true/yes/1 = want to see).
 */
export function parseGenericCsv(files: Map<string, string>): ParseResult {
  const m = new Merger();
  let noTitle = 0;
  const used: string[] = [];
  for (const [name, text] of files) {
    const rows = parseCsv(text).map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase().replace(/[^a-z0-9]/g, ''), v])));
    if (!rows.length || !('title' in rows[0] || 'name' in rows[0])) continue;
    used.push(name.split('/').pop() ?? name);
    for (const r of rows) {
      const title = r.title || r.name;
      if (!title) { noTitle++; continue; }
      const it = m.get(title, toYear(r.year));
      if (!it.directors.length) it.directors = names(r.directors || r.director);
      const s = toStars(r.rating) ?? tenToStars(r.rating10);
      const review = r.review ? htmlToText(r.review) : '';
      const want = /^(true|yes|y|1)$/i.test(r.watchlist ?? '');
      if (s) it.stars = s;
      if (review) it.review = review;
      if (want && !s && !review) it.want = true; else it.seen = true;
    }
  }
  if (!used.length) throw new Error('No CSV with a “Title” column found.');
  return { items: m.items(), skipped: noTitle ? [{ reason: 'rows without a title', count: noTitle }] : [], files: used };
}

/** Reads the member's chosen files (a .zip or CSVs) for the chosen site. */
export async function readExport(source: ImportSource, fileList: File[]): Promise<ParseResult> {
  const files = new Map<string, string>();
  for (const f of fileList) {
    if (/\.zip$/i.test(f.name)) for (const [n, t] of await readZip(await f.arrayBuffer())) files.set(n, t);
    else files.set(f.name, await f.text());
  }
  if (!files.size) throw new Error('No CSV files found in what you chose.');
  return source === 'letterboxd' ? parseLetterboxd(files) : source === 'imdb' ? parseImdb(files) : parseGenericCsv(files);
}
