(function () {
  'use strict';

  /*
   * Casino-Nacht – Szenen Paket 1 (v48)
   * ------------------------------------------------------------------
   * Umsetzung der Vorlagen design/vorlagen/casino/ (Main, RundenIntro, Leiste12/FrageMC, Zwischenstand,
   * Siegerehrung, HandyErgebnis) mit echten Spieldaten. Nur Darstellung: Spiellogik und Daten kommen
   * unverändert aus Engine, SylasphereStandings und SylasphereHighlights.
   *
   * Registriert Bildschirme über SylasphereDesigns.registerScreen('casino', …) – siehe js/core/designs.js.
   * Die Modelle (lobbyModel, introModel, barLayout, towersModel, awards …) sind ohne DOM und in Node getestet.
   * Bewegung: alle Animationen haben eine ruhige Variante (html[data-motion="reduced"] in scenes/casino.css,
   * FLIP-Platztausch im Zwischenstand nur bei voller Bewegung).
   */

  const ID = 'casino';
  // Jeton-Farben: Tokens chip-red/blue/green/black/purple + drei eigene Ergänzungen
  const CHIPS = ['#c62f36', '#2463c7', '#1b7a45', '#1c1c1c', '#6d42b0', '#b5651d', '#0f7c86', '#8a1c4a'];
  const SUITS = ['♠', '♥', '♦', '♣'];

  const App = () => window.SchmobinApp;
  const Quiz = () => window.SchmobinQuiz;
  const esc = v => (App()?.escapeHTML ? App().escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const avatar = a => (App()?.avatar ? App().avatar(a) : (a || '🙂'));
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const reduced = () => Boolean(window.SylasphereThemes?.reducedMotion?.());
  const list = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  /** v65: gewertete Fragen ohne Probefragen */
  const countedList = state => (window.SchmobinQuiz?.countedIds ? [...window.SchmobinQuiz.countedIds(state)] : list(state?.scoredQuestionIds));

  // ---------------------------------------------------------------- Jetons
  /** Feste Jeton-Farbe pro Spieler: Reihenfolge des Beitritts (bleibt das ganze Spiel gleich) */
  function chipIndex(players, pid) {
    const order = list(players).slice().sort((a, b) => num(a.joinedAt) - num(b.joinedAt) || String(a.id).localeCompare(String(b.id)));
    const i = order.findIndex(p => p.id === pid);
    return i < 0 ? 0 : i % CHIPS.length;
  }
  const chipColor = (players, pid) => CHIPS[chipIndex(players, pid)];
  function jeton(player, players, size = 'm', extra = '') {
    return `<span class="cz-jeton cz-jeton--${size}" style="--chip:${chipColor(players, player.id)}"${extra}>${esc(avatar(player.avatar))}</span>`;
  }

  // ---------------------------------------------------------------- Lobby (Vorlage Main)
  /** Plätze rund um den ovalen Tisch (Prozent der Tischfläche), Start oben, im Uhrzeigersinn */
  function seats(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, n);
      out.push({ x: Math.round((50 + 40 * Math.cos(a)) * 10) / 10, y: Math.round((50 + 43 * Math.sin(a)) * 10) / 10 });
    }
    return out;
  }
  const LOBBY_MAX = 20;
  /** → { title, count, players[{id,name,avatar,chip,x,y}], more, size, modes[], modesMore } */
  function lobbyModel(state) {
    const players = list(state?.players).slice().sort((a, b) => num(a.joinedAt) - num(b.joinedAt));
    const shown = players.length > LOBBY_MAX ? players.slice(0, LOBBY_MAX - 1) : players;
    const more = players.length - shown.length;
    const pos = seats(shown.length + (more ? 1 : 0));
    const Modes = window.SylasphereModes;
    const ids = Modes ? Modes.inQuiz(state?.quiz) : [];
    const modes = ids.map(id => Modes.get(id)).filter(Boolean).map(m => m.label);
    return {
      title: state?.quiz?.quiz?.title || 'Quiz', count: players.length,
      players: shown.map((p, i) => ({ id: p.id, name: p.name, avatar: p.avatar, chip: chipColor(players, p.id), x: pos[i].x, y: pos[i].y, away: p.active === false })),
      more: more ? { count: more, x: pos[pos.length - 1].x, y: pos[pos.length - 1].y } : null,
      size: shown.length > 12 ? 's' : 'm',
      modes: modes.slice(0, 5), modesMore: Math.max(0, modes.length - 5)
    };
  }
  const lobbySeen = new Set();
  let lobbyCode = '';
  function lobbyHTML(state, transport) {
    const m = lobbyModel(state);
    if (lobbyCode !== state.code) { lobbyCode = state.code; lobbySeen.clear(); }
    const first = !lobbySeen.size;
    const Join = window.SylasphereJoin;
    const url = Join ? Join.joinUrl(state.code, transport) : '';
    let shortUrl = '';
    try { shortUrl = new URL('./', location.href).href.replace(/^https?:\/\//, '').replace(/\/$/, ''); } catch (_) {}
    const seatsHTML = m.players.map(p => {
      const isNew = !first && !lobbySeen.has(p.id);
      return `<div class="cz-seat${isNew ? ' is-new' : ''}${p.away ? ' is-away' : ''}" style="left:${p.x}%;top:${p.y}%" data-pid="${esc(p.id)}"><span class="cz-jeton cz-jeton--${m.size === 's' ? 'l' : 'xl'}" style="--chip:${p.chip}" data-morph="p-${esc(p.id)}">${esc(avatar(p.avatar))}</span><strong>${esc(p.name)}</strong></div>`;
    }).join('') + (m.more ? `<div class="cz-seat cz-seat--more" style="left:${m.more.x}%;top:${m.more.y}%"><span class="cz-jeton cz-jeton--l" style="--chip:#9c7a2c">+${m.more.count}</span><strong>weitere</strong></div>` : '');
    const html = `<div class="cz-scene cz-lobby cz-size-${m.size}">
      <div class="cz-head"><div class="cz-head-title">${esc(m.title)} · Casino-Nacht</div><div class="cz-head-count">${m.count === 1 ? '1 Spieler' : `${m.count} Spieler`} am Tisch</div></div>
      <div class="cz-lobby-main">
        <div class="cz-table-area"><div class="cz-table"><div class="cz-table-center"><span class="cz-table-label">Platz nehmen</span><span class="cz-neon-code" data-morph="code">${esc(state.code)}</span>${m.count ? '' : '<span class="cz-table-empty">Noch niemand am Tisch – QR-Code scannen!</span>'}</div></div>${seatsHTML}</div>
        <div class="cz-qr"><div class="cz-qr-box">${Join && url ? Join.svg(url) : ''}</div><span class="cz-qr-title">Scannen &amp; mitspielen</span><span class="cz-qr-alt">oder <b>${esc(shortUrl)}</b> öffnen<br>und den Code eingeben</span></div>
      </div>
      <div class="cz-today">${m.modes.length ? `Heute am Tisch: <b>${m.modes.map(esc).join(' · ')}</b>${m.modesMore ? ` <span>+ ${m.modesMore} weitere</span>` : ''}` : ''}</div>
    </div>`;
    m.players.forEach(p => lobbySeen.add(p.id));
    // Neu zeichnen nur, wenn sich die Daten ändern (nicht wegen der Plopp-Markierung)
    return { html, key: JSON.stringify([state.code, transport, m.players.map(p => [p.id, p.name, p.avatar, p.away]), m.more?.count || 0, m.modes, m.modesMore]) };
  }

  // ---------------------------------------------------------------- Runden-Intro (Vorlage RundenIntro)
  /** Häufigstes Thema einer Runde (bei Gleichstand das erste) */
  function topicOf(round) {
    const counts = new Map();
    list(round?.questions).forEach(q => { const c = String(q.category || '').trim(); if (c) counts.set(c, (counts.get(c) || 0) + 1); });
    let best = '', n = 0;
    counts.forEach((v, k) => { if (v > n) { best = k; n = v; } });
    return best || 'Gemischt';
  }
  /** Schriftgröße der Walze nach Textlänge – lieber kleiner und umbrechen als abschneiden */
  function reelSize(text) { const l = String(text).length; return l <= 8 ? 'l' : l <= 11 ? 'm' : l <= 16 ? 's' : 'xs'; }
  /** → { first, roundNo, roundsTotal, roundTitle, topic, count, reels[3], modes[], questionNo, total, mode, points } */
  function introModel(state, current) {
    const rounds = list(state?.quiz?.quiz?.rounds);
    const ri = num(state?.currentRoundIndex), qi = num(state?.currentQuestionIndex);
    const round = rounds[ri] || {};
    const count = list(round.questions).length;
    const Q = Quiz();
    const labels = [];
    list(round.questions).forEach(q => { const l = Q?.TYPE_LABELS?.[q.type] || q.type; if (l && !labels.includes(l)) labels.push(l); });
    let questionNo = qi + 1; for (let i = 0; i < ri; i++) questionNo += list(rounds[i]?.questions).length;
    const total = rounds.reduce((s, r) => s + list(r?.questions).length, 0);
    const q = current?.question || list(round.questions)[qi] || {};
    const topic = topicOf(round);
    const reels = [`Runde ${ri + 1}`, topic, `${count} ${count === 1 ? 'Frage' : 'Fragen'}`];
    return {
      first: qi === 0, roundNo: ri + 1, roundsTotal: rounds.length, roundTitle: round.title || `Runde ${ri + 1}`, topic, count,
      reels: reels.map(t => ({ text: t, size: reelSize(t) })),
      modes: labels.slice(0, 5), modesMore: Math.max(0, labels.length - 5),
      questionNo, total, category: q.category || topic, mode: Q?.TYPE_LABELS?.[q.type] || q.type || '', icon: Q?.TYPE_ICONS?.[q.type] || '',
      points: Q?.pointsLabel ? Q.pointsLabel(q) : ''
    };
  }
  const FILL = ['♣', '7', '♦', '♥', '♠', '7', '♦', '♣', '♥'];
  function reelHTML(reel, i) {
    const filler = FILL.slice(i, i + 6).concat(FILL.slice(0, Math.max(0, i + 6 - FILL.length)));
    const items = filler.map(s => `<span class="cz-reel-item is-fill"><i>${esc(s)}</i></span>`).join('');
    const top = SUITS[(i + 3) % 4], bottom = SUITS[(i + 1) % 4];
    return `<div class="cz-reel"><div class="cz-reel-strip" style="--n:${filler.length};--d:${1.3 + i * 0.45}s">${items}<span class="cz-reel-item is-final"><small>${top}</small><b class="cz-reel-text cz-reel-text--${reel.size}">${esc(reel.text)}</b><small>${bottom}</small></span></div></div>`;
  }
  function bulbs(n) { return Array.from({ length: n }, (_, i) => `<i class="${i % 2 ? 'is-odd' : ''}"></i>`).join(''); }
  function introHTML(state, current) {
    const m = introModel(state, current);
    if (!m.first) {
      const suit = SUITS[(m.questionNo - 1) % 4], red = suit === '♥' || suit === '♦' ? ' is-red' : '';
      return { key: `q:${m.questionNo}:${m.category}:${m.mode}`, html: `<div class="cz-scene cz-deal"><span class="cz-neon-cyan">Nächste Karte</span><div class="cz-deal-card"><span class="cz-deal-corner${red}">${suit}</span><small>Frage ${m.questionNo} / ${m.total}</small><h1>${esc(m.category)}</h1><p>${esc(m.icon)} ${esc(m.mode)}${m.points ? ` · ${esc(m.points)}` : ''}</p><span class="cz-deal-corner is-bottom${red}">${suit}</span></div><div class="cz-deal-round">${esc(m.roundTitle)}</div></div>` };
    }
    return {
      key: `r:${m.roundNo}:${m.reels.map(r => r.text).join('|')}`,
      html: `<div class="cz-scene cz-intro"><span class="cz-neon-cyan">${m.roundNo === 1 ? 'Die Karten werden gemischt' : 'Nächster Tisch'}</span>
        <div class="cz-slot" role="img" aria-label="${esc(m.reels.map(r => r.text).join(' · '))}"><div class="cz-bulbs">${bulbs(22)}</div><div class="cz-reels">${m.reels.map(reelHTML).join('')}</div><div class="cz-slot-plate">${esc(roundLabel(m.roundNo, m.roundTitle))}</div><div class="cz-bulbs">${bulbs(22)}</div></div>
        <div class="cz-intro-modes">${m.modes.map(esc).join(' · ')}${m.modesMore ? ` · + ${m.modesMore} weitere` : ''}</div></div>`
    };
  }

  // ---------------------------------------------------------------- Spielerleiste (Vorlagen FrageMC + Leiste12)
  /** bis 6 einzeilig, 7–12 zweizeilig, ab 13 die besten 11 + „+n weitere“ */
  function barLayout(n) {
    n = Math.max(0, num(n));
    if (n <= 6) return { rows: 1, cols: Math.max(1, n), shown: n, more: 0 };
    if (n <= 12) return { rows: 2, cols: Math.ceil(n / 2), shown: n, more: 0 };
    return { rows: 2, cols: 6, shown: 11, more: n - 11 };
  }
  function barModel(state, current) {
    const players = list(state?.players);
    const ranked = App()?.rankPlayers ? App().rankPlayers(players) : players.slice().sort((a, b) => num(b.score) - num(a.score));
    const layout = barLayout(ranked.length);
    const qid = current?.question?.id;
    const answers = (qid && state?.answers?.[qid]) || {};
    const started = Boolean(state?.questionStartedAt);
    const resolved = Boolean(qid && list(state?.scoredQuestionIds).includes(qid));
    return {
      layout, started, resolved,
      items: ranked.slice(0, layout.shown).map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: Math.round(num(p.score)), place: p.place, chip: chipColor(players, p.id), answered: Boolean(answers[p.id]), gain: resolved ? Math.round(num(answers[p.id]?.awardedPoints)) : 0 })),
      practice: Boolean(Quiz()?.currentIsPractice?.(state, current?.question)) // v65: Probefrage – Zuwachs nur „(Probe)“
    };
  }
  function barHTML(state, current) {
    const m = barModel(state, current);
    if (!m.items.length) return '';
    const items = m.items.map(p => `<div class="cz-bar-item" data-pid="${esc(p.id)}" data-morph="p-${esc(p.id)}"><span class="cz-jeton cz-jeton--s" style="--chip:${p.chip}">${esc(avatar(p.avatar))}</span><div class="cz-bar-text"><span class="cz-bar-name">${esc(p.name)}</span><span class="cz-bar-score"><b>${p.score}</b>${m.started ? `<i class="cz-dot${p.answered ? ' is-on' : ''}" title="${p.answered ? 'hat geantwortet' : 'noch keine Antwort'}"></i>` : ''}${p.gain > 0 ? (m.practice ? `<em class="is-practice">+${p.gain} (Probe)</em>` : `<em>+${p.gain}</em>`) : ''}</span></div></div>`).join('');
    const more = m.layout.more ? `<div class="cz-bar-item cz-bar-more"><span class="cz-jeton cz-jeton--s" style="--chip:#9c7a2c">+${m.layout.more}</span><span class="cz-bar-name">+${m.layout.more} weitere</span></div>` : '';
    return `<div class="cz-bar cz-bar--rows${m.layout.rows}" style="--cols:${m.layout.cols + (m.layout.more && m.layout.cols * m.layout.rows <= m.layout.shown ? 1 : 0)}">${items}${more}</div>`;
  }

  // ---------------------------------------------------------------- Zwischenstand (Vorlage Zwischenstand)
  /** „Runde 2 · Bauchgefühl“ – ohne doppeltes „Runde 2 · Runde 2 …“, wenn der Titel schon so beginnt */
  function roundLabel(no, title) { const t = String(title || '').trim(); return !t ? `Runde ${no}` : /^runde\s*\d/i.test(t) ? t : `Runde ${no} · ${t}`; }
  // v55: Chip-Türme nur für Platz 1–3, alle übrigen kompakt darunter (nie „+n weitere“)
  const TOWER_MAX = 3, TOWER_PX = 330, TOWER_PX_REST = 200, CHIP_PX = 12;
  /** → { roundNo, roundTitle, nextTitle, nextCount, towers[{…, chips, startOrder, order}], more } */
  function towersModel(view, players) {
    if (!view) return null;
    const rows = view.rows.slice(0, TOWER_MAX);
    const restRows = view.rows.slice(TOWER_MAX);
    const towerPx = restRows.length ? TOWER_PX_REST : TOWER_PX;
    const lead = Math.max(1, ...view.rows.map(r => Math.max(0, r.score)));
    const prevOrder = rows.slice().sort((a, b) => (a.prevPlace ?? 999) - (b.prevPlace ?? 999) || num(b.prevScore) - num(a.prevScore));
    const towers = rows.map((r, i) => {
      const px = Math.round(Math.max(0, r.score) / lead * towerPx);
      return {
        id: r.id, name: r.name, avatar: r.avatar, score: Math.round(r.score), prevScore: Math.round(num(r.prevScore)), place: r.place,
        chip: chipColor(players || view.rows, r.id), chips: r.score > 0 ? Math.max(1, Math.round(px / CHIP_PX)) : 0,
        lead: r.place === 1, move: window.SylasphereStandings?.moveLabel(r) ?? '', moveClass: window.SylasphereStandings?.moveClass(r) ?? 'none',
        order: i, startOrder: view.hasArrows ? prevOrder.indexOf(r) : i
      };
    });
    return { roundNo: view.roundNo, roundTitle: view.roundTitle, nextTitle: view.nextTitle, nextCount: view.nextCount, towers,
      rest: restRows.map(r => ({ id: r.id, name: r.name, avatar: r.avatar, score: Math.round(r.score), place: r.place, chip: chipColor(players || view.rows, r.id), move: window.SylasphereStandings?.moveLabel(r) ?? '', moveClass: window.SylasphereStandings?.moveClass(r) ?? 'none' })),
      more: 0, swaps: towers.some(t => t.order !== t.startOrder) };
  }
  function standingsHTML(state, view) {
    const m = towersModel(view, state?.players);
    if (!m) return null;
    const calm = reduced();
    const start = calm || !m.swaps ? m.towers : m.towers.slice().sort((a, b) => a.startOrder - b.startOrder);
    const towers = start.map(t => `<div class="cz-tower${t.lead ? ' is-lead' : ''}" data-pid="${esc(t.id)}" data-morph="p-${esc(t.id)}" data-order="${t.order}"><span class="cz-tower-lead">${t.lead ? 'Führt' : ''}</span><span class="cz-tower-move is-${t.moveClass}">${esc(t.move === '–' ? '' : t.move)}</span><b class="cz-tower-score" data-count-from="${t.prevScore}" data-count-to="${t.score}">${t.score}</b><div class="cz-stack" style="--chip:${t.chip}">${Array.from({ length: t.chips }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div><span class="cz-jeton cz-jeton--m" style="--chip:${t.chip}">${esc(avatar(t.avatar))}</span><span class="cz-tower-name">${esc(t.name)}</span></div>`).join('');
    const next = m.nextTitle ? `Weiter mit <b>${esc(roundLabel(m.roundNo + 1, m.nextTitle))}</b>${m.nextCount ? ` · ${m.nextCount} ${m.nextCount === 1 ? 'Frage' : 'Fragen'}` : ''}` : '';
    return {
      key: JSON.stringify([state.standings?.at, m.towers.map(t => [t.id, t.score, t.name, t.avatar]), m.rest.map(r => [r.id, r.score, r.name, r.avatar])]),
      html: `<div class="cz-scene cz-standings"><div class="cz-head"><div class="cz-head-title">Zwischenstand nach ${esc(roundLabel(m.roundNo, m.roundTitle))}</div></div><h1 class="cz-standings-title">Die Türme wachsen</h1><div class="cz-towers cz-towers--${Math.min(m.towers.length, TOWER_MAX)}">${towers}</div>${m.rest.length ? `<div class="cz-rest" style="--cols:${m.rest.length > 14 ? 3 : m.rest.length > 5 ? 2 : 1}">${m.rest.map(r => `<div class="cz-rest-row" data-pid="${esc(r.id)}"><b>${r.place}</b><span class="cz-rest-move is-${r.moveClass}">${esc(r.move === '–' ? '' : r.move)}</span><span class="cz-jeton cz-jeton--s" style="--chip:${r.chip}">${esc(avatar(r.avatar))}</span><span class="cz-rest-name">${esc(r.name)}</span><b class="cz-rest-score">${r.score}</b></div>`).join('')}</div>` : ''}<div class="cz-standings-foot">${next ? `<span>${next}</span>` : ''}</div></div>`,
      mount: el => {
        window.SylasphereStandings?.animate(el, calm ? 0 : 1400);
        if (calm || !m.swaps) return;
        setTimeout(() => flipReorder(el.querySelector('.cz-towers')), 1500);
      }
    };
  }
  /** Plätze tauschen: Türme gleiten an ihren neuen Platz (FLIP) */
  function flipReorder(box) {
    if (!box || !box.isConnected) return;
    const items = [...box.children];
    const first = new Map(items.map(el => [el, el.getBoundingClientRect()]));
    items.slice().sort((a, b) => num(a.dataset.order) - num(b.dataset.order)).forEach(el => box.append(el));
    items.forEach(el => {
      const a = first.get(el), b = el.getBoundingClientRect();
      const scale = box.getBoundingClientRect().width / (box.offsetWidth || 1) || 1;
      const dx = (a.left - b.left) / scale;
      if (!dx) return;
      el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.65,0,.35,1)' });
    });
  }

  // ---------------------------------------------------------------- Siegerehrung (Vorlage Siegerehrung)
  /** Längste Serie richtiger Antworten (Punkte > 0) in Spielreihenfolge */
  function streaks(state) {
    const Q = Quiz();
    const qs = Q?.allQuestions ? Q.allQuestions(state.quiz) : list(state?.quiz?.quiz?.rounds).flatMap(r => list(r.questions));
    const scored = new Set(countedList(state)); // v65: ohne Probefragen
    const best = {}, cur = {};
    qs.filter(q => scored.has(q.id)).forEach(q => {
      list(state.players).forEach(p => {
        const ok = num(state.answers?.[q.id]?.[p.id]?.awardedPoints) > 0;
        cur[p.id] = ok ? (cur[p.id] || 0) + 1 : 0;
        best[p.id] = Math.max(best[p.id] || 0, cur[p.id]);
      });
    });
    return best;
  }
  /** Vier Auszeichnungen aus den echten Spieldaten: Highlights des Abends, ergänzt um Glückssträhne und Stammgast */
  function awards(state, max = 4) {
    const out = [];
    const seen = new Set();
    list(state?.highlights).forEach(c => { if (out.length < max && c && !seen.has(c.title)) { seen.add(c.title); out.push({ title: c.title, names: list(c.names), detail: c.detail || '' }); } });
    const names = Object.fromEntries(list(state?.players).map(p => [p.id, p.name]));
    if (out.length < max) {
      const s = streaks(state);
      const top = Math.max(0, ...Object.values(s));
      if (top >= 2) { const ids = Object.keys(s).filter(id => s[id] === top && names[id]); out.push({ title: 'Glückssträhne', names: ids.slice(0, 2).map(id => names[id]), detail: `${top} richtige in Folge` }); }
    }
    if (out.length < max) {
      const counts = {};
      countedList(state).forEach(qid => Object.keys(state.answers?.[qid] || {}).forEach(pid => { if (names[pid]) counts[pid] = (counts[pid] || 0) + 1; }));
      const top = Math.max(0, ...Object.values(counts));
      if (top > 0) { const ids = Object.keys(counts).filter(id => counts[id] === top); out.push({ title: 'Stammgast', names: ids.slice(0, 2).map(id => names[id]), detail: `${top} ${top === 1 ? 'Antwort' : 'Antworten'} abgegeben` }); }
    }
    if (out.length < max) {
      const ranked = App()?.rankPlayers ? App().rankPlayers(list(state?.players)) : [];
      const last = ranked[ranked.length - 1];
      if (last && ranked.length > 1 && !out.some(a => a.title === 'Chip-Leader')) out.push({ title: 'Chip-Leader', names: ranked.filter(p => p.place === 1).slice(0, 2).map(p => p.name), detail: `${Math.round(num(ranked[0].score))} P am Ende` });
    }
    return out.slice(0, max);
  }
  function ceremonyModel(state, ranked) {
    ranked = ranked || (App()?.rankPlayers ? App().rankPlayers(list(state?.players)) : []);
    const winners = ranked.filter(p => p.place === 1);
    const title = !ranked.length ? 'Spiel beendet' : winners.length > 1 ? `${winners.slice(0, 3).map(p => p.name).join(' & ')} teilen den Jackpot` : `${ranked[0].name} gewinnt`;
    const top = ranked.slice(0, 3);
    const podium = [top[1], top[0], top[2]].filter(Boolean).map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: Math.round(num(p.score)), place: p.place, slot: Math.min(3, p.place || 3), chip: chipColor(state?.players, p.id) }));
    return { title, tie: winners.length > 1, podium, awards: awards(state) };
  }
  function ceremonyHTML(state, ranked) {
    const m = ceremonyModel(state, ranked);
    const sevens = [0, 1, 2].map(i => `<span class="cz-seven"><span class="cz-seven-strip" style="--d:${1 + i * 0.4}s">${['♣', '♦', '♥', '♠', '7'].map(s => `<b>${s}</b>`).join('')}</span></span>`).join('');
    const podium = m.podium.map(p => `<div class="cz-podium-place is-${p.slot}"><span class="cz-jeton cz-jeton--${p.slot === 1 ? 'xxl' : 'xl'}" style="--chip:${p.chip}">${esc(avatar(p.avatar))}</span><span class="cz-podium-name">${esc(p.name)}</span><span class="cz-podium-score">${p.score} P</span><div class="cz-podium-block">${p.place}</div></div>`).join('');
    const awardsHTML = m.awards.map((a, i) => `<div class="cz-award" style="--i:${i}"><small>${esc(a.title)}</small><strong>${esc(a.names.join(' & '))}</strong><span>${esc(a.detail)}</span></div>`).join('');
    return {
      key: JSON.stringify([m.podium.map(p => [p.id, p.score, p.name, p.avatar]), m.awards]),
      html: `<div class="cz-scene cz-ceremony"><span class="cz-jackpot-label">Jackpot</span><div class="cz-sevens" aria-label="7 7 7">${sevens}</div><h1 class="cz-winner">${esc(m.title)}</h1><div class="cz-podium">${podium}</div>${awardsHTML ? `<div class="cz-awards">${awardsHTML}</div>` : ''}</div>`
    };
  }

  // ---------------------------------------------------------------- Handy-Ergebnis (Vorlage HandyErgebnis)
  function phoneResultModel(ctx) {
    const { state, playerId, record, solution, current } = ctx || {};
    const points = Math.round(num(record?.awardedPoints));
    const S = window.SylasphereStandings;
    const t = S && state ? S.phoneText(S.view(state), playerId) : null;
    const practice = Boolean(Quiz()?.currentIsPractice?.(state, current?.question)); // v65: Probefrage – zählt nicht
    return {
      verdict: practice && record && points > 0 ? 'Richtig!' : !record ? 'Keine Antwort' : points > 0 ? 'Richtig' : 'Daneben', practice, points, hasRecord: Boolean(record), solution: solution || '',
      detail: record?.scoreDetail || '',
      place: t ? { place: t.place, gapText: t.gapText, moveText: t.moveText, moveClass: t.moveClass } : null
    };
  }
  function phoneResultHTML(ctx) {
    const m = phoneResultModel(ctx);
    const gain = m.practice && m.points > 0 ? `Du hättest +${m.points} bekommen` : m.points > 0 ? `+${m.points}` : m.hasRecord ? '±0' : '–';
    const probe = m.practice ? `<span class="cz-result-practice">🧪 Probefrage – zählt nicht</span>` : '';
    return `<div class="cz-result${m.points > 0 ? ' is-win' : ''}"><span class="cz-result-verdict">${esc(m.verdict)}</span><b class="cz-result-points${m.practice && m.points > 0 ? ' is-practice' : ''}">${gain}</b>${probe}${m.solution ? `<span class="cz-result-solution">Lösung · ${esc(m.solution)}</span>` : ''}${m.detail ? `<small>${esc(m.detail)}</small>` : ''}</div>${m.place ? `<div class="cz-place"><span>Dein Platz</span><strong>${esc(m.place.gapText)}</strong>${m.place.moveText ? `<em class="is-${m.place.moveClass}">${esc(m.place.moveText)}</em>` : ''}</div>` : ''}`;
  }

  // ---------------------------------------------------------------- Registrieren
  /** v68: Fortschritt als Chip-Stapel neben dem Code-Schild – wächst mit dem Quiz, höchstens 10 Chips */
  const CHIP_COLORS = ['#e3364b', '#1f8f5f', '#2a5bd7', '#111', '#c9a227'];
  function chipCount(p) { const v = Number(p?.value); return Number.isFinite(v) ? Math.max(0, Math.min(10, Math.round(v * 10))) : 0; }
  function chipStackHTML(p) {
    const n = chipCount(p);
    const chips = Array.from({ length: n }, (_, i) => `<i class="cz-pchip${i === n - 1 ? ' is-top' : ''}" style="--i:${i};--c:${CHIP_COLORS[i % CHIP_COLORS.length]}"></i>`).join('');
    return { key: `chips:${n}`, html: `<span class="cz-pstack" data-chips="${n}" title="Fortschritt ${Math.round((Number(p?.value) || 0) * 100)} %">${chips}</span>` };
  }
  const api = { chipCount, chipStackHTML, CHIPS, SUITS, roundLabel, chipIndex, chipColor, jeton, seats, lobbyModel, lobbyHTML, topicOf, reelSize, introModel, introHTML, barLayout, barModel, barHTML, towersModel, standingsHTML, streaks, awards, ceremonyModel, ceremonyHTML, phoneResultModel, phoneResultHTML };
  window.SylasphereCasino = api;
  const D = window.SylasphereDesigns;
  if (D?.registerScreen) {
    D.registerScreen(ID, 'lobby', ({ state, transport }) => (state ? lobbyHTML(state, transport) : null));
    D.registerScreen(ID, 'progress', ({ progress }) => chipStackHTML(progress)); // v68
    D.registerScreen(ID, 'round-intro', ({ state, current }) => (state && current?.question ? introHTML(state, current) : null));
    D.registerScreen(ID, 'player-bar', ({ state, current }) => (state ? barHTML(state, current) : null));
    D.registerScreen(ID, 'standings', ({ state, view }) => (state && view ? standingsHTML(state, view) : null));
    D.registerScreen(ID, 'ceremony', ({ state, ranked }) => (state ? ceremonyHTML(state, ranked) : null));
    D.registerScreen(ID, 'phone-result', ctx => (ctx?.state ? phoneResultHTML(ctx) : null));
  }
})();
