import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from './engine';
import { buildSearchIndex, computeFills, drinkSips, searchAnswers } from './minigames/glasklar';
import { buildRace, betWon, possibleGain } from './minigames/horses';
import { seededRng } from './random';
import {
  type AbcMini,
  type ChallengeMini,
  type Action,
  type EngineContext,
  type GameState,
  type GlasklarMini,
  type HorsesMini,
  type ImposterMini,
  type MiniKind,
  type NumberDuelMini,
  type TwoMindsMini,
  type EhrenlosMini,
  type MaexchenMini,
  type TimelineMini,
} from './types';
import { privateView, publicView, viewFor } from './view';

function setup(playerCount = 4, seed = 7) {
  let now = 1_000_000;
  const rng = seededRng(seed);
  const ctx = (): EngineContext => ({ now, rng });
  let state = createGame('ABCDE', { id: 'p1', name: 'Anna' }, now);
  const names = ['Ben', 'Cara', 'Dani', 'Emil'];
  for (let i = 2; i <= playerCount; i++) state = applyAction(state, { type: 'join', by: `p${i}`, name: names[i - 2] }, ctx());
  state = applyAction(state, { type: 'start', by: 'p1' }, ctx());
  const g = {
    get state() {
      return state;
    },
    act(action: Action) {
      state = applyAction(state, action, ctx());
      return state;
    },
    advance(ms: number) {
      now += ms;
      state = applyAction(state, { type: 'tick' }, ctx());
      return state;
    },
    start<K extends MiniKind>(kind: K) {
      state = applyAction(state, { type: 'startMini', by: 'p1', kind }, ctx());
      return state.mini as Extract<GameState['mini'] & object, { kind: K }>;
    },
    move(by: string, move: Parameters<typeof moveAction>[2]) {
      state = applyAction(state, moveAction(state, by, move), ctx());
      return state;
    },
    ids: () => state.players.map((p) => p.id),
    sips: (id: string) => state.players.find((p) => p.id === id)!.stats.sipsDrunk,
  };
  return g;
}

function moveAction(state: GameState, by: string, move: Extract<Action, { type: 'mini' }>['move']): Action {
  return { type: 'mini', by, miniId: state.mini!.id, move };
}

describe('Mini-Runden allgemein', () => {
  it('kommt nach einigen Karten von selbst und danach geht es mit Karten weiter', () => {
    const g = setup(3);
    let guard = 0;
    while (!g.state.mini && guard++ < 50) g.act({ type: 'nextCard', by: 'p2', currentCardId: g.state.card!.id });
    expect(g.state.mini).not.toBeNull();
    expect(g.state.card).toBeNull();
    expect(guard).toBeLessThanOrEqual(10);
    // Während der Mini-Runde gibt es keine neue Karte
    expect(g.act({ type: 'nextCard', by: 'p2', currentCardId: null }).mini).not.toBeNull();
  });

  it('kommt nicht, wenn alle Mini-Runden abgeschaltet sind', () => {
    const g = setup(3);
    g.act({ type: 'updateSettings', by: 'p1', settings: { miniGames: [] } });
    for (let i = 0; i < 40; i++) g.act({ type: 'nextCard', by: 'p2', currentCardId: g.state.card!.id });
    expect(g.state.mini).toBeNull();
  });

  it('Imposter braucht 3 Spieler und wird bei 2 Spielern nicht automatisch gewählt', () => {
    const g = setup(2);
    expect(() => g.start('imposter')).toThrow('3 Spieler');
    for (let round = 0; round < 15; round++) {
      while (!g.state.mini) g.act({ type: 'nextCard', by: 'p2', currentCardId: g.state.card!.id });
      expect(g.state.mini.kind).not.toBe('imposter');
      g.state.mini.result = { sips: {}, give: {}, text: '' };
      g.act({ type: 'finishMini', by: 'p2', miniId: g.state.mini!.id });
    }
  });

  it('wechselt die Spiele durch, bevor sich eins wiederholt', () => {
    const g = setup(4);
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      g.act({ type: 'startMini', by: 'p1' });
      seen.push(g.state.mini!.kind);
      g.act({ type: 'updateSettings', by: 'p1', settings: {} });
      // Runde hart beenden: Wecker/Fristen ablaufen lassen oder direkt verwerfen
      g.state.mini!.result = { sips: {}, give: {}, text: '' };
      g.act({ type: 'finishMini', by: 'p1', miniId: g.state.mini!.id });
    }
    expect(new Set(seen).size).toBe(5);
  });

  it('nur der Host startet eine Mini-Runde von Hand, Weiter erst nach dem Ergebnis', () => {
    const g = setup(3);
    expect(() => g.act({ type: 'startMini', by: 'p2', kind: 'abc' })).toThrow('Host');
    const m = g.start('abc');
    expect(() => g.act({ type: 'finishMini', by: 'p2', miniId: m.id })).toThrow('läuft noch');
  });
});

