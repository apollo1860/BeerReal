// Pferderennen aus apollo1860/Drinkico: Namen, Stärken, Quoten und Rennverlauf.
// Der Verlauf hängt nur vom Seed ab, dadurch sehen alle Handys dasselbe Rennen.

export const HORSE_NAMES = [
  'Usain Colt', 'Heu Jackman', 'Mähnuel Neuer', 'Galoppi Goldberg', 'Pony Montana', 'Pony Soprano', 'Trabbi Williams',
  'Huf Grant', 'Hufeisenhower', 'Rossputin', 'Gaul Pogba', 'Jean-Gaul Belmondo', 'Pferdinand', 'Trabzonspor', 'Galoppagos',
  'Auf Wiehersehen', 'Pferdauungsschnaps', 'Fix und Pferdig', 'Pferdammt schnell', 'Pferdacht auf Kater', 'Pferdient gewonnen',
  'Schimmelpilz', 'Heuschnupfen', 'Heureka', 'Zügellos', 'Sattelschlepper', 'Seepferdchen', 'Fertiglasagne', 'Doppelkorn',
  'Mähne Güte', 'Prost Mähnzeit', 'Stuten Morgen', 'Stutegart', 'Hüftgold', 'Reitzwecke', 'Schnapsgaul', 'Jägermähne',
  'Promillepferd', 'Huf Huf Hurra', 'Sir Galoppalot', 'Trojanischer Gaul', 'Hott Dog', 'Traberlgaudi', 'Kein Ponyhof',
];
export const RACE_NAMES = [
  'Hufbräuhaus-Derby', 'Großer Preis vom Tresen', 'Apfelkorn-Cup', 'Heuballen-Trophy',
  'Rennen um die goldene Karotte', 'Pferdammt-lang-her-Gedächtnisrennen',
];
const HORSE_STRENGTH = [5, 3.6, 2.7, 2, 1.4, 0.9];
export const LANE_COLORS = ['#e2001a', '#2563eb', '#fde100', '#0fae5c', '#f36c21', '#8b3fd1'];
export const LANE_TEXT = ['#fff', '#fff', '#000', '#fff', '#fff', '#fff'];
export const HORSE_BETS = { W: 'Sieg', T: 'Top 3', L: 'Letzter' } as const;

export const MAX_STAKE = 5;
export const MAX_GAIN = 20;
const MAX_ODD = 25;

export type Horse = { name: string; s: number };

export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function probToOdd(p: number) {
  const margin = 1.07;
  return Math.min(MAX_ODD, Math.max(1.03, Math.round((1 / (p * margin)) * 100) / 100));
}

export function horseOdds(s: number[]): Record<string, number> {
  const n = s.length;
  const win = Array(n).fill(0), top = Array(n).fill(0), last = Array(n).fill(0);
  const rec = (left: number[], sum: number, p: number, depth: number) => {
    for (const i of left) {
      const q = left.length === 1 ? p : (p * s[i]) / sum;
      if (depth === 0) win[i] += q;
      if (depth < 3) top[i] += q;
      if (left.length === 1) {
        last[i] += q;
        continue;
      }
      rec(left.filter((x) => x !== i), sum - s[i], q, depth + 1);
    }
  };
  rec(s.map((_, i) => i), s.reduce((a, b) => a + b, 0), 1, 0);
  const odds: Record<string, number> = {};
  s.forEach((_, i) => {
    odds[`W${i}`] = probToOdd(win[i]);
    odds[`T${i}`] = probToOdd(top[i]);
    odds[`L${i}`] = probToOdd(last[i]);
  });
  return odds;
}

