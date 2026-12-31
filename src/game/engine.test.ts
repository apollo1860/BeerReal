import { describe, expect, it } from 'vitest';
import { applyAction, createGame, drawCard, issueMission, issueOffer, OFFER_RESPONSE_MS } from './engine';
import { CARD_TEMPLATES } from './content/cards';
import { seededRng } from './random';
import { GameError, type Action, type EngineContext, type GameState } from './types';
import { privateView, publicView, viewFor } from './view';

function setup(playerCount = 4, seed = 1) {
  let now = 1_000_000;
  const rng = seededRng(seed);
  const ctx = (): EngineContext => ({ now, rng });
  let state = createGame('ABCDE', { id: 'p1', name: 'Anna' }, now);
  const names = ['Ben', 'Cara', 'Dani', 'Emil', 'Fiona'];
  for (let i = 2; i <= playerCount; i++) {
    state = applyAction(state, { type: 'join', by: `p${i}`, name: names[i - 2] }, ctx());
  }
  return {
    get state() {
      return state;
    },
    set state(s: GameState) {
      state = s;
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
    ctx,
  };
}

describe('Lobby', () => {
  it('braucht mindestens 2 Spieler zum Starten', () => {
    const g = setup(1);
    expect(() => g.act({ type: 'start', by: 'p1' })).toThrow(GameError);
    g.act({ type: 'join', by: 'p2', name: 'Ben' });
    g.act({ type: 'start', by: 'p1' });
    expect(g.state.phase).toBe('playing');
    expect(g.state.card).not.toBeNull();
  });

  it('nur der Host darf starten', () => {
    const g = setup(3);
    expect(() => g.act({ type: 'start', by: 'p2' })).toThrow('Host');
  });

  it('verbietet doppelte Namen', () => {
    const g = setup(3);
    expect(() => g.act({ type: 'join', by: 'p9', name: 'anna' })).toThrow('Namen');
  });
});

describe('Karten', () => {
  it('ignoriert veraltete "Weiter"-Klicks', () => {
    const g = setup(3);
    g.act({ type: 'start', by: 'p1' });
    const first = g.state.card!.id;
    g.act({ type: 'nextCard', by: 'p2', currentCardId: first });
    const second = g.state.card!.id;
    g.act({ type: 'nextCard', by: 'p3', currentCardId: first });
    expect(g.state.card!.id).toBe(second);
  });

  it('Abstimmung wird aufgelöst, wenn alle abgestimmt haben', () => {
    const g = setup(3);
    g.act({ type: 'start', by: 'p1' });
    g.state = { ...g.state, card: { id: 'cx', templateId: 't', kind: 'vote', text: 'Wer?', sips: 2, playerIds: [], votes: {} } };
    g.act({ type: 'vote', by: 'p1', cardId: 'cx', targetId: 'p2' });
    g.act({ type: 'vote', by: 'p2', cardId: 'cx', targetId: 'p3' });
    expect(g.state.card!.result).toBeUndefined();
    // Stimmen anderer sind vor der Auflösung verborgen
    expect(viewFor(g.state, 'p3').card!.votes).toEqual({ p1: '', p2: '' });
    expect(viewFor(g.state, 'p1').card!.votes).toEqual({ p1: 'p2', p2: '' });
    expect(publicView(g.state).card!.votes).toEqual({ p1: '', p2: '' });
    g.act({ type: 'vote', by: 'p3', cardId: 'cx', targetId: 'p2' });
    expect(g.state.card!.result).toEqual({ loserIds: ['p2'], votes: 2 });
    expect(g.state.players.find((p) => p.id === 'p2')!.stats.sipsDrunk).toBe(2);
  });

  it('läuft mit 2 Spielern: Karten nennen nie dieselbe Person doppelt, Missionen und Angebote klappen', () => {
    const g = setup(2, 11);
    g.act({ type: 'updateSettings', by: 'p1', settings: { miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    for (let i = 0; i < 300; i++) {
      const card = g.state.card!;
      expect(new Set(card.playerIds).size).toBe(card.playerIds.length);
      expect(card.text).not.toMatch(/\{\w+\}/);
      g.act({ type: 'nextCard', by: 'p1', currentCardId: card.id });
    }
    const s = structuredClone(g.state);
    const mission = issueMission(s, g.ctx())!;
    expect(mission.targetIds).not.toContain(mission.playerId);
    const offer = issueOffer(s, g.ctx())!;
    expect(offer.targetIds).not.toContain(offer.playerId);
  });

  it('erzeugt nie Karten mit offenen Platzhaltern', () => {
    const g = setup(3, 7);
    g.act({ type: 'updateSettings', by: 'p1', settings: { miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    for (let i = 0; i < 300; i++) {
      expect(g.state.card!.text).not.toMatch(/\{\w+\}/);
      g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card!.id });
    }
  });
});

describe('Geheime Missionen', () => {
  it('niemand bekommt zwei aktive geheime Missionen', () => {
    const g = setup(3);
    g.act({ type: 'start', by: 'p1' });
    const s = structuredClone(g.state);
    const issued = [issueMission(s, g.ctx()), issueMission(s, g.ctx()), issueMission(s, g.ctx()), issueMission(s, g.ctx())];
    expect(issued.filter(Boolean)).toHaveLength(3);
    expect(issued[3]).toBeNull();
    const owners = s.missions.map((m) => m.playerId);
    expect(new Set(owners).size).toBe(3);
  });

  it('Missionen haben kein Zeitlimit und sind nur für den Empfänger sichtbar', () => {
    const g = setup(4);
    g.act({ type: 'start', by: 'p1' });
    const s = structuredClone(g.state);
    const mission = issueMission(s, g.ctx())!;
    expect(mission.deadline).toBeNull();
    expect(mission.targetIds).not.toContain(mission.playerId);

    const other = s.players.find((p) => p.id !== mission.playerId)!.id;
    expect(viewFor(s, mission.playerId).missions).toHaveLength(1);
    expect(viewFor(s, other).missions).toHaveLength(0);
    expect(publicView(s).missions).toHaveLength(0);
    expect(privateView(s, mission.playerId).missions).toHaveLength(1);
  });

  it('Erfolg -> verteilen, Aufgeben -> Strafschlücke, ohne Aufgeben läuft nichts ab', () => {
    const g = setup(3);
    g.act({ type: 'start', by: 'p1' });
    const s = structuredClone(g.state);
    const a = issueMission(s, g.ctx())!;
    const b = issueMission(s, g.ctx())!;
    const c = issueMission(s, g.ctx())!;
    g.state = s;

    g.act({ type: 'resolveMission', by: a.playerId, missionId: a.id, success: true });
    expect(g.state.distributions).toContainEqual(expect.objectContaining({ playerId: a.playerId, sips: a.reward }));
    // nach Abschluss ist die Mission für alle sichtbar
    const other = g.state.players.find((p) => p.id !== a.playerId)!.id;
    expect(viewFor(g.state, other).missions.map((m) => m.id)).toContain(a.id);

    const ann = g.state.announcements.at(-1)!;
    expect(ann.title).toContain('geheime Mission geschafft');
    expect(ann.actorId).toBe(a.playerId);
    expect(ann.sticky).toBe(true);
    const dist = g.state.distributions.find((d) => d.playerId === a.playerId)!;
    const receiver = g.state.players.find((p) => p.id !== a.playerId)!.id;
    g.act({ type: 'distribute', by: a.playerId, distributionId: dist.id, allocation: { [receiver]: a.reward } });
    expect(g.state.announcements.at(-1)!.sips).toEqual({ [receiver]: a.reward });
    expect(g.state.announcements.at(-1)!.text).toContain(a.text);
    expect(g.state.announcements.at(-1)!.title).toContain('Geheime Mission geschafft!');
    expect(g.state.announcements.at(-1)!.sticky).toBe(true);

    const before = g.state.players.find((p) => p.id === b.playerId)!.stats.sipsDrunk;
    g.act({ type: 'resolveMission', by: b.playerId, missionId: b.id, success: false });
    expect(g.state.players.find((p) => p.id === b.playerId)!.stats.sipsDrunk).toBe(before + b.penalty);

    expect(() => g.act({ type: 'resolveMission', by: a.playerId, missionId: c.id, success: true })).toThrow();
    g.advance(3 * 60 * 60_000);
    expect(g.state.missions.find((m) => m.id === c.id)!.status).toBe('active');
  });

  it('Tick verschickt Missionen automatisch', () => {
    const g = setup(3);
    g.act({ type: 'start', by: 'p1' });
    g.advance(2 * 60_000 + 1);
    // eine – manchmal auch zwei gleichzeitig an verschiedene Leute
    const active = g.state.missions.filter((m) => m.status === 'active');
    expect(active.length).toBeGreaterThanOrEqual(1);
    expect(active.length).toBeLessThanOrEqual(2);
  });
});

describe('Offene Angebote', () => {
  function withOffer(seed = 3) {
    const g = setup(4, seed);
    g.act({ type: 'start', by: 'p1' });
    const s = structuredClone(g.state);
    const offer = issueOffer(s, g.ctx())!;
    g.state = s;
    return { g, offer };
  }

  it('Ablehnen gibt es erhöht an jemand anderen weiter', () => {
    const { g, offer } = withOffer();
    const first = offer.playerId;
    g.act({ type: 'respondOffer', by: first, offerId: offer.id, accept: false });
    const updated = g.state.offers.find((o) => o.id === offer.id)!;
    if (offer.escalationsLeft > 0) {
      expect(updated.status).toBe('pending');
      expect(updated.playerId).not.toBe(first);
      expect(updated.reward).toBeGreaterThan(offer.reward);
      expect(updated.targetIds).not.toContain(updated.playerId);
    } else {
      expect(updated.status).toBe('vanished');
    }
  });

  it('verschwindet, wenn niemand annimmt (max. 1–5 Erhöhungen)', () => {
    for (let seed = 1; seed < 20; seed++) {
      const { g, offer } = withOffer(seed);
      expect(offer.escalationsLeft).toBeGreaterThanOrEqual(1);
      expect(offer.escalationsLeft).toBeLessThanOrEqual(5);
      let current = g.state.offers.find((o) => o.id === offer.id)!;
      let rounds = 0;
      while (current.status === 'pending') {
        g.advance(OFFER_RESPONSE_MS); // Zeit läuft ab = Ablehnung
        current = g.state.offers.find((o) => o.id === offer.id)!;
        rounds++;
      }
      expect(current.status).toBe('vanished');
      expect(rounds).toBeLessThanOrEqual(Math.min(offer.escalationsLeft + 1, 4));
    }
  });

  it('Annehmen und Erledigen erzeugt eine Verteilung, Kneifen kostet Schlücke', () => {
    const { g, offer } = withOffer();
    g.act({ type: 'respondOffer', by: offer.playerId, offerId: offer.id, accept: true });
    g.act({ type: 'completeOffer', by: offer.playerId, offerId: offer.id, done: true });
    const dist = g.state.distributions.find((d) => d.playerId === offer.playerId)!;
    expect(dist.sips).toBe(offer.reward);

    const receiver = g.state.players.find((p) => p.id !== offer.playerId)!.id;
    expect(() =>
      g.act({ type: 'distribute', by: offer.playerId, distributionId: dist.id, allocation: { [receiver]: offer.reward + 1 } }),
    ).toThrow('genau');
    g.act({ type: 'distribute', by: offer.playerId, distributionId: dist.id, allocation: { [receiver]: offer.reward } });
    expect(g.state.players.find((p) => p.id === receiver)!.stats.sipsDrunk).toBe(offer.reward);
  });

  it('man darf Schlücke auch an sich selbst verteilen', () => {
    const { g, offer } = withOffer();
    g.act({ type: 'respondOffer', by: offer.playerId, offerId: offer.id, accept: true });
    g.act({ type: 'completeOffer', by: offer.playerId, offerId: offer.id, done: true });
    const dist = g.state.distributions.find((d) => d.playerId === offer.playerId)!;
    const me = () => g.state.players.find((p) => p.id === offer.playerId)!;
    const before = me().stats.sipsDrunk;
    g.act({ type: 'distribute', by: offer.playerId, distributionId: dist.id, allocation: { [offer.playerId]: offer.reward } });
    expect(me().stats.sipsDrunk).toBe(before + offer.reward);
    expect(me().stats.sipsGiven).toBe(0);
  });

  it('eine geheime und eine öffentliche Aufgabe gleichzeitig sind erlaubt, aber nicht zwei Angebote', () => {
    const g = setup(3);
    g.act({ type: 'start', by: 'p1' });
    const s = structuredClone(g.state);
    for (let i = 0; i < 3; i++) issueMission(s, g.ctx());
    for (let i = 0; i < 3; i++) issueOffer(s, g.ctx());
    expect(issueOffer(s, g.ctx())).toBeNull();
    for (const p of s.players) {
      expect(s.missions.filter((m) => m.playerId === p.id && m.status === 'active')).toHaveLength(1);
      expect(s.offers.filter((o) => o.playerId === p.id && o.status === 'pending')).toHaveLength(1);
    }
  });
});

describe('Geheime Missionen: Häufigkeit und keine Wiederholung', () => {
  it('jede Mission kommt nur einmal pro Spiel – danach ist Schluss', async () => {
    const { MISSION_TEMPLATES, missionGroup, missionGroupCount } = await import('./content/missions');
    const { missionsLeft } = await import('./engine');
    const g = setup(4);
    g.act({ type: 'start', by: 'p1' });
    for (let i = 0; i < 2000 && g.state.nextMissionAt !== null; i++) {
      g.advance(60_000);
      // Missionen sofort erledigen, damit alle wieder frei sind
      for (const m of g.state.missions.filter((m) => m.status === 'active')) {
        g.act({ type: 'resolveMission', by: m.playerId, missionId: m.id, success: true });
      }
      for (const d of [...g.state.distributions]) {
        const other = g.state.players.find((p) => p.id !== d.playerId)!.id;
        g.act({ type: 'distribute', by: d.playerId, distributionId: d.id, allocation: { [other]: d.sips } });
      }
    }
    const groups = g.state.missions.map((m) => missionGroup(MISSION_TEMPLATES.find((t) => t.id === m.templateId)!));
    expect(new Set(groups).size).toBe(groups.length);
    expect(groups.length).toBe(missionGroupCount(g.state.settings.spicy));
    // nur eine Musik-Mission pro Spiel
    expect(g.state.missions.filter((m) => m.templateId.startsWith('music-'))).toHaveLength(1);
    expect(missionsLeft(g.state)).toBe(0);
    expect(g.state.nextMissionAt).toBeNull();
    expect(() => g.act({ type: 'debugSpawn', by: 'p1', what: 'mission' })).toThrow('schon gespielt');
  });

  it('manchmal bekommen zwei Leute gleichzeitig eine unterschiedliche Mission', () => {
    let doubles = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = setup(4, seed);
      g.act({ type: 'start', by: 'p1' });
      g.advance(2 * 60_000);
      const active = g.state.missions.filter((m) => m.status === 'active');
      expect(active.length).toBeGreaterThanOrEqual(1);
      expect(active.length).toBeLessThanOrEqual(2);
      if (active.length === 2) {
        doubles++;
        expect(active[0].playerId).not.toBe(active[1].playerId);
        expect(active[0].templateId).not.toBe(active[1].templateId);
        expect(active[0].issuedAt).toBe(active[1].issuedAt);
      }
    }
    expect(doubles).toBeGreaterThan(5);
    expect(doubles).toBeLessThan(30);
  });
});

describe('Missionen mit und ohne Zielperson', () => {
  it('ohne Zielperson kommt zu ca. 65 %, mit Zielperson zu ca. 35 %', async () => {
    const { MISSION_TEMPLATES, missionGroup } = await import('./content/missions');
    let open = 0;
    let targeted = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      const g = setup(3, seed);
      g.act({ type: 'start', by: 'p1' });
      const s = structuredClone(g.state);
      const m = issueMission(s, g.ctx())!;
      const t = MISSION_TEMPLATES.find((x) => x.id === m.templateId)!;
      const variants = MISSION_TEMPLATES.filter((x) => missionGroup(x) === missionGroup(t));
      if (!variants.some((x) => x.text.includes('{t}')) || variants.every((x) => x.text.includes('{t}'))) continue;
      if (m.targetIds.length > 0) {
        targeted++;
        expect(m.text).not.toContain('{t}');
      } else open++;
    }
    const share = open / (open + targeted);
    expect(open + targeted).toBeGreaterThan(100);
    expect(share).toBeGreaterThan(0.55);
    expect(share).toBeLessThan(0.75);
  });
});

describe('Timer aus Karten', () => {
  function drawUntil(g: ReturnType<typeof setup>, pred: (s: GameState) => boolean) {
    for (let i = 0; i < 500; i++) {
      if (g.state.card && pred(g.state)) return;
      g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card?.id ?? null });
    }
    throw new Error('Karte nicht gefunden');
  }
  function game() {
    const g = setup(3);
    g.act({ type: 'updateSettings', by: 'p1', settings: { missionsEnabled: false, offersEnabled: false, miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    return g;
  }

  it('Regeln laufen sofort 3–10 Minuten, nie zweimal hintereinander gleich lang, und enden mit Feed', () => {
    const g = game();
    const lengths: number[] = [];
    for (let k = 0; k < 6; k++) {
      drawUntil(g, (s) => s.card!.kind === 'rule');
      const t = g.state.timers!.find((x) => x.id === g.state.card!.timerId)!;
      expect(t.kind).toBe('rule');
      expect(t.endsAt).not.toBeNull();
      expect(t.durationMs).toBeGreaterThanOrEqual(3 * 60_000);
      expect(t.durationMs).toBeLessThanOrEqual(10 * 60_000);
      expect(g.state.card!.text).toMatch(/^Neue Regel für \d+ Minuten:/);
      if (lengths.length && g.state.timers!.filter((x) => x.kind === 'rule').length > 1) expect(t.durationMs).not.toBe(lengths.at(-1));
      lengths.push(t.durationMs);
      g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card!.id });
    }
    expect(g.state.timers!.length).toBeLessThanOrEqual(4);
    g.advance(11 * 60_000);
    expect(g.state.timers).toHaveLength(0);
    expect(g.state.rule).toBeNull();
    expect(g.state.feed.some((f) => f.text.startsWith('Regel vorbei'))).toBe(true);
  });

  it('Aufgaben-Timer startet erst per Antippen und läuft bei der nächsten Karte weiter', () => {
    const g = game();
    drawUntil(g, (s) => s.card!.kind === 'task' && !!s.card!.timerId);
    const id = g.state.card!.timerId!;
    expect(g.state.timers!.find((t) => t.id === id)!.endsAt).toBeNull();
    g.act({ type: 'startTimer', by: 'p2', timerId: id });
    const t = g.state.timers!.find((x) => x.id === id)!;
    expect(t.endsAt).toBe(g.ctx().now + t.durationMs);
    g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card!.id });
    expect(g.state.timers!.some((x) => x.id === id)).toBe(true);
    g.advance(t.durationMs + 9_000);
    expect(g.state.timers!.some((x) => x.id === id)).toBe(false);
  });

  it('nicht gestartete Aufgaben-Timer verfallen mit der nächsten Karte', () => {
    const g = game();
    drawUntil(g, (s) => s.card!.kind === 'task' && !!s.card!.timerId);
    const id = g.state.card!.timerId!;
    g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card!.id });
    expect(g.state.timers!.some((x) => x.id === id)).toBe(false);
  });
});