describe('Find the Imposter', () => {
  it('nur der Imposter kennt seine Frage, Antworten bleiben bis zum Schluss verdeckt', () => {
    const g = setup(4);
    const m = g.start('imposter') as ImposterMini;
    const imp = m.imposterId;
    const other = g.ids().find((id) => id !== imp)!;
    expect(publicView(g.state).mini).toMatchObject({ question: '', imposterQuestion: '', imposterId: '' });
    expect((viewFor(g.state, imp).mini as ImposterMini).question).toBe(m.imposterQuestion);
    expect((viewFor(g.state, other).mini as ImposterMini).question).toBe(m.question);
    expect(m.question).not.toBe(m.imposterQuestion);

    g.move(other, { a: 'answer', text: 'Pizza' });
    expect((publicView(g.state).mini as ImposterMini).answers[other]).toBe('');
    expect((viewFor(g.state, other).mini as ImposterMini).answers[other]).toBe('Pizza');
    expect(JSON.stringify(privateView(g.state, imp))).not.toContain('Pizza');
  });

  it('enttarnt: Imposter trinkt – sonst trinken alle anderen', () => {
    for (const catchIt of [true, false]) {
      const g = setup(4, catchIt ? 3 : 4);
      const m = g.start('imposter') as ImposterMini;
      const imp = m.imposterId;
      for (const id of g.ids()) g.move(id, { a: 'answer', text: `Antwort ${id}` });
      expect((g.state.mini as ImposterMini).phase).toBe('reveal');
      expect((publicView(g.state).mini as ImposterMini).question).toBe(m.question);
      expect((publicView(g.state).mini as ImposterMini).imposterId).toBe('');
      g.move('p1', { a: 'toVote' });
      const innocent = g.ids().filter((id) => id !== imp);
      for (const id of g.ids()) {
        const target = catchIt ? (id === imp ? innocent[0] : imp) : id === innocent[0] ? innocent[1] : innocent[0];
        g.move(id, { a: 'vote', targetId: target });
      }
      const done = g.state.mini as ImposterMini;
      expect(done.phase).toBe('result');
      expect(done.caught).toBe(catchIt);
      expect(publicView(g.state).mini).toMatchObject({ imposterId: imp });
      if (catchIt) {
        expect(g.sips(imp)).toBe(3);
        for (const id of innocent) expect(g.sips(id)).toBe(0);
      } else {
        expect(g.sips(imp)).toBe(0);
        for (const id of innocent) expect(g.sips(id)).toBe(2);
      }
    }
  });
});

describe('Von A bis Z', () => {
  it('Buchstaben gehen reihum weg, der geheime Wecker trifft den, der dran ist', () => {
    const g = setup(3);
    const m = g.start('abc') as AbcMini;
    expect((publicView(g.state).mini as AbcMini).endsAt).toBe(0);
    const first = m.order[0];
    const second = m.order[1];
    const notOnTurn = m.order.slice(1).find((id) => id !== 'p1')!;
    expect(() => g.move(notOnTurn, { a: 'letter', letter: 'A' })).toThrow('dran');
    g.move(first, { a: 'letter', letter: 'A' });
    expect(() => g.move(second, { a: 'letter', letter: 'A' })).toThrow('schon weg');
    g.move(second, { a: 'letter', letter: 'b' });
    const third = m.order[2];
    g.advance(60_000);
    const done = g.state.mini as AbcMini;
    expect(done.phase).toBe('result');
    expect(done.loserId).toBe(third);
    expect(g.sips(third)).toBe(2);
  });

  it('der Wecker klingelt zwischen 12 und 55 Sekunden', () => {
    const g = setup(2);
    const m = g.start('abc') as AbcMini;
    const ms = m.endsAt - m.startedAt;
    expect(ms).toBeGreaterThanOrEqual(12_000);
    expect(ms).toBeLessThanOrEqual(55_000);
  });
});

