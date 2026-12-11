# Spielmodi (im Code: Fragetypen)

In der Oberfläche heißen sie **Spielmodi**, im Code `type` / Fragetyp. Jeder Spielmodus ist ein eigenes Modul in `types/`. Das Modul enthält **alles**, was dazu gehört:
Anzeige, Editor-Felder, Prüfung, Punktewertung, Lösungstext, Statistik, was online vor den Spielern versteckt wird – und seit v35 die **Erklärung** (`help`).

```
js/question-types/
├── registry.js      ← Liste aller Typen (TYPE_FILES) + Laden
├── kit.js           ← gemeinsame Bausteine (Antwort-Kacheln, Options-Editor, Statistik …)
├── renderers.js     ← Verteiler: ruft render() des passenden Moduls auf
└── types/
    ├── multiple-choice.js
    ├── estimate.js
    └── …
```

## Neuen Spielmodus hinzufügen

1. Datei `types/<typ>.js` anlegen (Vorlage unten). Der Dateiname muss dem `type` entsprechen.
2. In `registry.js` den Namen in `TYPE_FILES` eintragen.

Fertig. Editor-Auswahl, Moderator, Spieler, Zuschauer, Prüfung, Punkte und Online-Modus nutzen den neuen Typ automatisch.
`tests/v14-type-modules.js` prüft neue Module mit: Die Startwerte aus `defaults()` müssen eine gültige Frage ergeben, und online dürfen keine Lösungsfelder bei den Spielern ankommen.

## Vorlage

```js
(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  window.SylasphereTypes.register({
    type: 'ja-nein',                    // = Dateiname (types/ja-nein.js)
    label: 'Ja oder nein',              // Anzeige in Editor und Frage
    icon: '✓',
    // v35: Erklärung – eine Textquelle für Neu-Karte (Beamer/Handy), „?“, Editor „Mehr erfahren“ und spielmodi.html.
    // description ergibt sich daraus (help.short).
    help: {
      group: 'Wissen',                  // Wissen · Schätzen · Musik & Audio · Bild · Show-Formate & Spiele
      short: 'Ja oder nein – was stimmt?',               // 1 Satz für Spieler
      steps: ['Lies die Frage.', 'Tippe auf „Ja“ oder „Nein“.'], // 2–3 Schritte „So geht's“
      scoring: 'Richtig = volle Punkte, falsch = 0.',    // wie gewertet wird
      moderator: 'Wofür geeignet, was vorbereiten, Tipps und Stolperfallen.'
    },
    solutionLabel: 'Lösung',            // optional, z. B. 'Top-Antwort'

    // Startwerte für eine neue Frage im Editor
    defaults: () => ({ correctAnswer: true }),

    // Eingelesene Daten aufräumen (Pflichtfelder, alte Feldnamen …)
    normalize(q) { q.correctAnswer = q.correctAnswer === true || q.correctAnswer === 'true'; },

    // Fehler/Hinweise für „Quiz prüfen“
    validate(q, report) { if (typeof q.correctAnswer !== 'boolean') report.error('correctAnswer', 'Lösung fehlt.'); },

    // Punkte ohne Runden-Multiplikator (den rechnet der Kern drauf). base = Punkte der Frage, playerId = Spieler, result = Ergebnis aus resolve()
    score(q, answer, { base }) {
      const hit = answer === q.correctAnswer;
      return { points: hit ? base : 0, detail: hit ? 'Richtig' : 'Falsch' };
    },

    solutionText: q => (q.correctAnswer ? 'Ja' : 'Nein'),
    answerLabel: (q, answer) => (answer === true ? 'Ja' : answer === false ? 'Nein' : '–'),

    // Anzeige für Spieler, Moderator und Zuschauer
    // ctx: { currentAnswer, readOnly, reveal, result, onAnswer(value), playerId }
    render(q, container, ctx) {
      const wrap = Kit.baseQuestion(q);
      const grid = Kit.el('div', 'answer-grid');
      [[true, 'Ja'], [false, 'Nein']].forEach(([value, text]) => {
        const button = Kit.el('button', 'answer-btn', text);
        button.type = 'button';
        button.disabled = Boolean(ctx.readOnly);
        button.classList.toggle('is-selected', ctx.currentAnswer === value);
        if (ctx.reveal && value === q.correctAnswer) button.classList.add('is-correct');
        button.addEventListener('click', () => {
          grid.querySelectorAll('.answer-btn').forEach(b => b.classList.toggle('is-selected', b === button));
          ctx.onAnswer(value);
        });
        grid.append(button);
      });
      wrap.append(grid);
      container.replaceChildren(wrap);
    },

    // Eingabefelder im Editor. ui: { div, input, button, labelField, queueSave, structuralChange, nonNegative }
    editor(q, ui, box) {
      const select = document.createElement('select'); select.className = 'select';
      select.innerHTML = '<option value="true">Ja</option><option value="false">Nein</option>';
      select.value = String(q.correctAnswer);
      select.addEventListener('change', e => { q.correctAnswer = e.target.value === 'true'; ui.queueSave(); });
      box.append(ui.labelField('Richtige Antwort', select));
    }
  });
})();
```

## Optionale Felder

