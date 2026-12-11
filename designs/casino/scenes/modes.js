(function () {
  'use strict';

  /*
   * Casino-Nacht – Szenen Paket 2 (v49): Spielmodi am Beamer und Handy
   * ------------------------------------------------------------------
   * Vorlagen (design/vorlagen/casino/): FrageMC, AufloesungMC, Modus-Bilderquiz, Modus-AudioQuiz, Modus-Dilemma,
   * Modus-WahrFalsch, Modus-PublikumsDuell, Buzzer, Schaetzfrage, Modus-Wavelength, Modus-Zeitduell, Modus-FightList,
   * Handy-Schaetzen, Handy-Wavelength, Handy-Buzzer.
   *
   * Szenen machen nur die Darstellung (SylasphereDesigns.registerScene). Daten und Spiellogik kommen unverändert aus
   * den Spielmodi (js/question-types/types/*.js): Optionen, result.entries (Auflösung), result.counts (Dilemma),
   * result.kind 'buzzer', ctx.game (Zeitduell). Am Handy wird die bisherige Eingabe gezeichnet und nur ergänzt
   * (Feinknöpfe beim Schätzen, Rot/Schwarz-Kessel + „etwas links/rechts“ bei Wavelength) – Eingaben bleiben gleich.
   * Die Modelle (choiceModel, estimateModel, wavelengthModel, wavelengthLayout, duelModel, fightModel, rouletteLanding …) sind ohne DOM.
   * Ruhige Variante: html[data-motion="reduced"] in modes.css; Kessel/Karten-Flip ohne Bewegung.
   */
  const ID = 'casino';
  const SUITS = ['♠', '♥', '♦', '♣'];
  const LETTERS = 'ABCDEFGH';
  const App = () => window.SchmobinApp;
  const Types = () => window.SylasphereTypes;
  const esc = v => (App()?.escapeHTML ? App().escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const avatar = a => (App()?.avatar ? App().avatar(a) : (a || '🙂'));
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const list = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  const reduced = () => Boolean(window.SylasphereThemes?.reducedMotion?.());
  const Casino = () => window.SylasphereCasino;
  const chipOf = (players, id) => Casino()?.chipColor ? Casino().chipColor(players, id) : '#c62f36';
  const isRed = i => i % 4 === 1 || i % 4 === 2;
  const fmtNum = n => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ','));
  const withUnit = (v, unit) => `${fmtNum(v)}${unit ? ` ${unit}` : ''}`;
  const textSize = t => { const l = String(t || '').length; return l <= 12 ? 'l' : l <= 22 ? 'm' : l <= 40 ? 's' : 'xs'; };

  // ================================================================ Modelle (ohne DOM)
  /** Auswahl-Modi: Stimmen je Option aus result.entries (bzw. result.counts), Gewinner, Quote */
  function choiceModel(q, ctx = {}, winners = []) {
    const options = list(q.options);
    const entries = list(ctx.result?.entries);
    const players = list(ctx.players);
    const win = new Set(list(winners).map(String));
    const byChoice = new Map(options.map(o => [String(o.id), []]));
    entries.forEach(e => { if (e && e.choice != null && byChoice.has(String(e.choice))) byChoice.get(String(e.choice)).push(e.playerId); });
    const counts = ctx.result?.counts || null;
    const rows = options.map((o, i) => {
      const ids = byChoice.get(String(o.id)) || [];
      const votes = ids.length || num(counts?.[o.id], 0);
      return { id: String(o.id), text: String(o.text ?? ''), letter: LETTERS[i] || String(i + 1), suit: SUITS[i % 4], red: isRed(i), votes, voters: ids.map(id => players.find(p => p.id === id)).filter(Boolean), win: win.has(String(o.id)), value: num(o.value, null) };
    });
    const given = rows.reduce((s, r) => s + r.votes, 0);
    // v55: Spieler ohne Antwort zählen als falsch
    const answeredIds = new Set(entries.map(e => String(e.playerId)));
    const missing = entries.length ? players.filter(p => !answeredIds.has(String(p.id))) : [];
    const total = given + missing.length;
    const right = rows.filter(r => r.win).reduce((s, r) => s + r.votes, 0);
    return { rows, total, given, right, missing, percent: total ? Math.round(right / total * 100) : 0, maxVotes: Math.max(0, ...rows.map(r => r.votes)) };
  }
  /** Dilemma: Gleichstand = niemand bekommt Punkte (result.noMajority) */
  function dilemmaModel(q, ctx = {}) {
    const r = ctx.result || {};
    const m = choiceModel(q, ctx, r.noMajority ? [] : list(r.winningOptionIds));
    const top = m.maxVotes;
    const tied = m.rows.filter(x => x.votes === top && top > 0).length > 1;
    return Object.assign(m, { noMajority: Boolean(r.noMajority) || tied, tied });
  }
  /** Schätzfrage: Lösung, Tipps auf dem halben Rad, bester Tipp */
  function estimateModel(q, ctx = {}) {
    const min = num(q.min), max = num(q.max, 100);
    const span = Math.max(1e-9, max - min);
    const frac = v => clamp((num(v) - min) / span, 0, 1);
    const players = list(ctx.players);
    const target = num(q.correctAnswer);
    const tips = list(ctx.result?.entries).filter(e => Number.isFinite(Number(e.mark))).map(e => ({ id: e.playerId, name: e.name, value: Number(e.mark), frac: frac(e.mark), dist: Math.abs(Number(e.mark) - target), points: num(e.points), correct: Boolean(e.correct), player: players.find(p => p.id === e.playerId) || null }))
      .sort((a, b) => a.value - b.value);
    // dicht beieinander liegende Tipps auf verschiedene Bahnen legen (nie übereinander)
    const lanes = [];
    tips.forEach(t => { let lane = lanes.findIndex(last => t.frac - last >= 0.075); if (lane < 0) { lane = lanes.length; lanes.push(t.frac); } else lanes[lane] = t.frac; t.lane = lane; });
    const best = tips.length ? tips.slice().sort((a, b) => a.dist - b.dist)[0] : null;
    const bestAll = best ? tips.filter(t => t.dist === best.dist) : [];
    return { min, max, unit: q.unit || '', target, targetFrac: frac(target), tips, lanes: Math.max(1, lanes.length), best: bestAll };
  }
  /** Wavelength: Zielzone (4/3/2), Zeiger der Spieler, wer am nächsten lag */
  function wavelengthModel(q, ctx = {}) {
    const zones = Array.isArray(q.zones) && q.zones.length === 3 ? q.zones.map(Number) : [2, 6, 10];
    const target = num(q.target, 50);
    const players = list(ctx.players);
    const marks = list(ctx.result?.entries).filter(e => e.mark && Number.isFinite(Number(e.mark.v))).map(e => ({ id: e.playerId, name: e.name, v: Number(e.mark.v), p: num(e.mark.p), dist: Math.abs(Number(e.mark.v) - target), points: Math.round(num(e.points)), player: players.find(p => p.id === e.playerId) || null })).sort((a, b) => a.v - b.v);
    const lanes = [];
    marks.forEach(m => { let lane = lanes.findIndex(last => m.v - last >= 7); if (lane < 0) { lane = lanes.length; lanes.push(m.v); } else lanes[lane] = m.v; m.lane = lane; });
    const best = marks.length ? marks.slice().sort((a, b) => a.dist - b.dist)[0] : null;
    return { target, zones, marks, best, left: q.leftLabel || 'links', right: q.rightLabel || 'rechts', clue: q.clue || '' };
  }
  /**
   * v56: Wavelength-Auflösung – jede Spieler-Linie läuft vom Mittelpunkt über den Rahmen hinaus, am Ende sitzt ein Schild
   * (Chip, Name, Punkte). Die Linien sind unterschiedlich lang (Bahnen), damit sich die Schilder nie überlappen.
   * Rechnung in Pixeln der Bühne (ohne DOM): o = { w, h, cx, cy, rim, laneStart, laneStep, lanes, boxW, boxH }
   */
  const WL_GEO = { w: 1700, h: 720, cx: 850, cy: 700, rim: 260, laneStart: 310, laneStep: 40, lanes: 8, boxW: 172, boxH: 60, gap: 4 };
  function wavelengthLayout(marks, o = WL_GEO) {
    const at = (v, r) => { const t = Math.PI * (1 - clamp(v / 100, 0, 1)); return [o.cx + r * Math.cos(t), o.cy - r * Math.sin(t)]; };
    const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const g = o.gap || 0, placed = [];
    // Schild am Linienende: mittig dahinter, darüber, rechts daneben oder darunter (das Linienende berührt immer das Schild)
    // Höhe je Schild aus der Namenslänge (lange Namen brechen um, nie gekürzt): Namenszeilen + Punktezeile
    const heightOf = m => Math.max(o.boxH, 12 + (Math.max(1, Math.ceil(String(m.name || '').length * 8.6 / (o.boxW - 58))) + 1) * 19);
    const boxAt = (v, r, side = 'c', h = o.boxH) => {
      const [ex, ey] = at(v, r);
      const [mx, my] = at(v, r + h / 2 + 4);
      const c = side === 'u' ? [ex, ey - h / 2 - 4] : side === 'l' ? [ex + o.boxW / 2 + 4, ey] : side === 'd' ? [ex, ey + h / 2 + 4] : side === 'r' ? [ex - o.boxW / 2 - 4, ey] : [mx, my];
      return { x: c[0] - o.boxW / 2 - g, y: c[1] - h / 2 - g, w: o.boxW + 2 * g, h: h + 2 * g, cx: c[0], cy: c[1] };
    };
    const SIDES = ['c', 'u', 'l', 'd', 'r'];
    const inside = b => b.x >= -90 && b.x + b.w <= o.w + 90 && b.y >= -10 && b.y + b.h <= o.cy - 20;
    return list(marks).slice().sort((a, b) => a.v - b.v).map((m, i) => {
      // Linien abwechselnd kurz/lang; dann so weit nach außen, bis das Schild frei steht
      let best = null;
      const h = heightOf(m);
      const first = o.laneStart + (i % 2) * o.laneStep;
      search: for (let r = first; r <= o.laneStart + o.lanes * o.laneStep * 3; r += 10) {
        const [, ey] = at(m.v, r);
        if (ey < -10) break;
        for (const side of SIDES) {
          const box = boxAt(m.v, r, side, h);
          if (!inside(box)) continue;
          const hit = placed.reduce((sum, b) => sum + overlap(box, b), 0);
          if (!best || hit < best.hit) best = { r, box, hit };
          if (!hit) break search;
        }
      }
      if (!best) best = { r: first, box: boxAt(m.v, first, 'c', h), hit: Infinity };
      // Notfall (sehr viele Zeiger an fast derselben Stelle): Linie läuft radial über den Rahmen und knickt dann zum nächsten freien Platz
      let bend = null;
      if (best.hit > 0) {
        bend: for (let k = 1; k <= 40; k++) for (const dir of [1, -1]) {
          const v2 = m.v + dir * k;
          if (v2 < 0 || v2 > 100) continue;
          for (let r = o.laneStart; r <= o.laneStart + o.lanes * o.laneStep * 3; r += 20) {
            const [, ey2] = at(v2, r);
            if (ey2 < -10) break;
            const box = boxAt(v2, r, 'c', h);
            if (!inside(box) || placed.some(b => overlap(box, b) > 0)) continue;
            best = { r: o.laneStart - 10, box, hit: 0 }; bend = at(v2, r); break bend;
          }
        }
      }
      placed.push(best.box);
      const [ex, ey] = at(m.v, best.r);
      return Object.assign({}, m, { lane: Math.round((best.r - o.laneStart) / o.laneStep), r: best.r, ex, ey, bx: bend ? bend[0] : null, by: bend ? bend[1] : null, lx: best.box.cx, ly: best.box.cy, h, overlap: best.hit });
    });
  }
  /** Zeitduell: wer ist am Zug, wer als Nächstes (und danach) – funktioniert mit beliebig vielen Spielern */
  function duelModel(game, players, now = Date.now()) {
    const g = game && typeof game === 'object' ? game : null;
    const order = list(g?.order).map(String);
    const out = new Set(list(g?.eliminated).map(String));
    const byId = id => list(players).find(p => p.id === id) || { id, name: 'Spieler', avatar: '🙂' };
    const remaining = id => { const base = num(g?.clocks?.[id]); return g && g.phase === 'play' && g.active === id && g.runningSince ? Math.max(0, base - (now - Number(g.runningSince))) : Math.max(0, base); };
    const alive = order.filter(id => !out.has(id));
    const activeId = g && g.phase !== 'done' ? String(g.active || g.reveal?.by || '') : '';
    const after = id => { const i = order.indexOf(id); for (let s = 1; s <= order.length; s++) { const c = order[(i + s) % order.length]; if (c && c !== id && !out.has(c)) return c; } return ''; };
    const nextId = activeId ? after(activeId) : '';
    const thenId = nextId ? after(nextId) : '';
    const done = order.filter(id => out.has(id)).length;
    return {
      phase: g?.phase || 'idle', active: activeId ? Object.assign({}, byId(activeId), { ms: remaining(activeId) }) : null,
      next: nextId && nextId !== activeId ? Object.assign({}, byId(nextId), { ms: remaining(nextId) }) : null,
      then: thenId && thenId !== activeId && thenId !== nextId ? byId(thenId) : null,
      alive: alive.length, total: order.length, out: done, pos: num(g?.pos) + 1
    };
  }
  /** Fight List: gefundene Begriffe (aus allen Antworten), Treffer pro Spieler */
  function fightModel(q, ctx = {}) {
    const def = Types()?.get?.('fight-list');
    const solutions = list(q.correctAnswers).map(String);
    const found = new Set();
    const rows = list(ctx.result?.entries).map(e => {
      const terms = String(e.answer || '').split(' · ').map(s => s.trim()).filter(Boolean);
      const m = def?.countMatches ? def.countMatches(q, terms) : { count: 0, items: [] };
      m.items.forEach(it => { if (it.solution) found.add(String(it.solution)); });
      return { id: e.playerId, name: e.name, hits: m.count, points: num(e.points) };
    }).sort((a, b) => b.hits - a.hits || a.name.localeCompare(b.name, 'de'));
    return { solutions: solutions.map(s => ({ text: s, found: found.has(s) })), found: found.size, rows, max: num(q.maxEntries, solutions.length || 5) };
  }
  /** Roulettekessel: Fach, in dem die Kugel liegen bleibt (Winkel der Kugel relativ zum Kessel) */
  const POCKETS = 37;
  function rouletteLanding(wheelDeg, ballDeg) {
    const rel = (((ballDeg - wheelDeg) % 360) + 360) % 360;
    const pocket = Math.round(rel / (360 / POCKETS)) % POCKETS;
    return { pocket, angle: wheelDeg + pocket * (360 / POCKETS) };
  }

  // ================================================================ HTML-Bausteine
  const jeton = (p, players, size = 's') => `<span class="cz-jeton cz-jeton--${size}" style="--chip:${chipOf(players, p?.id)}">${esc(avatar(p?.avatar))}</span>`;
  function titleHTML(q, right = '') { return `<div class="czm-head${right ? ' has-right' : ''}"><h1 class="czm-q">${esc(q.text || '')}</h1>${right}</div>`; }
  function corner(r, cls = '') { return `<span class="czm-corner${r.red ? ' is-red' : ''}${cls}"><b>${esc(r.letter)}</b><i>${r.suit}</i></span>`; }
  function stackHTML(votes, gold) { const n = Math.min(18, votes); return `<div class="czm-stack${gold ? ' is-gold' : ''}" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div>`; }
  function votersHTML(r, players) { const shown = r.voters.slice(0, 5); return `<span class="czm-voters"><b>${r.votes}</b>${shown.map(p => `<span class="czm-voter">${esc(avatar(p.avatar))}</span>`).join('')}${r.voters.length > 5 ? `<small>+${r.voters.length - 5}</small>` : ''}</span>`; }
  /** Große Spielkarte (Frage/Auflösung Multiple Choice) */
  function bigCard(r, reveal) {
    const state = reveal ? (r.win ? ' is-win' : ' is-lose') : '';
    return `<div class="czm-cardwrap${state}">${reveal ? `<div class="czm-cardtop">${stackHTML(r.votes, r.win)}${votersHTML(r)}</div>` : ''}<div class="czm-card${r.red ? ' is-red' : ''}"><div class="czm-card-inner"><div class="czm-card-face">${corner(r)}${corner(r, ' is-flip')}<span class="czm-card-suit">${r.suit}</span><b class="czm-card-text czm-t-${textSize(r.text)}">${esc(r.text)}</b></div><div class="czm-card-back"></div></div></div>${reveal && !r.win ? `<span class="czm-card-label">${esc(r.letter)} · ${esc(r.text)}</span>` : ''}</div>`;
  }
  /** Kleine Querkarte (Bilderquiz, Audio-Quiz) */
  function smallCard(r, reveal) {
    const state = reveal ? (r.win ? ' is-win' : ' is-lose') : '';
    return `<div class="czm-scard${state}${r.red ? ' is-red' : ''}">${corner(r)}<b class="czm-scard-text">${esc(r.text)}</b>${reveal ? `<span class="czm-scard-votes">${r.win ? '✓ ' : ''}${r.votes} ${r.voters.slice(0, 4).map(p => esc(avatar(p.avatar))).join('')}</span>` : ''}</div>`;
  }
  function percentHTML(m) { return `<div class="czm-percent"><b>${m.percent} %</b><span>${m.right} von ${m.total} richtig</span>${m.missing?.length ? `<small class="czm-none">Keine Antwort: ${m.missing.map(p => `${esc(avatar(p.avatar))} ${esc(p.name)}`).join(' · ')}</small>` : ''}</div>`; }

  // ---------- Halbes Rad (SVG 1000×540, Mittelpunkt 500/500)
  const CX = 500, CY = 500;
  const P = (frac, r) => { const t = Math.PI * (1 - clamp(frac, 0, 1)); return [CX + r * Math.cos(t), CY - r * Math.sin(t)]; };
  const f = n => n.toFixed(1);
  function ring(a, b, r1, r2) { const [x1, y1] = P(a, r2), [x2, y2] = P(b, r2), [x3, y3] = P(b, r1), [x4, y4] = P(a, r1); return `M${f(x1)},${f(y1)} A${r2},${r2} 0 0 1 ${f(x2)},${f(y2)} L${f(x3)},${f(y3)} A${r1},${r1} 0 0 0 ${f(x4)},${f(y4)} Z`; }
  function pie(a, b, r) { const [x1, y1] = P(a, r), [x2, y2] = P(b, r); return `M${CX},${CY} L${f(x1)},${f(y1)} A${r},${r} 0 0 1 ${f(x2)},${f(y2)} Z`; }
  /** Rot/Schwarz-Segmente ohne Zahlen und ohne Grün */
  function segments(n, r1, r2) { return Array.from({ length: n }, (_, i) => `<path class="czm-seg ${i % 2 ? 'is-black' : 'is-red'}" d="${r1 ? ring(i / n, (i + 1) / n, r1, r2) : pie(i / n, (i + 1) / n, r2)}"/>`).join(''); }
  const pos = (frac, r) => { const [x, y] = P(frac, r); return `left:${f(x / 10)}%;top:${f(y / 5.4)}%`; };

  // ================================================================ Beamer-Szenen
  function mcBeamer(q, container, ctx, winners) {
    const reveal = Boolean(ctx.reveal);
    const m = choiceModel(q, ctx, winners);
    const n = m.rows.length;
    container.innerHTML = `<div class="czm czm-mc czm-n${Math.min(n, 6)}${reveal ? ' is-reveal' : ''}">${titleHTML(q, reveal ? percentHTML(m) : '')}<div class="czm-cards">${m.rows.map(r => bigCard(r, reveal)).join('')}</div></div>`;
    flipLater(container);
  }
  /** Verlierer-Karten drehen sich um (nach dem Zeichnen, damit man es sieht) */
  function flipLater(container) {
    const losers = container.querySelectorAll('.czm-cardwrap.is-lose');
    if (!losers.length) return;
    if (reduced()) { losers.forEach(el => el.classList.add('is-flipped')); return; }
    setTimeout(() => losers.forEach((el, i) => setTimeout(() => el.classList.add('is-flipped'), i * 140)), 450);
  }
  function mediaChoiceBeamer(q, container, ctx, kind) {
    const reveal = Boolean(ctx.reveal);
    const correct = Types()?.get(q.type)?.bigReveal?.(q, ctx.result) || [];
    const m = choiceModel(q, ctx, correct);
    const src = App()?.sanitizeURL ? App().sanitizeURL(kind === 'image' ? (q.image || q.imageUrl || '') : (q.audio || q.audioUrl || '')) : '';
    const media = kind === 'image'
      ? `<figure class="czm-frame">${src ? `<img src="${esc(src)}" alt="${esc(q.imageAlt || 'Bild zur Quizfrage')}">` : '<span class="czm-noimg">Kein Bild hinterlegt</span>'}</figure>`
      : rouletteHTML(src);
    container.innerHTML = `<div class="czm czm-media czm-media--${kind}${reveal ? ' is-reveal' : ''}">${titleHTML(q, reveal ? percentHTML(m) : '')}<div class="czm-media-row"><div class="czm-media-left">${media}</div><div class="czm-media-right">${kind === 'audio' ? waveHTML() : ''}<div class="czm-scards">${m.rows.map(r => smallCard(r, reveal)).join('')}</div></div></div></div>`;
    if (kind === 'audio') mountRoulette(container);
  }

  // ---------- Roulettekessel (Audio-Quiz): dreht nur, solange das Audio läuft; Kugel läuft gegen die Drehrichtung
  function rouletteHTML(src) {
    const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
    const pockets = ORDER.map((n, i) => { const a = (i / POCKETS) * 2 * Math.PI, b = ((i + 1) / POCKETS) * 2 * Math.PI; const pt = (ang, r) => `${f(200 + r * Math.sin(ang))},${f(200 - r * Math.cos(ang))}`; return `<path class="${n === 0 ? 'is-green' : RED.has(n) ? 'is-red' : 'is-black'}" d="M${pt(a, 172)} A172,172 0 0 1 ${pt(b, 172)} L${pt(b, 128)} A128,128 0 0 0 ${pt(a, 128)} Z"/>`; }).join('');
    const spokes = [0, 90, 180, 270].map(d => `<rect x="196" y="72" width="8" height="128" rx="4" transform="rotate(${d} 200 200)"/>`).join('');
    return `<div class="czm-roulette" data-landed="0"><svg viewBox="0 0 400 400" aria-hidden="true"><circle class="czm-rim" cx="200" cy="200" r="196"/><circle class="czm-rim-in" cx="200" cy="200" r="178"/><g class="czm-wheel">${pockets}<circle class="czm-cone" cx="200" cy="200" r="126"/><g class="czm-spokes">${spokes}</g><circle class="czm-hub" cx="200" cy="200" r="22"/></g><g class="czm-ballring"><circle class="czm-ball" cx="200" cy="34" r="9"/></g></svg>${src ? `<audio class="czm-audio" controls preload="metadata" playsinline src="${esc(src)}"></audio>` : '<span class="czm-noaudio">Keine Audioquelle hinterlegt</span>'}</div>`;
  }
  function waveHTML() { return `<div class="czm-wave" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => `<i style="--h:${(30 + ((i * 37) % 70))}%;--i:${i}"></i>`).join('')}</div><div class="czm-wave-time"><span class="czm-t-now">0:00</span><span class="czm-t-all">–:–</span></div>`; }
  const mmss = s => { s = Math.max(0, Math.floor(num(s))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function mountRoulette(container) {
    const box = container.querySelector('.czm-roulette'); if (!box) return;
    const wheel = box.querySelector('.czm-wheel'), ball = box.querySelector('.czm-ballring'), audio = box.querySelector('audio');
    const scene = container.querySelector('.czm-media');
    const tNow = container.querySelector('.czm-t-now'), tAll = container.querySelector('.czm-t-all');
    let w = 0, b = 0, speed = 0, playing = false, frame = 0, last = 0, land = null;
    const paint = () => { wheel.setAttribute('transform', `rotate(${f(w)} 200 200)`); ball.setAttribute('transform', `rotate(${f(b)} 200 200)`); };
    const setLanded = on => { box.dataset.landed = on ? '1' : '0'; ball.querySelector('.czm-ball').setAttribute('cy', on ? '58' : '34'); };
    const loop = now => {
      if (!box.isConnected) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (playing) { speed = Math.min(90, speed + 120 * dt); w += speed * dt; b -= speed * 2.2 * dt; }
      else if (land) { const k = Math.min(1, (now - land.start) / 1400); const e = 1 - Math.pow(1 - k, 3); w = land.w0 + land.dw * e; b = land.b0 + (land.target - land.b0) * e; if (k >= 1) { land = null; setLanded(true); } }
      paint();
      if (playing || land) frame = requestAnimationFrame(loop); else frame = 0;
    };
    const kick = () => { if (!frame) { last = 0; frame = requestAnimationFrame(loop); } };
    const start = () => { playing = true; land = null; setLanded(false); scene?.classList.add('is-playing'); if (reduced()) { playing = false; return; } kick(); };
    const stop = () => {
      scene?.classList.remove('is-playing');
      if (!playing && !reduced()) return;
      playing = false;
      const dw = speed * 0.7, w1 = w + dw;
      const spot = rouletteLanding(w1, b - speed * 0.9);
      if (reduced()) { w = w1; b = spot.angle; paint(); setLanded(true); return; }
      land = { start: performance.now(), w0: w, dw, b0: b, target: spot.angle - 360 * Math.ceil(Math.max(0, spot.angle - b) / 360) };
      kick();
    };
    if (!audio) { // v50: Song-Enthüllung – Ausschnitte laufen über SylasphereMedia (Web Audio), nicht über ein <audio>-Element
      const onMedia = e => { if (!box.isConnected) { document.removeEventListener('sylasphere:media', onMedia); return; } if (e.detail?.playing) start(); else stop(); };
      document.addEventListener('sylasphere:media', onMedia);
    }
    if (audio) {
      audio.addEventListener('play', start);
      audio.addEventListener('pause', stop);
      audio.addEventListener('ended', stop);
      const time = () => { if (tNow) tNow.textContent = mmss(audio.currentTime); if (tAll) tAll.textContent = Number.isFinite(audio.duration) ? mmss(audio.duration) : '–:–'; if (scene) scene.style.setProperty('--progress', String(audio.duration ? audio.currentTime / audio.duration : 0)); };
      audio.addEventListener('timeupdate', time); audio.addEventListener('loadedmetadata', time);
    }
    paint();
    box._czm = { start, stop };
  }

  function trueFalseBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const opts = list(q.options).length ? q.options : [{ id: 'true', text: 'Wahr' }, { id: 'false', text: 'Falsch' }];
    const m = choiceModel(Object.assign({}, q, { options: opts }), ctx, q.correctAnswer ? [q.correctAnswer] : []);
    const answered = Object.keys(ctx.answers || {}).length;
    const field = (r, i) => `<div class="czm-tf czm-tf--${i ? 'black' : 'red'}${reveal ? (r.win ? ' is-win' : ' is-lose') : ''}"><span class="czm-tf-suit">${i ? '♠' : '♥'}</span><b class="czm-tf-word">${esc(r.text)}</b>${reveal ? `<div class="czm-tf-chips">${Array.from({ length: Math.min(10, r.votes) }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div><span class="czm-tf-count">${r.votes === 1 ? '1 Chip' : `${r.votes} Chips`} gesetzt${r.win ? ' · richtig' : ''}</span>` : ''}</div>`;
    const mid = reveal ? `<div class="czm-tf-mid">${percentHTML(m)}</div>` : `<div class="czm-tf-mid"><span class="czm-tf-q">Rot oder Schwarz?</span><span class="czm-tf-set">${answered} ${answered === 1 ? 'Chip' : 'Chips'} gesetzt</span></div>`;
    container.innerHTML = `<div class="czm czm-truefalse${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="czm-tf-row">${field(m.rows[0], 0)}${mid}${field(m.rows[1] || m.rows[0], 1)}</div></div>`;
  }

  function dilemmaBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = dilemmaModel(q, ctx);
    const cards = m.rows.map((r, i) => `${i ? '<span class="czm-or">oder</span>' : ''}<div class="czm-dl${reveal ? (r.win ? ' is-win' : ' is-lose') : ''}">${reveal ? `<div class="czm-dl-top">${stackHTML(r.votes, r.win)}<b>${r.votes === 1 ? '1 Stimme' : `${r.votes} Stimmen`}</b></div>` : ''}<div class="czm-dl-card${r.red ? ' is-red' : ''}"><span class="czm-dl-suit">${r.suit}</span><b class="czm-t-${textSize(r.text)}">${esc(r.text)}</b></div></div>`).join('');
    const info = reveal && m.noMajority
      ? '<div class="czm-info is-tie"><small>Gleichstand</small><p>Keine Mehrheit – <b>niemand bekommt Punkte</b>.</p></div>'
      : '<div class="czm-info"><small>Mehrheit gewinnt</small><p>Wer mit der Mehrheit liegt, bekommt die Punkte. Bei Gleichstand: niemand.</p></div>';
    container.innerHTML = `<div class="czm czm-dilemma czm-n${Math.min(m.rows.length, 4)}${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="czm-dl-row"><div class="czm-dl-cards">${cards}</div>${info}</div></div>`;
  }

  function surveyBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const winners = Types()?.get('survey')?.bigReveal?.(q) || [];
    const m = choiceModel(q, ctx, winners);
    const ranked = m.rows.slice().sort((a, b) => num(b.value) - num(a.value));
    const slots = ranked.map((r, i) => reveal
      ? `<div class="czm-sv is-open${r.win ? ' is-top' : ''}" style="--i:${i}"><span class="czm-sv-rank">${i + 1}</span><b>${esc(r.text)}</b><span class="czm-sv-picks">${r.voters.slice(0, 4).map(p => esc(avatar(p.avatar))).join('')}${r.voters.length > 4 ? `+${r.voters.length - 4}` : ''}</span><span class="czm-sv-val">${fmtNum(num(r.value))}</span></div>`
      : `<div class="czm-sv"><span class="czm-sv-rank">${i + 1}</span><b>noch verdeckt</b></div>`).join('');
    const top = ranked[0];
    const info = reveal
      ? `<div class="czm-info"><small>Top-Antwort</small><p><b>${esc(top?.text || '–')}</b> – ${m.percent} % · ${m.right} von ${m.total} richtig.</p></div>`
      : `<div class="czm-info"><small>Umfrage</small><p>Was hat das Publikum am häufigsten gesagt? ${ranked.length} Antworten sind verdeckt.</p></div>`;
    container.innerHTML = `<div class="czm czm-survey${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="czm-sv-row"><div class="czm-sv-board czm-sv-n${Math.min(ranked.length, 8)}">${slots}</div>${info}</div></div>`;
  }

  function buzzerBeamer(q, container, ctx) {
    const r = ctx.result && ctx.result.kind === 'buzzer' ? ctx.result : { status: 'open', eliminatedIds: [] };
    const players = list(ctx.players);
    const by = id => players.find(p => p.id === id) || null;
    const started = num(ctx.startedAt);
    const rec = r.contenderId ? ctx.answers?.[r.contenderId] : null;
    const time = rec?.submittedAt && started ? `${fmtNum(Math.round((rec.submittedAt - started) / 10) / 100)} s` : '';
    const out = list(r.eliminatedIds).map(by).filter(Boolean);
    let side;
    if (ctx.reveal) {
      const w = r.winnerId ? by(r.winnerId) : null;
      side = `<span class="czm-bz-eyebrow">${w ? 'Gewertet' : 'Aufgelöst'}</span>${w ? `<div class="czm-bz-who">${jeton(w, players, 'xl')}<div><b>${esc(w.name)}</b><em>richtig</em></div></div>` : '<div class="czm-bz-who"><div><b>Ohne Gewinner</b></div></div>'}${q.solution ? `<div class="czm-bz-sol"><small>Lösung</small><b>${esc(q.solution)}</b></div>` : ''}`;
    } else if (r.status === 'locked' && r.contenderId) {
      const c = by(r.contenderId) || { name: r.contenderName || 'Spieler' };
      side = `<span class="czm-bz-eyebrow">Am schnellsten</span><div class="czm-bz-who">${jeton(c, players, 'xl')}<div><b>${esc(c.name)}</b>${time ? `<em>${esc(time)}</em>` : '<em>antwortet …</em>'}</div></div>${q.buzzerMode === 'text' && r.contenderAnswer ? `<div class="czm-bz-sol"><small>Antwort</small><b>${esc(String(r.contenderAnswer))}</b></div>` : ''}`;
    } else side = `<span class="czm-bz-eyebrow">${r.status === 'exhausted' ? 'Kein Spieler mehr frei' : 'Buzzer ist frei'}</span><p class="czm-bz-hint">${q.buzzerMode === 'text' ? 'Wer zuerst die richtige Antwort schickt, gewinnt.' : 'Wer zuerst drückt, darf antworten.'}</p>`;
    const outList = out.length ? `<div class="czm-bz-out">${out.map(p => `<div>${jeton(p, players, 's')}<span>${esc(p.name)}</span><b>✗ gesperrt</b></div>`).join('')}</div>` : '';
    const live = !ctx.reveal && r.status === 'open';
    container.innerHTML = `<div class="czm czm-buzzer${live ? ' is-open' : ''}">${titleHTML(q)}<div class="czm-bz-row"><div class="czm-bz-btn" aria-hidden="true"><span>Buzz!</span></div><div class="czm-bz-side">${side}${outList}</div></div></div>`;
  }

  function estimateBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = estimateModel(q, ctx);
    const players = list(ctx.players);
    const R1 = 330, R2 = 450;
    const ticks = Array.from({ length: 11 }, (_, i) => { const [x1, y1] = P(i / 10, R2 - 8), [x2, y2] = P(i / 10, R2 - 30); return `<line class="czm-tick" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`; }).join('');
    const [nx, ny] = P(m.targetFrac, R1 - 20);
    const needle = reveal ? `<line class="czm-needle" x1="${CX}" y1="${CY}" x2="${f(nx)}" y2="${f(ny)}"/>` : '';
    const pins = reveal ? m.tips.map(t => `<span class="czm-pin${t.correct ? ' is-hit' : ''}" style="${pos(t.frac, R2 - 60 - t.lane * 82)}">${t.player ? jeton(t.player, players, 's') : ''}<em>${esc(fmtNum(t.value))}</em></span>`).join('') : '';
    const side = reveal
      ? `<div class="czm-est-side"><span class="czm-eyebrow">Lösung</span><b class="czm-big">${esc(fmtNum(m.target))}</b>${m.unit ? `<span class="czm-unit">${esc(m.unit)}</span>` : ''}${m.best.length ? `<div class="czm-best">${m.best[0].player ? jeton(m.best[0].player, players, 'm') : ''}<div><b>${esc(m.best.map(t => t.name).slice(0, 2).join(' & '))} – ${m.best[0].dist === 0 ? 'genau getroffen!' : `nur ${esc(fmtNum(m.best[0].dist))} daneben!`}</b><span>Der knappste Tipp</span></div></div>` : ''}</div>`
      : `<div class="czm-est-side"><span class="czm-eyebrow">Euer Tipp</span><p class="czm-range-text">Zwischen <b>${esc(withUnit(m.min, m.unit))}</b> und <b>${esc(withUnit(m.max, m.unit))}</b></p></div>`;
    container.innerHTML = `<div class="czm czm-estimate${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="czm-est-row"><div class="czm-half"><svg viewBox="0 0 1000 540" aria-hidden="true"><path class="czm-rimarc" d="${ring(0, 1, R2, R2 + 14)}"/>${segments(20, R1, R2)}${ticks}${needle}<circle class="czm-hubc" cx="${CX}" cy="${CY}" r="44"/></svg>${pins}<span class="czm-half-min">${esc(withUnit(m.min, m.unit))}</span><span class="czm-half-max">${esc(withUnit(m.max, m.unit))}</span></div>${side}</div></div>`;
  }

  function wavelengthRevealHTML(q, m, players) {
    const o = WL_GEO, W = window.SylasphereWavelength;
    const at = (v, r) => { const t = Math.PI * (1 - clamp(v / 100, 0, 1)); return [o.cx + r * Math.cos(t), o.cy - r * Math.sin(t)]; };
    const wedge = (a, b, r) => { const [x1, y1] = at(a, r), [x2, y2] = at(b, r); return `M${o.cx},${o.cy} L${f(x1)},${f(y1)} A${r},${r} 0 0 1 ${f(x2)},${f(y2)} Z`; };
    const arcs = (n, r) => Array.from({ length: n }, (_, i) => `<path class="czm-seg ${i % 2 ? 'is-black' : 'is-red'}" d="${wedge(i * 100 / n, (i + 1) * 100 / n, r)}"/>`).join('');
    const placed = wavelengthLayout(m.marks);
    const outer = Math.max(o.rim + 60, ...placed.map(x => x.r + 14));
    const t = m.target, [a, b, c] = m.zones;
    // Lösungs-Keil reicht über den Rahmen bis hinter die Schilder → jede Linie lässt sich farblich einer Zone zuordnen
    const bands = [[t - c, t - b, 2], [t - b, t - a, 3], [t - a, t + a, 4], [t + a, t + b, 3], [t + b, t + c, 2]].map(([x, y, p]) => [clamp(x, 0, 100), clamp(y, 0, 100), p]).filter(([x, y]) => y > x)
      .map(([x, y, p]) => `<path class="czm-wl-zone czm-wl-zone--${p}" d="${wedge(x, y, outer)}"/>`).join('');
    const [tx, ty] = at(t, outer);
    const lines = placed.map(x => (x.bx == null
      ? `<line class="czm-wl-line${x.p ? ' is-hit' : ''}" x1="${o.cx}" y1="${o.cy}" x2="${f(x.ex)}" y2="${f(x.ey)}"/>`
      : `<polyline class="czm-wl-line${x.p ? ' is-hit' : ''}" fill="none" points="${o.cx},${o.cy} ${f(x.ex)},${f(x.ey)} ${f(x.bx)},${f(x.by)}"/>`)).join('');
    const pts = x => (W?.pointsForZone ? W.pointsForZone(q, x.p) : x.points);
    const tags = placed.map((x, i) => `<div class="czm-wl-tag${x.p ? ' is-hit' : ' is-miss'}" style="left:${f(x.lx / o.w * 100)}%;top:${f(x.ly / o.h * 100)}%;--i:${i}">${x.player ? jeton(x.player, players, 's') : ''}<span><b>${esc(x.name || x.player?.name || 'Spieler')}</b><em>${x.p ? `${esc(W?.zoneName ? W.zoneName(x.p) : 'Treffer')} +${pts(x)}` : 'daneben · 0'}</em></span></div>`).join('');
    const legend = W?.legendText ? `<p class="czm-wl-legend">${esc(W.legendText(q))}</p>` : '';
    return `<div class="czm-wl-reveal" style="--w:${o.w}px;--h:${o.h}px"><svg viewBox="0 0 ${o.w} ${o.h}" aria-hidden="true">${bands}<path class="czm-wl-rim" d="${wedge(0, 100, o.rim + 18)}"/>${arcs(24, o.rim)}<path class="czm-wl-in" d="${wedge(0, 100, o.rim * .55)}"/><g class="czm-wl-over">${[[t - c, t + c]].map(([x, y]) => `<path class="czm-wl-zone-edge" d="${wedge(clamp(x, 0, 100), clamp(y, 0, 100), outer)}"/>`).join('')}</g>${lines}<line class="czm-needle is-cyan" x1="${o.cx}" y1="${o.cy}" x2="${f(tx)}" y2="${f(ty)}"/><circle class="czm-hubc" cx="${o.cx}" cy="${o.cy}" r="34"/></svg>${tags}<div class="czm-wl-poles"><span>◀ ${esc(m.left)}</span><span>${esc(m.right)} ▶</span></div></div>${legend}`;
  }
  function wavelengthBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = wavelengthModel(q, ctx);
    const players = list(ctx.players);
    if (reveal) {
      // v56: große Auflösung mit verlängerten Linien und Schildern
      const info = `<p class="czm-wl-info"><span>Geheime Stelle</span> <b>${esc(m.clue || '–')}</b>${m.best ? ` · <b>${esc(m.best.name)}</b> lag am nächsten dran` : ''}</p>`;
      container.innerHTML = `<div class="czm czm-wavelength is-reveal is-v56">${titleHTML(q)}<div class="czm-wl-stage">${wavelengthRevealHTML(q, m, players)}${info}</div></div>`;
      return;
    }
    const R = 450, RIN = 250;
    const t = m.target / 100, [a, b, c] = m.zones.map(z => z / 100);
    const bands = reveal ? [[t - c, t - b, 2], [t - b, t - a, 3], [t - a, t + a, 4], [t + a, t + b, 3], [t + b, t + c, 2]].map(([x, y, p]) => [clamp(x, 0, 1), clamp(y, 0, 1), p]).filter(([x, y]) => y > x).map(([x, y, p]) => `<path class="czm-band czm-band--${p}" d="${pie(x, y, R + 4)}"/>`).join('') : '';
    const [nx, ny] = P(t, R - 10);
    const needle = reveal ? `<line class="czm-needle is-cyan" x1="${CX}" y1="${CY}" x2="${f(nx)}" y2="${f(ny)}"/>` : '';
    const pins = reveal ? m.marks.map(x => `<span class="czm-pin${x.p ? ' is-hit' : ''}" style="${pos(x.v / 100, R - 50 - x.lane * 70)}">${x.player ? jeton(x.player, players, 's') : ''}</span>`).join('') : '';
    const info = reveal
      ? `<div class="czm-info"><small>Geheime Stelle</small>${m.clue ? `<p class="czm-clue">${esc(m.clue)}</p>` : ''}<p>${esc(window.SylasphereWavelength?.legendText?.(q) || 'Goldene Mitte = volle Punkte, heller Rand = weniger.')}</p>${m.best ? `<p><b>${esc(m.best.name)}</b> lag am nächsten dran.</p>` : ''}</div>`
      : `<div class="czm-info"><small>Wo liegt …</small><p class="czm-clue">${esc(m.clue || '–')}</p><p>Dreht euren Zeiger auf dem Handy – die geheime Stelle ist verdeckt.</p></div>`;
    container.innerHTML = `<div class="czm czm-wavelength${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="czm-wl-row"><div class="czm-half czm-half--wl"><svg viewBox="0 0 1000 540" aria-hidden="true"><path class="czm-wl-rim" d="${pie(0, 1, R + 22)}"/>${segments(24, 0, R)}${bands}<path class="czm-wl-in" d="${pie(0, 1, RIN)}"/>${needle}<circle class="czm-hubc" cx="${CX}" cy="${CY}" r="44"/></svg>${pins}<div class="czm-wl-poles"><span>◀ ${esc(m.left)}</span><span>${esc(m.right)} ▶</span></div></div>${info}</div></div>`;
  }

  // ---------- Zeitduell: Standard-Darstellung (Bild, Uhren-Logik, Eingabe) + Casino-Seitenkarten
  const fmtClock = ms => { const s = Math.max(0, ms) / 1000; if (s < 10) return `0:0${s.toFixed(1).replace('.', ',')}`; const t = Math.ceil(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  function duelBeamer(q, container, ctx) {
    const def = Types()?.get('time-duel');
    if (!def) return false;
    def.render(q, container, ctx);
    const root = container.querySelector('.duel'); if (!root) return false;
    root.classList.add('czm-duel');
    let now = root.querySelector('.czm-duel-now'), next = root.querySelector('.czm-duel-next');
    if (!now) { now = document.createElement('div'); now.className = 'czm-duel-card czm-duel-now'; root.prepend(now); }
    if (!next) { next = document.createElement('div'); next.className = 'czm-duel-card czm-duel-next'; root.querySelector('.duel-stage')?.after(next); }
    root._czmCtx = ctx;
    const paint = () => {
      const c = root._czmCtx || {};
      const m = duelModel(c.game, c.players);
      const players = list(c.players);
      root.classList.toggle('is-reveal', Boolean(c.reveal));
      if (c.reveal) { // Auflösung: Sieger links, Platzierung rechts (aus der Spiellogik)
        const places = def.game?.placements ? def.game.placements(c.game) : [];
        const by = id => players.find(p => p.id === id) || { id, name: 'Spieler', avatar: '🙂' };
        const keyR = JSON.stringify(places.map(p => [p.playerId, p.rank, p.out]));
        if (now.dataset.key !== `r${keyR}`) { now.dataset.key = `r${keyR}`; const w = places[0] ? by(places[0].playerId) : null; now.innerHTML = w ? `<span class="czm-eyebrow">Gewinnt das Duell</span>${jeton(w, players, 'xl')}<b class="czm-duel-name">${esc(w.name)}</b><b class="czm-duel-clock">${fmtClock(places[0].remainingMs)}</b><span class="czm-duel-sub">Restzeit</span>` : '<span class="czm-eyebrow">Duell beendet</span>'; }
        if (next.dataset.key !== `r${keyR}`) { next.dataset.key = `r${keyR}`; next.innerHTML = `<span class="czm-eyebrow">Platzierung</span><div class="czm-duel-places">${places.slice(0, 6).map(p => `<div${p.out ? ' class="is-out"' : ''}><b>${p.rank}.</b>${jeton(by(p.playerId), players, 's')}<span>${esc(by(p.playerId).name)}</span><em>${p.out ? 'raus' : fmtClock(p.remainingMs)}</em></div>`).join('')}${places.length > 6 ? `<small>+ ${places.length - 6} weitere</small>` : ''}</div>`; }
        return;
      }
      const keyNow = JSON.stringify([m.active?.id, m.phase, m.alive]);
      if (now.dataset.key !== keyNow) { now.dataset.key = keyNow; now.innerHTML = m.active ? `<span class="czm-eyebrow">${m.phase === 'paused' ? 'Pause' : 'Am Zug'}</span>${jeton(m.active, players, 'xl')}<b class="czm-duel-name">${esc(m.active.name)}</b><b class="czm-duel-clock"></b><span class="czm-duel-sub">${m.alive} von ${m.total} im Spiel</span>` : `<span class="czm-eyebrow">${m.phase === 'done' ? 'Duell beendet' : 'Gleich geht’s los'}</span><span class="czm-duel-sub">${m.total ? `${m.total} Spieler` : 'Der Zufall bestimmt, wer beginnt.'}</span>`; }
      const keyNext = JSON.stringify([m.next?.id, m.then?.id]);
      if (next.dataset.key !== keyNext) { next.dataset.key = keyNext; next.innerHTML = m.next ? `<span class="czm-eyebrow">Als Nächstes</span>${jeton(m.next, players, 'l')}<b class="czm-duel-name">${esc(m.next.name)}</b><b class="czm-duel-clock is-wait"></b><span class="czm-duel-sub">wartet</span>${m.then ? `<span class="czm-duel-then">danach: ${esc(m.then.name)}</span>` : ''}` : `<span class="czm-eyebrow">Als Nächstes</span><span class="czm-duel-sub">${m.active ? 'Nur noch eine Uhr läuft' : '–'}</span>`; }
      const cn = now.querySelector('.czm-duel-clock'); if (cn && m.active) { const txt = fmtClock(m.active.ms); if (cn.textContent !== txt) cn.textContent = txt; cn.classList.toggle('is-critical', m.active.ms <= 5000); }
      const cx = next.querySelector('.czm-duel-clock'); if (cx && m.next) { const txt = fmtClock(m.next.ms); if (cx.textContent !== txt) cx.textContent = txt; }
    };
    paint();
    if (!root._czmLoop) root._czmLoop = setInterval(() => { if (!root.isConnected) { clearInterval(root._czmLoop); root._czmLoop = null; return; } paint(); }, 100);
    return true;
  }

  function fightBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const players = list(ctx.players);
    if (!reveal) {
      const done = new Set(Object.keys(ctx.answers || {}));
      const rows = players.map(p => `<div class="czm-fl-p${done.has(p.id) ? ' is-done' : ''}">${jeton(p, players, 's')}<span>${esc(p.name)}</span><b>${done.has(p.id) ? '✓ abgegeben' : 'schreibt …'}</b></div>`).join('');
      container.innerHTML = `<div class="czm czm-fight">${titleHTML(q)}<div class="czm-fl-row"><div class="czm-fl-main"><div class="czm-fl-count"><b>${num(q.maxEntries, 5)}</b><span>Begriffe pro Spieler – jeder Treffer zählt</span></div><div class="czm-fl-chips"><span class="czm-fl-chip is-ghost">Ein Begriff pro Zeile …</span></div></div><div class="czm-fl-side czm-fl-n${Math.min(players.length, 13)}">${rows}</div></div></div>`;
      return;
    }
    const m = fightModel(q, ctx);
    const chips = m.solutions.map(s => `<span class="czm-fl-chip${s.found ? '' : ' is-miss'}">${esc(s.text)}</span>`).join('');
    const rows = m.rows.map(r => { const p = players.find(x => x.id === r.id) || { id: r.id, name: r.name }; return `<div class="czm-fl-p is-done">${jeton(p, players, 's')}<span>${esc(r.name)}</span><b>${r.hits} ${r.hits === 1 ? 'Begriff' : 'Begriffe'}</b></div>`; }).join('');
    container.innerHTML = `<div class="czm czm-fight is-reveal">${titleHTML(q)}<div class="czm-fl-row"><div class="czm-fl-main"><div class="czm-fl-count"><b>${m.found}</b><span>von ${m.solutions.length} Begriffen gefunden</span></div><div class="czm-fl-chips">${chips}</div></div><div class="czm-fl-side czm-fl-n${Math.min(m.rows.length, 13)}">${rows || '<p class="czm-duel-sub">Keine Antworten</p>'}</div></div></div>`;
  }

  // ================================================================ Handy-Szenen (bisherige Eingabe + Casino-Ergänzungen)
  const baseRender = (q, container, ctx) => { Types()?.get(q.type)?.render(q, container, ctx, window.SylasphereTypeKit); };
  function estimatePhone(q, container, ctx) {
    baseRender(q, container, ctx);
    const input = container.querySelector('input.estimate-range');
    if (!input || ctx.readOnly || ctx.reveal) return;
    const step = Math.max(1e-9, num(q.step, 1));
    const row = document.createElement('div'); row.className = 'czm-steps';
    [[-10, '−10'], [-1, '−1'], [1, '+1'], [10, '+10']].forEach(([k, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn czm-step'; b.textContent = label; b.setAttribute('aria-label', `${label} ${q.unit || ''}`.trim());
      b.addEventListener('click', () => { const v = clamp(Math.round((num(input.value) + k * step) / step) * step, num(q.min), num(q.max, 100)); input.value = String(Number(v.toFixed(6))); input.dispatchEvent(new Event('input', { bubbles: true })); });
      row.append(b);
    });
    container.querySelector('.range-labels')?.after(row);
    container.querySelector('.question-shell')?.classList.add('czm-phone-est');
  }
  const PCX = 100, PCY = 100, PR = 92;
  const pp = (v, r) => { const t = Math.PI * (1 - clamp(v, 0, 100) / 100); return [PCX + r * Math.cos(t), PCY - r * Math.sin(t)]; };
  function wavelengthPhone(q, container, ctx) {
    baseRender(q, container, ctx);
    const svg = container.querySelector('svg.wl-svg');
    const face = svg?.querySelector('.wl-face');
    if (face) {
      const n = 16;
      const wedges = Array.from({ length: n }, (_, i) => { const [x1, y1] = pp(i / n * 100, PR), [x2, y2] = pp((i + 1) / n * 100, PR); return `<path class="${i % 2 ? 'is-black' : 'is-red'}" d="M${PCX},${PCY} L${f(x1)},${f(y1)} A${PR},${PR} 0 0 1 ${f(x2)},${f(y2)} Z"/>`; }).join('');
      face.insertAdjacentHTML('afterend', `<g class="czm-wl-wedges">${wedges}</g>`);
    }
    container.querySelector('.question-shell')?.classList.add('czm-phone-wl');
    const range = container.querySelector('input.wl-range');
    if (!range || ctx.readOnly || ctx.reveal) return;
    const row = document.createElement('div'); row.className = 'czm-nudge';
    [[-2, '◀ etwas links'], [2, 'etwas rechts ▶']].forEach(([k, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn czm-step'; b.textContent = label;
      b.addEventListener('click', () => { range.value = String(clamp(num(range.value, 50) + k, 0, 100)); range.dispatchEvent(new Event('input', { bubbles: true })); });
      row.append(b);
    });
    range.after(row);
  }

  // ================================================================ Registrieren
  const api = { SUITS, rouletteHTML, mountRoulette, jeton, choiceModel, dilemmaModel, estimateModel, wavelengthModel, wavelengthLayout, WL_GEO, duelModel, fightModel, rouletteLanding, POCKETS, textSize, fmtClock };
  window.SylasphereCasinoModes = api;
  const D = window.SylasphereDesigns;
  if (D?.registerScene) {
    const mc = (q, c, ctx) => mcBeamer(q, c, ctx, Types()?.get('multiple-choice')?.bigReveal?.(q) || []);
    D.registerScene(ID, 'multiple-choice', { beamer: mc });
    D.registerScene(ID, 'image-quiz', { beamer: (q, c, ctx) => mediaChoiceBeamer(q, c, ctx, 'image') });
    D.registerScene(ID, 'audio-quiz', { beamer: (q, c, ctx) => mediaChoiceBeamer(q, c, ctx, 'audio') });
    D.registerScene(ID, 'true-false', { beamer: trueFalseBeamer, live: true });
    D.registerScene(ID, 'consensus', { beamer: dilemmaBeamer });
    D.registerScene(ID, 'survey', { beamer: surveyBeamer });
    D.registerScene(ID, 'buzzer', { beamer: buzzerBeamer });
    D.registerScene(ID, 'estimate', { beamer: estimateBeamer, phone: estimatePhone });
    D.registerScene(ID, 'wavelength', { beamer: wavelengthBeamer, phone: wavelengthPhone });
    D.registerScene(ID, 'time-duel', { beamer: duelBeamer });
    D.registerScene(ID, 'fight-list', { beamer: fightBeamer, live: true });
  }
})();