describe('Glasklar', () => {
  const question = {
    id: 'q',
    text: 'Nenne einen Fisch',
    answers: [
      { id: 'a1', text: 'Lachs', tier: 1 },
      { id: 'a2', text: 'Thunfisch', aliases: ['Tunfisch'], tier: 2 },
      { id: 'a3', text: 'Zander', tier: 3 },
    ],
  };

  it('Suche findet nur ganze Wörter (auch mit Tippfehler), nie per Anfangsbuchstabe', () => {
    const index = buildSearchIndex(question);
    expect(searchAnswers(index, 'La')).toEqual([]);
    expect(searchAnswers(index, 'lachs')[0].text).toBe('Lachs');
    expect(searchAnswers(index, 'Tunfisch')[0]).toMatchObject({ text: 'Thunfisch', alias: 'Tunfisch' });
    expect(searchAnswers(index, 'Zandr')[0]).toMatchObject({ text: 'Zander', fuzzy: true });
  });

  it('Füllung: tier + Aufschlag für gleiche Antworten, gerundet ab ,5', () => {
    const fills = computeFills(
      {
        a: { type: 'answer', answerId: 'a1', label: 'Lachs', tier: 1 },
        b: { type: 'answer', answerId: 'a1', label: 'Lachs', tier: 1 },
        c: { type: 'answer', answerId: 'x', label: 'Aal', tier: 4 },
        d: { type: 'nothing' },
      },
      '',
    );
    expect(fills.a.fill).toBe(4);
    expect(fills.c.fill).toBe(0.3);
    expect(drinkSips(fills.c.fill)).toBe(0);
    expect(fills.d.fill).toBe(3);
    // Ranglisten: kein Aufschlag
    expect(computeFills({ a: { type: 'answer', answerId: 'a1', label: '', tier: 1 }, b: { type: 'answer', answerId: 'a1', label: '', tier: 1 } }, 'rangliste').a.fill).toBe(3);
  });

  it('Antworten verdeckt bis alle fertig sind, der Letzte hat 20 Sekunden', () => {
    const g = setup(3);
    const m = g.start('glasklar') as GlasklarMini;
    expect(m.text).toMatch(/\S/);
    g.move('p1', { a: 'glasklar', submission: { type: 'answer', answerId: 'x', label: 'Lachs', tier: 1 } });
    expect((publicView(g.state).mini as GlasklarMini).answers.p1).toBe('');
    expect(JSON.stringify(viewFor(g.state, 'p2').mini)).not.toContain('Lachs');
    g.move('p2', { a: 'glasklar', submission: { type: 'nothing' } });
    expect((g.state.mini as GlasklarMini).lastCallAt).not.toBeNull();
    g.advance(21_000);
    const done = g.state.mini as GlasklarMini;
    expect(done.phase).toBe('result');
    expect(done.answers.p3).toEqual({ type: 'timeout' });
    expect(g.sips('p1')).toBe(3);
    expect(g.sips('p3')).toBe(3);
  });
});

