export type PlayerId = string;

export const MIN_PLAYERS = 2;

export interface PlayerStats {
  sipsDrunk: number;
  sipsGiven: number;
  missionsWon: number;
  missionsFailed: number;
  offersDone: number;
  /** Angebote abgelehnt oder gekniffen (fehlt in alten Spielständen) */
  offersChickened?: number;
}

export interface Player {
  id: PlayerId;
  name: string;
  joinedAt: number;
  stats: PlayerStats;
  /** Bot – wird vom Handy des Hosts gesteuert */
  bot?: boolean;
}

// ---------------------------------------------------------------------------
// Öffentliche Karten (Piccolo-Style)
// ---------------------------------------------------------------------------

export type ActivityMode = 'pantomime' | 'explain' | 'draw';

export type CardKind =
  | 'activity'
  | 'drink'
  | 'task'
  | 'vote'
  | 'split'
  | 'kmk'
  | 'places'
  | 'neverHaveIEver'
  | 'rule'
  | 'category'
  | 'duel';

export interface CardTemplate {
  id: string;
  kind: CardKind;
  /** Platzhalter: {p1} {p2} {p3} = zufällige Spieler, {n} = Schlucke */
  text: string;
  sips?: [number, number];
  minPlayers?: number;
  spicy?: boolean;
  /** {p1} darf die {n} Schlucke direkt in der App verteilen */
  distribute?: boolean;
  /**
   * Karte mit eingebautem Timer. label = 2–3 Worte, wofür der Timer steht.
   * seconds fehlt bei Regeln: Die laufen zufällig 3–10 Minuten.
   */
  /** auto: läuft sofort los (sonst startet man Aufgaben-Timer selbst) */
  timer?: { label: string; seconds?: number; auto?: boolean };
  /** Nur bei kind === 'split': die zwei Antworten */
  options?: [string, string];
  /** Varianten derselben Karte teilen sich eine Gruppe – pro Spiel kommt nur eine davon. */
  group?: string;
  /** Activity: {p1} stellt einen geheimen Begriff dar */
  activity?: ActivityMode;
  /**
   * Gilt über die Karte hinaus – das Spiel merkt sich das und meldet, wenn es
   * vorbei ist. text = was am Ende gemeldet wird (mit {p1} …).
   */
  until?: { end: 'nextRule' | 'nextCard'; label: string; text: string };
  /** Geheimer Zusatz, den nur {p1} auf dem eigenen Handy sieht (z. B. wen man nachmachen soll) */
  secret?: string;
}

/** Ein Timer aus einer Karte. Läuft weiter, auch wenn schon die nächste Karte dran ist. */
export interface GameTimer {
  id: string;
  cardId: string;
  kind: 'rule' | 'task';
  /** 2–3 Worte, wofür der Timer steht */
  label: string;
  /** Kartentext (bei Regeln: die Regel selbst) */
  text: string;
  durationMs: number;
  /** null = noch nicht gestartet (Aufgaben startet man per Antippen) */
  endsAt: number | null;
  /** Angehalten: so viele ms waren noch übrig (endsAt gilt dann nicht) */
  pausedLeft?: number | null;
}

export interface VoteResult {
  loserIds: PlayerId[];
  votes: number;
  /** Nur bei 'split': Stimmen pro Antwort */
  counts?: [number, number];
}

export interface ActiveCard {
  id: string;
  templateId: string;
  kind: CardKind;
  text: string;
  sips: number;
  playerIds: PlayerId[];
  /** vote: Wähler -> Gewählter · split: Wähler -> '0' | '1' (gewählte Antwort) */
  votes?: Record<PlayerId, PlayerId>;
  /** Nur bei 'split': die zwei Antworten */
  options?: [string, string];
  result?: VoteResult;
  timerId?: string;
  /** Laufende Nummer der Karte (für „#12“) */
  number?: number;
  /** Nur {p1} sieht den Text; alle anderen sehen nur, dass es etwas Geheimes gibt. */
  secret?: { playerId: PlayerId; text: string };
  /** Activity: wer darstellt und wie es ausging (guesserId null = keiner hat's erraten) */
  activity?: { mode: ActivityMode; performerId: PlayerId; outcome?: { guesserId: PlayerId | null } };
}

// ---------------------------------------------------------------------------
// Geheime Missionen
// ---------------------------------------------------------------------------

