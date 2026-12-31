import { ACTIVITY_WORDS } from './content/activity';
import { BOT_NAMES } from './bots';
import { CARD_KIND_WEIGHTS, CARD_TEMPLATES } from './content/cards';
import { MISSION_TEMPLATES, missionGroup } from './content/missions';
import { OFFER_TEMPLATES } from './content/offers';
import {
  ALL_MINI_KINDS,
  miniDue,
  miniMove,
  miniRemovePlayer,
  miniTick,
  miniTickDue,
  scheduleNextMini,
  startMini,
  type MiniHelpers,
} from './minigames';
import { pick, pickWeighted, randInt, randRange, shuffle } from './random';
import {
  GameError,
  MIN_PLAYERS,
  type Action,
  type ActiveCard,
  type Announcement,
  type CardKind,
  type CardTemplate,
  type EngineContext,
  type GameState,
  type GameTimer,
  type Offer,
  type Player,
  type PlayerId,
  type SecretMission,
  type Settings,
  type Tempo,
} from './types';

/**
 * Die Spiel-Engine ist rein funktional: (Zustand, Aktion) -> neuer Zustand.
 * Sie läuft nur beim Host (lokal) bzw. später in einer Cloud Function /
 * beim Host-Client mit Firebase. Alle Zeiten sind Millisekunden-Timestamps.
 */

const MINUTE = 60_000;
export const OFFER_RESPONSE_MS = 90_000;
export const MAX_PLAYERS = 20;
const FEED_LIMIT = 60;
const RECENT_LIMIT = 80;
const RETRY_MS = 30_000;

/** Abstand zwischen zwei neuen Missionen/Angeboten (in Minuten). */
export const TEMPO_INTERVALS: Record<Tempo, { missions: [number, number]; offers: [number, number] }> = {
  chill: { missions: [3, 6], offers: [4, 8] },
  normal: { missions: [2, 4], offers: [3, 6] },
  chaos: { missions: [1, 2], offers: [1.5, 3] },
};

/** So oft bekommen zwei Leute gleichzeitig eine (unterschiedliche) geheime Mission. */
export const DOUBLE_MISSION_CHANCE = 0.35;

export const DEFAULT_SETTINGS: Settings = {
  tempo: 'normal',
  missionsEnabled: true,
  offersEnabled: true,
  spicy: true,
  miniGames: [...ALL_MINI_KINDS],
};

export function createGame(code: string, host: { id: PlayerId; name: string }, now: number): GameState {
  return {
    code,
    hostId: host.id,
    phase: 'lobby',
    createdAt: now,
    players: [newPlayer(host.id, host.name, now)],
    settings: { ...DEFAULT_SETTINGS },
    card: null,
    cardsPlayed: 0,
    mini: null,
    nextMiniAt: null,
    miniRecent: [],
    offersPausedAt: null,
    rule: null,
    timers: [],
    missions: [],
    offers: [],
    distributions: [],
    feed: [],
    announcements: [],
    nextMissionAt: null,
    nextOfferAt: null,
    recentTemplates: [],
    seq: 0,
  };
}

