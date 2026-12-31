import { ABC_CATEGORIES } from '../content/abc';
import { GLASKLAR_QUESTIONS } from '../content/glasklar';
import { IMPOSTER_CATEGORIES } from '../content/imposter';
import { SONGS } from '../content/songs';
import { TWO_MINDS_CATEGORIES } from '../content/twominds';
import { EHRENLOS_QUESTIONS } from '../content/ehrenlos';
import { pick, randInt, shuffle } from '../random';
import {
  GameError,
  type AbcMini,
  type ChallengeMini,
  type EngineContext,
  type GameState,
  type GlasklarMini,
  type HorsesMini,
  type ImposterMini,
  type MiniGame,
  type MiniKind,
  type MiniMove,
  type MiniResult,
  type PlayerId,
  type TimelineGuess,
  type TimelineMini,
  NumberDuelMini,
  TwoMindsMini,
  EhrenlosMini,
  MaexchenMini,
} from '../types';
import { GLASKLAR_CONFIG, computeFills, drinkSips } from './glasklar';
import { CHALLENGE_CONFIG, cleanValue, formatDiff, isChallengeKind, makePuzzle, rankChallenge } from './challenge';
import { MAX_STAKE, betLabel, betWon, buildRace, drawHorses, possibleGain } from './horses';
import { NUMBER_DUEL, cleanDuelValue, formatDuelValue, opponent } from './numberduel';
import { MAEXCHEN, maexName, rollValue } from './maexchen';

/**
 * Mini-Runden: eigene Spiele, die zwischen den Karten eine Runde lang laufen.
 * Alles hier ist rein funktional und arbeitet auf dem (schon kopierten) Zustand.
 */

export interface MiniInfo {
  kind: MiniKind;
  name: string;
  icon: string;
  tagline: string;
  minPlayers: number;
}

export const MINI_GAMES: MiniInfo[] = [
  { kind: 'imposter', name: 'Find the Imposter', icon: '🕵️', tagline: 'Einer hat eine andere Frage. Findet ihn!', minPlayers: 3 },
  { kind: 'abc', name: 'Von A bis Z', icon: '🔤', tagline: 'Reihum etwas nennen, bis der geheime Wecker klingelt.', minPlayers: 2 },
  { kind: 'glasklar', name: 'Glasklar', icon: '🥛', tagline: 'Je offensichtlicher die Antwort, desto voller das Glas.', minPlayers: 2 },
  { kind: 'timeline', name: 'Früher oder Später', icon: '🎵', tagline: 'Erschien das Lied früher oder später als das davor?', minPlayers: 2 },
  { kind: 'horses', name: 'Drinkico Pferderennen', icon: '🏇', tagline: 'Wetten, zuschauen, trinken.', minPlayers: 2 },
  { kind: 'addition', name: 'Addieren', icon: '➕', tagline: '12 Sekunden Zahlen sehen, dann das Ergebnis tippen.', minPlayers: 2 },
  { kind: 'money', name: 'Geld zählen', icon: '🤑', tagline: '12 Sekunden Münzen sehen, dann den Betrag tippen.', minPlayers: 2 },
  { kind: 'memory', name: 'Memory', icon: '🃏', tagline: 'Alle Paare finden – wer am längsten braucht, trinkt.', minPlayers: 2 },
  { kind: 'beerfill', name: 'Bierglas füllen', icon: '🍺', tagline: 'Gedrückt halten und genau die Zielmenge einschenken.', minPlayers: 2 },
  { kind: 'timestop', name: 'Time Stop', icon: '⏱', tagline: 'Blind genau bei der Zielzeit stoppen.', minPlayers: 2 },
  { kind: 'twominds', name: '2 Dumme 1 Gedanke', icon: '🧠', tagline: 'Zwei Teams, eine Kategorie – 3, 2, 1, sagt alle dasselbe!', minPlayers: 4 },
  { kind: 'maexchen', name: 'Mäxchen', icon: '🎲', tagline: 'Würfeln, ansagen, lügen – 4 schnelle Runden.', minPlayers: 2 },
  { kind: 'ehrenlos', name: 'Ehrenlose Schätzrunde', icon: '💀', tagline: 'Geschmacklose Frage, echte Zahl – wer am nächsten dran ist, verteilt.', minPlayers: 2 },
  { kind: 'numberduel', name: 'Zahlen-Duell', icon: '⚔️', tagline: 'Gebt euch eine geheime Zahl und erratet eure mit max. 7 Fragen.', minPlayers: 2 },
];

export const ALL_MINI_KINDS: MiniKind[] = MINI_GAMES.map((m) => m.kind);

export const miniInfo = (kind: MiniKind) => MINI_GAMES.find((m) => m.kind === kind)!;

/** Nach wie vielen Karten die nächste Mini-Runde kommt. */
export const MINI_GAPS = { chill: [10, 14], normal: [6, 9], chaos: [3, 5] } as const;

const IMPOSTER_CAUGHT_SIPS = 3;
const IMPOSTER_WINS_SIPS = 2;
const TIMELINE_ROUNDS = 5;
const ABC_TIMER_MS: [number, number] = [12_000, 55_000];
const RECENT_LIMIT = 300;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export interface MiniHelpers {
  drink: (s: GameState, id: PlayerId, n: number) => void;
  give: (s: GameState, ctx: EngineContext, id: PlayerId, n: number, reason: string) => void;
  feed: (s: GameState, ctx: EngineContext, icon: string, text: string) => void;
  nextId: (s: GameState, prefix: string) => string;
  name: (s: GameState, id: PlayerId) => string;
}

export function enabledMinis(s: GameState): MiniKind[] {
  return (s.settings.miniGames ?? []).filter((k) => s.players.length >= miniInfo(k).minPlayers);
}

export function scheduleNextMini(s: GameState, ctx: EngineContext) {
  const [min, max] = MINI_GAPS[s.settings.tempo];
  s.nextMiniAt = s.cardsPlayed + randInt(ctx.rng, min, max);
}