| Feld | Wofür |
| --- | --- |
| `hideSolution(publicQuestion)` | Zusätzliche Felder vor den Spielern verstecken. `correctAnswer`, `correctAnswers`, `correctOrder`, `solution` und `tolerance` versteckt der Kern immer automatisch. |
| `stats: { aggregate(q, records, result), render(stats, q) }` | Statistik für die Zuschaueransicht. Auswahl-Typen nutzen `Kit.choiceStats`. |
| `resolve(q, answers)` | Ergebnis, das erst mit allen Antworten feststeht (Beispiel: `consensus.js`). Es wird an `score()` als `result` übergeben. |
| `moderatorSolution(q, result)` | Eigener Text `{ text, extra }` für die Lösungsbox des Moderators. |
| `moderatorAlwaysReveal: true` | Der Moderator sieht die Frage immer aufgelöst (Beispiel: Hotspot-Zielbereich). |
| `noTimer: true` | Die Frage läuft ohne Timer. |
| `review: 'manual'` | Der Moderator prüft jede Antwort per ✓/✗ (Beispiel: `gap-text.js`). Die Entscheidungen kommen über `resolve(q, answers, { verdicts })` an und werden in `score()` über `result.verdicts[playerId]` gelesen. |
| `autoCheck(q, answer)` | Vorschlag für die Moderator-Prüfung: `true`, `false` oder `null` (unklar). |
| `publishAnswers: true` | Nach der Auflösung sehen alle Spieler und Zuschauer die Antworten der anderen. |
| `reviewParts(q)` | Getrennte Prüfung mehrerer Teile, z. B. `[{ key: 'title', label: 'Titel' }, { key: 'artist', label: 'Interpret' }]`. Die Entscheidung kommt dann als Objekt `verdicts[playerId] = { title: true, artist: false }`. |
| `stages(q)` | Stufen-Frage: `[{ duration, percent }]`. Der Moderator schaltet die Stufen weiter, die Antwort bekommt automatisch `answer.stage` (Beispiel: `song-reveal.js`). |
| `stageFlow: 'step'` | v37: „Nächster Schritt“/Leertaste deckt die nächste Stufe auf, Handy-Knopf „Einloggen bei Stufe n (= x Punkte)“ (Beispiel: `clue-cascade.js`, `image-reveal.js`; gemeinsame Logik `Kit.Stages`). |
| `stageReveal(q, stage)` | v37: Was bei Stufe n für alle sichtbar ist (darf ein Promise sein). Das Moderator-Gerät veröffentlicht es als `ctx.stageReveal`; alles andere mit `hideSolution` aus der Spieler-Frage entfernen. |
| `lockOnSubmit: true` | Antwort kann nach dem Abschicken nicht mehr geändert werden (online von den Firebase-Regeln geprüft). |
| `mediaClip(q, media)` / `revealMedia: true` | Was bei einem Abspiel-Befehl auf allen Geräten läuft: `{ url, offset, duration, fade }`; mit `revealMedia` automatisch beim Auflösen. |
| `update(q, container, ctx)` | Anzeige aktualisieren ohne Neuzeichnen (z. B. neue Stufe), damit Eingabefelder den Fokus behalten. |
| `interaction: 'buzzer'` | Sonderablauf „erster gewinnt“ (nur der Buzzer). |
| `game: { start, tick, … }` | Mini-Spiel mit eigenem Spielstand (`state.game`), den das Moderator-Gerät führt und über `engine.setGame()` an alle verteilt (Beispiel: `time-duel.js`). `render` bekommt `ctx.game`, `ctx.players`, `ctx.role`. |
| `scoresAllPlayers: true` | Punkte für alle Spieler, auch ohne eigene Antwort (z. B. nach Platzierung). |
| `present(q, container, ctx)` | v32: Präsentation für Beamer und Moderator-Mitte – ohne Eingabefelder. `ctx`: `{ reveal, result, stage, players, answers, role }`. Ohne `present` wird `render` schreibgeschützt genutzt. |
| `presentLive: true` | Präsentation bei jeder neuen Antwort neu zeichnen (Song-Enthüllung: Avatar an der Stufe). |
| `presentShowsSolution: true` | Die Präsentation zeigt die Lösung selbst – der Beamer blendet keinen zweiten Lösungskasten ein. |
| `mark(q, answer)` | Kleiner Wert pro Antwort für die Auflösung (Schätzwert, Klickpunkt). Landet in `result.entries[].mark`; der Beamer zeigt die Tipps dann als Avatare. |
| `botAnswer(q, bot)` | v53: Bot-Verhalten im Probelauf. `bot = { rng, skill (0…1), me, players, game, stage, state }`. Gibt die Antwort zurück, wie ein Handy sie abschicken würde (`engine.submitAnswer`), oder `null` (nicht dran / noch warten). Helfer: `Kit.Bot` (`hit`, `choice`, `text`, `swapSome`, `noise`, `wantsStage` …). Ohne `botAnswer` geben Bots nichts ab und der Probelauf zeigt einen Hinweis. |
| `judge(q, answer, { result, playerId })` | v34: Nur richtig (`true`) oder falsch (`false`), ohne Teilpunkte. Nur Typen mit `judge` dürfen ins Themen-Brett und ins Einsatz-Finale (`Quiz.BOARD_TYPES`: Multiple Choice, Schätzfrage, Song-Enthüllung). |
