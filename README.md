# BeerReal 🍺

Trinkspiel für **mindestens 2 Spieler**, jede*r mit dem eigenen Handy im selben Raum.

## Spielprinzip

- **Öffentliche Karten** (wie Piccolo/Drinkopoly): Trinkanweisungen, Aufgaben, *Wer würde eher …?* (Abstimmung direkt am Handy), *Kiss Marry Kill*, *Mehrheit gewinnt* (zwei Antworten, geheim tippen, die Minderheit trinkt), *Date / Täglicher Besuch / Abriss* (Kiss Marry Kill mit Läden oder Orten, die die Mitspieler komplett frei nennen), *Ich hab noch nie*, Kategorien, Duelle, Regeln und *Activity* (Pantomime 60 s, Erklären 45 s, Zeichnen auf dem Whiteboard 60 s: Nur die ausgewählte Person sieht den Begriff durch Gedrückthalten. Wer ihn errät, verteilt zusammen mit der darstellenden Person je 2 Schlücke. Errät ihn keiner, trinkt die darstellende Person 2. Die darstellende Person, oder notfalls der Host, tippt an, wer es erraten hat). Jede*r kann „Nächste Karte“ tippen.
  - **Timer**: Karten mit Zeitangabe („30 Sekunden mit der Wand flirten“) haben einen runden Timer, der per Antippen startet. Regeln gelten immer unterschiedlich lange (3–10 Min.) und laufen sofort. Timer lassen sich aus der Karte ziehen und laufen oben in einer Leiste weiter, auch bei den nächsten Karten. Bis zu 4 gleichzeitig, unter jedem steht kurz, wofür er ist. Antippen hält einen Timer an, nochmal antippen lässt ihn weiterlaufen (für alle).
- **Verteilen**: Wer Schlücke verteilen darf, sieht groß, wofür (Mission geschafft, Angebot erfüllt, Karte, Mini-Runde). Alle anderen bekommen eine animierte Einblendung mit Grund und Verteilung.
- **Geheime Missionen** 🤫: Die App schickt zufälligen Spielern private Aufträge ohne Zeitlimit, z. B. heimlich Fotos von einem Körperteil machen, etwas klauen, aus fremden Getränken trinken. Der Text ist nur sichtbar, solange man den Finger draufhält.
  - **Eigener Timer:** Bei jeder geheimen Mission kann man im Missionsfenster optional einen Timer stellen – mit Drehrädern für Minuten und Sekunden wie in der Uhr-App (10 Sekunden bis 60 Minuten), wann man will, und ihn jederzeit abbrechen oder neu starten. Er ist nur für einen selbst sichtbar und klingelt am Ende. Missionen mit fester Dauer (z. B. „5 Minuten nur Ja“) haben nur einen Versuch. Ob man es geschafft hat, meldet man immer selbst.
  - Geschafft → man darf Schlücke verteilen. Wer es nicht schafft oder erwischt wird, gibt irgendwann auf → Strafschlücke.
  - Das Missionsfenster ist immer da (gleicher lila Rahmen). Ohne Mission steht klar „Aktuell keine geheime Mission“ drin; mit Mission liest man sie nur beim Gedrückthalten (inkl. Laufzeit). Eingeklappt bleibt eine neutrale Leiste „Deine Nachricht“ ohne Uhr.
  - Danach wird die Mission für alle aufgedeckt.
  - Niemand hat jemals zwei geheime Missionen gleichzeitig. Manchmal (ca. jedes dritte Mal) bekommen aber zwei Leute zur selben Zeit je eine andere.
  - Jede Mission kommt nur einmal pro Spiel. Sind alle gespielt, kommen keine neuen mehr.
  - Viele Missionen gibt es in zwei Varianten: mit Zielperson („… von Kim …“) und ohne („… von jemandem …“). Pro Spiel kommt nur eine davon, zu 65 % die ohne Zielperson. Ebenso kommt aus Gruppen wie „Spiel ein Lied von …“ (Sabrina Carpenter, Taylor Swift, Mickie Krause, AC/DC, 187 Strassenbande) nur eine Mission pro Spiel.
  - Häufigkeit: chillig alle 3–6 Min., normal alle 2–4 Min., chaos alle 1–2 Min. Die erste kommt nach etwa einer Minute.