export function miniDue(s: GameState): boolean {
  return enabledMinis(s).length > 0 && s.nextMiniAt !== null && s.nextMiniAt !== undefined && s.cardsPlayed >= s.nextMiniAt;
}

function recent(s: GameState): string[] {
  s.miniRecent ??= [];
  return s.miniRecent;
}

function remember(s: GameState, key: string) {
  const list = recent(s);
  list.push(key);
  if (list.length > RECENT_LIMIT) list.splice(0, list.length - RECENT_LIMIT);
}

/** Wählt die Mini-Runde, die am längsten nicht dran war. */
function chooseKind(s: GameState, ctx: EngineContext): MiniKind | null {
  const kinds = enabledMinis(s);
  if (kinds.length === 0) return null;
  const list = recent(s);
  const lastIndex = (k: MiniKind) => list.lastIndexOf(`kind:${k}`);
  const oldest = Math.min(...kinds.map(lastIndex));
  return pick(ctx.rng, kinds.filter((k) => lastIndex(k) === oldest));
}

function freshPick<T>(s: GameState, ctx: EngineContext, items: T[], key: (t: T) => string): T {
  const used = new Set(recent(s));
  const fresh = items.filter((t) => !used.has(key(t)));
  const chosen = pick(ctx.rng, fresh.length > 0 ? fresh : items);
  remember(s, key(chosen));
  return chosen;
}

