---
name: neues-design
description: Bauanleitung für ein neues Sylasphere-Design (Show-Design mit eigenen Szenen wie Casino, NFL, Weihnachten, Silvester, TV-Show, Krimi). Verwenden, sobald ein neues Design-Paket unter designs/<id>/ angelegt oder ein bestehendes Design um Szenen erweitert wird.
---

# Neues Design bauen (Sylasphere)

Begriffe in der Oberfläche: **Design** (nie „Theme“). Im Code heißen Designs `theme`.

## Pflichtteile
1. **Katalog:** Eintrag in `THEMES` (`js/core/themes.js`) mit allen Farb-Variablen (Kontrast prüft `tests/v29-themes.js`).
2. **Aussehen:** `css/themes/<id>.css`, in `css/themes/index.css` importieren.
3. **Paket:** Ordner `designs/<id>/` mit `manifest.json` (+ `scenes/`), in `designs/index.json` eintragen.
4. **Szenen:** `SylasphereDesigns.registerScene(id, typ, { beamer, phone, live, reveal })` und `registerScreen(id, name, fn)` (Bildschirme `lobby`, `round-intro`, `player-bar`, `standings`, `ceremony`, `phone-result`, `show-board`, `final-wager`, `final-reveal`, ab v68 `progress` = eigene Fortschrittsanzeige: `ctx.progress` aus `Quiz.progress`, Rückgabe `{ html, key, header }` – `html` landet neben dem Code-Schild, `header` ersetzt „Runde x/y“; ohne `progress` gilt die Standard-Linie; die Bühne trägt immer `--quiz-progress` 0…1 für reine CSS-Lösungen wie die Winterzauber-Lichter). Modelle ohne DOM, damit Node-Tests sie prüfen können.

5. **Beispielquiz (ab v61, Pflicht):** `data/beispiel-<id>.json` (Inhalt liefert der Projekt-Chat – nur technisch einbinden, Fragen nicht umschreiben; Medien unter `assets/beispiele/<id>/`) und in `data/quiz-list.json` oben bei den anderen Beispielquizzen eintragen mit `"group": "<id>", "theme": "<id>"`. Die Karte erscheint dann automatisch in der Bibliothek unter „📁 Beispiele“ → „🎨 Designs“ (nach Normal, in der Reihenfolge des `THEMES`-Katalogs) mit `badge` + `name` aus `THEMES` als Badge (z. B. „🏈 Gameday“) Vorschaubild der Karte: Feld `"cover"` im selben Eintrag, z. B. `"./assets/beispiele/<id>/bilder/<bild>.svg"` – nur eigene oder frei lizenzierte Bilder im Repo, keine Links auf fremde Fotos (Rechte, Links laufen ab). Sonst ist nichts zu tun. `tests/v8-data-validation.js` prüft: fehlerfrei, jeder auswählbare Spielmodus mit ≥ 3 Fragen, Themen-Brett mit 15 Feldern, Einsatz-Finale, alle `assets/`-Dateien vorhanden.
   **Neuer Spielmodus?** Dann in **allen** `data/beispiel-*.json` 3 passende Fragen ergänzen, sonst schlägt der Test fehl.

## Feste Show-Designs (ab v54) – Pflicht für Designs mit eigenen Szenen
Jedes Design mit eigenen Szenen (Casino, NFL, Weihnachten, Silvester, TV-Show, Krimi …) ist **fest**:
- `designs/<id>/manifest.json`: `"fest": true`
- `THEMES`-Eintrag in `js/core/themes.js`: `fest: true`
- (meist auch `calmModerator: true`, damit der Moderator in der ruhigen Marke bleibt)

Wirkung: Läuft ein Quiz mit festem Design, gilt es auf **allen** Geräten (Spieler, Beamer/Zuschauer, Moderator, Fernbedienung). Ignoriert werden das eigene Geräte-Design aus ⚙️, `?theme=…` und gespeicherte Vorschau-Designs – außer in der Editor-Vorschau (`editor.html`, `vorschau.html`) und im Probelauf (`probelauf.html`, `?trial=1`). In ⚙️ ist die Design-Auswahl ausgegraut mit Hinweis. Weiter erlaubt: Animationen reduzieren, Ton, Vibration. Nur der Moderator ändert das Design (im Editor pro Quiz).
`tests/v54-feste-designs.js` prüft: Paket mit Szenen ⇒ `fest: true` im Manifest **und** im Katalog.

Ältere Designs ohne Szenen bleiben frei wählbar (kein `fest`).

