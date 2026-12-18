# Sylasphere – Changelog

## v68 – Fortschrittsanzeige am Beamer

- **Kern:** `Quiz.progress(state)` (`js/core/quiz-utils.js`, ohne DOM) liefert den Quiz-Fortschritt 0…1 = aufgelöste Fragen ÷ alle Fragen (inkl. Themen-Brett und Einsatz-Finale; Probefragen zählen mit; Spielende = 1), dazu `round`/`rounds`, `label` („Runde 3/8“) sowie `roundStart`/`prevRoundStart` für Animationen.
- **Szenen und Bildschirme** bekommen den Wert als `ctx.progress`; die Bühne trägt ihn zusätzlich als CSS-Variable `--quiz-progress` (0…1) und `data-progress` (0–100).
- **Standard (alle Designs ohne eigene Variante):** dünne Linie (4 px) in der Akzentfarbe unter der Kopfzeile – im normalen Fluss, nie über Text oder Namen – und „Runde 3/8“ in der Kopfzeile.
- **Eigene Varianten** über den neuen Bildschirm `progress` (`SylasphereDesigns.registerScreen(design, 'progress', ctx => ({ html, key, header }))`, `header` ersetzt „Runde x/y“):
  - **Gameday:** Der Football auf dem gepunkteten Bogen im Runden-Intro steht an der Stelle des Fortschritts (links = Start, rechts = Ende) und rollt beim Intro vom alten zum neuen Stand; Kopfzeile „Ball an der 40“.
  - **Casino:** Chip-Stapel neben dem Code-Schild wächst mit dem Fortschritt (höchstens 10 Chips, der neue fällt oben drauf).
  - **Winterzauber:** Die 32 Lichter der Tannengirlande gehen von links nach rechts an (aus = gedimmt, an = leuchtend); am Ende leuchtet alles.
- **Animationen reduzieren:** Linie, Ball, Chips und Lichter springen ohne Bewegung.
- Test `tests/v68-fortschritt.js`.

## v67 – Winterzauber, Paket 3: übrige Spielmodi, Themen-Brett, Finale „Bescherung“, Beispielquiz

- **Themen-Brett (alle Designs):** Die Trefferquote am Beamer zählt nur noch den Spieler am Zug – vorher standen alle anderen als „Keine Antwort“ in der Liste und die Quote lag fast immer bei 0 %.
- **Übrige Spielmodi** (`designs/winterzauber/scenes/modes3.js` = `SylasphereWinterzauberModes3`, Aussehen `scenes/modes3.css`, Modelle aus `SylasphereCasinoModes2`):
  - eigene Szenen für **Sortieren** (Karten mit Platznummer; steht eine Jahreszahl im Text, sitzt sie auf allen Karten auf derselben Höhe) und **Zuordnen** (Goldlinien, Trefferliste; am Handy rechte Spalte als Sortierliste).
  - „Kaminstuben-Gewand“ für die anderen: **Punktlandung** und **Hotspot** im Goldrahmen mit Liste Getroffen/Daneben (Handy: Kleiner/Größer/Neu + Zoom-Knöpfe), **Einordnen** auf grünem Filz, **Bild-Enthüllung** mit Abdeckraster und Punkte-Leiter „Stufe 1–4 / Letzte Chance“, **Song-Enthüllung** mit Kamin-Radio, **Hinweis-Kaskade** mit Lösungsschild oben, **Zielsumme**, **Knapp daneben** (vom größten zum kleinsten Abstand), **3×3-Grid** (pro Feld genau die Punkte), **Lückentext** (Lösung in der Lücke), **ScrabbleLight**.
  - Higher/Lower bleibt bei der Standard-Szene.
- **Themen-Brett** als Holzrahmen 5×3 mit Goldziffern (nur wer am Zug ist, antwortet). **Einsatz-Finale „Bescherung“** zwischen zwei Geschenken, Schlitten vor dem Mond; Auflösung vom Letzten zum Ersten mit „Volltreffer! +300“ / „Daneben“.
- **Beispielquiz** `data/beispiel-winterzauber.json` + `assets/beispiele/winterzauber/` aus der Vorlage übernommen (Inhalt unverändert, Validator ohne Fehler und Hinweise), in `data/quiz-list.json` bei den Design-Beispielen mit Vorschaubild `wohnzimmer.svg`. Ordner `beispiel/` aus der Vorlage gelöscht.
- Skill `neues-design` um die Winterzauber-Erfahrungen ergänzt (Deko-Schicht, Easter Eggs, Pakete 2/3 per Ersetzungsliste, Stolperfallen).
- Test `tests/v67-winterzauber-paket3.js`; `tests/v8-data-validation.js` prüft auch das Winterzauber-Beispielquiz.

## v66 – Winterzauber, Paket 2: Spielmodus-Szenen am Beamer und Handy

- **Eigene Winterzauber-Szenen** (`designs/winterzauber/scenes/modes.js` = `SylasphereWinterzauberModes`, Aussehen `scenes/modes.css`) nach den Vorlagen in `design/vorlagen/winterzauber/`. Die Datenmodelle kommen wie bei Gameday aus `SylasphereCasinoModes`, damit alle Designs gleich rechnen.
  - **Multiple Choice:** Kugel-Kacheln A–D; Auflösung: die richtige Kachel hebt sich mit Goldrand, Glow und Stechpalme, Balken mit Anzahl und Emojis, Trefferquote (ohne Antwort = falsch). Am Handy pendelt die Kugel beim Einloggen.
  - **Bilderquiz** im Goldrahmen, **Audio-Quiz** als „Kamin-Radio“ mit goldenem Equalizer (läuft nur, solange Audio spielt).
  - **Dilemma** mit „VS“ (Gleichstand = niemand Punkte), **Wahr/Falsch** als Geschenkpapier WAHR (Tannengrün) / FALSCH (Beerenrot), **Publikums-Duell** als Holzschild-Tafel mit „noch dunkel“ und „100 Gäste befragt“.
  - **Buzzer:** große goldene Glocke „Kling!“, „Zuerst geklingelt“ groß, Plätze darunter; am Handy die Glocke „Kling!“ (Text exakt mittig).
  - **Schätzfrage:** Tannengirlande mit Glühbirnen als Skala, Tipps als Plätzchen-Pins (nie überlappend), Lösung als Goldmarke mit Stern; am Handy Goldzahl und Feinknöpfe −10/−1/+1/+10.
  - **Wavelength:** Halbkreis in Tannengrün mit gepunktetem Goldrand, Lösungszonen über den Rand, jede Spieler-Linie verlängert mit Plätzchen, Name und Punkten; am Handy Tannengrün-Keile, Goldzeiger, „etwas links/rechts“.
  - **Zeitduell:** „Am Zug“ + Uhr, Bild im Goldrahmen, „Als Nächstes“. **Fight List:** Begriffe als Chips, „Sanduhr“ mit der Restzeit, Spielerliste.
- Der Beamer reicht das Fragen-Ende (`endsAt`) an die Szenen weiter (für die Sanduhr).
- Alle Animationen mit ruhiger Variante. Test `tests/v66-winterzauber-spielmodi.js`.

## v65 – Probelauf beenden + Probefrage

- **Probelauf beenden:** In der Steuerleiste von `probelauf.html` gibt es „✕ Probelauf beenden“ (immer sichtbar, am Handy ganz oben in voller Breite, ≥ 44 px; Umschalt+Esc). Nach der Rückfrage „Probelauf beenden? Der Testlauf wird verworfen.“ werden Bots, Timer, eingebettete Seiten (Moderator, Beamer, Handy – damit auch deren Töne) und ein geöffnetes Beamer-Fenster beendet, alle Spuren des Probelauf-Raums aus localStorage/sessionStorage gelöscht (Raum, Fernbedienungs-Schlüssel, Probelauf-Quiz; die Bot-Einstellungen bleiben) und es geht zurück auf die Moderieren-Seite (Bibliothek, Reiter „Beispiele“). Der Probelauf nutzt weiterhin kein Firebase.
- **Probefrage (`"practice": true` pro Frage):** Im Editor bei jeder Frage der Schalter „🧪 Probefrage – zählt nicht“ (nicht im Themen-Brett und nicht bei der Finale-Frage; dort warnt der Validator). Die Frage läuft ganz normal (Antworten, Timer, Buzzer, Auflösung, Wertung wird berechnet und angezeigt), aber nichts wird gutgeschrieben: kein Spielstand, Zwischenstand, keine Siegerehrung/Auszeichnungen, keine XP, keine Statistik/Bestenliste, kein Spielbericht, beim Buzzer auch kein Abzug. Beide Engines; online keine Regeländerung.
  - Beamer: Hinweis „🧪 PROBEFRAGE – zählt nicht“ im Kopfbereich (neutral bzw. im Stil von Casino, Gameday, Winterzauber), Spielerleiste zeigt „+100 (Probe)“.
  - Handy: Hinweis oben, Ergebnis „Richtig! Du hättest +100 bekommen“ (auch in den Design-Ergebniskarten).
  - Moderator: „🧪 Probefrage – zählt nicht“ an der Frage, „Frage 3 / 12“ zählt Probefragen mit, Spielerliste „+100 P (Probe)“, Quiz-Übersicht „🧪 n Probefragen“; Editor-Gliederung mit 🧪.
  - Probelauf-Bots spielen Probefragen normal mit.
  - Logik zentral in `quiz-utils.js`: `Quiz.isPractice`, `practiceAllowed`, `practiceIds`, `countedIds` (gewertete Fragen ohne Probefragen – für XP, Statistik, Bericht, Auszeichnungen), `gainLabel`.
- Test `tests/v65-probefrage.js`.

## v64 – Show-Design „Winterzauber“, Paket 1: Kaminstube, Lobby, Adventstürchen, Geschenke-Podest

- **Neues festes Show-Design „Winterzauber“ (🎄)** nach der Vorlage `design/vorlagen/winterzauber/` (Zip entpackt und gelöscht): Paket `designs/winterzauber/` (Manifest mit `fest`, Tokens per Skript aus `tokens-winterzauber.json`, Kulisse), Katalog-Eintrag (fest, fx, ruhiger Moderator), `css/themes/winterzauber.css` (alle Farb-Variablen, Kontrast-Test grün), Effekte `js/themes/winterzauber.js`.
- **Schriften:** Fraunces (normal + kursiv, variabel, weich mit `"SOFT" 100, "opsz" 144`) neu in `assets/fonts/` mit OFL-Lizenz und CREDITS; Geist war schon da.
- **Antworten = Christbaumkugeln A–D** (Rot, Tannengrün, Gold, Blau; goldene Kappe mit Öse, Buchstabe groß im Cremekreis, bei Gold dunkel) am Handy und Beamer; die gewählte Kugel pendelt kurz.
- **Deko als eigene Schicht** hinter allen Inhalten (aria-hidden, keine Klickziele): Tannengirlande mit Lichterkette, Schleifen und kleinen Kugeln, Sockelleiste mit Kirchenmaus (wechselt pro Szene Platz und Gegenstand: Käse, Keks, Geschenk, Stern), leiser Schneefall, Stechpalme am Raumcode-Schild. Keine Schneehauben. Moderator ohne Deko.
- **Bildschirme:** Lobby am Kamin (ein Strumpf pro Spieler mit Name, „freier Haken“, bei vielen Gästen 2–3 Reihen, ab 25 „+n weitere“; Kerzen, Plätzchenteller mit Milch, schlafende Katze), Runden-Intro als Adventskalender (das Türchen der Rundennummer schwingt auf, Mond mit Schlitten-Silhouette, Kerzen, Baum), Spielerleiste mit Plätzchen-Avataren, Zwischenstand „Wer hat die meisten Geschenke?“ (Geschenke-Podest, Rest auf Kaminsims-Regalen), Siegerehrung (goldener Stern, Baum, Podest 2–1–3 mit echten Höhen, Schneeflocken am Rand, Auszeichnungen aus den Spieldaten), Handy-Ergebnis „VOLLTREFFER +100“.
- **Soundboard:** eigene, im Browser erzeugte Klänge – Schlittenglöckchen, Kaminknistern, „Ho-ho“ (tiefer Akkord ohne Stimme), Glockenschlag, Spieluhr-Fanfare; Applaus, Tusch und Falsch bleiben Standard.
- Alle Animationen (Türchen, Kugel, Schneefall, Lichter, Kerzen) mit ruhiger Variante; bei reduzierter Bewegung kein Schneefall.
- Test `tests/v64-winterzauber.js`.

## v63 – Vorschaubilder für die Design-Beispiele

- **Vorschaubilder:** Die drei Karten unter „🎨 Designs“ zeigen eigene Bilder aus den Beispielquizzen – Sonnensystem (Normal), Roulette-Tableau (Casino), Spielfeld (Gameday). Neues Feld `"cover"` in `data/quiz-list.json` (hat Vorrang vor `settings.cover` der Quizdatei; die Quizdateien bleiben unverändert). Nur eigene bzw. frei lizenzierte Bilder aus `assets/`, keine Links auf fremde Fotos.
- **Badge „❓ Normal“** für das normale Beispielquiz; Casino behält ♠.

## v62 – Bibliothek neu gegliedert

- **Reiter:** „Alle“ entfällt. Es bleiben „📁 Beispiele“ · „☁️ Meine Quizze“ · „📄 Meine Spiele“. Über „Moderieren“ landet man immer auf „Beispiele“; der Editor startet bei „Meine Quizze“ (dort liegt „Neues Quiz“). Die Suche durchsucht den aktiven Reiter.
- **„Beispiele“ in drei Rubriken** mit normalem Karten-Raster (Handy: 1 Spalte): „🎨 Designs“ (je Design ein Beispielquiz – Normal → Casino → Gameday → künftige Designs; Badge = Design-Symbol + Name statt „Beispiel“), „📣 Veröffentlicht“ (mit Autor) und „🧪 Weitere Demos“ (eingeklappt, Anzahl in der Kopfzeile). Leere Rubriken werden ausgeblendet; keine eigene Überschrift pro Design mehr.
- **Handy:** Die drei Reiter stehen in einer Zeile (bisher war „Meine Spiele“ am Rand abgeschnitten und nur per Wischen erreichbar).
- **Neues Design:** Eintrag in `data/quiz-list.json` mit `"group": "<design-id>"` genügt – die Karte erscheint automatisch unter „Designs“ (Skill neues-design ergänzt).

## v61 – Beispielquizze pro Design + neue Gliederung der Beispiele

- **Drei neue Beispielquizze:** „Beispielquiz – Alle Spielmodi“ (normal), „Beispielquiz – Casino-Nacht“ und „Beispielquiz – Gameday“ (`data/beispiel-*.json`, Medien in `assets/beispiele/`). Jedes Quiz hat alle 24 auswählbaren Spielmodi mit je 3 Fragen, ein Themen-Brett (5 × 3 Felder) und ein Einsatz-Finale.
- **`data/quiz-list.json`:** Jeder Eintrag hat jetzt `"group"` („normal“, Design-ID oder „demos“), Show-Designs zusätzlich `"theme"`. Die neuen Beispielquizze stehen oben, alle bisherigen Beispiele gehören zu „demos“.
- **Bibliothek → „📁 Beispiele“** zeigt Abschnitte: Normal → je Show-Design (Name + kleines Vorschaubild, künftige Designs automatisch) → Veröffentlicht → Weitere Demos (eingeklappt, bei der Suche aufgeklappt). Bearbeiten bleibt „✎ Als Kopie bearbeiten“. Die Quiz-Auswahl im Editor ist genauso gruppiert.
- **Test:** `tests/v8-data-validation.js` prüft jede `data/beispiel-*.json` (fehlerfrei, jeder auswählbare Spielmodus mit ≥ 3 Fragen, Themen-Brett mit 15 Feldern, Einsatz-Finale, alle `assets/`-Dateien vorhanden, richtige Antworten bringen Punkte); `tests/v61-beispiele.js` prüft die Gliederung.
- **Korrekturen aus dem Probelauf:** SVG-Bilder, die nur eine `viewBox` haben (z. B. in den Beispielquizzen), waren in den eingekleideten Casino-/Gameday-Szenen (Bild-Enthüllung, Hotspot, Punktlandung) nur 300 × 150 px groß – jetzt 400 px hoch. Gameday-Themen-Brett: der Name steht in gespielten Feldern unter der Punktzahl statt darauf.
- **Regel (CLAUDE.md, Skill neues-design):** Jedes neue Show-Design bekommt ein Beispielquiz `data/beispiel-<design-id>.json`; jeder neue Spielmodus wird in allen Beispielquizzen mit 3 Fragen ergänzt.

