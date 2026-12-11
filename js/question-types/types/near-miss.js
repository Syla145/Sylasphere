(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  /*
   * Knapp daneben (v42) – mehrere Ziele, z. B. „Ich bin der 18. reichste Mann der Welt“.
   * Reihum (oder alle gleichzeitig) nennt jeder einen Namen; Abstand = |Wert des Namens − Ziel|.
   * Steht der Name in der Liste (Name; Rang; Bild), kommt der Wert automatisch, sonst trägt ihn der Moderator ein.
   * Kein Name doppelt. Am Ende zählt die Summe der Abstände: Platz 1 = 100 %, dann 70 / 50 / 30 %, Rest 10 %.
   */
  const mode = q => (q.mode === 'all' ? 'all' : 'turns');
  const distanceOf = (picks, q) => (q.targets || []).reduce((sum, t, r) => {
    const p = picks.find(x => x.round === r);
    return sum + (p && p.value != null ? Math.abs(Number(p.value) - Number(t.value)) : Infinity);
  }, 0);
  const Game = Kit.Picks(q => ({ rounds: (q.targets || []).length, mode: mode(q), distance: distanceOf }));
  const rowLabel = q => r => { const t = q.targets?.[r]; return t ? `${r + 1}. ${t.text || `Ziel ${Kit.fmtNumber(t.value)}`}` : `${r + 1}.`; };
  Game.panel = (q, game, h) => Kit.PicksUI.panel(q, game, h, { rowLabel: rowLabel(q), count: `${(q.targets || []).length} Ziele · ${mode(q) === 'all' ? 'alle gleichzeitig' : 'reihum'}` });

  function view(q, container, ctx) {
    const wrap = Kit.baseQuestion(q);
    const game = ctx.game ? Game.normalize(ctx.game) : null;
    const current = game?.phase === 'play' ? q.targets?.[game.round] : null;
    if (current) {
      const card = Kit.el('div', 'picks-target');
      card.append(Kit.el('span', 'eyebrow', `Ziel ${game.round + 1} von ${q.targets.length}`), Kit.el('strong', '', current.text || `Ziel: ${Kit.fmtNumber(current.value)}`));
      wrap.append(card);
    }
    const status = Kit.el('div'); status.innerHTML = Kit.PicksUI.status(game, ctx.players, ctx.reveal); wrap.append(...status.children); // v55: inkl. Reihenfolge
    if (ctx.role === 'player' || ctx.onInput) Kit.PicksUI.inputBox(wrap, q, game, ctx, mode(q), q.placeholder || 'Name eingeben …');
    const t = Kit.el('div');
    t.innerHTML = Kit.PicksUI.table(q, game, ctx.players, {
      hidden: Kit.PicksUI.valuesHidden(ctx),
      ...(ctx.reveal && game?.phase === 'done' ? { order: Kit.PicksUI.revealOrder(Game.placements(game, q)), winners: Game.placements(game, q).filter(p => p.winner && Number.isFinite(p.distance)).map(p => String(p.playerId)) } : {}), // v56: schlechtester zuerst, Gewinner zuletzt
      rowLabel: rowLabel(q),
      cellExtra: (pick, r) => (pick.value != null && q.targets?.[r] ? ` · <b>±${Kit.escapeHTML(Kit.fmtNumber(Math.abs(pick.value - q.targets[r].value)))}</b>` : ''),
      footer: { label: 'Abstand gesamt', cell: id => { const d = distanceOf(game.picks[id] || [], q); return Number.isFinite(d) ? `<strong>${Kit.escapeHTML(Kit.fmtNumber(d))}</strong>` : '<span class="picks-q">?</span>'; } }
    });
    if (t.firstElementChild) wrap.append(t.firstElementChild);
    if (!game) wrap.append(Kit.el('div', 'present-note', `🎯 ${q.targets.length} Ziele – wer insgesamt am nächsten dran ist, gewinnt`));
    container.replaceChildren(wrap);
  }

  window.SylasphereTypes.register({
    type: 'near-miss',
    // v53: Probelauf-Bot – nennt einen freien Namen aus der Liste (Trefferquote: einen passenden), nur wenn er dran ist
    botAnswer(q, bot) {
      const g = bot.game;
      if (!g || g.phase !== 'play' || !Kit.PicksUI.canInput(q, g, bot.me, mode(q))) return null;
      const used = new Set((g.used || []).map(String)); // Schlüssel „L<index>“ (Listen-Treffer) bzw. der bereinigte Text
      const free = (q.list || []).filter((e, i) => !used.has(`L${i}`) && !used.has(Kit.normalizeTerm(Kit.cleanTerm(e.name))));
      if (!free.length) return null; // Liste aufgebraucht – der Moderator überspringt den Zug (⏭), wie bei echten Spielern
      const goal = Number((q.targets || [])[Number(g.round) || 0]?.value); const score = e => Math.abs(Number(e.value) - goal);
      const pickE = Kit.Bot.hit(bot) ? free.slice().sort((a, b) => score(a) - score(b))[0] : Kit.Bot.pick(bot.rng, free);
      return { turn: g.turn, round: g.round, text: String(pickE.name), at: Date.now() };
    },
    label: 'Knapp daneben',
    icon: '🎯',
    help: {
      group: 'Show-Formate & Spiele',
      short: 'Nenne den Namen, der am nächsten am Ziel liegt – über mehrere Ziele zählt der Gesamtabstand.',
      steps: [
        'Es gibt mehrere Ziele, z. B. „Ich bin der 18. reichste Mensch der Welt“.',
        'Reihum nennt jeder einen Namen (Runde 2 in umgekehrter Reihenfolge) – jeder Name nur einmal pro Runde. Abstand = wie weit sein Wert (z. B. Rang 7) vom Ziel (18) weg ist: 11.',
        'Die Abstände aller Ziele werden zusammengezählt. Die Werte und Abstände siehst du erst bei der Auflösung.'
      ],
      scoring: 'Kleinster Gesamtabstand gewinnt: 1. Platz 100 %, dann 70 / 50 / 30 % der Punkte, alle weiteren 10 %.',
      moderator: 'Vorbereiten: Ziele mit Zahl eintragen (z. B. Rang 18) und optional eine Liste hochladen (Name; Rang; Bildlink) – dann kommen die Werte automatisch. Ohne Liste trägst du jeden Wert im Panel ein. Reihum oder alle gleichzeitig ist einstellbar.'
    },
    solutionLabel: 'Ergebnis',
    noTimer: true,
    scoresAllPlayers: true,
    game: Game,

    defaults: () => ({
      text: 'Wer ist es? Nenne die Person, die dem Rang am nächsten kommt!', mode: 'turns',
      targets: [{ text: 'Ich bin der 18. reichste Mensch der Welt', value: 18 }, { text: 'Ich bin der 5. reichste Mensch der Welt', value: 5 }, { text: 'Ich bin der 40. reichste Mensch der Welt', value: 40 }],
      list: [], placeholder: 'Name eingeben …'
    }),
    normalize(q) {
      q.timer = 0; // rundenbasiert, ohne gemeinsamen Timer
      q.mode = mode(q);
      q.dupScope = Kit.dupScope(q); // v55: Standard „innerhalb einer Runde“
      q.targets = (Array.isArray(q.targets) ? q.targets : []).map(t => ({ text: String(t?.text ?? '').slice(0, 160), value: Kit.numberOr(Kit.Table.number(t?.value), 0) })).slice(0, 12);
      q.list = (Array.isArray(q.list) ? q.list : []).map(e => ({ name: String(e?.name ?? '').trim().slice(0, 120), value: e?.value == null || e.value === '' ? null : Kit.Table.number(e.value), image: String(e?.image ?? '') })).filter(e => e.name).slice(0, 2000);
      q.placeholder = String(q.placeholder ?? 'Name eingeben …').slice(0, 60);
    },
    validate(q, report) {
      if (!q.targets.length) report.error('targets', 'Knapp daneben braucht mindestens ein Ziel.');
      if (q.list.some(e => e.value == null)) report.warn('list', 'In der Liste fehlen bei manchen Namen die Werte – die trägst du dann im Spiel ein.');
    },
    hideSolution(pq) { delete pq.list; }, // Werte der Liste erst über den Spielstand (nach dem Nennen)
    resolve(q, answers, options = {}) {
      const names = options.names || {};
      const game = Game.normalize(options.game);
      const players = Game.placements(game, q).map(p => Object.assign(p, { name: String(names[p.playerId] || 'Spieler'), info: Number.isFinite(p.distance) ? `Abstand ${Kit.fmtNumber(p.distance)}` : 'unvollständig' }));
      return { kind: 'picks', players, winners: players.filter(p => p.rank === 1 && Number.isFinite(p.distance)).map(p => p.playerId), winnerName: players.filter(p => p.rank === 1).map(p => p.name).join(' & ') };
    },
    score(q, answer, { base, result, playerId }) {
      const p = (result?.players || []).find(x => x.playerId === playerId);
      if (!p) return { points: 0, detail: 'Nicht am Spiel beteiligt' };
      return { points: Game.pointsFor(q, p, base), detail: `${p.rank}. Platz · ${p.info}` };
    },
    solutionText: (q, result) => (result?.winnerName ? `🏆 ${result.winnerName}` : `${(q.targets || []).length} Ziele`),
    moderatorSolution: q => ({ text: (q.targets || []).map(t => Kit.fmtNumber(t.value)).join(' · ') || '–', extra: `${q.list.length ? `${q.list.length} Namen in der Liste` : 'ohne Liste – Werte trägst du ein'} · ${q.mode === 'all' ? 'alle gleichzeitig' : 'reihum'}` }),
    answerLabel: (q, answer) => String(answer?.text || '–'),
    pointsLabel: q => `${q.points} P für Platz 1`,
    render: view,
    present: view,
    update: view,

    editor(q, ui, box) {
      const { div, input, button, labelField } = ui;
      const modeSel = document.createElement('select'); modeSel.className = 'select';
      modeSel.innerHTML = '<option value="turns">Reihum – nacheinander (Runde 2 umgekehrt)</option><option value="all">Alle gleichzeitig – wer zuerst nennt, hat den Namen</option>';
      modeSel.value = q.mode; modeSel.addEventListener('change', e => { q.mode = e.target.value; ui.queueSave(); });
      const ph = input('text', q.placeholder, 'input'); ph.addEventListener('input', e => { q.placeholder = e.target.value; ui.queueSave(); });
      const g = div('dynamic-grid'); g.append(labelField('Ablauf', modeSel), labelField('Hinweis im Eingabefeld', ph)); g.append(Kit.PicksUI.dupField(q, ui)); box.append(g); // v55
      const tBox = div('picks-targets-editor');
      const draw = () => {
        tBox.replaceChildren(div('field-label', 'Ziele (Text für alle + Zahl, z. B. Rang)'));
        q.targets.forEach((t, i) => {
          const row = div('picks-target-row');
          const text = input('text', t.text, 'input'); text.placeholder = `Ziel ${i + 1}, z. B. „Ich bin der 18. reichste Mensch der Welt“`;
          text.addEventListener('input', e => { t.text = e.target.value; ui.queueSave(); });
          const val = input('text', String(t.value ?? ''), 'input'); val.inputMode = 'decimal'; val.placeholder = 'Zahl';
          val.addEventListener('input', e => { t.value = Kit.numberOr(Kit.Table.number(e.target.value), 0); ui.queueSave(); });
          const del = button('✕', 'icon-btn', () => { q.targets.splice(i, 1); draw(); ui.queueSave(); }); del.setAttribute('aria-label', `Ziel ${i + 1} löschen`);
          row.append(text, val, del); tBox.append(row);
        });
        if (q.targets.length < 12) tBox.append(button('＋ Ziel', 'btn btn--small', () => { q.targets.push({ text: '', value: 0 }); draw(); ui.queueSave(); }));
      };
      draw(); box.append(tBox);
      const listInfo = div('field-hint');
      const showList = () => { listInfo.textContent = q.list.length ? `📋 ${q.list.length} Namen in der Liste (z. B. ${q.list.slice(0, 3).map(e => `${e.name} = ${Kit.fmtNumber(e.value)}`).join(', ')})` : 'Keine Liste – du trägst die Werte im Spiel selbst ein.'; };
      box.append(Kit.Table.importer(ui, { title: 'Liste (optional): Name; Rang/Wert; Bildlink', valueLabel: 'Rang', onRows: rows => { q.list = rows; showList(); ui.queueSave(); } }), listInfo,
        button('Liste leeren', 'btn btn--small btn--ghost', () => { q.list = []; showList(); ui.queueSave(); }));
      showList();
    }
  });
})();