export function applyAction(state: GameState, action: Action, ctx: EngineContext): GameState {
  if (action.type === 'tick') return tick(state, ctx);

  const s = structuredClone(state);
  const by = action.by;

  if (action.type === 'join') {
    join(s, by, action.name, ctx);
    return s;
  }

  const me = s.players.find((p) => p.id === by);
  if (!me) throw new GameError('Du bist nicht (mehr) in diesem Raum.');

  switch (action.type) {
    case 'activityResult': {
      const card = s.card;
      if (!card?.activity || card.id !== action.cardId || card.activity.outcome) return state;
      const performerId = card.activity.performerId;
      if (by !== performerId && by !== s.hostId) throw new GameError('Das meldet die Person, die dran ist.');
      const performer = playerName(s, performerId);
      const guesser = action.guesserId;
      if (guesser !== null) {
        if (guesser === performerId || !s.players.some((p) => p.id === guesser)) throw new GameError('Unbekannter Spieler.');
        card.activity.outcome = { guesserId: guesser };
        const reason = `Activity: „${card.secret?.text ?? 'Begriff'}“ erraten`;
        addDistribution(s, ctx, performerId, ACTIVITY_SIPS, reason, '🎭', 'Activity!');
        addDistribution(s, ctx, guesser, ACTIVITY_SIPS, reason, '🎭', 'Activity!');
        addFeed(s, ctx, '🎭', `${playerName(s, guesser)} hat „${card.secret?.text}“ erraten – ${performer} und ${playerName(s, guesser)} verteilen je ${sips(ACTIVITY_SIPS)}.`);
      } else {
        card.activity.outcome = { guesserId: null };
        drink(s, performerId, ACTIVITY_SIPS);
        addFeed(s, ctx, '🎭', `Keiner hat „${card.secret?.text}“ erraten – ${performer} trinkt ${sips(ACTIVITY_SIPS)}.`);
      }
      return s;
    }

    case 'leave':
      leave(s, by, ctx);
      return s;

    case 'addBot': {
      requireHost(s, by);
      const used = new Set(s.players.map((p) => p.name.toLowerCase()));
      const wanted = action.name?.trim().slice(0, 20);
      if (wanted && used.has(wanted.toLowerCase())) throw new GameError('Diesen Namen gibt es schon im Raum.');
      const name = wanted || BOT_NAMES.find((n) => !used.has(n.toLowerCase())) || `Bot ${s.players.length + 1}`;
      const id = `bot-${nextId(s, 'b')}`;
      join(s, id, name, ctx);
      s.players.find((p) => p.id === id)!.bot = true;
      return s;
    }

    case 'removeBot': {
      requireHost(s, by);
      if (!s.players.find((p) => p.id === action.playerId)?.bot) throw new GameError('Das ist kein Bot.');
      leave(s, action.playerId, ctx);
      return s;
    }

    case 'updateSettings':
      requireHost(s, by);
      s.settings = { ...s.settings, ...action.settings };
      if (action.settings.miniGames) s.settings.miniGames = action.settings.miniGames.filter((k) => ALL_MINI_KINDS.includes(k));
      return s;

    case 'start':
      requireHost(s, by);
      if (s.phase !== 'lobby') throw new GameError('Das Spiel läuft bereits.');
      if (s.players.length < MIN_PLAYERS) throw new GameError(`Ihr braucht mindestens ${MIN_PLAYERS} Spieler.`);
      s.phase = 'playing';
      s.startedAt = ctx.now;
      s.nextMissionAt = ctx.now + randMinutes(ctx, [0.75, 1.5]);
      s.nextOfferAt = ctx.now + randInt(ctx.rng, 2, 3) * MINUTE;
      addFeed(s, ctx, '🍻', 'Das Spiel beginnt! Handys bereithalten – es kann jederzeit eine geheime Nachricht kommen.');
      scheduleNextMini(s, ctx);
      drawCard(s, ctx);
      return s;

    case 'nextCard':
      requirePlaying(s);
      // Doppelt getippt / veraltet -> ignorieren
      if (s.mini || (s.card?.id ?? null) !== action.currentCardId) return state;
      // Erst die Karten wieder zeigen, von denen man zurückgegangen ist
      if (s.cardForward?.length) {
        pushBack(s, s.card);
        s.card = s.cardForward.pop()!;
        return s;
      }
      if (miniDue(s)) {
        startMini(s, ctx, miniHelpers);
        scheduleNextMini(s, ctx);
      } else {
        drawCard(s, ctx);
      }
      return s;

    case 'startTimer': {
      const timer = (s.timers ?? []).find((t) => t.id === action.timerId);
      if (!timer) throw new GameError('Diesen Timer gibt es nicht mehr.');
      if (timer.endsAt !== null) return state;
      timer.endsAt = ctx.now + timer.durationMs;
      return s;
    }

    case 'prevCard': {
      requirePlaying(s);
      if (s.mini || !s.card || s.card.id !== action.currentCardId) return state;
      const prev = s.cardBack?.pop();
      if (!prev) return state;
      (s.cardForward ??= []).push(s.card);
      s.card = prev;
      return s;
    }

    case 'toggleTimer': {
      const timer = (s.timers ?? []).find((t) => t.id === action.timerId);
      if (!timer) throw new GameError('Diesen Timer gibt es nicht mehr.');
      if (timer.endsAt === null) {
        timer.endsAt = ctx.now + timer.durationMs;
      } else if (timer.pausedLeft != null) {
        timer.endsAt = ctx.now + timer.pausedLeft;
        timer.pausedLeft = null;
      } else if (timer.endsAt > ctx.now) {
        timer.pausedLeft = timer.endsAt - ctx.now;
      } else {
        return state; // schon abgelaufen
      }
      return s;
    }

    case 'startMini':
      requireHost(s, by);
      requirePlaying(s);
      if (s.mini && !s.mini.result) throw new GameError('Es läuft schon eine Mini-Runde.');
      startMini(s, ctx, miniHelpers, action.kind);
      scheduleNextMini(s, ctx);
      return s;

    case 'mini':
      requirePlaying(s);
      if (!s.mini || s.mini.id !== action.miniId) throw new GameError('Diese Mini-Runde ist vorbei.');
      miniMove(s, ctx, miniHelpers, by, action.move);
      return s;

    case 'finishMini':
      requirePlaying(s);
      // Doppelt getippt / veraltet -> ignorieren
      if (!s.mini || s.mini.id !== action.miniId) return state;
      if (!s.mini.result) throw new GameError('Die Mini-Runde läuft noch.');
      s.mini = null;
      resumeOffers(s, ctx);
      drawCard(s, ctx);
      return s;

    case 'vote': {
      requirePlaying(s);
      const card = s.card;
      if (!card || card.id !== action.cardId || !isVoteCard(card)) throw new GameError('Diese Abstimmung ist vorbei.');
      if (card.result) throw new GameError('Die Abstimmung ist schon aufgelöst.');
      if (card.kind === 'split' ? !['0', '1'].includes(action.targetId) : !s.players.some((p) => p.id === action.targetId)) {
        throw new GameError(card.kind === 'split' ? 'Unbekannte Antwort.' : 'Unbekannter Spieler.');
      }
      card.votes = { ...card.votes, [by]: action.targetId };
      if (s.players.every((p) => card.votes?.[p.id])) resolveVote(s, card, ctx);
      return s;
    }

    case 'revealVotes': {
      requirePlaying(s);
      const card = s.card;
      if (!card || card.id !== action.cardId || !isVoteCard(card) || card.result) return state;
      if (Object.keys(card.votes ?? {}).length === 0) throw new GameError('Es hat noch niemand abgestimmt.');
      resolveVote(s, card, ctx);
      return s;
    }

    case 'startMissionTimer': {
      const mission = s.missions.find((m) => m.id === action.missionId);
      if (!mission || mission.playerId !== by) throw new GameError('Mission nicht gefunden.');
      if (mission.status !== 'active') throw new GameError('Diese Mission ist schon vorbei.');
      if (mission.selfTimer) {
        if (mission.selfTimerStartedAt) throw new GameError('Der Timer lief schon – du hast nur einen Versuch.');
        mission.timerSeconds = mission.selfTimer;
      } else {
        const seconds = Math.round(action.seconds ?? 0);
        if (!(seconds >= 10 && seconds <= 3600)) throw new GameError('Wähle eine Dauer zwischen 10 Sekunden und 60 Minuten.');
        mission.timerSeconds = seconds;
      }
      mission.selfTimerStartedAt = ctx.now;
      return s;
    }
    case 'stopMissionTimer': {
      const mission = s.missions.find((m) => m.id === action.missionId);
      if (!mission || mission.playerId !== by) throw new GameError('Mission nicht gefunden.');
      if (mission.selfTimer) throw new GameError('Bei dieser Mission hast du nur einen Versuch.');
      delete mission.selfTimerStartedAt;
      delete mission.timerSeconds;
      return s;
    }
    case 'resolveMission': {
      const mission = s.missions.find((m) => m.id === action.missionId);
      if (!mission || mission.playerId !== by) throw new GameError('Mission nicht gefunden.');
      if (mission.status !== 'active') throw new GameError('Diese Mission ist schon vorbei.');
      mission.resolvedAt = ctx.now;
      if (action.success) {
        mission.status = 'success';
        me.stats.missionsWon++;
        addDistribution(s, ctx, by, mission.reward, `„${mission.text}“`, '🕵️', 'Geheime Mission geschafft!');
        addFeed(s, ctx, '🕵️', `${me.name} hat eine geheime Mission erfüllt: „${mission.text}“ – und darf ${sips(mission.reward)} verteilen!`);
        announce(s, ctx, {
          icon: '🕵️',
          sticky: true,
          title: `${me.name} hat eine geheime Mission geschafft!`,
          text: `„${mission.text}“ – ${me.name} verteilt gleich ${sips(mission.reward)}.`,
          actorId: by,
        });
      } else {
        mission.status = 'failed';
        me.stats.missionsFailed++;
        drink(s, by, mission.penalty);
        addFeed(s, ctx, '🏳️', `${me.name} gibt eine geheime Mission auf: „${mission.text}“ – ${me.name} trinkt ${sips(mission.penalty)}.`);
        announce(s, ctx, {
          icon: '🏳️',
          sticky: true,
          title: `${me.name} gibt eine geheime Mission auf!`,
          text: `Geheime Mission: „${mission.text}“`,
          sips: { [by]: mission.penalty },
          actorId: by,
        });
      }
      return s;
    }

    case 'respondOffer': {
      const offer = s.offers.find((o) => o.id === action.offerId);
      if (!offer || offer.playerId !== by || offer.status !== 'pending') throw new GameError('Dieses Angebot gilt nicht mehr.');
      if (action.accept) {
        offer.status = 'accepted';
        addFeed(s, ctx, '🤝', `${me.name} nimmt das Angebot an: „${offer.text}“ – Belohnung: ${sips(offer.reward)} verteilen.`);
      } else {
        me.stats.offersChickened = (me.stats.offersChickened ?? 0) + 1;
        declineOffer(s, offer, ctx, 'lehnt ab');
      }
      return s;
    }

    case 'completeOffer': {
      const offer = s.offers.find((o) => o.id === action.offerId);
      if (!offer || offer.playerId !== by || offer.status !== 'accepted') throw new GameError('Dieses Angebot gilt nicht mehr.');
      offer.resolvedAt = ctx.now;
      if (action.done) {
        offer.status = 'done';
        me.stats.offersDone++;
        addDistribution(s, ctx, by, offer.reward, `„${offer.text}“`, '📣', 'Angebot erfüllt!');
        addFeed(s, ctx, '✅', `${me.name} hat „${offer.text}“ durchgezogen und verteilt ${sips(offer.reward)}!`);
      } else {
        offer.status = 'chickened';
        if (!offer.fail) me.stats.offersChickened = (me.stats.offersChickened ?? 0) + 1;
        if (offer.fail) {
          drink(s, by, offer.fail.self);
          for (const p of s.players) if (p.id !== by) drink(s, p.id, offer.fail.others);
          addFeed(s, ctx, '🐔', `${me.name} hat „${offer.text}“ nicht geschafft: ${me.name} trinkt ${sips(offer.fail.self)}${offer.fail.others ? `, alle anderen ${sips(offer.fail.others)}` : ''}.`);
        } else {
          drink(s, by, offer.reward);
          addFeed(s, ctx, '🐔', `${me.name} hat gekniffen und trinkt selbst ${sips(offer.reward)}.`);
        }
      }
      return s;
    }

    case 'distribute': {
      const dist = s.distributions.find((d) => d.id === action.distributionId);
      if (!dist || dist.playerId !== by) throw new GameError('Nichts zu verteilen.');
      const entries = Object.entries(action.allocation).filter(([, n]) => n > 0);
      let total = 0;
      for (const [id, n] of entries) {
        if (!Number.isInteger(n)) throw new GameError('Nur ganze Schlücke, bitte.');
        if (!s.players.some((p) => p.id === id)) throw new GameError('Unbekannter Spieler.');
        total += n;
      }
      if (total !== dist.sips) throw new GameError(`Du musst genau ${sips(dist.sips)} verteilen.`);
      for (const [id, n] of entries) drink(s, id, n);
      // An sich selbst verteilte Schlücke zählen als getrunken, nicht als verteilt
      me.stats.sipsGiven += entries.reduce((sum, [id, n]) => (id === by ? sum : sum + n), 0);
      s.distributions = s.distributions.filter((d) => d !== dist);
      const list = entries.map(([id, n]) => `${playerName(s, id)} ${n}`).join(', ');
      addFeed(s, ctx, '🍺', `${me.name} verteilt: ${list}.`);
      announce(s, ctx, {
        icon: dist.icon ?? '🍺',
        // Belohnung für eine geheime Mission: muss jeder selbst wegtippen
        sticky: dist.icon === '🕵️',
        title: dist.title ? `${dist.title} ${me.name} verteilt ${sips(total)}` : `${me.name} verteilt ${sips(total)}`,
        text: dist.reason,
        sips: Object.fromEntries(entries),
        actorId: by,
      });
      return s;
    }

    case 'end':
      requireHost(s, by);
      endGame(s, ctx);
      return s;

    case 'debugSpawn':
      requireHost(s, by);
      requirePlaying(s);
      if (action.what === 'activity') {
        if (s.mini) throw new GameError('Erst die Mini-Runde beenden.');
        s.cardForward = [];
        drawCard(s, ctx, 'activity');
        return s;
      }
      if (action.what === 'mission' && missionsLeft(s) === 0) throw new GameError('Alle geheimen Missionen wurden in diesem Spiel schon gespielt.');
      if (!(action.what === 'mission' ? issueMission(s, ctx) : issueOffer(s, ctx))) {
        throw new GameError('Gerade hat schon jede*r etwas offen.');
      }
      return s;
  }
}

