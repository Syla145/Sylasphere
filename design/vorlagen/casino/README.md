# Sylasphere – Design-Vorlagen Casino (Stand 10.12.2026)

Quelle: Claude-Design-Canvas „Sylasphere Entwürfe – Casino“ (von Josef freigegeben).
Diese Dateien sind die **verbindliche Vorlage** für die Umsetzung. Inhalte (Namen, Fragen, Punkte) sind Beispieldaten.

- `bilder/` – Screenshot (WebP) jedes Artboards (Beamer 1920×1080, Handy 390×844, Moderator 1440×900)
- `html/` – derselbe Entwurf als statisches HTML (Inline-Styles = exakte Maße/Farben, Schriften in `html/assets/`)
- `tokens-casino.json`, `tokens-sylasphere.json` – Design-Tokens der beiden Design-Systeme

## Zuordnung Artboard → Spielmodus (Typ-Datei in js/question-types/types/)

| Artboard | Ansicht | Modus / Ablauf |
|---|---|---|
| Main | Beamer | Lobby (Spieltisch, Raumcode als Neonschild, QR) |
| RundenIntro | Beamer | Runden-Intro (Spielautomat) |
| FrageMC / AufloesungMC | Beamer | multiple-choice (Frage / Auflösung mit Chipstapeln) |
| Buzzer | Beamer | buzzer |
| Schaetzfrage | Beamer | estimate (Auflösung, halbes Glücksrad) |
| Zwischenstand | Beamer | Zwischenstand nach jeder Runde (Chip-Türme) |
| Siegerehrung | Beamer | Spielende (Jackpot, Podest, Auszeichnungen) |
| Leiste12 | Beamer | Spielerleiste ab 7 Spielern (2 Zeilen; ab 13: Top 11 + „+n weitere“) |
| Modus-Bilderquiz | Beamer | image-quiz |
| Modus-AudioQuiz | Beamer | audio-quiz (Roulettekessel dreht nur während Audio läuft, Kugel bleibt am Ende liegen) |
| Modus-Dilemma | Beamer | consensus („Dilemma“, Auflösung; Gleichstand = niemand bekommt Punkte) |
| Modus-WahrFalsch | Beamer | true-false (Rot/Schwarz-Wettfeld) |
| Modus-PublikumsDuell | Beamer | survey (Anzeigetafel) |
| Modus-Wavelength | Beamer | wavelength (halber Roulettekessel rot/schwarz, ohne Zahlen, ohne Grün) |
| Modus-Punktlandung | Beamer | pinpoint |
| Modus-Hotspot | Beamer | hotspot |
| Modus-HigherLower | Beamer | higher-lower |
| Modus-Sortierquiz | Beamer | sort |
| Modus-Einordnen | Beamer | ranking („Einordnen“) |
| Modus-Zuordnen | Beamer | matching |
| Modus-Zeitduell | Beamer | time-duel (links „Am Zug“ + Uhr, Mitte Bild, rechts „Als Nächstes“ + Restzeit – funktioniert für beliebig viele Spieler) |
| Modus-FightList | Beamer | fight-list |
| Modus-BildEnthuellung | Beamer | image-reveal (Rubbellos) |
| Modus-SongEnthuellung | Beamer | song-reveal (Roulettekessel wie Audio-Quiz) |
| Modus-HinweisKaskade | Beamer | clue-cascade |
| Modus-Zielsumme | Beamer | target-sum (Blackjack-Hände) |
| Modus-KnappDaneben | Beamer | near-miss |
| Modus-Grid3x3 | Beamer | grid (Bingo-Schein) |
| Modus-Lueckentext | Beamer | gap-text |
| Modus-ScrabbleLight | Beamer | letter-quiz |
| Ablauf-ThemenBrett | Beamer | Themen-Brett |
| Ablauf-Finale / Ablauf-FinaleAufloesung | Beamer | Einsatz-Finale (Setzen / Auflösung vom Letzten zum Ersten) |
| Ablauf-Moderator | Laptop | Moderator-Ansicht (ruhige Marke Sylasphere, nur Casino-Hinweis) |
| HandyFrage / HandyErgebnis | Handy | Antwort auswählen / Ergebnis – gilt für alle Auswählen-Modi |
| Handy-Schaetzen | Handy | estimate |
| Handy-Wavelength | Handy | wavelength |
| Handy-Punktlandung | Handy | pinpoint (hotspot: nur antippen) |
| Handy-Sortieren | Handy | sort, ranking, matching |
| Handy-HigherLower | Handy | higher-lower |
| Handy-Buzzer | Handy | buzzer |
| Handy-Texteingabe | Handy | image-reveal, song-reveal, clue-cascade, gap-text, fight-list, letter-quiz, near-miss, target-sum |
| Handy-Grid | Handy | grid |
| Handy-Einsatz | Handy | Einsatz-Finale |
| StartHandy / Bibliothek | Handy / Desktop | Marke Sylasphere (ruhig, Iris-Violett, Sprechblasen-Logo) |

## Feste Regeln
- Beamer scrollt nie (1920×1080 und 1280×720): die Bühne wird **gleichmäßig skaliert**, nichts bricht anders um.
- Namen werden nie verdeckt oder abgeschnitten (umbrechen ist ok). Handy ab 360 px, Tippflächen ≥ 44 px.
- Antworten A–D = ♠ ♥ ♦ ♣ (Buchstabe + Farbe + Symbol, nie Farbe allein).
- Bewegung: alle Animationen (Rad, Lauflichter, Neon-Flackern, Karten-Flip) haben eine ruhige Variante bei `prefers-reduced-motion`.
- Keine fremden Logos, Figuren, Schriften oder Sounds. Schriften: Cinzel, Teko, Geist (OFL).
