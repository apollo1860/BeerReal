import type { GameState, MiniGame, PlayerId, PlayerView, SecretMission } from './types';

/**
 * Sichtbarkeit:
 * - publicView: was alle sehen dürfen (fremde laufende Missionen raus, Stimmen verdeckt,
 *   geheime Teile der Mini-Runden weg)
 * - privateView: was nur ein Spieler sieht (eigene laufende Mission, eigene Stimme,
 *   eigene Frage/Antwort in der Mini-Runde)
 * Mit Firebase liegen beide Teile in getrennten Knoten mit eigenen Leserechten.
 */

export interface PrivateView {
  missions: SecretMission[];
  vote: { cardId: string; targetId: PlayerId } | null;
  /** geheimer Kartenteil, nur für den/die Betroffene */
  cardSecret?: { cardId: string; text: string } | null;
  /** wird über die öffentliche Mini-Runde gelegt (Felder mit Objekten werden zusammengeführt) */
  mini?: (Partial<MiniGame> & { id: string }) | null;
}

/** Ersetzt alle Werte durch '' – man sieht nur, wer schon etwas abgegeben hat. */
function maskValues<T>(rec: Record<string, T> | undefined): Record<string, T> {
  return Object.fromEntries(Object.keys(rec ?? {}).map((k) => [k, ''])) as Record<string, T>;
}

export function publicMini(m: MiniGame | null | undefined): MiniGame | null {
  if (!m) return null;
  if (m.result) return m;
  switch (m.kind) {
    case 'imposter':
      return {
        ...m,
        question: m.phase === 'answer' ? '' : m.question,
        imposterQuestion: '',
        imposterId: '',
        answers: m.phase === 'answer' ? maskValues(m.answers) : m.answers,
        votes: maskValues(m.votes),
      };
    case 'abc':
      return { ...m, endsAt: 0 };
    case 'glasklar':
      return { ...m, answers: maskValues(m.answers) };
    case 'timeline': {
      const shown = m.phase === 'guess' ? m.index : m.index + 1;
      return { ...m, songs: m.songs.slice(0, shown), guesses: m.phase === 'guess' ? maskValues(m.guesses) : m.guesses };
    }
    case 'horses':
      return m.phase === 'bet' ? { ...m, seed: 0, bets: maskValues(m.bets) } : m;
    case 'twominds':
      return m;
    case 'maexchen':
      // Würfel unterm Becher: nur der/die Werfende sieht sie – nach dem Aufdecken alle
      return m.phase === 'judge' ? m : { ...m, dice: null };
    case 'ehrenlos':
      // Antwort und Tipps bleiben bis zur Auflösung geheim
      return { ...m, answer: 0, note: '', answers: Object.fromEntries(Object.keys(m.answers).map((k) => [k, 0])) };
    case 'numberduel': {
      // Zahlen und Tipps geheim – man sieht nur, wer schon etwas eingegeben hat (0)
      const zero = (rec: Record<string, number>) => Object.fromEntries(Object.keys(rec).map((k) => [k, 0]));
      return { ...m, target: zero(m.target), guesses: zero(m.guesses) };
    }
    default:
      // Abgegebene Werte bleiben geheim (0 = abgegeben)
      return { ...m, answers: Object.fromEntries(Object.keys(m.answers).map((k) => [k, 0])) };
  }
}