describe('Karten mit geheimem Teil', () => {
  it('nur die betroffene Person sieht, um wen es geht', () => {
    const g = setup(4);
    g.act({ type: 'updateSettings', by: 'p1', settings: { missionsEnabled: false, offersEnabled: false, miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    for (let i = 0; i < 800 && !(g.state.card?.secret && !g.state.card.activity); i++) g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card?.id ?? null });
    const card = g.state.card!;
    expect(card.secret).toBeDefined();
    const owner = card.secret!.playerId;
    const others = g.state.players.filter((p) => p.id !== owner);
    // Der Kartentext verrät keine weitere Person
    for (const p of others) expect(card.text).not.toContain(p.name);
    expect(viewFor(g.state, owner).card!.secret!.text).toBe(card.secret!.text);
    expect(card.secret!.text).toMatch(new RegExp(others.map((p) => p.name).join('|')));
    for (const p of others) expect(viewFor(g.state, p.id).card!.secret!.text).toBe('');
    expect(publicView(g.state).card!.secret!.text).toBe('');
  });
});

describe('Zurückpfeil bei Karten', () => {
  it('geht zurück, dann wieder vor, und erst danach kommen neue Karten', () => {
    const g = setup(3);
    g.act({ type: 'updateSettings', by: 'p1', settings: { missionsEnabled: false, offersEnabled: false, miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    const first = g.state.card!;
    expect(publicView(g.state).cardBackCount).toBe(0);
    g.act({ type: 'nextCard', by: 'p2', currentCardId: first.id });
    const second = g.state.card!;
    g.act({ type: 'nextCard', by: 'p2', currentCardId: second.id });
    const third = g.state.card!;
    expect(third.number).toBe(3);
    expect(publicView(g.state).cardBackCount).toBe(2);
    expect(publicView(g.state).cardBack).toEqual([]);

    const played = g.state.cardsPlayed;
    const sipsBefore = g.state.players.map((p) => p.stats.sipsDrunk);
    const distsBefore = g.state.distributions.length;
    g.act({ type: 'prevCard', by: 'p3', currentCardId: third.id });
    expect(g.state.card!.id).toBe(second.id);
    g.act({ type: 'prevCard', by: 'p3', currentCardId: second.id });
    expect(g.state.card!.id).toBe(first.id);
    // weiter zurück geht nicht
    g.act({ type: 'prevCard', by: 'p3', currentCardId: first.id });
    expect(g.state.card!.id).toBe(first.id);

    g.act({ type: 'nextCard', by: 'p1', currentCardId: first.id });
    expect(g.state.card!.id).toBe(second.id);
    g.act({ type: 'nextCard', by: 'p1', currentCardId: second.id });
    expect(g.state.card!.id).toBe(third.id);
    // Zurück und vor ändert nichts am Spielstand
    expect(g.state.cardsPlayed).toBe(played);
    expect(g.state.players.map((p) => p.stats.sipsDrunk)).toEqual(sipsBefore);
    expect(g.state.distributions.length).toBe(distsBefore);

    g.act({ type: 'nextCard', by: 'p1', currentCardId: third.id });
    expect(g.state.card!.number).toBe(4);
  });
});

describe('Timer anhalten', () => {
  it('Antippen hält an, nochmal Antippen läuft weiter – angehaltene laufen nicht ab', () => {
    const g = setup(3);
    g.act({ type: 'updateSettings', by: 'p1', settings: { missionsEnabled: false, offersEnabled: false, miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    for (let i = 0; i < 500 && !(g.state.card?.kind === 'rule'); i++) g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card?.id ?? null });
    const id = g.state.card!.timerId!;
    const timer = () => g.state.timers!.find((t) => t.id === id)!;
    const total = timer().durationMs;
    g.advance(60_000);
    g.act({ type: 'toggleTimer', by: 'p2', timerId: id });
    expect(timer().pausedLeft).toBe(total - 60_000);
    g.advance(60 * 60_000); // eine Stunde angehalten
    expect(timer()).toBeDefined();
    g.act({ type: 'toggleTimer', by: 'p3', timerId: id });
    expect(timer().pausedLeft).toBeNull();
    expect(timer().endsAt).toBe(g.ctx().now + total - 60_000);
    g.advance(total);
    expect(g.state.timers!.some((t) => t.id === id)).toBe(false);
  });
});

describe('Effekte über die Karte hinaus', () => {
  it('Trinkbuddy läuft bis zur nächsten Regel und meldet dann „vorbei“', () => {
    const g = setup(3);
    g.act({ type: 'updateSettings', by: 'p1', settings: { missionsEnabled: false, offersEnabled: false, miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    const next = () => g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card?.id ?? null });
    for (let i = 0; i < 2000 && !g.state.card!.text.includes('Trinkbuddy aus'); i++) next();
    expect(g.state.card!.text).toContain('Trinkbuddy aus');
    const p1 = g.state.card!.text.split(' sucht')[0];
    expect(publicView(g.state).effects).toEqual([expect.objectContaining({ end: 'nextRule', label: `Trinkbuddy von ${p1}` })]);
    next();
    while (g.state.card!.kind !== 'rule') {
      expect(g.state.effects!.some((e) => e.label === `Trinkbuddy von ${p1}`)).toBe(true);
      next();
    }
    expect(g.state.effects!.some((e) => e.label === `Trinkbuddy von ${p1}`)).toBe(false);
    expect(g.state.notices!.map((n) => n.text)).toContain(`Neue Regel – der Trinkbuddy von ${p1} ist wieder frei.`);
    next();
    expect(g.state.notices!.some((n) => n.text.includes(`Trinkbuddy von ${p1}`))).toBe(false);
  });

  it('Regel-Timer, der abläuft, meldet „Regel vorbei“', () => {
    const g = setup(3);
    g.act({ type: 'updateSettings', by: 'p1', settings: { missionsEnabled: false, offersEnabled: false, miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    for (let i = 0; i < 500 && g.state.card!.kind !== 'rule'; i++) g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card!.id });
    g.advance(11 * 60_000);
    expect(g.state.notices!.some((n) => n.text.startsWith('Regel vorbei:'))).toBe(true);
  });
});

describe('Bots in echten Räumen', () => {
  it('nur der Host holt Bots dazu und wirft sie raus', () => {
    const g = setup(2);
    expect(() => g.act({ type: 'addBot', by: 'p2' })).toThrow();
    g.act({ type: 'addBot', by: 'p1' });
    g.act({ type: 'addBot', by: 'p1', name: 'Robo' });
    const bots = g.state.players.filter((p) => p.bot);
    expect(bots.map((p) => p.name)).toEqual(['Bot Berta', 'Robo']);
    expect(() => g.act({ type: 'addBot', by: 'p1', name: 'robo' })).toThrow();
    expect(() => g.act({ type: 'removeBot', by: 'p1', playerId: 'p2' })).toThrow();
    g.act({ type: 'removeBot', by: 'p1', playerId: bots[0].id });
    expect(g.state.players.filter((p) => p.bot).map((p) => p.name)).toEqual(['Robo']);
  });
});

describe('Mehrheit gewinnt', () => {
  function toSplit(g: ReturnType<typeof setup>) {
    g.act({ type: 'updateSettings', by: 'p1', settings: { missionsEnabled: false, offersEnabled: false, miniGames: [] } });
    g.act({ type: 'start', by: 'p1' });
    for (let i = 0; i < 2000 && g.state.card!.kind !== 'split'; i++) g.act({ type: 'nextCard', by: 'p1', currentCardId: g.state.card!.id });
    return g.state.card!;
  }
  it('Minderheit trinkt, Stimmen bleiben bis zur Auflösung geheim', () => {
    const g = setup(3);
    const card = toSplit(g);
    expect(card.options).toHaveLength(2);
    g.act({ type: 'vote', by: 'p1', cardId: card.id, targetId: '0' });
    g.act({ type: 'vote', by: 'p2', cardId: card.id, targetId: '0' });
    expect(Object.values(publicView(g.state).card!.votes!)).toEqual(['', '']);
    expect(() => g.act({ type: 'vote', by: 'p3', cardId: card.id, targetId: 'p1' })).toThrow();
    g.act({ type: 'vote', by: 'p3', cardId: card.id, targetId: '1' });
    expect(g.state.card!.result).toMatchObject({ loserIds: ['p3'], counts: [2, 1] });
    expect(g.state.players.find((p) => p.id === 'p3')!.stats.sipsDrunk).toBeGreaterThanOrEqual(card.sips);
  });
  it('alle einig: niemand trinkt', () => {
    const g = setup(2);
    const card = toSplit(g);
    g.act({ type: 'vote', by: 'p1', cardId: card.id, targetId: '1' });
    g.act({ type: 'vote', by: 'p2', cardId: card.id, targetId: '1' });
    expect(g.state.card!.result!.loserIds).toEqual([]);
  });
});

describe('Missionen mit eigenem Timer', () => {
  it('fester Timer: selbst starten, nur ein Versuch; sonst frei wählbar und neu startbar', () => {
    const g = setup(3);
    g.act({ type: 'start', by: 'p1' });
    const s = g.state;
    s.missions.push({
      id: 'mx',
      templateId: 'only-yes',
      playerId: 'p2',
      targetIds: [],
      text: 'Sag 5 Minuten lang nur „Ja“',
      reward: 3,
      penalty: 2,
      issuedAt: 0,
      deadline: null,
      status: 'active',
      selfTimer: 300,
    });
    g.act({ type: 'startMissionTimer', by: 'p2', missionId: 'mx', seconds: 60 });
    expect(g.state.missions.find((m) => m.id === 'mx')!.timerSeconds).toBe(300);
    expect(() => g.act({ type: 'startMissionTimer', by: 'p2', missionId: 'mx' })).toThrow('nur einen Versuch');
    expect(() => g.act({ type: 'stopMissionTimer', by: 'p2', missionId: 'mx' })).toThrow('nur einen Versuch');
    // „Geschafft“ entscheidet man selbst – auch vor Ablauf
    g.act({ type: 'resolveMission', by: 'p2', missionId: 'mx', success: true });
    expect(g.state.missions.find((m) => m.id === 'mx')!.status).toBe('success');

    g.state.missions.push({ ...g.state.missions.find((m) => m.id === 'mx')!, id: 'my', status: 'active', selfTimer: undefined, selfTimerStartedAt: undefined, timerSeconds: undefined });
    expect(() => g.act({ type: 'startMissionTimer', by: 'p2', missionId: 'my' })).toThrow('Dauer');
    g.act({ type: 'startMissionTimer', by: 'p2', missionId: 'my', seconds: 120 });
    g.act({ type: 'stopMissionTimer', by: 'p2', missionId: 'my' });
    g.act({ type: 'startMissionTimer', by: 'p2', missionId: 'my', seconds: 180 });
    expect(g.state.missions.find((m) => m.id === 'my')!.timerSeconds).toBe(180);
    // privat: im öffentlichen Zustand ist die laufende Mission samt Timer nicht zu sehen
    expect(publicView(g.state).missions.some((m) => m.id === 'my')).toBe(false);
  });
});

describe('Angebot mit eigenem Ausgang', () => {
  it('nicht geschafft: man selbst trinkt 4, alle anderen 2', () => {
    const g = setup(3);
    g.act({ type: 'start', by: 'p1' });
    const before = g.state.players.map((p) => p.stats.sipsDrunk);
    g.state.offers.push({
      id: 'ox',
      templateId: 't',
      text: 'Mal alle Spieler der Runde.',
      targetIds: [],
      reward: 4,
      playerId: 'p2',
      declinedBy: [],
      escalationsLeft: 0,
      round: 1,
      status: 'accepted',
      issuedAt: 0,
      respondBy: 0,
      fail: { self: 4, others: 2 },
    });
    g.act({ type: 'completeOffer', by: 'p2', offerId: 'ox', done: false });
    const diff = g.state.players.map((p, i) => p.stats.sipsDrunk - before[i]);
    expect(diff).toEqual([2, 4, 2]);
  });
});

describe('Kartengruppen', () => {
  it('bringt pro Spiel höchstens eine Variante einer Gruppe', () => {
    const groupOf = new Map(CARD_TEMPLATES.filter((t) => t.group).map((t) => [t.id, t.group!]));
    expect(groupOf.size).toBeGreaterThan(1);
    for (let seed = 1; seed <= 5; seed++) {
      const g = setup(4, seed);
      const s = structuredClone(g.state);
      s.phase = 'playing';
      const seen: string[] = [];
      for (let i = 0; i < 1500; i++) {
        const card = drawCard(s, g.ctx());
        const group = groupOf.get(card.templateId);
        if (group) seen.push(group);
      }
      expect(seen.length).toBeGreaterThan(0);
      expect(new Set(seen).size).toBe(seen.length);
    }
  });
});

describe('Activity', () => {
  function withActivity() {
    const g = setup(4);
    g.act({ type: 'start', by: 'p1' });
    g.act({ type: 'debugSpawn', by: 'p1', what: 'activity' });
    const card = g.state.card!;
    return { g, card, performer: card.activity!.performerId };
  }

  it('nur die darstellende Person kennt den Begriff', () => {
    const { g, card, performer } = withActivity();
    expect(card.kind).toBe('activity');
    expect(card.secret?.text).toBeTruthy();
    expect(card.secret?.playerId).toBe(performer);
    const other = g.state.players.find((p) => p.id !== performer)!.id;
    const json = JSON.stringify(viewFor(g.state, other));
    expect(json).not.toContain(`"${card.secret!.text}"`);
    expect(viewFor(g.state, performer).card?.secret?.text).toBe(card.secret!.text);
  });

  it('erraten: beide verteilen 2 – danach sehen alle den Begriff', () => {
    const { g, card, performer } = withActivity();
    const guesser = g.state.players.find((p) => p.id !== performer)!.id;
    // jemand, der weder dran noch Host ist
    const other = g.state.players.find((p) => p.id !== performer && p.id !== guesser && p.id !== g.state.hostId)!.id;
    expect(() => g.act({ type: 'activityResult', by: other, cardId: card.id, guesserId: guesser })).toThrow('Person, die dran ist');
    g.act({ type: 'activityResult', by: performer, cardId: card.id, guesserId: guesser });
    const dists = g.state.distributions.filter((d) => d.icon === '🎭');
    expect(dists.map((d) => d.playerId).sort()).toEqual([performer, guesser].sort());
    expect(dists.every((d) => d.sips === 2)).toBe(true);
    expect(viewFor(g.state, other).card?.secret?.text).toBe(card.secret!.text);
    // zweite Meldung wird ignoriert
    g.act({ type: 'activityResult', by: performer, cardId: card.id, guesserId: null });
    expect(g.state.card!.activity!.outcome!.guesserId).toBe(guesser);
  });

  it('keiner errät: die darstellende Person trinkt 2', () => {
    const { g, card, performer } = withActivity();
    const before = g.state.players.find((p) => p.id === performer)!.stats.sipsDrunk;
    g.act({ type: 'activityResult', by: performer, cardId: card.id, guesserId: null });
    expect(g.state.players.find((p) => p.id === performer)!.stats.sipsDrunk).toBe(before + 2);
    expect(g.state.distributions).toHaveLength(0);
  });
});