- **Offene Angebote** 📣: Öffentliche Deals, z. B. „Für 1 Schluck verteilen: Schick ein Foto an eine Person, die die Gruppe bestimmt.“
  - Annehmen → durchziehen → verteilen (Kneifen = Belohnung selbst trinken).
  - Ablehnen (oder 90 Sek. nicht reagieren) → das Angebot geht **erhöht** an eine andere Person. Das passiert 1–5 Mal (zufällig), danach verschwindet es.
  - Max. ein offenes Angebot pro Person; eine geheime Mission **und** ein Angebot gleichzeitig ist erlaubt.
- **Mini-Runden** 🎲: Ab und zu kommt statt einer Karte eine Runde aus einem eigenen Spiel (chillig alle 10–14 Karten, normal alle 6–9, chaos alle 3–5). Der Host kann im Menü ☰ auch jederzeit eine starten. In der Lobby lässt sich jedes Spiel einzeln abschalten. Während einer Mini-Runde sind offene Angebote pausiert: Die Bedenkzeit läuft nicht weiter und es kommen keine neuen Angebote. Geheime Missionen laufen weiter.
  - **Find the Imposter** 🕵️ (ab 3 Spielern, aus `MULTIPLAYER-FINDTHEIMPOSTER`): Alle bekommen eine Frage aus derselben Kategorie, eine Person eine andere. Antworten werden gleichzeitig aufgedeckt, dann wird abgestimmt. Enttarnt → Imposter trinkt 3, sonst trinken alle anderen 2.
  - **Von A bis Z** 🔤 (aus `VON-A-BIS-Z-V3.0`): Reihum etwas zur Kategorie nennen und den Anfangsbuchstaben tippen, jeder Buchstabe nur einmal. Nach 12–55 Sekunden klingelt ein geheimer Wecker auf allen Handys – wer dann dran ist, trinkt so viele Schlücke, wie Buchstaben weg sind.
  - **Glasklar** 🥛 (aus `Glasklar`): Eine „Nenne ein …“-Frage. Je naheliegender die Antwort, desto voller das Glas (gleiche Antworten füllen extra, „Nichts passt“ = 3). Die Antworten werden erst geladen, wenn eine Frage aus der Kategorie dran ist (`public/glasklar/`).
  - **Früher oder Später** 🎵 (aus `Fr-her-oder-Sp-ter`): 5 Lieder, die Musik läuft beim Host (Ausschnitt von Deezer bzw. iTunes). Alle tippen, ob das Lied früher oder später erschien als das davor – wer falsch liegt, trinkt einen Schluck.
  - **Drinkico Pferderennen** 🏇 (aus `Drinkico`): Wette auf Sieg, Top 3 oder Letzter mit 1–5 Schlücken Einsatz. Das Rennen läuft auf allen Handys gleich. Gewonnen → Einsatz × Quote verteilen (max. 20), verloren → Einsatz trinken.
  - **Geschicklichkeit** (aus `Wheel of Misfortune`, aber alle spielen gleichzeitig auf dem eigenen Handy): **Addieren** ➕ (12 s eine Rechnung sehen, dann das Ergebnis tippen), **Geld zählen** 🤑 (12 s Münzen sehen, dann den Betrag tippen), **Memory** 🃏 (8 Paare so schnell wie möglich), **Bierglas füllen** 🍺 (gedrückt halten und genau die Zielmenge einschenken), **Time Stop** ⏱ (blind genau bei der Zielzeit stoppen). Die Werte bleiben bis zur Auflösung geheim. Wer am weitesten daneben liegt (bzw. am langsamsten ist), trinkt 3, der Beste verteilt 2; sind alle gleich gut, trinkt niemand. Sind alle bis auf einen fertig, hat der Letzte noch 30 s (Memory: 60 s), danach zählt „nichts abgegeben“ als schlechtestes Ergebnis.
  - **Zahlen-Duell** 🎲 (TikTok-Trend): Zwei zufällige Spieler geben sich geheim ein Alter oder einen Geldbetrag und erraten ihre eigene Zahl mit höchstens 7 Fragen pro Person. Die vergebene Zahl sieht man durch Gedrückthalten, Zuschauende sehen so beide Zahlen. Wer vor der 7. Frage rät: richtig = gewonnen (die andere Person trinkt 2), falsch = verloren (trinkt selbst 2). Nach 7 Fragen raten beide, und wer weiter weg ist, trinkt 2 (gleich weit: beide). Der Host kann die Runde abbrechen.
  - **2 Dumme 1 Gedanke** 🧠 (ab 4 Spielern): Das Spiel teilt in zwei Teams (bei ungerader Zahl ist Team 1 größer). Abwechselnd zieht ein Team eine Kategorie (60 Stück, z. B. Automarke, Stadtteil in München), zählt 3-2-1 runter und alle im Team sagen gleichzeitig etwas. Sagen alle dasselbe, ist das ein Treffer. Jedes Team ist 3-mal dran. Pro Treffer trinkt am Ende jedes Mitglied des anderen Teams 2. Gemeldet wird per Knopf „Gleich“ oder „Verschieden“, der Host kann vorzeitig abrechnen.
  - **Ehrenlose Schätzrunde** 💀: Eine geschmacklose Frage mit echter Zahl (150 Fragen mit Quelle, z. B. „Wie viele Menschen sterben jährlich an den Folgen des Rauchens?“). Alle schätzen geheim. Wer am nächsten dran ist, verteilt 2 (bei Gleichstand alle Besten). Fehlt nur noch eine Person, hat sie 30 s, der Host kann früher auflösen.
  - **Mäxchen** 🎲 (Kurzversion aus `M-XCHEN`, 4 Runden): Wer dran ist, würfelt und sieht die Würfel als Einzige*r, angesagt wird mündlich (höher als vorher, lügen erlaubt; Mäxchen 21 > Paschs > 65 … 31). Die nächste Person tippt „Glauben & würfeln“, „Mäxchen glauben“ (trinkt 1) oder „Aufdecken“. Wer möchte, kann nach dem Hinschauen einmal blind neu würfeln und muss dann weitergeben. Aufgedeckt sehen alle die Würfel (Tiefstapeln ist erlaubt, nur Hochstapeln gilt als Lüge): echtes Mäxchen → wer aufgedeckt hat, trinkt 4, sonst tippt ihr „Gelogen“ (Werfende*r trinkt 1) oder „Stimmte“ (wer aufgedeckt hat, trinkt 1). Wer verliert, fängt die nächste Runde an. Wer während der Partie dazukommt, spielt ab der nächsten Runde mit.
