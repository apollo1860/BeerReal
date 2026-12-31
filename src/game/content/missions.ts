import type { MissionTemplate } from '../types';

let i = 0;
const m = (text: string, extra: Omit<MissionTemplate, 'id' | 'text'>): MissionTemplate => ({
  id: `mission-${++i}`,
  text,
  ...extra,
});

type Extra = Omit<MissionTemplate, 'id' | 'text' | 'group'>;
const EASY = { minutes: [3, 6], reward: [2, 3], penalty: [2, 2] } satisfies Omit<Extra, 'proof'>;
const MEDIUM = { minutes: [5, 8], reward: [3, 4], penalty: [2, 3] } satisfies Omit<Extra, 'proof'>;
const HARD = { minutes: [6, 10], reward: [4, 6], penalty: [3, 4] } satisfies Omit<Extra, 'proof'>;

/** Eine Mission in zwei Varianten: mit Zielperson {t} und ohne. Pro Spiel kommt nur eine davon. */
const both = (group: string, withTarget: string, withoutTarget: string, extra: Extra): MissionTemplate[] => [
  { id: `${group}-t`, group, text: withTarget, ...extra },
  { id: `${group}-o`, group, text: withoutTarget, ...extra },
];
const solo = (group: string, text: string, extra: Extra): MissionTemplate[] => [{ id: group, group, text, ...extra }];


/**
 * Geheime Missionen. Nur der/die Empfänger/in sieht sie. Wer erwischt wird
 * oder die Zeit verstreichen lässt, kassiert die Strafschlücke.
 * {t} = zufällige Zielperson
 */