// ---------------------------------------------------------------------------
// Tick: Timer auswerten, neue Missionen/Angebote verschicken
// ---------------------------------------------------------------------------

/** Regeln gelten zufällig so viele Minuten – nie zweimal hintereinander gleich lang. */
export const RULE_MINUTES: [number, number] = [3, 10];
/** So viele Timer laufen höchstens gleichzeitig. */
export const MAX_TIMERS = 4;
/** So lange bleibt ein abgelaufener Timer noch sichtbar („Zeit um!“). */
export const TIMER_GRACE_MS = 8_000;

function addCardTimer(s: GameState, ctx: EngineContext, card: ActiveCard, template: CardTemplate) {
  // Nicht gestartete Timer der vorigen Karte verfallen
  s.timers = (s.timers ?? []).filter((t) => t.endsAt !== null);
  if (!template.timer) return;
  let durationMs: number;
  if (card.kind === 'rule') {
    const last = s.timers.filter((t) => t.kind === 'rule').at(-1);
    let minutes = randRange(ctx.rng, RULE_MINUTES);
    if (last && last.durationMs === minutes * MINUTE) minutes = minutes === RULE_MINUTES[1] ? minutes - 1 : minutes + 1;
    durationMs = minutes * MINUTE;
    card.text = card.text.replace(/^Neue Regel:/, `Neue Regel für ${minutes} Minuten:`);
  } else {
    durationMs = (template.timer.seconds ?? 60) * 1000;
  }
  const timer: GameTimer = {
    id: nextId(s, 't'),
    cardId: card.id,
    kind: card.kind === 'rule' ? 'rule' : 'task',
    label: template.timer.label,
    text: card.text,
    durationMs,
    // Regeln (und Daueraufgaben) gelten sofort, andere Aufgaben-Timer startet man selbst
    endsAt: card.kind === 'rule' || template.timer.auto ? ctx.now + durationMs : null,
  };
  s.timers.push(timer);
  // Zu viele? Die ältesten fliegen raus.
  while (s.timers.length > MAX_TIMERS) s.timers.shift();
  card.timerId = timer.id;
}

