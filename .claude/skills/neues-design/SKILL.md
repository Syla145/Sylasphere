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
4. **Szenen:** `SylasphereDesigns.registerScene(id, typ, { beamer, phone, live, reveal })` und `registerScreen(id, name, fn)` (Bildschirme `lobby`, `round-intro`, `player-bar`, `standings`, `ceremony`, `phone-result`, `show-board`, `final-wager`, `final-reveal`). Modelle ohne DOM, damit Node-Tests sie prüfen können.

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
