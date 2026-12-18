# Sylasphere – Design-Vorlagen Winterzauber (Stand 18.12.2026)

Quelle: Claude-Design-Canvas „Sylasphere Entwürfe – Winterzauber“ (von Josef freigegeben), Design-System „Sylasphere Winterzauber“.
Diese Dateien sind die **verbindliche Vorlage**. Inhalte (Namen, Fragen, Punkte) sind Beispieldaten. Aufbau und Artboard-Namen sind identisch mit `design/vorlagen/casino/` und `design/vorlagen/gameday/` – gleiche Zuordnung zu den Spielmodi, gleiche Szenen-Struktur. (Higher/Lower ist ausgeblendet und hat keine eigene Vorlage – dort reicht die Standard-Szene.)

- `bilder/` – Screenshot jedes Artboards (WebP; Beamer 1920×1080, Handy 390×844, Moderator 1440×900)
- `html/` – derselbe Entwurf als statisches HTML (Inline-Styles = exakte Maße/Farben, Schriften in `html/assets/`, alle Grafiken als Inline-SVG)
- `tokens-winterzauber.json` – Design-Tokens (Farben, Schriften, Abstände, Schatten, Bewegung)
- `beispiel/` – Beispielquiz `data/beispiel-winterzauber.json` + Bilder/Töne unter `assets/beispiele/winterzauber/` (für Auftrag W3)

