import { NUMBER_DUEL } from './minigames/numberduel';
import { TWO_MINDS, maexDecider, maexRoller, twoMindsTeam } from './minigames';
import { MAEX_VALUES, maexRank, rollValue } from './minigames/maexchen';
import { buildRace } from './minigames/horses';
import { solution } from './minigames/challenge';
import { glasklarQuestionIfLoaded } from './minigames/glasklarData';
import { pick, randInt, shuffle } from './random';
import type { ClientAction, GameState, MiniMove, PlayerId } from './types';

/**
 * Bots für den Testmodus: Sie entscheiden wie echte Mitspieler, eine Aktion nach der anderen.
 * Gesteuert werden sie von der Test-Verbindung (src/net/bots.ts), die sie in kurzen Abständen fragt.
 */

export const BOT_NAMES = ['Bot Berta', 'Bot Kalle', 'Bot Uschi', 'Bot Ronny', 'Bot Gisela'];

const IMPOSTER_ANSWERS = [
  'Keine Ahnung', 'Pizza', '3', 'Auf jeden Fall', 'Nie im Leben', 'Mein Opa', 'Bier', 'Um 7 Uhr', 'Taylor Swift',
  'Bayern München', 'Hund', 'Jein', '42', 'Vielleicht', 'Mallorca', '5 Euro', 'Mathe', 'Batman',
];

export interface BotMemory {
  /** wann und wie ein Bot seine geheime Mission erledigt */
  missions: Record<string, { at: number; outcome: 'success' | 'fail' }>;
  /** Reaktion auf ein Angebot (pro Runde, weil es weitergereicht wird) */
  offers: Record<string, { at: number; decision: 'accept' | 'decline' | 'ignore' | 'done' | 'chicken' }>;
  /** seit wann eine Karte / ein Mini-Ergebnis zu sehen ist (für den Autopiloten) */
  seen: Record<string, number>;
}

export const newBotMemory = (): BotMemory => ({ missions: {}, offers: {}, seen: {} });

export interface BotContext {
  now: number;
  rng: () => number;
  /** Autopilot: Bots blättern auch weiter und beenden Mini-Runden */
  autopilot: boolean;
}

const chance = (rng: () => number, p: number) => rng() < p;

/** Nächste Aktion eines Bots – oder null, wenn er gerade nichts tun will. */
export function botDecide(s: GameState, me: PlayerId, ctx: BotContext, mem: BotMemory): ClientAction | null {
  if (s.phase !== 'playing') return null;
  const { now, rng } = ctx;
  const others = s.players.filter((p) => p.id !== me);
  const isHost = s.hostId === me;

  // 1. Schlücke verteilen
  const dist = s.distributions.find((d) => d.playerId === me);
  if (dist && others.length > 0) {
    const allocation: Record<PlayerId, number> = {};
    for (let i = 0; i < dist.sips; i++) {
      const target = pick(rng, others).id;
      allocation[target] = (allocation[target] ?? 0) + 1;
    }
    return { type: 'distribute', distributionId: dist.id, allocation };
  }

  // 2. Geheime Mission: irgendwann geschafft oder aufgegeben (kein Zeitlimit)
  const mission = s.missions.find((m) => m.playerId === me && m.status === 'active');
  if (mission) {
    const plan = (mem.missions[mission.id] ??= {
      at: mission.issuedAt + randInt(rng, 1, 8) * 60_000,
      outcome: rng() < 0.6 ? 'success' : 'fail',
    });
    if (now >= plan.at) {
      // Missionen mit eigenem Timer: erst starten, dann nach Ablauf melden
      if (mission.selfTimer && plan.outcome === 'success') {
        if (!mission.selfTimerStartedAt) return { type: 'startMissionTimer', missionId: mission.id };
        if (now < mission.selfTimerStartedAt + (mission.timerSeconds ?? mission.selfTimer) * 1000) return null;
      }
      return { type: 'resolveMission', missionId: mission.id, success: plan.outcome === 'success' };
    }
  }

  // 3. Angebote
  const offer = s.offers.find((o) => o.playerId === me && (o.status === 'pending' || o.status === 'accepted'));
  if (offer) {
    const key = `${offer.id}:${offer.round}:${offer.status}`;
    const plan = (mem.offers[key] ??=
      offer.status === 'pending'
        ? { at: now + randInt(rng, 3, 15) * 1000, decision: rng() < 0.45 ? 'accept' : rng() < 0.8 ? 'decline' : 'ignore' }
        : { at: now + randInt(rng, 5, 20) * 1000, decision: rng() < 0.75 ? 'done' : 'chicken' });
    if (now >= plan.at && plan.decision !== 'ignore') {
      if (offer.status === 'pending') return { type: 'respondOffer', offerId: offer.id, accept: plan.decision === 'accept' };
      return { type: 'completeOffer', offerId: offer.id, done: plan.decision === 'done' };
    }
  }

  // 4. Mini-Runde
  const mini = s.mini;
  if (mini && !mini.result) {
    const move = miniDecision(s, me, isHost, rng, now, mem);
    if (move) return { type: 'mini', miniId: mini.id, move };
    return null;
  }

  // 5. Abstimmungskarte
  const card = s.card;
  if (card?.kind === 'split' && !card.result && !card.votes?.[me]) {
    return { type: 'vote', cardId: card.id, targetId: rng() < 0.5 ? '0' : '1' };
  }
  if (card?.kind === 'vote' && !card.result && !card.votes?.[me]) {
    return { type: 'vote', cardId: card.id, targetId: pick(rng, s.players).id };
  }
  // Activity: Bot ist dran → nach einer Weile melden, ob jemand es erraten hat
  if (card?.activity && !card.activity.outcome && card.activity.performerId === me) {
    const t = (s.timers ?? []).find((x) => x.id === card.timerId);
    if (t && t.endsAt === null) return { type: 'startTimer', timerId: t.id };
    const key = `activity-${card.id}`;
    mem.seen[key] ??= now;
    if (now - mem.seen[key] > 6000) {
      const others = s.players.filter((p) => p.id !== me);
      return { type: 'activityResult', cardId: card.id, guesserId: rng() < 0.7 && others.length ? pick(rng, others).id : null };
    }
  }

  // 6. Autopilot: weiterblättern (nur der Host, damit nicht alle gleichzeitig tippen)
  if (ctx.autopilot && isHost) {
    if (mini?.result) {
      mem.seen[mini.id] ??= now;
      if (now - mem.seen[mini.id] > 4000) return { type: 'finishMini', miniId: mini.id };
    } else if (card && (card.activity ? !!card.activity.outcome : (card.kind !== 'vote' && card.kind !== 'split') || card.result)) {
      mem.seen[card.id] ??= now;
      if (now - mem.seen[card.id] > 3000) return { type: 'nextCard', currentCardId: card.id };
    }
  }
  return null;
}

