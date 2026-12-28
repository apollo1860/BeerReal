import { botDecide, newBotMemory, type BotMemory } from '../game/bots';
import { errorMessage } from './base';
import { randInt } from '../game/random';
import type { Action, GameState, PlayerId } from '../game/types';

/** So lange überlegen Bots in echten Runden (ms) – etwa wie Menschen. */
const THINK_MS: [number, number] = [2500, 7000];

/**
 * Lässt die Bots eines echten Raums mitspielen. Läuft beim Host: Er fragt die
 * Bots in kurzen Abständen nach ihrer nächsten Aktion und führt sie aus.
 */
export class BotDriver {
  private memory = new Map<PlayerId, BotMemory>();
  private nextThink = new Map<PlayerId, number>();

  constructor(
    private getState: () => GameState,
    private dispatch: (action: Action) => void,
    private now: () => number,
  ) {}

  step() {
    const state = this.getState();
    const now = this.now();
    for (const p of state.players) {
      if (!p.bot) continue;
      const due = this.nextThink.get(p.id);
      if (due === undefined) {
        this.nextThink.set(p.id, now + randInt(Math.random, ...THINK_MS));
        continue;
      }
      if (now < due) continue;
      this.nextThink.set(p.id, now + randInt(Math.random, ...THINK_MS));
      let mem = this.memory.get(p.id);
      if (!mem) this.memory.set(p.id, (mem = newBotMemory()));
      const action = botDecide(this.getState(), p.id, { now, rng: Math.random, autopilot: false }, mem);
      if (!action) continue;
      try {
        this.dispatch({ ...action, by: p.id });
      } catch (err) {
        console.warn(`[Bot ${p.name}]`, action, errorMessage(err));
      }
    }
  }
}
