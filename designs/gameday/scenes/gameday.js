(function () {
  'use strict';

  /*
   * Gameday – Szenen Paket 1 (v58)
   * ------------------------------------------------------------------
   * Umsetzung der Vorlagen design/vorlagen/gameday/ (Main, RundenIntro, Leiste12, Zwischenstand, Siegerehrung,
   * HandyErgebnis) mit echten Spieldaten. Nur Darstellung: Spiellogik und Daten kommen unverändert aus Engine,
   * SylasphereStandings und SylasphereHighlights.
   *
   * Registriert Bildschirme über SylasphereDesigns.registerScreen('gameday', …) – siehe js/core/designs.js.
   * Die Modelle (lobbyModel, introModel, barLayout, tableModel, awards, ceremonyModel, phoneResultModel) sind ohne DOM
   * und in Node getestet (tests/v58-gameday.js).
   * Eigene Zeichnungen: Trikot-Plaketten, Helme A–D, Ball, Pokal, Spielzug-Tafel – keine Ligen, Teams, Logos, Maskottchen.
   * Bewegung: alle Animationen haben eine ruhige Variante (html[data-motion="reduced"] in scenes/gameday.css).
   */

  const ID = 'gameday';
  // Trikot-Farben (Tokens jersey-1 … jersey-5) – feste Farbe pro Spieler nach Beitritt
  const JERSEYS = ['#2f6fe0', '#e2482f', '#0f8a6a', '#7a4fd6', '#c2185b'];
  // Helme A–D (Tokens helmet-a … helmet-d); Buchstabe in Helmfarbe, bei Gelb dunkel (on-amber)
  const HELMETS = [
    { color: '#2f6fe0', ink: '#2f6fe0' },
    { color: '#e2482f', ink: '#e2482f' },
    { color: '#f2c21b', ink: '#1a1100' },
    { color: '#7a4fd6', ink: '#7a4fd6' }
  ];

  const App = () => window.SchmobinApp;
  const Quiz = () => window.SchmobinQuiz;
  const esc = v => (App()?.escapeHTML ? App().escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const avatar = a => (App()?.avatar ? App().avatar(a) : (a || '🙂'));
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const reduced = () => Boolean(window.SylasphereThemes?.reducedMotion?.());
  const list = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  /** v65: gewertete Fragen ohne Probefragen */
  const countedList = state => (window.SchmobinQuiz?.countedIds ? [...window.SchmobinQuiz.countedIds(state)] : list(state?.scoredQuestionIds));

  // ---------------------------------------------------------------- Bausteine
  /** Feste Trikot-Farbe pro Spieler: Reihenfolge des Beitritts (bleibt das ganze Spiel gleich) */
  function jerseyIndex(players, pid) {
    const order = list(players).slice().sort((a, b) => num(a.joinedAt) - num(b.joinedAt) || String(a.id).localeCompare(String(b.id)));
    const i = order.findIndex(p => p.id === pid);
    return i < 0 ? 0 : i % JERSEYS.length;
  }
  const jerseyColor = (players, pid) => JERSEYS[jerseyIndex(players, pid)];
  /** Trikot-Plakette: Kreis mit zwei Ärmelstreifen, Avatar in der Mitte */
  const plaque = (color, content, size = 'm', extra = '') => `<span class="gd-plaque gd-plaque--${size}" style="--jersey:${color}"${extra}>${esc(content)}</span>`;
  /** Helm (viewBox 0 0 140 110, Form aus den Vorlagen): Buchstabe groß im weißen Kreis */
  function helmetSVG(index, letter, width = 92) {
    const h = HELMETS[((index % 4) + 4) % 4];
    const L = letter == null ? String.fromCharCode(65 + index) : String(letter);
    return `<svg class="gd-helmet" width="${width}" height="${Math.round(width * 110 / 140)}" viewBox="0 0 140 110" aria-hidden="true"><path d="M23 66 C19 34 39 8 65 8 C89 8 103 28 103 52 C103 62 99 68 93 68 L83 68 L79 82 L53 90 C37 94 25 84 23 66 Z" fill="${h.color}"/><path d="M35 24 C49 10 81 10 97 32" stroke="#ffffff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.9"/><path d="M27 74 C33 86 43 90 53 88" stroke="#000" stroke-opacity="0.25" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="47" cy="64" r="6" fill="#000" fill-opacity="0.35"/><path d="M93 54 H117 M89 70 H117 M117 48 V82 M105 54 V82" stroke="#d7dde6" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="65" cy="42" r="17" fill="#ffffff"/><text x="65" y="50" text-anchor="middle" font-family="Graduate, Georgia, serif" font-size="24" fill="${h.ink}">${esc(L)}</text></svg>`;
  }
  const ball = (size = 'm') => `<span class="gd-ball gd-ball--${size}" aria-hidden="true"><i></i></span>`;
  const TROPHY = '<svg class="gd-trophy" width="190" height="236" viewBox="0 0 120 150" aria-hidden="true"><path d="M30 10 H90 V44 C90 70 76 84 60 86 C44 84 30 70 30 44 Z" fill="#ffd166"/><path d="M30 20 H14 C14 44 22 56 34 58 M90 20 H106 C106 44 98 56 86 58" stroke="#ffd166" stroke-width="7" fill="none"/><rect x="54" y="86" width="12" height="24" fill="#b87400"/><rect x="34" y="110" width="52" height="12" rx="3" fill="#ffd166"/><rect x="26" y="122" width="68" height="18" rx="4" fill="#6b4a2b"/><path d="M48 22 C44 40 46 58 56 72" stroke="#fff4cf" stroke-width="5" fill="none" opacity=".7"/></svg>';
  // Spielzug-Skizze auf der Tafel (X, O, Pfeile) – frei gezeichnet
  const PLAY = '<svg class="gd-play" width="620" height="360" viewBox="0 0 420 240" aria-hidden="true"><g stroke="#f4f6ef" stroke-width="4" fill="none" stroke-linecap="round"><line x1="30" y1="150" x2="390" y2="150" stroke-dasharray="6 8" opacity=".5"/><circle cx="120" cy="172" r="12"/><circle cx="210" cy="172" r="12"/><circle cx="300" cy="172" r="12"/><circle cx="210" cy="212" r="12"/><path class="gd-route" d="M120 160 C120 100 160 80 200 60"/><path class="gd-route" d="M300 160 C320 110 340 90 360 60"/><path class="gd-route" d="M210 200 C150 200 90 210 60 180"/><path d="M196 52 l10 8 -12 4"/><path d="M355 54 l10 6 -12 6"/><path d="M58 172 l-2 12 10 -4"/><path d="M110 70 l20 20 M130 70 l-20 20"/><path d="M250 80 l20 20 M270 80 l-20 20"/><path d="M330 120 l16 16 M346 120 l-16 16"/></g></svg>';
  // Konfetti nur in den Randstreifen links/rechts (nie über Titel, Namen oder Podest)
  const confetti = (n = 40) => Array.from({ length: n }, (_, i) => `<i style="left:${i % 2 ? 1620 + ((i * 53) % 270) : 20 + ((i * 53) % 270)}px;top:${(i * 97) % 1000}px;--r:${(i * 47) % 180}deg;--c:${['#2f6fe0', '#e2482f', '#f2c21b', '#7a4fd6', '#ffd166'][i % 5]};--d:${(i % 9) * 0.22}s"></i>`).join('');

  /** „2. Quarter · Musik & Sounds“ – ohne doppeltes „Runde 2“, wenn der Titel schon so beginnt */
  function quarterLabel(no, title) {
    const rest = String(title || '').trim().replace(/^runde\s*\d+\s*[·:\-–]?\s*/i, '');
    return rest ? `${no}. Quarter · ${rest}` : `${no}. Quarter`;
  }
  /** Rundentitel ohne „Runde n“ (für die Anzeigetafel) */
  const roundName = title => String(title || '').trim().replace(/^runde\s*\d+\s*[·:\-–]?\s*/i, '');
  /** Texte der Standings auf Football umstellen: „seit der letzten Runde“ → „seit dem letzten Quarter“ */
  const footballText = s => String(s || '').replace(/der letzten Runde/g, 'dem letzten Quarter').replace(/\bRunde (\d+)/g, '$1. Quarter');

  // ---------------------------------------------------------------- Lobby (Vorlage Main)
  const LOBBY_MAX = 24;
  /** Plätze auf dem Feld (Prozent der Feldfläche) zwischen den Endzonen, Reihe für Reihe */
  function fieldSpots(n) {
    if (n <= 0) return [];
    const cols = n <= 4 ? Math.min(n, 2) : n <= 6 ? 3 : n <= 12 ? 4 : n <= 20 ? 5 : 6;
    const rows = Math.ceil(n / cols);
    const out = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols, c = i % cols;
      const x = 18 + ((c + 0.5) * 64) / inRow; // 18 % … 82 % (Endzonen je 8 % + Rand)
      const y = rows === 1 ? 50 : 20 + (r * 60) / (rows - 1);
      out.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    }
    return out;
  }
  /** → { title, count, players[{id,name,avatar,jersey,x,y,away}], more, free, size, modes[], modesMore } */
  function lobbyModel(state) {
    const players = list(state?.players).slice().sort((a, b) => num(a.joinedAt) - num(b.joinedAt) || String(a.id).localeCompare(String(b.id)));
    const shown = players.length > LOBBY_MAX ? players.slice(0, LOBBY_MAX - 1) : players;
    const more = players.length - shown.length;
    const free = !more && players.length < LOBBY_MAX; // gestrichelter Platz „frei“
    const spots = fieldSpots(shown.length + (more || free ? 1 : 0));
    const Modes = window.SylasphereModes;
    const ids = Modes ? Modes.inQuiz(state?.quiz) : [];
    const modes = ids.map(id => Modes.get(id)).filter(Boolean).map(m => m.label);
    const extra = spots[spots.length - 1];
    return {
      title: state?.quiz?.quiz?.title || 'Quiz', count: players.length,
      players: shown.map((p, i) => ({ id: p.id, name: p.name, avatar: p.avatar, jersey: jerseyColor(players, p.id), x: spots[i].x, y: spots[i].y, away: p.active === false })),
      more: more ? { count: more, x: extra.x, y: extra.y } : null,
      free: free ? { x: extra.x, y: extra.y } : null,
      size: shown.length > 15 ? 's' : shown.length > 8 ? 'm' : 'l',
      modes: modes.slice(0, 5), modesMore: Math.max(0, modes.length - 5)
    };
  }
  const lobbySeen = new Set();
  let lobbyCode = '';
  function fieldHTML(inner) {
    const lines = [10, 20, 30, 40, 50, 60, 70, 80, 90].map(x => `<i class="gd-yard" style="left:${x}%"></i>`).join('');
    const nums = [[20, 20], [30, 30], [40, 40], [50, 50], [60, 40], [70, 30], [80, 20]].map(([x, v]) => `<b class="gd-yard-num" style="left:${x}%">${v}</b>`).join('');
    return `<div class="gd-field"><div class="gd-endzone is-left"><span>SYLA</span></div><div class="gd-endzone is-right"><span>SPHERE</span></div>${lines}${nums}${inner}</div>`;
  }
  function lobbyHTML(state, transport) {
    const m = lobbyModel(state);
    if (lobbyCode !== state.code) { lobbyCode = state.code; lobbySeen.clear(); }
    const first = !lobbySeen.size;
    const Join = window.SylasphereJoin;
    const url = Join ? Join.joinUrl(state.code, transport) : '';
    let shortUrl = '';
    try { shortUrl = new URL('./', location.href).href.replace(/^https?:\/\//, '').replace(/\/$/, ''); } catch (_) {}
    const psize = m.size === 's' ? 's' : m.size === 'm' ? 'm' : 'l';
    const spots = m.players.map(p => {
      const isNew = !first && !lobbySeen.has(p.id);
      return `<div class="gd-spot${isNew ? ' is-new' : ''}${p.away ? ' is-away' : ''}" style="left:${p.x}%;top:${p.y}%" data-pid="${esc(p.id)}">${plaque(p.jersey, avatar(p.avatar), psize, ` data-morph="p-${esc(p.id)}"`)}<strong>${esc(p.name)}</strong></div>`;
    }).join('')
      + (m.more ? `<div class="gd-spot gd-spot--more" style="left:${m.more.x}%;top:${m.more.y}%">${plaque('#b87400', `+${m.more.count}`, psize)}<strong>weitere</strong></div>` : '')
      + (m.free ? `<div class="gd-spot gd-spot--free" style="left:${m.free.x}%;top:${m.free.y}%"><span class="gd-free gd-plaque--${psize}"></span><strong>frei</strong></div>` : '');
    const html = `<div class="gd-scene gd-lobby gd-size-${m.size}">
      <div class="gd-head"><div class="gd-head-title">${esc(m.title)} · Gameday</div><div class="gd-head-count">${m.count === 1 ? '1 Spieler' : `${m.count} Spieler`} auf dem Feld</div></div>
      <div class="gd-lobby-code"><div class="gd-board"><span class="gd-board-label">Raumcode</span><span class="gd-led gd-led--code" data-morph="code">${esc(state.code)}</span></div></div>
      <div class="gd-lobby-main">
        ${fieldHTML(`${spots}${m.count ? '' : '<span class="gd-field-empty">Noch niemand auf dem Feld – QR-Code scannen!</span>'}`)}
        <div class="gd-qr"><div class="gd-qr-box">${Join && url ? Join.svg(url) : ''}</div><span class="gd-qr-title">Scannen &amp; mitspielen</span><span class="gd-qr-alt">oder <b>${esc(shortUrl)}</b> öffnen und den Code eingeben</span></div>
      </div>
      <div class="gd-today">${m.modes.length ? `<span>Heute auf dem Plan:</span> <b>${m.modes.map(esc).join(' · ')}</b>${m.modesMore ? ` <span>+ ${m.modesMore} weitere</span>` : ''}` : ''}</div>
    </div>`;
    m.players.forEach(p => lobbySeen.add(p.id));
    return { html, key: JSON.stringify([state.code, transport, m.players.map(p => [p.id, p.name, p.avatar, p.away]), m.more?.count || 0, Boolean(m.free), m.modes, m.modesMore]) };
  }

  // ---------------------------------------------------------------- Runden-Intro (Vorlage RundenIntro)
  /** Schriftgröße des Rundentitels auf der Tafel – lieber kleiner und umbrechen als abschneiden */
  function titleSize(text) { const l = String(text).length; return l <= 16 ? 'l' : l <= 26 ? 'm' : l <= 40 ? 's' : 'xs'; }
  /** → { first, roundNo, quarter, title, titleSize, count, modes[], modesMore, questionNo, total, category, mode, icon, points } */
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
    const title = roundName(round.title) || q.category || 'Gemischt';
    return {
      first: qi === 0, roundNo: ri + 1, roundsTotal: rounds.length, quarter: `${ri + 1}. Quarter`, title, titleSize: titleSize(title), count,
      roundLabel: quarterLabel(ri + 1, round.title),
      modes: labels.slice(0, 5), modesMore: Math.max(0, labels.length - 5),
      questionNo, total, category: q.category || title, mode: Q?.TYPE_LABELS?.[q.type] || q.type || '', icon: Q?.TYPE_ICONS?.[q.type] || '',
      points: Q?.pointsLabel ? Q.pointsLabel(q) : ''
    };
  }
  /** v68: Fortschritt → Yard-Zahl 0–100 und Ball-Position auf dem Bogen (links = Start, rechts = Ende) */
  const yard = p => Math.max(0, Math.min(100, Math.round(num(p?.value, 0) * 100)));
  function kickPos(p, roundNo) {
    const to = Math.max(0, Math.min(1, num(p?.value, 0)));
    const from = roundNo > 1 ? Math.min(to, Math.max(0, num(p?.prevRoundStart, 0))) : 0;
    return { from: Math.round(from * 1000) / 10, to: Math.round(to * 1000) / 10 };
  }
  function introHTML(state, current, progress) {
    const m = introModel(state, current);
    if (!m.first) {
      // nächste Frage innerhalb des Quarters: neuer Spielzug auf der Anzeigetafel
      return {
        key: `q:${m.questionNo}:${m.category}:${m.mode}`,
        html: `<div class="gd-scene gd-snap" data-mode-host><span class="gd-kicker">Nächster Spielzug</span><div class="gd-board gd-snap-board"><span class="gd-board-label">Frage ${m.questionNo} / ${m.total}</span><h1 class="gd-snap-title">${esc(m.category)}</h1><div class="gd-board-line"></div><span class="gd-snap-mode">${esc(m.icon)} ${esc(m.mode)}${m.points ? ` · ${esc(m.points)}` : ''}</span></div><div class="gd-snap-round">${esc(m.roundLabel)}</div></div>`
      };
    }
    const kick = kickPos(progress || window.SchmobinQuiz?.progress?.(state), m.roundNo);
    return {
      key: `r:${m.roundNo}:${m.title}:${m.count}:${kick.to}`,
      html: `<div class="gd-scene gd-intro" data-mode-host>
        <div class="gd-kick" aria-hidden="true"><svg class="gd-arc" width="1400" height="220" viewBox="0 0 1400 220"><path d="M40 200 Q 700 -120 1360 200"/></svg><span class="gd-kick-ball" style="--from:${kick.from}%;--to:${kick.to}%">${ball('l')}</span></div>
        <span class="gd-kicker">${m.roundNo === 1 ? 'Kickoff' : 'Kickoff · Weiter geht’s'}</span>
        <div class="gd-intro-main">
          <div class="gd-chalk"><div class="gd-chalk-in">${PLAY}</div></div>
          <div class="gd-board gd-intro-board"><span class="gd-board-label">${m.roundNo === 1 ? 'Erstes Quarter' : 'Nächstes Quarter'}</span><span class="gd-led gd-led--quarter">${esc(m.quarter)}</span><div class="gd-board-line"></div><span class="gd-led gd-led--title gd-led--${m.titleSize}">${esc(m.title)}</span><span class="gd-board-label is-small">${m.count} ${m.count === 1 ? 'Frage' : 'Fragen'}</span></div>
        </div>
        <div class="gd-intro-modes">${m.modes.map(esc).join(' · ')}${m.modesMore ? ` · + ${m.modesMore} weitere` : ''}</div></div>`
    };
  }

  // ---------------------------------------------------------------- Spielerleiste (Vorlage Leiste12)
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
      items: ranked.slice(0, layout.shown).map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: Math.round(num(p.score)), place: p.place, jersey: jerseyColor(players, p.id), answered: Boolean(answers[p.id]), gain: resolved ? Math.round(num(answers[p.id]?.awardedPoints)) : 0 })),
      practice: Boolean(Quiz()?.currentIsPractice?.(state, current?.question)) // v65: Probefrage – Zuwachs nur „(Probe)“
    };
  }
  function barHTML(state, current) {
    const m = barModel(state, current);
    if (!m.items.length) return '';
    const items = m.items.map(p => `<div class="gd-bar-item" data-pid="${esc(p.id)}" data-morph="p-${esc(p.id)}">${plaque(p.jersey, avatar(p.avatar), 's')}<div class="gd-bar-text"><span class="gd-bar-name">${esc(p.name)}</span><span class="gd-bar-score"><b>${p.score}</b>${m.started ? `<i class="gd-dot${p.answered ? ' is-on' : ''}" title="${p.answered ? 'hat geantwortet' : 'noch keine Antwort'}"></i>` : ''}${p.gain > 0 ? (m.practice ? `<em class="is-practice">+${p.gain} (Probe)</em>` : `<em>+${p.gain}</em>`) : ''}</span></div></div>`).join('');
    const more = m.layout.more ? `<div class="gd-bar-item gd-bar-more">${plaque('#b87400', `+${m.layout.more}`, 's')}<span class="gd-bar-name">+${m.layout.more} weitere</span></div>` : '';
    return `<div class="gd-bar gd-bar--rows${m.layout.rows}" style="--cols:${m.layout.cols}">${items}${more}</div>`;
  }

  // ---------------------------------------------------------------- Zwischenstand „Halbzeit-Tabelle“ (Vorlage Zwischenstand)
  const PODIUM_MAX = 3;
  /** Spielerposition auf der Bahn in % (Ball bleibt immer ganz sichtbar) */
  const lanePct = (score, lead) => Math.max(4, Math.min(96, Math.round((Math.max(0, num(score)) / Math.max(1, lead)) * 1000) / 10));
  /** → { roundNo, roundLabel, nextLabel, nextCount, podium[{…, slot}], lanes[{…, pct, fromPct}], compact, cols } */
  function tableModel(view, players) {
    if (!view) return null;
    const lead = Math.max(1, ...view.rows.map(r => Math.max(0, num(r.score))));
    const prevLead = Math.max(1, ...view.rows.map(r => Math.max(0, num(r.prevScore))));
    const S = window.SylasphereStandings;
    const row = r => ({ id: r.id, name: r.name, avatar: r.avatar, score: Math.round(num(r.score)), prevScore: Math.round(num(r.prevScore)), place: r.place, jersey: jerseyColor(players || view.rows, r.id), move: S?.moveLabel(r) ?? '', moveClass: S?.moveClass(r) ?? 'none' });
    const top = view.rows.slice(0, PODIUM_MAX).map(row);
    // Podest 2 – 1 – 3; Höhe nach Platz (Gleichstand = gleiche Höhe)
    const podium = [top[1], top[0], top[2]].filter(Boolean).map(p => Object.assign(p, { slot: Math.min(3, p.place || 3) }));
    const lanes = view.rows.slice(PODIUM_MAX).map(r => Object.assign(row(r), { pct: lanePct(r.score, lead), fromPct: lanePct(r.prevScore, view.hasArrows ? lead : prevLead) }));
    return {
      roundNo: view.roundNo, roundLabel: quarterLabel(view.roundNo, view.roundTitle),
      nextLabel: view.nextTitle ? quarterLabel(view.roundNo + 1, view.nextTitle) : '', nextCount: view.nextCount,
      podium, lanes, compact: lanes.length > 4, cols: lanes.length > 16 ? 3 : lanes.length > 5 ? 2 : 1
    };
  }
  function standingsHTML(state, view) {
    const m = tableModel(view, state?.players);
    if (!m) return null;
    const calm = reduced();
    const podium = m.podium.map(p => `<div class="gd-pod is-${p.slot}" data-pid="${esc(p.id)}" data-morph="p-${esc(p.id)}">${p.move && p.move !== '–' ? `<span class="gd-move is-${p.moveClass}">${esc(p.move)}</span>` : '<span class="gd-move"></span>'}${plaque(p.jersey, avatar(p.avatar), p.slot === 1 ? 'l' : 'm')}<span class="gd-pod-name">${esc(p.name)}</span><b class="gd-pod-score gd-led" data-count-from="${p.prevScore}" data-count-to="${p.score}">${p.score}</b><div class="gd-pod-block">${p.place}</div></div>`).join('');
    const lanes = m.lanes.map(r => `<div class="gd-lane-row" data-pid="${esc(r.id)}"><span class="gd-lane-place">${r.place}</span><span class="gd-lane-who">${plaque(r.jersey, avatar(r.avatar), 'xs')}<span class="gd-lane-name">${esc(r.name)}${r.move && r.move !== '–' ? `<em class="gd-move is-${r.moveClass}">${esc(r.move)}</em>` : ''}</span></span><span class="gd-lane"><span class="gd-lane-ball" style="--to:${r.pct};--from:${calm ? r.pct : r.fromPct}">${ball('s')}</span></span><b class="gd-lane-score gd-led">${r.score}</b></div>`).join('');
    const next = m.nextLabel ? `Weiter mit <b>${esc(m.nextLabel)}</b>${m.nextCount ? ` · ${m.nextCount} ${m.nextCount === 1 ? 'Frage' : 'Fragen'}` : ''}` : '';
    return {
      key: JSON.stringify([state.standings?.at, m.podium.map(t => [t.id, t.score, t.name, t.avatar]), m.lanes.map(r => [r.id, r.score, r.name, r.avatar])]),
      html: `<div class="gd-scene gd-standings${m.compact ? ' is-compact' : ''}"><div class="gd-head"><div class="gd-head-title">Zwischenstand nach dem ${esc(m.roundLabel)}</div></div><h1 class="gd-standings-title">Halbzeit-Tabelle</h1><div class="gd-podium gd-podium--table">${podium}</div>${lanes ? `<div class="gd-lanes" style="--cols:${m.cols}">${lanes}</div>` : ''}<div class="gd-standings-foot">${next ? `<span>${next}</span>` : ''}</div></div>`,
      mount: el => { window.SylasphereStandings?.animate(el, calm ? 0 : 1200); }
    };
  }

  // ---------------------------------------------------------------- Siegerehrung (Vorlage Siegerehrung)
  // Auszeichnungen des Abends (SylasphereHighlights) im Football-Ton
  const AWARD_NAMES = { 'Treffsicher': 'MVP', 'Buzzer-König': 'Schnellster Snap', 'Knappste Schätzung': 'Punktlandung', 'Punkte-Rakete': 'Big Play', 'Brett-König': 'Playmaker', 'Alles auf eine Karte': 'Hail Mary', 'Pechvogel des Abends': 'Nächste Saison' };
  /** Bis zu vier Auszeichnungen aus den echten Spieldaten: Highlights, ergänzt um MVP (meiste Treffer) und „Nächste Saison“ (letzter Platz) */
  function awards(state, max = 4) {
    const out = [];
    const seen = new Set();
    const add = a => { if (out.length < max && a && a.names.length && !seen.has(a.title)) { seen.add(a.title); out.push(a); } };
    const names = Object.fromEntries(list(state?.players).map(p => [p.id, p.name]));
    const scored = countedList(state); // v65: ohne Probefragen
    // MVP immer zuerst, wenn jemand gepunktet hat
    const hits = {};
    scored.forEach(qid => Object.entries(state.answers?.[qid] || {}).forEach(([pid, rec]) => { if (names[pid] && num(rec?.awardedPoints) > 0) hits[pid] = (hits[pid] || 0) + 1; }));
    const best = Math.max(0, ...Object.values(hits));
    if (best > 0) { const ids = Object.keys(hits).filter(id => hits[id] === best); add({ title: 'MVP', names: ids.slice(0, 2).map(id => names[id]), detail: `${best} von ${scored.length} richtig` }); }
    const cards = Array.isArray(state?.highlights) ? state.highlights : (window.SylasphereHighlights?.compute?.(state) || []); // lokal ohne gespeicherte Highlights: selbst berechnen
    list(cards).forEach(c => { if (!c) return; const title = AWARD_NAMES[c.title] || c.title; if (title === 'MVP') return; add({ title, names: list(c.names), detail: c.detail || '' }); });
    if (out.length < max) {
      const ranked = App()?.rankPlayers ? App().rankPlayers(list(state?.players)) : [];
      const lastPlace = ranked.length ? ranked[ranked.length - 1].place : 0;
      if (ranked.length >= 3 && lastPlace > 1) add({ title: 'Nächste Saison', names: ranked.filter(p => p.place === lastPlace).slice(0, 2).map(p => p.name), detail: 'dranbleiben!' });
    }
    return out.slice(0, max);
  }
  /** Name in der Titelzeile: Schriftgröße nach Länge (nie abschneiden) */
  const winnerSize = text => { const l = String(text).length; return l <= 18 ? 'l' : l <= 30 ? 'm' : 's'; };
  function ceremonyModel(state, ranked) {
    ranked = ranked || (App()?.rankPlayers ? App().rankPlayers(list(state?.players)) : []);
    const winners = ranked.filter(p => p.place === 1);
    const title = !ranked.length ? 'Spiel beendet' : winners.length > 1 ? `${winners.slice(0, 3).map(p => p.name).join(' & ')} teilen den Titel` : `${ranked[0].name} gewinnt`;
    const top = ranked.slice(0, 3);
    const podium = [top[1], top[0], top[2]].filter(Boolean).map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: Math.round(num(p.score)), place: p.place, slot: Math.min(3, p.place || 3), jersey: jerseyColor(state?.players, p.id) }));
    return { title, titleSize: winnerSize(title), tie: winners.length > 1, podium, awards: awards(state) };
  }
  function ceremonyHTML(state, ranked) {
    const m = ceremonyModel(state, ranked);
    const podium = m.podium.map(p => `<div class="gd-pod is-${p.slot}">${plaque(p.jersey, avatar(p.avatar), p.slot === 1 ? 'xl' : 'l')}<span class="gd-pod-name">${esc(p.name)}</span><b class="gd-pod-score gd-led">${p.score} P</b><div class="gd-pod-block">${p.place}</div></div>`).join('');
    const awardsHTML = m.awards.map((a, i) => `<div class="gd-award" style="--i:${i}"><small>${esc(a.title)}</small><strong>${esc(a.names.join(' & '))}</strong><span>${esc(a.detail)}</span></div>`).join('');
    return {
      key: JSON.stringify([m.podium.map(p => [p.id, p.score, p.name, p.avatar]), m.awards]),
      html: `<div class="gd-scene gd-ceremony"><div class="gd-confetti" aria-hidden="true">${confetti()}</div><div class="gd-champ">${TROPHY}<div class="gd-champ-text"><span class="gd-champ-label">Final · Champion</span><h1 class="gd-winner gd-winner--${m.titleSize}">${esc(m.title)}</h1></div></div><div class="gd-podium gd-podium--final">${podium}</div>${awardsHTML ? `<div class="gd-awards">${awardsHTML}</div>` : ''}</div>`
    };
  }

  // ---------------------------------------------------------------- Handy-Ergebnis (Vorlage HandyErgebnis)
  /** Helm der richtigen Antwort (A–D), falls der Spielmodus Antwort-Optionen hat */
  function solutionHelmet(question, solution) {
    const opts = list(question?.options);
    if (opts.length < 2) return -1;
    let i = opts.findIndex(o => question.correctAnswer != null && String(o.id) === String(question.correctAnswer));
    if (i < 0 && solution) i = opts.findIndex(o => String(o.text ?? '').trim() === String(solution).trim());
    return i;
  }
  function phoneResultModel(ctx) {
    const { state, playerId, record, solution, current } = ctx || {};
    const points = Math.round(num(record?.awardedPoints));
    const S = window.SylasphereStandings;
    const t = S && state ? S.phoneText(S.view(state), playerId) : null;
    const helmet = solutionHelmet(current?.question, solution);
    const practice = Boolean(Quiz()?.currentIsPractice?.(state, current?.question)); // v65: Probefrage – zählt nicht
    return {
      verdict: practice && record && points > 0 ? 'Richtig!' : !record ? 'Kein Spielzug' : points > 0 ? 'Touchdown' : 'Incomplete', practice, points, hasRecord: Boolean(record),
      solution: solution || '', helmet, letter: helmet >= 0 ? String.fromCharCode(65 + helmet) : '',
      detail: record?.scoreDetail || '',
      place: t ? { place: t.place, gapText: footballText(t.gapText), moveText: footballText(t.moveText), moveClass: t.moveClass } : null
    };
  }
  function phoneResultHTML(ctx) {
    const m = phoneResultModel(ctx);
    const gain = m.practice && m.points > 0 ? `Du hättest +${m.points} bekommen` : m.points > 0 ? `+${m.points}` : m.hasRecord ? '±0' : '–';
    const probe = m.practice ? `<span class="gd-result-practice">🧪 Probefrage – zählt nicht</span>` : '';
    const sol = m.solution ? `<span class="gd-result-solution">${m.letter ? `${esc(m.letter)} · ` : 'Lösung · '}${esc(m.solution)}</span>` : '';
    return `<div class="gd-result${m.points > 0 ? ' is-win' : ''}"><span class="gd-result-verdict">${esc(m.verdict)}</span><b class="gd-result-points${m.practice && m.points > 0 ? ' is-practice' : ''}">${gain}</b>${probe}${sol}${m.detail ? `<small>${esc(m.detail)}</small>` : ''}</div>${m.helmet >= 0 ? `<div class="gd-result-helmet">${helmetSVG(m.helmet, m.letter, 170)}</div>` : ''}${m.place ? `<div class="gd-place"><span>Dein Platz</span><strong>${esc(m.place.gapText)}</strong>${m.place.moveText ? `<em class="is-${m.place.moveClass}">${esc(m.place.moveText)}</em>` : ''}</div>` : ''}<p class="gd-next-play">Gleich kommt der nächste Spielzug.</p>`;
  }

  // ---------------------------------------------------------------- Registrieren
  const api = { yard, kickPos, ID, JERSEYS, HELMETS, TROPHY, jerseyIndex, jerseyColor, plaque, helmetSVG, ball, quarterLabel, roundName, footballText, fieldSpots, lobbyModel, lobbyHTML, titleSize, introModel, introHTML, barLayout, barModel, barHTML, lanePct, tableModel, standingsHTML, AWARD_NAMES, awards, winnerSize, ceremonyModel, ceremonyHTML, solutionHelmet, phoneResultModel, phoneResultHTML };
  window.SylasphereGameday = api;
  const D = window.SylasphereDesigns;
  if (D?.registerScreen) {
    D.registerScreen(ID, 'lobby', ({ state, transport }) => (state ? lobbyHTML(state, transport) : null));
    D.registerScreen(ID, 'round-intro', ({ state, current, progress }) => (state && current?.question ? introHTML(state, current, progress) : null));
    D.registerScreen(ID, 'progress', ({ progress }) => ({ html: '', key: 'gd', header: `Ball an der ${yard(progress)}` })); // v68
    D.registerScreen(ID, 'player-bar', ({ state, current }) => (state ? barHTML(state, current) : null));
    D.registerScreen(ID, 'standings', ({ state, view }) => (state && view ? standingsHTML(state, view) : null));
    D.registerScreen(ID, 'ceremony', ({ state, ranked }) => (state ? ceremonyHTML(state, ranked) : null));
    D.registerScreen(ID, 'phone-result', ctx => (ctx?.state ? phoneResultHTML(ctx) : null));
  }
})();