export function timersDue(state: GameState, now: number): boolean {
  return (state.timers ?? []).some((t) => t.endsAt !== null && t.pausedLeft == null && t.endsAt + TIMER_GRACE_MS <= now);
}

export function tick(state: GameState, ctx: EngineContext): GameState {
  const { now } = ctx;
  const due =
    timersDue(state, now) ||
    state.missions.some((m) => m.status === 'active' && m.deadline !== null && m.deadline <= now) ||
    (!offersPaused(state) && state.offers.some((o) => o.status === 'pending' && o.respondBy <= now)) ||
    (state.phase === 'playing' && miniTickDue(state, now)) ||
    (state.phase === 'playing' &&
      ((state.settings.missionsEnabled && state.nextMissionAt !== null && state.nextMissionAt <= now) ||
        (!offersPaused(state) && state.settings.offersEnabled && state.nextOfferAt !== null && state.nextOfferAt <= now)));
  if (!due) return state;

  const s = structuredClone(state);

  if (timersDue(s, now)) {
    for (const t of s.timers ?? []) {
      if (t.endsAt === null || t.pausedLeft != null || t.endsAt + TIMER_GRACE_MS > now) continue;
      if (t.kind === 'rule') {
        const ruleText = t.text.replace(/^Neue Regel[^:]*:\s*/, '');
        addFeed(s, ctx, '📜', `Regel vorbei: ${ruleText}`);
        (s.notices ??= []).push({ id: nextId(s, 'n'), icon: '🔔', text: `Regel vorbei: ${ruleText}` });
        if (s.rule?.text === t.text) s.rule = null;
      }
    }
    s.timers = (s.timers ?? []).filter((t) => t.endsAt === null || t.pausedLeft != null || t.endsAt + TIMER_GRACE_MS > now);
  }

  for (const mission of s.missions) {
    if (mission.status !== 'active' || mission.deadline === null || mission.deadline > now) continue;
    mission.status = 'expired';
    mission.resolvedAt = now;
    const player = s.players.find((p) => p.id === mission.playerId);
    if (player) player.stats.missionsFailed++;
    drink(s, mission.playerId, mission.penalty);
    addFeed(s, ctx, '⏰', `${playerName(s, mission.playerId)} hat eine geheime Mission nicht rechtzeitig geschafft: „${mission.text}“ – trinkt ${sips(mission.penalty)}.`);
    announce(s, ctx, {
      icon: '⏰',
          sticky: true,
      title: `${playerName(s, mission.playerId)} hat eine geheime Mission verpennt!`,
      text: `„${mission.text}“`,
      sips: { [mission.playerId]: mission.penalty },
    });
  }

  if (!offersPaused(s)) {
    for (const offer of s.offers) {
      if (offer.status === 'pending' && offer.respondBy <= now) declineOffer(s, offer, ctx, 'hat zu lange gezögert');
    }
  }

  if (s.phase === 'playing') miniTick(s, ctx, miniHelpers);

  if (s.phase === 'playing') {
    const intervals = TEMPO_INTERVALS[s.settings.tempo];
    if (s.settings.missionsEnabled && s.nextMissionAt !== null && s.nextMissionAt <= now) {
      const issued = issueMission(s, ctx);
      if (issued && ctx.rng() < DOUBLE_MISSION_CHANCE) issueMission(s, ctx);
      // Jede Mission gibt es nur einmal pro Spiel – sind alle durch, kommen keine mehr.
      if (missionsLeft(s) === 0) s.nextMissionAt = null;
      else s.nextMissionAt = now + (issued ? randMinutes(ctx, intervals.missions) : RETRY_MS);
    }
    if (!offersPaused(s) && s.settings.offersEnabled && s.nextOfferAt !== null && s.nextOfferAt <= now) {
      const issued = issueOffer(s, ctx);
      s.nextOfferAt = now + (issued ? randMinutes(ctx, intervals.offers) : RETRY_MS);
    }
  }

  return s;
}

