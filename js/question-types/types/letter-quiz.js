(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  /*
   * ScrabbleLight (v42) – ein Wort (z. B. PROST), jeder Buchstabe steht für einen Begriff zum Thema (Bayern:
   * P = Passau, R = Regensburg …). Reihum wählt, wer dran ist, einen offenen Buchstaben und rät das Wort dazu.
   * Das System schlägt vor (Tippfehler erlaubt), der Moderator bestätigt ✓/✗. Richtig = Punkte + Buchstabe gelöst,
   * falsch = der Nächste ist dran. Ende: alle Buchstaben gelöst oder Rundenlimit erreicht – dann deckt der Moderator auf.
   * Punkte: „Punkte“ der Frage = Punkte je gelöstem Buchstaben.
   */
  const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const list = v => (Array.isArray(v) ? v : []);
  const solutionsOf = l => [l.solution, ...list(l.aliases)].filter(Boolean);

  // ---------------------------------------------------------------- Spiellogik (ohne DOM)
  function normalizeGame(game) {
    if (!game || typeof game !== 'object') return null;
    const g = JSON.parse(JSON.stringify(game));
    g.order = list(g.order).map(String);
    g.solved = g.solved && typeof g.solved === 'object' ? g.solved : {};
    g.log = list(g.log).slice(-8);
    g.turn = num(g.turn, 1); g.round = num(g.round, 1); g.seq = num(g.seq, 1);
    g.pending = g.pending || null;
    g.words = g.words ? list(g.words) : null;
    return g;
  }
  const bump = g => { g.seq = (g.seq || 0) + 1; return g; };
  const openIndexes = (q, g) => list(q.letters).map((_, i) => i).filter(i => !g.solved[i]);
  function start(q, playerIds, now = Date.now(), rand = Math.random) {
    const order = playerIds.map(String);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const ok = order.length && list(q.letters).length;
    return { kind: 'letters', questionId: String(q.id || ''), phase: ok ? 'play' : 'done', order, active: ok ? order[0] : '', turn: 1, round: 1, solved: {}, pending: null, log: [], words: ok ? null : list(q.letters).map(l => l.solution), startedAt: now, seq: 1 };
  }
  function finish(g, q, reason) {
    g.phase = 'done'; g.active = ''; g.pending = null; g.endReason = reason;
    g.words = list(q.letters).map(l => l.solution); // jetzt für alle aufdecken
    return bump(g);
  }
  function nextPlayer(g, q) {
    if (!openIndexes(q, g).length) return finish(g, q, 'solved');
    const i = g.order.indexOf(g.active);
    const next = (i + 1) % g.order.length;
    if (next === 0) {
      g.round += 1;
      if (q.maxRounds > 0 && g.round > q.maxRounds) return finish(g, q, 'rounds');
    }
    g.active = g.order[next]; g.phase = 'play'; g.turn += 1; g.pending = null;
    return bump(g);
  }
  /** Spieler, der dran ist: { turn, index, text } → wartet auf ✓/✗ des Moderators */
  function input(inputGame, q, playerId, answer, now = Date.now()) {
    const g = normalizeGame(inputGame);
    if (!g || g.phase !== 'play' || g.active !== String(playerId) || !answer || num(answer.turn, -1) !== g.turn) return inputGame;
    const index = Math.round(num(answer.index, -1));
    const text = String(answer.text || '').trim().slice(0, 80);
    if (!text || !list(q.letters)[index] || g.solved[index]) return inputGame;
    const m = Kit.matchTerm(text, solutionsOf(q.letters[index]));
    g.pending = { by: g.active, index, text, suggest: m.kind, at: now };
    g.phase = 'judge'; g.turn += 1;
    return bump(g);
  }
  /** Moderator: judge:1 / judge:0 · skip · stop */
  function act(inputGame, q, action, now = Date.now()) {
    const g = normalizeGame(inputGame);
    if (!g) return inputGame;
    if (/^judge:[01]$/.test(action) && g.phase === 'judge' && g.pending) {
      const right = action === 'judge:1';
      const p = g.pending;
      g.log.push({ by: p.by, index: p.index, text: p.text, right });
      if (right) g.solved[p.index] = { by: p.by, word: q.letters[p.index].solution, said: p.text };
      g.pending = null;
      return nextPlayer(g, q);
    }
    if (action === 'skip' && (g.phase === 'play' || g.phase === 'judge')) { g.pending = null; return nextPlayer(g, q); }
    if (action === 'stop' && g.phase !== 'done') return finish(g, q, 'stopped');
    return inputGame;
  }
  const tick = inputGame => inputGame;
  const isOver = game => Boolean(game && game.phase === 'done');
  const solvedBy = (g, id) => Object.values(g?.solved || {}).filter(s => s.by === id).length;
  function placements(inputGame) {
    const g = normalizeGame(inputGame);
    if (!g) return [];
    const rows = g.order.map(id => ({ playerId: id, correct: solvedBy(g, id) }));
    return rows.map(r => Object.assign(r, { rank: 1 + rows.filter(o => o.correct > r.correct).length, info: `${r.correct} ${r.correct === 1 ? 'Buchstabe' : 'Buchstaben'}` }))
      .map(r => Object.assign(r, { winner: r.rank === 1 && r.correct > 0 })).sort((a, b) => a.rank - b.rank);
  }
  const pointsFor = (q, place, base) => (place ? Math.round(place.correct * base) : 0);
  /** Demo: Bot rät einen offenen Buchstaben (meist falsch), die Demo bestätigt den Vorschlag */
  function demoMove(game, q, botId, now = Date.now()) {
    const g = normalizeGame(game);
    const open = openIndexes(q, g);
    if (!open.length || g.phase !== 'play') return game;
    const i = open[open.length - 1];
    return input(game, q, botId, { turn: g.turn, index: i, text: Math.random() < 0.35 ? q.letters[i].solution : 'Keine Ahnung' }, now);
  }
  function demoAssist(game, q) {
    const g = normalizeGame(game);
    if (g?.phase !== 'judge' || !g.pending) return game;
    return act(game, q, g.pending.suggest === 'none' ? 'judge:0' : 'judge:1');
  }

  // ---------------------------------------------------------------- Anzeige
  const esc = v => Kit.escapeHTML(v);
  function tilesHTML(q, g, players, { selectable = false, selected = -1 } = {}) {
    const words = g?.words;
    return `<div class="letters-row" role="${selectable ? 'radiogroup' : 'list'}">${list(q.letters).map((l, i) => {
      const s = g?.solved?.[i];
      const word = s ? s.word : words ? words[i] : '';
      const who = s ? Kit.playerOf(players, s.by) : null;
      const open = !s && selectable;
      const tag = open ? 'button' : 'div';
      return `<${tag} ${open ? `type="button" data-letter="${i}" role="radio" aria-checked="${i === selected}"` : 'role="listitem"'} class="letter-tile${s ? ' is-solved' : words ? ' is-revealed' : ''}${i === selected ? ' is-selected' : ''}${g?.pending?.index === i ? ' is-pending' : ''}"><b>${esc(l.letter)}</b>${word ? `<span>${esc(word)}</span>` : '<span class="letter-q">?</span>'}${who ? `<small>${esc(who.avatar)} ${esc(who.name)}</small>` : ''}</${tag}>`;
    }).join('')}</div>`;
  }
  function statusHTML(q, g, players) {
    if (!g) return '<div class="notice picks-status">Gleich geht’s los – der Moderator startet das Spiel.</div>';
    if (g.phase === 'judge' && g.pending) { const p = Kit.playerOf(players, g.pending.by); return `<div class="notice picks-status is-turn">🤔 <strong>${esc(p.name)}</strong>: ${esc(q.letters[g.pending.index].letter)} = „${esc(g.pending.text)}“ – der Moderator prüft …</div>`; }
    if (g.phase === 'play') return `<div class="notice picks-status is-turn">👉 <strong>${esc(Kit.playerOf(players, g.active).name)}</strong> ist dran${q.maxRounds > 0 ? ` · Runde ${g.round} von ${q.maxRounds}` : ''}</div>`;
    return '<div class="notice notice--success picks-status">🏁 Fertig – alle Wörter sind aufgedeckt.</div>';
  }
  function lastHTML(q, g, players) {
    const l = g?.log?.[g.log.length - 1];
    if (!l || g.phase === 'judge') return '';
    return `<div class="letters-last ${l.right ? 'is-right' : 'is-wrong'}">${l.right ? '✓' : '✗'} ${esc(Kit.playerOf(players, l.by).name)}: ${esc(q.letters[l.index]?.letter || '')} = „${esc(l.text)}“</div>`;
  }
  function render(q, container, ctx) {
    const wrap = Kit.baseQuestion(q);
    const g = ctx.game ? normalizeGame(ctx.game) : null;
    if (q.theme) { const th = Kit.el('div', 'picks-target'); th.append(Kit.el('span', 'eyebrow', 'Thema'), Kit.el('strong', '', q.theme)); wrap.append(th); }
    const me = String(ctx.playerId || '');
    const mine = Boolean(g && g.phase === 'play' && g.active === me && ctx.onInput && !ctx.reveal);
    const sel = container._sel && container._sel.turn === g?.turn ? container._sel.index : -1;
    const box = Kit.el('div', 'letters-stage');
    box.innerHTML = `${statusHTML(q, g, ctx.players)}${tilesHTML(q, g, ctx.players, { selectable: mine, selected: sel })}${lastHTML(q, g, ctx.players)}`;
    wrap.append(box);
    if (mine) {
      const row = Kit.el('div', 'picks-input');
      const input = document.createElement('input'); input.className = 'input'; input.type = 'text'; input.maxLength = 80; input.autocomplete = 'off';
      input.placeholder = sel >= 0 ? `${q.letters[sel].letter} steht für …` : 'Erst einen Buchstaben antippen';
      input.disabled = sel < 0; input.setAttribute('aria-label', 'Dein Wort');
      const send = Kit.el('button', 'btn btn--primary', 'Raten'); send.type = 'button'; send.disabled = sel < 0;
      const go = () => { const t = input.value.trim(); if (!t || sel < 0) return; send.disabled = true; ctx.onInput({ turn: g.turn, index: sel, text: t, at: Date.now() }); };
      send.addEventListener('click', go); input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      const r = Kit.el('div', 'picks-input-row'); r.append(input, send);
      row.append(Kit.el('div', 'picks-your-turn', '👉 Du bist dran! Buchstabe antippen, Wort eintippen.'), r);
      wrap.append(row);
      box.querySelectorAll('[data-letter]').forEach(b => b.addEventListener('click', () => { container._sel = { turn: g.turn, index: Number(b.dataset.letter) }; render(q, container, ctx); container.querySelector('.picks-input input')?.focus(); }));
      if (sel >= 0) setTimeout(() => input.focus({ preventScroll: true }), 30);
    }
    container.replaceChildren(wrap);
  }
  function panel(q, game, h) {
    const e = h.esc;
    if (!game) return `<div class="duel-control"><div class="duel-control-info"><strong>${h.count} Spieler · ${list(q.letters).length} Buchstaben („${e(q.letters.map(l => l.letter).join(''))}“)</strong><span>Reihum: Buchstabe wählen und raten. Du bestätigst jede Antwort mit ✓/✗ – das System schlägt vor.</span></div><button type="button" class="btn btn--primary duel-big" data-duel="start" ${h.count ? '' : 'disabled'}>🎲 Spiel starten</button></div>`;
    const g = normalizeGame(game);
    const sol = list(q.letters).map((l, i) => `<span class="${g.solved[i] ? 'is-done' : ''}"><b>${e(l.letter)}</b> ${e(l.solution)}</span>`).join('');
    let top;
    if (g.phase === 'judge' && g.pending) {
      const p = g.pending; const l = q.letters[p.index];
      const hint = p.suggest === 'exact' ? '✓ Treffer' : p.suggest === 'fuzzy' ? '≈ mit Tippfehler erkannt' : '✗ kein Treffer';
      top = `<div class="letters-judge"><div><strong>${e(h.name(p.by))}</strong>: <b>${e(l.letter)}</b> = „${e(p.text)}“</div><small>Gesucht: ${e(solutionsOf(l).join(' / '))} · Vorschlag: ${hint}</small><div class="duel-buttons"><button type="button" class="btn btn--success duel-big${p.suggest !== 'none' ? ' is-suggested' : ''}" data-duel="judge:1">✓ Richtig</button><button type="button" class="btn duel-big${p.suggest === 'none' ? ' is-suggested' : ''}" data-duel="judge:0">✗ Falsch</button></div></div>`;
    } else if (g.phase === 'play') top = `<div class="notice">👉 <strong>${e(h.name(g.active))}</strong> wählt einen Buchstaben …${q.maxRounds > 0 ? ` (Runde ${g.round} von ${q.maxRounds})` : ''}</div>`;
    else top = '<div class="notice notice--success"><strong>🏁 Spiel fertig.</strong> Alle Wörter sind aufgedeckt – tippe auf „✓ Auflösen“ (Leertaste).</div>';
    const buttons = g.phase !== 'done' ? '<div class="duel-secondary"><button type="button" class="btn btn--small" data-duel="skip">⏭ Überspringen</button><button type="button" class="btn btn--ghost btn--small" data-duel="stop">🏁 Beenden & aufdecken</button></div>' : '';
    const score = placements(g).map(p => `<div><span>${p.rank}. ${e(h.name(p.playerId))}</span><span>${e(p.info)}</span><strong>${pointsFor(q, p, Number(q.points) || 0)} P</strong></div>`).join('');
    return `<div class="duel-control letters-panel">${top}<div class="letters-solutions">${sol}</div>${buttons}<div class="answer-review">${score}</div></div>`;
  }
  const Game = { start, input, act, tick, isOver, placements, pointsFor, normalize: normalizeGame, panel, demoMove, demoAssist, host: true };

  window.SylasphereTypes.register({
    type: 'letter-quiz',
    // v53: Probelauf-Bot – nur wer dran ist: wählt einen offenen Buchstaben (✓/✗ entscheidest du am Moderator)
    botAnswer(q, bot) {
      const g = bot.game;
      if (!g || g.phase !== 'play' || g.active !== bot.me) return null;
      const open = (q.letters || []).map((l, i) => i).filter(i => !(g.solved || {})[i]);
      if (!open.length) return null;
      const index = Kit.Bot.pick(bot.rng, open);
      return { turn: g.turn, index, text: Kit.Bot.text(bot, q.letters[index].solution), at: Date.now() };
    },
    label: 'ScrabbleLight',
    icon: '🔤',
    help: {
      group: 'Show-Formate & Spiele',
      short: 'Jeder Buchstabe des Wortes steht für einen Begriff zum Thema – reihum wird geraten.',
      steps: [
        'Du siehst ein Wort, z. B. PROST, und ein Thema, z. B. Bayern.',
        'Wer dran ist, tippt einen offenen Buchstaben an und rät, wofür er steht (z. B. P = Passau).',
        'Richtig: Punkte und der Buchstabe ist gelöst. Falsch: der Nächste ist dran.'
      ],
      scoring: 'Jeder gelöste Buchstabe bringt die Punkte der Frage. Der Moderator entscheidet, kleine Tippfehler sind egal.',
      moderator: 'Vorbereiten: Thema und Wort eingeben und für jeden Buchstaben dein gemeintes Wort (plus Schreibvarianten). Im Spiel bestätigst du jede Antwort mit ✓/✗ – das System schlägt vor. Optional ein Rundenlimit, danach wird aufgedeckt.'
    },
    solutionLabel: 'Ergebnis',
    noTimer: true,
    scoresAllPlayers: true,
    game: Game,

    defaults: () => ({ text: 'Wofür steht jeder Buchstabe?', theme: 'Bayern', word: 'PROST', points: 50, maxRounds: 0,
      letters: [{ letter: 'P', solution: 'Passau', aliases: [] }, { letter: 'R', solution: 'Regensburg', aliases: [] }, { letter: 'O', solution: 'Oberbayern', aliases: [] }, { letter: 'S', solution: 'Südlich', aliases: [] }, { letter: 'T', solution: 'Tatkräftig', aliases: ['Tatenkräftig'] }] }),
    normalize(q) {
      q.timer = 0; // rundenbasiert, ohne gemeinsamen Timer
      q.theme = String(q.theme ?? '').slice(0, 80);
      q.word = String(q.word ?? '').replace(/\s+/g, '').slice(0, 16).toLocaleUpperCase('de-DE');
      const given = list(q.letters);
      q.letters = [...q.word].map((letter, i) => ({ letter, solution: String(given[i]?.solution ?? '').trim().slice(0, 80), aliases: (Array.isArray(given[i]?.aliases) ? given[i].aliases : String(given[i]?.aliases ?? '').split(/\n|\|/)).map(v => String(v).trim()).filter(Boolean).slice(0, 10) }));
      q.maxRounds = Kit.clamp(Math.round(num(q.maxRounds, 0)), 0, 20);
    },
    validate(q, report) {
      if (q.word.length < 2) report.error('word', 'ScrabbleLight braucht ein Wort mit mindestens 2 Buchstaben.');
      q.letters.forEach((l, i) => { if (!l.solution) report.error('letters', `Buchstabe ${i + 1} (${l.letter}): Lösung fehlt.`); });
    },
    hideSolution(pq) { pq.letters = list(pq.letters).map(l => ({ letter: l.letter })); }, // gelöste Wörter kommen über den Spielstand
    resolve(q, answers, options = {}) {
      const names = options.names || {};
      const game = normalizeGame(options.game);
      const players = placements(game).map(p => Object.assign(p, { name: String(names[p.playerId] || 'Spieler') }));
      const w = players.filter(p => p.winner);
      return { kind: 'letters', players, winners: w.map(p => p.playerId), winnerName: w.map(p => p.name).join(' & ') };
    },
    score(q, answer, { base, result, playerId }) {
      const p = (result?.players || []).find(x => x.playerId === playerId);
      if (!p) return { points: 0, detail: 'Nicht am Spiel beteiligt' };
      return { points: pointsFor(q, p, base), detail: `${p.info} gelöst` };
    },
    solutionText: q => list(q.letters).map(l => `${l.letter} = ${l.solution}`).join(' · '),
    moderatorSolution: q => ({ text: list(q.letters).map(l => `${l.letter} = ${l.solution}`).join(' · ') || '–', extra: `Thema: ${q.theme || '–'}${q.maxRounds ? ` · höchstens ${q.maxRounds} Runden` : ''}` }),
    answerLabel: (q, a) => (a && a.text ? `${q.letters?.[a.index]?.letter || ''} = ${a.text}` : '–'),
    pointsLabel: q => `${q.points} P je Buchstabe`,
    render,
    present: render,
    update: render,

    editor(q, ui, box) {
      const { div, input, labelField } = ui;
      const theme = input('text', q.theme, 'input'); theme.placeholder = 'z. B. Bayern';
      theme.addEventListener('input', e => { q.theme = e.target.value; ui.queueSave(); });
      const word = input('text', q.word, 'input'); word.maxLength = 16; word.placeholder = 'z. B. PROST';
      const rounds = input('number', q.maxRounds, 'input'); rounds.min = '0'; rounds.max = '20';
      rounds.addEventListener('input', e => { q.maxRounds = Kit.clamp(Math.round(Number(e.target.value) || 0), 0, 20); ui.queueSave(); });
      const g = div('dynamic-grid'); g.append(labelField('Thema', theme), labelField('Wort', word), labelField('Höchstens … Runden (0 = bis alles gelöst)', rounds));
      box.append(g, div('editor-help', '„Punkte“ oben = Punkte je gelöstem Buchstaben. Für jeden Buchstaben trägst du dein gemeintes Wort ein; weitere erlaubte Schreibweisen mit | trennen.'));
      const rows = div('letters-editor');
      const draw = () => {
        const old = q.letters;
        q.letters = [...q.word].map((letter, i) => ({ letter, solution: old[i]?.solution || '', aliases: old[i]?.aliases || [] }));
        rows.replaceChildren(...q.letters.map((l, i) => {
          const row = div('letters-editor-row');
          const sol = input('text', l.solution, 'input'); sol.placeholder = `${l.letter} steht für …`;
          sol.addEventListener('input', e => { l.solution = e.target.value; ui.queueSave(); });
          const al = input('text', l.aliases.join(' | '), 'input'); al.placeholder = 'auch gültig (optional)';
          al.addEventListener('input', e => { l.aliases = e.target.value.split('|').map(v => v.trim()).filter(Boolean); ui.queueSave(); });
          row.append(div('letters-editor-letter', l.letter), sol, al);
          return row;
        }));
      };
      word.addEventListener('input', e => { q.word = e.target.value.replace(/\s+/g, '').toLocaleUpperCase('de-DE').slice(0, 16); e.target.value = q.word; draw(); ui.queueSave(); });
      draw(); box.append(rows);
    }
  });
})();