## v60 – Gameday Paket 3: alle Spielmodi, Themen-Brett und „Hail Mary“
- **Gameday ist komplett:** jeder Spielmodus hat jetzt eine Gameday-Szene (`designs/gameday/scenes/modes3.js` + `modes3.css`).
- **Eigene Szenen:** Higher/Lower mit Stat-Karten und HÖHER/TIEFER samt Abstimmung, Sortieren mit Yard-Markern (10 YD … 50 YD) über den Karten, Zuordnen mit Amber-Linien und Liste „Richtig zugeordnet“.
- **Stadion-Gewand** für Punktlandung und Hotspot (Liste **Getroffen / Daneben**), Bild-Enthüllung (LED-Raster als Abdeckung, Punkte-Leiter „1. Down … Letzte Chance“), Song-Enthüllung (Equalizer), Hinweis-Kaskade (**Lösungstafel oben**, verdeckt bis zur Auflösung), Einordnen (Karten auf dem Rasen), Zielsumme/Knapp daneben (LED-Ziel, Auflösung vom größten zum kleinsten Abstand), Grid (pro Feld genau die Punkte), Lückentext (Lösung in der Lücke), ScrabbleLight.
- **Themen-Brett** als LED-Tafel, „Am Zug“-Karte: nur wer am Zug ist, antwortet. **Einsatz-Finale „Hail Mary“** mit LED-Tafel und Bällen; Auflösung „Touchdown! +x“ / „Incomplete – x“ vom Letzten zum Ersten.
- **Handy:** Punktlandung mit „Kleiner / Größer / Neu“ (plus Zoom-Knöpfe), Zuordnen als Sortierliste neben der festen linken Spalte, Höher/Tiefer als große Knöpfe, Texteingaben im Gameday-Rahmen. Kompaktes Brett am Handy zeigt in den kleinen Feldern nur noch den Avatar (lange Namen brachen dort Buchstabe für Buchstabe um).
- Datenmodelle wie bei Casino (`SylasphereCasinoModes2`), Casino-Korrekturen per Skript übernommen und in Gameday-Farben übersetzt.
- Skill `neues-design` um den Ablauf in drei Paketen, wiederverwendbare Modelle, Stolperfallen und das Prüf-Skript ergänzt. Test `tests/v60-gameday-paket3.js`.

## v59 – Gameday Paket 2: Spielmodi im Stadion
- **Eigene Gameday-Szenen** (`designs/gameday/scenes/modes.js` + `modes.css`) für Multiple Choice, Bilderquiz, Audio-Quiz, Dilemma, Wahr oder falsch, Publikums-Duell, Buzzer, Schätzfrage, Wavelength, Zeitduell und Fight-List – am Beamer jeweils Frage **und** Auflösung.
- **Multiple Choice:** Helm-Kacheln A–D; bei der Auflösung hebt sich die richtige Kachel mit Amber-Glow, darüber Balken mit Anzahl und Avataren, rechts die Trefferquote (ohne Antwort zählt als falsch).
- **Bilderquiz/Audio-Quiz:** Jumbotron mit Bild bzw. LED-Equalizer, der nur läuft, solange Audio spielt; Helm-Kacheln quer daneben.
- **Dilemma:** große Kacheln mit „VS“, die Mehrheit leuchtet, bei Gleichstand bekommt niemand Punkte. **Wahr oder falsch:** zwei Endzonen WAHR (blau) / FALSCH (rot). **Publikums-Duell:** LED-Anzeigetafel, Felder „noch dunkel“ bis zur Auflösung.
- **Buzzer:** großer Amber-Knopf „SNAP!“ mit Ball, der Schnellste groß mit Zeit, dahinter die Reihenfolge; am Handy derselbe Knopf, Text exakt mittig.
- **Schätzfrage:** Yard-Skala mit Lösung als Amber-Marker mit Ball, Tipps als Plaketten mit Namensschild – in Bahnen, damit sich nie etwas überlappt. Handy: LED-Zahl und Feinknöpfe −10/−1/+1/+10.
- **Wavelength:** Halbkreis in dunklen Tafel-Tönen, Lösungszonen reichen über den Rand, jede Spieler-Linie (in Trikotfarbe) läuft hinaus bis zum Schild mit Plakette, Name und Punkten. Handy: dunkle Keile, Amber-Zeiger, „etwas links/rechts“.
- **Zeitduell:** „Am Zug“ mit Uhr, Bild im Jumbotron, „Als Nächstes“ mit Restzeit und „danach: …“ – für beliebig viele Spieler. **Fight-List:** Begriffe als Chips, Spielerliste (bei vielen Spielern mit kurzem Status).
- Die Datenmodelle (Stimmen, Tipps, Zonen, Duell-Reihenfolge) teilt Gameday mit Casino – beide rechnen gleich. Alle Animationen mit ruhiger Variante. Test `tests/v59-gameday-spielmodi.js`.

## v58 – Show-Design „Gameday“ (Paket 1)
- **Neues festes Show-Design „Gameday“** (`designs/gameday/`, id `gameday`): Flutlicht-Nacht über gestreiftem Rasen, LED-Anzeigetafel in Amber, Trikot-Plaketten und Helme A–D (Blau, Rot-Orange, Gelb, Violett, Buchstabe im weißen Kreis). Gilt wie Casino auf allen Geräten; der Moderator bleibt in der ruhigen Marke mit Hinweis „🏈 Design: Gameday“.
- **Bildschirme:** Lobby als Spielfeld mit Endzonen „SYLA/SPHERE“, Yard-Linien und Raumcode-Tafel; Runden-Intro „Kickoff“ (Ball fliegt im Bogen, Spielzug-Tafel, „2. Quarter“); nächste Frage als „Nächster Spielzug“; Spielerleiste (bis 6 einzeilig, 7–12 zweizeilig, ab 13 Top 11 + „+n weitere“, grüner Punkt = geantwortet); Zwischenstand „Halbzeit-Tabelle“ (Top 3 auf dem Podest, alle anderen als Bahnen mit Ball); Siegerehrung mit Pokal, Konfetti, Podest 2–1–3 in echten Stufenhöhen und Auszeichnungen aus den Spieldaten (MVP, Schnellster Snap, Punktlandung, Nächste Saison …); Handy-Ergebnis „TOUCHDOWN +100“ mit Helm der Lösung und Platz.
- **Handy:** Antworten als Helm-Kacheln, Amber-Timerleiste und Amber-Hauptknopf, Kopfzeile scrollt normal mit.
- **Soundboard:** Gameday bringt eigene Klänge mit (Jubel der Menge, Trommelwirbel der Marching-Band, Air-Horn, Schiri-Pfiff, Stadion-Orgel, Marsch-Fanfare – alles im Browser erzeugt); Richtig und Lachen bleiben Standard.
- **Schrift:** Graduate (SIL OFL) lokal in `assets/fonts/`, dazu Teko und Geist.
- Keine echten Ligen, Teams, Logos oder Maskottchen; alle Animationen mit ruhiger Variante. Test `tests/v58-gameday.js`.

## v57 – Moderator-Fernbedienung am Handy + Soundboard
- **📱 Fernbedienung:** In der Moderator-Ansicht öffnet „📱 Fernbedienung“ einen Dialog mit QR-Code und Link. Am Handy öffnet sich `fernbedienung.html` in der ruhigen Marke Sylasphere (ab 360 px, Tippflächen ≥ 56 px).
  - **Nur mit demselben Moderator-Konto:** Anmeldung am Handy, dazu ein eigener Raum-Schlüssel im Link. Spieler können die Fernbedienung nicht öffnen (der Firebase-Pfad `rooms/<code>/host` ist nur für das Moderator-Konto lesbar/schreibbar).
  - **Bedienung:** großer Knopf „Weiter ›“ (= nächster Schritt wie Leertaste, mit Beschriftung des Schritts), darunter Frage öffnen/schließen, Auflösen, +30 Sek., Pause/Weiter, Rückgängig (mit Angabe, was zurückgenommen wird).
  - **Oben:** Runde und Frage, Fragetext, Spielmodus und Punkte, **Lösung (nur für dich)**, Timer und „5 von 6 haben geantwortet“.
  - **Antworten:** Liste aller Spieler mit Antwort, Punkten und Knöpfen −10 / +10 / „✓ +Punkte“; bei Fragen mit Moderator-Prüfung ✓/✗ wie am Laptop.
  - **Synchron:** Die Fernbedienung schickt nur Befehle, der Laptop führt sie mit denselben Funktionen aus wie seine eigenen Knöpfe. Laptop und Handy lassen sich gleichzeitig bedienen. Das Handy-Display bleibt an (Wake Lock, wenn das Gerät es kann).
  - **Online, Probelauf, lokal:** Online über Firebase (keine Änderung an den Firebase-Regeln). Im Probelauf lässt sich der Handy-Rahmen auf „🎛️ Fernbedienung“ umschalten. Ein lokaler Raum ohne Internet erreicht kein echtes Handy – der Dialog weist darauf hin und bietet „in neuem Fenster öffnen“ an.
- **+30 Sek.** auch am Laptop (neben Pause/Rückgängig) – funktioniert auch während der Pause.
- **🎛️ Soundboard:** In der Moderator-Ansicht (Seitenleiste) und auf der Fernbedienung: Applaus, Trommelwirbel, Tusch, Falsch, Richtig, Spannung, Lachen, Fanfare.
  - Der Ton kommt immer am Laptop (Beamer-Lautsprecher), auch wenn am Handy gedrückt wird. Tastenkürzel 1–8 am Laptop.
  - Alle Klänge werden im Browser erzeugt (Web Audio) – keine Dateien, keine Lizenzfragen.
  - Lautstärke-Regler und „Stumm“ in der Leiste (auch von der Fernbedienung aus); in ⚙️ (Moderator-Seite) ganz abschaltbar.
  - **Design-Klänge:** Das Design-Manifest kann pro Knopf einen eigenen Klang mitbringen (Feld `soundboard`: eingebauter Klang oder Datei im Design-Paket). Casino-Nacht: Chips-Klackern statt Applaus, Roulette-Kugel statt Trommelwirbel, Jackpot-Glöckchen statt Fanfare. Fehlt ein Eintrag, klingt der Standard.
- Technik: `js/core/remote-link.js` (`SylasphereRemote`: Befehle/Status, online `rooms/<code>/host/remote/{key,status,cmd}`, lokal BroadcastChannel), `js/views/remote-view.js`, `js/core/soundboard.js` (`SylasphereSoundboard`), Engines `addTime(seconds)`, Manifest-Feld `soundboard`. Neuer Test: `tests/v57-fernbedienung-soundboard.js`.

## v56 – Korrekturen aus der Testrunde (Casino + Spielmodi)
- **„Neu · so geht's“ am Beamer:** Die Karte sitzt jetzt IN der Intro-Karte oben im freien Bereich über dem Runden-/Fragentitel (Runden-Intro und Fragen-Start, auch im Casino-Spielautomaten bzw. der Kartenszene). Sie verdeckt nichts und verschwindet wie bisher mit Leertaste/Klick bzw. beim Start der Frage.
- **Wavelength-Auflösung (Casino):** Jede Spieler-Linie läuft vom goldenen Mittelpunkt über den Rahmen hinaus; am Ende sitzt ein Schild mit Chip, Name und Punkten (Treffer grün mit Zone, z. B. „Nah dran +100“, daneben grau „daneben · 0“). Die Linien sind unterschiedlich lang, damit sich die Schilder nie überlappen – bei sehr vielen Zeigern an fast derselben Stelle knickt eine Linie hinter dem Rahmen zum nächsten freien Platz. Der Lösungs-Keil (Zonen) reicht ebenfalls über den Rahmen hinaus, so lässt sich jede Linie farblich einer Zone zuordnen. Darunter Legende und „Geheime Stelle … · … lag am nächsten dran“.
- **Lückentext-Auflösung:** Die Lösung erscheint golden IN der Lücke (Casino und Standard, kein roter Rest mehr). Das Feld „Der Moderator hat die Antworten geprüft“ entfällt; Lösung und Antworten rücken direkt unter den Satz.
- **Hinweis-Kaskade-Auflösung (Casino):** Die Lösung erscheint als aufgedeckte Karte („Lösung: Albert Einstein“), darunter wer bei welchem Hinweis eingeloggt hat und richtig/falsch lag. Standard: Lösung größer.
- **Handy-Buzzer (Casino):** „BUZZ!“ steht exakt mittig im Knopf, auch bei 360 px.
- **Knapp daneben / Zielsumme (Tabelle):** Leere und noch verdeckte Felder zeigen nur „?“ (kein „…“, kein „🔒 bei der Auflösung“), Zellen gleich hoch. Im Kopf steht der Avatar über dem vollen Namen (Umbruch nur an Wortgrenzen). Bei der Auflösung werden die Spalten Spieler für Spieler aufgedeckt – vom größten Abstand bis zum kleinsten, der Gewinner kommt zuletzt und ist golden umrandet.
- **Themen-Brett:** Nur wer dran ist, antwortet. „Andere dürfen ohne Punkte mitraten“ ist jetzt eine Einstellung im Editor, Standard aus (das alte Mitraten-Häkchen wird ignoriert). Die anderen sehen am Handy „<Name> ist dran – schau zu“ mit der Frage, aber ohne Eingabe; es wird auch nichts gespeichert.
- Technik: `SylasphereCasinoModes.wavelengthLayout` (Platzierung der Schilder ohne DOM), `Kit.PicksUI.revealOrder`, `PicksUI.table({ order, winners })`, Brett-Feld `board.othersGuess`, `watchingOnly()` in player-view. Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v56-casino-korrekturen.js`.

## v55 – Korrekturen aus der Testrunde
- **„Neu · so geht's“ am Beamer:** Die Erklärkarte liegt jetzt oben mittig im freien Bereich über dem Runden-/Fragentitel (Runden-Intro und Fragen-Start) statt als Overlay unten über dem Inhalt. Sie verdeckt nichts und verschwindet wie bisher mit Leertaste/Klick bzw. automatisch.
- **Handy:** Die Kopfzeile mit Name und Punkten scrollt normal mit und verdeckt die Frage nicht mehr.
- **Favicon:** Alle Seiten zeigen das Sprechblasen-Logo „SY“ (auch Apple-Touch-Icon und App-Symbole im Manifest, 192/512 px und maskierbar).
- **„x % lagen richtig“:** Spieler ohne Antwort zählen als falsch. Anzeige z. B. „83 % · 5 von 6 richtig“ und darunter eine Zeile „⏳ Keine Antwort“ mit Avataren – bei allen Spielmodi mit Prozentanzeige (Standard und Casino).
- **Zwischenstand:** Platz 1–3 groß hervorgehoben, darunter **alle** übrigen Spieler kompakt (ab 6 übrigen Spielern zwei-, ab 15 dreispaltig) – kein „+ n weitere“ mehr. Casino: Chip-Türme für die Top 3, der Rest kompakt darunter. Handy: „Alle N Spieler“.
- **Runden-Multiplikator entfernt:** Das Feld ist aus dem Editor verschwunden, alte Werte werden ignoriert – jede Frage bringt genau ihre Punkte.
- **3×3-Grid:** Punkte-Chip zeigt „20 P je richtigem Feld · +50 Bonus für volles Grid“; der Bonus bleibt im Editor einstellbar.
- **Wavelength:** Feste Punkte je Zone – Volltreffer **+200**, Nah dran **+100**, Grob **+50**, außerhalb 0. Die Werte stellst du im Editor direkt an den Zonen ein (das allgemeine Feld „Punkte“ entfällt). Die Skala zeigt +200/+100/+50 statt 4/3/2, bei der Auflösung steht eine Legende darunter, im Detail pro Spieler z. B. „Nah dran · 100 P“.
- **Hotspot-Auflösung:** An jedem gesetzten Punkt Avatar + Name, Treffer grün hervorgehoben, Fehlklicks rot umrandet; darunter die Liste „✓ Getroffen“ / „✗ Daneben“ mit Punkten.
- **Knapp daneben + Zielsumme:**
  - Schlangen-Reihenfolge: Runde 1 wie ausgelost, Runde 2 genau umgekehrt, Runde 3 wieder wie Runde 1 usw.
  - Neue Einstellung pro Frage „Doppelte Namen verboten: innerhalb einer Runde (Standard) / im ganzen Spiel“. Bei „innerhalb einer Runde“ wird die Sperrliste zu Beginn jeder Runde geleert. Bestehende Fragen nutzen den Standard.
  - Beamer, Handy und Moderator zeigen die Reihenfolge der aktuellen Runde (wer dran ist, wer als Nächstes kommt, wer schon genannt hat).
  - Die Bots im Probelauf richten sich automatisch nach der Sperrliste der aktuellen Runde.
- **Siegerehrung:** Podest mit echten Stufenhöhen – Platz 1 deutlich am höchsten, Platz 2 mittel, Platz 3 am niedrigsten (Reihenfolge 2 – 1 – 3), auch im Casino.
- **Namen nie abgekürzt:** Kein „…“ mehr bei Namen (Podest, Leiste, Highlights, Zwischenstand, Reaktionen, Klickpunkte, Casino-Seitenkarten, Handy) – lange Namen brechen um.
- **Editor:** Bei der Bild-Enthüllung stand für fremde Bild-Links der Hinweis zur Song-Enthüllung – jetzt der passende Bild-Hinweis.
- Technik: `Kit.snakeOrder`, `Kit.dupScope`, `Kit.PicksUI.orderHTML/dupField`, `Kit.hitListHTML`; `SylasphereWavelength.pointsForZone/legendText`; `SylasphereBigReveal.model` liefert `given`/`missing`. Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v55-korrekturen.js`.

