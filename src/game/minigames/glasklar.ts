// Spiellogik aus apollo1860/Glasklar (js/logic.js, js/config.js): Suche nach ganzen Wörtern und Glasfüllung.
import type { GlasklarSubmission } from '../types';

export const GLASKLAR_CONFIG = {
  fillByTier: { 1: 3, 2: 2, 3: 1, 4: 0.3, 5: 0 } as Record<number, number>,
  fillNothing: 3,
  fillTimeout: 3,
  sameAnswerBonusPerPlayer: 1,
  sameAnswerBonusMax: 2,
  maxSips: 10,
  lastAnswerSeconds: 20,
  search: {
    maxResults: 6,
    fuzzyMinLength: 5,
    fuzzyMaxDistance: 1,
    tolerant: { fuzzyMinLength: 4, fuzzy2MinLength: 8, partMinLength: 4, partMinShare: 0.6 },
  },
};

export const TIER_LABELS: Record<number, string> = { 1: 'Sehr naheliegend', 2: 'Naheliegend', 3: 'Solide', 4: 'Selten', 5: 'Sehr selten' };
export const RANK_LABELS: Record<number, string> = { 5: 'Volltreffer', 3: 'Knapp dran', 2: 'Daneben', 1: 'Weit daneben' };

export interface GlasklarAnswer {
  id: string;
  text: string;
  aliases?: string[];
  tier: number;
}

export interface GlasklarQuestion {
  id: string;
  text: string;
  typ?: string;
  answers: GlasklarAnswer[];
}

// ---------------------------------------------------------------- Normalisierung

const UMLAUT_AE: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue' };
const LEADING_ARTICLE = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines)\s+/;

export function normalize(str: string, umlaut: 'ae' | 'a' = 'ae') {
  let s = String(str ?? '').toLowerCase().replace(/ß/g, 'ss');
  if (umlaut === 'ae') s = s.replace(/[äöü]/g, (c) => UMLAUT_AE[c]);
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/[-_/+&.,]/g, ' ');
  s = s.replace(/[^a-z0-9\s]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s.replace(LEADING_ARTICLE, '');
}

const searchKey = (str: string, umlaut: 'ae' | 'a' = 'ae') => normalize(str, umlaut).replace(/ /g, '');

function keyForms(str: string) {
  const a = searchKey(str, 'ae');
  const b = searchKey(str, 'a');
  return a === b ? [a] : [a, b];
}

export function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// ---------------------------------------------------------------- Suche

interface IndexKey {
  label: string;
  isAlias: boolean;
  forms: string[];
}
interface IndexEntry {
  answer: GlasklarAnswer;
  keys: IndexKey[];
}
export type SearchIndex = IndexEntry[] & { tolerant?: boolean };

export function buildSearchIndex(question: GlasklarQuestion): SearchIndex {
  const index: SearchIndex = question.answers.map((answer) => ({
    answer,
    keys: [
      { label: answer.text, isAlias: false, forms: keyForms(answer.text) },
      ...(answer.aliases ?? []).map((al) => ({ label: al, isAlias: true, forms: keyForms(al) })),
    ],
  }));
  index.tolerant = !question.typ;
  return index;
}

const STEM_SUFFIXES = ['nen', 'en', 'er', 'es', 'e', 'n', 's'];
function stem(key: string) {
  for (const suf of STEM_SUFFIXES) if (key.endsWith(suf) && key.length - suf.length >= 3) return key.slice(0, -suf.length);
  return key;
}

function queryWords(query: string) {
  const out = new Set<string>();
  for (const u of ['ae', 'a'] as const) for (const w of normalize(query, u).split(' ')) if (w) out.add(w);
  return [...out];
}

const collator = new Intl.Collator('de', { sensitivity: 'base' });
const compareDe = (a: string, b: string) => collator.compare(a, b);

export interface SearchResult {
  id: string;
  text: string;
  alias: string | null;
  fuzzy: boolean;
}