// ---------------------------------------------------------------------------
// Spieler
// ---------------------------------------------------------------------------

function newPlayer(id: PlayerId, name: string, now: number): Player {
  return {
    id,
    name: validName(name),
    joinedAt: now,
    stats: { sipsDrunk: 0, sipsGiven: 0, missionsWon: 0, missionsFailed: 0, offersDone: 0, offersChickened: 0 },
  };
}

function validName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 1) throw new GameError('Bitte gib einen Namen ein.');
  if (name.length > 20) throw new GameError('Name ist zu lang (max. 20 Zeichen).');
  return name;
}

function join(s: GameState, id: PlayerId, name: string, ctx: EngineContext) {
  if (s.players.some((p) => p.id === id)) return; // Reconnect
  if (s.phase === 'ended') throw new GameError('Das Spiel ist schon vorbei.');
  if (s.players.length >= MAX_PLAYERS) throw new GameError('Der Raum ist voll.');
  const player = newPlayer(id, name, ctx.now);
  if (s.players.some((p) => p.name.toLowerCase() === player.name.toLowerCase())) {
    throw new GameError('Diesen Namen gibt es schon im Raum.');
  }
  s.players.push(player);
  addFeed(s, ctx, '👋', `${player.name} ist dabei.`);
}

function leave(s: GameState, id: PlayerId, ctx: EngineContext) {
  const name = playerName(s, id);
  if (id === s.hostId) {
    endGame(s, ctx);
    addFeed(s, ctx, '🚪', `${name} (Host) hat den Raum verlassen. Spiel beendet.`);
    return;
  }
  s.players = s.players.filter((p) => p.id !== id);
  for (const m of s.missions) {
    if (m.status === 'active' && (m.playerId === id || m.targetIds.includes(id))) {
      m.status = 'cancelled';
      m.resolvedAt = ctx.now;
    }
  }
  for (const o of s.offers) {
    if ((o.status === 'pending' || o.status === 'accepted') && (o.playerId === id || o.targetIds.includes(id))) {
      o.status = 'vanished';
      o.resolvedAt = ctx.now;
    }
  }
  s.distributions = s.distributions.filter((d) => d.playerId !== id);
  if (s.card?.votes) {
    const votes = Object.entries(s.card.votes).filter(([voter, target]) => voter !== id && target !== id);
    s.card.votes = Object.fromEntries(votes);
  }
  miniRemovePlayer(s, ctx, miniHelpers, id);
  addFeed(s, ctx, '🚪', `${name} hat das Spiel verlassen.`);
}

function endGame(s: GameState, ctx: EngineContext) {
  s.phase = 'ended';
  s.endedAt = ctx.now;
  s.nextMissionAt = null;
  s.nextOfferAt = null;
  for (const m of s.missions) {
    if (m.status === 'active') {
      m.status = 'cancelled';
      m.resolvedAt = ctx.now;
    }
  }
  for (const o of s.offers) {
    if (o.status === 'pending' || o.status === 'accepted') {
      o.status = 'vanished';
      o.resolvedAt = ctx.now;
    }
  }
}

// ---------------------------------------------------------------------------
// Karten
// ---------------------------------------------------------------------------

function cardAllowed(t: CardTemplate, s: GameState): boolean {
  return (t.minPlayers ?? 0) <= s.players.length && (s.settings.spicy || !t.spicy);
}

/** So viele Karten kann man zurückgehen. */
export const CARD_BACK_LIMIT = 20;

function pushBack(s: GameState, card: ActiveCard | null) {
  if (!card) return;
  const back = (s.cardBack ??= []);
  back.push(card);
  if (back.length > CARD_BACK_LIMIT) back.splice(0, back.length - CARD_BACK_LIMIT);
}

/** Activity: so viele Schlücke verteilen beide (erraten) bzw. trinkt die darstellende Person (keiner errät) */
export const ACTIVITY_SIPS = 2;