export function startMini(s: GameState, ctx: EngineContext, h: MiniHelpers, wanted?: MiniKind): MiniGame {
  const kind = wanted ?? chooseKind(s, ctx);
  if (!kind) throw new GameError('Keine Mini-Runde verfügbar.');
  const info = miniInfo(kind);
  if (s.players.length < info.minPlayers) throw new GameError(`${info.name} braucht mindestens ${info.minPlayers} Spieler.`);
  remember(s, `kind:${kind}`);
  const id = h.nextId(s, 'g');
  const base = { id, startedAt: ctx.now };
  let mini: MiniGame;

  switch (kind) {
    case 'imposter': {
      const cat = freshPick(s, ctx, IMPOSTER_CATEGORIES, (c) => `imp:${c.name}`);
      const [question, imposterQuestion] = shuffle(ctx.rng, cat.questions);
      mini = {
        ...base,
        kind,
        phase: 'answer',
        category: cat.name,
        question,
        imposterQuestion,
        imposterId: pick(ctx.rng, s.players).id,
        answers: {},
        votes: {},
      } satisfies ImposterMini;
      break;
    }
    case 'abc': {
      const category = freshPick(s, ctx, ABC_CATEGORIES, (c) => `abc:${c}`);
      mini = {
        ...base,
        kind,
        phase: 'play',
        category,
        used: [],
        clicks: 0,
        order: shuffle(ctx.rng, s.players).map((p) => p.id),
        turn: 0,
        endsAt: ctx.now + randInt(ctx.rng, ABC_TIMER_MS[0], ABC_TIMER_MS[1]),
      } satisfies AbcMini;
      break;
    }
    case 'glasklar': {
      const [questionId, categoryId, text, typ] = freshPick(s, ctx, GLASKLAR_QUESTIONS, (q) => `gk:${q[0]}`);
      mini = { ...base, kind, phase: 'answer', questionId, categoryId, text, typ, answers: {}, lastCallAt: null } satisfies GlasklarMini;
      break;
    }
    case 'timeline': {
      const used = new Set(recent(s));
      const pool = shuffle(ctx.rng, SONGS.filter((song) => !used.has(`song:${song.artist}|${song.title}`)));
      const source = pool.length > 50 ? pool : shuffle(ctx.rng, SONGS);
      // Zwei Lieder hintereinander haben nie dasselbe Jahr.
      const songs = [source[0]];
      for (const song of source) {
        if (songs.length > TIMELINE_ROUNDS) break;
        if (song.year !== songs[songs.length - 1].year && !songs.includes(song)) songs.push(song);
      }
      songs.forEach((song) => remember(s, `song:${song.artist}|${song.title}`));
      mini = {
        ...base,
        kind,
        phase: 'guess',
        songs: songs.map(({ year, artist, title }) => ({ year, artist, title })),
        index: 1,
        rounds: songs.length - 1,
        guesses: {},
        tally: Object.fromEntries(s.players.map((p) => [p.id, 0])),
      } satisfies TimelineMini;
      break;
    }
    case 'addition':
    case 'money':
    case 'memory':
    case 'beerfill':
    case 'timestop': {
      mini = { ...base, kind, phase: 'play', puzzle: makePuzzle(kind, ctx.rng), answers: {}, lastCallAt: null } satisfies ChallengeMini;
      break;
    }
    case 'twominds': {
      const order = shuffle(ctx.rng, s.players).map((p) => p.id);
      const half = Math.ceil(order.length / 2);
      mini = {
        ...base,
        kind,
        teams: [order.slice(0, half), order.slice(half)],
        round: 0,
        rounds: TWO_MINDS.roundsPerTeam * 2,
        phase: 'ready',
        category: '',
        revealedAt: 0,
        readyAt: ctx.now,
        hits: [0, 0],
        log: [],
      } satisfies TwoMindsMini;
      break;
    }
    case 'maexchen': {
      const order = shuffle(ctx.rng, s.players).map((p) => p.id);
      mini = {
        ...base,
        kind,
        order,
        turn: 0,
        round: 0,
        rounds: MAEXCHEN.rounds,
        phase: 'roll',
        dice: null,
        tally: {},
        log: [],
      } satisfies MaexchenMini;
      break;
    }
    case 'ehrenlos': {
      const [question, answer, unit, note] = freshPick(s, ctx, EHRENLOS_QUESTIONS, (q) => `eh:${q[0]}`);
      mini = { ...base, kind, phase: 'play', question, answer, unit, note, answers: {}, lastCallAt: null } satisfies EhrenlosMini;
      break;
    }
    case 'numberduel': {
      const [a, b] = shuffle(ctx.rng, s.players).map((p) => p.id);
      mini = {
        ...base,
        kind,
        topic: ctx.rng() < 0.5 ? 'age' : 'money',
        duelists: [a, b],
        phase: 'assign',
        target: {},
        asked: { [a]: 0, [b]: 0 },
        guesses: {},
      } satisfies NumberDuelMini;
      break;
    }
    case 'horses': {
      const drawn = drawHorses(ctx.rng);
      mini = {
        ...base,
        kind,
        phase: 'bet',
        ...drawn,
        seed: Math.floor(ctx.rng() * 2147483646) + 1,
        bets: {},
      } satisfies HorsesMini;
      break;
    }
  }

  s.mini = mini;
  s.card = null;
  // Angebote ruhen, solange die Mini-Runde läuft (wird in finishMini wieder aufgehoben)
  s.offersPausedAt ??= ctx.now;
  h.feed(s, ctx, info.icon, `Mini-Runde: ${info.name}!`);
  return mini;
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------

export function miniMove(s: GameState, ctx: EngineContext, h: MiniHelpers, by: PlayerId, move: MiniMove) {
  const mini = s.mini;
  if (!mini) throw new GameError('Gerade läuft keine Mini-Runde.');
  // Veraltete Klicks (z. B. doppelt getippt) nach dem Ende einfach ignorieren
  if (mini.result) return;
  const isHost = s.hostId === by;
  const requireHost = () => {
    if (!isHost) throw new GameError('Das darf nur der Host.');
  };

  switch (mini.kind) {
    case 'imposter':
      return imposterMove(s, ctx, h, mini, by, move, requireHost);
    case 'abc':
      return abcMove(s, ctx, h, mini, by, move, isHost);
    case 'glasklar':
      return glasklarMove(s, ctx, h, mini, by, move);
    case 'timeline':
      return timelineMove(s, ctx, h, mini, by, move, requireHost);
    case 'horses':
      return horsesMove(s, ctx, mini, by, move, requireHost);
    case 'maexchen':
      return maexchenMove(s, ctx, h, mini, by, move, requireHost);
    case 'ehrenlos':
      return ehrenlosMove(s, ctx, h, mini, by, move, requireHost);
    case 'twominds':
      return twoMindsMove(s, ctx, h, mini, move, requireHost);
    case 'numberduel':
      return numberDuelMove(s, ctx, h, mini, by, move, requireHost);
    default:
      return challengeMove(s, ctx, h, mini, by, move, requireHost);
  }
}

// ---------------------------------------------------------------- Geschicklichkeit (alle gleichzeitig)

function challengeMove(
  s: GameState,
  ctx: EngineContext,
  h: MiniHelpers,
  m: ChallengeMini,
  by: PlayerId,
  move: MiniMove,
  requireHost: () => void,
) {
  switch (move.a) {
    case 'submit': {
      if (m.phase !== 'play') throw new GameError('Die Runde ist schon aufgelöst.');
      if (typeof m.answers[by] === 'number') throw new GameError('Du hast schon abgegeben.');
      const value = cleanValue(m.kind, move.value);
      if (value === null) invalid();
      m.answers[by] = value;
      checkChallenge(s, ctx, h, m);
      return;
    }
    case 'resolve':
      requireHost();
      if (m.phase !== 'play') return;
      if (Object.keys(m.answers).length === 0) throw new GameError('Es ist noch niemand fertig.');
      resolveChallenge(s, ctx, h, m);
      return;
    default:
      invalid();
  }
}

function checkChallenge(s: GameState, ctx: EngineContext, h: MiniHelpers, m: ChallengeMini) {
  const missing = s.players.filter((p) => typeof m.answers[p.id] !== 'number');
  if (missing.length === 0) return resolveChallenge(s, ctx, h, m);
  if (missing.length === 1 && s.players.length > 1 && m.lastCallAt === null) {
    const seconds = m.kind === 'memory' ? CHALLENGE_CONFIG.memoryLastCallSeconds : CHALLENGE_CONFIG.lastCallSeconds;
    m.lastCallAt = ctx.now + seconds * 1000;
  }
}

function resolveChallenge(s: GameState, ctx: EngineContext, h: MiniHelpers, m: ChallengeMini) {
  m.phase = 'result';
  const ranking = rankChallenge(
    m,
    s.players.map((p) => p.id),
  );
  const sips = Object.fromEntries(ranking.losers.map((id) => [id, CHALLENGE_CONFIG.loserSips]));
  const give = Object.fromEntries(ranking.winners.map((id) => [id, CHALLENGE_CONFIG.winnerGives]));
  const best = ranking.rows[0];
  let text: string;
  if (ranking.winners.length === 0) text = 'Alle gleich gut – niemand trinkt.';
  else {
    const names = ranking.winners.map((id) => h.name(s, id)).join(' & ');
    text = `${names} ${m.kind === 'memory' ? 'war am schnellsten' : 'war am nächsten dran'}${best.diff !== null ? ` (${formatDiff(m.kind, best.diff)})` : ''}.`;
  }
  finish(s, ctx, h, m, { sips, give, text });
}

function invalid(): never {
  throw new GameError('Das passt gerade nicht.');
}

// ---------------------------------------------------------------- Mäxchen

/** Wer gerade würfelt bzw. als Nächstes glauben/aufdecken muss */
export const maexRoller = (m: MaexchenMini) => m.order[m.turn % m.order.length];
export const maexDecider = (m: MaexchenMini) => m.order[(m.turn + 1) % m.order.length];

function maexchenMove(s: GameState, ctx: EngineContext, h: MiniHelpers, m: MaexchenMini, by: PlayerId, move: MiniMove, requireHost: () => void) {
  const roller = maexRoller(m);
  const decider = maexDecider(m);
  switch (move.a) {
    case 'roll': {
      if (move.round !== m.round || m.phase !== 'roll') return; // doppelt getippt
      if (by !== roller) throw new GameError('Du bist gerade nicht dran.');
      m.dice = [randInt(ctx.rng, 1, 6), randInt(ctx.rng, 1, 6)];
      m.blind = false;
      m.phase = 'announce';
      return;
    }
    case 'blindRoll': {
      // Wie im Original: nach dem Hinschauen blind neu würfeln und direkt weitergeben
      if (m.phase !== 'announce') return;
      if (by !== roller) throw new GameError('Du bist gerade nicht dran.');
      m.dice = [randInt(ctx.rng, 1, 6), randInt(ctx.rng, 1, 6)];
      m.blind = true;
      m.phase = 'decide';
      return;
    }
    case 'announced': {
      // Angesagt wird mündlich – hier nur weitergeben
      if (m.phase !== 'announce') return;
      if (by !== roller) throw new GameError('Du bist gerade nicht dran.');
      m.phase = 'decide';
      return;
    }
    case 'believe': {
      if (m.phase !== 'decide') return;
      if (by !== decider) throw new GameError('Du bist gerade nicht dran.');
      // Geglaubt: jetzt würfelt die nächste Person und muss die Ansage übertreffen
      m.dice = null;
      m.blind = false;
      m.turn = (m.turn + 1) % m.order.length;
      m.phase = 'roll';
      return;
    }
    case 'believeMaexchen': {
      if (m.phase !== 'decide') return;
      if (by !== decider) throw new GameError('Du bist gerade nicht dran.');
      return endMaexRound(s, ctx, h, m, decider, MAEXCHEN.believeMaexchenSips, `${h.name(s, decider)} glaubt das Mäxchen von ${h.name(s, roller)} und trinkt ${MAEXCHEN.believeMaexchenSips}.`, null);
    }
    case 'doubt': {
      if (m.phase !== 'decide' || !m.dice) return;
      if (by !== decider) throw new GameError('Du bist gerade nicht dran.');
      if (rollValue(m.dice[0], m.dice[1]) === 21) {
        return endMaexRound(s, ctx, h, m, decider, MAEXCHEN.doubtRealMaexchenSips, `Es war wirklich Mäxchen! ${h.name(s, decider)} trinkt ${MAEXCHEN.doubtRealMaexchenSips}.`, m.dice);
      }
      m.phase = 'judge';
      return;
    }
    case 'judge': {
      if (m.phase !== 'judge' || !m.dice) return;
      const shown = `${h.name(s, roller)} hatte ${m.blind ? 'blind ' : ''}${maexName(rollValue(m.dice[0], m.dice[1]))}`;
      if (move.lied) return endMaexRound(s, ctx, h, m, roller, MAEXCHEN.liarSips, `${shown} – gelogen! ${h.name(s, roller)} trinkt ${MAEXCHEN.liarSips}.`, m.dice);
      return endMaexRound(s, ctx, h, m, decider, MAEXCHEN.doubterSips, `${shown} – stimmte. ${h.name(s, decider)} trinkt ${MAEXCHEN.doubterSips}.`, m.dice);
    }
    case 'nextRound': {
      if (move.round !== m.round || m.phase !== 'reveal') return;
      // auch wer während der Auflösung dazugekommen ist, ist jetzt dabei
      maexAddLatecomers(s, m);
      m.phase = 'roll';
      return;
    }
    case 'resolve':
      requireHost();
      finishMaexchen(s, ctx, h, m);
      return;
    default:
      invalid();
  }
}

/** Wer neu im Raum ist, spielt ab der nächsten Runde mit (hinten angehängt). */
function maexAddLatecomers(s: GameState, m: MaexchenMini): boolean {
  const fresh = s.players.map((p) => p.id).filter((id) => !m.order.includes(id));
  m.order.push(...fresh);
  return fresh.length > 0;
}

/** Runde vorbei: loser trinkt, fängt die nächste Runde an */
function endMaexRound(s: GameState, ctx: EngineContext, h: MiniHelpers, m: MaexchenMini, loser: PlayerId, sips: number, text: string, dice: [number, number] | null) {
  m.tally[loser] = (m.tally[loser] ?? 0) + sips;
  m.log.push({ round: m.round, text, dice: dice ? [dice[0], dice[1]] : null });
  m.round++;
  m.dice = null;
  m.blind = false;
  maexAddLatecomers(s, m);
  const at = m.order.indexOf(loser);
  if (at >= 0) m.turn = at;
  if (m.round >= m.rounds) return finishMaexchen(s, ctx, h, m);
  m.phase = 'reveal';
}

function finishMaexchen(s: GameState, ctx: EngineContext, h: MiniHelpers, m: MaexchenMini) {
  const sips = Object.fromEntries(Object.entries(m.tally).filter(([id, n]) => n > 0 && s.players.some((p) => p.id === id)));
  const worst = Object.entries(sips).sort((a, b) => b[1] - a[1])[0];
  const text = worst ? `Nach ${m.log.length} Runden: ${h.name(s, worst[0])} hat am meisten geschluckt.` : 'Niemand musste trinken.';
  finish(s, ctx, h, m, { sips, give: {}, text });
}

// ---------------------------------------------------------------- Ehrenlose Schätzrunde

export const EHRENLOS = {
  winnerGives: 2,
  /** Wenn nur noch eine Person fehlt, hat sie noch so lange */
  lastCallSeconds: 30,
  maxValue: 1e15,
};

function ehrenlosMove(s: GameState, ctx: EngineContext, h: MiniHelpers, m: EhrenlosMini, by: PlayerId, move: MiniMove, requireHost: () => void) {
  switch (move.a) {
    case 'submit': {
      if (typeof m.answers[by] === 'number') throw new GameError('Du hast schon geschätzt.');
      const v = move.value;
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > EHRENLOS.maxValue) invalid();
      m.answers[by] = Math.round(v);
      checkEhrenlos(s, ctx, h, m);
      return;
    }
    case 'resolve':
      requireHost();
      if (Object.keys(m.answers).length === 0) throw new GameError('Es hat noch niemand geschätzt.');
      resolveEhrenlos(s, ctx, h, m);
      return;
    default:
      invalid();
  }
}