## v54 – Show-Designs sind fest
- **Feste Designs:** Das Design-Manifest hat das Feld `"fest": true` (im Katalog `fest: true`). Casino-Nacht ist fest; jedes neue Design mit eigenen Szenen (NFL, Weihnachten, Silvester, TV-Show, Krimi …) setzt es automatisch (Bauanleitung `.claude/skills/neues-design/SKILL.md`, geprüft im Test). Ältere Designs ohne Szenen bleiben wie bisher wählbar.
- **Gilt auf allen Geräten:** Läuft ein Quiz mit festem Design, sehen Spieler, Beamer/Zuschauer, Moderator und Fernbedienung genau dieses Design. Ignoriert werden das eigene Geräte-Design aus ⚙️ (die Wahl bleibt gespeichert und gilt wieder bei Quizzen ohne festes Design), `?theme=…` in der Adresse und gespeicherte Vorschau-Designs – außer in der Editor-Vorschau und im Probelauf.
- **⚙️:** Die Design-Auswahl ist dann ausgegraut mit Hinweis „Dieses Quiz läuft im Design „Casino-Nacht“ – das Design ist vom Moderator festgelegt.“ Weiter einstellbar: Animationen reduzieren, Ton, Vibration.
- Nur der Moderator ändert das Design (im Editor pro Quiz) – wie bisher.
- Technik: `SylasphereThemes.fixedTheme()`, `isFixed(id)`, `previewPage()` in `js/core/themes.js`. Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v54-feste-designs.js`.

## v53 – Probelauf: ein Quiz allein am Laptop testen
- **„🧪 Probelauf“** an jeder Quiz-Karte der Bibliothek (Moderator und Editor) und oben im Editor (aktueller Stand, öffnet einen neuen Tab).
- **Probelauf-Seite** (`probelauf.html`): Moderator-Ansicht groß, daneben die Beamer-Vorschau (echte 1920×1080-Bühne, gleichmäßig verkleinert, „↗ In neuem Fenster öffnen“) und ein Handy-Rahmen (390 px), in dem du optional selbst mitspielst. Alle Bereiche einklappbar.
- **Nur lokal:** eigener Raum über die lokale Engine (localStorage + BroadcastChannel) mit Kennzeichen „🧪 Probelauf“ in Moderator, Beamer und Handy. Nichts geht nach Firebase: keine XP, keine Statistik, kein online gespeicherter Spielbericht, kein Online-Raum.
- **Bots:** 1–16 (Standard 5) mit festen, lustigen Namen und Avataren (einer absichtlich lang), Trefferquote einstellbar (Standard 60 %). Sie antworten mit zufälliger Verzögerung innerhalb der Zeit, passend zum Spielmodus:
  - Auswahl-Modi (Multiple Choice, Bild, Audio, Wahr/Falsch, Dilemma, Publikums-Duell) wählen; Schätzen/Wavelength streuen um die Lösung; Punktlandung/Hotspot setzen Kreise/Punkte nahe oder daneben; Sortieren/Zuordnen/Höher-Tiefer vertauschen ab und zu; Texteingaben nutzen die Lösung, einen Tippfehler oder einen falschen Begriff; Stufen-Modi loggen je nach Sicherheit früher oder später ein; Buzzer drücken nach Zufallszeit.
  - Reihum-Spiele (Einordnen, Zeitduell, Knapp daneben, Zielsumme, ScrabbleLight) handeln, wenn sie dran sind; Themen-Brett: Bots wählen Felder und setzen beim Doppelfeld; Einsatz-Finale: Bots setzen zufällig.
  - Fehlt einem Spielmodus das Bot-Verhalten, geben die Bots nichts ab und es erscheint ein Hinweis.
- **Steuerleiste:** „🤖 Bots antworten jetzt“, „⏸ Bots pausieren“, „⏭ Zur nächsten Frage springen“ (ohne Wertung), Geschwindigkeit 1×/2×/4× für die Timer, „↺ Neu starten“.
- Technik: Bot-Verhalten als optionale Typ-Funktion `botAnswer(q, bot)` (Helfer `Kit.Bot` in `kit.js`), Treiber `js/core/bots.js` (`SylasphereBots`), Seite `js/views/trial-view.js` (`SylasphereTrial`), Raum-Kennzeichen `state.trial`. Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v53-probelauf.js`.

## v52 – Zoom für Punktlandung und Hotspot, Editor-Vorschau in voller Größe
- **Zoom am Handy und im Editor-Test (Punktlandung, Hotspot):** zwei Finger zoomen (bis 4×) und verschieben, mit einem Finger verschieben, wenn gezoomt ist, Doppeltipp = 2× an dieser Stelle. Darunter die Knöpfe „−“, „+“ und „⤢ Ganzes Bild“ (≥ 44 px). Am PC zoomt Strg + Mausrad. Die Seite selbst zoomt und scrollt dabei nicht mit.
- **Lupe:** Beim Setzen oder Ziehen von Punkt bzw. Kreis erscheint über dem Finger ein vergrößerter Ausschnitt mit Fadenkreuz.
- **Punktlandung:** Den eigenen Punkt kann man verschieben, am Kreisrand ziehen ändert die Größe. Der Kreis darf jetzt bis 0,25 % der Bildbreite klein sein (bisher 1 %); der Regler ist dafür feiner bei kleinen Kreisen. „Kleiner/Größer“ im Casino-Design passen sich an.
- **Wertung unverändert:** Positionen und Kreisgrößen bleiben in % des Bildes – Zoom ändert nur die Ansicht.
- **Beamer zoomt nicht mit.** Bei der Auflösung zeigt er automatisch einen Ausschnitt um die Lösung, wenn die Kreise bzw. der Zielbereich sehr klein sind („🔍 Ausschnitt um die Lösung · 2,5×“).
- **Editor:** Zielpunkt setzen ebenfalls mit Zoom und Lupe.
- **Editor-Vorschau „So sieht es im Spiel aus“:** Der Beamer wird als echte 1920×1080-Bühne gezeigt und gleichmäßig in das Vorschau-Feld verkleinert – komplett sichtbar, nichts abgeschnitten, kein Scrollen; passt sich der Fenstergröße an.
- Technik: `js/question-types/zoom.js` (`SylasphereZoom`: Rechnung `clampView`/`zoomAt`/`focusView`/`revealScale` ohne DOM, `attach` = Gesten/Knöpfe/Lupe, `focus` = fester Ausschnitt), geladen über die Registry. Neuer Test: `tests/v52-zoom.js`.

## v51 – Beispiele veröffentlichen
- **Bibliothek (Admins):** Bei eigenen Quizzen gibt es „📢 Als Beispiel veröffentlichen“. Veröffentlichte Quizze tragen „📢 veröffentlicht“ und haben „📢 Neu veröffentlichen“ und „Zurückziehen“. Zurückziehen löscht nur das Beispiel, dein Quiz bleibt.
- **Kopie zum Zeitpunkt der Veröffentlichung:** Das Beispiel ist eine Kopie. Änderst du später dein Original, bleibt das Beispiel gleich, bis du erneut veröffentlichst.
- **„📁 Beispiele“** zeigt jetzt die Beispiele aus dem Repo (data/) und die veröffentlichten Beispiele zusammen (mit Autor). Sichtbar für alle angemeldeten Konten.
- **„✎ Als Kopie bearbeiten“** statt „Bearbeiten“ bei allen Beispielen; im Editor steht „Du bearbeitest eine Kopie – das Beispiel bleibt unverändert.“ Gespeichert wird als neues Quiz in „Meine Quizze“.
- **Bilder/Audio:** Hochgeladene Dateien stehen als Download-Link mit Token im Quiz und sind damit für alle lesbar, die das Beispiel spielen – die Storage-Regeln bleiben unverändert. Beim Veröffentlichen warnt die Bibliothek, wenn ein Link das nicht erfüllt (z. B. Speicher-Link ohne Token).
- **Firebase:** neue Firestore-Regel für `publicExamples/<id>` (lesen: angemeldete Konten, schreiben: Admins), siehe `FIREBASE_SETUP.md`. Realtime Database und Storage unverändert.
- Technik: `js/core/public-examples.js` (`SylasphereExamples`: list/load/publish/unpublish, `mediaCheck`, `buildDoc`), Bibliothek `publicItem`/`isExample` (Schlüssel `pub:<id>`), Moderator und Editor öffnen `pub:<id>`. Neuer Test: `tests/v51-beispiele.js`.

## v50 – Design-Revolution, Phase C3: Casino-Szenen Paket 3
- **Weitere Spielmodi im Casino-Design** (Vorlagen aus `design/vorlagen/casino/`):
  - **Höher/Tiefer:** Kartenkette mit ▲ Höher / ▼ Tiefer und Jetons pro Tipp; bei der Auflösung die Werte auf den Karten.
  - **Sortierquiz:** cremefarbene Karten, bei der Auflösung goldene Platz-Nummern und „x von y richtig sortiert“.
  - **Zuordnen:** linke Begriffe creme, rechte rot, goldene Verbindungslinien; daneben „Richtig zugeordnet“ pro Spieler.
  - **Punktlandung / Hotspot:** Bild im Goldrahmen, Infokarte (Kleinster Treffer, „x von y haben getroffen“ bzw. Trefferzone).
  - **Bild-Enthüllung:** Rubbellos mit silbernen Feldern, Stufen-Leiste als Spielbrett. **Song-Enthüllung:** derselbe Roulettekessel wie beim Audio-Quiz, dreht nur, solange der Ausschnitt läuft. **Hinweis-Kaskade:** Hinweise als Karten, verdeckte rot schraffiert.
  - **Zielsumme** (Blackjack-Tisch), **Knapp daneben**, **Einordnen**, **3×3-Grid**, **Lückentext**, **ScrabbleLight:** Tisch, Karten und Buchstaben-Steine im Casino-Stil.
- **Themen-Brett:** Spieltisch mit Themen-Leisten und Feldern, Titel „Anna wählt: Erdkunde für 500“, „Am Zug“ mit Jeton, gewählte Felder mit Spieler und ✓/✗, 💎-Doppelfeld-Banner.
- **Einsatz-Finale:** „All-in?“-Neonschild, „Setzt eure Chips“, wer schon gesetzt hat. Auflösung vom Letzten zum Ersten: links aufgedeckt, Mitte „Jetzt“ mit Einsatz, Richtig/Falsch und alter → neuer Punktzahl (inkl. „übernimmt Platz 1“), rechts noch verdeckt.
- **Handy:** Punktlandung mit Kleiner / Größer / Neu, Zuordnen wie Sortieren (ziehen + ▲▼), Höher/Tiefer grün/rot, Texteingaben im Casino-Stil, **Einsatz mit Regler + Schnellknöpfen 0 / ¼ / ½ / All-in** (auch beim Doppelfeld).
- Antwortlisten unter den Szenen sind jetzt mehrspaltig und flach, damit der Beamer nichts verkleinern muss. Alle Animationen stehen bei „Animationen reduzieren“ still.
- Technik: `designs/casino/scenes/modes2.js` (+ `modes2.css`, `SylasphereCasinoModes2`); `registerScene(..., { reveal: false })` = Szene ohne eigene Auflösung (dann `SylasphereDesigns.sceneOwnsReveal`), neue Bildschirme `show-board`, `final-wager`, `final-reveal`; der Medienspieler meldet `sylasphere:media` (läuft/steht). Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v50-casino-spielmodi2.js`.

## v49 – Design-Revolution, Phase C2: Casino-Szenen Paket 2
- **Spielmodi im Casino-Design** (Beamer, Vorlagen aus `design/vorlagen/casino/`):
  - **Multiple Choice:** Antworten als Spielkarten A♠ B♥ C♦ D♣. Bei der Auflösung hebt sich die richtige Karte gold, die falschen drehen sich um; über jeder Karte ein Chipstapel mit Anzahl und Avataren, oben „x % lagen richtig“.
  - **Bilderquiz:** Bild im Goldrahmen, Antworten als Querkarten.
  - **Audio-Quiz:** Roulettekessel, der sich nur dreht, solange das Audio läuft; die Kugel rollt gegen die Drehrichtung und bleibt am Ende der Hörprobe in einem Fach liegen. Dazu Klangwelle und Zeit.
  - **Dilemma:** Karten mit Stimmen-Stapeln, „Mehrheit gewinnt“. **Neu: Gleichstand an der Spitze = niemand bekommt Punkte** (bisher bekamen bei Gleichstand alle größten Gruppen Punkte).
  - **Wahr oder falsch:** Rot/Schwarz-Wettfeld, „x Chips gesetzt“; bei der Auflösung liegen die Chips auf dem Feld.
  - **Publikums-Duell:** Anzeigetafel mit verdeckten Feldern, bei der Auflösung klappen alle Antworten mit Prozent auf.
  - **Buzzer:** großer roter BUZZ-Knopf, „Am schnellsten“ mit Jeton, Name und Zeit; gesperrte Spieler darunter.
  - **Schätzfrage:** halbes Rad (rot/schwarz) mit Zeiger auf der Lösung, alle Tipps als Jetons, „Lösung 206“ und der knappste Tipp.
  - **Wavelength:** halber Roulettekessel rot/schwarz ohne Zahlen und ohne Grün, bei der Auflösung goldene Zone, Zeiger und alle Jetons.
  - **Zeitduell:** links „Am Zug“ mit laufender Uhr, Mitte das Bild, rechts „Als Nächstes“ mit Restzeit und „danach: …“ – für beliebig viele Spieler; nach der Auflösung Sieger und Platzierung.
  - **Fight List:** wer schon abgegeben hat; bei der Auflösung „x von y Begriffen gefunden“ als Chips und Treffer pro Spieler.
- **Handy:** Schätzen mit Regler und −10/−1/+1/+10, Wavelength mit Rot/Schwarz-Kessel und „◀ etwas links / etwas rechts ▶“, großer roter BUZZ-Knopf, Wahr/Falsch als rote und schwarze Karte. Alle Eingaben funktionieren wie bisher.
- Alle Animationen (Karten-Flip, Kessel, Chips, Zeiger) stehen bei „Animationen reduzieren“ still.
- Fehler behoben: Kamen zwei Phasen am Beamer sehr schnell hintereinander (z. B. Runden-Intro → erste Frage), konnte der Übergang den alten Stand wieder zeigen.
- Technik: Szenen pro Spielmodus in `designs/casino/scenes/modes.js` (+ `modes.css`); Szenen können die Auflösung am Beamer selbst zeigen; `live` für Szenen, die bei neuen Antworten neu zeichnen. Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v49-casino-spielmodi.js`.

## v48 – Design-Revolution, Phase C1: Casino-Szenen Paket 1
- **Neues Design „Casino-Nacht“** (♠, Premium) in der Design-Auswahl: Spieltisch-Filz, Gold, Neon-Pink/Cyan, Schriften Cinzel/Teko/Geist. Umsetzung der Vorlagen aus `design/vorlagen/casino/` mit echten Spieldaten.
- **Lobby (Beamer):** ovaler Spieltisch, Spieler als Jetons mit Avatar rund um den Tisch (feste Jeton-Farbe pro Spieler), Raumcode als pinkes Neonschild in der Mitte, QR-Code rechts, Zeile „Heute am Tisch: …“ mit den Spielmodi des Quiz (höchstens 5 + „+n weitere“). Neue Spieler fallen als Jeton auf den Tisch.
- **Spielstart:** Die Lobby morpht in die erste Runde – die Jetons wandern vom Tisch in die Spielerleiste, der Code in die Neon-Pille oben rechts.
- **Runden-Intro:** goldener Spielautomat mit Lauflichtern, drei Walzen drehen und bleiben auf Runde / Thema / Fragenanzahl stehen. Weitere Fragen der Runde: eine Karte wird ausgeteilt (Frage x/y, Thema, Spielmodus).
- **Spielerleiste** unten (Fragen und Auflösung): bis 6 Spieler einzeilig, 7–12 zweizeilig, ab 13 die besten 11 + „+n weitere“; grüner Punkt = hat geantwortet; Namen brechen um, nie abgeschnitten.
- **Zwischenstand nach jeder Runde:** Chip-Türme wachsen (Höhe ∝ Punkte), Punkte zählen hoch, ▲/▼ Platzwechsel, „Führt“ über Platz 1; die Türme starten in der alten Reihenfolge und tauschen dann ihre Plätze.
- **Siegerehrung:** Jackpot 7-7-7 (Walzen), „Anna gewinnt“ bzw. „… teilen den Jackpot“, Podest 2-1-3 und vier Auszeichnungen aus den echten Spieldaten (Highlights des Abends, ergänzt um Glückssträhne/Stammgast).
- **Moderator:** bleibt in der ruhigen Marke Sylasphere mit kleinem Hinweis „♠ Design: Casino“ – alle Steuerelemente wie bisher.
- **Handy:** Filz-Hintergrund, Kopfkarte mit Jeton, Name und Punkten, cyanfarbene Timer-Leiste, Antworten als Spielkarten mit Buchstabe + Farbe (A♠ B♥ C♦ D♣), nach der Auflösung Ergebnis-Karte „RICHTIG +100“ mit Platz („Du bist auf Platz 2 – 40 P hinter Anna“, ▲/▼ seit der letzten Runde).
- **Ruhige Variante:** Bei „Animationen reduzieren“ (⚙️) bzw. Systemeinstellung stehen Walzen, Lauflichter, Türme und Podest sofort still im Endzustand.
- Technik: Design-Pakete können jetzt ganze Bildschirme übernehmen (`SylasphereDesigns.registerScreen` – lobby, round-intro, player-bar, standings, ceremony, phone-result); fehlt einer, bleibt alles wie bisher. Alle anderen Designs unverändert. Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v48-casino-szenen.js`.

## v47 – Design-Revolution, Phase B: Grundgerüst
- **Marke „Sylasphere“** auf Start, Bibliothek (Moderator-Start), Editor, Profil, Admin, Spielmodi und Spielbericht: ruhiges Dunkel mit Iris-Violett nach `design/vorlagen/casino` (Tokens aus `tokens-sylasphere.json` in `css/brand.css`), Schrift Geist, neue Radien/Abstände, keine Show-Effekte. Neues **Sprechblasen-Logo „SY“** (SVG) auf allen Seiten. Startseite mit A·B·C·D-Kacheln und „Dein Quiz. / Deine Show.“ wie in der Vorlage. Auf diesen Seiten gilt nie ein Spiel-Design; der Moderator wechselt beim Start der Sitzung ins Design des Quiz.
- **Design-Pakete:** Ein Ordner pro Design unter `designs/<id>/` mit `manifest.json` (id, name, stufe „frei“/„premium“, Schriften, Sounds, Tokens, Kulisse) und `scenes/`. Alle bisherigen Designs sind als Pakete ohne eigene Szenen registriert und sehen aus wie bisher.
- **Szenen-System:** Pro Design und Spielmodus eine optionale Szene für Beamer, Moderator-Mitte und Handy (`js/core/designs.js`). Fehlt sie (heute überall), greift die bisherige Darstellung. Spielmodi liefern weiter Daten und Logik.
- **Beamer-Bühne:** Der Beamer ist jetzt eine feste Bühne 1920×1080, die gleichmäßig auf jede Bildschirmgröße skaliert (1280×720, 1366×768, 4:3 …). Nichts bricht anders um, nie scrollen.
- **Übergänge:** Wechsel zwischen Phasen (neue Frage, Auflösung, Zwischenstand) gleiten weich; Spieler-Zeilen, Punkte und Raumcode wandern an ihre neue Position (View Transitions am Beamer, FLIP am Handy/Moderator – Eingaben werden nie verzögert, Handy ≤ 300 ms). Aus bei „Animationen reduzieren“ (⚙️) bzw. Systemeinstellung und automatisch, wenn ein Gerät ruckelt.
- **Design nur noch pro Quiz:** Das Runden-Design ist aus dem Editor entfernt; alte Quizze mit Runden-Design spielen einfach mit dem Quiz-Design.
- **Casino-Paket** (`designs/casino/`): Tokens aus `tokens-casino.json`, Schriften Cinzel/Teko/Geist (lokal, OFL), Kulisse – noch ohne Szenen und noch nicht auswählbar (kommt in Phase C).
- **Repo heißt jetzt „Sylasphere“** (https://syla145.github.io/Sylasphere/); Medienbibliothek und Doku angepasst. Neue Datei `CREDITS.md` (Schriften und Lizenzen).
- Versions-Abzeichen weiterhin nur auf admin.html. Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v47-grundgeruest.js`.

