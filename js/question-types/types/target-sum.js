(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  /*
   * Zielsumme (v42) – z. B. „Nenne 3 Spieler, die zusammen 120 Mio. € Marktwert haben“.
   * Reihum nennt jeder N-mal einen Namen (kein Name doppelt), jeder baut seine eigene Summe.
   * Wert aus der Liste (Name; Wert; Bild) oder vom Moderator. Wer am Ende am nächsten an der Zielsumme ist, gewinnt
   * (drüber und drunter zählen gleich): Platz 1 = 100 %, dann 70 / 50 / 30 %, Rest 10 %.
   */
  const sumOf = picks => picks.reduce((s, p) => (s == null || p.value == null ? null : s + Number(p.value)), 0);
  const distanceOf = (picks, q) => { const s = sumOf(picks); return s == null || picks.length < q.picks ? Infinity : Math.abs(s - Number(q.target)); };
  const Game = Kit.Picks(q => ({ rounds: q.picks, mode: 'turns', distance: distanceOf }));
  const unit = q => (q.unit ? ` ${q.unit}` : '');
  const rowLabel = r => `${r + 1}. Nennung`;
  Game.panel = (q, game, h) => Kit.PicksUI.panel(q, game, h, { rowLabel, count: `je ${q.picks} Nennungen · Ziel ${Kit.fmtNumber(q.target)}${unit(q)}` });

  function view(q, container, ctx) {
    const wrap = Kit.baseQuestion(q);
    const game = ctx.game ? Game.normalize(ctx.game) : null;
    const card = Kit.el('div', 'picks-target');
    card.append(Kit.el('span', 'eyebrow', 'Zielsumme'), Kit.el('strong', '', `${Kit.fmtNumber(q.target)}${unit(q)}`));
    wrap.append(card);
    const status = Kit.el('div'); status.innerHTML = Kit.PicksUI.status(game, ctx.players, ctx.reveal); wrap.append(...status.children); // v55: inkl. Reihenfolge
    if (ctx.role === 'player' || ctx.onInput) Kit.PicksUI.inputBox(wrap, q, game, ctx, 'turns', q.placeholder || 'Name eingeben …');
    const t = Kit.el('div');
    t.innerHTML = Kit.PicksUI.table(q, game, ctx.players, {
      hidden: Kit.PicksUI.valuesHidden(ctx),
      ...(ctx.reveal && game?.phase === 'done' ? { order: Kit.PicksUI.revealOrder(Game.placements(game, q)), winners: Game.placements(game, q).filter(p => p.winner && Number.isFinite(p.distance)).map(p => String(p.playerId)) } : {}), // v56: schlechtester zuerst, Gewinner zuletzt
      rowLabel,
      footer: { label: 'Summe', cell: id => { const picks = game.picks[id] || []; const s = sumOf(picks); return s == null || !picks.length ? '<span class="picks-q">?</span>' : `<strong>${Kit.escapeHTML(Kit.fmtNumber(s))}${Kit.escapeHTML(unit(q))}</strong>${picks.length >= q.picks ? `<small>±${Kit.escapeHTML(Kit.fmtNumber(Math.abs(s - q.target)))}</small>` : ''}`; } }
    });
    if (t.firstElementChild) wrap.append(t.firstElementChild);
    if (!game) wrap.append(Kit.el('div', 'present-note', `➕ Jeder nennt ${q.picks}× – wer am nächsten an ${Kit.fmtNumber(q.target)}${unit(q)} kommt, gewinnt`));
    container.replaceChildren(wrap);
  }

  window.SylasphereTypes.register({
    type: 'target-sum',
    // v53: Probelauf-Bot – nennt einen freien Namen aus der Liste (Trefferquote: einen passenden), nur wenn er dran ist
    botAnswer(q, bot) {
      const g = bot.game;
      if (!g || g.phase !== 'play' || !Kit.PicksUI.canInput(q, g, bot.me, 'turns')) return null;
      const used = new Set((g.used || []).map(String)); // Schlüssel „L<index>“ (Listen-Treffer) bzw. der bereinigte Text
      const free = (q.list || []).filter((e, i) => !used.has(`L${i}`) && !used.has(Kit.normalizeTerm(Kit.cleanTerm(e.name))));
      if (!free.length) return null; // Liste aufgebraucht – der Moderator überspringt den Zug (⏭), wie bei echten Spielern
      const have = (g.picks?.[bot.me] || []).reduce((s, p) => s + (Number(p.value) || 0), 0); const left = Number(q.target) - have; const score = e => (Number(e.value) > left ? 1e9 : left - Number(e.value));
      const pickE = Kit.Bot.hit(bot) ? free.slice().sort((a, b) => score(a) - score(b))[0] : Kit.Bot.pick(bot.rng, free);
      return { turn: g.turn, round: g.round, text: String(pickE.name), at: Date.now() };
    },
    label: 'Zielsumme',
    icon: '➕',
    help: {
      group: 'Show-Formate & Spiele',
      short: 'Nenne reihum Namen, deren Werte zusammen möglichst genau die Zielsumme ergeben.',
      steps: [
        'Es gibt eine Zielsumme, z. B. 120 Mio. € Marktwert.',
        'Reihum nennt jeder einen Namen (Runde 2 in umgekehrter Reihenfolge) – jeder Name nur einmal pro Runde. Jeder baut seine eigene Summe aus mehreren Nennungen.',
        'Am Ende zählt, wie weit deine Summe vom Ziel weg ist – drüber und drunter zählen gleich. Werte und Summen siehst du erst bei der Auflösung.'
      ],
      scoring: 'Am nächsten dran gewinnt: 1. Platz 100 %, dann 70 / 50 / 30 % der Punkte, alle weiteren 10 %.',
      moderator: 'Vorbereiten: Zielsumme, Einheit und Anzahl Nennungen festlegen, optional eine Liste hochladen (Name; Wert; Bildlink) – dann kommen die Werte automatisch. Sonst schlägst du nach und trägst sie im Panel ein.'
    },
    solutionLabel: 'Ergebnis',
    noTimer: true,
    scoresAllPlayers: true,
    game: Game,

    defaults: () => ({ text: 'Nenne Spieler, die zusammen möglichst genau diesen Marktwert haben!', target: 120, unit: 'Mio. €', picks: 3, list: [], placeholder: 'Spieler nennen …' }),
    normalize(q) {
      q.timer = 0; // rundenbasiert, ohne gemeinsamen Timer
      q.target = Kit.numberOr(Kit.Table.number(q.target), 100);
      q.unit = String(q.unit ?? '').slice(0, 20);
      q.picks = Kit.clamp(Math.round(Kit.numberOr(q.picks, 3)), 1, 10);
      q.list = (Array.isArray(q.list) ? q.list : []).map(e => ({ name: String(e?.name ?? '').trim().slice(0, 120), value: e?.value == null || e.value === '' ? null : Kit.Table.number(e.value), image: String(e?.image ?? '') })).filter(e => e.name).slice(0, 2000);
      q.placeholder = String(q.placeholder ?? 'Name eingeben …').slice(0, 60);
      q.dupScope = Kit.dupScope(q); // v55: Standard „innerhalb einer Runde“
    },
    validate(q, report) {
      if (q.list.some(e => e.value == null)) report.warn('list', 'In der Liste fehlen bei manchen Namen die Werte – die trägst du dann im Spiel ein.');
    },
    hideSolution(pq) { delete pq.list; },
    resolve(q, answers, options = {}) {
      const names = options.names || {};
      const game = Game.normalize(options.game);
      const players = Game.placements(game, q).map(p => { const s = sumOf(game?.picks?.[p.playerId] || []); return Object.assign(p, { name: String(names[p.playerId] || 'Spieler'), info: Number.isFinite(p.distance) ? `Summe ${Kit.fmtNumber(s)}${unit(q)} · ±${Kit.fmtNumber(p.distance)}` : 'unvollständig' }); });
      return { kind: 'picks', players, winners: players.filter(p => p.rank === 1 && Number.isFinite(p.distance)).map(p => p.playerId), winnerName: players.filter(p => p.rank === 1).map(p => p.name).join(' & ') };
    },
    score(q, answer, { base, result, playerId }) {
      const p = (result?.players || []).find(x => x.playerId === playerId);
      if (!p) return { points: 0, detail: 'Nicht am Spiel beteiligt' };
      return { points: Game.pointsFor(q, p, base), detail: `${p.rank}. Platz · ${p.info}` };
    },
    solutionText: (q, result) => (result?.winnerName ? `🏆 ${result.winnerName}` : `Ziel ${Kit.fmtNumber(q.target)}${unit(q)}`),
    moderatorSolution: q => ({ text: `Ziel ${Kit.fmtNumber(q.target)}${unit(q)}`, extra: `${q.picks} Nennungen je Spieler · ${q.list.length ? `${q.list.length} Namen in der Liste` : 'ohne Liste – Werte trägst du ein'}` }),
    answerLabel: (q, answer) => String(answer?.text || '–'),
    pointsLabel: q => `${q.points} P für Platz 1`,
    render: view,
    present: view,
    update: view,

    editor(q, ui, box) {
      const { div, input, button, labelField } = ui;
      const target = input('text', String(q.target), 'input'); target.inputMode = 'decimal';
      target.addEventListener('input', e => { q.target = Kit.numberOr(Kit.Table.number(e.target.value), 0); ui.queueSave(); });
      const un = input('text', q.unit, 'input'); un.maxLength = 20; un.placeholder = 'z. B. Mio. €';
      un.addEventListener('input', e => { q.unit = e.target.value; ui.queueSave(); });
      const n = input('number', q.picks, 'input'); n.min = '1'; n.max = '10';
      n.addEventListener('input', e => { q.picks = Kit.clamp(Math.round(Number(e.target.value) || 3), 1, 10); ui.queueSave(); });
      const ph = input('text', q.placeholder, 'input'); ph.addEventListener('input', e => { q.placeholder = e.target.value; ui.queueSave(); });
      const g = div('dynamic-grid'); g.append(labelField('Zielsumme', target), labelField('Einheit', un), labelField('Nennungen je Spieler (N)', n), labelField('Hinweis im Eingabefeld', ph), Kit.PicksUI.dupField(q, ui)); // v55
      box.append(g, div('editor-help', 'Reihum nennt jeder Spieler einen Namen, bis jeder N Namen hat – Runde 2 in umgekehrter Reihenfolge, dann wieder wie Runde 1. Kein Name doppelt (je nach Einstellung innerhalb einer Runde oder im ganzen Spiel). Am nächsten an der Zielsumme gewinnt – drüber oder drunter ist egal.'));
      const listInfo = div('field-hint');
      const showList = () => { listInfo.textContent = q.list.length ? `📋 ${q.list.length} Namen in der Liste (z. B. ${q.list.slice(0, 3).map(e => `${e.name} = ${Kit.fmtNumber(e.value)}`).join(', ')})` : 'Keine Liste – du trägst die Werte im Spiel selbst ein.'; };
      box.append(Kit.Table.importer(ui, { title: 'Liste (optional): Name; Wert; Bildlink', valueLabel: 'Wert', onRows: rows => { q.list = rows; showList(); ui.queueSave(); } }), listInfo,
        button('Liste leeren', 'btn btn--small btn--ghost', () => { q.list = []; showList(); ui.queueSave(); }));
      showList();
    }
  });
})();