export function drawCard(s: GameState, ctx: EngineContext, onlyKind?: CardKind): ActiveCard {
  const usedGroups = s.usedCardGroups ?? [];
  const allowed = CARD_TEMPLATES.filter((t) => cardAllowed(t, s) && !(t.group && usedGroups.includes(t.group)));
  const fresh = allowed.filter((t) => !s.recentTemplates.includes(t.id));
  const pool = fresh.length > 0 ? fresh : allowed;

  const kinds = [...new Set(pool.map((t) => t.kind))];
  const kind = onlyKind && kinds.includes(onlyKind) ? onlyKind : pickWeighted<CardKind>(ctx.rng, kinds, (k) => CARD_KIND_WEIGHTS[k]);
  // Varianten einer Gruppe zählen zusammen wie eine Karte
  const ofKind = pool.filter((t) => t.kind === kind);
  const key = pick(ctx.rng, [...new Set(ofKind.map((t) => t.group ?? t.id))]);
  const template = pick(ctx.rng, ofKind.filter((t) => (t.group ?? t.id) === key));
  if (template.group) s.usedCardGroups = [...usedGroups, template.group];

  const players = shuffle(ctx.rng, s.players);
  const n = template.sips ? randRange(ctx.rng, template.sips) : 0;
  const used = new Set<PlayerId>();
  const fill = (raw: string, track: boolean) =>
    raw
      .replace(/\{p([123])\}/g, (_, idx: string) => {
        const p = players[Number(idx) - 1] ?? players[0];
        if (track) used.add(p.id);
        return p.name;
      })
      .replace(/\{n\}/g, String(n));
  const text = fill(template.text, true);

  const card: ActiveCard = {
    id: nextId(s, 'c'),
    templateId: template.id,
    kind: template.kind,
    text,
    sips: n,
    playerIds: [...used],
  };
  // Geheimer Teil nur für {p1} – die Namen darin tauchen öffentlich nicht auf
  if (template.secret) card.secret = { playerId: players[0].id, text: fill(template.secret, false) };
  if (template.activity) {
    // Geheimer Begriff nur für {p1}; möglichst keiner doppelt pro Spiel
    const all = ACTIVITY_WORDS[template.activity];
    const usedWords = s.usedActivityWords ?? [];
    const word = pick(ctx.rng, all.filter((w) => !usedWords.includes(w)).length ? all.filter((w) => !usedWords.includes(w)) : all);
    s.usedActivityWords = [...usedWords, word];
    card.secret = { playerId: players[0].id, text: word };
    card.activity = { mode: template.activity, performerId: players[0].id };
    card.sips = ACTIVITY_SIPS;
  }
  if (card.kind === 'vote' || card.kind === 'split') {
    card.votes = {};
    card.sips = n || 2;
  }
  if (card.kind === 'split') card.options = template.options ?? ['Ja', 'Nein'];
  // Was mit dieser Karte endet („bis zur nächsten Karte/Regel“) → Hinweis
  s.notices = [];
  const ending = (s.effects ?? []).filter((e) => e.end === 'nextCard' || (e.end === 'nextRule' && card.kind === 'rule'));
  for (const e of ending) {
    s.notices.push({ id: nextId(s, 'n'), icon: '🔔', text: e.endText });
    addFeed(s, ctx, '🔔', e.endText);
  }
  s.effects = (s.effects ?? []).filter((e) => !ending.includes(e));
  if (template.until) {
    s.effects.push({
      id: nextId(s, 'e'),
      cardId: card.id,
      end: template.until.end,
      label: fill(template.until.label, false),
      endText: fill(template.until.text, false),
    });
  }

  addCardTimer(s, ctx, card, template);
  if (card.kind === 'rule') s.rule = { text: card.text, setAt: ctx.now };
  if (template.distribute && card.playerIds[0]) {
    addDistribution(s, ctx, card.playerIds[0], n, `„${card.text}“`, '🃏', 'Karte');
  }

  pushBack(s, s.card);
  s.card = card;
  s.cardsPlayed++;
  card.number = s.cardsPlayed;
  remember(s, template.id);
  return card;
}

export const isVoteCard = (card: ActiveCard) => card.kind === 'vote' || card.kind === 'split';

/** Mehrheit gewinnt: Die Minderheit trinkt. Gleichstand: alle trinken. Alle einig: niemand. */
function resolveSplit(s: GameState, card: ActiveCard, ctx: EngineContext) {
  const entries = Object.entries(card.votes ?? {});
  const counts: [number, number] = [0, 0];
  for (const [, choice] of entries) counts[choice === '1' ? 1 : 0]++;
  const [a, b] = card.options ?? ['A', 'B'];
  let loserIds: PlayerId[];
  let text: string;
  if (counts[0] === counts[1]) {
    loserIds = entries.map(([id]) => id);
    text = `Gleichstand bei „${card.text}“ – alle trinken ${sips(card.sips)}.`;
  } else if (counts[0] === 0 || counts[1] === 0) {
    loserIds = [];
    text = `Alle einig bei „${card.text}“ (${counts[0] ? a : b}) – niemand trinkt.`;
  } else {
    const minority = counts[0] < counts[1] ? '0' : '1';
    loserIds = entries.filter(([, c]) => c === minority).map(([id]) => id);
    text = `Minderheit „${minority === '0' ? a : b}“: ${loserIds.map((id) => playerName(s, id)).join(' & ')} ${loserIds.length > 1 ? 'trinken' : 'trinkt'} ${sips(card.sips)}.`;
  }
  card.result = { loserIds, votes: Math.min(...counts), counts };
  for (const id of loserIds) drink(s, id, card.sips);
  addFeed(s, ctx, '⚖️', text);
}