export const MISSION_TEMPLATES: MissionTemplate[] = [
  m('Mach heimlich 3 Fotos von {t}s linkem Ohr.', { minutes: [4, 7], reward: [3, 4], penalty: [2, 3], proof: 'Fotos zeigen' }),
  m('Mach heimlich 5 Fotos von {t}s Oberarm.', { minutes: [5, 8], reward: [3, 5], penalty: [2, 3], proof: 'Fotos zeigen' }),
  m('Mach heimlich ein Foto von {t}s Nase in Großaufnahme.', { minutes: [3, 6], reward: [3, 4], penalty: [2, 3], proof: 'Foto zeigen' }),
  m('Mach heimlich 4 Fotos von {t}s Händen.', { minutes: [4, 7], reward: [3, 4], penalty: [2, 3], proof: 'Fotos zeigen' }),
  m('Mach heimlich ein Selfie, auf dem {t} im Hintergrund zu sehen ist – ohne dass {t} es merkt.', { minutes: [3, 6], reward: [3, 4], penalty: [2, 3], proof: 'Selfie zeigen' }),
  m('Klau unbemerkt einen Gegenstand aus dem Besitz von {t} (Feuerzeug, Kippe, Schlüssel …) und behalte ihn bis zum Ende der Mission.', { minutes: [5, 10], reward: [4, 5], penalty: [3, 4], proof: 'Gegenstand präsentieren' }),
  m('Nimm mindestens 3 Schlücke aus dem Getränk von {t}, ohne dass es jemand merkt.', { minutes: [4, 8], reward: [3, 5], penalty: [3, 4] }),
  m('Klau das Getränk von {t} und versteck es irgendwo im Raum.', { minutes: [5, 10], reward: [4, 5], penalty: [3, 4], proof: 'Versteck zeigen' }),
  m('Bring {t} dazu, das Wort „Ananas“ zu sagen.', { minutes: [3, 7], reward: [3, 4], penalty: [2, 3] }),
  m('Bring {t} dazu, dir ein High Five zu geben – ohne danach zu fragen.', { minutes: [3, 6], reward: [2, 3], penalty: [2, 2] }),
  m('Sag in den nächsten Minuten dreimal unauffällig das Wort „Zebrastreifen“.', { minutes: [4, 7], reward: [2, 4], penalty: [2, 3] }),
  m('Bring {t} dazu, aufzustehen und dir etwas zu holen.', { minutes: [4, 8], reward: [3, 4], penalty: [2, 3] }),
  m('Tausche unbemerkt dein Getränk mit dem von {t}.', { minutes: [4, 8], reward: [4, 5], penalty: [3, 4] }),
  m('Bring {t} dazu, über ein Thema zu reden, das du dir jetzt ausdenkst – ohne es direkt anzusprechen. Schreib das Thema vorher auf.', { minutes: [5, 9], reward: [3, 4], penalty: [2, 3], proof: 'Notiz zeigen' }),
  m('Versteck unbemerkt ein Kleidungsstück oder Accessoire von {t} (Mütze, Jacke, Handy …).', { minutes: [5, 10], reward: [4, 5], penalty: [3, 4], proof: 'Versteck zeigen' }),
  m('Mach heimlich ein Foto von jedem Schuh im Raum, der nicht dir gehört (mindestens 4).', { minutes: [5, 9], reward: [3, 5], penalty: [2, 3], proof: 'Fotos zeigen' }),
  m('Bring {t} dazu, ein Lied zu summen oder zu singen.', { minutes: [5, 9], reward: [3, 5], penalty: [2, 3] }),
  m('Nimm {t}s Handy in die Hand und leg es woanders hin, ohne dass {t} es merkt.', { minutes: [4, 8], reward: [4, 5], penalty: [3, 4] }),
  m('Mach heimlich 3 Fotos von {t}s Augenbraue.', { minutes: [4, 7], reward: [3, 4], penalty: [2, 3], proof: 'Fotos zeigen' }),
  m('Bring {t} dazu, dir ein Kompliment zu machen.', { minutes: [4, 8], reward: [3, 4], penalty: [2, 3] }),
  m('Berühre {t} dreimal unauffällig an der Schulter, ohne dass es auffällt.', { minutes: [3, 6], reward: [2, 3], penalty: [2, 2] }),
  m('Bring zwei andere Personen dazu, gleichzeitig zu trinken, ohne dass sie merken, dass du es drauf anlegst.', { minutes: [4, 8], reward: [3, 4], penalty: [2, 3] }),
  m('Mach heimlich ein Foto von {t}s Kinn und eins von {t}s Ellbogen.', { minutes: [4, 8], reward: [3, 5], penalty: [2, 3], proof: 'Fotos zeigen' }),
  m('Schaffe es, dass {t} deinen Namen zweimal sagt.', { minutes: [3, 7], reward: [2, 4], penalty: [2, 3] }),
  m('Flirte unauffällig mit {t}, bis {t} rot wird oder lacht.', { minutes: [4, 8], reward: [3, 5], penalty: [2, 3], spicy: true }),
  ...NEW_MISSIONS(),
];

/** Gruppe einer Mission (ohne eigene Gruppe ist jede Mission ihre eigene). */
export const missionGroup = (t: MissionTemplate) => t.group ?? t.id;