- **Verteilen**: Wer Schlücke verteilen darf, macht das direkt in der App. Am Ende gibt es eine Statistik mit Awards.
- **Einstellungen** in der Lobby: Tempo (chillig / normal / chaos), Missionen & Angebote an/aus, Spicy-Inhalte an/aus, Mini-Runden einzeln an/aus.

## Testmodus mit Bots 🧪

Auf der Startseite unter „🧪 Testmodus mit Bots“: Namen eingeben, 1–5 Bots wählen, „Testspiel starten“. Das Spiel läuft komplett auf diesem einen Handy bzw. Browser, ohne Firebase. Die Bots stimmen ab, antworten in Mini-Runden, erledigen ihre Missionen (oder scheitern oder verpennen sie), nehmen Angebote an oder lehnen sie ab und verteilen Schlücke.

Die Testleiste oben im Spiel kann:
- **Spielen als**: in die Sicht jedes Spielers wechseln und für ihn tippen (z. B. die geheime Mission eines Bots ansehen). Der gewählte Spieler wird nicht vom Bot gesteuert.
- **Bots**: Tempo (langsam / normal / schnell) und **Autopilot**: Dann spielen alle, auch du, automatisch und es wird selbst weitergeblättert.
- **Zeit**: +30 s / +1 Min / +5 Min vorspulen, um Fristen ablaufen zu lassen und neue Missionen/Angebote auszulösen.
- **Auslösen**: sofort eine Mission, ein Angebot oder eine bestimmte Mini-Runde.
- **Alles sehen**: alle laufenden Missionen, Angebote mit Restzeit und Erhöhungen, wer verteilen muss, Imposter, Wecker, laufendes Lied, Renngewinner und wann als Nächstes etwas kommt.