## v46 – Quiz-Bibliothek & Feinschliff
- **📚 Quiz-Bibliothek** (Moderator-Start und Editor-Start): Karten statt Dropdown – Titelbild (neu in den Quiz-Einstellungen, sonst die Farben des Designs), Titel, Fragenanzahl, geschätzte Dauer (Timer + Puffer pro Frage), bis zu 4 Spielmodus-Symbole + „+n“, „zuletzt gespielt“ / „zuletzt bearbeitet“. Knöpfe: Starten, Bearbeiten, Duplizieren (Kopie landet in „Meine Quizze“) und bei eigenen Quizzen Löschen mit Rückfrage. Suche und Filter (Alle / Meine Quizze / Beispiele / 📄 Meine Spiele). JSON-Import unten in der Bibliothek.
- **Editor-Start:** Die Bibliothek steht oben, „Neues Quiz“ ist die erste große Karte. Die große Überschrift ist weg. „Letzten Entwurf fortsetzen“ als Link unter der Bibliothek.
- **Lobby:** „Heute im Quiz“ zeigt höchstens 5 Spielmodi, dann „+n weitere“ (Moderator und Beamer). Der QR-Code steht beim Moderator nur noch einmal (in der Mitte) und ist hervorgehoben. Die Beitritts-Adresse ist kurz (Startseite ohne https:// – dort den Code eingeben).
- **Beamer aus der Entfernung lesbar:** größere Thema-/Punkte-Chips, „Runde · Frage x/y“, Highlight-Karten bei der Siegerehrung und Namen an Klickpunkten, Kreisen und der Wavelength-Skala. Punktlandung und Hotspot nutzen den Platz (Karte/Bild deutlich größer). Der Beamer scrollt weiterhin nie.
- **Moderator:** „Beenden“ sitzt jetzt abgesetzt im „⋯ Mehr“-Menü (weiter mit Rückfrage).
- **Versions-Abzeichen** nur noch auf admin.html.
- **📄 Spielbericht** nach dem Spiel (Knopf „📄 Spielbericht“ beim Moderator, später in der Bibliothek unter „📄 Meine Spiele“): Endstand mit richtig/falsch/keine Antwort, pro Frage die Trefferquote (die 3 schwersten zuerst, 🔥) und pro Spieler ✓/✗/–, Highlights. Export als CSV (Excel) und druckbare Ansicht (Browser → „Als PDF speichern“). Gespeichert wird nur bei Online-Spielen mit Moderator-Konto, nur Namen, Punkte, richtig/falsch je Frage und Highlights (keine Antworttexte), höchstens die 50 neuesten. Lokale Spiele: Bericht nur in diesem Browser.
- **Firebase-Regeln geändert** (Realtime Database): neuer Bereich `gameReports/<uid>` (nur der Besitzer, nur Moderatoren/Admins). Siehe FIREBASE_SETUP.md → v46.
- Neuer Test: `tests/v46-bibliothek-bericht.js` (prüft auch die echten Regeln).

## v45 – Fehler, Zwischenstand nach jeder Runde, große Auflösung
- **📊 Zwischenstand nach jeder Runde:** Nach der letzten Frage einer Runde ist der nächste Schritt „📊 Zwischenstand“ (Leertaste). Der Beamer zeigt die Top 5 mit Auf- und Absteigern seit der letzten Runde (▲2 / ▼1, ab dem zweiten Zwischenstand), die Punkte zählen hoch, dazu „Als Nächstes: <Runde>“. Jedes Handy zeigt den eigenen Platz („Du bist auf Platz 2 – 40 P hinter Anna“ bzw. „Du führst – 30 P vor Ben“) mit Veränderung und Punkten der Runde. Danach „➜ Nächste Runde: <Name>“. Nicht nach der letzten Runde (dann kommt die Siegerehrung). Funktioniert auch nach dem Themen-Brett und vor dem Einsatz-Finale, lokal und online. Im Editor pro Quiz abschaltbar („📊 Zwischenstand nach jeder Runde“, Standard an).
- **Große Auflösung am Beamer** für Multiple Choice, Wahr/falsch, Bilderquiz, Audio-Quiz, Dilemma und Publikums-Duell: oben groß „67 % lagen richtig · 4 von 6“ (Dilemma: „waren in der Mehrheit“, Publikums-Duell: „haben die Top-Antwort getroffen“), darunter große Balken in den A/B/C/D-Farben mit Anzahl und Avataren. Die richtige Antwort leuchtet grün, die anderen sind abgedunkelt, die Balken wachsen kurz an. Namen mit ✓/✗ kompakt darunter. Passt ohne Scrollen auf 1920×1080 und 1280×720. Am Handy steht dazu „67 % lagen richtig – du auch ✓“. Beim Moderator bleibt die Liste „Alle Antworten“. Andere Spielmodi, Brett-Felder und das Einsatz-Finale behalten ihre Auflösung.
- **Fehler behoben:**
  - Siegerehrung am Handy: Die Kopfzeile läuft am Spielende nicht mehr mit und die Seite springt nach oben – Platz 1 wird nicht mehr verdeckt.
  - „Neu – so geht’s“ am Handy: Die große Erklärung kommt jetzt, bevor die Frage startet. Läuft der Timer, bleibt nur eine Zeile „🆕 Neu: … – so geht’s ?“ (antippen öffnet die Erklärung) – die Antworten sind bei 390×844 ohne Scrollen sichtbar.
  - Lobby: keine Platzierungen („1“) mehr vor dem Start – weder beim Moderator noch am Handy (dort heißt die Liste „Wer ist da?“).
- Teams gibt es noch nicht; der Zwischenstand zeigt deshalb Spieler.
- Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v45-zwischenstand.js`.

## v44 – Admin: XP anpassen
- Neuer Bereich **„⭐ XP anpassen“** auf `admin.html` (nur für Admins): Konten suchen (Name aus dem Profil), aktuelle XP und Stufe sehen, XP **setzen** oder **± Betrag** ändern, optional mit Grund.
- Vorschau zeigt neuen Stand, neue Stufe und welche Emotes dazukommen oder wieder gesperrt werden. Speichern mit Rückfrage. XP gehen nie unter 0.
- Geschrieben wird nur `total`; Tageszähler und letzter Raum bleiben erhalten, damit das nächste Spiel ganz normal XP vergibt. Gibt es noch keinen XP-Eintrag, wird er neu angelegt („manuell“).
- Steht der Spieler in der Bestenliste, wird sein Eintrag mit angepasst (neue Einträge legt nur der Spieler selbst per Opt-in an).
- Jede Änderung landet im **Protokoll** (`adminLog`: wer, für wen, alt → neu, Grund), die letzten 15 stehen direkt darunter.
- **Firebase-Regeln geändert** (Realtime Database): Admins dürfen bestehende Bestenlisten-Einträge aktualisieren, neuer Bereich `adminLog` (nur Admins, Einträge nicht änder- oder löschbar). Siehe FIREBASE_SETUP.md → v44.
- Neuer Test: `tests/v44-xp-admin.js` (prüft auch die echten Regeln).

## v43 – Knapp daneben & Zielsumme: Werte erst bei der Auflösung
- Während des Spiels sehen Handys und Beamer nur die genannten Namen (mit Bild), aber **keine Werte, Abstände oder Summen** (🔒). Alles erscheint erst bei „✓ Auflösen“ – sonst könnte man gezielt nachsteuern.
- Der Moderator sieht die Werte weiterhin im Panel und in seiner Ansicht (zum Prüfen und Eintragen).
- Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v43-werte-verdeckt.js`.

## v42 – Neue Spielmodi: Knapp daneben, Zielsumme, ScrabbleLight + Listen-Upload
- **🎯 Knapp daneben:** Du gibst Zielwerte vor (z. B. „Rang 6 / 12 / 18 bei der Landesfläche“). Die Spieler nennen reihum (oder alle gleichzeitig) einen Namen, der möglichst nah dran ist. Jeder Name nur einmal – wer einen schon genannten nennt, bekommt einen Hinweis und darf nochmal. Werte kommen aus der hochgeladenen Liste (auch bei Tippfehlern) oder du trägst sie im Moderator-Panel ein. Namen, die nicht in der Liste stehen, kosten nichts. Wertung nach Gesamtabstand: Platz 1–4 bekommen 100 / 70 / 50 / 30 % der Punkte, alle anderen 10 %.
- **➕ Zielsumme:** Jeder nennt N Namen (einstellbar 1–10), deren Werte zusammen möglichst nah an der Zielsumme liegen (z. B. 100 Mio. Einwohner). Drüber ist kein Aus – es zählt nur der Abstand. Keine Doppelten, Plätze wie oben.
- **🔤 ScrabbleLight:** Ein Wort (z. B. PROST) und ein Thema (Bayern); zu jedem Buchstaben legst du einen Begriff fest (plus erlaubte Varianten). Reihum wählt der Spieler einen Buchstaben und nennt einen Begriff, das System schlägt ✓ / ≈ / ✗ vor, du entscheidest. Ende, wenn alle Buchstaben gelöst sind oder das Rundenlimit erreicht ist – dann werden alle Begriffe aufgedeckt. Punkte je gelöstem Buchstaben.
- **Listen hochladen:** Bei Knapp daneben, Zielsumme, Einordnen und Zeitduell: CSV-Datei oder aus Excel einfügen, Spalten Name ; Wert/Rang ; Bildlink (Trennzeichen `;`, `,` oder Tab, Kopfzeile optional, „⬇ Vorlage“ zum Herunterladen).
- Demo: neue Runde „Nennen & Raten“ im Showtime-Quiz. Alle drei Modi mit Erklärung, Neu-Karte, spielbarer Demo und Editor-Vorschau.
- Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v42-nennspiele.js`.

## v41 – Neue Spielmodi: Wavelength + Punktlandung
- **🎚️ Wavelength:** Du legst zwei Pole (z. B. „kalt ↔ heiß“), einen Begriff („Kaffee“) und geheim die Zielposition fest. Alle drehen gleichzeitig den Zeiger auf dem Halbkreis (ziehen oder Regler). Punkte nach Zone: 4 (Mitte) / 3 / 2 / 0 – umgerechnet auf die Fragenpunkte (100 / 75 / 50 / 0). Zonenbreite im Editor einstellbar (Standard ±2 / ±6 / ±10 von 100). Am Beamer ist die Skala bis zur Auflösung verdeckt; dann erscheinen die farbigen Zonen und alle Zeiger mit Avatar. Online steht die Zielposition nicht in der Spieler-Frage.
- **◎ Punktlandung:** Wie Hotspot, aber jeder setzt einen Kreis (Mitte antippen, Größe mit dem Regler – auch übers ganze Bild). Nur wer den **kleinsten Kreis, der den Zielpunkt enthält**, hat, bekommt die Punkte (gleich große Kreise: alle). Bei der Auflösung zeigt der Beamer Zielpunkt, alle Kreise (Sieger grün mit 🏆) und Namen, die sich nicht überdecken.
- **Lückentext im Einsatz-Finale (und im Themen-Brett):** zählt als richtig, wenn du ihn in der Prüfliste mit ✓ bestätigst.
- Demo: neue Runde „Gespür & Punktlandung“ im Showtime-Quiz (Kaffee, Harry Potter, Rom, Sydney). Beide Modi mit Erklärung, Neu-Karte, spielbarer Demo und Editor-Vorschau.
- Ältere Tests zählen die Demo-Fragen jetzt aus den Daten statt mit festen Zahlen.
- Keine Änderung an den Firebase-Regeln. Neuer Test: `tests/v41-neue-modi.js`.

## v40 – Startseite ohne Scrollen
- **Am Desktop passt die Startseite jetzt auf einen Bildschirm** (geprüft bei 1920×950, 1536×730, 1440×780, 1366×650 und 1280×620, angemeldet und als Gast): Überschrift links, Begrüßung, Raumcode, Profil, Kacheln und Spielmodi rechts. Die Überschrift richtet sich nach der Fensterhöhe; auf Laptop-Höhen zeigen die Kacheln nur Symbol und Titel, bei sehr niedrigen Fenstern entfallen Abzeichen und Untertitel.
- Handy unverändert.
- Neuer Test: `tests/v40-startseite.js`.

## v39 – Bild-Enthüllung und Editor-Vorschau
- **Verpixelung je Stufe in Prozent:** Bei „Verpixelt“ hat jede Stufe ein eigenes Feld (100 % = nur grobe Farbflächen, 0 % = scharf). Standard etwas leichter als bisher: 85 / 70 / 55 / 40 / 25 % (bei 4 Stufen 85 / 65 / 45 / 25 %). Die Stufen-Vorschau zeigt „x % verpixelt“. Einstellungen aus v38 (Blöcke Start/Ende) werden übernommen.
- **Zoom im Editor korrigiert:** Die Fläche zum Festlegen des Startausschnitts ist jetzt genau so groß wie das Bild – der Rahmen liegt auf dem Bild statt daneben (vor allem bei Hochformat-Bildern), und Stufe 1 der Vorschau zeigt genau diesen Ausschnitt.
- **Editor-Vorschau für alle Spielmodi neu:** „👁 Vorschau“ zeigt die eigene Frage jetzt als **spielbare Demo** (wie auf `spielmodi.html`): links das Handy zum Ausprobieren mit Auflösen und Punkten, Stufen weiterschalten, Buzzer, Zeitduell und Einordnen gegen einen Bot – rechts der Beamer. Bisher standen Buzzer, Zeitduell und Einordnen nur im Wartezustand („Gleich geht's los …“). Alle 19 Spielmodi im Browser geprüft (Desktop und Handy), ohne Fehler.
- Keine Änderung an den Firebase-Regeln.
- Neuer Test: `tests/v39-vorschau-pixel.js`.

## v38 – Korrekturen nach dem Spieleabend
- **Fight List zählt jeden Treffer:** Punkte = Treffer × „Punkte je Treffer“. Bisher war das Feld „Punkte“ der Frage heimlich eine Obergrenze – wer z. B. 100 Punkte je Treffer eingestellt hatte, bekam schon ab dem ersten Treffer die vollen 100, egal wie viele Begriffe. Im Editor gibt es bei Fight List jetzt „Punkte je Treffer“, „Max. Eingaben“ und optional „Höchstpunkte (0 = ohne Grenze)“ mit einem Rechenbeispiel. Überall steht „25 P je Treffer“ statt „125 Punkte“. Gespeicherte Quizze laufen weiter (ohne Obergrenze).
- **Bild-Enthüllung: Schärfe einstellbar.** Beim Verpixeln legst du fest, wie viele Blöcke Stufe 1 und die letzte Stufe haben (Standard 6 → 64; mehr Blöcke = leichter). Die Stufen-Vorschau im Editor zeigt es sofort.
- **Neuladen = dieselbe Person:**
  - Angemeldete Spieler traten nach dem Neuladen als Gast bei („Quirin 2“), weil das automatische Wiederbeitreten vor der Anmeldung lief. Es wartet jetzt (höchstens 4 s) auf die gespeicherte Anmeldung.
  - Gäste behalten ihre Kennung jetzt im Browser statt nur im Tab. So ist man auch nach einem neu geöffneten Link oder wenn das Handy den Tab verworfen hat wieder dieselbe Person – kein „Dommy 2“ mehr.
  - Ein zweiter Tab im selben Browser wird ein eigener Gast (statt den ersten abzumelden); ein automatischer Wiederbeitritt in einem zweiten Tab passiert nicht mehr.
  - Beim Wiederbeitritt bleiben Name (auch nach Umbenennen durch den Moderator), Avatar, „Bereit“ und die Feldwahl im Brett erhalten.
- Keine Änderung an den Firebase-Regeln.
- Neuer Test: `tests/v38-fixes.js`.

## v37 – Neue Spielmodi: Hinweis-Kaskade + Bild-Enthüllung
- **🕵️ Hinweis-Kaskade („Wer/Was bin ich?“):** 3–5 Hinweise von schwer nach leicht (Text, optional Bild). Beamer zeigt alle bisher aufgedeckten Hinweise untereinander (neuester hervorgehoben), das Handy dasselbe kompakt. Editor: Hinweise als Liste, Reihenfolge per Ziehen (⠿) oder ↑/↓, Lösung + gültige Varianten, Punkte je Hinweis.
- **🖼️ Bild-Enthüllung:** ein Bild (auch Upload) in 4–5 Stufen – **verpixelt** (wird schärfer), **Zoom** (starker Ausschnitt → ganzes Bild; Startpunkt im Editor per Tippen aufs Bild) oder **Kacheln** (6×4-Raster, pro Stufe verschwinden zufällig Kacheln, feste Reihenfolge je Frage, im Editor neu mischbar). Editor zeigt eine Vorschau aller Stufen. Beamer: Bild so groß wie möglich, Stufen daneben.
- **Gemeinsame Regeln (eine Logik für beide, `Kit.Stages` in `kit.js`):** Alle spielen gleichzeitig, die Stufen deckt der Moderator mit **„Nächster Schritt“ (Leertaste)** auf – oder **automatisch alle X Sekunden** (im Editor, pausiert mit ⏸). Jeder tippt seine Antwort und **loggt sie einmal ein** („🔒 Einloggen bei Stufe n (= x Punkte)“), danach ist sie fest. Punkte nach Stufe (Standard 100/80/60/40/20 %, einstellbar), falsch = 0, nicht eingeloggt = 0.
- **Prüfliste vor der Auflösung:** ✓ exakt/Variante, **≈ Tippfehler erkannt** (zählt als richtig), ✗ kein Treffer – jede Antwort per Klick umdrehbar.
- **Beamer:** live, wer bei welcher Stufe eingeloggt hat (Avatar an der Stufe), die Antworten erst bei der Auflösung: Lösung groß, dann je Spieler Stufe + Antwort + Punkte.
- **Spick-Schutz:** Online stehen Hinweise, Lösung und die Bildadresse **nicht** in der Frage für die Spieler. Das Moderator-Gerät veröffentlicht je Stufe nur, was aufgedeckt ist (`public/stageReveal`); bei der Bild-Enthüllung zeichnet es die Stufe selbst und schickt nur das verfremdete Bild. Grenzen: lokaler Modus (alles im selben Browser), Beispiel-Quizze im öffentlichen Repo, und Bilder fremder Seiten, deren Server das Zeichnen verbietet (dann wird ersatzweise im Browser der Spieler verfremdet – der Editor warnt).
- **Überall dabei:** Rückgängig nimmt auch „Nächste Stufe“ zurück, Pause stoppt Auto-Weiter und die Leertaste, Wiederverbinden zeigt „Eingeloggt bei Stufe n“, erlaubt im **Themen-Brett** und **Einsatz-Finale** (dort zählt richtig/falsch, die Stufe ist egal), Neu-Karte + Erklärung auf `spielmodi.html`, Editor-Vorschau, alle Designs.
- **Demo:** neue Runde „Enthüllungen“ im Showtime-Quiz mit je 2 Fragen (Einstein, Tokio mit Auto-Weiter, Flagge verpixelt, Schneemann im Zoom).
- Keine Änderung an den Firebase-Regeln (`public` darf nur der Raumbesitzer schreiben; die Stufe beim Einloggen prüfen die Regeln schon seit v16).
- Neue Dateien: `js/question-types/types/clue-cascade.js`, `js/question-types/types/image-reveal.js`, `tests/v37-stufen.js`.

## v36 – UI-Modernisierung
- **Nur das Aussehen ist neu** – keine Funktion, kein Ablauf, keine Datenstruktur, keine Firebase-Regeln geändert. Alle IDs, data-Attribute und Klassen bleiben.
- **Neue zentrale Oberflächen-Schicht `css/ui.css`** (nach `main.css`, vor den Designs): Schrift, Abstände, Flächen, Knöpfe, Felder, Chips, Listen und Antwort-Kacheln an einer Stelle. Einheitliche Ecken (Flächen 16 px, Bedienelemente 10 px, Chips rund).
- **Ruhiger:** neue Schrift **Geist** (frei, lokal), weniger fett, kleine Überschriften in normaler Schreibweise statt gesperrter Großbuchstaben, flache Flächen mit feiner Linie, keine Kästen in Kästen beim Moderator.
- **Show-Akzente im Spiel:** Antwort-Marker A/B/C/D farbig aus den Design-Farben, leichter Druckeffekt beim Antippen (Handy) und kräftige Kacheln auf dem Beamer.
- **Startseite als Spielshow-Kachelwand:** Schrift **Bricolage Grotesque** (frei, lokal), bunte Kacheln im Raster, runde Knöpfe mit Druckeffekt.
- **Bedienung:** Tippflächen am Handy überall mindestens 44 px (auch kleine Knöpfe, Links, Emoji-Leiste, Aufklapp-Zeilen); deutliche Fokus-Rahmen für die Tastatur; lange Moderator-Knöpfe brechen sauber um.
- **Designs** (Neon Arena, Retro-Show, Clean Light, Pub Quiz, Mario Kart, League of Legends, GeoGuessr, Valorant) behalten Farben, Hintergründe, Schriften und Deko; sie laden nach der neuen Schicht und dürfen sie weiter anpassen.
- **Feste Regeln geprüft:** Beamer scrollt nie (1920×1080, 1280×720; misst nach dem Laden der Schriften neu), Handy ab 360 px ohne seitliches Scrollen, Siegerehrung trennt Namen nicht mehr mitten im Wort, „Animationen reduzieren“ und die Systemeinstellung schalten die neuen Bewegungen ab.
- Neue Dateien: `css/ui.css`, `assets/fonts/geist-variable.woff2`, `assets/fonts/bricolage-grotesque-variable.woff2` (+ Lizenzen, SIL OFL), `tests/v36-ui.js`.

## v35 – Spielmodi erklären
- **Eine Textquelle:** Jeder Spielmodus hat jetzt eine Erklärung (`help`: Gruppe, ein Satz für Spieler, 2–3 Schritte „So geht's“, Punkte, Tipps für Moderatoren) – auch Themen-Brett und Einsatz-Finale. Die bisherigen Beschreibungen und Hinweistexte in den Fragen kommen jetzt daraus (keine Doppelungen mehr).
- **Im Spiel:** Kommt ein Spielmodus in einer Sitzung zum ersten Mal dran, zeigt der Beamer vor dem Start „Neu: <Spielmodus> – so geht's“ (blockiert nichts, verschwindet mit dem Start der Frage oder per Leertaste/Klick, der Beamer scrollt nie). Das Handy zeigt dieselbe Karte zum Wegtippen („✓ Verstanden“), danach steht über jeder Frage der Spielmodus mit **„?“** zum erneuten Öffnen. Der Moderator sieht „🆕 Neu: …“ mit aufklappbaren Tipps. Im Editor unter „⚙️ Quiz“ abschaltbar: **„🆕 Spielmodi erklären“** (Standard an).
- **Editor:** In der Spielmodus-Auswahl hat jede Kachel **„Mehr erfahren“** mit Erklärung, Moderator-Tipps und Mini-Vorschau (Handy + Beamer) mit Beispieldaten.
- **Neue Seite `spielmodi.html`:** Galerie aller Spielmodi mit Filter nach Gruppe (Wissen, Schätzen, Musik & Audio, Bild, Show-Formate & Spiele). Pro Spielmodus: Kurzbeschreibung, So geht's, Punkte, Moderator-Tipps (einklappbar), eine **spielbare Demo** (lokal ohne Raum, mit Mitspieler-Bots bei Dilemma, Zeitduell und Einordnen) und die Vorschau auf Handy und Beamer. Verlinkt von Startseite, Editor und Lobby (Moderator + Beamer: „🎲 Spielmodi ansehen“, dazu „Heute im Quiz“).
- **Begriffe überall gleich:** **Spielmodus** (statt Fragetyp/Kategorie), **Thema** (inhaltliches Gebiet), **Design** (Aussehen, statt Theme). **„Gleich gedacht“ heißt jetzt „Dilemma“** (intern weiter `consensus`, alte Quizze laufen weiter).
- **Themen aufgeräumt:** „Bilderrätsel“, „Schätzfragen“ und „Dilemma“ sind aus der Themen-Bibliothek entfernt; die Fragen in den Demo-Quizzen haben echte Themen bekommen (z. B. Reisen, Geografie). Gespeicherte Quizze mit diesen Themen funktionieren weiter.
- Keine Änderung an den Firebase-Regeln.
- Neue Dateien: `spielmodi.html`, `js/core/modes.js`, `js/views/mode-demo.js`, `js/views/modes-view.js`, `tests/v35-spielmodi.js`.

## v34 – Show-Formate: Themen-Brett + Einsatz-Finale
- **Themen-Brett** (neues Runden-Format, Editor → Runde → Format „▦ Themen-Brett“):
  - Standard 5 Themen × 3 Fragen mit 100 / 300 / 500 Punkten; Themen, Fragen pro Thema und Punkte je Zeile einstellbar. Der Editor zeigt das Raster, Fragen per Ziehen (oder „Verschieben“ am Handy) in andere Felder tauschen, leere Felder mit „＋ Frage“ füllen.
  - Nur **Multiple Choice, Schätzfrage und Song-Enthüllung** – richtig = Feldwert, falsch = 0, **keine Teilpunkte**. Schätzfrage: richtig innerhalb der Toleranz (ohne Toleranz nur exakt; der Editor warnt).
  - **Reihum** in der Lobby-Reihenfolge: Wer dran ist, wählt am Handy ein Feld und antwortet allein. Beamer: großes Brett, „… ist dran · danach: …“, gewähltes Feld zoomt auf, gespielte Felder grau mit Avatar, nach der Auflösung „✓ richtig · +300 P“ bzw. „✗ leider falsch“. Handy: wer dran ist, tippt aufs Brett, alle anderen sehen „Anna wählt …“.
  - **Mitraten** (Standard an, im Editor abschaltbar): Die anderen raten ohne Punkte mit, bei der Auflösung „🤓 Hätten es auch gewusst: …“. Mitraten zählt nicht für Highlights und XP.
  - **Nur volle Runden:** Felder, die nicht mehr für eine volle Runde reichen, spielen alle gemeinsam (normale Wertung). Das nächste Brett beginnt bei dem, der als Nächstes dran gewesen wäre.
  - **💎 Doppel-Felder** (Anzahl im Editor, Standard 0): versteckt (nur der Moderator sieht sie), nie in der ersten Zeile. Einsatz 0 bis eigene Punkte, mindestens bis zum höchsten Feldwert; richtig = +Einsatz, falsch = 0.
  - **Moderator:** wählt bei Bedarf selbst ein Feld (anklicken), trägt den Einsatz ein oder überspringt den Zug („⏭ Überspringen“). Spieler-Liste zeigt „🎯 ist dran“ / „als Nächstes“ und nach der Auflösung „👀 mitgeraten ✓/✗“. Rückgängig, Pause und Neuladen funktionieren auch im Brett.
- **Einsatz-Finale** (Quiz-Einstellung „💰 Letzte Frage als Einsatz-Finale“): Vor der letzten Frage setzt jeder geheim 0 bis alle eigenen Punkte (bei 0 oder weniger bis 100). Richtig = +Einsatz, falsch = −Einsatz. Der Beamer löst Spieler für Spieler vom Letzten zum Ersten auf (Antwort → Einsatz → neue Punkte, per Leertaste); die Ranglisten bleiben bis dahin verborgen.
- **Highlights:** neu „👑 Brett-König“ (meiste Punkte auf eigenen Feldern) und „🎲 Alles auf eine Karte“ (höchster Einsatz im Finale); auf dem Beamer drei Karten nebeneinander.
- **Demo-Quiz „Show-Abend“:** Aufwärmen, Themen-Brett 5×3 mit einem Doppel-Feld, Einsatz-Finale.
- Fragetyp-Schnittstelle: neues optionales `judge(q, answer)` (nur richtig/falsch).
- **Keine Änderung an den Firebase-Regeln:** Brett-Stand liegt im öffentlichen Raum (nur Moderator schreibt), die Feldwahl im eigenen Spielerprofil, die Einsätze als private Antworten (nur Spieler selbst + Moderator lesen sie).
- Neue Dateien: `js/core/show-formats.js` (Spiellogik ohne DOM), `js/views/show-ui.js` (Anzeige), `data/quiz-show-abend.json`, `tests/v34-show-formate.js`, `tests/v34-show-engines.js`.

## v33 – Moderator-Werkzeuge + Nutzungs-Dashboard
- **Spieler entfernen und umbenennen** (lokal und online): Spieler antippen → „✎ Umbenennen“ / „✕ Entfernen“ (mit Rückfrage). Entfernte Spieler verbinden sich nicht automatisch neu.
- **Pause** (Knopf oder Taste **P**): Der Timer hält an und läuft danach mit der Restzeit weiter. Der Beamer zeigt „☕ Kurze Pause“ mit Rangliste, die Handys zeigen „Pause“ und sperren die Eingabe.
- **Rückgängig** (Knopf oder **Strg+Z**): nimmt die letzte Wertung zurück (Punkte wie vorher, die Lösung ist für die Spieler wieder verborgen, die Frage kann neu aufgelöst werden) oder die letzte Punkteänderung. Bis zu 10 Schritte pro Frage.
- **Wiederverbinden:** Lädt ein Spieler die Seite neu oder war das Handy kurz offline, landet er automatisch wieder im Raum. Beim Moderator zeigt ein Punkt am Avatar, wer verbunden ist.
- **Bereit-Check in der Lobby:** Spieler tippen „✋ Bereit“, der Moderator sieht „2 von 3 bereit · es fehlt: …“. Starten geht trotzdem jederzeit.
- **admin.html:** Die Upload-Warnung bricht am Handy richtig um.
- **📊 Nutzung & Kosten auf admin.html:**
  - Aus der eigenen Datenbank: Uploads (gesamt, pro Konto, dieser Monat), Konten, Moderatoren, gespielte Spiele, gespeicherte Quizze, offene Räume.
  - Echte Google-Cloud-Zahlen über die Cloud Monitoring API, direkt aus dem Browser: Knopf „🔗 Mit Google Cloud verbinden“ (Google-Anmeldung mit Leserecht für Monitoring, Token nur im Speicher). Cloud Storage (gespeichert, Download, Class-A-/B-Zugriffe), Realtime Database (gespeichert, Download), Firestore (Lese-/Schreibzugriffe der letzten 24 Std.), jeweils mit 30-Tage-Verlauf.
  - Ampel gegen die Freikontingente und grobe Kostenschätzung „über dem Freikontingent ≈ x €“, Links zur Abrechnung und zu Budget-Warnungen. Freikontingente und Preise zentral in `js/core/usage-limits.js`.
  - Ohne Verbindung oder bei Fehlern gibt es eine verständliche Meldung, die eigenen Zahlen laufen weiter.
- **Firebase-Regeln geändert:** Admins dürfen `userMedia`, `players` und `modStats` als Ganzes sowie die Quiz-Listen `userQuizzes/<uid>/index` lesen (nur lesen; fremde Quizze bleiben privat). Einrichtung der Cloud-Zahlen: FIREBASE_SETUP.md → v33.
- Neue Dateien: `js/core/usage-limits.js`, `js/core/usage-stats.js`, `tests/v33-werkzeuge-nutzung.js`.

## v32 – Fragetypen verfeinern
- **Einordnen – neue Stechen-Regel (ersetzt die „letzte Chance“):** Gespielt wird in Runden, jeder mit Leben ist pro Runde genau einmal dran. Wer auf 0 fällt, scheidet aus, die Runde wird aber zu Ende gespielt. Nach jeder vollen Runde: genau einer mit Leben → Sieg; mehrere → weiter; keiner → Stechen zwischen den in dieser Runde Ausgeschiedenen (pro Stechrunde eine Karte je Stecher, genau einer richtig → Sieger, Falsche fliegen raus, nach max. 3 Stechrunden oder wenn die Karten ausgehen entscheiden die richtig gelegten Karten, sonst geteilter Platz). Karten aus vor der Entscheidung: Rang nach Leben, dann Karten. Platzierung mit geteilten Plätzen (gleiche Punkte). Moderator-Panel und Beamer zeigen „Runde n · noch dran: …“ bzw. „Stechen · Runde n/3“. Nach Spielende löst die Leertaste auf.
- **Gleich gedacht (Dilemma):** Punkte nur, wenn die meistgewählte Antwort mindestens 2 Stimmen hat. Wählen alle unterschiedlich (auch 1:1), gibt es „Keine Mehrheit“ und 0 Punkte. Bei Gleichstand (z. B. 2:2) bekommen weiter alle Mehrheitsgruppen Punkte.
- **Schätzfrage (Beamer + Moderator):** vor der Auflösung „Zwischen X und Y“ statt leerem Regler, bei der Auflösung groß die Lösung, alle Tipps als Avatare auf der Skala und die Lösungsnadel mit kurzer Animation.
- **Hotspot (Beamer):** bei der Auflösung alle Klickpunkte mit Avatar und Name, dazu der Zielbereich.
- **Song-Enthüllung (Beamer):** live, wer bei welcher Stufe eingeloggt hat (Avatar an der Stufe), die Antwort erst nach der Auflösung; der Song steht nicht mehr doppelt da; Status „2 von 3 eingeloggt“.
- **Präsentations-Ansicht pro Fragetyp** (Beamer und Moderator-Mitte): Zuordnen in zwei Spalten statt Dropdowns, Fight List ohne leeres Textfeld, Sortieren als Karten ohne ↑↓. Neue Registry-Felder `present`, `presentLive`, `presentShowsSolution`, `mark`.
- **Beamer scrollt nie** (1920×1080 und 1280×720): Bilder passen sich der Höhe an und werden bei der Auflösung kleiner, „Alle Antworten“ steht kompakt nebeneinander, notfalls wird stufenlos verkleinert.
- **Moderator:** Hinweis nennt den Knopf „✓ Auflösen“; der Timer-Ring verschwindet nach dem Schließen statt „0“ zu zeigen.
- **3×3-Grid-Editor:** „📋 Alle Felder einfügen“ – 9 Zeilen, eine pro Feld (oben links → unten rechts), Antworten mit Komma getrennt, Vorschau vor dem Übernehmen.
- **Beitreten:** Fehlermeldung direkt am betroffenen Feld, das Feld wird rot markiert.
- Neuer Test: `tests/v32-fragetypen.js`. Keine Änderung an den Firebase-Regeln.

## v31 – Usability Spielablauf
- **Moderator: ein großer Knopf „Nächster Schritt“** (auch mit der Leertaste): ▶ Spiel starten → ❓ Frage öffnen → ⏹ Antworten schließen → ✓ Auflösen → ➜ Nächste Frage → 🏁 Zur Siegerehrung. Buzzer und Mini-Spiele (Zeitduell, Einordnen) haben passende Schritte. Zurück, Überspringen und Beenden stehen klein darunter.
- **Deaktivierte Knöpfe sind grau** statt farbig (in allen Designs).
- **Antwortstatus pro Spieler** in der Spielerliste: ✓ geantwortet, ⏳ wartet, ⚡ gebuzzert, nach der Auflösung +Punkte oder „— keine Antwort“. Die Antwortliste zeigt auch Spieler ohne Antwort.
- **Punkte-Knöpfe** erscheinen erst, wenn man einen Spieler antippt.
- **Timer direkt an der Frage** als runder Ring (feste Größe, überall gleich dicke Linie), daneben „Frage x / y“ und „2 von 5 haben geantwortet“.
- **„Mitspielen / Präsentieren“** (QR-Code, Links) ist im Spiel eingeklappt, in der Lobby offen.
- **Handy:** Der Nächster-Schritt-Knopf sitzt in einer festen Leiste unten.
- **Spielende:** „🔁 Nochmal spielen (gleiche Spieler)“ (Punkte auf 0, alle zurück in die Lobby, lokal und online) und „📂 Neues Quiz“. XP gibt es pro Raum weiterhin nur einmal.
- **Lobby:** kein „Frage 1/5“ und kein leerer Timer mehr. „Sitzung starten“: Design zusammengeklappt („Wie im Quiz · …“ mit „Ändern …“).
- **Gleichstand:** Gleiche Punkte = gleicher Platz – im Podest (gleich hohe Stufen), in allen Ranglisten und im Titel („🤝 Gleichstand!“ bzw. „Fotofinish!“, „Unentschieden“ je nach Design; Valorant zeigt dann keine MVP-Karte).
- **Podest:** Name, Punkte und Platz stehen untereinander – lange Namen überlappen nichts mehr.
- **Beamer:** volle Breite, deutlich größere Antworten, Code und Timer (großer runder Ring), keine leere Fläche unten. Lobby „Wer ist da?“ mit Avataren, neue Spieler ploppen auf (mit „Animationen reduzieren“ ohne Animation), Titel und Code mit gutem Kontrast. Spielende ohne Timer, „Frage x/y“ und doppelte Tabelle.
- **Spieler:** gewählte Antwort deutlich (gefüllt + ✓), weniger Chips (Fragetyp und doppelte Zeit weg), Timer als Balken, Kopfzeile mit Rand, in der Lobby ohne Rundenanzeige, kein Lokal/Online-Hinweis mehr (nur bei Verbindungsproblemen „↻ Verbindung …“). Der Standard-Avatar ist zufällig; wer keinen wählt, bekommt einen, den im Raum noch niemand hat.
- **Startseite:** Raumcode-Feld direkt oben (auch für Gäste), Anmelden als Nebenweg. Der Knopf heißt jetzt „Beitreten“.
- Neue Dateien: `js/views/moderator-flow.js` (Ablauf-Logik ohne DOM, in Node getestet), `tests/v31-usability.js`.

## v30 – Editor-Umbau
- **Neuer Aufbau:**
  - **Gliederung** links: „⚙️ Quiz“ (Titel, Beschreibung, Standard-Timer/-Punkte, Design mit Vorschau, Themen), Runden einklappbar, Fragen als kompakte Zeilen (Typ-Symbol, Nummer, Textanfang, Punkte, ⚠️ aus dem Quiz-Check).
  - In der Mitte immer genau **eine** Frage, Runde oder „⚙️ Quiz“. Duplizieren und Löschen stehen nur noch einmal oben.
  - Mit Showtime ist der Editor am Desktop jetzt ca. 1.000–3.100 px hoch statt 20.500 px. Die Fragen haben 5–29 Knöpfe statt ~290 im ganzen Fragenbereich, nur Zeitduell (88) und Einordnen (57) mit ihren Bilderlisten haben mehr.
- **Sortieren:** Zeilen am Griff ⠿ ziehen (Maus und Finger), auch Fragen in eine andere Runde und ganze Runden. Tastenkürzel **Alt+↑/↓** (verschieben), **Strg+D** (duplizieren), **Strg+S** (speichern).
- **Obere Leiste:** Titel, Speicherstatus, ‹ › vorige/nächste Frage, 👁 Vorschau, ✓ Prüfen mit Anzahl der Probleme. „Prüfen“ zeigt eine Liste, ein Tipp springt zur Stelle.
- **„⋯“-Menü:** JSON importieren/exportieren, Neues Quiz, Anderes Quiz öffnen, Als Kopie speichern, Jetzt moderieren sowie Aktionen für die gewählte Frage oder Runde.
- **„+ Frage“** öffnet eine Typ-Auswahl als Kacheln (Symbol und ein Satz). Die neue Frage landet hinter der gewählten. Typwechsel nur noch über „Typ ändern …“ mit Rückfrage.
- **Automatisch online speichern:** Für freigeschaltete Moderatoren landen neue und bearbeitete Beispiel-Quizze bei der ersten Änderung in „Meine Quizze“. Der lokale Entwurf bleibt als Sicherung.
- **Technisches ausgeblendet:** Antwort-Kennungen (a/b/c) vergibt der Editor automatisch, auch nach dem Löschen einzelner Antworten ohne Doppelte. Die Fragen-ID steht nur unter „Experten“.
- **Bilder kompakt:** kleines Vorschaubild statt Pfad und Dateigröße, „🔗 Pfad“ zeigt den Pfad, Probleme erscheinen weiter sofort. Zeitduell- und Einordnen-Listen haben nur noch in der ersten Zeile Beschriftungen.
- **Handy:** Die Gliederung ist der Startbildschirm (erste Runde bei ca. 290 px statt 2.440 px). Eine Frage öffnet sich bildschirmfüllend mit „← Übersicht“, ‹ › und „⋯“.
- **Behoben:** „JSON exportieren“ war kaum lesbar.
- **Unverändert:** Das Datenformat der Quizze und alle 17 Fragetyp-Editoren bleiben gleich.
- Neue Dateien: `js/editor/editor-model.js` (Datenlogik, in Node getestet), `tests/v30-editor.js`.

## v29 – Themes: Grundlage + vier neue Designs
- **Vier neue Designs:** 🏁 **Mario Kart** (Startampel, Zielflagge, „?“-Würfel), ⚔️ **League of Legends** (Gold, Sechsecke, goldener Ring, Sieges-Banner), 🌍 **GeoGuessr** (Höhenlinien, Kartennadeln, Kompass, Ergebnis-Balken), 🎯 **Valorant** (Signalrot, kantige Formen, diagonaler Wisch, MVP-Karte). Alles eigene Zeichnungen und selbst erzeugte Töne, keine Logos, Figuren oder Original-Sounds.
- **Theme-Technik:** Jedes Theme kann jetzt Folgendes mitbringen:
  - einen eigenen Hintergrund mit Animationen und Deko am Rand. Die Deko liegt immer hinter den Inhalten und nie unter Text.
  - ein **Sound-Paket**
  - einen **Übergang** zwischen den Fragen (ca. 1,5 Sekunden, blockiert nichts)
  - eine eigene **Siegerehrung**
  Die alten vier Designs sehen aus wie bisher.
- **Design pro Runde:** Im Editor hat jede Runde das Feld „Design“ (Standard: wie das Quiz). Beim Rundenwechsel wechseln alle Geräte mit Übergang.
- **Vorschau im Editor:** „👁 Vorschau zeigen“ unter der Design-Auswahl, mit Beispielfrage, Rangliste mit langen Namen, Übergang, Sounds und Siegerehrung. Auch direkt als `vorschau.html?theme=…`.
- **⚙️ Animationen reduzieren:** Hintergrund steht still, Übergang wird eine kurze Überblendung, kein Konfetti. Ohne eigene Wahl gilt die Systemeinstellung des Geräts.
- **Lesbarkeit:**
  - Ein Test prüft den Kontrast aller neuen Designs: Text mindestens 7:1, alles andere mindestens 4,5:1.
  - Namen auf dem Podest werden nicht mehr abgeschnitten, sondern umbrochen.
  - Die Browser-Prüfung kontrolliert, dass Deko und Avatare keine Namen verdecken.
- **Schriften:** Luckiest Guy (Apache 2.0), Cinzel, Rubik und Teko (SIL OFL), lokal in `assets/fonts/` mit Lizenzdateien.
- Neue Dateien: `vorschau.html`, `css/themes/` (`index.css`, `kart.css`, `legends.css`, `geo.css`, `tactical.css`), `js/themes/` (vier Dateien), `js/views/preview-view.js`, `tests/v29-themes.js`, vier Schriften mit Lizenzen.
- Keine Änderung an den Firebase-Regeln nötig.

## v28 – Statistiken + XP & Stufen
- **Mit Konto spielen:** Auf der Spielerseite kann man sich mit Google oder E-Mail anmelden (ohne Freischaltung). Wer angemeldet ist, sammelt XP. Gäste spielen weiter wie bisher, nur ohne XP. Wer im Konto schon in einem anderen Tab spielt oder den eigenen Raum betritt, spielt automatisch als Gast.
- **XP pro Spiel:** 20 fürs Mitspielen (mindestens die Hälfte der Fragen beantwortet), 5 pro richtiger Antwort, 50 / 30 / 15 für Platz 1 / 2 / 3, 10 pro Highlight. Höchstens 250 XP pro Spiel und 600 XP pro Tag.
- **Schutz gegen XP-Farmen:** XP gibt es nur online, ab 3 Spielern und 5 gewerteten Fragen, nie im eigenen Raum und pro Raum nur einmal. Die Firebase-Regeln prüfen Obergrenzen, Tageslimit und dass die Summe stimmt.
- **Stufen:** Von Stufe n auf n+1 braucht man 50 × n XP (Stufe 2: 50, 5: 500, 10: 2.250, 20: 9.500). Die Stufe steht als ⭐-Abzeichen neben dem Namen in allen Ranglisten, ohne ihn zu verdecken.
- **Emotes freischalten:** Zu den 8 Grund-Emojis kommen 🥳 (Stufe 2), 🤔 (3), 😎 (4), 💯 (5), 🙈 (7), 👑 (10), 🌈 (15) und 🐐 (20). Freigeschaltete erscheinen automatisch in der Reaktionsleiste. Gesperrte lehnen die Firebase-Regeln ab.
- **Spielende:** Spieler sehen unter dem Podest „+110 XP“ mit Aufschlüsselung und Stufenbalken. Der Moderator sieht, wer wie viele XP bekommen hat. Endet das Quiz über „Weiter“ statt „Beenden“, werden die Highlights jetzt ebenfalls berechnet.
- **Neue Seite `profil.html`:** Stufe mit XP-Balken, Spiele, Siege, Podestplätze, Trefferquote, Trefferquote pro Fragetyp und pro Thema, letzte Spiele, Emotes und die **Bestenliste (Top 50, nur mit Opt-in** und selbst gewähltem Spielernamen). Moderatoren sehen zusätzlich die **schwersten Fragen** ihrer Quizze. Erreichbar über die Startseite, das Konto-Menü und die Spielerseite.
- **Alte Räume aufräumen:** Moderatoren löschen beim Erstellen eines Raums automatisch ihre eigenen Räume, die älter als 24 Stunden sind. Auf `admin.html` gibt es „Jetzt aufräumen“ für alle Räume, die älter als 2 Tage sind.
- **Firebase-Regeln erweitert:** Bitte die neue `firebase-database.rules.json` veröffentlichen und danach einmal `admin.html` öffnen. Details in `FIREBASE_SETUP.md` → „Neu in v28“.
- Neue Dateien: `profil.html`, `js/core/progress.js` (Rechenlogik), `js/core/progress-store.js` (Firebase), `js/views/profile-view.js`, `tests/v28-xp-stats.js`, `tests/lib/rules-eval.js`, `CLAUDE.md`.

## v27 – Spielerlebnis
- **Soundeffekte:** Frage geht auf, Countdown in den letzten 5 Sekunden, Antworten geschlossen, richtig/falsch, Buzzer, „Du bist dran“, Tusch bei der Auflösung und eine Fanfare am Ende. Alle Töne entstehen im Browser, es gibt keine Dateien und keine Lizenzfragen.
  - Auf Spieler- und Zuschauer-Seite standardmäßig **an**, auf der Moderator-Seite **aus**, damit es am Beamer-Rechner nicht doppelt klingt.
- **Vibration** am Handy: Buzzer, „Du bist dran“, richtig/falsch, 3 Sekunden vor Schluss und am Spielende. Funktioniert auf Android. iPhones unterstützen Vibration im Browser leider nicht.
- **⚙️ Einstellungen erweitert:** Soundeffekte an/aus und Lautstärke (mit Probe), **Vibration an/aus**, Emoji-Reaktionen an/aus. Alles gilt nur für das jeweilige Gerät.
- **Emoji-Reaktionen:** Unter der Frage gibt es am Handy eine Leiste mit 8 Emojis. Tippen lässt das Emoji mit dem Namen auf dem Beamer und beim Moderator aufsteigen. Höchstens etwa eine Reaktion pro Sekunde, online zusätzlich vom Server begrenzt.
- **Show-Ende mit Highlights:** Unter dem Siegerpodest erscheinen Auszeichnungen, wo sie zutreffen: 🎯 Treffsicher, ⚡ Buzzer-König, 📏 Knappste Schätzung, 🚀 Punkte-Rakete, 🍀 Pechvogel des Abends.
- **Rangliste mit Aufstiegs-Animation:** Plätze gleiten an ihre neue Position, wer aufsteigt, bekommt kurz „▲1“.
- **Firebase-Regeln ergänzt** (`reactions`): Bitte die neue `firebase-database.rules.json` in der Realtime Database veröffentlichen, sonst funktionieren Reaktionen nur im lokalen Modus.
- Neue Dateien: `js/core/sfx.js`, `js/core/reactions.js`, `js/core/highlights.js`.

## v26 – Neuer Spielmodus „3×3-Grid“ und Einstellungen
- **3×3-Grid:** 3 Begriffe links, 3 oben (Text und/oder Bild). Jedes Feld braucht eine Antwort, die zu Zeile und Spalte passt. Alle tippen gleichzeitig, bis die Zeit um ist (Standard 3 Minuten), und alles wird automatisch gespeichert.
  - **Am Handy:** Feld antippen und unten eintippen. Enter springt zum nächsten freien Feld.
  - **Doppelte Antworten** werden direkt markiert. Sie zählen nur einmal, auch in anderer Schreibweise („Tokyo“/„Tokio“).
  - **Prüfen:** Das System markiert jedes Feld vorab (✓ erkannt, ≈ mit Tippfehler, ✗ nicht erkannt/doppelt). Du tippst nur die Felder an, die du umdrehen willst. Pro Spieler siehst du ein kleines Grid.
  - **Auflösung:** Alle sehen ihr Grid mit ✓/✗ und pro Feld die gültigen Antworten, der Beamer zeigt das komplette Lösungs-Grid.
  - **Punkte:** „Punkte“ gibt es pro richtigem Feld (Standard 20), dazu optional ein Bonus für ein komplett richtiges Grid (Standard 50).
  - **Editor:** Zeilen und Spalten mit Text und Bild (inkl. ⬆ Hochladen), pro Feld die gültigen Antworten, eine pro Zeile, mit Zähler.
- **Demo „3×3-Grid – Demo“:** Städte der Welt und Tiere. „Showtime“ enthält jetzt alle 17 Fragetypen.
- **⚙️ Einstellungen** (oben rechts auf Spieler-, Zuschauer- und Moderator-Seite, gelten nur für dieses Gerät):
  - **Design:** „Wie im Quiz“ oder ein eigenes Design für dieses Gerät.
  - **Musik:** an/aus, Lautstärke und Probehören. Die Lautstärke gilt auch für Audio-Fragen.
  - Soundeffekte bekommen hier mit dem nächsten Update einen eigenen Regler.
- Technik: Der Tippfehler-Vergleich (Fight List, Grid) liegt jetzt zentral in `kit.js`. Fragetypen können eine eigene Prüf-Ansicht für den Moderator mitbringen (`reviewPanel`).
- Aufgeräumt: `TEST_REPORT.md`, `ONLINE_TEST_CHECKLIST.md` (Stand v10) und `assets/schmobin-icon.svg` entfernt. Auf GitHub bitte ebenfalls löschen.
- Keine Änderung an den Firebase-Regeln nötig.

## v25.2 – Einordnen: neue Punkte, Stechen, versteckte Werte
- **Werte erst am Ende:** Im Editor wählbar, ob die Werte (z. B. Einwohnerzahlen) sofort beim richtigen Einordnen erscheinen oder erst beim „👁 Aufdecken“ bzw. bei der Auflösung (Standard). Versteckte Werte stehen gar nicht im Spielstand, auch nicht technisch auf den Handys. Den **Anker-Wert** kann man zur Orientierung zeigen (Standard) oder ebenfalls verstecken.
- **Stechen statt „kein Sieger“:** Verliert der Vorletzte sein letztes Leben, muss der Letzte eine Karte richtig legen, dann gewinnt er. Vergibt er auch, geht es ins Stechen: Beide sind abwechselnd dran, und wer vergibt, während der andere trifft, verliert. Im Stechen zählen keine Leben mehr.
- **Neue Punkte:** Punkte pro richtiger Karte (Standard 10) plus Platzierung in % der Fragenpunkte (Standard 100 / 60 / 30 %), beides im Editor einstellbar, mit Beispielrechnung. Die Platzierung ergibt sich daraus, wer am längsten dabei war. Das „steigend“-Modell ist entfallen.
- Alte Einordnen-Fragen aus v25 werden automatisch umgestellt: Die bisherigen Punkte gelten als Punkte pro Karte.
- Der Moderator sieht unter „🔒 Werte“ jetzt auch die Werte der Karten auf der Leiste.
- Demo: Einwohner mit Werten erst am Ende, Fläche mit sofort sichtbaren Werten.
- Kleinigkeit: Leere Eingabe bei „Punkte nach Platz“ (Zeitduell/Einordnen) fällt wieder auf 100 / 60 / 30 zurück.

## v25.1 – Dateien direkt im Editor hochladen
- **⬆ Hochladen** neben jedem Bild- und Audiofeld: Datei wählen, der Link wird sofort eingetragen.
- **Dateiauswahl mit „☁️ Meine Uploads“:** alle eigenen Dateien mit Vorschau, Suche und Ordnern. Mehrere Dateien auf einmal hochladen (Knopf oder hineinziehen), Füllstand (Richtwert 500 MB pro Moderator) und 🗑 Löschen. Der Reiter „📁 GitHub“ zeigt wie bisher `assets/`.
- **Zeitduell und Einordnen:** „⬆ Bilder hochladen“ lädt viele Bilder auf einmal und legt daraus Karten an (Name bzw. Lösung aus dem Dateinamen).
- **Bilder** werden im Browser automatisch auf höchstens 1600 px verkleinert und als WebP gespeichert. **Audio** bis 20 MB, am besten als MP3.
- **Neutrale Dateinamen:** Spieler können aus der Adresse keine Lösung ablesen.
- **Nur freigeschaltete Moderatoren** dürfen hochladen. Die Verwaltungsseite gleicht die Freigabe automatisch ab (neuer Bereich „☁️ Datei-Upload“).
- **Einmalige Einrichtung nötig** (Blaze-Tarif, Storage, Firestore, Regeln, CORS): siehe `FIREBASE_SETUP.md` → „v25.1 Datei-Upload“.
- **Neue Dateien:** `js/core/cloud-media.js`, `storage.rules`, `firestore.rules`. Die **Realtime-Database-Regeln** sind erweitert (`userMedia`) und müssen neu veröffentlicht werden.

## v25 – Neuer Spielmodus „Einordnen“
- **Einordnen** (Ranking-Spiel reihum): Oben liegt eine Leiste von niedrig nach hoch mit der offenen **Anker-Karte**, darunter ein Pool mit Karten, deren Werte geheim sind.
  - Wer dran ist, wählt auf dem Handy eine Karte, **zieht sie an eine Stelle** der Leiste (oder tippt Karte und ＋ an) und bestätigt mit **„✓ Hier einordnen“**.
  - **Richtig:** Die Karte bleibt liegen, ihr Wert wird gezeigt. **Falsch:** Die Karte geht zurück in den Pool, der Spieler verliert ein Leben. Ohne Leben ist man raus.
  - **Nachzieh-Regel:** Verliert der vorletzte Spieler sein letztes Leben, zieht der letzte noch einmal. Richtig = Sieg, falsch = kein Sieger.
  - Ende, wenn alle Karten liegen oder niemand mehr Leben hat. Danach darf der Sieger mündlich weiterraten, **„👁 Aufdecken“** zeigt allen die komplette Reihenfolge mit Werten.
  - **Moderator:** Zug überspringen (zum Beispiel wenn ein Handy hängt), Pause (bei Zeitlimit), Spiel beenden und ein aufklappbarer Pool mit allen Werten nur für dich.
  - **Editor:** Messgröße und Einheit, Karten mit Name, Wert und Bild, ⚓ Anker, Leben (Standard 3), Zeit pro Zug (optional), Punkte **fest** oder **steigend mit Multiplikator** (mit Vorschau). **„📋 Liste einfügen“** übernimmt Zeilen wie `Frankreich; 66,7` direkt aus Excel, „↕ Nach Wert sortieren“ ordnet die Liste.
  - **Punkte:** „Punkte“ der Frage gibt es pro richtig eingeordneter Karte.
- **Demo „Einordnen – Demo“:** 18 Länder nach Einwohnern (Stand 2026, UN-Schätzung, gerundet) und dieselben Länder nach Fläche, mit 30 s pro Zug und steigenden Punkten. Die 18 Flaggen liegen selbst gezeichnet in `assets/flaggen/`. „Showtime“ enthält jetzt alle 16 Fragetypen.
- **Rangliste:** Der Avatar überdeckt den Namen nicht mehr (Beamer, Handy, alle Designs). Das Prüfskript kontrolliert das jetzt automatisch.
- **Lokaler Modus stabiler:** Ein Gerät übernimmt nicht mehr versehentlich einen veralteten Spielstand eines anderen Tabs (ließ im lokalen Test manchmal Mini-Spiele hängen).
- Keine Änderung an den Firebase-Regeln nötig, keine Dateien zu löschen.

## v24 – Rückmeldungen vom Quizabend
- **Kein „Abschicken“ mehr:** Was beim Ende der Zeit eingetippt oder ausgewählt ist, zählt. Antworten werden automatisch gespeichert und lassen sich bis zum Schluss ändern. Ausnahme: Song-Enthüllung (dort sperrt das Abschicken die Stufe).
- **Schätzfrage:** neue Einstellung „Wertung“.
  - **Nächste/r gewinnt** (Standard ohne Toleranz): nur wer am nächsten dran ist, bekommt die Punkte, bei Gleichstand alle Nächsten.
  - **Nur innerhalb der Toleranz** (Standard mit Toleranz): volle Punkte im Bereich, sonst 0.
  - **Je näher, desto mehr:** das alte Verhalten, bei dem auch falsche Schätzungen Teilpunkte bekamen.
- **Hotspot:** Der Trefferkreis ist jetzt auf jedem Gerät gleich groß und rund. Das Bild wird ohne Rand angezeigt, und der Radius bezieht sich auf die Bildbreite.
- **Buzzer (mündlich):** „Ohne Gewinner auflösen“ funktioniert jetzt, auch wenn niemand gebuzzert hat.
- **Zuschauer sehen bei der Auflösung, wer was geantwortet hat**, bei allen Fragetypen (außer Buzzer und Zeitduell, die ihre eigene Anzeige haben).
- **Zwischenstand korrigiert:** Die Rangliste auf den Handys nutzt immer die aktuellen Punkte. Nachträglich geänderte Punkte erscheinen auch in der Runden-Zusammenfassung.
- **Musik:** Songs werden automatisch auf eine ähnliche Lautstärke gebracht, ein Limiter verhindert Übersteuern, dazu gibt es einen Lautstärke-Regler pro Song (Standard 70 %). Stille am Songanfang wird bei den Ausschnitten übersprungen, damit auch die 0,1-s-Stufe hörbar ist (abschaltbar).
- **Zeitduell:** Wer dran ist, hat auf dem Handy einen eigenen **⏭ Passen**-Knopf (mündlich und getippt).
- **Higher / Lower** aus der Auswahl im Editor und aus den Beispiel-Quizzen entfernt. Alte Fragen dieses Typs funktionieren weiter.
- Neuer Avatar: 🐐 (dazu 🐻 🐯 🐵 🦉 🐢).
- Keine Änderung an den Firebase-Regeln nötig, keine Dateien zu löschen.

## v23 – Feinschliff für den Quizabend
- **Fight List: Treffer prüfen.** Beim Auflösen zeigt das System pro Spieler jeden Begriff an:
  - ✓ erkannt (auch nur der Nachname, zum Beispiel „Obama“)
  - ≈ mit kleinem Tippfehler erkannt (zum Beispiel „Linkoln“ → Abraham Lincoln)
  - ✗ nicht erkannt, doppelte Begriffe zählen einmal
  - Die vorgeschlagene **Trefferzahl** passt du mit − und + an. Alternative Schreibweisen musst du nicht mehr pflegen.
  - Klarere Punkte im Editor: „Punkte“ ist die **Obergrenze**, „Punkte je Treffer“ gibt es pro Treffer. Mit „Punkte“ = 0 zählt jeder Treffer ohne Grenze. Ein Hinweistext rechnet das vor.
- **Editor:** Unter jeder Frage gibt es **„+ Frage hier einfügen“** (gleicher Typ und gleiches Thema), am Rundenende **„+ Neue Runde danach“**. Die neue Frage wird direkt angesprungen.
- **Editor:** Die linke Leiste scrollt nicht mehr horizontal. Bei Higher / Lower sind die Felder beschriftet (Begriff · Wert · Einheit optional).
- **Lange Themen-Namen** (zum Beispiel „Allgemeinwissen“ im Retro-Design) passen sich der Breite an und laufen nicht mehr über den Rand.
- **QR-Code zum Beitreten:** groß in der Lobby (Moderator und Beamer), klein im Moderator-Bereich „Mitspielen“. Die QR-Bibliothek ist selbst gehostet (MIT-Lizenz).
- **Bildschirm bleibt an** auf Spieler-Handys, Beamer und beim Moderator, solange die Seite offen ist (Browser mit Wake-Lock-Unterstützung).

## v22 – Neuer Spielmodus „Zeitduell“
- **Zeitduell** (inspiriert von Bilder-Duell-Shows): Jeder Spieler hat ein eigenes Zeitkonto (Standard 30 s, wie eine Schachuhr). Der Zufall bestimmt die Reihenfolge, dann geht es reihum.
  - ✓ **Richtig:** Uhr stoppt, die Lösung ist kurz für alle sichtbar, der nächste Spieler bekommt ein neues Bild.
  - ⏭ **Passen:** −3 s, die Lösung wird 3 s gezeigt, der nächste Spieler bekommt ein neues Bild.
  - ⏰ Wer auf 0 fällt, **scheidet aus**. Ende, wenn nur noch einer übrig ist oder die Bilder ausgehen.
  - **Punkte nach Platzierung**, im Editor einstellbar (Standard 100 % / 60 % / 30 %).
- **Zwei Antwort-Modi** (im Editor wählbar):
  - **Mündlich:** Der Moderator drückt ✓ oder Passen.
  - **Tippen:** Das System erkennt die richtige Antwort automatisch. Groß- und Kleinschreibung sowie Leerzeichen am Rand sind egal, falsche Versuche sehen alle.
- **Alle Geräte:** Alle sehen das Bild und alle Uhren. Der Beamer zeigt alles auf einen Blick, auf dem Handy sieht man „Du bist dran!“.
- **Moderator:** Große Knöpfe ✓ Richtig / ⏭ Passen, Pause, „Duell beenden“, die aktuelle Lösung nur für dich. Tastatur: Enter = richtig, P = passen, Leertaste = Pause/Weiter bzw. Start.
- **Editor:** Bilder mit Lösung, Zeit pro Spieler, Strafzeit, Modus, Mischen. **„📁 Alle Bilder übernehmen“** holt einen ganzen Ordner aus `assets/` und schlägt die Lösung aus dem Dateinamen vor (`hund.webp` → „Hund“).
- **Demo:** Neues Quiz „Zeitduell – Demo“ (mündlich und getippt, 16 Bilder in `assets/duell/`). „Showtime“ enthält jetzt alle 16 Fragetypen.
- Editor: Das Feld „Timer (s)“ wird bei Typen ohne gemeinsamen Timer (Buzzer, Zeitduell) ausgeblendet.
- Keine Änderung an den Firebase-Regeln nötig.

## v21 – Neue Startseite: Anmelden oder Gast
- **Startseite fragt zuerst: „Anmelden“ oder „Als Gast fortfahren“.** Danach erscheinen nur die passenden Bereiche:
  - Moderator/Admin: Moderieren, Mitspielen, Zuschauen, Quiz-Editor (Admins zusätzlich: Verwaltung)
  - Angemeldet ohne Moderator-Rechte: Mitspielen, Zuschauen, dazu „Moderator-Zugang anfragen“ bzw. der Status der Anfrage
  - Gast: Mitspielen, Zuschauen
- Die Gast-Wahl wird gemerkt. Oben rechts gibt es jederzeit „Anmelden“. Nach dem Abmelden erscheint wieder die Auswahl.
- **Einladungslinks** (`spieler.html?code=…`) funktionieren weiter direkt, ohne Auswahl.
- **Editor nur noch für Moderatoren** (mit Anmeldung bzw. „Zugang anfragen“, wie beim Moderator).
- **Moderator-Code abgeschafft:** Moderieren geht nur noch mit freigeschaltetem Konto. Die Firebase-Regeln akzeptieren den alten Code nicht mehr.
- Angemeldete Spieler: Der Name wird beim Beitreten vorausgefüllt. Statistiken für Konten folgen im nächsten Schritt.
- **Nach dem Hochladen:** Firebase-Regeln neu veröffentlichen und `tools/moderator-code.html` auf GitHub löschen. Optional in der Datenbank `config` und `moderatorGrants` löschen (siehe `FIREBASE_SETUP.md`).

## v20 – Medien-Auswahl, Datei-Prüfung und neue README
- **📁 Dateiauswahl im Editor:** Neben jedem Bild- und Audiofeld (Bilderquiz, Hotspot, Audio-Quiz, Song-Enthüllung inkl. Albumbild).
  - Zeigt alle Dateien aus `assets/` im GitHub-Repo mit Vorschau, Größe und Ordner. Audio lässt sich dort probehören.
  - Suche und Ordnerfilter. Ein Klick trägt den Pfad ein.
  - „⬆ Neue Datei auf GitHub hochladen“ führt direkt zur Upload-Seite.
- **Live-Prüfung unter dem Feld:** ✓ gefunden (mit Größe), ⚠ Hinweise, ✗ Fehler.
  - Erkennt: ungeeignete Formate (HEIC, WAV, OGG …), falschen Dateityp im Feld, zu große Dateien, Leerzeichen und Umlaute im Namen, Google-Drive-, Dropbox- und YouTube-Links, Pfade vom eigenen Computer, Dateien, die noch nicht online sind.
  - Bei falscher **Groß- und Kleinschreibung**: „Meintest du …? Übernehmen“.
- **„Quiz prüfen“** meldet Formatprobleme jetzt ebenfalls.
- **Demo-Audio als MP3** statt WAV. Die Dateien sind viel kleiner und dienen als gutes Beispiel.
- **README komplett neu:** Seiten und Rollen, Ablauf eines Quizabends, Konten, Speichern, **Anleitung für Bilder und Musik mit Formattabelle**, alle Fragetypen, Designs, Update, Kosten und Grenzen, Projektstruktur.
- Beispiel-Quiz heißt jetzt „Showtime · alle 15 Fragetypen“. Am Handy ist das Audiofeld im Editor volle Breite.
- **Aufräumen (optional):** `assets/demo-song.wav` und `assets/demo-tone.wav` werden nicht mehr gebraucht und können gelöscht werden.

## v19 – Konten, Moderator-Freigabe und „Meine Quizze“
- **Anmeldung für Moderatoren** mit Google oder E-Mail + Passwort, inklusive „Passwort vergessen“. Spieler treten weiterhin ohne Konto als Gast bei.
- **Moderator-Rechte vergibt der Admin:** Eine Anmeldung allein reicht nicht. Neue Konten fragen den Zugang an; auf der neuen Seite **`admin.html`** bestätigst du Anfragen, lehnst sie ab oder entziehst Rechte. Freigaben greifen sofort, ohne Neuladen. Die Firebase-Regeln setzen das serverseitig durch.
- **Meine Quizze:** Im Editor online speichern. Danach wird automatisch gespeichert, auf jedem Gerät mit deinem Konto verfügbar. Dazu gibt es öffnen, duplizieren, löschen, „▶ Moderieren“ und Strg+S. Beim Moderator stehen die eigenen Quizze oben in der Auswahl. Nur der Besitzer kann sie lesen.
- **Konto-Menü** oben rechts (Moderator, Editor, Verwaltung): Name, Rolle, Abmelden, Link zur Verwaltung für Admins.
- Online-Räume gehören jetzt dem Konto. Nach Neuladen oder auf einem anderen Gerät bleibt man Besitzer des Raums.
- Der **Gastmodus mit Moderator-Code** bleibt als Alternative erhalten (ohne Online-Speicher).
- Alles im kostenlosen Firebase-Tarif. **Einrichtung nötig:** siehe `FIREBASE_SETUP.md` → „Neu in v19“.
- Neue Dateien: `admin.html`, `js/core/account.js`, `js/core/account-ui.js`, `js/core/cloud-quizzes.js`, `js/views/admin-view.js`, `tests/v19-accounts.js`.

## v18 – Layout-Feinschliff (Handy & PC)
Komplette Prüfung aller Seiten und Fragetypen in 5 Bildschirmbreiten (360, 390, 768, 1280, 1920 px) und allen 4 Designs – ohne Befund.
- **Moderator am Handy/Tablet (bis 900 px):** neue Reihenfolge – Frage & Antwortstatus → Steuerung → Spieler + kleinerer Timer → Links teilen. Kopfzeile läuft nicht mehr über (Vollbild-Knopf am Handy ausgeblendet), Raumcode-Leiste bricht sauber um.
- **„Alle Antworten“:** zweizeilig (Name + Punkte, darunter die Antwort). Lange Namen quetschen die Antwort nicht mehr zu senkrechten Buchstaben.
- **Schätzfrage:** Ohne Antwort stand dort „0 …“ und der Regler lag ganz links. Jetzt startet er in der Mitte; Moderator/Zuschauer zeigen „–“.
- **Song-Enthüllung:** Stufen immer in einer Reihe; kürzere Knopftexte („Abschicken · 100 %“, „▶ Stufe 1 · 0,1 s“, „⏭ Weiter · 1 s“).
- **Themenauswahl im Editor:** größere Tippflächen am Handy.

## v17 – Designs (Templates)
- **4 Designs:** Neon Arena (bisheriger Look), Retro-Show (70er-Spielshow mit Gold, Rot und Sonnenstrahlen), Clean Light (hell, gut für Beamer und Tageslicht) und Pub Quiz (Kreidetafel, Holz, Bernstein).
- **Auswahl:** im Editor pro Quiz (mit Live-Vorschau) und beim Moderator in „Sitzung starten“ für die jeweilige Sitzung überschreibbar. Spieler und Zuschauer übernehmen das Design automatisch, auch online. Jedes Gerät merkt sich das zuletzt genutzte Design, damit beim Laden nichts aufblitzt.
- **CSS umgebaut:** Alle Farben laufen jetzt über Design-Variablen (keine festen Farben mehr in den Bausteinen). Ein neues Design ist ein Variablen-Block in `css/main.css` plus ein Eintrag in `js/core/themes.js`. Neon Arena sieht unverändert aus (per Pixelvergleich geprüft).
- **Schriften** selbst gehostet (keine Google-Server, datenschutzfreundlich): Bungee (Retro), Patrick Hand (Pub), Nunito (Clean Light) – alle unter SIL Open Font License, Lizenzen in `assets/fonts/`.
- Zum Ausprobieren: `?theme=retro` / `light` / `pub` an eine Adresse anhängen.
- Kleinigkeiten: Beim Moderator erscheint die Stufenleiste der Song-Frage nur noch einmal; veraltete Texte („elf Fragetypen“) aktualisiert.

## v16 – Song-Enthüllung
- **Neuer Fragetyp „Song-Enthüllung“:** Der Moderator spielt den Song in Stufen an (Standard 0,1 s → 1 s → 3 s → 10 s). Jede Stufe lässt sich beliebig oft abspielen, „Nächste Stufe“ schaltet weiter.
- **Ton auf allen Geräten:** Die Ausschnitte laufen gleichzeitig beim Moderator, bei den Zuschauern und bei allen Spielern (sekundengenau über Web Audio). Pro Gerät stummschaltbar; wenn der Browser noch keinen Ton erlaubt, erscheint „🔊 Ton aktivieren“.
- **Antworten:** Spieler tippen den Songtitel (optional auch den Interpreten) und schicken einmal ab. Die Antwort wird mit der aktuellen Stufe gesperrt. Punkte = Fragenpunkte × Prozent der Stufe; bei „Titel + Interpret“ zählt jeder Teil zur Hälfte.
- **Moderator-Prüfung:** Titel und Interpret werden getrennt per ✓/✗ geprüft, exakte Treffer (inkl. erlaubter Schreibweisen) sind vorausgewählt.
- **Auflösung:** Titel, Interpret und Albumbild erscheinen, dazu läuft die festgelegte Stelle (z. B. Refrain) auf allen Geräten. Alle sehen die Antworten der anderen samt Stufe.
- **Editor:** Audiodatei, Startsekunde, Stufen (Länge + Prozent, 1–6 Stufen), Modus Titel / Titel + Interpret, Lösungen mit alternativen Schreibweisen, Albumbild, Auflösungs-Stelle. Jeder Ausschnitt lässt sich mit ▶ direkt testen. Warnung, wenn der Dateiname die Lösung verrät.
- **Firebase-Regeln:** Sperre und Stufe werden serverseitig geprüft → Regeln einmal neu veröffentlichen (siehe `FIREBASE_SETUP.md`).
- Demo: „Showtime“ enthält eine Beispielfrage mit eigens erzeugtem Demo-Song (`assets/demo-song.wav`) und Cover.
- Allgemein nutzbar für künftige Typen: Stufen, gesperrte Antworten, Abspiel-Befehle für alle Geräte und getrennte Prüf-Teile.

## v15 – Themenbibliothek & neue Fragetypen
- **Themenbibliothek:** 29 Themen mit Icon und Farbe (z. B. 🏛️ Geschichte, ⚽ Sport, 🎵 Musik). Bekannte Namen und Varianten wie „Musik & Sounds“ oder „Wortwissen“ werden automatisch erkannt, bestehende Quizze bekommen ihre Icons also ohne Anpassung.
- **Editor:** Das Thema wählst du jetzt aus einer durchsuchbaren Liste (Themen dieses Quiz + Bibliothek) oder legst direkt ein neues an. In der Seitenleiste „Themen im Quiz“ lassen sich Name, Icon (Emoji) und Farbe ändern, Umbenennen ändert alle betroffenen Fragen mit.
- **Anzeige:** Themen erscheinen überall mit Icon und fester Farbe; Rundenintros zeigen das Themen-Icon groß.
- **Neuer Fragetyp „Wahr oder falsch“.**
- **Neuer Fragetyp „Lückentext“:** Lücke im Fragetext mit ___ markieren. Der Moderator prüft jede Antwort per ✓/✗ (exakte Treffer sind vorausgewählt), Rechtschreibung spielt also keine Rolle. Nach der Auflösung sehen alle, was die anderen geschrieben haben.
- **Neuer Fragetyp „Zuordnen“:** Paare wie Land ↔ Hauptstadt; jede richtige Zuordnung zählt anteilig. Die rechte Seite ist gemischt, auf allen Geräten gleich.
- **Moderator-Prüfung und „Alle Antworten“** sind allgemein gebaut und stehen künftigen Fragetypen (z. B. Song-Enthüllung) zur Verfügung.
- Das Quiz „Showtime“ hat eine neue Runde „Neue Formate“ mit Beispielen der drei Typen.

## v14 – Fragetypen als Module
- **Jeder Fragetyp ist jetzt ein eigenes Modul** in `js/question-types/types/` (11 Dateien). Ein Modul enthält alles zu seinem Typ: Anzeige, Editor-Felder, Prüfung, Punktewertung, Lösungstexte, Statistik und was online vor Spielern verborgen wird.
- **Neuer Fragetyp = eine Datei + eine Zeile** in `js/question-types/registry.js`. Anleitung und Vorlage: `js/question-types/README.md`.
- Gemeinsame Bausteine (Antwort-Kacheln, Options-Editor, Statistik) liegen in `js/question-types/kit.js`.
- „Gleich gedacht“ nutzt einen allgemeinen Auswertungsschritt (`resolve`) statt Sonderlogik in den Spiel-Engines.
- Verhalten unverändert: Normalisierung, Prüfung, Punkte, Lösungstexte, Online-Filter und Statistik wurden für alle Beispiel-Quizze gegen v13 verglichen und sind identisch.
- Kleine Korrektur: Bei „Gleich gedacht“ und Buzzer führte ein Runden-Multiplikator von 0 bisher trotzdem zu vollen Punkten. Jetzt gilt 0 wie bei allen anderen Typen.
- Fix: „🔒 Sperren“ funktioniert jetzt auch, wenn die Moderatorseite mit gespeichertem Code automatisch freigeschaltet wurde.
- Neuer Test `tests/v14-type-modules.js`: prüft alle Module und spielt einen neuen Test-Fragetyp komplett durch.

## v13 – Moderator-Code & flüssigere Spieleransicht
- **Moderator-Code:** Die Moderatorseite ist jetzt mit einem Code geschützt. Online prüft Firebase den Code selbst (`config/moderatorKeys`, für niemanden lesbar). Nur freigeschaltete Moderatoren können Online-Räume anlegen. Einrichtung siehe `FIREBASE_SETUP.md`, Code erzeugen mit `tools/moderator-code.html`. Der Code bleibt auf dem Gerät gespeichert, „🔒 Sperren“ in der Kopfzeile meldet ab.
- **Spieleransicht:** Die Frage wird nur noch neu gezeichnet, wenn sich für den Spieler etwas ändert (neue Frage, Phase, Buzzer-Status). Antworten anderer Spieler unterbrechen das Tippen in Textfeldern (Aufzählfrage, Text-Buzzer) und das Ziehen am Schätz-Regler nicht mehr.
- **Tests:** `tests/v13-rules-eval.js` wertet die echten Firebase-Regeln gegen Testfälle aus (Code-Prüfung, Raum anlegen, Buzzer).
- **Aufräumen:** Die alten Dateien im Hauptordner werden nicht mehr mitgeliefert.

## v12.2 – Lösung für den Moderator
- Der Moderator sieht die Lösung jetzt dauerhaft in einer gelb gestrichelten Box „🔒 Lösung · nur für dich sichtbar“: schon vor dem Öffnen der Frage (inkl. Fragetext), während der Antwortphase und beim Buzzer während der Prüfung.
- Schätzfragen zeigen zusätzlich die Toleranz, Hotspot-Fragen markieren den Zielbereich direkt auf dem Bild. Bei Konsens-Fragen gibt es naturgemäß keine feste Lösung.
- Spieler und Zuschaueransicht sehen die Lösung weiterhin erst bei der Auflösung. Online liegt die Lösung ohnehin nur im Moderator-Bereich der Datenbank.

## v12.1 – Online-Buzzer-Fix
- Mündlicher Buzzer: Die Antwort des Spielers wurde als `null` gesendet, von Firebase verworfen und scheiterte an der Regelprüfung. Dadurch fehlte der Antwort-Datensatz („0/2 Buzzer-Versuche“). Wird jetzt korrekt gespeichert.
- Auflösen einer Buzzer-Frage: Fehlerhafte Firebase-Meldung „values argument contains a path … ancestor of another path“ behoben. Der Datensatz des Gewinners wird nun in einem Schritt inklusive Wertung geschrieben.
- Neuer Test `tests/v12-online-buzzer.js` spielt den Ablauf Buzzern → Falsch → Zweiter Spieler buzzert → Auflösen online durch.

## v12 – Feinschliff Editor, Spieler-UX & Buzzer-Fix
- **Editor:** Fragetyp-Auswahl im Rundenkopf entfernt – der Typ wird direkt in der Frage gewählt. „+ Frage“ übernimmt den Typ der letzten Frage der Runde (sonst Multiple Choice). Titel und Multiplikator stehen jetzt bündig nebeneinander.
- **Spieler:** Infotexte unter den Antworten („Antwort gespeichert …“, „Antworten sind geschlossen“, Auflösung, Buzzer-Hinweise) haben einheitlich mehr Abstand; ebenso in der Zuschaueransicht.
- **Sortierquiz:** Echtes Drag & Drop für Maus und Touch (Griff ⠿ oder kurz gedrückt halten), mit Animation, Auto-Scroll am Bildschirmrand und Live-Nummerierung. ↑/↓-Buttons bleiben als Alternative. Eingehende Updates anderer Spieler unterbrechen das Ziehen nicht mehr.
- **Online-Buzzer:** `PERMISSION_DENIED` beim Starten einer Buzzer-Frage durch den Moderator behoben. Gesperrte Spieler werden jetzt einzeln zurückgesetzt, was mit den bestehenden v10-Regeln funktioniert. Die Regeln erlauben dem Moderator zusätzlich das Zurücksetzen auf Fragenebene (erneutes Veröffentlichen optional).

## v10 – Editor Upgrade
- Editor-Einstieg trennt **Quiz editieren** und **Neues Quiz erstellen**.
- Bestehende Quizze aus `data/` können direkt im Editor geladen werden.
- Fragen-IDs werden automatisch erzeugt und nur noch unter **Erweiterte Einstellungen** angezeigt.
- Schätzfragen: Toleranz-Presets 5 %, 10 %, 20 % sowie benutzerdefinierte prozentuale oder feste Werte.
- Alte `tolerance`-Werte bleiben als feste ±-Toleranz kompatibel.
- Online-Buzzer auf atomare, regelkonforme Firebase-Claims gehärtet; v10-Regeln müssen neu veröffentlicht werden.


## v8 – Online Multiplayer Beta · 23.09.2026

### Online Multiplayer
- Firebase Realtime Database als zweite Session-Schicht ergänzt
- Firebase Anonymous Authentication ohne sichtbaren Nutzer-Login
- 6-stelliger Raumcode funktioniert geräte- und standortübergreifend
- Online-Räume werden bei manueller Code-Eingabe automatisch erkannt
- lokaler Testmodus aus v7 bleibt vollständig erhalten
- Reconnect mit derselben anonymen Spieleridentität
- Duplicate-Tab-Schutz erzeugt bei Bedarf eine neue anonyme Spieler-UID
- `onDisconnect()` markiert verlorene Verbindungen als offline
- sichtbarer Online-/Reconnect-Status in Moderator, Spieler und Presenter

### Sicherheit / Datenmodell
- vollständiges Quiz liegt in `host/quiz` und ist nur für die Moderator-UID lesbar
- öffentliche Quiz-Vorschau enthält vor Start keinen Fragetext
- Lösungen, Schätzwerte, Sortierreihenfolge, Fight-List-Lösungen, Survey-Prozente und Hotspot-Ziel werden vor Reveal nicht öffentlich übertragen
- Spieler können über Security Rules nur das eigene Profil und eigene Antworten verändern
- Punkte, Spielstatus, Reveal und Navigation sind Moderator-Schreibrechte
- serverseitiger Resolve-Lock schützt vor doppelter Punktevergabe
- Antworten werden serverzeitbasiert nach Timerende abgewiesen
- Produktionsregeln in `firebase-database.rules.json`

### Spieler-UX
- Live-Rangliste auf Desktop rechts neben dem Quiz
- unter 900 px automatisch einspaltig; auf Smartphone Rangliste unter der Frage
- Online-Verbindungsstatus und Reconnect-Anzeige
- bei lokal abgelaufenem Timer wird die Eingabe auch dann sofort gesperrt, wenn der Moderator-Status kurz verzögert ankommt

### Bestehende Funktionen erhalten
- 10 Fragetypen
- frei definierbare Kategorien
- manueller Reveal nach Timer
- exakte Punktkorrektur `−10 / −1 / Direktwert / +1 / +10`
- Editor, Import/Export, Presenter und lokale Mehrspieler-Simulation
- sichtbare Versionsmarke **Quiz Arena v8** und `?v=8` Cache-Buster

## v7 – Precise Score Update · 22.09.2026
- Exakte manuelle Punktkorrektur inklusive ±1 und direktem Gesamtwert.

## v6 – Moderator Reveal Update · 22.09.2026
- Timer schließt nur die Antwortphase; Auflösung erfolgt manuell durch den Moderator.

## v5 – Showtime Update · 22.09.2026
- Vier neue Fragetypen, Game-Show-UX, Podium, Rundeneinstiege und Editor-Upgrades.

## v9
- Rebranding auf **Sylasphere** inkl. angepasster Startseite, neuem Logo-Text und Hinweis „Erstellt von JH“.
- Landingpage vereinfacht: vier kleine Infoblöcke entfernt.
- Neuer Fragetyp **Buzzer** im Editor mit zwei Modi:
  - mündliche Antwort nach dem Buzzer
  - erste Textantwort gewinnt
- Moderator-Workflow für Buzzer-Fragen:
  - erster Spieler sperrt den Buzzer
  - Moderator kann **richtig werten & auflösen** oder **falsch werten, Spieler sperren und Buzzer neu freigeben**
- Spieleransicht für Buzzer-Fragen mit Live-Status, Sperrhinweis und schneller Button-/Text-Eingabe.

## v11
- Editor-Einstieg visuell an die Startseiten-Karten angepasst.
- „Quiz editieren“ und „Neues Quiz erstellen“ verwenden jetzt dieselben hochwertigen Role-Cards wie die Landingpage.
- Versionsanzeige robuster gemacht: sichtbare Versionsnummer steht statisch in jeder HTML-Seite und kann nicht mehr durch eine veraltete `app.js` zurückgesetzt werden.
- Alle HTML-/CSS-/JS-Cache-Buster auf `v11` gesetzt.