function checkEhrenlos(s: GameState, ctx: EngineContext, h: MiniHelpers, m: EhrenlosMini) {
  const missing = s.players.filter((p) => typeof m.answers[p.id] !== 'number');
  if (missing.length === 0) return resolveEhrenlos(s, ctx, h, m);
  if (missing.length === 1 && s.players.length > 1 && m.lastCallAt === null) m.lastCallAt = ctx.now + EHRENLOS.lastCallSeconds * 1000;
}

function resolveEhrenlos(s: GameState, ctx: EngineContext, h: MiniHelpers, m: EhrenlosMini) {
  const rows = Object.entries(m.answers)
    .filter(([id]) => s.players.some((p) => p.id === id))
    .map(([id, v]) => ({ id, diff: Math.abs(v - m.answer) }));
  const best = Math.min(...rows.map((r) => r.diff));
  const winners = rows.filter((r) => r.diff === best).map((r) => r.id);
  const answer = m.answer.toLocaleString('de-DE');
  const text = winners.length
    ? `Richtig: ${answer} ${m.unit}. ${winners.map((id) => h.name(s, id)).join(' & ')} ${best === 0 ? 'lag genau richtig' : 'war am nächsten dran'}.`
    : `Richtig: ${answer} ${m.unit}.`;
  finish(s, ctx, h, m, { sips: {}, give: Object.fromEntries(winners.map((id) => [id, EHRENLOS.winnerGives])), text });
}