describe('Früher oder Später', () => {
  it('Lied und Jahr bleiben bis zur Auflösung geheim, nur der Host bekommt Titel zum Abspielen', () => {
    const g = setup(3);
    const m = g.start('timeline') as TimelineMini;
    expect(m.songs.length).toBe(6);
    for (let i = 1; i < m.songs.length; i++) expect(m.songs[i].year).not.toBe(m.songs[i - 1].year);
    const pub = publicView(g.state).mini as TimelineMini;
    expect(pub.songs.length).toBe(1);
    const hostSong = (viewFor(g.state, 'p1').mini as TimelineMini).songs[1];
    expect(hostSong).toMatchObject({ year: 0, title: m.songs[1].title });
    expect((viewFor(g.state, 'p2').mini as TimelineMini).songs.length).toBe(1);
  });

  it('wer falsch liegt oder nicht tippt, trinkt pro Lied einen Schluck', () => {
    const g = setup(3);
    const m = g.start('timeline') as TimelineMini;
    const right = m.songs[1].year > m.songs[0].year ? 'later' : 'earlier';
    const wrong = right === 'later' ? 'earlier' : 'later';
    g.move('p1', { a: 'guess', guess: right });
    g.move('p2', { a: 'guess', guess: wrong });
    g.move('p1', { a: 'reveal' });
    expect((g.state.mini as TimelineMini).phase).toBe('reveal');
    expect([g.sips('p1'), g.sips('p2'), g.sips('p3')]).toEqual([0, 1, 1]);
    expect((publicView(g.state).mini as TimelineMini).songs.length).toBe(2);
    for (let i = 2; i <= 5; i++) {
      g.move('p1', { a: 'next' });
      g.move('p1', { a: 'reveal' });
    }
    g.move('p1', { a: 'next' });
    const done = g.state.mini as TimelineMini;
    expect(done.result).toBeDefined();
    // nicht doppelt getrunken: pro Lied 1 Schluck für alle drei (nach Lied 1 niemand mehr getippt)
    expect(g.sips('p3')).toBe(5);
    expect(done.result!.sips.p3).toBe(5);
  });
});

describe('Drinkico Pferderennen', () => {
  it('Rennen ist durch den Seed festgelegt und auf allen Handys gleich', () => {
    const horses = [5, 3.6, 2.7, 2, 1.4, 0.9].map((s, i) => ({ name: `H${i}`, s }));
    expect(buildRace(42, horses).order).toEqual(buildRace(42, horses).order);
    expect(betWon('W2', [2, 0, 1, 3, 4, 5])).toBe(true);
    expect(betWon('T1', [2, 0, 1, 3, 4, 5])).toBe(true);
    expect(betWon('L5', [2, 0, 1, 3, 4, 5])).toBe(true);
    expect(betWon('L4', [2, 0, 1, 3, 4, 5])).toBe(false);
    expect(possibleGain({ W0: 30 }, { pick: 'W0', stake: 5 })).toBe(20);
  });

  it('Seed und Wetten sind vor dem Start verdeckt; Gewinner verteilen, Verlierer trinken', () => {
    const g = setup(3);
    const m = g.start('horses') as HorsesMini;
    expect((publicView(g.state).mini as HorsesMini).seed).toBe(0);
    expect(() => g.move('p1', { a: 'bet', pick: 'W0', stake: 9 })).toThrow('Einsatz');
    const order = buildRace(m.seed, m.horses).order;
    g.move('p1', { a: 'bet', pick: `W${order[0]}`, stake: 2 });
    expect((publicView(g.state).mini as HorsesMini).bets.p1).toBe('');
    g.move('p2', { a: 'bet', pick: `W${order[5]}`, stake: 3 });
    g.move('p3', { a: 'bet', pick: `L${order[5]}`, stake: 1 });
    const racing = g.state.mini as HorsesMini;
    expect(racing.phase).toBe('race');
    expect(publicView(g.state).mini).toMatchObject({ seed: m.seed });
    g.advance(40_000);
    const done = g.state.mini as HorsesMini;
    expect(done.phase).toBe('result');
    expect(done.order).toEqual(order);
    expect(g.sips('p2')).toBe(3);
    expect(g.sips('p1')).toBe(0);
    const dists = g.state.distributions.filter((d) => d.playerId === 'p1' || d.playerId === 'p3');
    expect(dists.map((d) => d.playerId).sort()).toEqual(['p1', 'p3']);
    expect(dists.find((d) => d.playerId === 'p1')!.sips).toBe(possibleGain(m.odds, { pick: `W${order[0]}`, stake: 2 }));
  });
});

describe('Spieler verlässt eine Mini-Runde', () => {
  it('Von A bis Z läuft mit den übrigen weiter', () => {
    const g = setup(3);
    const m = g.start('abc') as AbcMini;
    const leaver = m.order[0] === 'p1' ? m.order[1] : m.order[0];
    g.act({ type: 'leave', by: leaver });
    expect((g.state.mini as AbcMini).order).not.toContain(leaver);
    g.advance(60_000);
    expect((g.state.mini as AbcMini).loserId).not.toBe(leaver);
  });
});

