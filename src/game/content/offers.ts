import type { OfferTemplate } from '../types';

let i = 0;
const o = (text: string, reward: [number, number], extra: Omit<OfferTemplate, 'id' | 'text' | 'reward'> = {}): OfferTemplate => ({
  id: `offer-${++i}`,
  text,
  reward,
  ...extra,
});

/**
 * Öffentliche Angebote. Alle sehen sie. Wer ablehnt, gibt sie u. U. erhöht
 * an die nächste Person weiter. {t} = zufällige Zielperson.
 */
export const OFFER_TEMPLATES: OfferTemplate[] = [
  o('Schick ein Foto an eine Person, die die Gruppe bestimmt.', [1, 2]),
  o('Lass die Gruppe eine Story auf deinem Instagram posten.', [2, 3]),
  o('Ruf die dritte Person in deiner Anrufliste an und sing „Happy Birthday“.', [2, 3]),
  o('Lass {t} eine Nachricht von deinem Handy an einen Kontakt seiner/ihrer Wahl schreiben.', [2, 3]),
  o('Trink dein Getränk auf Ex.', [2, 4]),
  o('Tausch für 10 Minuten ein Kleidungsstück mit {t}.', [1, 2]),
  o('Lass dir von der Gruppe einen Spitznamen geben – alle müssen ihn bis Spielende benutzen.', [1, 2]),
  o('Schreib deinem/deiner Ex „Ich vermisse dich“.', [3, 4], { spicy: true }),
  o('Lass {t} dein Profilbild für 24 Stunden aussuchen.', [2, 3]),
  o('Lass die Gruppe 30 Sekunden durch deine Galerie scrollen.', [2, 4]),
  o('Mach 20 Kniebeugen, während alle zuschauen.', [1, 2]),
  o('Sprich bis zur nächsten Runde nur noch in der dritten Person über dich.', [1, 2]),
  o('Schick eine Sprachnachricht an deine Mutter/deinen Vater: „Ich muss dir was gestehen …“ (darfst danach aufklären).', [2, 3]),
  o('Lass {t} dein Gesicht mit einem Stift bemalen (abwaschbar!).', [2, 3]),
  o('Iss einen Löffel von etwas, das die Gruppe aussucht.', [2, 3]),
  o('Kommentiere unter dem neuesten Post deines Schwarms ein Emoji, das die Gruppe aussucht.', [2, 4], { spicy: true }),
  o('Lass {t} eine WhatsApp-Statusmeldung für dich schreiben.', [2, 3]),
  o('Trink eine kleine Mische (0,25 l), die die Gruppe mixt.', [2, 4]),
  o('Lies deine letzten 3 Google-Suchen laut vor.', [1, 3]),
  o('Mal alle Spieler der Runde. Am Ende muss bei jeder Zeichnung mindestens die Hälfte der Runde erkennen, wer das sein soll. Nicht geschafft: Alle trinken 2, du 4.', [4, 4], { fail: { self: 4, others: 2 } }),
  o('Tanz 30 Sekunden zu einem Lied, das die Runde aussucht.', [1, 2]),
  o('Mach eine Minute lang alles nach, was {t} macht – wie ein Spiegel.', [1, 2]),
  o('Trag {t} Huckepack einmal durch den Raum.', [2, 3]),
  o('Lass dich von der Runde in einer Pose fotografieren, die sie bestimmt – und teil das Foto in der BeerReal-Galerie.', [2, 3]),
  o('Gib {t} dein Handy für 1 Minute – entsperrt.', [3, 4]),
  // Whiteboard (✏️ oben in der Leiste)
  o('Zeichne auf dem Whiteboard mit geschlossenen Augen ein Tier, das die Gruppe bestimmt. Erkennt es jemand, hast du es geschafft.', [3, 3], { fail: { self: 3, others: 0 } }),
  o('Zeichne auf dem Whiteboard mit deiner schwachen Hand ein Logo, das die Gruppe bestimmt (z. B. eine Automarke). Erkennt es jemand innerhalb von 30 Sekunden, hast du es geschafft – verteilen darfst du aber nicht an die Person, die es erkannt hat.', [3, 3]),
  o('Erkläre einen Filmtitel, den {t} dir ins Ohr flüstert, nur durch Zeichnen auf dem Whiteboard – keine Worte, keine Buchstaben. Wer ihn errät, darf zusätzlich 2 verteilen.', [2, 2]),
  o('Zeichne auf dem Whiteboard in 20 Sekunden mindestens 15 Bierflaschen. Die Runde zählt nach.', [3, 3]),
  o('Schreib in die Notizen (📝 oben) mit Uhrzeit, wer als Nächstes aufs Klo geht – mindestens 3 Minuten bevor es passiert. Liegst du richtig, zeig die Notiz und verteil 2. Liegst du falsch, trinkst du 1.', [2, 2], { fail: { self: 1, others: 0 } }),
  o('Blinde Präsentation: Lass dir von ChatGPT oder Claude mit dem Prompt unten eine PowerPoint erstellen und präsentier sie direkt vor der Runde – ohne sie vorher anzuschauen. Du darfst nicht aus der Rolle fallen.', [3, 4], {
    copy: 'Erstelle eine PowerPoint aus 10 Slides zu einem fiktiven und völlig abstrusen Thema, das ich gleich vor Freunden vorstellen muss, ohne Ahnung zu haben, was kommt. Spoiler mich nicht!',
  }),
  o('Lauf auf der Stelle, bis dein Getränk leer ist – nicht stehen bleiben! Zum Beweis hältst du am Ende das leere Glas über den Kopf.', [1, 1]),
  o('Die Runde nennt ein zufälliges Datum. Such in deiner Galerie das Foto, das am nächsten dran ist, und stellt es mit der BeerReal-Kamera nach – dann in der Gruppe teilen.', [2, 3]),
];