## Regeln
- Keine Logos, Figuren, Original-Grafiken, -Schriften oder -Sounds der Vorbilder; Schriften nur OFL lokal in `assets/fonts/`.
- Deko nur am Rand/unten, nie unter freiem Text; Namen nie verdeckt oder abgeschnitten.
- Beamer-Bühne 1920×1080, in CSS kein `vh`/`vw` direkt (`var(--vh)`/`var(--vw)`), jede Animation mit ruhiger Variante (`html[data-motion="reduced"]`).
- Mit dem Probelauf (`probelauf.html`, 5 und 13 Bots) alle Spielmodi, Zwischenstand und Siegerehrung durchspielen.

## Ablauf in drei Paketen (bewährt bei Casino v48–v50, Gameday v58–v60 und Winterzauber v64–v67)
1. **Paket 1 – Grundlage + Bildschirme:** Vorlage nach `design/vorlagen/<id>/` entpacken (Zip löschen, README = Artboard → Spielmodus), Schriften (OFL, `assets/fonts/` + Lizenz + `CREDITS.md`), `designs/<id>/manifest.json` (`fest`, `fonts`, `soundboard`, `scenes`, `styles`), `tokens.css` (per Skript aus `tokens-<id>.json` erzeugen), `kulisse.css`, THEMES-Eintrag (`fest`, `fx`, `calmModerator`, `badge`, `short`), `css/themes/<id>.css` (alle Variablen, Antwort-Kacheln), `js/themes/<id>.js` (Übergang, Siegerehrung, Klänge), `scenes/<id>.js` mit `lobby`, `round-intro`, `player-bar`, `standings`, `ceremony`, `phone-result`.
2. **Paket 2 – Auswählen/Tempo/Schätzen:** `scenes/modes.js` für multiple-choice, image-/audio-quiz, consensus, true-false, survey, buzzer, estimate, wavelength, time-duel, fight-list (Beamer zeigt Frage **und** Auflösung).
3. **Paket 3 – Rest + Show-Formate:** eigene Szenen für higher-lower, sort, matching; alle anderen Modi „einkleiden“ (`registerScene(…, { reveal: false })`, bisherige Darstellung + Rahmen + Seitentafel); Bildschirme `show-board`, `final-wager`, `final-reveal`.

## Datenmodelle wiederverwenden – nicht neu rechnen
- Die Modelle ohne DOM aus `SylasphereCasinoModes` (choiceModel, dilemmaModel, estimateModel, wavelengthModel, **wavelengthLayout(marks, geo)** mit eigener Geometrie, duelModel, fightModel, fmtClock) und `SylasphereCasinoModes2` (hlModel, sortModel, matchModel, pinpointModel, hotspotModel, stagesModel, boardModel) benutzen. So rechnen alle Designs gleich („ohne Antwort zählt als falsch“, „Dilemma-Gleichstand = niemand“, Auflösung vom Letzten zum Ersten …) und erben jede Korrektur.
- Dafür müssen die Casino-Szenen-Skripte in `zuschauer.html`, `spieler.html`, `moderator.html` **vor** den Skripten des neuen Designs stehen (Test prüft die Reihenfolge).
- Das Casino-CSS für eingekleidete Modi (`designs/casino/scenes/modes2.css`) enthält viele harte Korrekturen (Stufen-Pins, Lückentext, Nenn-Tabellen, Antwortliste unter der Szene). Für ein neues Design per Skript übernehmen: Selektoren umbenennen (`.czm-` → eigenes Präfix, `html[data-theme="casino"]` → eigenes Design), Farben über eine Zuordnungstabelle tauschen, danach jede Restfarbe/Kommentar mit Casino-Bezug (`grep`) von Hand nachziehen.

