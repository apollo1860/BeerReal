import type { CardKind, CardTemplate } from '../types';

/** Wie oft welche Kartenart gezogen wird (relativ). */
export const CARD_KIND_WEIGHTS: Record<CardKind, number> = {
  drink: 3,
  task: 3,
  vote: 3,
  neverHaveIEver: 2,
  kmk: 1.5,
  places: 1.2,
  category: 1.2,
  duel: 1.2,
  rule: 0.8,
};

/** Kurze Spielerklärung unter dem Kartentext (nur wo nötig). */
export const CARD_KIND_HINTS: Partial<Record<CardKind, string>> = {
  places: 'Date = einmal hin · Jeden Tag = da gehst du ab jetzt täglich hin · Abriss = weg damit. Jeder Laden genau einmal.',
};

export const CARD_KIND_LABELS: Record<CardKind, { title: string; icon: string }> = {
  drink: { title: 'Trinkanweisung', icon: '🍺' },
  task: { title: 'Aufgabe', icon: '🎯' },
  vote: { title: 'Wer würde eher …?', icon: '🗳️' },
  kmk: { title: 'Kiss, Marry, Kill', icon: '💋' },
  places: { title: 'Date, Jeden Tag, Abriss', icon: '🏪' },
  neverHaveIEver: { title: 'Ich hab noch nie …', icon: '🙊' },
  rule: { title: 'Neue Regel', icon: '📜' },
  category: { title: 'Kategorie', icon: '🧠' },
  duel: { title: 'Duell', icon: '⚔️' },
};

let i = 0;
const c = (kind: CardKind, text: string, extra: Omit<CardTemplate, 'id' | 'kind' | 'text'> = {}): CardTemplate => ({
  id: `card-${kind}-${++i}`,
  kind,
  text,
  ...extra,
});