function resolveVote(s: GameState, card: ActiveCard, ctx: EngineContext) {
  if (card.kind === 'split') return resolveSplit(s, card, ctx);
  const counts = new Map<PlayerId, number>();
  for (const target of Object.values(card.votes ?? {})) counts.set(target, (counts.get(target) ?? 0) + 1);
  const max = Math.max(...counts.values());
  const loserIds = [...counts.entries()].filter(([, n]) => n === max).map(([id]) => id);
  card.result = { loserIds, votes: max };
  for (const id of loserIds) drink(s, id, card.sips);
  const names = loserIds.map((id) => playerName(s, id)).join(' & ');
  addFeed(s, ctx, '🗳️', `${names} ${loserIds.length > 1 ? 'trinken' : 'trinkt'} ${sips(card.sips)} (${max} Stimme${max === 1 ? '' : 'n'}).`);
}

// ---------------------------------------------------------------------------
// Geheime Missionen
// ---------------------------------------------------------------------------

/** Wählt unter den Kandidaten diejenigen, die bisher am seltensten dran waren. */
function leastServed(candidates: Player[], count: (p: Player) => number): Player[] {
  const min = Math.min(...candidates.map(count));
  return candidates.filter((p) => count(p) === min);
}

/** Wahrscheinlichkeit, dass bei Missionen mit beiden Varianten die ohne Zielperson kommt. */
export const NO_TARGET_CHANCE = 0.65;

const TEMPLATE_BY_ID = new Map(MISSION_TEMPLATES.map((t) => [t.id, t]));

/**
 * Missionen, deren Gruppe in diesem Spiel noch nie vorkam: Jede Mission gibt es
 * nur einmal pro Spiel, und von Varianten (mit/ohne Zielperson, Künstler …) nur eine.
 */
function unusedMissions(s: GameState) {
  const used = new Set(
    s.missions.map((m) => {
      const t = TEMPLATE_BY_ID.get(m.templateId);
      return t ? missionGroup(t) : m.templateId;
    }),
  );
  return MISSION_TEMPLATES.filter((t) => (s.settings.spicy || !t.spicy) && !used.has(missionGroup(t)));
}

export function missionsLeft(s: GameState): number {
  return new Set(unusedMissions(s).map(missionGroup)).size;
}

export function issueMission(s: GameState, ctx: EngineContext): SecretMission | null {
  // Niemand darf zwei geheime Missionen gleichzeitig haben.
  const busy = new Set(s.missions.filter((m) => m.status === 'active').map((m) => m.playerId));
  const candidates = s.players.filter((p) => !busy.has(p.id));
  const fresh = unusedMissions(s);
  if (candidates.length === 0 || s.players.length < 2 || fresh.length === 0) return null;

  const player = pick(ctx.rng, leastServed(candidates, (p) => s.missions.filter((m) => m.playerId === p.id).length));
  // Erst die Mission (Gruppe) wählen, dann die Variante: ohne Zielperson zu 65 %.
  const group = pick(ctx.rng, [...new Set(fresh.map(missionGroup))]);
  const variants = fresh.filter((t) => missionGroup(t) === group);
  const targeted = variants.filter((t) => t.text.includes('{t}'));
  const open = variants.filter((t) => !t.text.includes('{t}'));
  const pool = targeted.length > 0 && open.length > 0 ? (ctx.rng() < NO_TARGET_CHANCE ? open : targeted) : variants;
  const template = pick(ctx.rng, pool);

  const targetIds: PlayerId[] = [];
  let text = template.text;
  if (text.includes('{t}')) {
    const target = pick(ctx.rng, s.players.filter((p) => p.id !== player.id));
    targetIds.push(target.id);
    text = text.replace(/\{t\}/g, target.name);
  }

  const mission: SecretMission = {
    id: nextId(s, 'm'),
    templateId: template.id,
    playerId: player.id,
    targetIds,
    text,
    proof: template.proof,
    reward: randRange(ctx.rng, template.reward),
    penalty: randRange(ctx.rng, template.penalty),
    issuedAt: ctx.now,
    // Kein Zeitlimit mehr: Wer es nicht schafft, gibt irgendwann selbst auf.
    deadline: null,
    status: 'active',
    ...(template.selfTimer ? { selfTimer: template.selfTimer } : {}),
  };
  s.missions.push(mission);
  remember(s, template.id);
  return mission;
}

// ---------------------------------------------------------------------------
// Offene Angebote
// ---------------------------------------------------------------------------

export function offersPaused(s: GameState): boolean {
  return s.offersPausedAt !== null && s.offersPausedAt !== undefined;
}

/** Nach der Mini-Runde: Fristen um die Pause verschieben, damit niemand Zeit verliert. */
function resumeOffers(s: GameState, ctx: EngineContext) {
  if (!offersPaused(s)) return;
  const pausedAt = s.offersPausedAt!;
  const shift = Math.max(0, ctx.now - pausedAt);
  for (const offer of s.offers) {
    if (offer.status !== 'pending') continue;
    // Während der Pause weitergereicht: volle Bedenkzeit ab jetzt
    offer.respondBy = offer.issuedAt >= pausedAt ? ctx.now + OFFER_RESPONSE_MS : offer.respondBy + shift;
  }
  if (s.nextOfferAt !== null) s.nextOfferAt += shift;
  s.offersPausedAt = null;
}

function hasOpenOffer(s: GameState, id: PlayerId): boolean {
  return s.offers.some((o) => o.playerId === id && (o.status === 'pending' || o.status === 'accepted'));
}

function renderOffer(s: GameState, offer: Offer, ctx: EngineContext) {
  const template = OFFER_TEMPLATES.find((t) => t.id === offer.templateId);
  if (!template) return;
  offer.targetIds = [];
  offer.text = template.text;
  if (template.text.includes('{t}')) {
    const target = pick(ctx.rng, s.players.filter((p) => p.id !== offer.playerId));
    offer.targetIds = [target.id];
    offer.text = template.text.replace(/\{t\}/g, target.name);
  }
}

