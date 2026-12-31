/** Mäxchen: Würfelwerte als Zahl (höhere Ziffer zuerst), z. B. 21 = Mäxchen, 66 = Sechserpasch, 54. */
export type MaexValue = number;

export const MAEXCHEN = {
  rounds: 4,
  /** beim Lügen erwischt */
  liarSips: 1,
  /** zu Unrecht angezweifelt */
  doubterSips: 1,
  /** Mäxchen geglaubt */
  believeMaexchenSips: 1,
  /** echtes Mäxchen angezweifelt */
  doubtRealMaexchenSips: 4,
};

/** Alle möglichen Werte, vom höchsten zum niedrigsten */
export const MAEX_VALUES: MaexValue[] = [
  21,
  66, 55, 44, 33, 22, 11,
  65, 64, 63, 62, 61, 54, 53, 52, 51, 43, 42, 41, 32, 31,
];

/** Rang: größer = besser */
export const maexRank = (v: MaexValue) => MAEX_VALUES.length - MAEX_VALUES.indexOf(v);

export const isMaexValue = (v: unknown): v is MaexValue => typeof v === 'number' && MAEX_VALUES.includes(v);

export function rollValue(a: number, b: number): MaexValue {
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return hi * 10 + lo;
}

const PASCH = ['Einer', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser'];
export function maexName(v: MaexValue) {
  if (v === 21) return 'Mäxchen';
  const a = Math.floor(v / 10);
  const b = v % 10;
  return a === b ? `${PASCH[a - 1]}pasch` : String(v);
}