// ---------------------------------------------------------------- 2 Dumme 1 Gedanke

export const TWO_MINDS = {
  roundsPerTeam: 3,
  /** pro Treffer trinkt jedes Mitglied des anderen Teams so viele Schlücke */
  sipsPerHit: 2,
  /** 3-2-1 dauert so lange, erst danach kann gemeldet werden */
  countdownMs: 3000,
};

/** Team (0/1), das in dieser Runde dran ist */
export const twoMindsTeam = (m: TwoMindsMini): 0 | 1 => (m.round % 2) as 0 | 1;

function twoMindsMove(s: GameState, ctx: EngineContext, h: MiniHelpers, m: TwoMindsMini, move: MiniMove, requireHost: () => void) {
  switch (move.a) {
    case 'draw': {
      if (move.round !== m.round || m.phase !== 'ready') return; // doppelt getippt
      m.category = freshPick(s, ctx, TWO_MINDS_CATEGORIES, (c) => `tm:${c}`);
      m.phase = 'say';
      m.revealedAt = ctx.now;
      return;
    }
    case 'same': {
      if (move.round !== m.round || m.phase !== 'say') return;
      const team = twoMindsTeam(m);
      m.log.push({ team, category: m.category, same: move.same });
      if (move.same) m.hits[team]++;
      m.round++;
      m.phase = 'ready';
      m.category = '';
      m.readyAt = ctx.now;
      if (m.round >= m.rounds) resolveTwoMinds(s, ctx, h, m);
      return;
    }
    case 'resolve':
      requireHost();
      resolveTwoMinds(s, ctx, h, m);
      return;
    default:
      invalid();
  }
}

function resolveTwoMinds(s: GameState, ctx: EngineContext, h: MiniHelpers, m: TwoMindsMini, reason?: string) {
  const sips: Record<PlayerId, number> = {};
  ([0, 1] as const).forEach((team) => {
    const n = m.hits[team] * TWO_MINDS.sipsPerHit;
    if (n > 0) for (const id of m.teams[1 - team]) if (s.players.some((p) => p.id === id)) sips[id] = (sips[id] ?? 0) + n;
  });
  const [a, b] = m.hits;
  const score =
    a === 0 && b === 0
      ? 'Keine einzige Gedankenübertragung – niemand trinkt.'
      : `Team 1 hatte ${a}×, Team 2 ${b}× denselben Gedanken.`;
  const text = reason ? `${reason} ${a === 0 && b === 0 ? 'Niemand trinkt.' : score}` : score;
  finish(s, ctx, h, m, { sips, give: {}, text });
}

// ---------------------------------------------------------------- Zahlen-Duell

function numberDuelMove(
  s: GameState,
  ctx: EngineContext,
  h: MiniHelpers,
  m: NumberDuelMini,
  by: PlayerId,
  move: MiniMove,
  requireHost: () => void,
) {
  if (move.a === 'resolve') {
    requireHost();
    finish(s, ctx, h, m, { sips: {}, give: {}, text: 'Abgebrochen – Runde ohne Wertung.' });
    return;
  }
  if (!m.duelists.includes(by)) throw new GameError('Du schaust diesmal nur zu.');
  const other = opponent(m, by);
  switch (move.a) {
    case 'assign': {
      if (m.phase !== 'assign') throw new GameError('Die Zahlen sind schon vergeben.');
      if (typeof m.target[other] === 'number') throw new GameError('Du hast schon eine Zahl vergeben.');
      const value = cleanDuelValue(m.topic, move.value);
      if (value === null) throw new GameError('Diese Zahl geht nicht.');
      m.target[other] = value;
      if (m.duelists.every((id) => typeof m.target[id] === 'number')) m.phase = 'ask';
      return;
    }
    case 'asked': {
      if (m.phase !== 'ask') invalid();
      if (m.asked[by] >= NUMBER_DUEL.maxQuestions) throw new GameError(`Du hattest schon ${NUMBER_DUEL.maxQuestions} Fragen.`);
      m.asked[by]++;
      if (m.duelists.every((id) => m.asked[id] >= NUMBER_DUEL.maxQuestions)) m.phase = 'final';
      checkDuel(s, ctx, h, m);
      return;
    }
    case 'duelGuess': {
      if (m.phase === 'assign') invalid();
      if (typeof m.guesses[by] === 'number') throw new GameError('Du hast schon geraten.');
      const value = cleanDuelValue(m.topic, move.value);
      if (value === null) throw new GameError('Diese Zahl geht nicht.');
      m.guesses[by] = value;
      // Vor der 7. Frage geraten: richtig = gewonnen, falsch = verloren
      if (m.phase === 'ask' && m.asked[by] < NUMBER_DUEL.maxQuestions) {
        m.early = by;
        const right = value === m.target[by];
        const loser = right ? other : by;
        const text = right
          ? `${h.name(s, by)} hat's vorzeitig erraten (${formatDuelValue(m.topic, value)})!`
          : `${h.name(s, by)} hat zu früh geraten (${formatDuelValue(m.topic, value)} statt ${formatDuelValue(m.topic, m.target[by])}).`;
        finish(s, ctx, h, m, { sips: { [loser]: NUMBER_DUEL.loserSips }, give: {}, text });
        return;
      }
      checkDuel(s, ctx, h, m);
      return;
    }
    default:
      invalid();
  }
}