In der Lobby lassen sich Bots hinzufügen und entfernen. Einblendungen schließen sich im Testmodus nach 2,5 Sekunden von selbst. Außerdem simuliert `src/game/bots.test.ts` mit denselben Bots 90 Minuten Spiel und prüft, dass nichts hängen bleibt.

## Firebase einrichten (einmalig, ca. 10 Minuten)

1. Auf <https://console.firebase.google.com> ein neues Projekt anlegen (Google Analytics braucht ihr nicht).
2. **Build → Authentication → Jetzt starten → Anmeldemethode „Anonym“ aktivieren.**
3. **Build → Realtime Database → Datenbank erstellen** (Standort z. B. `europe-west1`, Start im *gesperrten Modus*).
   Dann im Tab **Regeln** den Inhalt von [`database.rules.json`](database.rules.json) einfügen und **Veröffentlichen**.
4. Die Web-App-Konfiguration des Projekts `beerreal-63f6a` steht bereits in [`src/net/firebaseConfig.ts`](src/net/firebaseConfig.ts). Für ein anderes Projekt: `.env.example` nach `.env.local` kopieren und ausfüllen.
5. Veröffentlichen:
   - **GitHub Pages**: Im Repo *Settings → Pages → Source: GitHub Actions*. Jeder Push (oder *Actions → Deploy auf GitHub Pages → Run workflow*) veröffentlicht die App unter `https://apollo1860.github.io/BeerReal/`.
     In Firebase unter *Authentication → Einstellungen → Autorisierte Domains* `apollo1860.github.io` hinzufügen.
   - **Lokal im WLAN**: `npm run dev` und die „Network“-Adresse auf den Handys öffnen.
   - **Firebase Hosting**: `npx firebase-tools login`, `npx firebase-tools use --add`, dann `npm run deploy`.

Mit `?local` in der URL startet die App im **lokalen Testmodus** (mehrere Tabs im selben Browser, ohne Firebase). Mit Firebase haben alle Tabs eines Browsers dieselbe Identität; zum Testen mit mehreren Tabs gegen Firebase `?tab` anhängen (jeder Tab = eigener Spieler).

## Entwickeln

```bash
npm install
npm run dev            # App (Firebase, falls .env.local existiert, sonst Tab-Modus)
npm test               # Engine-Tests
npm run build

npm run emulators      # Firebase-Emulatoren (braucht Java)
npm run dev:emulator   # App gegen die Emulatoren
```

Im Dev-Modus hat der Host im Menü (☰) Buttons, um sofort eine Mission bzw. ein Angebot auszulösen.

## Aufbau