describe('Angebote während Mini-Runden', () => {
  it('pausieren: keine Frist läuft ab, keine neuen Angebote – danach geht die Restzeit weiter', async () => {
    const { issueOffer, OFFER_RESPONSE_MS } = await import('./engine');
    const g = setup(3);
    // Angebot von Hand erzeugen, 30 Sekunden vor der Mini-Runde
    const s = structuredClone(g.state);
    expect(issueOffer(s, { now: 1_000_000, rng: seededRng(1) })).not.toBeNull();
    Object.assign(g.state, s);
    g.advance(30_000);
    const left = g.state.offers[0].respondBy - 1_030_000;
    expect(left).toBe(OFFER_RESPONSE_MS - 30_000);

    const m = g.start('abc');
    expect(g.state.offersPausedAt).not.toBeNull();
    const nextOfferAt = g.state.nextOfferAt!;
    g.advance(10 * 60_000); // 10 Minuten Mini-Runde (Wecker klingelt längst)
    expect(g.state.offers[0].status).toBe('pending');
    expect(g.state.offers.length).toBe(1);

    g.act({ type: 'finishMini', by: 'p2', miniId: m.id });
    expect(g.state.offersPausedAt).toBeNull();
    const now = 1_030_000 + 10 * 60_000;
    expect(g.state.offers[0].respondBy - now).toBe(left);
    expect(g.state.nextOfferAt).toBe(nextOfferAt + 10 * 60_000);

    g.advance(left + 1000);
    expect(g.state.offers[0].round).toBe(2); // jetzt läuft die Zeit wieder
  });
});

describe('Geschicklichkeit (alle gleichzeitig)', () => {
  it('Addieren: wer am weitesten daneben liegt, trinkt; der Beste verteilt', () => {
    const g = setup(3);
    const m = (g.start('addition') as unknown as ChallengeMini);
    expect(m.puzzle.kind).toBe('addition');
    const sum = (m.puzzle as { nums: number[] }).nums.reduce((a, b) => a + b, 0);
    g.move('p1', { a: 'submit', value: sum });
    g.move('p2', { a: 'submit', value: sum + 3 });
    // Werte bleiben bis zur Auflösung geheim
    expect(Object.values((publicView(g.state).mini as typeof m).answers)).toEqual([0, 0]);
    expect((viewFor(g.state, 'p2').mini as typeof m).answers.p2).toBe(sum + 3);
    expect(() => g.move('p2', { a: 'submit', value: sum })).toThrow('schon');
    const before = g.sips('p3');
    g.move('p3', { a: 'submit', value: sum - 20 });
    expect(g.state.mini!.result!.sips).toEqual({ p3: 3 });
    expect(g.state.mini!.result!.give).toEqual({ p1: 2 });
    expect(g.sips('p3')).toBe(before + 3);
  });

  it('der Letzte hat eine Frist, danach zählt „nichts abgegeben“ als schlechtestes Ergebnis', () => {
    const g = setup(3);
    const m = (g.start('timestop') as unknown as ChallengeMini);
    const target = (m.puzzle as { target: number }).target;
    g.move('p1', { a: 'submit', value: target + 0.1 });
    g.move('p2', { a: 'submit', value: target + 0.5 });
    expect(g.state.mini!.result).toBeUndefined();
    g.advance(31_000);
    expect(g.state.mini!.result!.sips).toEqual({ p3: 3 });
  });

  it('Memory: schnellste Zeit gewinnt, Bierglas & Geld haben gültige Aufgaben', () => {
    const g = setup(2);
    const m = (g.start('memory') as unknown as ChallengeMini);
    expect((m.puzzle as { deck: string[] }).deck).toHaveLength(16);
    g.move('p1', { a: 'submit', value: 31.5 });
    g.move('p2', { a: 'submit', value: 48 });
    expect(g.state.mini!.result!.sips).toEqual({ p2: 3 });
    g.act({ type: 'finishMini', by: 'p1', miniId: g.state.mini!.id });
    const beer = (g.start('beerfill') as unknown as ChallengeMini).puzzle as { target: number };
    expect(beer.target).toBeGreaterThanOrEqual(0.1);
    expect(beer.target).toBeLessThanOrEqual(0.89);
    const money = (setup(2).start('money') as unknown as ChallengeMini).puzzle as { coins: number[] };
    expect(money.coins.reduce((a, b) => a + b, 0)).toBeLessThan(2000);
  });

  it('alle gleich gut: niemand trinkt', () => {
    const g = setup(2);
    const m = (g.start('beerfill') as unknown as ChallengeMini);
    const t = (m.puzzle as { target: number }).target;
    g.move('p1', { a: 'submit', value: t });
    g.move('p2', { a: 'submit', value: t });
    expect(g.state.mini!.result!.sips).toEqual({});
  });
});