## Stolperfallen (bei Gameday gefunden)
- **Globale Überschriften-Regel:** `html[data-theme="<id>"] h1 { font-family: Anzeigeschrift }` trifft auch Fragetitel in Szenen. Fragetitel immer mit höherer Spezifität setzen (z. B. `html[data-theme="<id>"] .szene .titel`). Versal-Schriften (Graduate) nur für Labels, nie für Fragen/Namen.
- **Ausgewählte Antwort am Handy:** `#game-question .answer-btn.is-selected` (main.css) schlägt Design-Regeln ohne `#game-question` → eigene Regel mit `#game-question` schreiben.
- **SVG als data-URI in CSS:** Anführungszeichen im SVG als `'`, `#` als `%23` – sonst bricht `url("…")`.
- **Neu-Karte in oft neu gezeichneten Bildschirmen:** Die Karte wird bei jedem Neuzeichnen neu eingehängt (`data-mode-host`). Eine Einblend-Animation mit Verzögerung (`animation: … 1.2s both`) startet dann immer wieder von vorn → Karte unsichtbar, schiebt aber den Inhalt weg (Hail Mary, während Bots Einsätze setzen). In solchen Bildschirmen `animation: none` für `.beamer-mode-card`.
- **Neu-Karte:** landet in Elementen mit `[data-mode-host]` (spectator-view). Jede Intro-/Finale-Szene, in der die Karte erscheinen kann, mit `data-mode-host` markieren und per `:has(>.beamer-mode-card)` Deko ausblenden, damit nichts aus der Bühne rutscht.
- **Konfetti/Deko** nur in Randstreifen links/rechts (feste x-Bereiche), nie über Titel/Namen.
- **Highlights** stehen lokal (Probelauf) erst nach dem Online-Speichern in `state.highlights` – Auszeichnungen bei Bedarf mit `SylasphereHighlights.compute(state)` selbst berechnen.
- **Schilder auf Skalen (Schätzen):** Überlappung als Intervalle in Pixeln prüfen (Plakette + Schildbreite aus Textlänge), Bahnen greedy vergeben; Schild mit dunklem Hintergrund über den Linien anderer Bahnen.
- **Lange Namen** in engen Listen: bei vielen Spielern Status kurz halten („✓“ statt „✓ abgegeben“), `overflow-wrap:break-word` statt `anywhere` (sonst Bruch mitten im Wort).
- **Viele Linien (Wavelength):** Bühne + Seitentafel müssen in 1728 px (1920 − 2×96) passen; Geometrie `w`/`cx` verkleinern und der Bühne seitlich 90 px Rand geben (Schilder dürfen bis 90 px über den Rand).

## Prüfen (Skript-Vorlage im Probelauf)
- Probelauf per Playwright: `localStorage sylasphere:trialQuiz = { data, source }` mit `settings.theme = '<id>'`, eigener Spieler am Handy-iframe beitreten lassen (Name eintragen, `#join-btn`), Handy-iframe auf 360 × 780 setzen und als Element fotografieren, Beamer-URL zusätzlich in 1920×1080 und 1280×720 öffnen.
- Pro Spielmodus Frage + Auflösung fotografieren (Beamer + Handy), beim Buzzer vorher `#trial-pause` (Bots pausieren), sonst ist ein Bot schneller; Themen-Brett: am Handy Feld wählen (`button.show-cell[data-qid]` → `[data-pick-send]`), Einsätze (`[data-stake-send]`, `[data-wager-send]`).
- Prüfen: Beamer scrollt nie, Handy nicht breiter als 360 px, keine JS-Fehler, `data-scene` beginnt mit `<id>:`.
- Zufallsabhängige Node-Tests (Bots) deterministisch formulieren (z. B. „jede Antwort wurde gewertet“ statt „jemand hat Punkte“).

## Gelernt bei Winterzauber (v64–v67)
- **Deko als eigene Schicht statt in jeder Szene:** Girlande, Sockelleiste, Maus, Schnee in einem `<div class="<präfix>-deco" aria-hidden>` als erstes Kind von `#beamer-stage` (`mountDeco()` im Szenen-Skript, MutationObserver auf `data-theme`, `data-screen`, `data-phase`), `z-index:0` + `.beamer-stage>main{position:relative;z-index:1}` → Deko liegt immer HINTER Text und Namen. Moderator/Handy haben kein `#beamer-stage` → automatisch ohne diese Deko. Handy-Deko über `decor: ['…']` in `js/themes/<id>.js` (`.theme-deco--…`).
- **Girlande/Deko oben vs. Kopfzeile:** Hängende Teile reichen bis ~60 px. Kopfzeile der Fragen (`.beamer-top`) erst ab ~70 px beginnen lassen, sonst steht eine Kugel im Text.
- **Platzhalter pro Spieler (Strümpfe, Plätze):** mit langen Namen (3 Zeilen) und 16/30 Spielern im Browser messen (Name nie auf Leiste/Kamin/anderen Namen). Mehrere Reihen brauchen feste Zeilenhöhen; Deko (Kamin) bei vielen Gästen kleiner.
- **Runden-Intro mit Neu-Karte:** Karte schmaler (`width:min(1040px,100%)`), damit sie nicht unter Zahnrad + Code-Schild oben rechts reicht; seitliche Deko (Baum, Kerzen) an den Rand (96 px), weil unten die Spielerleiste Platz braucht.
- **Schrift aus Google Fonts (OFL):** `raw.githubusercontent.com/google/fonts/main/ofl/<name>/…` laden, mit fontTools auf Latein reduzieren (`flavor='woff2'`, Achsen bleiben erhalten), `OFL.txt` als `LICENSE-<name>.txt`.
- **Multiple Choice speichert automatisch** (kein Abschicken-Knopf) – ein Knopftext wie „Kugel A einhängen“ wirkt nur bei Modi mit Abschicken; der Gold-Hauptknopf ist trotzdem überall gleich gestaltet.

