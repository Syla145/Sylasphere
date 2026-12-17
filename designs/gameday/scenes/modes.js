(function () {
  'use strict';

  /*
   * Gameday – Szenen Paket 2 (v59): Spielmodi am Beamer und Handy
   * ------------------------------------------------------------------
   * Vorlagen (design/vorlagen/gameday/): FrageMC, AufloesungMC, Modus-Bilderquiz, Modus-AudioQuiz, Modus-Dilemma,
   * Modus-WahrFalsch, Modus-PublikumsDuell, Buzzer, Schaetzfrage, Modus-Wavelength, Modus-Zeitduell, Modus-FightList,
   * HandyFrage/HandyErgebnis, Handy-Buzzer, Handy-Schaetzen, Handy-Wavelength.
   *
   * Nur Darstellung. Die Datenmodelle (Stimmen je Option, Tipps, Wavelength-Zonen + Schilder, Duell-Reihenfolge, Fight-List-Treffer)
   * sind dieselben wie beim Casino und kommen aus SylasphereCasinoModes (designs/casino/scenes/modes.js, auf denselben Seiten geladen) –
   * so rechnen beide Designs garantiert gleich (z. B. „ohne Antwort zählt als falsch“, „Gleichstand = niemand Punkte“).
   * Eigene Modelle ohne DOM: helmetTiles, estimateLanes, buzzOrder, yardTicks.
   * Ruhige Variante: html[data-motion="reduced"] in scenes/modes.css (keine Balken-, Ball- und Equalizer-Bewegung).
   */
  const ID = 'gameday';
  const LETTERS = 'ABCDEFGH';
  const App = () => window.SchmobinApp;
  const Types = () => window.SylasphereTypes;
  const G = () => window.SylasphereGameday;
  const M = () => window.SylasphereCasinoModes;
  const esc = v => (App()?.escapeHTML ? App().escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const avatar = a => (App()?.avatar ? App().avatar(a) : (a || '🙂'));
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const list = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  const reduced = () => Boolean(window.SylasphereThemes?.reducedMotion?.());
  const f = n => n.toFixed(1);
  const fmtNum = n => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ','));
  const withUnit = (v, unit) => `${fmtNum(v)}${unit ? ` ${unit}` : ''}`;
  const textSize = t => { const l = String(t || '').length; return l <= 12 ? 'l' : l <= 22 ? 'm' : l <= 40 ? 's' : 'xs'; };

  // ================================================================ Bausteine
  const plaque = (p, players, size = 's') => (G()?.plaque ? G().plaque(G().jerseyColor(players, p?.id), avatar(p?.avatar), size) : `<span>${esc(avatar(p?.avatar))}</span>`);
  const helmet = (i, w = 92) => (G()?.helmetSVG ? G().helmetSVG(i, LETTERS[i] || String(i + 1), w) : esc(LETTERS[i] || ''));
  const ball = size => (G()?.ball ? G().ball(size) : '');
  const titleHTML = q => `<div class="gdm-head"><h1 class="gdm-q">${esc(q.text || '')}</h1></div>`;
  const board = (inner, cls = '') => `<div class="gd-board gdm-led${cls}">${inner}</div>`;
  function percentHTML(m) {
    return `<div class="gdm-info gdm-rate"><small>Trefferquote</small><b class="gd-led">${m.percent} %</b><span>${m.right} von ${m.total} richtig</span><em>Ohne Antwort zählt als falsch</em>${m.missing?.length ? `<p class="gdm-none">Keine Antwort: ${m.missing.map(p => esc(p.name)).join(' · ')}</p>` : ''}</div>`;
  }
  function choice(q, ctx, winners) { return M()?.choiceModel ? M().choiceModel(q, ctx, winners) : { rows: list(q.options).map((o, i) => ({ id: String(o.id), text: String(o.text ?? ''), letter: LETTERS[i], votes: 0, voters: [], win: false })), total: 0, right: 0, percent: 0, maxVotes: 0, missing: [] }; }

  // ================================================================ Modelle (ohne DOM)
  /** Helm-Kacheln: Balkenhöhe (px) je Option nach Stimmen, Gewinner hebt sich */
  function helmetTiles(m, maxPx = 240) {
    const top = Math.max(1, m.maxVotes);
    return m.rows.map((r, i) => Object.assign({}, r, { index: i, bar: r.votes ? Math.max(40, Math.round(r.votes / top * maxPx)) : 0 }));
  }
  /**
   * Tipps auf der Yard-Skala: Plakette sitzt genau über dem Wert, das Namensschild rechts daneben.
   * Bahnen (Reihen übereinander) so, dass sich Plakette + Schild zweier Tipps nie überlappen.
   * width = Breite der Skala in px; Schildbreite aus der Textlänge (lange Namen brechen um, werden nie gekürzt).
   */
  function estimateLanes(tips, width = 1500) {
    const ends = [];
    return list(tips).slice().sort((a, b) => a.frac - b.frac).map(t => {
      const label = `${t.name || t.player?.name || 'Spieler'} · ${fmtNum(num(t.value))}`;
      const labelW = Math.min(240, Math.round(label.length * 10.5) + 8);
      const x = t.frac * width, from = x - 22, to = x + 22 + 8 + labelW;
      let lane = ends.findIndex(end => from >= end + 12);
      if (lane < 0) { lane = ends.length; ends.push(to); } else ends[lane] = to;
      return Object.assign({}, t, { lane, label, labelW, flip: to > width + 60 });
    });
  }
  /** Yard-Skala: 11 Marken von min bis max */
  function yardTicks(min, max, n = 10) { return Array.from({ length: n + 1 }, (_, i) => ({ frac: i / n, value: Math.round((min + (max - min) * i / n) * 100) / 100 })); }
  /** Buzzer: Reihenfolge der Drücker nach Zeit (Sekunden seit Fragestart), Schnellster zuerst; gesperrte markiert */
  function buzzOrder(answers, startedAt, players, eliminated = []) {
    const out = new Set(list(eliminated).map(String));
    return Object.entries(answers || {}).filter(([, r]) => r && Number.isFinite(Number(r.submittedAt)))
      .map(([id, r]) => ({ id, name: list(players).find(p => p.id === id)?.name || r.name || 'Spieler', player: list(players).find(p => p.id === id) || null, sec: startedAt ? Math.max(0, (Number(r.submittedAt) - startedAt) / 1000) : null, out: out.has(String(id)) }))
      .sort((a, b) => (a.sec ?? 1e9) - (b.sec ?? 1e9));
  }
  const secText = s => (s == null ? '' : `${fmtNum(Math.round(s * 100) / 100)} s`);

  // ================================================================ Beamer: Auswahl-Modi
  function tileHTML(t, reveal, cls = '') {
    const state = reveal ? (t.win ? ' is-win' : ' is-lose') : '';
    const bar = reveal ? `<div class="gdm-bar-wrap"><span class="gdm-voters">${t.voters.slice(0, 6).map(p => esc(avatar(p.avatar))).join('')}${t.voters.length > 6 ? `<small>+${t.voters.length - 6}</small>` : ''}</span><div class="gdm-bar" style="--h:${t.bar}px"><b>${t.votes}</b></div></div>` : '';
    return `<div class="gdm-col${state}${cls}">${bar}<div class="gdm-tile">${helmet(t.index, 140)}<b class="gdm-tile-text gdm-t-${textSize(t.text)}">${esc(t.text)}</b></div></div>`;
  }
  function mcBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = choice(q, ctx, Types()?.get(q.type)?.bigReveal?.(q, ctx.result) || []);
    const tiles = helmetTiles(m, 220);
    container.innerHTML = `<div class="gdm gdm-mc gdm-n${Math.min(tiles.length, 6)}${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="gdm-mc-row"><div class="gdm-tiles">${tiles.map(t => tileHTML(t, reveal)).join('')}</div>${reveal ? percentHTML(m) : ''}</div></div>`;
  }

  // ---------- Bilderquiz / Audio-Quiz: Jumbotron + Helm-Kacheln quer
  function wideTile(t, reveal) {
    const state = reveal ? (t.win ? ' is-win' : ' is-lose') : '';
    return `<div class="gdm-wtile${state}">${helmet(t.index, 92)}<b class="gdm-wtile-text">${esc(t.text)}</b>${reveal ? `<span class="gdm-wtile-votes"><b>${t.votes}</b>${t.voters.slice(0, 4).map(p => esc(avatar(p.avatar))).join('')}${t.voters.length > 4 ? `<small>+${t.voters.length - 4}</small>` : ''}</span>` : ''}</div>`;
  }
  const EQ_BARS = 26;
  function equalizerHTML(src) {
    const bars = Array.from({ length: EQ_BARS }, (_, i) => `<i style="--h:${30 + ((i * 41) % 66)}%;--i:${i}"></i>`).join('');
    return `<div class="gdm-jumbo gdm-jumbo--audio"><div class="gdm-eq" aria-hidden="true">${bars}</div></div><div class="gdm-eq-time"><b class="gd-led gdm-t-now">0:00</b><span>Stadion-Sound</span><b class="gd-led gdm-t-all">–:–</b></div>${src ? `<audio class="gdm-audio" controls preload="metadata" playsinline src="${esc(src)}"></audio>` : '<span class="gdm-noaudio">Keine Audioquelle hinterlegt</span>'}`;
  }
  const mmss = s => { s = Math.max(0, Math.floor(num(s))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  /** Equalizer läuft nur, solange Audio spielt (Audio-Element oder Song-Ausschnitt über SylasphereMedia) */
  function mountEqualizer(container) {
    const scene = container.querySelector('.gdm-media'); if (!scene) return;
    const audio = container.querySelector('audio.gdm-audio');
    const on = playing => scene.classList.toggle('is-playing', Boolean(playing));
    if (audio) {
      audio.addEventListener('play', () => on(true)); audio.addEventListener('pause', () => on(false)); audio.addEventListener('ended', () => on(false));
      const tNow = scene.querySelector('.gdm-t-now'), tAll = scene.querySelector('.gdm-t-all');
      const time = () => { if (tNow) tNow.textContent = mmss(audio.currentTime); if (tAll) tAll.textContent = Number.isFinite(audio.duration) ? mmss(audio.duration) : '–:–'; };
      audio.addEventListener('timeupdate', time); audio.addEventListener('loadedmetadata', time);
    } else {
      const onMedia = e => { if (!scene.isConnected) { document.removeEventListener('sylasphere:media', onMedia); return; } on(e.detail?.playing); };
      document.addEventListener('sylasphere:media', onMedia);
    }
  }
  function mediaBeamer(q, container, ctx, kind) {
    const reveal = Boolean(ctx.reveal);
    const m = choice(q, ctx, Types()?.get(q.type)?.bigReveal?.(q, ctx.result) || []);
    const tiles = helmetTiles(m);
    const src = App()?.sanitizeURL ? App().sanitizeURL(kind === 'image' ? (q.image || q.imageUrl || '') : (q.audio || q.audioUrl || '')) : '';
    const media = kind === 'image'
      ? `<div class="gdm-jumbo">${src ? `<img src="${esc(src)}" alt="${esc(q.imageAlt || 'Bild zur Quizfrage')}">` : '<span class="gdm-noimg">Kein Bild hinterlegt</span>'}</div>`
      : equalizerHTML(src);
    container.innerHTML = `<div class="gdm gdm-media gdm-media--${kind}${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="gdm-media-row"><div class="gdm-media-left">${media}</div><div class="gdm-media-right"><div class="gdm-wtiles gdm-wn${Math.min(tiles.length, 6)}">${tiles.map(t => wideTile(t, reveal)).join('')}</div>${reveal ? percentHTML(m) : ''}</div></div></div>`;
    if (kind === 'audio') mountEqualizer(container);
  }

  // ---------- Dilemma: zwei große Kacheln „VS“, Mehrheit leuchtet; Gleichstand = niemand Punkte
  function dilemmaBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = M()?.dilemmaModel ? M().dilemmaModel(q, ctx) : Object.assign(choice(q, ctx, []), { noMajority: false });
    const tiles = helmetTiles(m, 200);
    const cards = tiles.map((t, i) => `${i ? '<span class="gdm-vs">VS</span>' : ''}${tileHTML(t, reveal, ' gdm-dl')}`).join('');
    const info = reveal && m.noMajority
      ? '<div class="gdm-info is-tie"><small>Gleichstand</small><p>Keine Mehrheit – <b>niemand bekommt Punkte</b>.</p></div>'
      : '<div class="gdm-info"><small>Mehrheit gewinnt</small><p>Wer mit der Mehrheit liegt, bekommt die Punkte. Gleichstand: niemand.</p></div>';
    container.innerHTML = `<div class="gdm gdm-dilemma gdm-n${Math.min(tiles.length, 4)}${reveal ? ' is-reveal' : ''}${reveal && m.noMajority ? ' is-tie' : ''}">${titleHTML(q)}<div class="gdm-dl-row"><div class="gdm-dl-cards">${cards}</div>${info}</div></div>`;
  }

  // ---------- Wahr/Falsch: zwei Endzonen
  function trueFalseBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const opts = list(q.options).length ? q.options : [{ id: 'true', text: 'Wahr' }, { id: 'false', text: 'Falsch' }];
    const m = choice(Object.assign({}, q, { options: opts }), ctx, q.correctAnswer ? [q.correctAnswer] : []);
    const answered = Object.keys(ctx.answers || {}).length;
    const players = list(ctx.players);
    const zone = (r, i) => `<div class="gdm-ez gdm-ez--${i ? 'red' : 'blue'}${reveal ? (r.win ? ' is-win' : ' is-lose') : ''}"><b class="gdm-ez-word">${esc(r.text)}</b>${reveal ? `<div class="gdm-ez-dots">${r.voters.slice(0, 10).map(p => plaque(p, players, 'xs')).join('')}${r.voters.length > 10 ? `<small>+${r.voters.length - 10}</small>` : ''}</div><span class="gdm-ez-count">${r.votes === 1 ? '1 Tipp' : `${r.votes} Tipps`} in dieser Endzone${r.win ? ' · richtig' : ''}</span>` : ''}</div>`;
    const mid = reveal ? percentHTML(m) : `<div class="gdm-ez-mid">${board(`<b class="gd-led">${answered}</b><span class="gd-board-label is-small">Tipps</span>`, ' gdm-ez-count-board')}<span>Welche Endzone?</span></div>`;
    container.innerHTML = `<div class="gdm gdm-truefalse${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="gdm-ez-row">${zone(m.rows[0], 0)}${mid}${zone(m.rows[1] || m.rows[0], 1)}</div></div>`;
  }

  // ---------- Publikums-Duell: LED-Anzeigetafel, verdeckte Felder „noch dunkel“
  function surveyBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const winners = Types()?.get('survey')?.bigReveal?.(q) || [];
    const m = choice(q, ctx, winners);
    const ranked = m.rows.slice().sort((a, b) => num(b.value) - num(a.value));
    const cells = ranked.map((r, i) => reveal
      ? `<div class="gdm-sv is-open${r.win ? ' is-top' : ''}" style="--i:${i}"><span class="gdm-sv-rank">${i + 1}</span><b>${esc(r.text)}</b><span class="gdm-sv-picks">${r.voters.slice(0, 4).map(p => esc(avatar(p.avatar))).join('')}${r.voters.length > 4 ? `<small>+${r.voters.length - 4}</small>` : ''}</span><span class="gdm-sv-val gd-led">${esc(fmtNum(num(r.value)))}</span></div>`
      : `<div class="gdm-sv"><span class="gdm-sv-rank">${i + 1}</span><em>noch dunkel</em></div>`).join('');
    const top = ranked[0];
    const info = reveal
      ? `<div class="gdm-info"><small>Top-Antwort</small><p><b>${esc(top?.text || '–')}</b> – ${m.percent} % · ${m.right} von ${m.total} lagen richtig.</p></div>`
      : `<div class="gdm-info"><small>Fans befragt</small><p>Je häufiger die Antwort, desto mehr Punkte. ${ranked.length} Felder der Tafel sind noch dunkel.</p></div>`;
    container.innerHTML = `<div class="gdm gdm-survey${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="gdm-sv-row">${board(`<div class="gdm-sv-grid${ranked.length > 4 ? ' is-two' : ''}">${cells}</div>`, ' gdm-sv-board')}${info}</div></div>`;
  }

  // ================================================================ Beamer: Tempo/Schätzen
  function buzzerBeamer(q, container, ctx) {
    const r = ctx.result && ctx.result.kind === 'buzzer' ? ctx.result : { status: 'open', eliminatedIds: [] };
    const players = list(ctx.players);
    const by = id => players.find(p => p.id === id) || null;
    const order = buzzOrder(ctx.answers, num(ctx.startedAt), players, r.eliminatedIds);
    let side;
    if (ctx.reveal) {
      const w = r.winnerId ? by(r.winnerId) : null;
      side = `<span class="gdm-eyebrow">${w ? 'Touchdown' : 'Aufgelöst'}</span>${w ? `<div class="gdm-bz-who">${plaque(w, players, 'xl')}<div><b>${esc(w.name)}</b><em class="gd-led">richtig</em></div></div>` : '<div class="gdm-bz-who"><div><b>Ohne Gewinner</b></div></div>'}${q.solution ? `<div class="gdm-bz-sol"><small>Lösung</small><b>${esc(q.solution)}</b></div>` : ''}`;
    } else if (r.status === 'locked' && r.contenderId) {
      const c = by(r.contenderId) || { id: r.contenderId, name: r.contenderName || 'Spieler' };
      const t = order.find(o => o.id === r.contenderId);
      side = `<span class="gdm-eyebrow">Am schnellsten</span><div class="gdm-bz-who">${plaque(c, players, 'xl')}<div><b>${esc(c.name)}</b>${t?.sec != null ? `<em class="gd-led">${esc(secText(t.sec))}</em>` : '<em>antwortet …</em>'}</div></div>${q.buzzerMode === 'text' && r.contenderAnswer ? `<div class="gdm-bz-sol"><small>Antwort</small><b>${esc(String(r.contenderAnswer))}</b></div>` : ''}`;
    } else side = `<span class="gdm-eyebrow">${r.status === 'exhausted' ? 'Kein Spieler mehr frei' : 'Snap ist frei'}</span><p class="gdm-bz-hint">${q.buzzerMode === 'text' ? 'Wer zuerst die richtige Antwort schickt, gewinnt.' : 'Wer zuerst drückt, darf antworten.'}</p>`;
    const rest = order.filter(o => o.id !== r.contenderId && o.id !== r.winnerId);
    const restHTML = rest.length ? `<div class="gdm-bz-list">${rest.slice(0, 6).map((o, i) => `<div class="${o.out ? 'is-out' : ''}">${o.player ? plaque(o.player, players, 'xs') : ''}<span>${i + 2}. ${esc(o.name)}</span><em>${o.out ? '✗ gesperrt' : esc(secText(o.sec))}</em></div>`).join('')}${rest.length > 6 ? `<small>+ ${rest.length - 6} weitere</small>` : ''}</div>` : '';
    const live = !ctx.reveal && r.status === 'open';
    container.innerHTML = `<div class="gdm gdm-buzzer${live ? ' is-open' : ''}">${titleHTML(q)}<div class="gdm-bz-row"><div class="gdm-snap" aria-hidden="true">${ball('l')}<span>Snap!</span></div><div class="gdm-bz-side">${side}${restHTML}</div></div></div>`;
  }

  function estimateBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = M()?.estimateModel ? M().estimateModel(q, ctx) : { min: num(q.min), max: num(q.max, 100), unit: q.unit || '', target: num(q.correctAnswer), targetFrac: 0, tips: [], best: [] };
    const players = list(ctx.players);
    const ticks = yardTicks(m.min, m.max);
    const lines = ticks.slice(1, -1).map(t => `<i class="gdm-yl" style="left:${f(t.frac * 100)}%"></i>`).join('');
    const labels = ticks.map(t => `<span class="gdm-yn" style="left:${f(t.frac * 100)}%">${esc(fmtNum(t.value))}</span>`).join('');
    const tips = reveal ? estimateLanes(m.tips) : [];
    const lanes = Math.max(1, ...tips.map(t => t.lane + 1));
    const pins = tips.map(t => `<div class="gdm-pin${t.correct ? ' is-hit' : ''}${t.flip ? ' is-flip' : ''}" style="left:${f(t.frac * 100)}%;--lane:${t.lane};--lw:${t.labelW}px">${t.player ? plaque(t.player, players, 'xs') : '<i class="gdm-pin-dot"></i>'}<span class="gdm-pin-label"><b>${esc(t.name || t.player?.name || 'Spieler')}</b> · ${esc(fmtNum(t.value))}</span><i class="gdm-pin-stem"></i></div>`).join('');
    const marker = reveal ? `<div class="gdm-marker" style="left:${f(m.targetFrac * 100)}%">${ball('l')}</div>` : '';
    const best = m.best?.[0];
    const top = reveal
      ? `<div class="gdm-est-top"><span class="gdm-eyebrow">Lösung</span>${board(`<b class="gd-led gdm-est-val">${esc(fmtNum(m.target))}</b>`, ' gdm-est-board')}${m.unit ? `<span class="gdm-est-unit">${esc(m.unit)}</span>` : ''}${best ? `<div class="gdm-best">${best.player ? plaque(best.player, players, 's') : ''}<div><b>${esc(m.best.map(t => t.name).slice(0, 2).join(' & '))} – ${best.dist === 0 ? 'genau getroffen!' : `nur ${esc(fmtNum(best.dist))} daneben!`}</b><span>Der knappste Tipp</span></div></div>` : ''}</div>`
      : `<div class="gdm-est-top"><span class="gdm-eyebrow">Euer Tipp</span><p class="gdm-est-range">Zwischen <b>${esc(withUnit(m.min, m.unit))}</b> und <b>${esc(withUnit(m.max, m.unit))}</b></p></div>`;
    container.innerHTML = `<div class="gdm gdm-estimate${reveal ? ' is-reveal' : ''}">${titleHTML(q)}${top}<div class="gdm-yard-wrap" style="--lanes:${reveal ? lanes : 0}"><div class="gdm-pins">${pins}</div><div class="gdm-yard">${lines}${marker}</div><div class="gdm-yard-nums">${labels}</div></div></div>`;
  }

  // ---------- Wavelength: Halbkreis in Tafel-Tönen, Zonen über den Rand, Linien verlängert mit Plakette + Punkten
  const WL = { w: 1200, h: 640, cx: 600, cy: 610, rim: 300, laneStart: 350, laneStep: 40, lanes: 7, boxW: 190, boxH: 58, gap: 6 };
  function wavelengthBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const players = list(ctx.players);
    const m = M()?.wavelengthModel ? M().wavelengthModel(q, ctx) : { target: 50, zones: [2, 6, 10], marks: [], left: 'links', right: 'rechts', clue: '' };
    const W = window.SylasphereWavelength;
    const o = WL;
    const at = (v, r) => { const t = Math.PI * (1 - clamp(v / 100, 0, 1)); return [o.cx + r * Math.cos(t), o.cy - r * Math.sin(t)]; };
    const wedge = (a, b, r) => { const [x1, y1] = at(a, r), [x2, y2] = at(b, r); return `M${o.cx},${o.cy} L${f(x1)},${f(y1)} A${r},${r} 0 0 1 ${f(x2)},${f(y2)} Z`; };
    const slices = Array.from({ length: 12 }, (_, i) => `<path class="gdm-wl-seg ${i % 2 ? 'is-b' : 'is-a'}" d="${wedge(i * 100 / 12, (i + 1) * 100 / 12, o.rim)}"/>`).join('');
    const placed = reveal && M()?.wavelengthLayout ? M().wavelengthLayout(m.marks, o) : [];
    const outer = Math.max(o.rim + 70, ...placed.map(x => x.r + 14));
    let bands = '', lines = '', tags = '', needle = '';
    if (reveal) {
      const t = m.target, [a, b, c] = m.zones;
      bands = [[t - c, t - b, 2], [t - b, t - a, 3], [t - a, t + a, 4], [t + a, t + b, 3], [t + b, t + c, 2]].map(([x, y, p]) => [clamp(x, 0, 100), clamp(y, 0, 100), p]).filter(([x, y]) => y > x)
        .map(([x, y, p]) => `<path class="gdm-wl-zone gdm-wl-zone--${p}" d="${wedge(x, y, outer)}"/>`).join('');
      lines = placed.map(x => { const col = G()?.jerseyColor ? G().jerseyColor(players, x.id) : '#f4f6ef'; return x.bx == null ? `<line class="gdm-wl-line${x.p ? ' is-hit' : ''}" style="stroke:${col}" x1="${o.cx}" y1="${o.cy}" x2="${f(x.ex)}" y2="${f(x.ey)}"/>` : `<polyline class="gdm-wl-line${x.p ? ' is-hit' : ''}" style="stroke:${col}" fill="none" points="${o.cx},${o.cy} ${f(x.ex)},${f(x.ey)} ${f(x.bx)},${f(x.by)}"/>`; }).join('');
      const pts = x => (W?.pointsForZone ? W.pointsForZone(q, x.p) : x.points);
      tags = placed.map((x, i) => `<div class="gdm-wl-tag${x.p ? ' is-hit' : ' is-miss'}" style="left:${f(x.lx / o.w * 100)}%;top:${f(x.ly / o.h * 100)}%;--i:${i}">${x.player ? plaque(x.player, players, 'xs') : ''}<span><b>${esc(x.name || x.player?.name || 'Spieler')}</b><em>${x.p ? `+${pts(x)} P` : 'daneben'}</em></span></div>`).join('');
      const [tx, ty] = at(t, o.rim - 10);
      needle = `<line class="gdm-wl-needle" x1="${o.cx}" y1="${o.cy}" x2="${f(tx)}" y2="${f(ty)}"/>`;
    }
    const legend = reveal
      ? `<div class="gdm-info gdm-wl-legend"><small>Zonen</small>${W?.legendText ? `<p>${esc(W.legendText(q))}</p>` : ''}<p class="gdm-wl-keys"><span><i class="is-4"></i>Volltreffer</span><span><i class="is-3"></i>Nah dran</span><span><i class="is-2"></i>Grob</span></p><p>Jede Linie zeigt den Tipp eines Spielers.</p>${m.best ? `<p><b>${esc(m.best.name)}</b> lag am nächsten dran.</p>` : ''}</div>`
      : `<div class="gdm-info"><small>Wo liegt …</small><p class="gdm-clue">${esc(m.clue || '–')}</p><p>Dreht euren Zeiger auf dem Handy – die geheime Stelle ist verdeckt.</p></div>`;
    container.innerHTML = `<div class="gdm gdm-wavelength${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="gdm-wl-row"><div class="gdm-wl-stage" style="--w:${o.w}px;--h:${o.h}px"><svg viewBox="0 0 ${o.w} ${o.h}" aria-hidden="true">${bands}<path class="gdm-wl-rim" d="${wedge(0, 100, o.rim + 10)}"/>${slices}${lines}${needle}<circle class="gdm-wl-hub" cx="${o.cx}" cy="${o.cy}" r="40"/></svg>${tags}<div class="gdm-wl-poles"><span>◀ ${esc(m.left)}</span><span>${esc(m.right)} ▶</span></div></div>${legend}</div></div>`;
  }

  // ---------- Zeitduell: „Am Zug“ + Uhr, Jumbotron, „Als Nächstes“ + Restzeit
  const fmtClock = ms => (M()?.fmtClock ? M().fmtClock(ms) : `${Math.ceil(Math.max(0, ms) / 1000)} s`);
  function duelBeamer(q, container, ctx) {
    const def = Types()?.get('time-duel');
    if (!def || !M()?.duelModel) return false;
    def.render(q, container, ctx);
    const root = container.querySelector('.duel'); if (!root) return false;
    root.classList.add('gdm-duel');
    let now = root.querySelector('.gdm-duel-now'), next = root.querySelector('.gdm-duel-next'), foot = root.querySelector('.gdm-duel-foot');
    if (!now) { now = document.createElement('div'); now.className = 'gdm-duel-card gdm-duel-now'; root.prepend(now); }
    if (!next) { next = document.createElement('div'); next.className = 'gdm-duel-card gdm-duel-next'; root.querySelector('.duel-stage')?.after(next); }
    if (!foot) { foot = document.createElement('p'); foot.className = 'gdm-duel-foot'; next.after(foot); }
    root._gdmCtx = ctx;
    const paint = () => {
      const c = root._gdmCtx || {};
      const m = M().duelModel(c.game, c.players);
      const players = list(c.players);
      root.classList.toggle('is-reveal', Boolean(c.reveal));
      if (c.reveal) {
        const places = def.game?.placements ? def.game.placements(c.game) : [];
        const by = id => players.find(p => p.id === id) || { id, name: 'Spieler', avatar: '🙂' };
        const k = `r${JSON.stringify(places.map(p => [p.playerId, p.rank, p.out]))}`;
        if (now.dataset.key !== k) { now.dataset.key = k; const w = places[0] ? by(places[0].playerId) : null; now.innerHTML = w ? `<span class="gdm-eyebrow">Gewinnt das Duell</span>${plaque(w, players, 'l')}<b class="gdm-duel-name">${esc(w.name)}</b><b class="gdm-duel-clock gd-led">${fmtClock(places[0].remainingMs)}</b><span class="gdm-duel-sub">Restzeit</span>` : '<span class="gdm-eyebrow">Duell beendet</span>'; }
        if (next.dataset.key !== k) { next.dataset.key = k; next.innerHTML = `<span class="gdm-eyebrow">Platzierung</span><div class="gdm-duel-places">${places.map(p => `<div${p.out ? ' class="is-out"' : ''}><b>${p.rank}.</b>${plaque(by(p.playerId), players, 'xs')}<span>${esc(by(p.playerId).name)}</span><em>${p.out ? 'raus' : fmtClock(p.remainingMs)}</em></div>`).join('')}</div>`; }
        foot.textContent = '';
        return;
      }
      const kNow = JSON.stringify([m.active?.id, m.phase, m.alive]);
      if (now.dataset.key !== kNow) { now.dataset.key = kNow; now.innerHTML = m.active ? `<span class="gdm-eyebrow">${m.phase === 'paused' ? 'Pause' : 'Am Zug'}</span>${plaque(m.active, players, 'l')}<b class="gdm-duel-name">${esc(m.active.name)}</b><b class="gdm-duel-clock gd-led"></b><span class="gdm-duel-sub">läuft · ${m.alive} von ${m.total} im Spiel</span>` : `<span class="gdm-eyebrow">${m.phase === 'done' ? 'Duell beendet' : 'Gleich geht’s los'}</span><span class="gdm-duel-sub">${m.total ? `${m.total} Spieler` : 'Der Zufall bestimmt, wer beginnt.'}</span>`; }
      const kNext = JSON.stringify([m.next?.id]);
      if (next.dataset.key !== kNext) { next.dataset.key = kNext; next.innerHTML = m.next ? `<span class="gdm-eyebrow">Als Nächstes</span>${plaque(m.next, players, 'l')}<b class="gdm-duel-name">${esc(m.next.name)}</b><b class="gdm-duel-clock is-wait gd-led"></b><span class="gdm-duel-sub">wartet</span>` : `<span class="gdm-eyebrow">Als Nächstes</span><span class="gdm-duel-sub">${m.active ? 'Nur noch eine Uhr läuft' : '–'}</span>`; }
      const ft = `Bild ${m.pos}${m.then ? ` · danach: ${m.then.name}` : ''}`;
      if (foot.textContent !== ft) foot.textContent = ft;
      const cn = now.querySelector('.gdm-duel-clock'); if (cn && m.active) { const txt = fmtClock(m.active.ms); if (cn.textContent !== txt) cn.textContent = txt; cn.classList.toggle('is-critical', m.active.ms <= 5000); }
      const cx = next.querySelector('.gdm-duel-clock'); if (cx && m.next) { const txt = fmtClock(m.next.ms); if (cx.textContent !== txt) cx.textContent = txt; }
    };
    paint();
    if (!root._gdmLoop) root._gdmLoop = setInterval(() => { if (!root.isConnected) { clearInterval(root._gdmLoop); root._gdmLoop = null; return; } paint(); }, 100);
    return true;
  }

  // ---------- Fight List: Begriffe als Chips, Spielerliste
  function fightBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const players = list(ctx.players);
    const side = rows => `<div class="gdm-fl-side gdm-fl-n${Math.min(rows.length, 13)}">${rows.join('') || '<p class="gdm-duel-sub">Keine Antworten</p>'}</div>`;
    if (!reveal) {
      const done = new Set(Object.keys(ctx.answers || {}));
      const many = players.length > 8; // viele Spieler: kurzer Status, damit Namen Platz haben
      const rows = players.map(p => `<div class="gdm-fl-p${done.has(p.id) ? ' is-done' : ''}">${plaque(p, players, 'xs')}<span>${esc(p.name)}</span><b>${done.has(p.id) ? (many ? '✓' : '✓ abgegeben') : (many ? '…' : 'überlegt …')}</b></div>`);
      container.innerHTML = `<div class="gdm gdm-fight">${titleHTML(q)}<div class="gdm-fl-row"><div class="gdm-fl-main"><div class="gdm-fl-count">${board(`<b class="gd-led">${num(q.maxEntries, 5)}</b>`, ' gdm-fl-board')}<span>Begriffe pro Spieler – jeder Treffer zählt</span></div><div class="gdm-fl-chips"><span class="gdm-fl-chip is-ghost">Ein Begriff pro Zeile …</span></div></div>${side(rows)}</div></div>`;
      return;
    }
    const m = M()?.fightModel ? M().fightModel(q, ctx) : { solutions: [], found: 0, rows: [] };
    const chips = m.solutions.map(s => `<span class="gdm-fl-chip${s.found ? '' : ' is-miss'}">${esc(s.text)}</span>`).join('');
    const rows = m.rows.map(r => { const p = players.find(x => x.id === r.id) || { id: r.id, name: r.name }; return `<div class="gdm-fl-p is-done">${plaque(p, players, 'xs')}<span>${esc(r.name)}</span><b>${m.rows.length > 8 ? r.hits : `${r.hits} ${r.hits === 1 ? 'Begriff' : 'Begriffe'}`}</b></div>`; });
    container.innerHTML = `<div class="gdm gdm-fight is-reveal">${titleHTML(q)}<div class="gdm-fl-row"><div class="gdm-fl-main"><div class="gdm-fl-count">${board(`<b class="gd-led">${m.found}</b>`, ' gdm-fl-board')}<span>von ${m.solutions.length} Begriffen gefunden</span></div><div class="gdm-fl-chips">${chips}</div></div>${side(rows)}</div></div>`;
  }

  // ================================================================ Handy (bisherige Eingabe + Gameday-Ergänzungen)
  const baseRender = (q, container, ctx) => { Types()?.get(q.type)?.render(q, container, ctx, window.SylasphereTypeKit); };
  function stepButtons(cls, items, onStep) {
    const row = document.createElement('div'); row.className = cls;
    items.forEach(([k, label]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn gdm-step'; b.textContent = label; b.addEventListener('click', () => onStep(k)); row.append(b); });
    return row;
  }
  function estimatePhone(q, container, ctx) {
    baseRender(q, container, ctx);
    container.querySelector('.question-shell')?.classList.add('gdm-phone-est');
    const input = container.querySelector('input.estimate-range');
    if (!input || ctx.readOnly || ctx.reveal) return;
    const step = Math.max(1e-9, num(q.step, 1));
    const row = stepButtons('gdm-steps', [[-10, '−10'], [-1, '−1'], [1, '+1'], [10, '+10']], k => { const v = clamp(Math.round((num(input.value) + k * step) / step) * step, num(q.min), num(q.max, 100)); input.value = String(Number(v.toFixed(6))); input.dispatchEvent(new Event('input', { bubbles: true })); });
    container.querySelector('.range-labels')?.after(row);
  }
  function wavelengthPhone(q, container, ctx) {
    baseRender(q, container, ctx);
    container.querySelector('.question-shell')?.classList.add('gdm-phone-wl');
    const face = container.querySelector('svg.wl-svg .wl-face');
    if (face) {
      const n = 12, C = 100, R = 92;
      const pt = (v, r) => { const t = Math.PI * (1 - v / 100); return [C + r * Math.cos(t), C - r * Math.sin(t)]; };
      const wedges = Array.from({ length: n }, (_, i) => { const [x1, y1] = pt(i / n * 100, R), [x2, y2] = pt((i + 1) / n * 100, R); return `<path class="${i % 2 ? 'is-b' : 'is-a'}" d="M${C},${C} L${f(x1)},${f(y1)} A${R},${R} 0 0 1 ${f(x2)},${f(y2)} Z"/>`; }).join('');
      face.insertAdjacentHTML('afterend', `<g class="gdm-wl-wedges">${wedges}</g>`);
    }
    const range = container.querySelector('input.wl-range');
    if (!range || ctx.readOnly || ctx.reveal) return;
    range.after(stepButtons('gdm-nudge', [[-2, '◀ etwas links'], [2, 'etwas rechts ▶']], k => { range.value = String(clamp(num(range.value, 50) + k, 0, 100)); range.dispatchEvent(new Event('input', { bubbles: true })); }));
  }

  // ================================================================ Registrieren
  const api = { ID, helmetTiles, estimateLanes, yardTicks, buzzOrder, secText, WL, EQ_BARS, mcBeamer, mediaBeamer, dilemmaBeamer, trueFalseBeamer, surveyBeamer, buzzerBeamer, estimateBeamer, wavelengthBeamer, duelBeamer, fightBeamer };
  window.SylasphereGamedayModes = api;
  const D = window.SylasphereDesigns;
  if (D?.registerScene) {
    D.registerScene(ID, 'multiple-choice', { beamer: mcBeamer });
    D.registerScene(ID, 'image-quiz', { beamer: (q, c, ctx) => mediaBeamer(q, c, ctx, 'image') });
    D.registerScene(ID, 'audio-quiz', { beamer: (q, c, ctx) => mediaBeamer(q, c, ctx, 'audio') });
    D.registerScene(ID, 'true-false', { beamer: trueFalseBeamer, live: true });
    D.registerScene(ID, 'consensus', { beamer: dilemmaBeamer });
    D.registerScene(ID, 'survey', { beamer: surveyBeamer });
    D.registerScene(ID, 'buzzer', { beamer: buzzerBeamer, live: true });
    D.registerScene(ID, 'estimate', { beamer: estimateBeamer, phone: estimatePhone });
    D.registerScene(ID, 'wavelength', { beamer: wavelengthBeamer, phone: wavelengthPhone });
    D.registerScene(ID, 'time-duel', { beamer: duelBeamer });
    D.registerScene(ID, 'fight-list', { beamer: fightBeamer, live: true });
  }
})();