export function issueOffer(s: GameState, ctx: EngineContext): Offer | null {
  const candidates = s.players.filter((p) => !hasOpenOffer(s, p.id));
  if (candidates.length === 0 || s.players.length < 2) return null;

  const player = pick(ctx.rng, leastServed(candidates, (p) => s.offers.filter((o) => o.playerId === p.id).length));
  const allowed = OFFER_TEMPLATES.filter((t) => s.settings.spicy || !t.spicy);
  const fresh = allowed.filter((t) => !s.recentTemplates.includes(t.id));
  const template = pick(ctx.rng, fresh.length > 0 ? fresh : allowed);

  const offer: Offer = {
    id: nextId(s, 'o'),
    templateId: template.id,
    text: template.text,
    ...(template.fail ? { fail: template.fail } : {}),
    ...(template.copy ? { copy: template.copy } : {}),
    targetIds: [],
    reward: randRange(ctx.rng, template.reward),
    playerId: player.id,
    declinedBy: [],
    // wird zwischen 1 und 5 Mal erhöht weitergereicht, bevor es verfällt
    escalationsLeft: randInt(ctx.rng, 1, 5),
    round: 1,
    status: 'pending',
    issuedAt: ctx.now,
    respondBy: ctx.now + OFFER_RESPONSE_MS,
  };
  renderOffer(s, offer, ctx);
  s.offers.push(offer);
  remember(s, template.id);
  addFeed(s, ctx, '📣', `Neues Angebot für ${player.name}: „${offer.text}“ – ${sips(offer.reward)} verteilen.`);
  return offer;
}

function declineOffer(s: GameState, offer: Offer, ctx: EngineContext, verb: string) {
  const prevName = playerName(s, offer.playerId);
  offer.declinedBy.push(offer.playerId);

  const candidates = s.players.filter((p) => !offer.declinedBy.includes(p.id) && !hasOpenOffer(s, p.id));
  if (offer.escalationsLeft <= 0 || candidates.length === 0) {
    offer.status = 'vanished';
    offer.resolvedAt = ctx.now;
    addFeed(s, ctx, '💨', `${prevName} ${verb}. Niemand will – das Angebot „${offer.text}“ ist verschwunden.`);
    return;
  }

  const next = pick(ctx.rng, candidates);
  offer.escalationsLeft--;
  offer.round++;
  offer.reward += randInt(ctx.rng, 1, 2);
  offer.playerId = next.id;
  offer.issuedAt = ctx.now;
  offer.respondBy = ctx.now + OFFER_RESPONSE_MS;
  if (offer.targetIds.includes(next.id)) renderOffer(s, offer, ctx);
  addFeed(s, ctx, '📈', `${prevName} ${verb}. Das Angebot geht an ${next.name} – jetzt für ${sips(offer.reward)}!`);
}

// ---------------------------------------------------------------------------
// Helfer
// ---------------------------------------------------------------------------

const miniHelpers: MiniHelpers = {
  drink: (s, id, n) => drink(s, id, n),
  give: (s, ctx, id, n, reason) => addDistribution(s, ctx, id, n, reason, '🎲', 'Gewinn in der Mini-Runde!'),
  feed: (s, ctx, icon, text) => addFeed(s, ctx, icon, text),
  nextId: (s, prefix) => nextId(s, prefix),
  name: (s, id) => playerName(s, id),
};

function addDistribution(
  s: GameState,
  ctx: EngineContext,
  playerId: PlayerId,
  amount: number,
  reason: string,
  icon: string,
  title: string,
) {
  if (amount <= 0 || s.players.length < 2) return;
  s.distributions.push({ id: nextId(s, 'd'), playerId, sips: amount, reason, icon, title, createdAt: ctx.now });
}

function drink(s: GameState, id: PlayerId, amount: number) {
  const player = s.players.find((p) => p.id === id);
  if (player) player.stats.sipsDrunk += amount;
}

const ANNOUNCEMENT_LIMIT = 15;

function announce(s: GameState, ctx: EngineContext, a: Omit<Announcement, 'id' | 'at'>) {
  // ältere gespeicherte Spielstände haben das Feld noch nicht
  s.announcements ??= [];
  s.announcements.push({ id: nextId(s, 'a'), at: ctx.now, ...a });
  if (s.announcements.length > ANNOUNCEMENT_LIMIT) s.announcements.splice(0, s.announcements.length - ANNOUNCEMENT_LIMIT);
}

function addFeed(s: GameState, ctx: EngineContext, icon: string, text: string) {
  s.feed.unshift({ id: nextId(s, 'f'), at: ctx.now, icon, text });
  if (s.feed.length > FEED_LIMIT) s.feed.length = FEED_LIMIT;
}

function remember(s: GameState, templateId: string) {
  s.recentTemplates.push(templateId);
  if (s.recentTemplates.length > RECENT_LIMIT) s.recentTemplates.splice(0, s.recentTemplates.length - RECENT_LIMIT);
}

function nextId(s: GameState, prefix: string): string {
  s.seq++;
  return `${prefix}${s.seq}`;
}

function randMinutes(ctx: EngineContext, [min, max]: [number, number]): number {
  return Math.round((min + ctx.rng() * (max - min)) * MINUTE);
}

function requireHost(s: GameState, by: PlayerId) {
  if (s.hostId !== by) throw new GameError('Das darf nur der Host.');
}

function requirePlaying(s: GameState) {
  if (s.phase !== 'playing') throw new GameError('Das Spiel läuft gerade nicht.');
}

export function playerName(s: GameState, id: PlayerId): string {
  return s.players.find((p) => p.id === id)?.name ?? 'Jemand';
}

export function sips(n: number): string {
  return `${n} ${n === 1 ? 'Schluck' : 'Schlücke'}`;
}