export interface MissionTemplate {
  id: string;
  /** {t} = Zielperson */
  text: string;
  minutes: [number, number];
  reward: [number, number];
  penalty: [number, number];
  /** Wie man beweist, dass man es geschafft hat */
  proof?: string;
  spicy?: boolean;
  /** Varianten derselben Mission teilen sich eine Gruppe – pro Spiel kommt nur eine davon. */
  group?: string;
  /** Feste Timer-Dauer in Sekunden (nur ein Versuch). Ohne: Dauer frei wählbar, beliebig oft. */
  selfTimer?: number;
}

export type MissionStatus = 'active' | 'success' | 'failed' | 'expired' | 'cancelled';

export interface SecretMission {
  id: string;
  templateId: string;
  playerId: PlayerId;
  targetIds: PlayerId[];
  text: string;
  proof?: string;
  reward: number;
  penalty: number;
  issuedAt: number;
  /** null = kein Zeitlimit (man gibt selbst auf). Alte Spielstände haben noch eine Frist. */
  deadline: number | null;
  status: MissionStatus;
  resolvedAt?: number;
  /** Feste Timer-Dauer (Sekunden), nur ein Versuch – sonst frei wählbar */
  selfTimer?: number;
  /** Eigener Timer: wann gestartet und wie lange (privat, nur für den Spieler) */
  selfTimerStartedAt?: number;
  timerSeconds?: number;
}

// ---------------------------------------------------------------------------
// Offene Angebote
// ---------------------------------------------------------------------------

export interface OfferTemplate {
  id: string;
  /** {t} = Zielperson */
  text: string;
  reward: [number, number];
  spicy?: boolean;
  /** Eigener Ausgang bei „nicht geschafft“: du trinkst self, alle anderen others */
  fail?: { self: number; others: number };
  /** Text zum Kopieren (z. B. ein KI-Prompt) */
  copy?: string;
}

export type OfferStatus = 'pending' | 'accepted' | 'done' | 'chickened' | 'vanished';

export interface Offer {
  id: string;
  templateId: string;
  text: string;
  targetIds: PlayerId[];
  reward: number;
  /** aktuell angebotener (bzw. annehmender) Spieler */
  playerId: PlayerId;
  declinedBy: PlayerId[];
  /** wie oft das Angebot nach Ablehnung noch erhöht weitergereicht wird */
  escalationsLeft: number;
  round: number;
  status: OfferStatus;
  issuedAt: number;
  respondBy: number;
  resolvedAt?: number;
  /** Eigener Ausgang bei „nicht geschafft“ (sonst trinkt man die Belohnung selbst) */
  fail?: { self: number; others: number };
  /** Text zum Kopieren (z. B. ein KI-Prompt) */
  copy?: string;
}

// ---------------------------------------------------------------------------
// Sonstiges
// ---------------------------------------------------------------------------

export interface Distribution {
  id: string;
  playerId: PlayerId;
  sips: number;
  /** Wofür genau (z. B. der Missionstext) */
  reason: string;
  /** Kurz und groß: wofür man verteilen darf, z. B. „Geheime Mission geschafft!“ */
  title?: string;
  icon?: string;
  createdAt: number;
}

export interface FeedEntry {
  id: string;
  at: number;
  icon: string;
  text: string;
}

/** Große Einblendung für alle Spieler (z. B. Mission geschafft, Schlücke verteilt). */
export interface Announcement {
  id: string;
  at: number;
  icon: string;
  title: string;
  text: string;
  /** Wer bekommt wie viele Schlücke */
  sips?: Record<PlayerId, number>;
  /** Wer das ausgelöst hat – bekommt die Einblendung selbst nicht */
  actorId?: PlayerId;
  /** Muss von jedem mit „OK“ weggetippt werden (schließt sich nie von selbst) */
  sticky?: boolean;
}

export type Tempo = 'chill' | 'normal' | 'chaos';

export interface Settings {
  tempo: Tempo;
  missionsEnabled: boolean;
  offersEnabled: boolean;
  spicy: boolean;
  /** Welche Mini-Runden zwischen den Karten vorkommen dürfen */
  miniGames: MiniKind[];
}

// ---------------------------------------------------------------------------
// Mini-Runden (eigene Spiele, die zwischendurch eine Runde lang laufen)
// ---------------------------------------------------------------------------

export type ChallengeKind = 'addition' | 'money' | 'memory' | 'beerfill' | 'timestop';

export type MiniKind = 'imposter' | 'abc' | 'glasklar' | 'timeline' | 'horses' | 'numberduel' | 'twominds' | 'ehrenlos' | 'maexchen' | ChallengeKind;