```
src/game/            Spiellogik (reines TypeScript, ohne UI)
  types.ts           Zustand, Aktionen
  engine.ts          applyAction(state, action, ctx) -> state, Timer im tick()
  view.ts            Was ein Spieler sehen darf (fremde Missionen werden ausgeblendet)
  content/           Karten, geheime Missionen, Angebote (hier neue Inhalte ergänzen)
                     sowie die Inhalte der Mini-Runden (Imposter-Fragen, A–Z-Kategorien, Lieder, Glasklar-Katalog)
  minigames/         Mini-Runden: Ablauf (index.ts), Glasklar-Suche/-Wertung, Pferderennen, Geschicklichkeit (challenge.ts)
  bots.ts            Entscheidungen der Bots für den Testmodus
src/net/
  types.ts           GameBackend / RoomConnection – das Interface für die UI
  local.ts           Lokales Backend (BroadcastChannel, Host-Tab führt die Engine aus)
  bots.ts            Testmodus: Raum mit Bots, komplett im Browser
src/ui/              React-Screens (Mini-Runden in src/ui/minigames/)
public/glasklar/     Glasklar-Antworten je Kategorie (werden bei Bedarf geladen)
```

## Wie Firebase genutzt wird

Das Handy, das den Raum erstellt (Host), führt die Spiel-Engine aus. Alle anderen schicken nur Aktionen.

| Pfad | Inhalt | Wer darf lesen / schreiben |
| --- | --- | --- |
| `rooms/{code}/meta` | Host-ID | alle lesen, einmalig anlegen |
| `rooms/{code}/public` | öffentlicher Spielstand | alle lesen, nur Host schreibt |
| `rooms/{code}/private/{uid}` | eigene geheime Mission, eigene Stimme | nur dieser Spieler liest |
| `rooms/{code}/host` | kompletter Zustand (für Reload) | nur Host |
| `rooms/{code}/actions` | Aktionen der Spieler | Spieler legen an, Host liest & löscht |

Geheime Missionen sind also auch über die Entwicklertools nicht für andere sichtbar.

**Wichtig:** Der Host muss die App während des Spiels offen haben (der Bildschirm bleibt automatisch an). Ist das Host-Handy weg, pausiert das Spiel und läuft weiter, sobald es zurück ist.

### Kleinigkeiten
- **Neue geheime Mission:** Oben erscheint „Neue Nachricht für dich“ (funktioniert auch auf dem iPhone, wo Vibrieren nicht geht), das Missionsfenster bzw. die eingeklappte Leiste leuchtet mit „Neu“, bis man die Mission einmal gelesen hat.
- **Spiel beenden:** Tür-Symbol oben links. Der Host kann das Spiel für alle beenden, alle anderen können den Raum verlassen.
- **Neue Version:** Ein offener Tab merkt, wenn eine neue Version online ist, und zeigt unten „Neue Version verfügbar · Neu laden“.
- **Absturzsicher:** App wechseln, Handy in den Standby, kurz kein Netz: Niemand fliegt raus, das Spiel läuft danach einfach weiter. Die Identität und der Raum bleiben auf dem Handy gespeichert (bis 16 Stunden). Beendet iOS die App im Hintergrund, ist man beim nächsten Öffnen wieder im selben Raum. Ohne Netz zeigt die App „Verbinde wieder …“ und versucht es so lange weiter, bis es klappt. Eingaben, die man schickt, während der Host weg ist, warten und werden nachgeholt. Erst danach läuft die Spielzeit weiter, damit niemand ungerecht „zu spät“ ist. Unerwartete Anzeigefehler zeigen „Neu laden“ statt eines weißen Bildschirms. Das Handy des Hosts führt das Spiel: Ist der Host weg, pausiert alles, bis der Host zurück ist.
- **Fotos werden nicht dauerhaft gespeichert:** Verlässt der Host den Raum (bzw. das beendete Spiel), werden alle Fotos der Runde gelöscht. Eigene „Fotos für später“ werden gelöscht, wenn man den Raum verlässt. Ein neues Testspiel startet immer ohne alte Fotos.
- **Als App installieren:** iPhone: In Safari teilen → „Zum Home-Bildschirm“. Android/Chrome: Menü → „App installieren“. Dann startet BeerReal mit eigenem Icon im Vollbild ohne Browserleiste.
- **Bots im Mehrspieler:** Der Host kann in der Lobby Bots hinzufügen (Name optional) und wieder entfernen. Sie spielen wie im Testmodus mit (abstimmen, verteilen, Missionen, Mini-Runden) und werden vom Handy des Hosts gesteuert – der muss also online bleiben.
- **Fotos:** Kamera-Symbol oben rechts – jederzeit ein Foto machen (vorne/hinten, oder aus der Galerie) und mit der Runde teilen. Alle Fotos stehen unter „Fotos der Runde“ und am Ende bei der Auswertung; antippen = groß, gedrückt halten = speichern. Eigene Fotos (Host: alle) lassen sich löschen. Gespeichert werden sie verkleinert (≈ 100–250 KB) in der Firebase-Datenbank unter `rooms/<code>/photos` – dafür müssen die aktuellen Regeln aus `database.rules.json` veröffentlicht sein.
  - **Fotos für später:** Nach dem Auslösen gibt es „Teilen“ (sofort in die Galerie der Runde) oder „Für später“. Aufgehobene Fotos bleiben nur auf dem eigenen Handy (IndexedDB, pro Raum, übersteht Neuladen) und stehen über der Galerie unter „Deine Fotos für später“. Dort kann man sie einzeln ansehen, teilen oder löschen, oder alle auf einmal teilen. Die Kamera bleibt nach „Für später“ offen, sodass man mehrere Fotos hintereinander machen kann (z. B. für die Mission „von jeder Person ein Foto beim Trinken“).
