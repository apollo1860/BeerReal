import { pick, randInt, shuffle } from '../random';
import type { ChallengeKind, ChallengeMini, ChallengePuzzle, PlayerId } from '../types';

/**
 * Geschicklichkeits-Runden, die alle gleichzeitig auf dem eigenen Handy spielen:
 * Addieren, Geld zählen, Memory, Bierglas füllen, Time Stop.
 * Jeder schickt einen Wert ab; wer am weitesten daneben liegt, trinkt,
 * wer am nächsten dran ist, verteilt.
 */

export const CHALLENGE_KINDS: ChallengeKind[] = ['addition', 'money', 'memory', 'beerfill', 'timestop'];

export const isChallengeKind = (k: string): k is ChallengeKind => (CHALLENGE_KINDS as string[]).includes(k);

export const CHALLENGE_CONFIG = {
  /** So lange sieht man Gleichung bzw. Münzen */
  showSeconds: 12,
  /** Wenn alle bis auf einen fertig sind, hat der Letzte noch so lange (Memory länger) */
  lastCallSeconds: 30,
  memoryLastCallSeconds: 60,
  /** Memory: so viele Paare, nach so vielen Sekunden ist Schluss */
  memoryPairs: 8,
  memoryLimitSeconds: 90,
  /** Pro fehlendem Paar so viele Strafsekunden */
  memoryMissingPenalty: 10,
  /** Bierglas: Inhalt in Litern, Liter pro Sekunde beim Halten */
  beerMax: 1,
  beerRate: 0.16,
  /** Schlücke: Letzter trinkt, Bester verteilt */
  loserSips: 3,
  winnerGives: 2,
};

/** Symbole für Memory (alle haben ein eigenes Icon) */
export const MEMORY_SYMBOLS = ['🍺', '🐔', '🏇', '🍕', '🐟', '⚽', '🎸', '💋', '🎵', '🔥', '⚡', '🌍', '🎲', '🎁', '🔔', '📷', '🎓', '😌'];

export const COIN_VALUES = [1, 2, 5, 10, 20, 50, 100, 200];

export function makePuzzle(kind: ChallengeKind, rng: () => number): ChallengePuzzle {
  switch (kind) {
    case 'addition': {
      const count = randInt(rng, 12, 14);
      const nums = Array.from({ length: count }, () => randInt(rng, 1, 19) * (rng() < 0.3 ? -1 : 1));
      return { kind, nums };
    }
    case 'money': {
      const count = randInt(rng, 18, 20);
      const coins: number[] = [];
      let total = 0;
      for (let i = 0; i < count; i++) {
        const room = 1999 - total - (count - 1 - i);
        const possible = COIN_VALUES.filter((v) => v <= Math.max(1, room));
        const v = pick(rng, possible);
        coins.push(v);
        total += v;
      }
      return { kind, coins: shuffle(rng, coins) };
    }
    case 'memory': {
      const symbols = shuffle(rng, MEMORY_SYMBOLS).slice(0, CHALLENGE_CONFIG.memoryPairs);
      return { kind, deck: shuffle(rng, [...symbols, ...symbols]) };
    }
    case 'beerfill':
      return { kind, target: randInt(rng, 10, 89) / 100 };
    case 'timestop':
      return { kind, target: randInt(rng, 200, 900) / 100 };
  }
}

/** Die richtige Lösung (für Anzeige und Wertung) */
export function solution(p: ChallengePuzzle): number {
  switch (p.kind) {
    case 'addition':
      return p.nums.reduce((a, b) => a + b, 0);
    case 'money':
      return p.coins.reduce((a, b) => a + b, 0);
    case 'memory':
      return 0;
    case 'beerfill':
    case 'timestop':
      return p.target;
  }
}

/** Wie weit daneben (kleiner = besser). Memory: benötigte Sekunden. */
export function deviation(p: ChallengePuzzle, value: number): number {
  if (p.kind === 'memory') return value;
  const d = Math.abs(value - solution(p));
  return Math.round(d * 1000) / 1000;
}

/** Eingaben in einen gültigen Bereich bringen */
export function cleanValue(kind: ChallengeKind, value: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  switch (kind) {
    case 'addition':
      return Math.max(-9999, Math.min(9999, Math.round(value)));
    case 'money':
      return Math.max(0, Math.min(99999, Math.round(value)));
    case 'memory': {
      const max = CHALLENGE_CONFIG.memoryLimitSeconds + CHALLENGE_CONFIG.memoryPairs * CHALLENGE_CONFIG.memoryMissingPenalty;
      return Math.max(0, Math.min(max, Math.round(value * 100) / 100));
    }
    case 'beerfill':
      return Math.max(0, Math.min(CHALLENGE_CONFIG.beerMax, Math.round(value * 1000) / 1000));
    case 'timestop':
      return Math.max(0, Math.min(600, Math.round(value * 100) / 100));
  }
}

export interface ChallengeRanking {
  /** Beste zuerst; wer nichts abgegeben hat, steht hinten */
  rows: { id: PlayerId; value: number | null; diff: number | null }[];
  winners: PlayerId[];
  losers: PlayerId[];
}

export function rankChallenge(m: ChallengeMini, ids: PlayerId[]): ChallengeRanking {
  const rows = ids.map((id) => {
    const value = m.answers[id];
    const has = typeof value === 'number';
    return { id, value: has ? value : null, diff: has ? deviation(m.puzzle, value) : null };
  });
  rows.sort((a, b) => (a.diff ?? Infinity) - (b.diff ?? Infinity));
  const score = (r: (typeof rows)[number]) => r.diff ?? Infinity;
  const best = rows.length ? score(rows[0]) : Infinity;
  const worst = rows.length ? score(rows[rows.length - 1]) : Infinity;
  // Alle gleich gut: niemand trinkt, niemand verteilt
  if (best === worst) return { rows, winners: [], losers: [] };
  return {
    rows,
    winners: rows.filter((r) => score(r) === best).map((r) => r.id),
    losers: rows.filter((r) => score(r) === worst).map((r) => r.id),
  };
}

const euro = (cents: number) => `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')} €`;

/** Wert so anzeigen, wie er im Spiel gemeint ist */
export function formatValue(kind: ChallengeKind, value: number): string {
  switch (kind) {
    case 'addition':
      return String(value);
    case 'money':
      return euro(Math.round(value));
    case 'memory':
      return `${value.toFixed(1).replace('.', ',')} s`;
    case 'beerfill':
      return `${value.toFixed(2).replace('.', ',')} l`;
    case 'timestop':
      return `${value.toFixed(2).replace('.', ',')} s`;
  }
}

export function formatDiff(kind: ChallengeKind, diff: number): string {
  switch (kind) {
    case 'addition':
      return diff === 0 ? 'exakt' : `± ${diff}`;
    case 'money':
      return diff === 0 ? 'exakt' : `± ${euro(Math.round(diff))}`;
    case 'memory':
      return formatValue(kind, diff);
    case 'beerfill':
      return diff === 0 ? 'exakt' : `± ${diff.toFixed(2).replace('.', ',')} l`;
    case 'timestop':
      return diff === 0 ? 'exakt' : `± ${diff.toFixed(2).replace('.', ',')} s`;
  }
}