/** Beide haben nach ihren 7 Fragen geraten → wer weiter weg ist, trinkt (gleich weit: beide). */
function checkDuel(s: GameState, ctx: EngineContext, h: MiniHelpers, m: NumberDuelMini) {
  if (!m.duelists.every((id) => typeof m.guesses[id] === 'number')) return;
  const [a, b] = m.duelists;
  const da = Math.abs(m.guesses[a] - m.target[a]);
  const db = Math.abs(m.guesses[b] - m.target[b]);
  const losers = da === db ? [a, b] : da > db ? [a] : [b];
  const text =
    da === db
      ? 'Beide gleich weit weg – beide trinken.'
      : `${h.name(s, da < db ? a : b)} lag näher dran${Math.min(da, db) === 0 ? ' – sogar genau richtig' : ''}.`;
  finish(s, ctx, h, m, { sips: Object.fromEntries(losers.map((id) => [id, NUMBER_DUEL.loserSips])), give: {}, text });
}

// ---------------------------------------------------------------- Imposter

function imposterMove(
  s: GameState,
  ctx: EngineContext,
  h: MiniHelpers,
  m: ImposterMini,
  by: PlayerId,
  move: MiniMove,
  requireHost: () => void,
) {
  const ids = s.players.map((p) => p.id);
  switch (move.a) {
    case 'reshuffle': {
      requireHost();
      if (m.phase !== 'answer' || Object.keys(m.answers).length > 0) throw new GameError('Es hat schon jemand geantwortet.');
      const cat = IMPOSTER_CATEGORIES.find((c) => c.name === m.category);
      if (!cat) invalid();
      [m.question, m.imposterQuestion] = shuffle(ctx.rng, cat.questions);
      return;
    }
    case 'answer': {
      if (m.phase !== 'answer') throw new GameError('Die Antworten sind schon aufgedeckt.');
      const text = move.text.trim().slice(0, 120);
      if (!text) throw new GameError('Bitte gib eine Antwort ein.');
      m.answers[by] = text;
      if (ids.every((id) => m.answers[id])) m.phase = 'reveal';
      return;
    }
    case 'reveal':
      requireHost();
      if (m.phase !== 'answer') return;
      if (Object.keys(m.answers).length === 0) throw new GameError('Es hat noch niemand geantwortet.');
      m.phase = 'reveal';
      return;
    case 'toVote':
      requireHost();
      if (m.phase === 'reveal') m.phase = 'vote';
      return;
    case 'vote': {
      if (m.phase !== 'vote') throw new GameError('Gerade wird nicht abgestimmt.');
      if (move.targetId === by) throw new GameError('Du kannst nicht für dich selbst stimmen.');
      if (!ids.includes(move.targetId)) throw new GameError('Unbekannter Spieler.');
      m.votes[by] = move.targetId;
      if (ids.every((id) => m.votes[id])) resolveImposter(s, ctx, h, m);
      return;
    }
    case 'resolve':
      requireHost();
      if (m.phase !== 'vote') return;
      if (Object.keys(m.votes).length === 0) throw new GameError('Es hat noch niemand abgestimmt.');
      resolveImposter(s, ctx, h, m);
      return;
    default:
      invalid();
  }
}

function resolveImposter(s: GameState, ctx: EngineContext, h: MiniHelpers, m: ImposterMini) {
  const counts = new Map<PlayerId, number>();
  for (const target of Object.values(m.votes)) counts.set(target, (counts.get(target) ?? 0) + 1);
  const max = Math.max(0, ...counts.values());
  // Enttarnt, wenn der Imposter (mit) die meisten Stimmen hat.
  m.caught = max > 0 && counts.get(m.imposterId) === max;
  m.phase = 'result';
  const imposter = h.name(s, m.imposterId);
  const sips: Record<PlayerId, number> = {};
  if (m.caught) sips[m.imposterId] = IMPOSTER_CAUGHT_SIPS;
  else for (const p of s.players) if (p.id !== m.imposterId) sips[p.id] = IMPOSTER_WINS_SIPS;
  finish(s, ctx, h, m, {
    sips,
    give: {},
    text: m.caught ? `${imposter} wurde enttarnt und trinkt.` : `${imposter} hat alle getäuscht – alle anderen trinken.`,
  });
}

// ---------------------------------------------------------------- Von A bis Z

function abcMove(s: GameState, ctx: EngineContext, h: MiniHelpers, m: AbcMini, by: PlayerId, move: MiniMove, isHost: boolean) {
  if (move.a !== 'letter') invalid();
  const letter = move.letter.toUpperCase();
  if (!LETTERS.includes(letter)) invalid();
  if (m.used.includes(letter)) throw new GameError(`${letter} ist schon weg.`);
  const current = m.order[m.turn % m.order.length];
  if (by !== current && !isHost) throw new GameError(`${h.name(s, current)} ist dran.`);
  m.used.push(letter);
  m.clicks++;
  m.turn = (m.turn + 1) % m.order.length;
  // Alle Buchstaben weg: wer jetzt dran wäre, kann nichts mehr nennen.
  if (m.used.length === LETTERS.length) resolveAbc(s, ctx, h, m);
}

function resolveAbc(s: GameState, ctx: EngineContext, h: MiniHelpers, m: AbcMini) {
  const loserId = m.order[m.turn % m.order.length];
  m.loserId = loserId;
  m.phase = 'result';
  const n = Math.max(1, m.clicks);
  finish(s, ctx, h, m, { sips: { [loserId]: n }, give: {}, text: `Der Wecker klingelt bei ${h.name(s, loserId)}!` });
}