- **Whiteboard:** Stift-Symbol oben rechts – mit Schwarz auf Weiß malen (drei Stiftstärken, Radierer, Rückgängig, Leeren). Das Bild lässt sich wie ein Foto sofort mit der Runde teilen oder „für später“ aufheben. Danach ist das Whiteboard leer für die nächste Zeichnung, Dafür gibt es eigene Angebote (alle Spieler malen, blind zeichnen, Logo mit der schwachen Hand, Filmtitel zeichnen, 15 Bierflaschen in 20 s) und die geheime Mission „heimliches Porträt“.
- **Notizen:** Notizblock-Symbol oben neben Whiteboard und Kamera: ein Notizfeld, das automatisch gespeichert wird. Nur für einen selbst, bleiben auf dem Handy (auch nach Neuladen) und werden beim Verlassen des Raums gelöscht.
- **Anleitung:** Beim ersten Spiel auf einem Handy zeigt eine kurze Tour Schritt für Schritt alle Bereiche (Karte, Nächste Karte, geheime Mission, Angebote, Schluckzähler, Kamera, Whiteboard, Menü, Beenden, Verlauf, Fotos). Jeder Schritt hebt den Bereich hervor. „Überspringen“ geht immer, über Menü ☰ → „Anleitung“ lässt sie sich jederzeit wieder öffnen.
- **QR-Code:** In der Lobby steht unter dem Raumcode ein QR-Code. Mit der Handykamera scannen, und man ist direkt im Raum.
- **Zum Home-Bildschirm:** Auf iPhone und Android zeigt die Startseite einmal einen Tipp, wie man BeerReal zum Home-Bildschirm hinzufügt (auf Android mit „Hinzufügen“-Knopf, wo möglich). Danach läuft es wie eine App ohne Browserleiste. Der Tipp lässt sich wegklicken und kommt dann nicht wieder.
- **Highlights am Spielende:** Spieldauer, Karten, Schlücke und geschaffte Missionen, dazu Auszeichnungen (Schluckspecht, Großzügigste Seele, Meisterspion, Auffälligste Person, Macht alles mit, Größter Kneifer, Am nüchternsten). Unter „Das lief heimlich“ stehen alle geschafften geheimen Missionen. Gemacht zum Abfotografieren.