export interface MiniResult {
  /** Wer trinkt wie viel */
  sips: Record<PlayerId, number>;
  /** Wer darf wie viel verteilen */
  give: Record<PlayerId, number>;
  text: string;
}

interface MiniBase {
  id: string;
  startedAt: number;
  result?: MiniResult;
}

export interface ImposterMini extends MiniBase {
  kind: 'imposter';
  phase: 'answer' | 'reveal' | 'vote' | 'result';
  category: string;
  /** Frage der Mehrheit – öffentlich erst ab der Aufdeckung */
  question: string;
  /** nur der Imposter kennt sie, alle erst am Ende */
  imposterQuestion: string;
  imposterId: PlayerId;
  answers: Record<PlayerId, string>;
  votes: Record<PlayerId, PlayerId>;
  caught?: boolean;
}

export interface AbcMini extends MiniBase {
  kind: 'abc';
  phase: 'play' | 'result';
  category: string;
  used: string[];
  clicks: number;
  order: PlayerId[];
  turn: number;
  /** Geheimer Wecker – öffentlich 0 */
  endsAt: number;
  loserId?: PlayerId;
}

export type GlasklarSubmission =
  | { type: 'answer'; answerId: string; label: string; tier: number }
  | { type: 'nothing' }
  | { type: 'timeout' };

export interface GlasklarMini extends MiniBase {
  kind: 'glasklar';
  phase: 'answer' | 'result';
  questionId: string;
  categoryId: string;
  text: string;
  typ: string;
  answers: Record<PlayerId, GlasklarSubmission>;
  /** Sobald alle bis auf einen geantwortet haben: Frist für den Letzten */
  lastCallAt: number | null;
  fills?: Record<PlayerId, { base: number; bonus: number; fill: number }>;
}

export interface SongCard {
  year: number;
  artist: string;
  title: string;
}

export type TimelineGuess = 'earlier' | 'later';

export interface TimelineMini extends MiniBase {
  kind: 'timeline';
  phase: 'guess' | 'reveal' | 'result';
  /** Öffentlich nur die schon aufgedeckten Lieder */
  songs: SongCard[];
  /** Index des Lieds, das gerade geraten wird (ab 1, Lied 0 ist das Startlied) */
  index: number;
  rounds: number;
  guesses: Record<PlayerId, TimelineGuess>;
  /** Falsche Tipps pro Spieler (= Schlücke) */
  tally: Record<PlayerId, number>;
}

export type HorseBetType = 'W' | 'T' | 'L';

export interface HorseBet {
  /** z. B. "W2" = Sieg auf Pferd 2 */
  pick: string;
  stake: number;
}

export interface HorsesMini extends MiniBase {
  kind: 'horses';
  phase: 'bet' | 'race' | 'result';
  race: string;
  horses: { name: string; s: number }[];
  odds: Record<string, number>;
  /** bestimmt den Rennverlauf – öffentlich erst ab dem Start */
  seed: number;
  bets: Record<PlayerId, HorseBet>;
  raceStartAt?: number;
  raceEndsAt?: number;
  order?: number[];
}

/** Aufgabe einer Geschicklichkeits-Runde (für alle gleich) */
export type ChallengePuzzle =
  | { kind: 'addition'; nums: number[] }
  | { kind: 'money'; coins: number[] }
  | { kind: 'memory'; deck: string[] }
  | { kind: 'beerfill'; target: number }
  | { kind: 'timestop'; target: number };

/** Alle spielen gleichzeitig auf dem eigenen Handy und schicken einen Wert ab. */
export interface ChallengeMini extends MiniBase {
  kind: ChallengeKind;
  phase: 'play' | 'result';
  puzzle: ChallengePuzzle;
  /** Abgegebene Werte – öffentlich verdeckt bis zur Auflösung */
  answers: Record<PlayerId, number>;
  /** Sobald alle bis auf einen fertig sind: Frist für den Letzten */
  lastCallAt: number | null;
}

/**
 * Zahlen-Duell (TikTok-Trend): Zwei Spieler geben sich gegenseitig eine geheime Zahl
 * (Alter oder Geldbetrag) und erraten die eigene mit höchstens 7 Fragen.
 */
export interface NumberDuelMini extends MiniBase {
  kind: 'numberduel';
  topic: 'age' | 'money';
  /** Die beiden Duellanten */
  duelists: [PlayerId, PlayerId];
  phase: 'assign' | 'ask' | 'final';
  /** target[x] = Zahl, die x erraten muss (vergeben von der anderen Person) */
  target: Record<PlayerId, number>;
  /** gestellte Fragen je Person */
  asked: Record<PlayerId, number>;
  /** Tipps (früh geraten oder nach 7 Fragen) */
  guesses: Record<PlayerId, number>;
  /** früh geraten → sofortige Entscheidung */
  early?: PlayerId;
}