// ---------------------------------------------------------------- Glasklar

function glasklarMove(s: GameState, ctx: EngineContext, h: MiniHelpers, m: GlasklarMini, by: PlayerId, move: MiniMove) {
  if (move.a !== 'glasklar') invalid();
  if (m.phase !== 'answer') throw new GameError('Die Frage ist schon aufgelöst.');
  if (m.answers[by]) throw new GameError('Du hast schon geantwortet.');
  const sub = move.submission;
  if (sub.type === 'answer') {
    if (!Number.isInteger(sub.tier) || sub.tier < 1 || sub.tier > 5) invalid();
    m.answers[by] = { type: 'answer', answerId: String(sub.answerId), label: String(sub.label).slice(0, 80), tier: sub.tier };
  } else if (sub.type === 'nothing') {
    m.answers[by] = { type: 'nothing' };
  } else invalid();
  checkGlasklar(s, ctx, h, m);
}

function checkGlasklar(s: GameState, ctx: EngineContext, h: MiniHelpers, m: GlasklarMini) {
  const missing = s.players.filter((p) => !m.answers[p.id]);
  if (missing.length === 0) return resolveGlasklar(s, ctx, h, m);
  if (missing.length === 1 && s.players.length > 1 && m.lastCallAt === null) {
    m.lastCallAt = ctx.now + GLASKLAR_CONFIG.lastAnswerSeconds * 1000;
  }
}

function resolveGlasklar(s: GameState, ctx: EngineContext, h: MiniHelpers, m: GlasklarMini) {
  for (const p of s.players) m.answers[p.id] ??= { type: 'timeout' };
  m.fills = computeFills(m.answers, m.typ);
  m.phase = 'result';
  const sips: Record<PlayerId, number> = {};
  for (const [pid, f] of Object.entries(m.fills)) sips[pid] = drinkSips(f.fill);
  finish(s, ctx, h, m, { sips, give: {}, text: `„${m.text}“` });
}

// ---------------------------------------------------------------- Früher oder Später

function timelineMove(
  s: GameState,
  ctx: EngineContext,
  h: MiniHelpers,
  m: TimelineMini,
  by: PlayerId,
  move: MiniMove,
  requireHost: () => void,
) {
  switch (move.a) {
    case 'guess':
      if (m.phase !== 'guess') throw new GameError('Das Lied ist schon aufgelöst.');
      if (move.guess !== 'earlier' && move.guess !== 'later') invalid();
      m.guesses[by] = move.guess;
      if (s.players.every((p) => m.guesses[p.id])) revealSong(s, h, m);
      return;
    case 'reveal':
      requireHost();
      if (m.phase === 'guess') revealSong(s, h, m);
      return;
    case 'next':
      requireHost();
      if (m.phase !== 'reveal') return;
      if (m.index >= m.rounds) {
        const sips = Object.fromEntries(Object.entries(m.tally).filter(([, n]) => n > 0));
        // getrunken wurde schon pro Lied – hier nur noch die Zusammenfassung
        finish(s, ctx, h, m, { sips, give: {}, text: 'Früher oder Später ist vorbei.' }, false);
        return;
      }
      m.index++;
      m.guesses = {};
      m.phase = 'guess';
      return;
    default:
      invalid();
  }
}

export function timelineCorrect(m: TimelineMini, index = m.index): TimelineGuess {
  return m.songs[index].year > m.songs[index - 1].year ? 'later' : 'earlier';
}

function revealSong(s: GameState, h: MiniHelpers, m: TimelineMini) {
  const correct = timelineCorrect(m);
  m.phase = 'reveal';
  for (const p of s.players) {
    // Wer nicht getippt hat, trinkt auch.
    if (m.guesses[p.id] !== correct) {
      m.tally[p.id] = (m.tally[p.id] ?? 0) + 1;
      h.drink(s, p.id, 1);
    }
  }
}

// ---------------------------------------------------------------- Pferderennen

function horsesMove(
  s: GameState,
  ctx: EngineContext,
  m: HorsesMini,
  by: PlayerId,
  move: MiniMove,
  requireHost: () => void,
) {
  switch (move.a) {
    case 'bet': {
      if (m.phase !== 'bet') throw new GameError('Das Rennen läuft schon.');
      const stake = Math.round(move.stake);
      if (!(move.pick in m.odds)) throw new GameError('Diese Wette gibt es nicht.');
      if (stake < 1 || stake > MAX_STAKE) throw new GameError(`Einsatz 1 bis ${MAX_STAKE} Schlücke.`);
      m.bets[by] = { pick: move.pick, stake };
      if (s.players.every((p) => m.bets[p.id])) startRace(m, ctx);
      return;
    }
    case 'race':
      requireHost();
      if (m.phase !== 'bet') return;
      if (Object.keys(m.bets).length === 0) throw new GameError('Es hat noch niemand gewettet.');
      startRace(m, ctx);
      return;
    default:
      invalid();
  }
}

/** Kurze Pause vor dem Start, damit alle Handys gleichzeitig loslaufen. */
export const RACE_LEAD_MS = 1500;

function startRace(m: HorsesMini, ctx: EngineContext) {
  const plan = buildRace(m.seed, m.horses);
  m.phase = 'race';
  m.raceStartAt = ctx.now + RACE_LEAD_MS;
  m.raceEndsAt = m.raceStartAt + Math.ceil(plan.end * 1000);
  m.order = plan.order;
}

function resolveHorses(s: GameState, ctx: EngineContext, h: MiniHelpers, m: HorsesMini) {
  m.phase = 'result';
  const sips: Record<PlayerId, number> = {};
  const give: Record<PlayerId, number> = {};
  for (const [pid, bet] of Object.entries(m.bets)) {
    if (!s.players.some((p) => p.id === pid)) continue;
    if (betWon(bet.pick, m.order!)) give[pid] = possibleGain(m.odds, bet);
    else sips[pid] = bet.stake;
  }
  const winner = m.horses[m.order![0]]?.name ?? '?';
  finish(s, ctx, h, m, { sips, give, text: `${winner} gewinnt das ${m.race}!` });
}

