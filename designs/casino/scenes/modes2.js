(function () {
  'use strict';

  /*
   * Casino-Nacht – Szenen Paket 3 (v50): weitere Spielmodi am Beamer und Handy
   * ------------------------------------------------------------------
   * Vorlagen (design/vorlagen/casino/): Modus-Punktlandung, Modus-Hotspot, Modus-HigherLower, Modus-Sortierquiz,
   * Modus-Einordnen, Modus-Zuordnen, Modus-BildEnthuellung, Modus-SongEnthuellung, Modus-HinweisKaskade,
   * Modus-Zielsumme, Modus-KnappDaneben, Modus-Grid3x3, Modus-Lueckentext, Modus-ScrabbleLight,
   * Handy-Punktlandung, Handy-Sortieren, Handy-HigherLower, Handy-Texteingabe, Handy-Grid.
   *
   * Zwei Arten von Szenen:
   *  - eigene Darstellung (Higher/Lower, Sortieren, Zuordnen): ganz aus den Daten gezeichnet, zeigt auch die Auflösung.
   *  - „Casino-Gewand“ (alle anderen): die bisherige Darstellung des Spielmodus (Logik, Spielstand, Eingaben,
   *    Stufen, Spielzüge) bleibt und bekommt Casino-Rahmen, Info-Karte und Casino-Bausteine (Rubbellos,
   *    Roulettekessel, Blackjack-Hände, Bingo-Schein). Lösung und Antworten zeigt weiter der Beamer darunter
   *    (registerScene … reveal: false).
   * Am Handy bleibt jede Eingabe; ergänzt werden: Punktlandung „Kleiner / Größer / Neu“, Zuordnen als Sortierliste
   * (ziehen + ▲▼), Higher/Lower mit großen Knöpfen, Texteingabe/Grid im Casino-Rahmen (CSS).
   * Modelle ohne DOM: hlModel, sortModel, matchModel, pinpointModel, hotspotModel, stagesModel.
   */
  const ID = 'casino';
  const Types = () => window.SylasphereTypes;
  const Kit = () => window.SylasphereTypeKit;
  const App = () => window.SchmobinApp;
  const M = () => window.SylasphereCasinoModes;
  const esc = v => (App()?.escapeHTML ? App().escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const list = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  const norm = v => (Kit()?.normalizeTerm ? Kit().normalizeTerm(v) : String(v ?? '').trim().toLowerCase());
  const reduced = () => Boolean(window.SylasphereThemes?.reducedMotion?.());
  const chipOf = (players, id) => (window.SylasphereCasino?.chipColor ? window.SylasphereCasino.chipColor(players, id) : '#c62f36');
  const avatar = a => (App()?.avatar ? App().avatar(a) : (a || '🙂'));
  const jeton = (p, players, size = 's') => `<span class="cz-jeton cz-jeton--${size}" style="--chip:${chipOf(players, p?.id)}">${esc(avatar(p?.avatar))}</span>`;
  const shortName = n => { const s = String(n || ''); return s.length > 16 && s.includes('-') ? `${s.split('-')[0]}-${s.split('-')[1].slice(0, 1)}.` : s; };
  const titleHTML = q => `<div class="czm-head"><h1 class="czm-q">${esc(q.text || '')}</h1></div>`;
  const fmtNum = n => (Number.isInteger(n) ? n.toLocaleString('de-DE') : String(Math.round(n * 100) / 100).replace('.', ','));

  // ================================================================ Modelle (ohne DOM)
  /** Higher/Lower: Kartenkette, Tipps pro Übergang (wer ▲, wer ▼) */
  function hlModel(q, ctx = {}) {
    const cards = list(q.cards);
    const players = list(ctx.players);
    const reveal = Boolean(ctx.reveal);
    const answers = ctx.answers || {};
    const steps = cards.slice(1).map((card, i) => {
      const expected = num(card.value) >= num(cards[i].value) ? 'higher' : 'lower';
      const up = [], down = [];
      const fromEntries = Object.fromEntries(list(ctx.result?.entries).map(e => [e.playerId, { answer: String(e.answer || '').split(' · ').map(t => (t === 'Höher' ? 'higher' : t === 'Niedriger' ? 'lower' : null)) }]));
      Object.entries(Object.keys(answers).length ? answers : fromEntries).forEach(([pid, rec]) => { const g = list(rec?.answer)[i]; const p = players.find(x => x.id === pid); if (!p) return; if (g === 'higher') up.push(p); else if (g === 'lower') down.push(p); });
      return { i, expected: reveal ? expected : null, up, down };
    });
    return { cards: cards.map((c, i) => ({ label: c.label, value: c.value, unit: c.unit || '', open: i === 0 || reveal })), steps };
  }
  /** Sortieren: Reihenfolge (gemischt bzw. richtig), Ergebniszeile „alles richtig · x / n“ */
  function sortModel(q, ctx = {}) {
    const correct = list(q.correctOrder).length ? list(q.correctOrder) : list(q.items);
    const items = ctx.reveal ? correct : (Kit()?.seededShuffle ? Kit().seededShuffle(list(q.items), q.id) : list(q.items));
    const rows = list(ctx.result?.entries).map(e => { const given = String(e.answer || '').split(' · '); const hits = correct.reduce((s, it, i) => s + (norm(it) === norm(given[i]) ? 1 : 0), 0); return { id: e.playerId, name: e.name, hits, total: correct.length }; });
    return { items, reveal: Boolean(ctx.reveal), all: rows.filter(r => r.hits === r.total && r.total), part: rows.filter(r => r.hits < r.total).sort((a, b) => b.hits - a.hits), total: correct.length };
  }
  /** Zuordnen: linke Spalte, rechte Spalte (gemischt), Verbindungen bei der Auflösung, Treffer pro Spieler */
  function matchModel(q, ctx = {}) {
    const pairs = list(q.pairs).map(p => ({ left: String(p.left ?? ''), right: String(p.right ?? '') })).filter(p => p.left || p.right);
    const lefts = pairs.length ? pairs.map(p => p.left) : list(q.lefts).map(String);
    const rights = Kit()?.seededShuffle ? Kit().seededShuffle(pairs.length ? pairs.map(p => p.right) : list(q.rights).map(String), q.id) : list(q.rights);
    const links = ctx.reveal && pairs.length ? pairs.map((p, i) => ({ from: i, to: rights.findIndex(r => norm(r) === norm(p.right)) })) : [];
    const rows = list(ctx.result?.entries).map(e => { const given = String(e.answer || '').split(' · ').map(t => t.includes(' → ') ? t.split(' → ').slice(1).join(' → ') : t); const hits = pairs.reduce((s, p, i) => s + (norm(given[i]) === norm(p.right) ? 1 : 0), 0); return { id: e.playerId, name: e.name, hits, total: pairs.length }; }).sort((a, b) => b.hits - a.hits || a.name.localeCompare(b.name, 'de'));
    return { lefts, rights, links, rows, total: lefts.length };
  }
  /** Punktlandung: wer hat getroffen, kleinster Treffer */
  function pinpointModel(q, ctx = {}) {
    const entries = list(ctx.result?.entries).filter(e => e.mark && Number(e.mark.rad) > 0);
    const hits = entries.filter(e => e.correct).sort((a, b) => a.mark.rad - b.mark.rad);
    const miss = entries.filter(e => !e.correct);
    return { best: hits[0] || null, hits, miss, total: entries.length };
  }
  function hotspotModel(q, ctx = {}) {
    const entries = list(ctx.result?.entries).filter(e => e.mark);
    return { hits: entries.filter(e => e.correct), total: entries.length };
  }
  /** Stufen-Modi (Bild-/Song-Enthüllung, Hinweis-Kaskade): wer hat bei welcher Stufe eingeloggt */
  function stagesModel(q, ctx = {}) {
    const players = list(ctx.players);
    const percents = list(q.percents).length ? list(q.percents) : [];
    const base = num(q.points, 100);
    const logged = Object.entries(ctx.answers || {}).map(([pid, rec]) => { const a = rec?.answer ?? rec; const st = num(a?.stage ?? rec?.stage, -1); const p = players.find(x => x.id === pid); return p && st >= 0 ? { id: pid, name: p.name, avatar: p.avatar, stage: st, points: percents[st] != null ? Math.round(base * num(percents[st]) / 100) : null } : null; }).filter(Boolean).sort((a, b) => a.stage - b.stage);
    return { logged, stages: percents.map((p, i) => ({ i, points: Math.round(base * num(p) / 100) })), current: num(ctx.stage, 0) };
  }

  // ================================================================ Beamer: eigene Darstellung
  function hlBeamer(q, container, ctx) {
    const m = hlModel(q, ctx);
    const players = list(ctx.players);
    const chips = ps => `<div class="czm-hl-chips">${ps.slice(0, 6).map(p => jeton(p, players, 's')).join('')}${ps.length > 6 ? `<small>+${ps.length - 6}</small>` : ''}</div>`;
    const card = (c, i) => `<div class="czm-hl-card${c.open ? '' : ' is-hidden'}" style="--i:${i}"><b class="czm-hl-label">${esc(c.label)}</b>${c.open ? `<span class="czm-hl-value">${esc(fmtNum(num(c.value)))}</span>${c.unit ? `<small>${esc(c.unit)}</small>` : ''}` : '<span class="czm-hl-q">?</span>'}</div>`;
    const step = s => `<div class="czm-hl-step"><div class="czm-hl-btn is-up${s.expected === 'higher' ? ' is-right' : s.expected ? ' is-off' : ''}">▲ Höher</div>${ctx.reveal ? chips(s.up) : ''}<div class="czm-hl-btn is-down${s.expected === 'lower' ? ' is-right' : s.expected ? ' is-off' : ''}">▼ Tiefer</div>${ctx.reveal ? chips(s.down) : ''}</div>`;
    const n = m.cards.length;
    container.innerHTML = `<div class="czm czm-hl czm-hl-n${Math.min(n, 5)}${ctx.reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="czm-hl-row">${m.cards.map((c, i) => (i ? step(m.steps[i - 1]) : '') + card(c, i)).join('')}</div></div>`;
  }
  function sortBeamer(q, container, ctx) {
    const m = sortModel(q, ctx);
    const res = m.reveal && (m.all.length || m.part.length) ? `<p class="czm-sort-res">${m.all.length ? `<b>${esc(m.all.map(r => r.name).join(', '))}</b> alles richtig` : ''}${m.part.length ? `<span>${esc(m.part.slice(0, 6).map(r => `${shortName(r.name)} ${r.hits} / ${r.total}`).join(' · '))}</span>` : ''}</p>` : '';
    container.innerHTML = `<div class="czm czm-sort czm-sort-n${Math.min(m.items.length, 8)}${m.reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="czm-sort-row">${m.items.map((it, i) => `<div class="czm-sort-card" style="--i:${i}">${m.reveal ? `<span class="czm-sort-no">${i + 1}</span>` : ''}<b>${esc(it)}</b></div>`).join('')}</div>${m.reveal ? '' : '<p class="czm-sort-hint">◀ Bringt die Karten am Handy in die richtige Reihenfolge ▶</p>'}${res}</div>`;
  }
  function matchBeamer(q, container, ctx) {
    const m = matchModel(q, ctx);
    const players = list(ctx.players);
    const H = 92, G = 22, h = m.total * H + (m.total - 1) * G;
    const y = i => i * (H + G) + H / 2;
    const lines = m.links.filter(l => l.to >= 0).map(l => `<path d="M0,${y(l.from)} C130,${y(l.from)} 130,${y(l.to)} 260,${y(l.to)}"/>`).join('');
    const side = ctx.reveal && m.rows.length ? `<div class="czm-info czm-match-side"><small>Richtig zugeordnet</small>${m.rows.slice(0, 8).map(r => { const p = players.find(x => x.id === r.id) || { id: r.id, avatar: '' }; return `<div class="czm-match-p">${jeton(p, players, 's')}<span>${esc(shortName(r.name))}</span><b>${r.hits} / ${r.total}</b></div>`; }).join('')}${m.rows.length > 8 ? `<p>+ ${m.rows.length - 8} weitere</p>` : ''}</div>` : '';
    container.innerHTML = `<div class="czm czm-match${ctx.reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="czm-match-row"><div class="czm-match-board"><div class="czm-match-col">${m.lefts.map(l => `<div class="czm-match-l">${esc(l)}</div>`).join('')}</div><svg class="czm-match-lines" viewBox="0 0 260 ${h}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg><div class="czm-match-col">${m.rights.map(r => `<div class="czm-match-r">${esc(r)}</div>`).join('')}</div></div>${side}</div></div>`;
  }

  // ================================================================ Beamer: Casino-Gewand um die bisherige Darstellung
  /** Bisherige Darstellung zeichnen (Präsentation bzw. Spiel), dann Klassen + Info-Karte setzen */
  function dress(type, side) {
    return (q, container, ctx) => {
      const def = Types()?.get(type);
      if (!def) return false;
      if (def.game || !def.present) def.render(q, container, ctx, Kit()); else def.present(q, container, ctx, Kit());
      const shell = container.querySelector('.question-shell');
      if (!shell) return false;
      shell.classList.add('is-present', 'czm-dress', `czm-dress--${type}`);
      const extra = side ? side(q, ctx, shell) : '';
      let box = shell.querySelector(':scope > .czm-dress-side');
      if (extra) {
        if (!box) { box = document.createElement('aside'); box.className = 'czm-dress-side'; shell.append(box); }
        if (box.dataset.html !== extra) { box.dataset.html = extra; box.innerHTML = extra; }
      } else box?.remove();
      shell.classList.toggle('has-side', Boolean(extra));
      return true;
    };
  }
  const info = (title, body) => `<div class="czm-info"><small>${esc(title)}</small>${body}</div>`;
  const sides = {
    pinpoint: (q, ctx) => {
      if (!ctx.reveal) return info('Punktlandung', '<p>Zieht euren Kreis um die richtige Stelle – <b>kleiner = mehr Punkte</b>.</p>');
      const m = pinpointModel(q, ctx); const players = list(ctx.players);
      if (!m.best) return info('Kleinster Treffer', `<p>${m.total ? 'Niemand hat die Stelle eingekreist.' : 'Keine Kreise abgegeben.'}</p>`);
      const p = players.find(x => x.id === m.best.playerId) || { id: m.best.playerId };
      return info('Kleinster Treffer', `<div class="czm-best-row">${jeton(p, players, 'm')}<div><b>${esc(m.best.name)}</b><span>Kreis ${esc(fmtNum(Math.round(m.best.mark.rad * 10) / 10))} % – getroffen</span></div></div><p>${m.hits.length} von ${m.total} haben getroffen.${m.miss.length ? ` Daneben: ${esc(m.miss.slice(0, 3).map(e => shortName(e.name)).join(', '))}${m.miss.length > 3 ? ' …' : ''}.` : ''}</p>`);
    },
    hotspot: (q, ctx) => {
      if (!ctx.reveal) return info('Trefferzone', '<p>Tippt auf dem Handy auf die richtige Stelle im Bild.</p>');
      const m = hotspotModel(q, ctx);
      return info('Trefferzone', `<p><b>${m.hits.length} von ${m.total}</b> haben getroffen. Der goldene Kreis zeigt die richtige Stelle.</p>`);
    },
    // Stufen-Modi zeigen „Eingeloggt“ schon in ihrer Stufen-Leiste (wird per CSS zur Casino-Tafel)
    grid: () => info('Bingo-Regel', '<p>Jedes richtige Feld gibt Punkte – für jede Zeile, Spalte und Diagonale passt ein Begriff.</p>'),
    'gap-text': (q, ctx) => info(ctx.reveal ? 'Lösung' : 'Lückentext', ctx.reveal ? '<p>Der Moderator hat die Antworten geprüft – siehe unten.</p>' : `<p>Ergänzt das fehlende Wort auf dem Handy. ${Object.keys(ctx.answers || {}).length} von ${list(ctx.players).length} haben geantwortet.</p>`)
  };
  function stagesSide(q, ctx, cascade = false) {
    const m = stagesModel(q, ctx); const players = list(ctx.players);
    if (!m.logged.length) return info('Eingeloggt', `<p>${cascade ? 'Noch niemand – je früher, desto mehr Punkte.' : 'Noch niemand eingeloggt.'}</p>`);
    return info('Eingeloggt', `${m.logged.slice(0, 7).map(l => `<div class="czm-match-p">${jeton(l, players, 's')}<span>${esc(shortName(l.name))}</span><b>${cascade ? `nach Hinweis ${l.stage + 1}` : `Stufe ${l.stage + 1}`}</b></div>`).join('')}${m.logged.length > 7 ? `<p>+ ${m.logged.length - 7} weitere</p>` : ''}${cascade && !ctx.reveal ? '<p class="czm-muted">Lösung erst nach dem letzten Hinweis</p>' : ''}`);
  }
  /** Song-Enthüllung: Roulettekessel (dreht, solange ein Ausschnitt läuft) */
  function songBeamer(q, container, ctx) {
    if (!dress('song-reveal', null)(q, container, ctx)) return false;
    const shell = container.querySelector('.question-shell');
    if (!shell.querySelector(':scope > .czm-song-wheel') && M()?.rouletteHTML) {
      const box = document.createElement('div'); box.className = 'czm-song-wheel'; box.innerHTML = M().rouletteHTML('');
      box.querySelector('.czm-noaudio')?.remove();
      shell.prepend(box); M().mountRoulette(box);
    }
    return true;
  }

  // ================================================================ Handy
  const baseRender = (q, container, ctx) => Types()?.get(q.type)?.render(q, container, ctx, Kit());
  function pinpointPhone(q, container, ctx) {
    baseRender(q, container, ctx);
    const shell = container.querySelector('.question-shell'); shell?.classList.add('czm-phone-pin');
    const size = container.querySelector('input.pinpoint-size');
    if (!size || ctx.readOnly || ctx.reveal) return;
    const row = document.createElement('div'); row.className = 'czm-pin-btns';
    const nudge = d => { size.value = String(Math.min(Number(size.max), Math.max(Number(size.min), Number(size.value) + d))); size.dispatchEvent(new Event('input', { bubbles: true })); };
    [['Kleiner', () => nudge(-60)], ['Größer', () => nudge(60)], ['Neu', () => { ctx.onAnswer?.(null); pinpointPhone(q, container, Object.assign({}, ctx, { currentAnswer: null })); }]].forEach(([label, fn]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn czm-step'; b.textContent = label; b.addEventListener('click', fn); row.append(b);
    });
    container.querySelector('.pinpoint-controls')?.after(row);
  }
  /** Zuordnen am Handy: rechte Spalte als Sortierliste (ziehen + ▲▼) neben der festen linken Spalte */
  function matchPhone(q, container, ctx) {
    const sort = Types()?.get('sort');
    const lefts = list(q.lefts).length ? list(q.lefts).map(String) : list(q.pairs).map(p => String(p.left ?? ''));
    const rights = list(q.rights).length ? list(q.rights).map(String) : (Kit()?.seededShuffle ? Kit().seededShuffle(list(q.pairs).map(p => String(p.right ?? '')), q.id) : []);
    if (!sort || !lefts.length || lefts.length !== rights.length) return false; // dann bisherige Auswahlfelder
    const correct = list(q.pairs).length && list(q.pairs).every(p => p.right != null) ? list(q.pairs).map(p => String(p.right)) : null;
    const current = Array.isArray(ctx.currentAnswer) && ctx.currentAnswer.length === rights.length && ctx.currentAnswer.every(Boolean) ? ctx.currentAnswer : null;
    const fake = Object.assign({}, q, { type: 'sort', items: rights, correctOrder: ctx.reveal && correct ? correct : rights });
    sort.render(fake, container, Object.assign({}, ctx, { currentAnswer: current }), Kit());
    const shell = container.querySelector('.question-shell'); if (!shell) return false;
    shell.classList.add('czm-phone-match', 'question-type-matching');
    shell.querySelector('.pill--type') && (shell.querySelector('.pill--type').textContent = `${Types()?.get('matching')?.icon || '⇄'} Zuordnen`);
    const ol = shell.querySelector('.sort-list'); if (!ol) return true;
    const col = document.createElement('ol'); col.className = 'czm-match-lefts'; col.setAttribute('aria-hidden', 'true');
    col.innerHTML = lefts.map(l => `<li>${esc(l)}</li>`).join('');
    const wrap = document.createElement('div'); wrap.className = 'czm-match-phone'; ol.before(wrap); wrap.append(col, ol);
    const hint = shell.querySelector('.sort-hint'); if (hint) hint.textContent = '↕ Zieh die rechte Spalte passend zur linken (oder ▲▼).';
    return true;
  }

  // ================================================================ Themen-Brett und Einsatz-Finale (Bildschirme)
  /** Themen-Brett: Themen als Holz-Schilder, Felder als Filz-Kacheln, gewähltes Feld creme mit Cyan-Rand */
  function boardModel(state) {
    const S = window.SylasphereShow;
    const round = list(state?.quiz?.quiz?.rounds)[num(state?.currentRoundIndex)];
    const show = state?.show;
    if (!S || !round?.board || !show || show.kind !== 'board') return null;
    const b = round.board;
    const byCell = new Map(S.cells(round).map(c => [`${c.t}:${c.v}`, c]));
    const used = show.used || {};
    const cells = [];
    b.values.forEach((value, v) => b.topics.forEach((topic, t) => {
      const c = byCell.get(`${t}:${v}`);
      const u = c ? used[c.qid] : null;
      cells.push({ t, v, value, empty: !c, used: Boolean(u), right: Boolean(u?.correct), by: u?.by || '', shared: Boolean(u?.shared), picked: Boolean(c && show.current?.qid === c.qid), double: Boolean(c && !u && list(show.doubles).includes(c.qid) && show.current?.qid === c.qid && show.current?.double) });
    }));
    const by = show.current?.by || show.active || '';
    const cur = show.current ? { topic: b.topics[byCell.get([...byCell.keys()].find(k => byCell.get(k).qid === show.current.qid))?.t] || '', value: show.current.value, double: Boolean(show.current.double), shared: Boolean(show.current.shared), stake: show.current.stake } : null;
    const free = S.freeCells(show, round).filter(c => c.qid !== show.current?.qid).length;
    return { topics: b.topics, cols: b.topics.length, cells, phase: show.phase, by, next: S.nextUp ? S.nextUp(show) : '', cur, free, total: S.cells(round).length };
  }
  function boardScreen({ state }) {
    const m = boardModel(state);
    if (!m) return null;
    const players = list(state.players);
    const who = id => players.find(p => p.id === id) || null;
    const p = who(m.by);
    const title = m.phase === 'done' ? 'Das Brett ist abgeräumt' : m.phase === 'shared' ? 'Letzte Felder – alle spielen mit' : m.cur && p ? `${p.name} wählt: ${m.cur.topic} für ${m.cur.value}` : p ? `${p.name} ist am Zug` : 'Themen-Brett';
    const cells = m.cells.map(c => c.empty ? '<div class="czm-board-cell is-used"></div>' : `<div class="czm-board-cell${c.used ? ` is-used${c.right ? ' is-right' : ''}` : ''}${c.picked ? ' is-picked' : ''}">${esc(c.value)}${c.double ? '<span class="czm-board-double">💎</span>' : ''}${c.used ? `<span class="czm-board-by">${c.shared ? '👥 alle' : who(c.by) ? `${esc(avatar(who(c.by).avatar))} ${esc(shortName(who(c.by).name))}` : ''} ${c.right ? '✓' : '✗'}</span>` : ''}</div>`).join('');
    const next = who(m.next);
    const side = p && m.phase !== 'done' && m.phase !== 'shared' ? `<div class="czm-info"><small>Am Zug</small><div class="czm-best-row">${jeton(p, players, 'm')}<div><b>${esc(p.name)}</b>${next && m.phase === 'pick' ? `<span>danach: ${esc(next.name)}</span>` : ''}</div></div><p>Nur wer am Zug ist, antwortet. Irgendwo versteckt sich ein Doppelfeld. Keine Minuspunkte.</p></div>`
      : `<div class="czm-info"><small>Themen-Brett</small><p>${m.free ? `<b>${m.free}</b> von ${m.total} Feldern frei.` : 'Alle Felder gespielt.'}</p></div>`;
    return {
      key: JSON.stringify([state.show?.seq, m.phase, m.by, m.cur, m.cells.map(c => [c.used, c.right, c.picked]), players.map(x => [x.id, x.name, x.avatar])]),
      html: `<div class="czm czm-board">${`<div class="czm-head"><h1 class="czm-q">${esc(title)}</h1></div>`}${m.cur?.double ? `<div class="czm-board-double-banner">💎 Doppelfeld${m.cur.stake != null ? ` · Einsatz ${esc(m.cur.stake)} P` : ''}</div>` : ''}<div class="czm-board-row"><div class="czm-board-grid" style="--cols:${m.cols}">${m.topics.map(t => `<div class="czm-board-topic">${esc(t)}</div>`).join('')}${cells}</div>${side}</div></div>`
    };
  }
  /** Einsatz-Finale vor der Frage: „ALL-IN?“, Einsätze geheim, wer schon gesetzt hat */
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
    const cards = players.map(p => `<div class="czm-final-p${isSet(p) ? ' is-set' : ''}">${jeton(p, state.players, 'm')}<strong>${esc(p.name)}</strong><b>${Math.round(num(p.score))} P</b><em>${isSet(p) ? 'Einsatz gesetzt ✓' : 'überlegt noch …'}</em></div>`).join('');
    const cols = Math.min(6, Math.max(1, players.length));
    return {
      key: JSON.stringify([show.phase, Object.keys(set).sort(), players.map(p => [p.id, p.score, p.name, p.avatar])]),
      html: `<div class="cz-scene czm czm-final"><span class="czm-final-kicker">Letzte Frage · Einsatz-Finale</span><div class="czm-allin" aria-hidden="true"><span class="cz-jeton" style="--chip:#c62f36"></span><b>All-in?</b><span class="cz-jeton" style="--chip:#2463c7"></span></div><h1>${show.phase === 'wager' ? 'Setzt eure Chips' : 'Die Einsätze stehen'}</h1><p class="czm-final-rules">Thema: <b>${esc(q.category || '–')}</b> · Jeder setzt geheim 0 bis alle eigenen Punkte. Richtig: <span class="is-plus">+ Einsatz</span> · Falsch: <span class="is-minus">− Einsatz</span>.${lead && second ? `<br>${esc(lead.name)} ${gap > 0 ? `führt mit ${gap} Punkten` : 'liegt gleichauf'} – jetzt ist noch alles drin.` : ''}</p><div class="czm-final-players" style="--cols:${cols}">${cards}</div></div>`
    };
  }
  /** Einsatz-Finale Auflösung: aufgedeckt (links), jetzt (Mitte), noch verdeckt (rechts) – vom Letzten zum Ersten */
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
    const item = r => `<div class="czm-finrev-item">${jeton(who(r.id), players, 's')}<span>${esc(who(r.id).name)}</span><em class="${r.correct ? 'is-up' : r.stake ? 'is-down' : ''}">${r.correct ? '+' : r.stake ? '−' : '±'}${Math.round(r.stake)}</em><b>${Math.round(r.after)}</b></div>`;
    const hidden = r => `<div class="czm-finrev-item is-hidden">${jeton(who(r.id), players, 's')}<span>${esc(who(r.id).name)}</span><b>${Math.round(r.before)}</b><em>Einsatz verdeckt</em></div>`;
    const p = who(row.id);
    const lastName = later.length ? who(later[later.length - 1].id).name : '';
    return {
      key: JSON.stringify([index, rows.map(r => [r.id, r.after, r.correct]), players.map(x => [x.id, x.name, x.avatar])]),
      html: `<div class="czm czm-finrev"><div class="czm-finrev-sol"><small>Lösung</small><b>${esc(sol || '–')}</b></div><div class="czm-finrev-row"><div class="czm-finrev-col"><small>Aufgedeckt</small>${done.map(item).join('') || '<p class="czm-finrev-note">Noch niemand.</p>'}</div><div class="czm-finrev-now"><small>Jetzt</small><div class="czm-finrev-card">${jeton(p, players, 'xl')}<strong>${esc(p.name)}</strong><span class="czm-finrev-ans">Antwort: ${esc(row.answer)}</span><div class="czm-finrev-stake">setzt <b>${Math.round(row.stake)}</b></div><span class="czm-finrev-verdict ${row.correct ? 'is-right' : 'is-wrong'}">${row.correct ? `Richtig! +${Math.round(row.stake)}` : `Falsch – ${Math.round(row.stake)}`}</span></div><div class="czm-finrev-score">${Math.round(row.before)} → ${Math.round(row.after)}${top ? '<em>übernimmt Platz 1</em>' : ''}</div></div><div class="czm-finrev-col"><small>Noch verdeckt</small>${later.map(hidden).join('') || '<p class="czm-finrev-note">Alle aufgedeckt.</p>'}${later.length ? `<p class="czm-finrev-note">Aufgedeckt wird vom Letzten zum Ersten. ${esc(lastName)} kommt zum Schluss.</p>` : ''}</div></div></div>`
    };
  }

  // ================================================================ Registrieren
  const api = { hlModel, sortModel, matchModel, pinpointModel, hotspotModel, stagesModel, boardModel, shortName };
  window.SylasphereCasinoModes2 = api;
  const D = window.SylasphereDesigns;
  if (D?.registerScene) {
    D.registerScene(ID, 'higher-lower', { beamer: hlBeamer, live: true });
    D.registerScene(ID, 'sort', { beamer: sortBeamer });
    D.registerScene(ID, 'matching', { beamer: matchBeamer, phone: matchPhone });
    D.registerScene(ID, 'pinpoint', { beamer: dress('pinpoint', sides.pinpoint), phone: pinpointPhone, reveal: false });
    D.registerScene(ID, 'hotspot', { beamer: dress('hotspot', sides.hotspot), reveal: false });
    D.registerScene(ID, 'song-reveal', { beamer: songBeamer, reveal: false });
    D.registerScreen?.(ID, 'show-board', boardScreen);
    D.registerScreen?.(ID, 'final-wager', finalWagerScreen);
    D.registerScreen?.(ID, 'final-reveal', finalRevealScreen);
    ['image-reveal', 'clue-cascade', 'grid', 'gap-text', 'ranking', 'target-sum', 'near-miss', 'letter-quiz'].forEach(t => D.registerScene(ID, t, { beamer: dress(t, sides[t]), reveal: false }));
  }
})();