/**
 * 2 Dumme 1 Gedanke: Zwei Teams, abwechselnd je 3 Kategorien. Das Team zählt von 3 runter
 * und alle sagen gleichzeitig etwas. Sagen alle dasselbe, trinkt das andere Team.
 */
export interface TwoMindsMini extends MiniBase {
  kind: 'twominds';
  teams: [PlayerId[], PlayerId[]];
  /** 0 … rounds-1; gerade = Team 1, ungerade = Team 2 */
  round: number;
  rounds: number;
  phase: 'ready' | 'say';
  /** Kategorie der laufenden Runde (in Phase 'say') */
  category: string;
  /** Zeitpunkt, ab dem 3-2-1 runterzählt */
  revealedAt: number;
  /** seit wann auf „Kategorie ziehen“ gewartet wird */
  readyAt: number;
  /** Erfolge je Team */
  hits: [number, number];
  /** Verlauf: Kategorie + ob es geklappt hat */
  log: { team: 0 | 1; category: string; same: boolean }[];
}

/** Ehrenlose Schätzrunde: alle schätzen eine (geschmacklose) Zahl, wer am nächsten dran ist, verteilt. */
export interface EhrenlosMini extends MiniBase {
  kind: 'ehrenlos';
  phase: 'play';
  question: string;
  /** bis zur Auflösung 0 in der öffentlichen Sicht */
  answer: number;
  unit: string;
  note: string;
  answers: Record<PlayerId, number>;
  /** nur noch eine Person fehlt → bis hier hat sie Zeit */
  lastCallAt: number | null;
}

export type MiniGame = ImposterMini | AbcMini | GlasklarMini | TimelineMini | HorsesMini | ChallengeMini | NumberDuelMini | TwoMindsMini | EhrenlosMini | MaexchenMini;

/** Mäxchen (Kurzversion, 4 Runden) */
export interface MaexchenMini extends MiniBase {
  kind: 'maexchen';
  order: PlayerId[];
  /** wer gerade würfelt (Index in order) */
  turn: number;
  round: number;
  rounds: number;
  /**
   * roll: würfeln · announce: Werfende*r schaut und sagt mündlich an · decide: nächste Person glaubt/deckt auf
   * judge: aufgedeckt, Runde entscheidet „gelogen/stimmte“ · reveal: Runde vorbei
   */
  phase: 'roll' | 'announce' | 'decide' | 'judge' | 'reveal';
  /** geheimer Wurf (nur der/die Werfende sieht ihn) – öffentlich erst beim Aufdecken */
  dice: [number, number] | null;
  /** blind neu gewürfelt und weitergegeben – diese Würfel hat noch niemand gesehen */
  blind?: boolean;
  /** Schlücke über alle Runden */
  tally: Record<PlayerId, number>;
  /** Verlauf der Runden */
  log: { round: number; text: string; dice: [number, number] | null }[];
}

export type MiniMove =
  | { a: 'answer'; text: string }
  | { a: 'reveal' }
  | { a: 'toVote' }
  | { a: 'vote'; targetId: PlayerId }
  | { a: 'resolve' }
  | { a: 'reshuffle' }
  | { a: 'letter'; letter: string }
  | { a: 'glasklar'; submission: GlasklarSubmission }
  | { a: 'guess'; guess: TimelineGuess }
  | { a: 'next' }
  | { a: 'bet'; pick: string; stake: number }
  | { a: 'race' }
  | { a: 'submit'; value: number }
  /** Zahlen-Duell: Zahl für die andere Person vergeben / Frage gestellt / raten */
  | { a: 'assign'; value: number }
  | { a: 'asked' }
  | { a: 'duelGuess'; value: number }
  /** 2 Dumme 1 Gedanke: Kategorie ziehen / Ergebnis melden (round gegen Doppeltippen) */
  | { a: 'draw'; round: number }
  | { a: 'same'; round: number; same: boolean }
  /** Mäxchen */
  | { a: 'roll'; round: number }
  | { a: 'announced' }
  | { a: 'blindRoll' }
  | { a: 'believe' }
  | { a: 'believeMaexchen' }
  | { a: 'doubt' }
  | { a: 'judge'; lied: boolean }
  | { a: 'nextRound'; round: number };

export type Phase = 'lobby' | 'playing' | 'ended';