export const CARD_TEMPLATES: CardTemplate[] = [
  // --- Trinkanweisungen ---------------------------------------------------
  c('drink', '{p1} trinkt {n} Schlücke. Einfach so. Prost!', { sips: [1, 3] }),
  c('drink', '{p1} darf {n} Schlücke verteilen.', { sips: [2, 4], distribute: true }),
  c('drink', '{p1} und {p2} trinken beide {n} Schlücke.', { sips: [1, 3] }),
  c('drink', 'Alle, die heute schon Alkohol hatten bevor das Spiel losging, trinken {n}.', { sips: [1, 2] }),
  c('drink', 'Wer zuletzt auf dem Klo war, trinkt {n}.', { sips: [2, 2] }),
  c('drink', 'Alle mit Brille oder Kontaktlinsen trinken {n}.', { sips: [1, 2] }),
  c('drink', 'Wasserfall! {p1} fängt an, alle trinken, bis die Person vor ihnen aufhört.'),
  c('drink', 'Alle, die Single sind, trinken {n}. Alle anderen trinken auf die Singles.', { sips: [1, 2] }),
  c('drink', 'Die jüngste Person im Raum trinkt {n}.', { sips: [2, 3] }),
  c('drink', 'Die älteste Person verteilt {n} Schlücke.', { sips: [2, 3] }),
  c('drink', 'Alle, deren Handy-Akku unter 30 % ist, trinken {n}.', { sips: [1, 3] }),
  c('drink', '{p1} sucht sich einen Trinkbuddy aus. Bis zur nächsten Regel trinkt der Buddy immer mit.'),
  c('drink', 'Alle, die schwarze Socken tragen, trinken {n}.', { sips: [1, 2] }),
  c('drink', '{p1} darf {n} Schlücke verteilen – aber nicht an {p2}.', { sips: [2, 4], distribute: true }),
  c('drink', 'Wer zuletzt eine Nachricht vom Ex bekommen hat, trinkt {n}.', { sips: [2, 3] }),
  c('drink', 'Prost auf {p1}! Alle trinken {n}.', { sips: [1, 1] }),

  // --- Aufgaben -----------------------------------------------------------
  c('task', '{p1}, mach 10 Liegestütze – oder trink {n}.', { sips: [2, 3] }),
  c('task', '{p1}, erzähl deinen peinlichsten Moment – oder trink {n}.', { sips: [2, 4] }),
  c('task', '{p1} imitiert jemanden aus der Runde – wen, steht nur auf {p1}s Handy. Wer es zuerst errät, darf {n} verteilen. Errät es keiner, trinkt {p1} {n}.', { sips: [2, 2], secret: 'Du imitierst {p2}.' }),
  c('task', '{p1} beschreibt jemanden aus der Runde, ohne Namen, Aussehen oder Kleidung zu nennen. Errät es keiner nach 3 Tipps, trinkt {p1} {n}.', { sips: [2, 3], secret: 'Du beschreibst {p2}.' }),
  c('task', '{p1}, zeig das letzte Foto in deiner Galerie – oder trink {n}.', { sips: [3, 4] }),
  c('task', '{p1}, lies die letzte Nachricht vor, die du geschrieben hast – oder trink {n}.', { sips: [2, 4] }),
  c('task', '{p1} muss bis zur nächsten Karte mit Akzent reden. Wer drauf reinfällt und lacht, trinkt 1.'),
  c('task', '{p1}, sing den Refrain eines Songs, den {p2} aussucht – oder trink {n}.', { sips: [2, 3] }),
  c('task', '{p1}, mach {p2} ein ehrliches Kompliment und eine ehrliche Kritik. Oder trink {n}.', { sips: [2, 3] }),
  c('task', '{p1}, tausch für die nächsten 3 Karten den Platz mit {p2}.'),
  c('task', '{p1}, rede bis zur nächsten Karte nur in Reimen. Jeder Fehler: 1 Schluck.'),
  c('task', '{p1}, zeig deine meistgenutzte App und die Bildschirmzeit von heute – oder trink {n}.', { sips: [2, 3] }),
  c('task', '{p1}, lass {p2} ein Wort aussuchen, das du in den nächsten 10 Minuten in jeden Satz einbauen musst.', { timer: { label: 'Wort einbauen', seconds: 600 } }),
  c('task', '{p1} und {p2}: Starrwettbewerb! Wer zuerst lacht oder wegschaut, trinkt {n}.', { sips: [2, 3] }),
  c('task', '{p1}, mach ein Selfie mit dem schlimmsten Gesichtsausdruck und zeig es allen. Oder trink {n}.', { sips: [2, 3] }),
  c('task', '{p1}, erzähl was, das niemand hier über dich weiß. Oder trink {n}.', { sips: [2, 4] }),
  c('task', '{p1}, gib {p2} eine Massage für 30 Sekunden – oder ihr trinkt beide {n}.', { sips: [2, 2], spicy: true, timer: { label: 'Massage', seconds: 30 } }),
  c('task', '{p1}, flirte 30 Sekunden lang mit der Wand. Wer lacht, trinkt 1.', { timer: { label: 'Wand-Flirt', seconds: 30 } }),
  c('task', '{p1} und {p2}: 20 Sekunden Blickkontakt. Wer zuerst lacht oder wegschaut, trinkt {n}.', { sips: [2, 2], timer: { label: 'Blickkontakt', seconds: 20 } }),
  c('task', '{p1}, erzähl 45 Sekunden lang ohne Pause etwas über {p2}. Stockst du, trinkst du {n}.', { sips: [2, 3], timer: { label: 'Redezeit', seconds: 45 } }),
  c('task', '{p1} darf 5 Minuten lang nur flüstern. Jedes laute Wort: 1 Schluck.', { timer: { label: 'Nur flüstern', seconds: 300 } }),
  c('task', '{p1} und {p2} tauschen für 3 Minuten die Getränke. Wer vorher zurücktauscht, trinkt {n}.', { sips: [2, 3], timer: { label: 'Getränketausch', seconds: 180 } }),
  c('task', '{p1}, halte 60 Sekunden lang dein Getränk über den Kopf. Abgesetzt = {n} Schlücke.', { sips: [2, 3], timer: { label: 'Arm hoch', seconds: 60 } }),

  // --- Wer würde eher -----------------------------------------------------
  c('vote', 'Wer würde eher bei einem Date einschlafen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher eine Nacht im Gefängnis verbringen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher seinen Ex zurücknehmen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher mit einem Promi schlafen, wenn er/sie die Chance hätte?', { sips: [2, 3], spicy: true }),
  c('vote', 'Wer würde eher im Urlaub den Flug verpassen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher den Geburtstag der eigenen Mutter vergessen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher heute Nacht als Erstes einschlafen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher bei „Bauer sucht Frau“ mitmachen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher aus Versehen ein Nacktbild an die Familiengruppe schicken?', { sips: [2, 4], spicy: true }),
  c('vote', 'Wer würde eher eine Zombie-Apokalypse überleben?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher 1000 € für Sneaker ausgeben?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher heimlich die Nachrichten des Partners lesen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher morgen mit einem Tattoo aufwachen, an das er/sie sich nicht erinnert?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher Influencer werden?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher auf einer Hochzeit eine Rede halten, die komplett eskaliert?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher ein Jahr lang ohne Handy leben?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher mit dem/der besten Freund/in des Ex rummachen?', { sips: [2, 4], spicy: true }),
  c('vote', 'Wer würde eher heute noch die/den Ex anschreiben?', { sips: [2, 4] }),
  c('vote', 'Wer würde eher im Club den DJ anbetteln, sein Lieblingslied zu spielen?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher eine Lüge so lange erzählen, bis er/sie sie selbst glaubt?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher beim Monopoly schummeln?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher nackt baden gehen?', { sips: [2, 3], spicy: true }),
  c('vote', 'Wer würde eher die Rechnung „vergessen“?', { sips: [2, 3] }),
  c('vote', 'Wer würde eher heiraten, ohne es jemandem zu sagen?', { sips: [2, 3] }),

  // --- Kiss Marry Kill (die drei Personen denken sich die Spieler selbst aus) --
  c('kmk', '{p2} nennt {p1} drei Personen. {p1}: Kiss, Marry, Kill? Wer kneift, trinkt {n}.', { sips: [3, 4], spicy: true }),
  c('kmk', 'Die Gruppe einigt sich auf drei Personen. {p1}: Kiss, Marry, Kill – mit Begründung, sonst {n} Schlücke.', { sips: [2, 3], spicy: true }),
  c('kmk', '{p1} denkt sich drei Personen für {p2} aus. {p2}: Kiss, Marry, Kill? Wer sich drückt, trinkt {n}.', { sips: [2, 3], spicy: true }),
  c('kmk', '{p1} und {p2} nennen abwechselnd drei Personen. {p3} muss Kiss, Marry, Kill entscheiden – oder trinkt {n}.', { sips: [3, 4], spicy: true, minPlayers: 3 }),
  c('kmk', 'Alle schreiben heimlich einen Namen auf, {p1} zieht drei davon: Kiss, Marry, Kill! Kneifen kostet {n} Schlücke.', { sips: [3, 4], spicy: true }),

  // --- Ich hab noch nie ---------------------------------------------------
  c('neverHaveIEver', 'Ich hab noch nie … bei einer Prüfung geschummelt. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … jemanden geghostet. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … im Ausland die Nacht durchgemacht. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … meinen Schwarm gestalkt. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … einen Filmriss gehabt. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … jemanden aus dieser Runde geküsst. Wer schon, trinkt {n}.', { sips: [2, 3], spicy: true }),
  c('neverHaveIEver', 'Ich hab noch nie … eine Nachricht an die falsche Person geschickt. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … mich aus einem Club werfen lassen. Wer schon, trinkt {n}.', { sips: [2, 3] }),
  c('neverHaveIEver', 'Ich hab noch nie … über mein Alter gelogen. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … ein Date sitzen lassen. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … auf der Arbeit/in der Uni gepennt. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … an einem öffentlichen Ort rumgemacht. Wer schon, trinkt {n}.', { sips: [2, 3], spicy: true }),
  c('neverHaveIEver', 'Ich hab noch nie … ein Geschenk weiterverschenkt. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … mich als jemand anderes ausgegeben. Wer schon, trinkt {n}.', { sips: [1, 2] }),
  c('neverHaveIEver', 'Ich hab noch nie … in ein Taxi gekotzt. Wer schon, trinkt {n}.', { sips: [2, 3] }),

  // --- Date, Jeden Tag, Abriss (Kiss Marry Kill mit Läden) -------------
  c('places', '{p1}: Date, Jeden Tag oder Abriss? McDonald\'s, Burger King, KFC. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Dönerbude, Pizzeria, Burgerladen. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Subway, Nordsee, Dunkin\' Donuts. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Vapiano, L\'Osteria, Hans im Glück. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Starbucks, Bäcker um die Ecke, Tankstelle. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Aldi, Lidl, Rewe. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Ikea, Primark, H&M. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Späti, Tankstelle, Bahnhofsbäcker. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Bierkönig, Megapark, Oberbayern. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Currywurstbude, Fischbrötchenstand, Dönerbude. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Shisha-Bar, Cocktailbar, Eckkneipe. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Kino, Bowlingbahn, Karaoke-Bar. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Sushi-Laden, Steakhaus, Veganes Café. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p1}: Date, Jeden Tag oder Abriss? Fitnessstudio, Sonnenstudio, Dönerbude. Wer anderer Meinung ist, trinkt {n}.', { sips: [1, 2] }),
  c('places', '{p2} nennt drei Clubs oder Diskos aus der Gegend. {p1}: Date, Jeden Tag oder Abriss? Kneifen kostet {n}.', { sips: [2, 3] }),
  c('places', '{p2} nennt drei Bars oder Kneipen, in denen ihr schon wart. {p1}: Date, Jeden Tag oder Abriss? Kneifen kostet {n}.', { sips: [2, 3] }),
  c('places', '{p2} nennt drei Restaurants aus der Gegend. {p1}: Date, Jeden Tag oder Abriss? Kneifen kostet {n}.', { sips: [2, 3] }),
  c('places', '{p1} nennt drei Läden, in denen die ganze Runde schon war. {p2}: Date, Jeden Tag oder Abriss? Wer anders entschieden hätte, trinkt {n}.', { sips: [1, 2] }),
  c('places', 'Alle nennen reihum ihren Lieblingsladen zum Feiern. {p1} sucht drei davon aus: Date, Jeden Tag oder Abriss? Wessen Laden abgerissen wird, trinkt {n}.', { sips: [2, 3] }),

  // --- Regeln -------------------------------------------------------------
  c('rule', 'Neue Regel: Wer flucht, trinkt 1.', { timer: { label: 'Fluchen verboten' } }),
  c('rule', 'Neue Regel: Niemand darf mehr Vornamen sagen. Wer es tut, trinkt 2.', { timer: { label: 'Keine Vornamen' } }),
  c('rule', 'Neue Regel: {p1} ist Questionmaster. Wer eine Frage von {p1} beantwortet, trinkt 1.', { timer: { label: 'Questionmaster' } }),
  c('rule', 'Neue Regel: Nur mit der linken Hand trinken. Erwischt = 2 Schlücke.', { timer: { label: 'Linke Hand' } }),
  c('rule', 'Neue Regel: Vor jedem Schluck muss man „Prost, {p1}!“ sagen. Vergessen = noch 1.', { timer: { label: 'Prost sagen' } }),
  c('rule', 'Neue Regel: Wer aufs Handy schaut, ohne dass die App etwas Neues zeigt, trinkt 1.', { timer: { label: 'Handyverbot' } }),
  c('rule', 'Neue Regel: {p1} ist König/Königin. Wer {p1} nicht mit „Majestät“ anspricht, trinkt 1.', { timer: { label: 'Majestät' } }),
  c('rule', 'Neue Regel: Das Wort „trinken“ ist verboten. Wer es sagt, trinkt 2.', { timer: { label: '„Trinken“ verboten' } }),

  // --- Kategorien ---------------------------------------------------------
  c('category', '{p1} fängt an: Automarken. Reihum, wer nichts mehr weiß, trinkt {n}.', { sips: [2, 3] }),
  c('category', '{p1} fängt an: Biersorten. Wer nichts mehr weiß, trinkt {n}.', { sips: [2, 3] }),
  c('category', '{p1} fängt an: Pokémon. Wer nichts mehr weiß, trinkt {n}.', { sips: [2, 3] }),
  c('category', '{p1} fängt an: Dinge, die man im Bett sagt. Wer nichts mehr weiß, trinkt {n}.', { sips: [2, 3], spicy: true }),
  c('category', '{p1} fängt an: Hauptstädte. Wer nichts mehr weiß, trinkt {n}.', { sips: [2, 3] }),
  c('category', '{p1} fängt an: Disney-Filme. Wer nichts mehr weiß, trinkt {n}.', { sips: [2, 3] }),
  c('category', '{p1} fängt an: Deutsche Rapper. Wer nichts mehr weiß, trinkt {n}.', { sips: [2, 3] }),
  c('category', '{p1} fängt an: Cocktails. Wer nichts mehr weiß, trinkt {n}.', { sips: [2, 3] }),

  // --- Duelle -------------------------------------------------------------
  c('duel', '{p1} gegen {p2}: Schere, Stein, Papier – best of 3. Verlierer trinkt {n}.', { sips: [2, 3] }),
  c('duel', '{p1} gegen {p2}: Wer zuerst sein Getränk leer hat, darf {n} verteilen.', { sips: [3, 4] }),
  c('duel', '{p1} gegen {p2}: Daumencatchen! Verlierer trinkt {n}.', { sips: [2, 3] }),
  c('duel', '{p1} gegen {p2}: Wer die Geburtstage von mehr Leuten hier kennt, gewinnt. Verlierer trinkt {n}.', { sips: [2, 3] }),
  c('duel', '{p1} gegen {p2}: Armdrücken. Verlierer trinkt {n}.', { sips: [2, 3] }),
  c('duel', '{p1} gegen {p2}: Wer kennt von mehr Leuten hier den Zweit- und Nachnamen? Abwechselnd aufzählen, falsch oder nichts mehr = verloren. Verlierer trinkt {n}.', { sips: [2, 3] }),
];