describe('Zahlen-Duell', () => {
  function duel(seed = 7) {
    const g = setup(4, seed);
    const m = g.start('numberduel') as unknown as NumberDuelMini;
    const [a, b] = m.duelists;
    const spectator = g.ids().find((id) => id !== a && id !== b)!;
    const value = (n: number) => (m.topic === 'age' ? n : n * 100);
    g.move(a, { a: 'assign', value: value(25) }); // b muss 25 erraten
    g.move(b, { a: 'assign', value: value(7) }); // a muss 7 erraten
    const cur = () => g.state.mini as unknown as NumberDuelMini;
    return { g, a, b, spectator, value, cur };
  }

  it('jede*r sieht nur die vergebene Zahl, Zuschauer*innen beide', () => {
    const { g, a, b, spectator, value } = duel();
    const seenBy = (id: string) => (viewFor(g.state, id).mini as unknown as NumberDuelMini).target;
    expect(seenBy(a)[b]).toBe(value(25));
    expect(seenBy(a)[a]).not.toBe(value(7));
    expect(seenBy(b)[a]).toBe(value(7));
    expect(seenBy(b)[b]).not.toBe(value(25));
    expect(seenBy(spectator)).toEqual({ [a]: value(7), [b]: value(25) });
    expect(JSON.stringify(publicView(g.state).mini)).not.toContain(String(value(25)));
  });

  it('vorzeitig richtig geraten: die andere Person trinkt 2', () => {
    const { g, a, b, value, cur } = duel();
    g.move(a, { a: 'asked' });
    g.move(a, { a: 'duelGuess', value: value(7) });
    expect(cur().result?.sips).toEqual({ [b]: 2 });
  });

  it('vorzeitig falsch geraten: man hat verloren', () => {
    const { g, a, value, cur } = duel();
    g.move(a, { a: 'duelGuess', value: value(8) });
    expect(cur().result?.sips).toEqual({ [a]: 2 });
  });

  it('nach 7 Fragen raten beide – wer weiter weg ist, trinkt; gleich weit: beide', () => {
    for (const [ga, gb, losers] of [
      [9, 24, 'a'], // a 2 daneben, b 1 daneben → a trinkt
      [8, 26, 'ab'], // beide 1 daneben → beide
    ] as const) {
      const { g, a, b, value, cur } = duel();
      for (let i = 0; i < 7; i++) {
        g.move(a, { a: 'asked' });
        g.move(b, { a: 'asked' });
      }
      expect(cur().phase).toBe('final');
      expect(() => g.move(a, { a: 'asked' })).toThrow();
      g.move(a, { a: 'duelGuess', value: value(ga) });
      expect(cur().result).toBeUndefined();
      g.move(b, { a: 'duelGuess', value: value(gb) });
      const expected = losers === 'a' ? { [a]: 2 } : { [a]: 2, [b]: 2 };
      expect(cur().result?.sips).toEqual(expected);
    }
  });

  it('Zuschauer*innen können nicht mitspielen', () => {
    const { g, spectator } = duel();
    expect(() => g.move(spectator, { a: 'asked' })).toThrow('zu');
  });
});