/** Wie viele verschiedene Missionen (Gruppen) es gibt. */
export function missionGroupCount(spicy: boolean): number {
  return new Set(MISSION_TEMPLATES.filter((t) => spicy || !t.spicy).map(missionGroup)).size;
}
function NEW_MISSIONS(): MissionTemplate[] {
  return [
    // 🟢 leicht
    ...both('shoes', 'Mach heimlich ein Foto von {t}s Schuhen oder Socken.', 'Mach heimlich ein Foto von den Schuhen oder Socken von jemandem aus der Runde.', { ...EASY, proof: 'Foto zeigen' }),
    ...both('drinking-photo', 'Mach heimlich ein Foto, auf dem {t} gerade trinkt.', 'Mach heimlich ein Foto von jemandem, der gerade trinkt.', { ...EASY, proof: 'Foto zeigen' }),
    ...both('talking-video', 'Filme {t} heimlich 5 Sekunden lang beim Reden.', 'Filme heimlich jemanden 5 Sekunden lang beim Reden.', { ...EASY, proof: 'Video zeigen' }),
    ...both('their-gallery', 'Bring {t} dazu, mit dem eigenen Handy ein Foto von dir zu machen.', 'Bring jemanden dazu, mit dem eigenen Handy ein Foto von dir zu machen.', { ...EASY, proof: 'Foto in der Galerie der Person' }),
    ...both('borrow', 'Bring {t} dazu, dir etwas zu leihen (Feuerzeug, Kaugummi, Ladekabel …).', 'Bring jemanden dazu, dir etwas zu leihen (Feuerzeug, Kaugummi, Ladekabel …).', { ...EASY, proof: 'Gegenstand zeigen' }),
    ...both('sit-next', 'Setz dich unauffällig neben {t}, ohne dass es nach Absicht aussieht.', 'Wechsle unauffällig den Platz, sodass du neben jemand anderem sitzt – ohne dass es nach Absicht aussieht.', { ...EASY }),
    ...both('bless-you', 'Bring {t} dazu, „Gesundheit“ zu sagen.', 'Bring jemanden dazu, „Gesundheit“ zu sagen.', { ...EASY, proof: 'Sprachmemo' }),
    ...both('tissue', 'Bring {t} dazu, dir ein Taschentuch, eine Serviette oder ein Stück Küchenrolle zu geben.', 'Bring jemanden dazu, dir ein Taschentuch, eine Serviette oder ein Stück Küchenrolle zu geben.', { ...EASY, proof: 'Taschentuch zeigen' }),
    ...both('beerreal-screen', 'Mach unbemerkt ein Foto von {t}s Handy, während darauf gerade BeerReal läuft.', 'Mach unbemerkt ein Foto vom Handy von jemand anderem, während darauf gerade BeerReal läuft.', { ...EASY, proof: 'Foto zeigen' }),

    // 🟡 mittel
    ...['Sabrina Carpenter', 'Taylor Swift', 'Mickie Krause', 'AC/DC', '187 Strassenbande'].flatMap((artist, n) =>
      solo(`music-${n + 1}`, `Spiel ein Lied von ${artist} laut ab, sodass es alle mitkriegen. Das Lied muss komplett durchlaufen.`, {
        minutes: [6, 9], reward: [3, 5], penalty: [2, 3], proof: 'Verlauf in der Musik-App',
      }).map((t) => ({ ...t, group: 'music' })),
    ),
    ...both('hide-drink', 'Versteck das Getränk von {t}, bis {t} fragt, wo es ist – oder auf Nachfrage sagt, dass er/sie es sucht.', 'Versteck das Getränk von jemandem, bis die Person fragt, wo es ist – oder auf Nachfrage sagt, dass sie es sucht.', { ...MEDIUM, minutes: [4, 8], reward: [3, 5], proof: 'Versteck zeigen' }),
    ...both('suggest-song', 'Bring {t} dazu, ein Lied vorzuschlagen – und spiel es dann ab.', 'Bring jemanden dazu, ein Lied vorzuschlagen – und spiel es dann ab.', { ...MEDIUM, proof: 'Verlauf in der Musik-App' }),
    ...solo('prost-all', 'Bring die ganze Runde dazu, gleichzeitig „Prost“ zu rufen – ohne dass jemand merkt, dass du es drauf anlegst.', { ...MEDIUM, proof: 'Video zeigen' }),
    ...solo('fake-story', 'Überleg dir eine erfundene Geschichte über dich, schreib sie kurz auf und bring die Runde dazu, sie zu glauben.', { ...MEDIUM, minutes: [5, 9], proof: 'Notiz zeigen' }),
    ...solo('back-note', 'Kleb jemandem unbemerkt einen Zettel oder Sticker auf den Rücken.', { ...MEDIUM, proof: 'Foto zeigen' }),
    ...both('rock-paper', 'Bring {t} dazu, mit dir Schere, Stein, Papier zu spielen.', 'Bring jemanden dazu, mit dir Schere, Stein, Papier zu spielen.', { ...MEDIUM, proof: 'Video zeigen' }),
    ...both('liked-reels', 'Zeig {t} deine letzten 3 gelikten Insta-Reels, TikToks oder YouTube Shorts.', 'Zeig jemandem deine letzten 3 gelikten Insta-Reels, TikToks oder YouTube Shorts.', { ...MEDIUM, proof: 'Die Person bestätigt es' }),
    ...both('bet', 'Bring {t} dazu, eine Wette mit dir abzuschließen.', 'Bring jemanden dazu, eine Wette mit dir abzuschließen.', { ...MEDIUM, proof: 'Sprachmemo' }),

    // 🔴 schwer
    ...['„Atemlos durch die Nacht“', '„Layla“', '„Joana“', '„Wonderwall“', '„Ein Stern (der deinen Namen trägt)“'].flatMap((song, n) =>
      both(`sing-${n + 1}`, `Bring {t} dazu, eine Zeile aus ${song} mitzusingen.`, `Bring jemanden dazu, eine Zeile aus ${song} mitzusingen.`, { ...HARD, proof: 'Sprachmemo' }).map(
        (t) => ({ ...t, group: 'sing-along' }),
      ),
    ),
    ...both('swap-clothes', 'Bring {t} dazu, ein Kleidungsstück mit dir zu tauschen (Jacke, Mütze, Cap …).', 'Bring jemanden dazu, ein Kleidungsstück mit dir zu tauschen (Jacke, Mütze, Cap …).', { ...HARD, proof: 'Foto zeigen' }),
    ...both('push-up', 'Bring {t} dazu, einen Liegestütz zu machen.', 'Bring jemanden dazu, einen Liegestütz zu machen.', { ...HARD, proof: 'Video zeigen' }),
    ...both('promise', 'Bring {t} dazu, dir per Nachricht etwas zu versprechen.', 'Bring jemanden dazu, dir per Nachricht etwas zu versprechen.', { ...HARD, proof: 'Chat zeigen' }),
    ...both('water', 'Bring {t} dazu, freiwillig ein Glas Wasser zu trinken.', 'Bring jemanden dazu, freiwillig ein Glas Wasser zu trinken.', { ...HARD, proof: 'Foto zeigen' }),
    ...solo('silence', 'Schaff es, dass die ganze Runde 10 Sekunden lang still ist.', { ...HARD, proof: 'Video zeigen' }),
    ...both('handshake', 'Erfinde mit {t} einen eigenen Handschlag und macht ihn zweimal.', 'Erfinde mit jemandem einen eigenen Handschlag und macht ihn zweimal.', { ...HARD, proof: 'Video zeigen' }),
    ...solo('wiki-of-the-day', 'Schau dir auf Wikipedia den „Artikel des Tages“ an (einfach „Wikipedia Artikel des Tages“ googeln). Dann starte den Timer, wann du willst: 5 Minuten am Stück dreht sich bei dir alles um dieses Thema – bau es in jede Antwort ein, lenk jedes Gespräch dorthin, streu Fakten daraus ein. Keiner darf merken, dass das eine Mission ist. Du hast nur einen Versuch.', { ...HARD, proof: 'Artikel zeigen', selfTimer: 300 }),
    ...solo('only-yes', 'Sag 5 Minuten lang nur „Ja“ – egal, was man dich fragt oder zu dir sagt. Erlaubt sind nur: Spielkarten vorlesen und Schlücke verteilen. Wann du anfängst, bestimmst du selbst – starte dafür den Timer, wenn du so weit bist. Du hast nur einen Versuch.', { ...HARD, proof: 'Timer zeigen', selfTimer: 300 }),
    ...solo('cheers-each', 'Stoß mit jeder Person in der Runde einzeln an, ohne dass jemand fragt, warum.', { ...MEDIUM, proof: 'Zeuge' }),
    ...both('fetch-me', 'Bring {t} dazu, aufzustehen und dir etwas zu holen.', 'Bring jemanden dazu, aufzustehen und dir etwas zu holen.', { ...MEDIUM, proof: 'Zeuge' }),
    ...both('compliment', 'Bring {t} dazu, dir ein Kompliment zu machen.', 'Bring jemanden dazu, dir ein Kompliment zu machen.', { ...EASY, proof: 'Zeuge' }),
    ...solo('drinking-everyone', 'Mach mit der BeerReal-Kamera von jeder Person in der Runde heimlich ein Foto, während sie trinkt. Heb sie mit „Für später“ auf und teil sie erst, wenn du alle hast.', { ...HARD, proof: 'Fotos teilen' }),
    ...solo('secret-portrait', 'Zeichne heimlich auf dem Whiteboard (✏️ oben) eine Person aus der Runde und teil das Bild. Errät die Runde innerhalb von 2 Minuten, wer das sein soll, hast du es geschafft.', { ...MEDIUM, proof: 'Bild teilen' }),
    // Bewegung
    ...solo('circle-twice', 'Geh zweimal hintereinander einmal komplett um etwas herum, das mindestens 1 m lang ist (Tisch, Sofa, Auto …) – ohne dass jemand fragt, was du machst.', { ...EASY, proof: 'Zeuge' }),
    ...solo('squats', 'Mach unbemerkt 10 Kniebeugen – z. B. „beim Schuhebinden“ oder hinter dem Sofa.', { ...EASY, proof: 'Zeuge' }),
    ...solo('stand-on-seat', 'Steig auf eine Sitzgelegenheit und bleib 5 Sekunden oben – mit einer guten Ausrede.', { ...EASY, proof: 'Zeuge' }),
    ...solo('four-walls', 'Berühre unauffällig alle vier Wände des Raums, in dem ihr gerade seid – innerhalb von 5 Minuten nach der ersten Wand.', { ...EASY, proof: 'Zeuge' }),
    ...solo('walk-backwards', 'Lauf 30 Sekunden lang rückwärts herum, ohne dass es jemand anspricht.', { ...MEDIUM, proof: 'Zeuge' }),
    ...solo('fetch-everyone', 'Hol jeder Person in der Runde einmal etwas (Getränk, Snack, Serviette …).', { ...MEDIUM, proof: 'Zeuge' }),
    ...solo('switch-seats', 'Wechsle innerhalb von 10 Minuten dreimal den Sitzplatz, ohne dass jemand fragt, warum.', { ...MEDIUM, proof: 'Zeuge' }),
    ...both('arm-wrestle', 'Bring {t} dazu, mit dir eine Runde Armdrücken oder Daumencatchen zu machen.', 'Bring jemanden dazu, mit dir eine Runde Armdrücken oder Daumencatchen zu machen.', { ...MEDIUM, proof: 'Zeuge' }),
    ...solo('jump-ten', 'Spring 10-mal auf der Stelle, ohne dass jemand nachfragt.', { ...MEDIUM, proof: 'Zeuge' }),
    ...solo('honestly', 'Fang 10 Minuten lang jeden Satz mit „Ehrlich gesagt …“ an, ohne dass es jemand anspricht. Starte den Timer, wann du willst – du hast nur einen Versuch.', { ...HARD, proof: 'Timer zeigen', selfTimer: 600 }),
    ...solo('weak-hand', 'Trink 5 Minuten lang nur mit deiner schwachen Hand. Starte den Timer, wann du willst – spricht dich jemand darauf an, bist du aufgeflogen. Du hast nur einen Versuch.', { ...MEDIUM, proof: 'Timer zeigen', selfTimer: 300 }),
    ...solo('spell-word', 'Bring jemanden dazu, ein Wort zu buchstabieren.', { ...MEDIUM, proof: 'Zeuge' }),
    ...both('cap-hidden', 'Lass unbemerkt einen Kronkorken in {t}s Kapuze, Tasche oder Schuh verschwinden. Geschafft, wenn {t} ihn selbst findet.', 'Lass unbemerkt einen Kronkorken in der Kapuze, Tasche oder dem Schuh von jemandem verschwinden. Geschafft, wenn die Person ihn selbst findet.', { ...HARD, proof: 'Zeuge' }),
    ...solo('coaster-head', 'Hol dir ein neues Getränk – mit einem Bierdeckel oder Kronkorken auf dem Kopf. Auf dem Hin- und Rückweg, bis du wieder sitzt, darf er nicht runterfallen und niemand darf dich darauf ansprechen.', { ...HARD, proof: 'Zeuge' }),
  ];
}
