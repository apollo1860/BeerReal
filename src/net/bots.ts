import { clearNotes } from '../ui/Notes';
import { clearDrafts } from './drafts';
import { clearLocalPhotos } from './photos';
import { BOT_NAMES, botDecide, newBotMemory, type BotMemory } from '../game/bots';
import { applyAction, createGame } from '../game/engine';
import { randInt, uid } from '../game/random';
import type { Action, ClientAction, GameState, PlayerId } from '../game/types';
import { viewFor } from '../game/view';
import { BaseConnection, errorMessage } from './base';
import type { Session } from './types';

/**
 * Testmodus: Ein Raum, der komplett in diesem Browser läuft – ohne Firebase, ohne weitere Tabs.
 * Alle anderen Spieler sind Bots. Zum Prüfen der Logik kann man in die Sicht jedes Spielers
 * wechseln, die Zeit vorspulen und den Autopiloten einschalten.
 */

export const TEST_CODE = 'TEST';
const STORAGE_KEY = 'beerreal:test';
const TICK_MS = 400;

export type BotSpeed = 'slow' | 'normal' | 'fast';
const THINK_MS: Record<BotSpeed, [number, number]> = { slow: [3000, 7000], normal: [1200, 3500], fast: [300, 800] };

interface Saved {
  state: GameState;
  me: PlayerId;
  controlled: PlayerId;
  shift: number;
  autopilot: boolean;
  speed: BotSpeed;
}

export class BotConnection extends BaseConnection {
  private state: GameState;
  /** eigener Spieler (Host) */
  readonly me: PlayerId;
  /** in wessen Sicht man gerade spielt */
  controlled: PlayerId;
  /** Zeitsprung: so viel ist die Spieluhr der echten Uhr voraus */
  private shift: number;
  autopilot: boolean;
  speed: BotSpeed;
  private memory = new Map<PlayerId, BotMemory>();
  private nextThink = new Map<PlayerId, number>();
  private timer: number;

  constructor(session: Session, saved: Saved) {
    super(session);
    this.state = saved.state;
    this.me = saved.me;
    this.controlled = saved.controlled;
    this.shift = saved.shift;
    this.autopilot = saved.autopilot;
    this.speed = saved.speed;
    this.offset = this.shift;
    this.timer = window.setInterval(() => this.loop(), TICK_MS);
    this.publish();
  }

  private now() {
    return Date.now() + this.shift;
  }

  /** Volle Wahrheit für die Test-Übersicht (inkl. aller geheimen Missionen). */
  fullState(): GameState {
    return this.state;
  }

  isBot(id: PlayerId) {
    return id !== this.me;
  }

  send(action: ClientAction) {
    try {
      this.dispatch({ ...action, by: this.controlled });
    } catch (err) {
      this.emitError(errorMessage(err));
    }
  }

  /** Bots hinzufügen (nur in der Lobby). */
  addBot(wanted?: string) {
    const used = new Set(this.state.players.map((p) => p.name.toLowerCase()));
    let name = wanted?.trim() && !used.has(wanted.trim().toLowerCase()) ? wanted.trim() : undefined;
    name ??= BOT_NAMES.find((n) => !used.has(n.toLowerCase())) ?? `Bot ${this.state.players.length + 1}`;
    try {
      this.dispatch({ type: 'join', by: `bot-${uid()}`, name });
    } catch (err) {
      this.emitError(errorMessage(err));
    }
  }

  removeBot(id: PlayerId) {
    if (id === this.me) return;
    if (this.controlled === id) this.controlled = this.me;
    this.dispatch({ type: 'leave', by: id });
  }

  control(id: PlayerId) {
    if (!this.state.players.some((p) => p.id === id)) return;
    this.controlled = id;
    this.publish();
  }

  setAutopilot(on: boolean) {
    this.autopilot = on;
    this.publish();
  }

  setSpeed(speed: BotSpeed) {
    this.speed = speed;
    this.nextThink.clear();
    this.publish();
  }

  /** Zeit vorspulen: Missionen und Angebote laufen ab, neue werden verschickt. */
  warp(ms: number) {
    this.shift += ms;
    this.offset = this.shift;
    this.dispatch({ type: 'tick' });
    this.publish();
  }

  /** Aktion im Namen eines beliebigen Spielers (für Test-Knöpfe). */
  actAs(by: PlayerId, action: ClientAction) {
    try {
      this.dispatch({ ...action, by });
    } catch (err) {
      this.emitError(errorMessage(err));
    }
  }

  private loop() {
    this.dispatch({ type: 'tick' });
    const now = this.now();
    const [min, max] = THINK_MS[this.speed];
    for (const p of this.state.players) {
      // Die Person, in deren Sicht man spielt, entscheidet selbst – außer im Autopiloten.
      if (p.id === this.controlled && !this.autopilot) continue;
      const due = this.nextThink.get(p.id) ?? 0;
      if (now < due) continue;
      this.nextThink.set(p.id, now + randInt(Math.random, min, max));
      let mem = this.memory.get(p.id);
      if (!mem) this.memory.set(p.id, (mem = newBotMemory()));
      const action = botDecide(this.state, p.id, { now, rng: Math.random, autopilot: this.autopilot }, mem);
      if (!action) continue;
      try {
        this.dispatch({ ...action, by: p.id });
      } catch (err) {
        console.warn(`[Bot ${p.name}]`, action, errorMessage(err));
      }
    }
  }

  private dispatch(action: Action) {
    const next = applyAction(this.state, action, { now: this.now(), rng: Math.random });
    if (next === this.state) return;
    this.state = next;
    if (!this.state.players.some((p) => p.id === this.controlled)) this.controlled = this.me;
    this.publish();
  }

  private publish() {
    this.save();
    this.emitView(viewFor(this.state, this.controlled));
  }

  private save() {
    try {
      const saved: Saved = {
        state: this.state,
        me: this.me,
        controlled: this.controlled,
        shift: this.shift,
        autopilot: this.autopilot,
        speed: this.speed,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // egal – Testmodus läuft auch ohne Speichern
    }
  }

  close() {
    window.clearInterval(this.timer);
    super.close();
  }
}

export function createTestRoom(name: string, botNames: string[]): BotConnection {
  // Neues Testspiel = keine Fotos aus alten Testspielen (Raumcode ist immer TEST)
  clearLocalPhotos(TEST_CODE);
  void clearDrafts(TEST_CODE);
  clearNotes(TEST_CODE);
  const me = uid();
  const state = createGame(TEST_CODE, { id: me, name }, Date.now());
  const session: Session = { code: TEST_CODE, playerId: me, name: state.players[0].name, isHost: true };
  const conn = new BotConnection(session, { state, me, controlled: me, shift: 0, autopilot: false, speed: 'normal' });
  for (const botName of botNames) conn.addBot(botName);
  return conn;
}

export function resumeTestRoom(session: Session): BotConnection {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) throw new Error('Kein Testspiel gespeichert.');
  const saved = JSON.parse(raw) as Saved;
  if (saved.me !== session.playerId) throw new Error('Kein Testspiel gespeichert.');
  return new BotConnection(session, saved);
}

export function clearTestRoom() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // egal
  }
}