describe('2 Dumme 1 Gedanke', () => {
  it('teilt in Teams, 3 Runden je Team, das andere Team trinkt je Treffer', () => {
    const g = setup(5);
    const m = g.start('twominds') as unknown as TwoMindsMini;
    expect(m.teams[0]).toHaveLength(3);
    expect(m.teams[1]).toHaveLength(2);
    const cur = () => g.state.mini as unknown as TwoMindsMini;
    const before = Object.fromEntries(g.ids().map((id) => [id, g.sips(id)]));
    const results = [true, false, false, true, false, true]; // Team 1: 1 Treffer, Team 2: 2 Treffer
    const cats = new Set<string>();
    results.forEach((same, round) => {
      g.move('p2', { a: 'draw', round });
      g.move('p3', { a: 'draw', round }); // doppelt → ignoriert
      cats.add(cur().category);
      g.move('p4', { a: 'same', round, same });
      g.move('p4', { a: 'same', round, same }); // doppelt → ignoriert
    });
    expect(cats.size).toBe(6);
    const r = cur().result!;
    expect(r).toBeDefined();
    for (const id of m.teams[0]) expect(r.sips[id]).toBe(4);
    for (const id of m.teams[1]) expect(r.sips[id]).toBe(2);
    for (const id of g.ids()) expect(g.sips(id) - before[id]).toBe(r.sips[id]);
  });
});

describe('Ehrenlose Schätzrunde', () => {
  it('Antwort geheim, am nächsten dran verteilt 2 (Gleichstand: alle Besten)', () => {
    const g = setup(4);
    const m = g.start('ehrenlos') as unknown as EhrenlosMini;
    expect(m.answer).toBeGreaterThan(0);
    expect((publicView(g.state).mini as unknown as EhrenlosMini).answer).toBe(0);
    const a = m.answer;
    g.move('p1', { a: 'submit', value: a + 10 });
    expect(JSON.stringify(publicView(g.state).mini)).not.toContain(String(a + 10));
    g.move('p2', { a: 'submit', value: Math.max(0, a - 10) === a - 10 ? a - 10 : a + 10 });
    g.move('p3', { a: 'submit', value: a * 5 + 100 });
    g.move('p4', { a: 'submit', value: a * 6 + 100 });
    const r = (g.state.mini as unknown as EhrenlosMini).result!;
    expect(r.give).toEqual({ p1: 2, p2: 2 });
    expect(r.sips).toEqual({});
  });

  it('alle 150 Fragen sind eindeutig und haben positive Antworten', async () => {
    const { EHRENLOS_QUESTIONS } = await import('./content/ehrenlos');
    expect(EHRENLOS_QUESTIONS.length).toBeGreaterThanOrEqual(150);
    expect(new Set(EHRENLOS_QUESTIONS.map((q) => q[0])).size).toBe(EHRENLOS_QUESTIONS.length);
    for (const q of EHRENLOS_QUESTIONS) expect(q[1]).toBeGreaterThan(0);
  });
});

