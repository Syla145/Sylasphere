(function () {
  'use strict';

  /*
   * Gameday – Szenen Paket 3 (v60): restliche Spielmodi, Themen-Brett und Einsatz-Finale „Hail Mary“
   * ------------------------------------------------------------------
   * Vorlagen (design/vorlagen/gameday/): Modus-Punktlandung, Modus-Hotspot, Modus-HigherLower, Modus-Sortierquiz,
   * Modus-Einordnen, Modus-Zuordnen, Modus-BildEnthuellung, Modus-SongEnthuellung, Modus-HinweisKaskade,
   * Modus-Zielsumme, Modus-KnappDaneben, Modus-Grid3x3, Modus-Lueckentext, Modus-ScrabbleLight,
   * Ablauf-ThemenBrett, Ablauf-Finale, Ablauf-FinaleAufloesung, Handy-Punktlandung, Handy-Sortieren,
   * Handy-HigherLower, Handy-Texteingabe, Handy-Grid, Handy-Einsatz.
   *
   * Aufbau wie Casino Paket 3 (designs/casino/scenes/modes2.js) – gleiche Datenmodelle aus SylasphereCasinoModes2
   * (hlModel, sortModel, matchModel, pinpointModel, hotspotModel, stagesModel, boardModel), damit beide Designs
   * gleich rechnen und alle Korrekturen (v55/v56) mitnehmen:
   *  - eigene Darstellung: Higher/Lower (Stat-Karten), Sortieren (Yard-Marker), Zuordnen (Amber-Linien).
   *  - „Stadion-Gewand“ (alle anderen): bisherige Darstellung + Gameday-Rahmen und Seitentafel
   *    (Getroffen/Daneben, Punkte-Leiter „Downs“, Lösungstafel oben bei der Hinweis-Kaskade, LED-Ziel …).
   * Bildschirme: show-board (LED-Tafel), final-wager („Hail Mary“), final-reveal (vom Letzten zum Ersten).
   * Eigene Modelle ohne DOM: hitList, downs, yardLabel, solutionOf.
   */
  const ID = 'gameday';
  const Types = () => window.SylasphereTypes;
  const Kit = () => window.SylasphereTypeKit;
  const App = () => window.SchmobinApp;
  const M2 = () => window.SylasphereCasinoModes2;
  const G = () => window.SylasphereGameday;
  const esc = v => (App()?.escapeHTML ? App().escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const list = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  const avatar = a => (App()?.avatar ? App().avatar(a) : (a || '🙂'));
  const plaque = (p, players, size = 's') => (G()?.plaque ? G().plaque(G().jerseyColor(players, p?.id), avatar(p?.avatar), size) : `<span>${esc(avatar(p?.avatar))}</span>`);
  const titleHTML = q => `<div class="gdx-head"><h1 class="gdx-q">${esc(q.text || '')}</h1></div>`;
  const fmtNum = n => (Number.isInteger(n) ? n.toLocaleString('de-DE') : String(Math.round(n * 100) / 100).replace('.', ','));
  const info = (title, body, cls = '') => `<div class="gdx-info${cls}"><small>${esc(title)}</small>${body}</div>`;

  // ================================================================ Modelle (ohne DOM)
  /** Getroffen / Daneben (Punktlandung, Hotspot): aus result.entries, Treffer nach Punkten */
  function hitList(ctx = {}) {
    const entries = list(ctx.result?.entries).filter(e => e && (e.mark || e.correct != null));
    const hit = entries.filter(e => e.correct).sort((a, b) => num(b.points) - num(a.points) || String(a.name).localeCompare(String(b.name), 'de'));
    const miss = entries.filter(e => !e.correct).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
    return { hit, miss, total: entries.length };
  }
  /** Punkte-Leiter „Downs“: Stufe n heißt „n. Down“, die letzte „Letzte Chance“ */
  function downs(q, stage = 0, reveal = false) {
    const pcts = list(q.percents);
    const base = num(q.points, 100);
    return pcts.map((p, i) => ({ i, label: i === pcts.length - 1 && pcts.length > 1 ? 'Letzte Chance' : `${i + 1}. Down`, points: Math.round(base * num(p) / 100), current: !reveal && i === num(stage), past: !reveal && i < num(stage) }));
  }
  /** Yard-Marker über den sortierten Karten: 10 YD, 20 YD … */
  const yardLabel = i => `${(i + 1) * 10} YD`;
  /** Lösung eines Spielmodus (für die Lösungstafel oben) */
  function solutionOf(q, ctx = {}) {
    const def = Types()?.get?.(q.type);
    const s = def?.solutionText ? def.solutionText(q, ctx.result) : '';
    return String(s || window.SchmobinQuiz?.correctAnswerText?.(q, ctx.result) || ctx.result?.solution || '').trim();
  }

  // ================================================================ Beamer: eigene Darstellung
  function hlBeamer(q, container, ctx) {
    const m = M2().hlModel(q, ctx);
    const players = list(ctx.players);
    const chips = ps => `<div class="gdx-hl-chips">${ps.slice(0, 6).map(p => plaque(p, players, 'xs')).join('')}${ps.length > 6 ? `<small>+${ps.length - 6}</small>` : ''}</div>`;
    const card = (c, i) => `<div class="gdx-hl-card${c.open ? '' : ' is-hidden'}" style="--i:${i}"><span class="gdx-stat">Stat-Karte</span><b class="gdx-hl-label">${esc(c.label)}</b>${c.open ? `<span class="gdx-hl-value gd-led">${esc(fmtNum(num(c.value)))}</span>${c.unit ? `<small>${esc(c.unit)}</small>` : ''}` : '<span class="gdx-hl-q">?</span>'}</div>`;
    const step = s => `<div class="gdx-hl-step"><div class="gdx-hl-btn is-up${s.expected === 'higher' ? ' is-right' : s.expected ? ' is-off' : ''}">▲ Höher</div>${ctx.reveal ? chips(s.up) : ''}<div class="gdx-hl-btn is-down${s.expected === 'lower' ? ' is-right' : s.expected ? ' is-off' : ''}">▼ Tiefer</div>${ctx.reveal ? chips(s.down) : ''}</div>`;
    const n = m.cards.length;
    container.innerHTML = `<div class="gdx gdx-hl gdx-hl-n${Math.min(n, 5)}${ctx.reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="gdx-hl-row">${m.cards.map((c, i) => (i ? step(m.steps[i - 1]) : '') + card(c, i)).join('')}</div></div>`;
  }
  function sortBeamer(q, container, ctx) {
    const m = M2().sortModel(q, ctx);
    const res = m.reveal && (m.all.length || m.part.length) ? `<p class="gdx-sort-res">${m.all.length ? `<b>${esc(m.all.map(r => r.name).join(', '))}</b> alles richtig` : ''}${m.part.length ? `<span>${esc(m.part.slice(0, 6).map(r => `${r.name} ${r.hits} / ${r.total}`).join(' · '))}</span>` : ''}</p>` : '';
    container.innerHTML = `<div class="gdx gdx-sort gdx-sort-n${Math.min(m.items.length, 8)}${m.reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="gdx-sort-row">${m.items.map((it, i) => `<div class="gdx-sort-slot" style="--i:${i}">${m.reveal ? `<span class="gdx-yard gd-led">${yardLabel(i)}</span>` : ''}<div class="gdx-sort-card"><span class="gdx-stat">Stat-Karte</span><b>${esc(it)}</b></div></div>`).join('')}</div>${m.reveal ? '' : '<p class="gdx-sort-hint">◀ Bringt die Karten am Handy in die richtige Reihenfolge ▶</p>'}${res}</div>`;
  }
  function matchBeamer(q, container, ctx) {
    const m = M2().matchModel(q, ctx);
    const players = list(ctx.players);
    const H = 92, Gp = 22, h = m.total * H + (m.total - 1) * Gp;
    const y = i => i * (H + Gp) + H / 2;
    const lines = m.links.filter(l => l.to >= 0).map(l => `<path d="M0,${y(l.from)} C130,${y(l.from)} 130,${y(l.to)} 260,${y(l.to)}"/>`).join('');
    const side = ctx.reveal && m.rows.length ? info('Richtig zugeordnet', `${m.rows.slice(0, 10).map(r => { const p = players.find(x => x.id === r.id) || { id: r.id, avatar: '' }; return `<div class="gdx-row">${plaque(p, players, 'xs')}<span>${esc(r.name)}</span><b>${r.hits} / ${r.total}</b></div>`; }).join('')}${m.rows.length > 10 ? `<p>+ ${m.rows.length - 10} weitere</p>` : ''}`, ' gdx-match-side') : '';
    container.innerHTML = `<div class="gdx gdx-match${ctx.reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="gdx-match-row"><div class="gdx-match-board"><div class="gdx-match-col">${m.lefts.map(l => `<div class="gdx-match-l">${esc(l)}</div>`).join('')}</div><svg class="gdx-match-lines" viewBox="0 0 260 ${h}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg><div class="gdx-match-col">${m.rights.map(r => `<div class="gdx-match-r">${esc(r)}</div>`).join('')}</div></div>${side}</div></div>`;
  }

  // ================================================================ Beamer: Stadion-Gewand um die bisherige Darstellung
  function dress(type, side, after) {
    return (q, container, ctx) => {
      const def = Types()?.get(type);
      if (!def) return false;
      if (def.game || !def.present) def.render(q, container, ctx, Kit()); else def.present(q, container, ctx, Kit());
      const shell = container.querySelector('.question-shell');
      if (!shell) return false;
      shell.classList.add('is-present', 'gdx-dress', `gdx-dress--${type}`);
      const extra = side ? side(q, ctx, shell) : '';
      let box = shell.querySelector(':scope > .gdx-dress-side');
      if (extra) {
        if (!box) { box = document.createElement('aside'); box.className = 'gdx-dress-side'; shell.append(box); }
        if (box.dataset.html !== extra) { box.dataset.html = extra; box.innerHTML = extra; }
      } else box?.remove();
      shell.classList.toggle('has-side', Boolean(extra));
      after?.(q, ctx, shell);
      return true;
    };
  }
  function hitsSide(title, intro) {
    return (q, ctx) => {
      if (!ctx.reveal) return info(title, `<p>${intro}</p>`);
      const m = hitList(ctx); const players = list(ctx.players);
      const row = (e, ok) => { const p = players.find(x => x.id === e.playerId) || { id: e.playerId }; return `<div class="gdx-row">${plaque(p, players, 'xs')}<span>${esc(e.name)}</span><b class="${ok ? 'is-up' : ''}">${ok ? `+${Math.round(num(e.points))}` : '0'}</b></div>`; };
      if (!m.total) return info('Getroffen', '<p>Keine Tipps abgegeben.</p>', ' gdx-hits');
      return `<div class="gdx-info gdx-hits"><small class="is-hit">Getroffen</small>${m.hit.map(e => row(e, true)).join('') || '<p>Niemand.</p>'}${m.miss.length ? `<small class="is-miss">Daneben</small>${m.miss.map(e => row(e, false)).join('')}` : ''}</div>`;
    };
  }
  /** Punkte-Leiter „Downs“ statt „Stufe n · x %“ (Bild- und Song-Enthüllung, Hinweis-Kaskade) */
  function relabelDowns(q, ctx, shell) {
    const d = downs(q, ctx.stage, ctx.reveal);
    shell.querySelectorAll('.stage-rail .stage-chip').forEach(chip => {
      const s = d[num(chip.dataset.stage)]; if (!s) return;
      const b = chip.querySelector(':scope > b'), small = chip.querySelector(':scope > small');
      if (b && b.textContent !== s.label) b.textContent = s.label;
      if (small && small.textContent !== String(s.points)) small.textContent = String(s.points);
    });
  }
  /** Hinweis-Kaskade: Lösungstafel OBEN – verdeckt bis zur Auflösung */
  function cascadeAfter(q, ctx, shell) {
    relabelDowns(q, ctx, shell);
    const sol = ctx.reveal ? solutionOf(q, ctx) : '';
    const html = `<span class="gd-board-label">Lösung</span><b class="gd-led">${ctx.reveal ? esc(sol || '–') : '? ? ?'}</b>`;
    let board = shell.querySelector(':scope > .gdx-solboard');
    if (!board) { board = document.createElement('div'); board.className = 'gd-board gdx-solboard'; shell.querySelector(':scope > .question-title')?.after(board); }
    board.classList.toggle('is-open', Boolean(ctx.reveal));
    if (board.dataset.html !== html) { board.dataset.html = html; board.innerHTML = html; }
  }
  /** Song-Enthüllung: LED-Equalizer (läuft nur, solange ein Ausschnitt spielt) */
  function songAfter(q, ctx, shell) {
    relabelDowns(q, ctx, shell);
    if (shell.querySelector(':scope > .gdx-song-eq')) return;
    const box = document.createElement('div'); box.className = 'gdx-song-eq gdm-media';
    box.innerHTML = `<div class="gdm-jumbo gdm-jumbo--audio"><div class="gdm-eq" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--h:${30 + ((i * 41) % 66)}%;--i:${i}"></i>`).join('')}</div></div>`;
    shell.prepend(box);
    const onMedia = e => { if (!box.isConnected) { document.removeEventListener('sylasphere:media', onMedia); return; } box.classList.toggle('is-playing', Boolean(e.detail?.playing)); };
    document.addEventListener('sylasphere:media', onMedia);
  }
  const sides = {
    pinpoint: hitsSide('Punktlandung', 'Zieht euren Kreis um die richtige Stelle – <b>kleiner = mehr Punkte</b>.'),
    hotspot: hitsSide('Trefferzone', 'Tippt auf dem Handy auf die richtige Stelle im Bild.'),
    grid: () => info('Spielfeld-Regel', '<p>Jedes richtige Feld gibt <b>genau seine Punkte</b> – kein Bonus für Reihen.</p>'),
    'gap-text': (q, ctx) => (ctx.reveal ? '' : info('Lückentext', `<p>Ergänzt das fehlende Wort auf dem Handy. ${Object.keys(ctx.answers || {}).length} von ${list(ctx.players).length} haben geantwortet.</p>`)),
    'near-miss': (q, ctx) => (ctx.reveal ? info('Auflösung', '<p>Vom größten zum kleinsten Abstand – der Knappste kommt zum Schluss.</p>') : '')
  };

  // ================================================================ Handy
  const baseRender = (q, container, ctx) => Types()?.get(q.type)?.render(q, container, ctx, Kit());
  /** Punktlandung: Kreis „Kleiner / Größer / Neu“ (Zoom-Knöpfe kommen aus SylasphereZoom) */
  function pinpointPhone(q, container, ctx) {
    baseRender(q, container, ctx);
    container.querySelector('.question-shell')?.classList.add('gdx-phone-pin');
    const size = container.querySelector('input.pinpoint-size');
    if (!size || ctx.readOnly || ctx.reveal) return;
    const row = document.createElement('div'); row.className = 'gdx-pin-btns';
    const nudge = d => { size.value = String(Math.min(Number(size.max), Math.max(Number(size.min), Number(size.value) + d))); size.dispatchEvent(new Event('input', { bubbles: true })); };
    [['Kleiner', () => nudge(-60)], ['Größer', () => nudge(60)], ['Neu', () => { ctx.onAnswer?.(null); pinpointPhone(q, container, Object.assign({}, ctx, { currentAnswer: null })); }]].forEach(([label, fn]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn gdm-step'; b.textContent = label; b.addEventListener('click', fn); row.append(b);
    });
    container.querySelector('.pinpoint-controls')?.after(row);
  }
  /** Zuordnen am Handy: rechte Spalte als Sortierliste (ziehen + ▲▼) neben der festen linken Spalte (wie Handy-Sortieren) */
  function matchPhone(q, container, ctx) {
    const sort = Types()?.get('sort');
    const lefts = list(q.lefts).length ? list(q.lefts).map(String) : list(q.pairs).map(p => String(p.left ?? ''));
    const rights = list(q.rights).length ? list(q.rights).map(String) : (Kit()?.seededShuffle ? Kit().seededShuffle(list(q.pairs).map(p => String(p.right ?? '')), q.id) : []);
    if (!sort || !lefts.length || lefts.length !== rights.length) return false;
    const correct = list(q.pairs).length && list(q.pairs).every(p => p.right != null) ? list(q.pairs).map(p => String(p.right)) : null;
    const current = Array.isArray(ctx.currentAnswer) && ctx.currentAnswer.length === rights.length && ctx.currentAnswer.every(Boolean) ? ctx.currentAnswer : null;
    const fake = Object.assign({}, q, { type: 'sort', items: rights, correctOrder: ctx.reveal && correct ? correct : rights });
    sort.render(fake, container, Object.assign({}, ctx, { currentAnswer: current }), Kit());
    const shell = container.querySelector('.question-shell'); if (!shell) return false;
    shell.classList.add('gdx-phone-match', 'question-type-matching');
    const pill = shell.querySelector('.pill--type'); if (pill) pill.textContent = `${Types()?.get('matching')?.icon || '⇄'} Zuordnen`;
    const ol = shell.querySelector('.sort-list'); if (!ol) return true;
    const col = document.createElement('ol'); col.className = 'gdx-match-lefts'; col.setAttribute('aria-hidden', 'true');
    col.innerHTML = lefts.map(l => `<li>${esc(l)}</li>`).join('');
    const wrap = document.createElement('div'); wrap.className = 'gdx-match-phone'; ol.before(wrap); wrap.append(col, ol);
    const hint = shell.querySelector('.sort-hint'); if (hint) hint.textContent = '↕ Zieh die rechte Spalte passend zur linken (oder ▲▼).';
    return true;
  }

  // ================================================================ Themen-Brett und Einsatz-Finale (Bildschirme)
  function boardScreen({ state }) {
    const m = M2()?.boardModel ? M2().boardModel(state) : null;
    if (!m) return null;
    const players = list(state.players);
    const who = id => players.find(p => p.id === id) || null;
    const p = who(m.by);
    const title = m.phase === 'done' ? 'Das Brett ist abgeräumt' : m.phase === 'shared' ? 'Letzte Felder – alle spielen mit' : m.cur && p ? `${p.name} wählt: ${m.cur.topic} für ${m.cur.value}` : p ? `${p.name} ist am Zug` : 'Themen-Brett';
    const cells = m.cells.map(c => c.empty ? '<div class="gdx-board-cell is-used"></div>' : `<div class="gdx-board-cell${c.used ? ` is-used${c.right ? ' is-right' : ''}` : ''}${c.picked ? ' is-picked' : ''}"><b>${esc(c.value)}</b>${c.double ? '<span class="gdx-board-double">💎</span>' : ''}${c.used ? `<span class="gdx-board-by">${c.shared ? '👥 alle' : who(c.by) ? `${esc(avatar(who(c.by).avatar))} ${esc(who(c.by).name)}` : ''} ${c.right ? '✓' : '✗'}</span>` : ''}</div>`).join('');
    const next = who(m.next);
    const side = p && m.phase !== 'done' && m.phase !== 'shared'
      ? info('Am Zug', `<div class="gdx-best-row">${plaque(p, players, 'm')}<div><b>${esc(p.name)}</b>${next && m.phase === 'pick' ? `<span>danach: ${esc(next.name)}</span>` : ''}</div></div><p>Nur ${esc(p.name)} antwortet, die anderen schauen zu. Irgendwo versteckt sich ein Doppelfeld. Keine Minuspunkte.</p>`)
      : info('Themen-Brett', `<p>${m.free ? `<b>${m.free}</b> von ${m.total} Feldern frei.` : 'Alle Felder gespielt.'}</p>`);
    return {
      key: JSON.stringify([state.show?.seq, m.phase, m.by, m.cur, m.cells.map(c => [c.used, c.right, c.picked]), players.map(x => [x.id, x.name, x.avatar])]),
      html: `<div class="gdx gdx-board"><div class="gdx-head"><h1 class="gdx-q">${esc(title)}</h1></div>${m.cur?.double ? `<div class="gdx-board-double-banner">💎 Doppelfeld${m.cur.stake != null ? ` · Einsatz ${esc(m.cur.stake)} P` : ''}</div>` : ''}<div class="gdx-board-row"><div class="gd-board gdx-board-grid" style="--cols:${m.cols}">${m.topics.map(t => `<div class="gdx-board-topic">${esc(t)}</div>`).join('')}${cells}</div>${side}</div></div>`
    };
  }
  function finalWagerScreen({ state, current }) {
    const show = state?.show;
    if (!show || show.kind !== 'final') return null;
    const S = window.SylasphereShow;
    const q = current?.question || {};
    const wid = S?.wagerId ? S.wagerId(q.id) : `${q.id}__einsatz`;
    const set = state.answers?.[wid] || {};
    const players = (App()?.rankPlayers ? App().rankPlayers(list(state.players)) : list(state.players));
    const lead = players[0], second = players[1];
    const gap = lead && second ? Math.round(num(lead.score) - num(second.score)) : 0;
    const isSet = p => Boolean(set[p.id]) || show.stakes?.[p.id] != null;
    const cards = players.map(p => `<div class="gdx-final-p${isSet(p) ? ' is-set' : ''}">${plaque(p, state.players, 'm')}<strong>${esc(p.name)}</strong><b class="gd-led">${Math.round(num(p.score))} P</b><em>${isSet(p) ? 'Einsatz gesetzt ✓' : 'überlegt noch …'}</em></div>`).join('');
    const cols = Math.min(6, Math.max(1, players.length));
    const ball = G()?.ball ? G().ball('l') : '';
    return {
      key: JSON.stringify([show.phase, Object.keys(set).sort(), players.map(p => [p.id, p.score, p.name, p.avatar])]),
      html: `<div class="gd-scene gdx gdx-final" data-mode-host><span class="gdx-final-kicker">Letzter Spielzug · Einsatz-Finale</span><div class="gdx-hail" aria-label="Hail Mary">${ball}<div class="gd-board gdx-hail-board"><b class="gd-led">Hail Mary</b></div>${ball}</div><h1>${show.phase === 'wager' ? 'Setzt eure Punkte' : 'Die Einsätze stehen'}</h1><p class="gdx-final-rules">Jeder setzt geheim 0 bis alle eigenen Punkte. Richtig: <span class="is-plus">+ Einsatz</span> · Falsch: <span class="is-minus">− Einsatz</span>.<br>Thema: <b>${esc(q.category || '–')}</b> – die Frage kommt nach dem Setzen.${lead && second ? ` ${esc(lead.name)} ${gap > 0 ? `führt mit ${gap} Punkten` : 'liegt gleichauf'}.` : ''}</p><div class="gdx-final-players" style="--cols:${cols}">${cards}</div></div>`
    };
  }
  function finalRevealScreen({ state, current }) {
    const show = state?.show;
    if (!show || show.kind !== 'final' || show.phase !== 'reveal') return null;
    const rows = list(show.rows);
    const index = Math.max(0, Math.min(num(show.index), rows.length - 1));
    const row = rows[index];
    if (!row) return null;
    const players = list(state.players);
    const who = id => players.find(p => p.id === id) || { id, name: 'Spieler', avatar: '🙂' };
    const done = rows.slice(0, index), later = rows.slice(index + 1);
    const others = done.map(r => r.after).concat(later.map(r => r.before));
    const top = row.after > Math.max(-Infinity, ...others);
    const sol = window.SchmobinQuiz?.correctAnswerText ? window.SchmobinQuiz.correctAnswerText(current.question, state.questionResults?.[current.question.id]) : '';
    const item = r => `<div class="gdx-finrev-item">${plaque(who(r.id), players, 'xs')}<span>${esc(who(r.id).name)}</span><em class="${r.correct ? 'is-up' : r.stake ? 'is-down' : ''}">${r.correct ? '+' : r.stake ? '−' : '±'}${Math.round(r.stake)}</em><b class="gd-led">${Math.round(r.after)}</b></div>`;
    const hidden = r => `<div class="gdx-finrev-item is-hidden">${plaque(who(r.id), players, 'xs')}<span>${esc(who(r.id).name)}</span><b class="gd-led">${Math.round(r.before)}</b><em>verdeckt</em></div>`;
    const p = who(row.id);
    const lastName = later.length ? who(later[later.length - 1].id).name : '';
    return {
      key: JSON.stringify([index, rows.map(r => [r.id, r.after, r.correct]), players.map(x => [x.id, x.name, x.avatar])]),
      html: `<div class="gdx gdx-finrev"><div class="gdx-finrev-sol"><small>Lösung</small><b>${esc(sol || '–')}</b></div><div class="gdx-finrev-row"><div class="gdx-finrev-col"><small>Aufgedeckt</small>${done.map(item).join('') || '<p class="gdx-finrev-note">Noch niemand.</p>'}</div><div class="gdx-finrev-now"><small>Jetzt</small><div class="gdx-finrev-card">${plaque(p, players, 'xl')}<strong>${esc(p.name)}</strong><span class="gdx-finrev-ans">Antwort: ${esc(row.answer)}</span><div class="gdx-finrev-stake">setzt <b class="gd-led">${Math.round(row.stake)}</b></div><span class="gdx-finrev-verdict ${row.correct ? 'is-right' : 'is-wrong'}">${row.correct ? `Touchdown! +${Math.round(row.stake)}` : `Incomplete – ${Math.round(row.stake)}`}</span></div><div class="gdx-finrev-score"><b class="gd-led">${Math.round(row.before)}</b> → <b class="gd-led">${Math.round(row.after)}</b>${top ? '<em>übernimmt Platz 1</em>' : ''}</div></div><div class="gdx-finrev-col"><small>Noch verdeckt</small>${later.map(hidden).join('') || '<p class="gdx-finrev-note">Alle aufgedeckt.</p>'}${later.length ? `<p class="gdx-finrev-note">Aufgedeckt wird vom Letzten zum Ersten. ${esc(lastName)} kommt zum Schluss.</p>` : ''}</div></div></div>`
    };
  }

  // ================================================================ Registrieren
  const api = { ID, hitList, downs, yardLabel, solutionOf, hlBeamer, sortBeamer, matchBeamer, boardScreen, finalWagerScreen, finalRevealScreen, dress };
  window.SylasphereGamedayModes3 = api;
  const D = window.SylasphereDesigns;
  if (D?.registerScene) {
    D.registerScene(ID, 'higher-lower', { beamer: hlBeamer, live: true });
    D.registerScene(ID, 'sort', { beamer: sortBeamer });
    D.registerScene(ID, 'matching', { beamer: matchBeamer, phone: matchPhone });
    D.registerScene(ID, 'pinpoint', { beamer: dress('pinpoint', sides.pinpoint), phone: pinpointPhone, reveal: false });
    D.registerScene(ID, 'hotspot', { beamer: dress('hotspot', sides.hotspot), reveal: false });
    D.registerScene(ID, 'song-reveal', { beamer: dress('song-reveal', null, songAfter), reveal: false });
    D.registerScene(ID, 'image-reveal', { beamer: dress('image-reveal', null, relabelDowns), reveal: false });
    D.registerScene(ID, 'clue-cascade', { beamer: dress('clue-cascade', null, cascadeAfter), reveal: false });
    ['grid', 'gap-text', 'ranking', 'target-sum', 'near-miss', 'letter-quiz'].forEach(t => D.registerScene(ID, t, { beamer: dress(t, sides[t]), reveal: false }));
    D.registerScreen?.(ID, 'show-board', boardScreen);
    D.registerScreen?.(ID, 'final-wager', finalWagerScreen);
    D.registerScreen?.(ID, 'final-reveal', finalRevealScreen);
  }
})();
