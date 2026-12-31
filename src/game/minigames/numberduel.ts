import type { NumberDuelMini, PlayerId } from '../types';

export const NUMBER_DUEL = {
  maxQuestions: 7,
  loserSips: 2,
  /** erlaubte Zahlen */
  range: { age: [0, 120], money: [0, 10_000_000] } as Record<NumberDuelMini['topic'], [number, number]>,
};

export const DUEL_TOPICS: Record<NumberDuelMini['topic'], { label: string; unit: string; examples: string[] }> = {
  age: {
    label: 'Alter',
    unit: 'Jahre',
    examples: ['Dürfte ich schon Auto fahren?', 'Würdest du jemanden in diesem Alter daten?', 'Wäre es komisch, wenn ich jedes Wochenende feiern gehe?'],
  },
  money: {
    label: 'Geldbetrag',
    unit: '€',
    examples: ['Könnte ich mir davon ein Auto kaufen?', 'Reicht das für eine Woche Urlaub?', 'Würdest du dafür einen Tag lang Socken essen?'],
  },
};

export function cleanDuelValue(topic: NumberDuelMini['topic'], value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) return null;
  const [min, max] = NUMBER_DUEL.range[topic];
  return value >= min && value <= max ? value : null;
}

export function formatDuelValue(topic: NumberDuelMini['topic'], n: number) {
  return topic === 'age' ? `${n} ${n === 1 ? 'Jahr' : 'Jahre'}` : `${n.toLocaleString('de-DE')} €`;
}

/** Die andere Person im Duell */
export const opponent = (m: NumberDuelMini, id: PlayerId) => (m.duelists[0] === id ? m.duelists[1] : m.duelists[0]);