describe('Mäxchen', () => {
  const cur = (g: ReturnType<typeof setup>) => g.state.mini as unknown as MaexchenMini;
  /** eine Runde bis zur Entscheidung der nächsten Person */
  function toDecide(g: ReturnType<typeof setup>, dice: [number, number]) {
    const m = cur(g);
    const roller = m.order[m.turn % m.order.length];
    const decider = m.order[(m.turn + 1) % m.order.length];
    if (m.phase === 'reveal') g.move(roller, { a: 'nextRound', round: m.round });
    g.move(roller, { a: 'roll', round: cur(g).round });
    cur(g).dice = dice;
    g.move(roller, { a: 'announced' });
    return { roller, decider };
  }

  it('Würfel nur für den/die Werfende sichtbar, nach dem Aufdecken für alle', () => {
    const g = setup(3);
    const m = g.start('maexchen') as unknown as MaexchenMini;
    const roller = m.order[0];
    g.move(roller, { a: 'roll', round: 0 });
    expect((publicView(g.state).mini as unknown as MaexchenMini).dice).toBeNull();
    expect((viewFor(g.state, roller).mini as unknown as MaexchenMini).dice).toHaveLength(2);
    expect((viewFor(g.state, m.order[1]).mini as unknown as MaexchenMini).dice).toBeNull();
    cur(g).dice = [5, 3];
    g.move(roller, { a: 'announced' });
    g.move(m.order[1], { a: 'doubt' });
    expect(cur(g).phase).toBe('judge');
    expect((publicView(g.state).mini as unknown as MaexchenMini).dice).toEqual([5, 3]);
  });

  it('Regeln: gelogen 1, stimmte 1, Mäxchen geglaubt 1, echtes Mäxchen aufgedeckt 4 – nach 4 Runden Schluss', () => {
    const g = setup(3);
    g.start('maexchen');
    const r1 = toDecide(g, [3, 1]);
    g.move(r1.decider, { a: 'doubt' });
    g.move(r1.decider, { a: 'judge', lied: true });
    expect(cur(g).tally[r1.roller]).toBe(1);
    const r2 = toDecide(g, [6, 5]);
    g.move(r2.decider, { a: 'doubt' });
    g.move(r2.roller, { a: 'judge', lied: false });
    expect(cur(g).tally[r2.decider]).toBeGreaterThanOrEqual(1);
    const r3 = toDecide(g, [4, 2]);
    const before3 = cur(g).tally[r3.decider] ?? 0;
    g.move(r3.decider, { a: 'believeMaexchen' });
    expect(cur(g).tally[r3.decider]).toBe(before3 + 1);
    const r4 = toDecide(g, [2, 1]);
    const before4 = cur(g).tally[r4.decider] ?? 0;
    g.move(r4.decider, { a: 'doubt' }); // echtes Mäxchen → automatisch 4
    const res = cur(g).result!;
    expect(res).toBeDefined();
    expect(res.sips[r4.decider]).toBe(before4 + 4);
  });

  it('Glauben: die nächste Person würfelt, nur sie darf', () => {
    const g = setup(3);
    g.start('maexchen');
    const { roller, decider } = toDecide(g, [5, 4]);
    expect(() => g.move(roller, { a: 'believe' })).toThrow();
    g.move(decider, { a: 'believe' });
    expect(cur(g).phase).toBe('roll');
    expect(cur(g).order[cur(g).turn]).toBe(decider);
    expect(() => g.move(roller, { a: 'roll', round: cur(g).round })).toThrow();
  });
});

describe('Mäxchen blind', () => {
  it('blind neu würfeln: niemand sieht die Würfel, auch nicht der/die Werfende', () => {
    const g = setup(3);
    const m = g.start('maexchen') as unknown as MaexchenMini;
    const roller = m.order[0];
    g.move(roller, { a: 'roll', round: 0 });
    g.move(roller, { a: 'blindRoll' });
    const now = g.state.mini as unknown as MaexchenMini;
    expect(now.phase).toBe('decide');
    expect(now.blind).toBe(true);
    for (const p of g.state.players) expect((viewFor(g.state, p.id).mini as unknown as MaexchenMini).dice).toBeNull();
    g.move(m.order[1], { a: 'believe' });
    expect((g.state.mini as unknown as MaexchenMini).blind).toBe(false);
  });
});

describe('Mäxchen Nachzügler', () => {
  it('wer dazukommt, spielt ab der nächsten Runde mit', () => {
    const g = setup(2);
    const m = g.start('maexchen') as unknown as MaexchenMini;
    g.act({ type: 'join', by: 'p9', name: 'Spät' });
    expect((g.state.mini as unknown as MaexchenMini).order).not.toContain('p9');
    const roller = m.order[0];
    g.move(roller, { a: 'roll', round: 0 });
    g.move(roller, { a: 'announced' });
    g.move(m.order[1], { a: 'believeMaexchen' }); // Runde vorbei
    expect((g.state.mini as unknown as MaexchenMini).order).toContain('p9');
  });

  it('fällt die Partie auf eine Person, rücken Wartende nach', () => {
    const g = setup(3);
    const m = g.start('maexchen') as unknown as MaexchenMini;
    g.act({ type: 'join', by: 'p9', name: 'Spät' });
    for (const id of m.order.filter((x) => x !== 'p1').slice(0, 2)) g.act({ type: 'leave', by: id });
    const now = g.state.mini as unknown as MaexchenMini;
    expect(now.result).toBeUndefined();
    expect(now.order).toContain('p9');
    expect(now.order.length).toBeGreaterThanOrEqual(2);
  });
});