export function privateMini(m: MiniGame | null | undefined, me: PlayerId, hostId: PlayerId): PrivateView['mini'] {
  if (!m || m.result) return null;
  switch (m.kind) {
    case 'imposter': {
      const own: Partial<typeof m> & { id: string } = { id: m.id };
      if (m.phase === 'answer') {
        own.question = m.imposterId === me ? m.imposterQuestion : m.question;
        if (m.answers[me]) own.answers = { [me]: m.answers[me] };
      }
      if (m.votes[me]) own.votes = { [me]: m.votes[me] };
      return own;
    }
    case 'glasklar':
      return m.answers[me] ? { id: m.id, answers: { [me]: m.answers[me] } } : null;
    case 'timeline': {
      const own: Partial<typeof m> & { id: string } = { id: m.id };
      if (m.phase === 'guess' && m.guesses[me]) own.guesses = { [me]: m.guesses[me] };
      // Die Musik läuft beim Host: er bekommt Interpret und Titel (ohne Jahr) zum Abspielen.
      if (m.phase === 'guess' && me === hostId) {
        const song = m.songs[m.index];
        own.songs = [...m.songs.slice(0, m.index), { year: 0, artist: song.artist, title: song.title }];
      }
      return own;
    }
    case 'horses':
      return m.phase === 'bet' && m.bets[me] ? { id: m.id, bets: { [me]: m.bets[me] } } : null;
    case 'numberduel': {
      // Duellant*in: sieht die selbst vergebene Zahl (nicht die eigene) und den eigenen Tipp.
      // Zuschauer*innen sehen beide Zahlen.
      if (!m.duelists.includes(me)) return { id: m.id, target: { ...m.target } };
      const other = m.duelists[0] === me ? m.duelists[1] : m.duelists[0];
      const own: Partial<typeof m> & { id: string } = { id: m.id };
      if (typeof m.target[other] === 'number') own.target = { [other]: m.target[other] };
      if (typeof m.guesses[me] === 'number') own.guesses = { [me]: m.guesses[me] };
      return own;
    }
    case 'maexchen':
      // blind weitergegeben: auch der/die Werfende sieht nichts mehr
      return m.dice && !m.blind && m.order[m.turn % m.order.length] === me ? { id: m.id, dice: m.dice } : null;
    case 'ehrenlos':
      return typeof m.answers[me] === 'number' ? { id: m.id, answers: { [me]: m.answers[me] } } : null;
    case 'imposter':
    case 'abc':
    case 'twominds':
      return null;
    default:
      return typeof m.answers[me] === 'number' ? { id: m.id, answers: { [me]: m.answers[me] } } : null;
  }
}

export function publicView(state: GameState): GameState {
  const card = state.card;
  let maskedCard =
    card && (card.kind === 'vote' || card.kind === 'split') && !card.result
      ? { ...card, votes: Object.fromEntries(Object.keys(card.votes ?? {}).map((voter) => [voter, ''])) }
      : card;
  // Geheimer Teil bleibt geheim – bei Activity nur, bis aufgelöst ist
  if (maskedCard?.secret && !maskedCard.activity?.outcome) {
    maskedCard = { ...maskedCard, secret: { playerId: maskedCard.secret.playerId, text: '' } };
  }
  return {
    ...state,
    card: maskedCard,
    mini: publicMini(state.mini),
    missions: state.missions.filter((m) => m.status !== 'active' && m.status !== 'cancelled'),
    recentTemplates: [],
    miniRecent: [],
    // Verlauf der Karten bleibt beim Host (enthält z. B. unaufgelöste Stimmen)
    cardBack: [],
    cardForward: [],
    // Darin steht auch der aktuelle Activity-Begriff
    usedActivityWords: undefined,
    cardBackCount: state.cardBack?.length ?? 0,
  };
}

export function privateView(state: GameState, me: PlayerId): PrivateView {
  const card = state.card;
  const target = card && (card.kind === 'vote' || card.kind === 'split') && !card.result ? card.votes?.[me] : undefined;
  return {
    missions: state.missions.filter((m) => m.playerId === me && m.status === 'active'),
    vote: card && target ? { cardId: card.id, targetId: target } : null,
    cardSecret: card?.secret && card.secret.playerId === me ? { cardId: card.id, text: card.secret.text } : null,
    mini: privateMini(state.mini, me, state.hostId),
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function mergeMini(pub: MiniGame | null | undefined, patch: PrivateView['mini']): MiniGame | null {
  if (!pub) return null;
  if (!patch || patch.id !== pub.id) return pub;
  const out: Record<string, unknown> = { ...pub };
  for (const [key, value] of Object.entries(patch)) {
    const current = out[key];
    out[key] = isObject(current) && isObject(value) ? { ...current, ...value } : value;
  }
  return out as unknown as MiniGame;
}

export function mergeView(pub: GameState, priv: PrivateView | null, me: PlayerId): PlayerView {
  let card = pub.card;
  if (card && priv?.vote && priv.vote.cardId === card.id && !card.result) {
    card = { ...card, votes: { ...card.votes, [me]: priv.vote.targetId } };
  }
  if (card?.secret && priv?.cardSecret && priv.cardSecret.cardId === card.id) {
    card = { ...card, secret: { playerId: card.secret.playerId, text: priv.cardSecret.text } };
  }
  return {
    ...pub,
    me,
    card,
    mini: mergeMini(pub.mini, priv?.mini),
    missions: [...pub.missions, ...(priv?.missions ?? [])],
  };
}

export function viewFor(state: GameState, me: PlayerId): PlayerView {
  return mergeView(publicView(state), privateView(state, me), me);
}
