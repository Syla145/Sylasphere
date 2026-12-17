# Sylasphere – Design-Vorlagen Gameday (Stand 17.12.2026)

Quelle: Claude-Design-Canvas „Sylasphere Entwürfe – Gameday“ (von Josef freigegeben), Design-System „Sylasphere Gameday“.
Diese Dateien sind die **verbindliche Vorlage**. Inhalte (Namen, Fragen, Punkte) sind Beispieldaten. Aufbau und Artboard-Namen sind identisch mit `design/vorlagen/casino/` – gleiche Zuordnung zu den Spielmodi, gleiche Szenen-Struktur.

- `bilder/` – Screenshot jedes Artboards (WebP; Beamer 1920×1080, Handy 390×844, Moderator 1440×900)
- `html/` – derselbe Entwurf als statisches HTML (Inline-Styles = exakte Maße/Farben, Schriften + Helm-Grafik inline/in `html/assets/`)
- `tokens-gameday.json` – Design-Tokens (Farben, Schriften, Abstände, Schatten, Bewegung)

## Kurzbeschreibung
Flutlicht-Nacht im Stadion: Nachthimmel oben, gemähter Rasen (zwei Grüntöne im Wechsel) mit Kreide-Yardlinien, LED-Anzeigetafel in Amber (#ffb21f) für Punkte, Zeit, Raumcode und Gewinner. Dunkle Tafeln (#0b1422) für Text. Spieler-Avatare = Trikot-Plaketten (Emoji auf zwei Ärmelstreifen, Farben jersey-1…5 reihum). Runden heißen auf der Bühne „Quarter“.
Schriften: **Graduate** (Titel/Schilder, Großbuchstaben), **Teko** (LED-Ziffern), **Geist** (Fragen fett, Text) – alle OFL, Lizenzen im Design-System.
Antworten A–D = **Football-Helme** (A #2f6fe0 Blau, B #e2482f Rot-Orange, C #f2c21b Gelb, D #7a4fd6 Violett), Buchstabe groß im weißen Kreis. Helm-SVG steht inline in den HTML-Dateien (schmale Form, viewBox 0 0 140 110). Keine echten Ligen, Teams, Logos oder Teamfarb-Kombinationen.

## Zuordnung Artboard → Spielmodus (wie Casino)

| Artboard | Ansicht | Modus / Ablauf | Gameday-Szene |
|---|---|---|---|
| Main | Beamer | Lobby | Spielfeld von oben mit Endzonen, Spieler-Plaketten, Raumcode auf der Anzeigetafel, QR |
| RundenIntro | Beamer | Runden-Intro | Kreide-Spielzug an der Tafel, Ball fliegt (Kickoff), Tafel „2. QUARTER · MUSIK“ |
| FrageMC / AufloesungMC | Beamer | multiple-choice | Helm-Kacheln; Auflösung: richtige hebt sich mit Amber-Glow, Balken mit Anzahl, Trefferquote (ohne Antwort = falsch) |
| Buzzer | Beamer | buzzer | großer Amber-Knopf „SNAP!“ mit Ball, Schnellster groß |
| Schaetzfrage | Beamer | estimate | Yard-Skala, Tipps als Plaketten, Lösung als Amber-Marker mit Ball |
| Zwischenstand | Beamer | Zwischenstand | „Halbzeit-Tabelle“: Podest Platz 1–3, alle anderen als Bahnen mit Ball |
| Siegerehrung | Beamer | Spielende | eigener Pokal, Konfetti in Helmfarben, Podest mit echten Stufenhöhen, Auszeichnungen |
| Leiste12 | Beamer | Spielerleiste 7–12 | zweizeilig, grüner Punkt = geantwortet (ab 13: Top 11 + „+n weitere“) |
| Modus-Bilderquiz / Modus-AudioQuiz | Beamer | image-quiz / audio-quiz | Jumbotron (Bild bzw. LED-Equalizer, läuft nur während Audio) + Helm-Kacheln |
| Modus-Dilemma | Beamer | consensus | zwei große Kacheln „VS“, Mehrheit leuchtet; Gleichstand = niemand Punkte |
| Modus-WahrFalsch | Beamer | true-false | zwei Endzonen WAHR (blau) / FALSCH (rot) |
| Modus-PublikumsDuell | Beamer | survey | LED-Anzeigetafel, verdeckte Felder „noch dunkel“ |
| Modus-Wavelength | Beamer | wavelength | Halbkreis in dunklen Tafel-Tönen, Lösungszonen 100/75/50 % reichen über den Rand, jede Spieler-Linie verlängert mit Plakette + Punkten |
| Modus-Punktlandung / Modus-Hotspot | Beamer | pinpoint / hotspot | Jumbotron; Hotspot mit Liste Getroffen/Daneben |
| Modus-HigherLower | Beamer | higher-lower | Stat-Karten, HÖHER/TIEFER mit Abstimmung |
| Modus-Sortierquiz / Modus-Einordnen / Modus-Zuordnen | Beamer | sort / ranking / matching | Stat-Karten mit Yard-Markern; Einordnen auf dem Rasen; Amber-Linien |
| Modus-Zeitduell | Beamer | time-duel | „Am Zug“ + Uhr, Jumbotron, „Als Nächstes“ + Restzeit (beliebig viele Spieler) |
| Modus-FightList | Beamer | fight-list | Begriffe als Chips, Play Clock, Spielerliste |
| Modus-BildEnthuellung / Modus-SongEnthuellung | Beamer | image-reveal / song-reveal | LED-Raster als Abdeckung bzw. Equalizer; Punkte-Leiter als „Downs“ |
| Modus-HinweisKaskade | Beamer | clue-cascade | Lösungstafel oben, Hinweise mit Punkten, wer wann eingeloggt hat |
| Modus-Zielsumme / Modus-KnappDaneben | Beamer | target-sum / near-miss | LED-Ziel, Spieler-Hände; Knapp daneben vom größten zum kleinsten Abstand |
| Modus-Grid3x3 / Modus-Lueckentext / Modus-ScrabbleLight | Beamer | grid / gap-text / letter-quiz | Grid auf dem Rasen (pro Feld genau die Punkte, kein Bonus); Lösung IN der Lücke; LED-Buchstaben „STADION“ |
| Ablauf-ThemenBrett | Beamer | Themen-Brett | LED-Tafel 5×3, nur wer am Zug ist antwortet |
| Ablauf-Finale / Ablauf-FinaleAufloesung | Beamer | Einsatz-Finale | „HAIL MARY“; Auflösung vom Letzten zum Ersten |
| Ablauf-Moderator | Laptop | Moderator | ruhige Marke Sylasphere, Hinweis „🏈 Design: Gameday“ |
| HandyFrage / HandyErgebnis | Handy | alle Auswählen-Modi | Helm-Kacheln 2×2, Knopf „Snap auf B“; Ergebnis „TOUCHDOWN +100“ |
| Handy-Schaetzen, -Wavelength, -Punktlandung, -Sortieren, -HigherLower, -Buzzer, -Texteingabe, -Grid, -Einsatz | Handy | wie bei Casino | gleiche Bedienung, Gameday-Look (Amber-Hauptknopf, Panel-Knöpfe) |

## Feste Regeln
- Beamer scrollt nie (1920×1080 und 1280×720): Bühne gleichmäßig skaliert.
- Namen nie verdeckt oder abgekürzt (umbrechen ist ok). Handy ab 360 px, Tippflächen ≥ 44 px.
- Antworten immer Buchstabe + Helmfarbe, nie Farbe allein.
- Animationen (Kickoff-Ball, Konfetti, LED-Blättern, Equalizer) mit ruhiger Variante bei `prefers-reduced-motion`.
- Design-Manifest `fest: true` (Spieler können es nicht abwählen).