export function drawHorses(rng: () => number) {
  const shuffle = <T,>(arr: T[]) => arr.map((v) => [rng(), v] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const names = shuffle(HORSE_NAMES).slice(0, 6);
  const s = shuffle(HORSE_STRENGTH).map((v) => Math.round(v * (0.85 + rng() * 0.3) * 100) / 100);
  return {
    horses: names.map((name, i) => ({ name, s: s[i] })),
    race: RACE_NAMES[Math.floor(rng() * RACE_NAMES.length)],
    odds: horseOdds(s),
  };
}

export interface RacePlan {
  /** Dauer in Sekunden */
  end: number;
  pos: (h: number, t: number) => number;
  standing: (t: number) => number[];
  notes: { t: number; text: string }[];
  order: number[];
}

export function buildRace(seed: number, hs: Horse[]): RacePlan {
  const rnd = mulberry32(seed);
  const n = hs.length;
  const order: number[] = [];
  const left = hs.map((_, i) => i);
  while (left.length) {
    let x = rnd() * left.reduce((a, i) => a + hs[i].s, 0);
    let k = 0;
    while (k < left.length - 1 && (x -= hs[left[k]].s) > 0) k++;
    order.push(left.splice(k, 1)[0]);
  }
  // Zielzeiten: knapp hintereinander, damit es bis zum Schluss spannend bleibt
  const fin: number[] = [], rank: number[] = [];
  let f = 21;
  order.forEach((h, k) => {
    if (k) f += (k === 1 ? 0.15 : 0.25) + rnd() * 0.55;
    fin[h] = f;
    rank[h] = k;
  });
  // Schwankungen unterwegs sorgen für Überholmanöver und sind an Start und Ziel genau null
  const waves = hs.map(() => {
    const w = [1, 2, 3, 5].map((k) => [k, (rnd() * 2 - 1) / Math.sqrt(k)] as [number, number]);
    const steep = w.reduce((a, [k, v]) => a + Math.abs(v) * k * Math.PI, 0);
    return w.map(([k, v]) => [k, (v * 0.75) / steep] as [number, number]);
  });
  const pos = (h: number, t: number) => {
    const u = Math.max(0, t) / fin[h];
    if (u >= 1) return 1 + (0.055 - rank[h] * 0.007) * (1 - Math.exp(-(u - 1) * 18));
    return u + waves[h].reduce((a, [k, v]) => a + v * Math.sin(k * Math.PI * u), 0);
  };
  const standing = (t: number) =>
    t >= fin[order[n - 1]] ? order.slice() : hs.map((_, i) => i).sort((a, b) => pos(b, t) - pos(a, t) || a - b);

  const say = (list: string[], a: number, b?: number) =>
    list[Math.floor(rnd() * list.length)].replace(/\{([ab])\}/g, (_, k) => hs[k === 'a' ? a : b!].name);
  const notes = [{ t: 0, text: 'Die Boxen sind offen – und ab geht der wilde Ritt!' }];
  let leader = standing(2.5)[0];
  let noted = 2.5;
  notes.push({ t: 2.5, text: say(['{a} erwischt den besten Start!', '{a} prescht sofort nach vorn!'], leader) });
  for (let t = 4; t < 17; t += 0.25) {
    const now = standing(t);
    if (t === 10.5) {
      notes.push({ t, text: say(['{a} trabt gemütlich hinterher.', '{a} hat wohl zu viel Hafer gefrühstückt.', '{a} sucht noch den Weg.'], now[n - 1]) });
    } else if (now[0] !== leader && standing(t + 0.75)[0] === now[0] && t - noted > 1.7) {
      notes.push({
        t,
        text: say(['{a} übernimmt die Führung vor {b}!', '{a} galoppiert an {b} vorbei!', 'Was macht denn {a} da? Führung!', '{a} zieht an {b} vorbei wie ein geölter Blitz!'], now[0], now[1]),
      });
      leader = now[0];
      noted = t;
    }
  }
  const last = standing(17.5);
  notes.push({ t: 17.5, text: say(['Zielgerade! {a} knapp vor {b}!', 'Letzte Meter! {a} und {b} geben alles!'], last[0], last[1]) });
  notes.push({ t: fin[order[0]], text: say(['{a} gewinnt!', '{a} holt sich den Sieg!'], order[0]) });
  return { end: fin[order[n - 1]] + 1.5, pos, standing, notes, order };
}

export function betWon(pick: string, order: number[]): boolean {
  const type = pick[0];
  const horse = Number(pick.slice(1));
  const place = order.indexOf(horse);
  if (type === 'W') return place === 0;
  if (type === 'T') return place >= 0 && place < 3;
  return place === order.length - 1;
}

export function possibleGain(odds: Record<string, number>, bet: { pick: string; stake: number }) {
  return Math.min(MAX_GAIN, Math.round(bet.stake * (odds[bet.pick] ?? 1)));
}

export function betLabel(horses: Horse[], pick: string) {
  const type = pick[0] as keyof typeof HORSE_BETS;
  return `${HORSE_BETS[type]}: ${horses[Number(pick.slice(1))]?.name ?? '?'}`;
}