// ---------------------------------------------------------------------------
// Zeit, Abschluss, Spieler weg
// ---------------------------------------------------------------------------

export function miniTickDue(s: GameState, now: number): boolean {
  const m = s.mini;
  if (!m || m.result) return false;
  if (m.kind === 'abc') return m.endsAt <= now;
  if (m.kind === 'glasklar') return m.lastCallAt !== null && m.lastCallAt <= now;
  if (m.kind === 'ehrenlos') return m.lastCallAt !== null && m.lastCallAt <= now;
  if (m.kind === 'horses') return m.phase === 'race' && (m.raceEndsAt ?? Infinity) <= now;
  if (isChallengeKind(m.kind)) return m.phase === 'play' && (m as ChallengeMini).lastCallAt !== null && (m as ChallengeMini).lastCallAt! <= now;
  return false;
}

export function miniTick(s: GameState, ctx: EngineContext, h: MiniHelpers) {
  const m = s.mini;
  if (!m || !miniTickDue(s, ctx.now)) return;
  if (m.kind === 'abc') resolveAbc(s, ctx, h, m);
  else if (m.kind === 'glasklar') resolveGlasklar(s, ctx, h, m);
  else if (m.kind === 'horses') resolveHorses(s, ctx, h, m);
  else if (m.kind === 'ehrenlos') resolveEhrenlos(s, ctx, h, m);
  else if (isChallengeKind(m.kind)) resolveChallenge(s, ctx, h, m as ChallengeMini);
}

function finish(s: GameState, ctx: EngineContext, h: MiniHelpers, m: MiniGame, result: MiniResult, applySips = true) {
  m.result = result;
  const info = miniInfo(m.kind);
  if (applySips) for (const [pid, n] of Object.entries(result.sips)) if (n > 0) h.drink(s, pid, n);
  for (const [pid, n] of Object.entries(result.give)) if (n > 0) h.give(s, ctx, pid, n, `${info.name}: ${result.text}`);
  const drinkers = Object.entries(result.sips).filter(([, n]) => n > 0);
  const list = drinkers.map(([pid, n]) => `${h.name(s, pid)} ${n}`).join(', ');
  h.feed(s, ctx, info.icon, `${info.name}: ${result.text}${list ? ` Trinken: ${list}.` : ''}`);
}

/** Spieler hat den Raum verlassen: aus der laufenden Runde nehmen. */
export function miniRemovePlayer(s: GameState, ctx: EngineContext, h: MiniHelpers, id: PlayerId) {
  const m = s.mini;
  if (!m || m.result) return;
  switch (m.kind) {
    case 'imposter':
      if (m.imposterId === id) {
        m.phase = 'result';
        m.caught = true;
        finish(s, ctx, h, m, { sips: {}, give: {}, text: 'Der Imposter ist abgehauen. Runde ohne Wertung.' });
        return;
      }
      delete m.answers[id];
      delete m.votes[id];
      for (const [voter, target] of Object.entries(m.votes)) if (target === id) delete m.votes[voter];
      if (m.phase === 'answer' && s.players.every((p) => m.answers[p.id])) m.phase = 'reveal';
      return;
    case 'abc': {
      const current = m.order[m.turn % m.order.length];
      m.order = m.order.filter((p) => p !== id);
      if (m.order.length === 0) return;
      const at = m.order.indexOf(current);
      m.turn = at >= 0 ? at : m.turn % m.order.length;
      return;
    }
    case 'glasklar':
      delete m.answers[id];
      checkGlasklar(s, ctx, h, m);
      return;
    case 'timeline':
      delete m.guesses[id];
      delete m.tally[id];
      if (m.phase === 'guess' && s.players.length > 0 && s.players.every((p) => m.guesses[p.id])) revealSong(s, h, m);
      return;
    case 'maexchen': {
      const roller = maexRoller(m);
      const involved = m.phase !== 'reveal' && (roller === id || maexDecider(m) === id);
      m.order = m.order.filter((p) => p !== id);
      if (m.order.length < 2) {
        // Wartende rücken nach, statt dass die Partie endet
        if (!maexAddLatecomers(s, m) || m.order.length < 2) return finishMaexchen(s, ctx, h, m);
        m.turn = 0;
        m.phase = 'roll';
        m.dice = null;
        m.blind = false;
        return;
      }
      if (involved) {
        // Runde ohne Wertung neu starten
        const at = m.order.indexOf(roller);
        m.turn = at >= 0 ? at : m.turn % m.order.length;
        m.phase = 'roll';
        m.dice = null;
      } else {
        const at = m.order.indexOf(roller);
        m.turn = at >= 0 ? at : m.turn % m.order.length;
      }
      return;
    }
    case 'ehrenlos':
      delete m.answers[id];
      if (s.players.length > 0) checkEhrenlos(s, ctx, h, m);
      return;
    case 'twominds':
      m.teams = [m.teams[0].filter((p) => p !== id), m.teams[1].filter((p) => p !== id)];
      if (m.teams.some((t) => t.length < 2)) resolveTwoMinds(s, ctx, h, m, 'Ein Team hat nur noch eine Person – Runde vorbei.');
      return;
    case 'numberduel':
      if (m.duelists.includes(id)) finish(s, ctx, h, m, { sips: {}, give: {}, text: 'Jemand aus dem Duell ist gegangen – Runde ohne Wertung.' });
      return;
    case 'horses':
      delete m.bets[id];
      if (m.phase === 'bet' && s.players.length > 0 && s.players.every((p) => m.bets[p.id])) startRace(m, ctx);
      return;
    default:
      delete m.answers[id];
      if (m.phase === 'play' && s.players.length > 0) checkChallenge(s, ctx, h, m);
      return;
  }
}

/** Kurzbeschreibung einer Wette für Anzeigen. */
export { betLabel };