- **Easter Eggs gehören in die Deko-Schicht:** Die Kirchenmaus sitzt pro Szene an einem anderen Mauseloch mit anderem Gegenstand (`MOUSE_SPOTS` + `mouseSpot(screen, key)`: feste Plätze für Lobby/Intro/Zwischenstand/Siegerehrung, sonst per Hash aus dem Fragen-Schlüssel). So gibt es etwas zu entdecken, ohne dass je etwas über Text liegt. Neue Easter Eggs: immer in `decoHTML`, `aria-hidden`, keine Klickziele, ruhige Variante = stillstehen bzw. weglassen (Schneefall).
- **Paket 2 schnell bauen:** `designs/gameday/scenes/modes.js` kopieren, Präfix tauschen (`gdm` → `<präfix>m`), Bausteine ersetzen (Plakette → eigener Avatar-Baustein, Helm → Antwort-Symbol, LED-Tafel → eigenes Schild), dann nur noch die Vorlage-Besonderheiten anpassen. Die Modelle kommen aus `SylasphereCasinoModes` – nie neu rechnen. Den v59-Test kopieren und per Ersetzungsliste umschreiben.
- **Paket 3 genauso:** `designs/gameday/scenes/modes3.js` + `modes3.css` kopieren und Farben/Schriften per Ersetzungsliste übersetzen (z. B. `#0b1422` → Flächenfarbe, `#22344f` → Randfarbe, `"Teko"`/`"Graduate"` → eigene Zahlen-Schrift). Danach im CSS nach Resten suchen (`gd-`, `animation:gd-…` – Keyframes aus anderen Designs nie mitbenutzen) und am Ende einen Block „<Design>-Eigenheiten“ anhängen, der das Gerüst überschreibt. Higher/Lower kann bei der Standard-Szene bleiben (einfach nicht registrieren).
- **Szenen brauchen manchmal mehr Daten:** Die Fight-List-„Sanduhr“ braucht das Fragen-Ende – der Beamer reicht `endsAt` im Szenen-Kontext weiter (`renderPresent(..., { startedAt, endsAt })` in `spectator-view.js`). Zeit-Anzeigen in Szenen per eigenem `setInterval`, das sich beendet, sobald das Element nicht mehr im DOM ist.
- **Absolut gesetzte Bilder im Rahmen:** `.duel-image` ist `position:absolute;inset:0` – ein Goldrahmen per `padding` auf `.duel-stage` wird dann verdeckt. Lösung: `inset:<rahmenbreite>` am Bild (auch `.duel-overlay`).
- **Pins mit Namensschild über einer Skala:** Einblend-Animation mit `animation-fill-mode:backwards` statt `both` – ein stehen gebliebenes `transform` erzeugt pro Pin einen eigenen Stapelkontext, dann malen spätere Pin-Stiele über frühere Namen. Den Lösungs-Marker (Stern) so hoch setzen, dass die unterste Pin-Reihe darüber liegt.
- **Sortieren mit Jahreszahl:** Kartentext und Jahreszahl trennen (`splitYear`) und die Karte als Raster mit fester letzter Zeile bauen (`grid-template-rows:auto 1fr 110px`) – so stehen alle Jahreszahlen auf derselben Höhe, egal wie lang der Titel ist.
- **Handy-Knöpfe mit Text per CSS (`::after`):** Der Haupt-Knopf des Designs ist oft `text-transform:uppercase` – beim Buzzer-`::after` `text-transform:none` setzen, sonst steht „KLING!“ statt „Kling!“.
- **Versionen:** Ein Auftrag „danach vNN pushen“ kann sich auf eine schon vergebene Nummer beziehen – immer die nächste freie Version nehmen und das kurz sagen.