/** Sucht nur ganze Wörter – kein Durchblättern per Anfangsbuchstabe. */
export function searchAnswers(index: SearchIndex, query: string): SearchResult[] {
  const cfg = GLASKLAR_CONFIG.search;
  const max = cfg.maxResults;
  const qForms = keyForms(query).filter(Boolean);
  if (!qForms.length) return [];

  const toResult = (entry: IndexEntry, key: IndexKey, fuzzy: boolean): SearchResult => ({
    id: entry.answer.id,
    text: entry.answer.text,
    alias: key.isAlias ? key.label : null,
    fuzzy,
  });
  const sortAlpha = (list: SearchResult[]) => list.sort((a, b) => compareDe(a.text, b.text)).slice(0, max);

  const exact: SearchResult[] = [];
  for (const entry of index) {
    const key = entry.keys.find((k) => k.forms.some((f) => qForms.includes(f)));
    if (key) exact.push(toResult(entry, key, false));
  }
  if (exact.length) return sortAlpha(exact);

  const tol = index.tolerant ? cfg.tolerant : null;

  if (tol) {
    const qStems = qForms.map(stem);
    const same: SearchResult[] = [];
    for (const entry of index) {
      const key = entry.keys.find((k) => k.forms.some((f) => qStems.includes(stem(f))));
      if (key) same.push(toResult(entry, key, false));
    }
    if (same.length) return sortAlpha(same);
  }

  const minLen = tol ? tol.fuzzyMinLength : cfg.fuzzyMinLength;
  const maxDistFor = (len: number) => (tol && len >= tol.fuzzy2MinLength ? Math.max(2, cfg.fuzzyMaxDistance) : cfg.fuzzyMaxDistance);
  const fuzzy: (SearchResult & { dist: number })[] = [];
  for (const entry of index) {
    let best: { dist: number; key: IndexKey } | null = null;
    for (const key of entry.keys) {
      for (const f of key.forms) {
        for (const q of qForms) {
          const maxDist = maxDistFor(q.length);
          if (q.length < minLen || Math.abs(f.length - q.length) > maxDist) continue;
          const dist = levenshtein(q, f);
          if (dist <= maxDist && (!best || dist < best.dist || (dist === best.dist && best.key.isAlias && !key.isAlias))) best = { dist, key };
        }
      }
    }
    if (best) fuzzy.push({ ...toResult(entry, best.key, true), dist: best.dist });
  }
  if (fuzzy.length || !tol) {
    fuzzy.sort((a, b) => a.dist - b.dist || compareDe(a.text, b.text));
    return sortAlpha(fuzzy.slice(0, max).map(({ dist: _d, ...r }) => r));
  }

  const words = queryWords(query).filter((w) => w.length >= tol.partMinLength);
  const parts: (SearchResult & { score: number })[] = [];
  for (const entry of index) {
    let best: { score: number; key: IndexKey } | null = null;
    for (const key of entry.keys) {
      for (const f of key.forms) {
        if (f.length < tol.partMinLength) continue;
        for (const q of qForms) {
          let score = 0;
          if (q !== f && q.endsWith(f)) score = f.length / q.length;
          else if (q !== f && f.endsWith(q) && q.length / f.length >= tol.partMinShare) score = q.length / f.length;
          else if (q !== f && q.startsWith(f) && f.length / q.length >= tol.partMinShare) score = f.length / q.length;
          if (score && (!best || score > best.score)) best = { score, key };
        }
        if (words.length > 1 && words.some((w) => w === f || stem(w) === stem(f))) {
          if (!best || best.score < 1) best = { score: 1, key };
        }
      }
    }
    if (best) parts.push({ ...toResult(entry, best.key, true), score: best.score });
  }
  parts.sort((a, b) => b.score - a.score || compareDe(a.text, b.text));
  return sortAlpha(parts.slice(0, max).map(({ score: _s, ...r }) => r));
}

// ---------------------------------------------------------------- Bewertung

const round1 = (x: number) => Math.round((Number(x) || 0) * 10) / 10;

function baseFill(sub: GlasklarSubmission | undefined) {
  const cfg = GLASKLAR_CONFIG;
  if (!sub || sub.type === 'timeout') return cfg.fillTimeout;
  if (sub.type === 'nothing') return cfg.fillNothing;
  return cfg.fillByTier[sub.tier] ?? cfg.fillNothing;
}

export function computeFills(subs: Record<string, GlasklarSubmission>, typ: string) {
  const cfg = GLASKLAR_CONFIG;
  // Bei Ranglisten zählt Wissen, nicht Originalität: kein Aufschlag für gleiche Antworten
  const withBonus = typ !== 'rangliste';
  const counts = new Map<string, number>();
  if (withBonus) for (const s of Object.values(subs)) if (s.type === 'answer') counts.set(s.answerId, (counts.get(s.answerId) ?? 0) + 1);
  const out: Record<string, { base: number; bonus: number; fill: number }> = {};
  for (const [pid, s] of Object.entries(subs)) {
    const base = baseFill(s);
    const same = s.type === 'answer' ? (counts.get(s.answerId) ?? 1) : 1;
    const bonus = withBonus && s.type === 'answer' ? Math.min(Math.max(0, same - 1) * cfg.sameAnswerBonusPerPlayer, cfg.sameAnswerBonusMax) : 0;
    out[pid] = { base, bonus, fill: Math.min(round1(base + bonus), cfg.maxSips) };
  }
  return out;
}

/** Ab ,5 aufrunden, darunter abrunden. */
export const drinkSips = (fill: number) => Math.floor(round1(fill) + 0.5);
export const isMiniSip = (fill: number) => round1(fill) > 0 && drinkSips(fill) === 0;

export function assessment(typ: string, sub: GlasklarSubmission | undefined) {
  if (!sub || sub.type === 'timeout') return 'Keine Antwort';
  if (sub.type === 'nothing') return 'Nichts passt';
  return (typ === 'rangliste' ? RANK_LABELS[sub.tier] : TIER_LABELS[sub.tier]) ?? '';
}