/** Fester Zufallswert pro Bot und Runde (0..1), damit ein Bot nicht bei jedem Schritt neu würfelt. */
function botSeed(me: PlayerId, roundId: string): number {
  let h = 2166136261;
  for (const ch of `${me}|${roundId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

function miniDecision(s: GameState, me: PlayerId, isHost: boolean, rng: () => number, now: number, mem: BotMemory): MiniMove | null {
  const m = s.mini!;
  switch (m.kind) {
    case 'imposter':
      if (m.phase === 'answer' && !m.answers[me]) return { a: 'answer', text: pick(rng, IMPOSTER_ANSWERS) };
      if (m.phase === 'reveal' && isHost) return { a: 'toVote' };
      if (m.phase === 'vote' && !m.votes[me]) {
        const targets = s.players.filter((p) => p.id !== me);
        return targets.length ? { a: 'vote', targetId: pick(rng, targets).id } : null;
      }
      return null;
    case 'abc': {
      if (m.phase !== 'play' || m.order[m.turn % m.order.length] !== me) return null;
      const free = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((l) => !m.used.includes(l));
      return free.length ? { a: 'letter', letter: pick(rng, free) } : null;
    }
    case 'glasklar': {
      if (m.phase !== 'answer' || m.answers[me]) return null;
      const question = glasklarQuestionIfLoaded(m.categoryId, m.questionId);
      if (question === undefined) return null; // lädt noch
      if (!question || question.answers.length === 0 || chance(rng, 0.12)) return { a: 'glasklar', submission: { type: 'nothing' } };
      const answer = pick(rng, question.answers);
      return { a: 'glasklar', submission: { type: 'answer', answerId: answer.id, label: answer.text, tier: answer.tier } };
    }
    case 'timeline':
      if (m.phase === 'guess' && !m.guesses[me]) return { a: 'guess', guess: chance(rng, 0.5) ? 'earlier' : 'later' };
      if (m.phase === 'reveal' && isHost) return { a: 'next' };
      return null;
    case 'maexchen': {
      const roller = maexRoller(m);
      const decider = maexDecider(m);
      const r = botSeed(me, `${m.id}-${m.round}-${m.turn}-${m.phase}`) % 1200;
      const waited = now - (mem.seen[`mx-${m.id}-${m.round}-${m.turn}-${m.phase}`] ??= now);
      if (waited < 1500 + r) return null;
      if (m.phase === 'roll' && roller === me) return { a: 'roll', round: m.round };
      if (m.phase === 'announce' && roller === me && m.dice) {
        const actual = rollValue(m.dice[0], m.dice[1]);
        const higher = MAEX_VALUES.filter((v) => m.toBeat === null || maexRank(v) > maexRank(m.toBeat));
        // Wahrheit, wenn es reicht – sonst knapp drüber lügen
        if (m.toBeat === null || maexRank(actual) > maexRank(m.toBeat)) return { a: 'announce', value: rng() < 0.15 && higher.length > 1 ? higher[higher.length - 2] : actual };
        return { a: 'announce', value: higher[higher.length - 1] };
      }
      if (m.phase === 'decide' && decider === me && m.announced !== null) {
        const risk = maexRank(m.announced) / MAEX_VALUES.length; // je höher, desto verdächtiger
        return rng() < risk * 0.8 ? { a: 'doubt' } : { a: 'believe' };
      }
      if (m.phase === 'reveal' && roller === me) return { a: 'nextRound', round: m.round };
      return null;
    }
    case 'ehrenlos': {
      if (typeof m.answers[me] === 'number') return null;
      const r = botSeed(me, m.id);
      if ((now - m.startedAt) / 1000 < 5 + (r % 8)) return null;
      // grob daneben: Faktor zwischen 0,3 und 3
      const factor = Math.exp((rng() * 2 - 1) * Math.log(3));
      return { a: 'submit', value: m.answer > 0 ? Math.max(0, Math.round(m.answer * factor)) : randInt(rng, 1, 1000) };
    }
    case 'twominds': {
      const team = twoMindsTeam(m);
      const jitter = (botSeed(me, `${m.id}-${m.round}`) % 1500);
      if (m.phase === 'ready') return m.teams[team].includes(me) && now > m.readyAt + 2500 + jitter ? { a: 'draw', round: m.round } : null;
      // Das andere Team meldet, ob es geklappt hat
      if (m.teams[1 - team].includes(me) && now > m.revealedAt + TWO_MINDS.countdownMs + 2000 + jitter) return { a: 'same', round: m.round, same: rng() < 0.4 };
      return null;
    }
    case 'numberduel': {
      if (!m.duelists.includes(me)) return null;
      const other = m.duelists[0] === me ? m.duelists[1] : m.duelists[0];
      const [min, max] = NUMBER_DUEL.range[m.topic];
      const plausible = m.topic === 'age' ? randInt(rng, 3, 90) : pick(rng, [5, 20, 50, 100, 500, 1000, 5000, 20000, 100000, 1000000]);
      if (m.phase === 'assign') return typeof m.target[other] === 'number' ? null : { a: 'assign', value: Math.min(max, Math.max(min, plausible)) };
      if (typeof m.guesses[me] === 'number') return null;
      if (m.phase === 'ask' && m.asked[me] < NUMBER_DUEL.maxQuestions) return { a: 'asked' };
      // Nach 7 Fragen: ungefähr richtig raten (Bots „hören“ die Antworten nicht wirklich)
      const t = m.target[me];
      const spread = m.topic === 'age' ? randInt(rng, 0, 8) : Math.round(t * rng() * 0.4);
      const guess = Math.min(max, Math.max(min, t + (rng() < 0.5 ? -spread : spread)));
      return { a: 'duelGuess', value: guess };
    }
    case 'horses': {
      if (m.phase !== 'bet' || m.bets[me]) return null;
      const keys = shuffle(rng, Object.keys(m.odds));
      return { a: 'bet', pick: keys[0], stake: randInt(rng, 1, 5) };
    }
    default: {
      if (m.phase !== 'play' || typeof m.answers[me] === 'number') return null;
      const p = m.puzzle;
      // Bots brauchen so lange wie Menschen: erst nach dieser Zeit abgeben
      const r = botSeed(me, m.id);
      const elapsed = (now - m.startedAt) / 1000;
      const needs = { addition: 15 + r * 10, money: 15 + r * 10, memory: 25 + r * 45, beerfill: 4 + r * 8, timestop: (p.kind === 'timestop' ? p.target : 0) + 2 + r * 4 }[p.kind];
      if (elapsed < needs) return null;
      const noise = (spread: number) => (rng() - 0.5) * 2 * spread;
      switch (p.kind) {
        case 'addition':
          return { a: 'submit', value: solution(p) + Math.round(noise(12)) };
        case 'money':
          return { a: 'submit', value: Math.max(0, solution(p) + Math.round(noise(300))) };
        case 'memory':
          return { a: 'submit', value: Math.round(elapsed * 10) / 10 };
        case 'beerfill':
          return { a: 'submit', value: Math.min(1, Math.max(0, p.target + noise(0.25))) };
        case 'timestop':
          return { a: 'submit', value: Math.max(0, p.target + noise(1.5)) };
      }
    }
  }
}

/** Für die Test-Übersicht: wer gewinnt das Rennen (der Seed ist für alle anderen geheim). */
export function raceWinner(s: GameState): string | null {
  const m = s.mini;
  if (!m || m.kind !== 'horses') return null;
  const order = buildRace(m.seed, m.horses).order;
  return m.horses[order[0]]?.name ?? null;
}