## Kurzbeschreibung
Gemütliche Kaminstube: dunkle Holzbohlen (#2b1813/#311c16), Kaminglut als Schein von unten (#ff7b2c, nie Fläche für Text), Cremeweiß (#fdf4e3) für Text, **Kerzengold** (#f4b942, Text darauf #2b1700) für Punkte, Zeit, Raumcode, Hauptaktion und Gewinner. Kacheln dunkles Nussholz (#21120d, Rand #4d2f22). Holzschilder (Verlauf #5b3621→#43271a mit Goldkante) für Raumcode, Timer, Lösungen. Spieler-Avatare = runde **Plätzchen** (Emoji auf Spielerfarbe, cremefarbener Zuckerguss-Ring; wool-1…5: #c8303c, #1f7a55, #3c68c9, #8b4fc4, #b8561c reihum). Runden heißen „Runde“, das Runden-Intro öffnet ein **Türchen**.
Schriften: **Fraunces** (Titel, Schilder und alle Ziffern; weich: `font-variation-settings: "SOFT" 100, "opsz" 144`; Kursiv für Zierzeilen) und **Geist** (Fragen fett, Text). Beide OFL, Lizenzen im Design-System.
Antworten A–D = **Christbaumkugeln** (A #c8303c Rot, B #1f7a55 Tannengrün, C #e2a72e Gold, D #3c68c9 Blau), goldene Kappe mit Öse, Buchstabe groß im Cremekreis (C: Buchstabe #2b1700). SVG inline in den HTML-Dateien (viewBox 0 0 120 140).

## Deko & Easter Eggs (auf allen Beamer-Szenen, Moderator ausgenommen)
- **Tannengirlande** oben über die ganze Breite: Bögen, Lichterkette in Kugelfarben, rote Schleifen an den Aufhängepunkten, kleine hängende Kugeln. Liegt über dem Hintergrund, nie über Text (darf die Kopfzeile nicht berühren).
- **Sockelleiste** aus Holz unten (22 px) mit **Kirchenmaus**: grau, roter Schal, trägt abwechselnd Keks, Käse, Geschenk oder Stern; sitzt in jeder Szene an einer anderen Stelle vor einem Mauseloch („Finde die Maus“). Klein, nie über Spielerleiste oder Text.
- Leiser **Schneefall** (Punkte 4–8 px, sehr transparent), auf dem Handy etwas sparsamer.
- **Stechpalmenzweig** am Raumcode-Schild und an der richtigen Antwort bei der Auflösung.
- Szenen-Extras: Lobby (Kerzen + Plätzchenteller mit Milch auf dem Kaminsims, schlafende Katze vor dem Kamin, Maus mit Käse), Runden-Intro (Mond mit Rentierschlitten-Silhouette, Kerzen, geschmückter Baum), Buzzer (Stechpalme an der Glocke), Zwischenstand (Baum + Kerzen neben dem Podest), Siegerehrung (großer Baum, Geschenkestapel, Schlitten), Finale „Bescherung“ (Schlitten vor dem Mond).
- **Keine Schneehauben** auf Kacheln/Schildern (bewusst entfernt).
- Alles reine Deko: `aria-hidden`, keine Klickziele; bei `prefers-reduced-motion` kein Schneefall, keine Bewegung.

## Zuordnung Artboard → Spielmodus

| Artboard | Ansicht | Modus / Ablauf | Winterzauber-Szene |
|---|---|---|---|
| Main | Beamer | Lobby | Kamin mit Glut, Kaminsims mit Lichterkette, **ein Strumpf pro Spieler** (Spielerfarbe, Emoji, Name darunter), „freier Haken“ als Platzhalter, Raumcode auf Holzschild, QR rechts |
| RundenIntro | Beamer | Runden-Intro | Adventskalender (Holzrahmen, 12 Türchen), das Türchen der Rundennummer schwingt auf (Stern dahinter), Schild „Türchen 2 · Runde 2 · Musik & Klänge“ |
| FrageMC / AufloesungMC | Beamer | multiple-choice | Kugel-Kacheln; Auflösung: richtige hebt sich mit Goldrand + Glow, Balken mit Anzahl + Emojis, Trefferquote (ohne Antwort = falsch) |
| Buzzer | Beamer | buzzer | große goldene Glocke „Kling!“, „Zuerst geklingelt“ groß, Plätze 2/3 darunter |
| Schaetzfrage | Beamer | estimate | Tannengirlande als Skala mit Glühbirnen, Tipps als Plätzchen-Pins, Lösung als Goldmarke mit Stern |
| Zwischenstand | Beamer | Zwischenstand | „Wer hat die meisten Geschenke?“: Top 3 als Geschenke-Podest (Platz 1 am höchsten, Nummer im Kreis), alle anderen auf Kaminsims-Regalen mit Päckchen |
| Siegerehrung | Beamer | Spielende | goldener Baumstern, „Champion des Abends“, Geschenke-Podest 2–1–3 mit echten Höhen, Schneeflocken, Auszeichnungen |
| Leiste12 | Beamer | Spielerleiste 7–12 | zweizeilig, grüner Punkt = geantwortet (ab 13: Top 11 + „+n weitere“) |
| Modus-Bilderquiz / Modus-AudioQuiz | Beamer | image-quiz / audio-quiz | Bild im **Goldrahmen** + Kugel-Kacheln; „Kamin-Radio“ mit goldenem Equalizer (läuft nur während Audio) |
| Modus-Dilemma | Beamer | consensus | zwei große Kacheln „VS“, Mehrheit leuchtet; Gleichstand = niemand Punkte |
| Modus-WahrFalsch | Beamer | true-false | zwei Flächen wie Geschenkpapier: WAHR (Tannengrün) / FALSCH (Beerenrot) |
| Modus-PublikumsDuell | Beamer | survey | Holzschild-Tafel, verdeckte Felder „noch dunkel“, „100 Gäste befragt“ |
| Modus-Wavelength | Beamer | wavelength | Halbkreis in Tannengrün, Goldrand gepunktet, Lösungszonen über den Rand, jede Spieler-Linie verlängert mit Plätzchen-Farbe, Name, Punkten |
| Modus-Punktlandung / Modus-Hotspot | Beamer | pinpoint / hotspot | Goldrahmen; Hotspot mit Liste Getroffen/Daneben |
| Modus-Sortierquiz / Modus-Einordnen / Modus-Zuordnen | Beamer | sort / ranking / matching | Karten (Jahreszahlen alle auf einer Höhe!), Einordnen auf grünem Filz, Goldlinien |
| Modus-Zeitduell | Beamer | time-duel | „Am Zug“ + Uhr, Bild im Goldrahmen, „Als Nächstes“ |
| Modus-FightList | Beamer | fight-list | Begriffe als Chips, „Sanduhr“, Spielerliste |
| Modus-BildEnthuellung / Modus-SongEnthuellung | Beamer | image-reveal / song-reveal | Abdeckraster, Punkte-Leiter „Stufe 1–4 / Letzte Chance“ |
| Modus-HinweisKaskade | Beamer | clue-cascade | Lösungsschild oben, Hinweise mit Punkten |
| Modus-Zielsumme / Modus-KnappDaneben | Beamer | target-sum / near-miss | Goldziffer-Ziel; Knapp daneben vom größten zum kleinsten Abstand |
| Modus-Grid3x3 / Modus-Lueckentext / Modus-ScrabbleLight | Beamer | grid / gap-text / letter-quiz | Grid auf Tannengrün (pro Feld genau die Punkte); Lösung IN der Lücke; Goldbuchstaben „KERZE“ |
| Ablauf-ThemenBrett | Beamer | Themen-Brett | Holzrahmen 5×3, nur wer am Zug ist antwortet |
| Ablauf-Finale / Ablauf-FinaleAufloesung | Beamer | Einsatz-Finale | „Bescherung“ zwischen zwei Geschenken; Auflösung vom Letzten zum Ersten, „Volltreffer! +300“ |
| Ablauf-Moderator | Laptop | Moderator | ruhige Marke Sylasphere, Hinweis „🎄 Design: Winterzauber“ (keine Deko) |
| HandyFrage / HandyErgebnis | Handy | alle Auswählen-Modi | Kugel-Kacheln 2×2, Knopf „Kugel A einhängen“; Ergebnis „VOLLTREFFER +100“ |
| Handy-Schaetzen, -Wavelength, -Punktlandung, -Sortieren, -Buzzer, -Texteingabe, -Grid, -Einsatz | Handy | wie bei Casino/Gameday | gleiche Bedienung, Winterzauber-Look (Gold-Hauptknopf, Panel-Knöpfe, Glocke „Kling!“) |

## Feste Regeln
- Beamer scrollt nie (1920×1080 und 1280×720): Bühne gleichmäßig skaliert.
- Namen nie verdeckt oder abgekürzt (umbrechen ist ok). Handy ab 360 px, Tippflächen ≥ 44 px.
- Antworten immer Buchstabe + Kugelfarbe, nie Farbe allein.
- Animationen (Türchen, Kugel pendelt beim Einloggen, Schneefall, Equalizer) mit ruhiger Variante bei `prefers-reduced-motion`.
- Design-Manifest `fest: true` (Spieler können es nicht abwählen).
- Keine bekannten Figuren, Filmmotive, Marken oder fremde Grafiken. Alle Motive sind selbst gezeichnet.
