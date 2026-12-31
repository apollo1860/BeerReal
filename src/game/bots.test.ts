import { ALL_MINI_KINDS, MINI_GAMES } from './minigames';
import { describe, expect, it, vi } from 'vitest';
import { BOT_NAMES, botDecide, newBotMemory, type BotMemory } from './bots';
import { applyAction, createGame } from './engine';
import { seededRng } from './random';
import { GameError, type Action, type GameState } from './types';
import { viewFor } from './view';

// Glasklar-Antworten werden im Browser nachgeladen – im Test antworten die Bots „Nichts passt“.
vi.mock('./minigames/glasklarData', () => ({ glasklarQuestionIfLoaded: () => null }));

function simulate(players: number, seed: number, minutes: number) {
  const rng = seededRng(seed);
  let now = 1_000_000;
  let s: GameState = createGame('TEST', { id: 'p0', name: 'Host' }, now);
  for (let i = 1; i < players; i++) s = applyAction(s, { type: 'join', by: `p${i}`, name: BOT_NAMES[i - 1] }, { now, rng });
  s = applyAction(s, { type: 'start', by: 'p0' }, { now, rng });

  const memory = new Map<string, BotMemory>(s.players.map((p) => [p.id, newBotMemory()]));
  const rejected: string[] = [];
  const kinds = new Set<string>();
  let cards = 0;
  const end = now + minutes * 60_000;

  while (now < end) {
    now += 500;
    s = applyAction(s, { type: 'tick' }, { now, rng });
    for (const p of s.players) {
      if (rng() < 0.5) continue; // nicht alle Bots denken gleichzeitig
      const action = botDecide(s, p.id, { now, rng, autopilot: true }, memory.get(p.id)!);
      if (!action) continue;
      try {
        const before = s;
        s = applyAction(s, { ...action, by: p.id } as Action, { now, rng });
        if (action.type === 'nextCard' && s !== before) cards++;
      } catch (err) {
        if (!(err instanceof GameError)) throw err;
        rejected.push(`${action.type}: ${err.message}`);
      }
      if (s.mini) kinds.add(s.mini.kind);
    }
    // Sichtbarkeit darf nie abstürzen
    viewFor(s, 'p1');
  }
  return { s, rejected, kinds, cards };
}

describe('Bots im Autopiloten', () => {
  it('spielen 90 Minuten mit 4 Spielern ohne Hänger: Karten, Mini-Runden, Missionen, Angebote', () => {
    const { s, rejected, kinds, cards } = simulate(4, 5, 90);
    expect(rejected).toEqual([]);
    expect(cards).toBeGreaterThan(100);
    expect([...kinds].sort()).toEqual([...ALL_MINI_KINDS].sort());
    expect(s.missions.filter((m) => m.status === 'success').length).toBeGreaterThan(0);
    expect(s.missions.filter((m) => m.status === 'failed').length).toBeGreaterThan(0);
    expect(s.missions.filter((m) => m.status === 'expired')).toHaveLength(0);
    expect(s.offers.filter((o) => o.status === 'done').length).toBeGreaterThan(0);
    expect(s.offers.filter((o) => o.round > 1).length).toBeGreaterThan(0);
    // Regeln, die nie verletzt sein dürfen
    for (const p of s.players) {
      expect(s.missions.filter((m) => m.playerId === p.id && m.status === 'active').length).toBeLessThanOrEqual(1);
      expect(s.offers.filter((o) => o.playerId === p.id && (o.status === 'pending' || o.status === 'accepted')).length).toBeLessThanOrEqual(1);
      expect(p.stats.sipsDrunk).toBeGreaterThan(0);
    }
    for (const o of s.offers) expect(o.round).toBeLessThanOrEqual(6);
  });

  it('funktioniert auch zu zweit (ohne Imposter und Team-Spiele)', () => {
    const { rejected, kinds, cards } = simulate(2, 9, 45);
    expect(rejected).toEqual([]);
    expect(cards).toBeGreaterThan(50);
    expect(kinds.has('imposter')).toBe(false);
    expect(kinds.has('twominds')).toBe(false);
    expect(kinds.size).toBe(MINI_GAMES.filter((m) => m.minPlayers <= 2).length);
  });
});