export interface GameState {
  code: string;
  hostId: PlayerId;
  phase: Phase;
  createdAt: number;
  /** Spielbeginn / -ende (für die Highlights am Ende) */
  startedAt?: number;
  endedAt?: number;
  /** Kartengruppen, aus denen schon eine Variante kam */
  usedCardGroups?: string[];
  /** Activity-Begriffe, die schon dran waren */
  usedActivityWords?: string[];
  players: Player[];
  settings: Settings;
  card: ActiveCard | null;
  cardsPlayed: number;
  /** Laufende Effekte von Karten („bis zur nächsten Regel“ …) */
  effects?: CardEffect[];
  /** „Vorbei“-Hinweise – stehen bis zur nächsten Karte über der Karte */
  notices?: GameNotice[];
  /** Zuletzt gezeigte Karten (für den Zurückpfeil) – nur beim Host, nicht im öffentlichen Zustand */
  cardBack?: ActiveCard[];
  /** Karten, von denen man zurückgegangen ist – „Nächste Karte“ zeigt erst diese wieder */
  cardForward?: ActiveCard[];
  /** Für alle sichtbar: Wie viele Karten man zurückgehen kann */
  cardBackCount?: number;
  mini: MiniGame | null;
  /** Nach so vielen gespielten Karten kommt die nächste Mini-Runde */
  nextMiniAt: number | null;
  /** zuletzt gespielte Mini-Runden und Inhalte (gegen Wiederholungen) */
  miniRecent: string[];
  /** Seit wann Angebote wegen einer Mini-Runde pausiert sind (null = laufen) */
  offersPausedAt: number | null;
  rule: { text: string; setAt: number } | null;
  /** Laufende Timer aus Karten (Aufgaben und Regeln) */
  timers?: GameTimer[];
  missions: SecretMission[];
  offers: Offer[];
  distributions: Distribution[];
  feed: FeedEntry[];
  announcements: Announcement[];
  nextMissionAt: number | null;
  nextOfferAt: number | null;
  recentTemplates: string[];
  seq: number;
}

/** Was ein einzelner Spieler zu sehen bekommt (fremde aktive Missionen sind entfernt). */
export interface PlayerView extends GameState {
  me: PlayerId;
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

export type ClientAction =
  | { type: 'join'; name: string }
  | { type: 'leave' }
  /** Host: Bot dazuholen bzw. rauswerfen */
  | { type: 'addBot'; name?: string }
  | { type: 'removeBot'; playerId: PlayerId }
  | { type: 'updateSettings'; settings: Partial<Settings> }
  | { type: 'start' }
  | { type: 'nextCard'; currentCardId: string | null }
  | { type: 'prevCard'; currentCardId: string }
  | { type: 'vote'; cardId: string; targetId: PlayerId }
  /** Activity: wer hat den Begriff erraten (null = keiner) – meldet die darstellende Person */
  | { type: 'activityResult'; cardId: string; guesserId: PlayerId | null }
  | { type: 'revealVotes'; cardId: string }
  | { type: 'startTimer'; timerId: string }
  /** Antippen: starten, anhalten oder weiterlaufen lassen */
  | { type: 'toggleTimer'; timerId: string }
  | { type: 'resolveMission'; missionId: string; success: boolean }
  | { type: 'startMissionTimer'; missionId: string; seconds?: number }
  | { type: 'stopMissionTimer'; missionId: string }
  | { type: 'respondOffer'; offerId: string; accept: boolean }
  | { type: 'completeOffer'; offerId: string; done: boolean }
  | { type: 'distribute'; distributionId: string; allocation: Record<PlayerId, number> }
  | { type: 'startMini'; kind?: MiniKind }
  | { type: 'mini'; miniId: string; move: MiniMove }
  | { type: 'finishMini'; miniId: string }
  | { type: 'end' }
  /** Nur zum Testen: sofort eine Mission/ein Angebot verschicken */
  | { type: 'debugSpawn'; what: 'mission' | 'offer' | 'activity' };

export type Action = (ClientAction & { by: PlayerId }) | { type: 'tick' };

export interface EngineContext {
  now: number;
  rng: () => number;
}

export class GameError extends Error {}

export interface CardEffect {
  id: string;
  cardId: string;
  end: 'nextRule' | 'nextCard';
  /** Kurz, für den Chip während es läuft, z. B. „Vitus' Trinkbuddy“ */
  label: string;
  /** Meldung, wenn es vorbei ist */
  endText: string;
}

export interface GameNotice {
  id: string;
  icon: string;
  text: string;
}
