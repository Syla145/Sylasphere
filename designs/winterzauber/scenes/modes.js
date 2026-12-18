(function () {
  'use strict';

  /*
   * Winterzauber – Szenen Paket 2 (v66): Spielmodi am Beamer und Handy
   * ------------------------------------------------------------------
   * Vorlagen (design/vorlagen/winterzauber/): FrageMC, AufloesungMC, Modus-Bilderquiz, Modus-AudioQuiz, Modus-Dilemma,
   * Modus-WahrFalsch, Modus-PublikumsDuell, Buzzer, Schaetzfrage, Modus-Wavelength, Modus-Zeitduell, Modus-FightList,
   * HandyFrage/HandyErgebnis, Handy-Buzzer, Handy-Schaetzen, Handy-Wavelength.
   *
   * Nur Darstellung. Die Datenmodelle (Stimmen je Option, Tipps, Wavelength-Zonen + Schilder, Duell-Reihenfolge, Fight-List-Treffer)
   * kommen wie bei Gameday aus SylasphereCasinoModes (designs/casino/scenes/modes.js, auf denselben Seiten vorher geladen) –
   * so rechnen alle Designs gleich („ohne Antwort zählt als falsch“, „Gleichstand = niemand Punkte“).
   * Eigene Modelle ohne DOM: kugelTiles, estimateLanes, garlandTicks, buzzOrder, sandClock.
   * Ruhige Variante: html[data-motion="reduced"] in scenes/modes.css (keine Balken-, Glocken-, Stern- und Equalizer-Bewegung).
   */
  const ID = 'winterzauber';
  const LETTERS = 'ABCDEFGH';
  const App = () => window.SchmobinApp;
  const Types = () => window.SylasphereTypes;
  const W = () => window.SylasphereWinterzauber;
  const M = () => window.SylasphereCasinoModes;
  const esc = v => (App()?.escapeHTML ? App().escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const avatar = a => (App()?.avatar ? App().avatar(a) : (a || '🙂'));
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const list = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  const f = n => n.toFixed(1);
  const fmtNum = n => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ','));
  const withUnit = (v, unit) => `${fmtNum(v)}${unit ? ` ${unit}` : ''}`;
  const textSize = t => { const l = String(t || '').length; return l <= 12 ? 'l' : l <= 22 ? 'm' : l <= 40 ? 's' : 'xs'; };

  // ================================================================ Bausteine
  const cookie = (p, players, size = 's') => (W()?.cookie ? W().cookie(W().woolColor(players, p?.id), avatar(p?.avatar), size) : `<span>${esc(avatar(p?.avatar))}</span>`);
  const kugel = (i, w = 92) => (W()?.kugelSVG ? W().kugelSVG(i, LETTERS[i] || String(i + 1), w) : esc(LETTERS[i] || ''));
  const holly = (w = 64, rot = -20, cls = '') => (W()?.holly ? W().holly(w, rot, cls) : '');
  const star = (cls = '') => (W()?.STAR ? W().STAR.replace('class="wz-star"', `class="wz-star ${cls}"`) : '');
  /** Glocke (eigene Form, keine Vorlage-Grafik) – Kling-Knopf am Beamer */
  const BELL = '<svg class="wzm-bell-icon" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="13" r="6" fill="none" stroke="#2b1700" stroke-width="5"/><path d="M50 18 C30 18 24 36 24 54 C24 66 18 72 12 78 L88 78 C82 72 76 66 76 54 C76 36 70 18 50 18Z" fill="#2b1700"/><path d="M38 30 C33 36 32 44 32 52" stroke="#fdf4e3" stroke-width="4" stroke-linecap="round" fill="none" opacity=".35"/><circle cx="50" cy="86" r="9" fill="#2b1700"/></svg>';
  const titleHTML = q => `<div class="wzm-head"><h1 class="wzm-q">${esc(q.text || '')}</h1></div>`;
  /** Holzschild mit Goldziffer (wie das Code-Schild) */
  const board = (inner, cls = '') => `<div class="wzm-board${cls}">${inner}</div>`;
  function percentHTML(m) {
    return `<div class="wzm-info wzm-rate"><small>Trefferquote</small><b class="wzm-gold">${m.percent} %</b><span>${m.right} von ${m.total} richtig</span><em>Ohne Antwort zählt als falsch</em>${m.missing?.length ? `<p class="wzm-none">Keine Antwort: ${m.missing.map(p => esc(p.name)).join(' · ')}</p>` : ''}</div>`;
  }
  function choice(q, ctx, winners) { return M()?.choiceModel ? M().choiceModel(q, ctx, winners) : { rows: list(q.options).map((o, i) => ({ id: String(o.id), text: String(o.text ?? ''), letter: LETTERS[i], votes: 0, voters: [], win: false })), total: 0, right: 0, percent: 0, maxVotes: 0, missing: [] }; }

  // ================================================================ Modelle (ohne DOM)
  /** Kugel-Kacheln: Balkenhöhe (px) je Option nach Stimmen, Gewinner hebt sich */
  function kugelTiles(m, maxPx = 240) {
    const top = Math.max(1, m.maxVotes);
    return m.rows.map((r, i) => Object.assign({}, r, { index: i, bar: r.votes ? Math.max(40, Math.round(r.votes / top * maxPx)) : 0 }));
  }
  /**
   * Tipps über der Girlande: Plätzchen sitzt genau über dem Wert, das Namensschild darüber bzw. daneben.
   * Bahnen (Reihen übereinander) so, dass sich Plätzchen + Schild zweier Tipps nie überlappen.
   * Schildbreite aus der Textlänge (lange Namen brechen um, werden nie gekürzt).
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
  /** Girlanden-Skala: 11 Marken von min bis max, jede Marke trägt eine Glühbirne (Farbe reihum) */
  const BULBS = ['#c8303c', '#f4b942', '#1f7a55', '#3c68c9'];
  function garlandTicks(min, max, n = 10) { return Array.from({ length: n + 1 }, (_, i) => ({ frac: i / n, value: Math.round((min + (max - min) * i / n) * 100) / 100, bulb: BULBS[i % BULBS.length] })); }
  /** Buzzer: Reihenfolge der Drücker nach Zeit (Sekunden seit Fragestart), Schnellster zuerst; gesperrte markiert */
  function buzzOrder(answers, startedAt, players, eliminated = []) {
    const out = new Set(list(eliminated).map(String));
    return Object.entries(answers || {}).filter(([, r]) => r && Number.isFinite(Number(r.submittedAt)))
      .map(([id, r]) => ({ id, name: list(players).find(p => p.id === id)?.name || r.name || 'Spieler', player: list(players).find(p => p.id === id) || null, sec: startedAt ? Math.max(0, (Number(r.submittedAt) - startedAt) / 1000) : null, out: out.has(String(id)) }))
      .sort((a, b) => (a.sec ?? 1e9) - (b.sec ?? 1e9));
  }
  const secText = s => (s == null ? '' : `${fmtNum(Math.round(s * 100) / 100)} s`);
  /** Sanduhr der Fight List: Restzeit „0:06“ aus dem Fragen-Ende (null = ohne Zeitlimit) */
  function sandClock(endsAt, now = Date.now()) {
    if (!endsAt) return null;
    const s = Math.max(0, Math.ceil((Number(endsAt) - now) / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // ================================================================ Beamer: Auswahl-Modi
  function tileHTML(t, reveal, cls = '') {
    const state = reveal ? (t.win ? ' is-win' : ' is-lose') : '';
    const bar = reveal ? `<div class="wzm-bar-wrap"><span class="wzm-voters">${t.voters.slice(0, 6).map(p => esc(avatar(p.avatar))).join('')}${t.voters.length > 6 ? `<small>+${t.voters.length - 6}</small>` : ''}</span><div class="wzm-bar" style="--h:${t.bar}px"><b>${t.votes}</b></div></div>` : '';
    return `<div class="wzm-col${state}${cls}">${bar}<div class="wzm-tile">${reveal && t.win ? holly(72, 10, 'wzm-tile-holly') : ''}${kugel(t.index, 140)}<b class="wzm-tile-text wzm-t-${textSize(t.text)}">${esc(t.text)}</b></div></div>`;
  }
  function mcBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = choice(q, ctx, Types()?.get(q.type)?.bigReveal?.(q, ctx.result) || []);
    const tiles = kugelTiles(m, 220);
    container.innerHTML = `<div class="wzm wzm-mc wzm-n${Math.min(tiles.length, 6)}${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="wzm-mc-row"><div class="wzm-tiles">${tiles.map(t => tileHTML(t, reveal)).join('')}</div>${reveal ? percentHTML(m) : ''}</div></div>`;
  }

  // ---------- Bilderquiz / Audio-Quiz: Goldrahmen + Kugel-Kacheln quer
  function wideTile(t, reveal) {
    const state = reveal ? (t.win ? ' is-win' : ' is-lose') : '';
    return `<div class="wzm-wtile${state}">${kugel(t.index, 84)}<b class="wzm-wtile-text">${esc(t.text)}</b>${reveal ? `<span class="wzm-wtile-votes"><b>${t.votes}</b>${t.voters.slice(0, 4).map(p => esc(avatar(p.avatar))).join('')}${t.voters.length > 4 ? `<small>+${t.voters.length - 4}</small>` : ''}</span>` : ''}${reveal && t.win ? holly(52, 10, 'wzm-wtile-holly') : ''}</div>`;
  }
  const EQ_BARS = 26;
  function equalizerHTML(src) {
    const bars = Array.from({ length: EQ_BARS }, (_, i) => `<i style="--h:${30 + ((i * 41) % 66)}%;--i:${i}"></i>`).join('');
    return `<div class="wzm-frame wzm-frame--audio"><div class="wzm-frame-in"><div class="wzm-eq" aria-hidden="true">${bars}</div></div></div><div class="wzm-eq-time"><b class="wzm-gold wzm-t-now">0:00</b><span>Kamin-Radio</span><b class="wzm-gold wzm-t-all">–:–</b></div>${src ? `<audio class="wzm-audio" controls preload="metadata" playsinline src="${esc(src)}"></audio>` : '<span class="wzm-noaudio">Keine Audioquelle hinterlegt</span>'}`;
  }
  const mmss = s => { s = Math.max(0, Math.floor(num(s))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  /** Equalizer läuft nur, solange Audio spielt (Audio-Element oder Song-Ausschnitt über SylasphereMedia) */
  function mountEqualizer(container) {
    const scene = container.querySelector('.wzm-media'); if (!scene) return;
    const audio = container.querySelector('audio.wzm-audio');
    const on = playing => scene.classList.toggle('is-playing', Boolean(playing));
    if (audio) {
      audio.addEventListener('play', () => on(true)); audio.addEventListener('pause', () => on(false)); audio.addEventListener('ended', () => on(false));
      const tNow = scene.querySelector('.wzm-t-now'), tAll = scene.querySelector('.wzm-t-all');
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
    const tiles = kugelTiles(m);
    const src = App()?.sanitizeURL ? App().sanitizeURL(kind === 'image' ? (q.image || q.imageUrl || '') : (q.audio || q.audioUrl || '')) : '';
    const media = kind === 'image'
      ? `<div class="wzm-frame"><div class="wzm-frame-in">${src ? `<img src="${esc(src)}" alt="${esc(q.imageAlt || 'Bild zur Quizfrage')}">` : '<span class="wzm-noimg">Kein Bild hinterlegt</span>'}</div></div>`
      : equalizerHTML(src);
    container.innerHTML = `<div class="wzm wzm-media wzm-media--${kind}${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="wzm-media-row"><div class="wzm-media-left">${media}</div><div class="wzm-media-right"><div class="wzm-wtiles wzm-wn${Math.min(tiles.length, 6)}">${tiles.map(t => wideTile(t, reveal)).join('')}</div>${reveal ? percentHTML(m) : ''}</div></div></div>`;
    if (kind === 'audio') mountEqualizer(container);
  }

  // ---------- Dilemma: zwei große Kacheln „VS“, Mehrheit leuchtet; Gleichstand = niemand Punkte
  function dilemmaBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = M()?.dilemmaModel ? M().dilemmaModel(q, ctx) : Object.assign(choice(q, ctx, []), { noMajority: false });
    const tiles = kugelTiles(m, 200);
    const cards = tiles.map((t, i) => `${i ? '<span class="wzm-vs">VS</span>' : ''}${tileHTML(t, reveal, ' wzm-dl')}`).join('');
    const info = reveal && m.noMajority
      ? '<div class="wzm-info is-tie"><small>Gleichstand</small><p>Keine Mehrheit – <b>niemand bekommt Punkte</b>.</p></div>'
      : '<div class="wzm-info"><small>Mehrheit gewinnt</small><p>Wer mit der Mehrheit liegt, bekommt die Punkte. Gleichstand: niemand.</p></div>';
    container.innerHTML = `<div class="wzm wzm-dilemma wzm-n${Math.min(tiles.length, 4)}${reveal ? ' is-reveal' : ''}${reveal && m.noMajority ? ' is-tie' : ''}">${titleHTML(q)}<div class="wzm-dl-row"><div class="wzm-dl-cards">${cards}</div>${info}</div></div>`;
  }

  // ---------- Wahr/Falsch: zwei Flächen wie Geschenkpapier (Tannengrün / Beerenrot)
  function trueFalseBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const opts = list(q.options).length ? q.options : [{ id: 'true', text: 'Wahr' }, { id: 'false', text: 'Falsch' }];
    const m = choice(Object.assign({}, q, { options: opts }), ctx, q.correctAnswer ? [q.correctAnswer] : []);
    const answered = Object.keys(ctx.answers || {}).length;
    const players = list(ctx.players);
    const side = (r, i) => `<div class="wzm-wrap wzm-wrap--${i ? 'red' : 'green'}${reveal ? (r.win ? ' is-win' : ' is-lose') : ''}">${reveal && r.win ? holly(80, 10, 'wzm-wrap-holly') : ''}<b class="wzm-wrap-word">${esc(r.text)}</b>${reveal ? `<div class="wzm-wrap-dots">${r.voters.slice(0, 10).map(p => cookie(p, players, 'xs')).join('')}${r.voters.length > 10 ? `<small>+${r.voters.length - 10}</small>` : ''}</div><span class="wzm-wrap-count">${r.votes === 1 ? '1 Tipp' : `${r.votes} Tipps`} auf dieser Seite${r.win ? ' · richtig' : ''}</span>` : ''}</div>`;
    const mid = reveal ? percentHTML(m) : `<div class="wzm-wrap-mid">${board(`<b class="wzm-gold">${answered}</b><span class="wzm-board-label">Tipps</span>`, ' wzm-wrap-board')}<span>Welche Seite?</span></div>`;
    container.innerHTML = `<div class="wzm wzm-truefalse${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="wzm-wrap-row">${side(m.rows[0], 0)}${mid}${side(m.rows[1] || m.rows[0], 1)}</div></div>`;
  }

  // ---------- Publikums-Duell: Holzschild-Tafel, verdeckte Felder „noch dunkel“, „100 Gäste befragt“
  function surveyBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const winners = Types()?.get('survey')?.bigReveal?.(q) || [];
    const m = choice(q, ctx, winners);
    const ranked = m.rows.slice().sort((a, b) => num(b.value) - num(a.value));
    const cells = ranked.map((r, i) => reveal
      ? `<div class="wzm-sv is-open${r.win ? ' is-top' : ''}" style="--i:${i}"><span class="wzm-sv-rank">${i + 1}</span><b>${esc(r.text)}</b><span class="wzm-sv-picks">${r.voters.slice(0, 4).map(p => esc(avatar(p.avatar))).join('')}${r.voters.length > 4 ? `<small>+${r.voters.length - 4}</small>` : ''}</span><span class="wzm-sv-val wzm-gold">${esc(fmtNum(num(r.value)))}</span></div>`
      : `<div class="wzm-sv"><span class="wzm-sv-rank">${i + 1}</span><em>noch dunkel</em></div>`).join('');
    const top = ranked[0];
    const info = reveal
      ? `<div class="wzm-info"><small>Top-Antwort</small><p><b>${esc(top?.text || '–')}</b> – ${m.percent} % · ${m.right} von ${m.total} lagen richtig.</p></div>`
      : `<div class="wzm-info"><small>100 Gäste befragt</small><p>Je häufiger die Antwort, desto mehr Punkte. ${ranked.length} Felder der Tafel sind noch dunkel.</p></div>`;
    container.innerHTML = `<div class="wzm wzm-survey${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="wzm-sv-row"><div class="wzm-sv-board"><div class="wzm-sv-grid${ranked.length > 4 ? ' is-two' : ''}">${cells}</div></div>${info}</div></div>`;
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
      side = `<span class="wzm-eyebrow">${w ? 'Richtig geklingelt' : 'Aufgelöst'}</span>${w ? `<div class="wzm-bz-who">${cookie(w, players, 'xl')}<div><b>${esc(w.name)}</b><em class="wzm-gold">richtig</em></div></div>` : '<div class="wzm-bz-who"><div><b>Ohne Gewinner</b></div></div>'}${q.solution ? `<div class="wzm-bz-sol"><small>Lösung</small><b>${esc(q.solution)}</b></div>` : ''}`;
    } else if (r.status === 'locked' && r.contenderId) {
      const c = by(r.contenderId) || { id: r.contenderId, name: r.contenderName || 'Spieler' };
      const t = order.find(o => o.id === r.contenderId);
      side = `<span class="wzm-eyebrow">Zuerst geklingelt</span><div class="wzm-bz-who">${cookie(c, players, 'xl')}<div><b>${esc(c.name)}</b>${t?.sec != null ? `<em class="wzm-gold">${esc(secText(t.sec))}</em>` : '<em>antwortet …</em>'}</div></div>${q.buzzerMode === 'text' && r.contenderAnswer ? `<div class="wzm-bz-sol"><small>Antwort</small><b>${esc(String(r.contenderAnswer))}</b></div>` : ''}`;
    } else side = `<span class="wzm-eyebrow">${r.status === 'exhausted' ? 'Niemand mehr frei' : 'Die Glocke ist frei'}</span><p class="wzm-bz-hint">${q.buzzerMode === 'text' ? 'Wer zuerst die richtige Antwort schickt, gewinnt.' : 'Wer zuerst klingelt, darf antworten.'}</p>`;
    const rest = order.filter(o => o.id !== r.contenderId && o.id !== r.winnerId);
    const restHTML = rest.length ? `<div class="wzm-bz-list">${rest.slice(0, 6).map((o, i) => `<div class="${o.out ? 'is-out' : ''}">${o.player ? cookie(o.player, players, 'xs') : ''}<span>${i + 2}. ${esc(o.name)}</span><em>${o.out ? '✗ gesperrt' : esc(secText(o.sec))}</em></div>`).join('')}${rest.length > 6 ? `<small>+ ${rest.length - 6} weitere</small>` : ''}</div>` : '';
    const live = !ctx.reveal && r.status === 'open';
    container.innerHTML = `<div class="wzm wzm-buzzer${live ? ' is-open' : ''}">${titleHTML(q)}<div class="wzm-bz-row"><div class="wzm-bell" aria-hidden="true">${holly(110, -24, 'wzm-bell-holly')}${BELL}<span>Kling!</span></div><div class="wzm-bz-side">${side}${restHTML}</div></div></div>`;
  }

  function estimateBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const m = M()?.estimateModel ? M().estimateModel(q, ctx) : { min: num(q.min), max: num(q.max, 100), unit: q.unit || '', target: num(q.correctAnswer), targetFrac: 0, tips: [], best: [] };
    const players = list(ctx.players);
    const ticks = garlandTicks(m.min, m.max);
    const bulbs = ticks.map(t => `<i class="wzm-bulb" style="left:${f(t.frac * 100)}%;--c:${t.bulb}"></i>`).join('');
    const labels = ticks.map(t => `<span class="wzm-gn" style="left:${f(t.frac * 100)}%">${esc(fmtNum(t.value))}</span>`).join('');
    const tips = reveal ? estimateLanes(m.tips) : [];
    const lanes = Math.max(1, ...tips.map(t => t.lane + 1));
    const pins = tips.map(t => `<div class="wzm-pin${t.correct ? ' is-hit' : ''}${t.flip ? ' is-flip' : ''}" style="left:${f(t.frac * 100)}%;--lane:${t.lane};--lw:${t.labelW}px">${t.player ? cookie(t.player, players, 'xs') : '<i class="wzm-pin-dot"></i>'}<span class="wzm-pin-label"><b>${esc(t.name || t.player?.name || 'Spieler')}</b> · ${esc(fmtNum(t.value))}</span><i class="wzm-pin-stem"></i></div>`).join('');
    const marker = reveal ? `<div class="wzm-marker" style="left:${f(m.targetFrac * 100)}%">${star('wzm-marker-star')}</div>` : '';
    const best = m.best?.[0];
    const top = reveal
      ? `<div class="wzm-est-top"><span class="wzm-eyebrow">Lösung</span>${board(`<b class="wzm-gold wzm-est-val">${esc(fmtNum(m.target))}</b>`, ' wzm-est-board')}${m.unit ? `<span class="wzm-est-unit">${esc(m.unit)}</span>` : ''}${best ? `<div class="wzm-best">${best.player ? cookie(best.player, players, 's') : ''}<div><b>${esc(m.best.map(t => t.name).slice(0, 2).join(' & '))} – ${best.dist === 0 ? 'genau getroffen!' : `nur ${esc(fmtNum(best.dist))} daneben!`}</b><span>Der knappste Tipp</span></div></div>` : ''}</div>`
      : `<div class="wzm-est-top"><span class="wzm-eyebrow">Euer Tipp</span><p class="wzm-est-range">Zwischen <b>${esc(withUnit(m.min, m.unit))}</b> und <b>${esc(withUnit(m.max, m.unit))}</b></p></div>`;
    container.innerHTML = `<div class="wzm wzm-estimate${reveal ? ' is-reveal' : ''}">${titleHTML(q)}${top}<div class="wzm-garland-wrap" style="--lanes:${reveal ? lanes : 0}"><div class="wzm-pins">${pins}</div><div class="wzm-garland"><svg class="wzm-wire" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4 Q5 8 10 4 T20 4 T30 4 T40 4 T50 4 T60 4 T70 4 T80 4 T90 4 T100 4" fill="none" stroke="#2b1813" stroke-width=".5"/></svg>${bulbs}${marker}</div><div class="wzm-garland-nums">${labels}</div></div></div>`;
  }

  // ---------- Wavelength: Halbkreis in Tannengrün, Goldrand gepunktet, Zonen über den Rand, Linien verlängert mit Plätzchen + Punkten
  const WL = { w: 1200, h: 640, cx: 600, cy: 610, rim: 300, laneStart: 350, laneStep: 40, lanes: 7, boxW: 190, boxH: 58, gap: 6 };
  function wavelengthBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const players = list(ctx.players);
    const m = M()?.wavelengthModel ? M().wavelengthModel(q, ctx) : { target: 50, zones: [2, 6, 10], marks: [], left: 'links', right: 'rechts', clue: '' };
    const Wl = window.SylasphereWavelength;
    const o = WL;
    const at = (v, r) => { const t = Math.PI * (1 - clamp(v / 100, 0, 1)); return [o.cx + r * Math.cos(t), o.cy - r * Math.sin(t)]; };
    const wedge = (a, b, r) => { const [x1, y1] = at(a, r), [x2, y2] = at(b, r); return `M${o.cx},${o.cy} L${f(x1)},${f(y1)} A${r},${r} 0 0 1 ${f(x2)},${f(y2)} Z`; };
    const slices = Array.from({ length: 12 }, (_, i) => `<path class="wzm-wl-seg ${i % 2 ? 'is-b' : 'is-a'}" d="${wedge(i * 100 / 12, (i + 1) * 100 / 12, o.rim)}"/>`).join('');
    const dots = Array.from({ length: 49 }, (_, i) => { const [x, y] = at(i * 100 / 48, o.rim + 6); return `<circle cx="${f(x)}" cy="${f(y)}" r="5"/>`; }).join('');
    const placed = reveal && M()?.wavelengthLayout ? M().wavelengthLayout(m.marks, o) : [];
    const outer = Math.max(o.rim + 70, ...placed.map(x => x.r + 14));
    let bands = '', lines = '', tags = '', needle = '';
    if (reveal) {
      const t = m.target, [a, b, c] = m.zones;
      bands = [[t - c, t - b, 2], [t - b, t - a, 3], [t - a, t + a, 4], [t + a, t + b, 3], [t + b, t + c, 2]].map(([x, y, p]) => [clamp(x, 0, 100), clamp(y, 0, 100), p]).filter(([x, y]) => y > x)
        .map(([x, y, p]) => `<path class="wzm-wl-zone wzm-wl-zone--${p}" d="${wedge(x, y, outer)}"/>`).join('');
      lines = placed.map(x => { const col = W()?.woolColor ? W().woolColor(players, x.id) : '#fdf4e3'; return x.bx == null ? `<line class="wzm-wl-line${x.p ? ' is-hit' : ''}" style="stroke:${col}" x1="${o.cx}" y1="${o.cy}" x2="${f(x.ex)}" y2="${f(x.ey)}"/>` : `<polyline class="wzm-wl-line${x.p ? ' is-hit' : ''}" style="stroke:${col}" fill="none" points="${o.cx},${o.cy} ${f(x.ex)},${f(x.ey)} ${f(x.bx)},${f(x.by)}"/>`; }).join('');
      const pts = x => (Wl?.pointsForZone ? Wl.pointsForZone(q, x.p) : x.points);
      tags = placed.map((x, i) => `<div class="wzm-wl-tag${x.p ? ' is-hit' : ' is-miss'}" style="left:${f(x.lx / o.w * 100)}%;top:${f(x.ly / o.h * 100)}%;--i:${i}">${x.player ? cookie(x.player, players, 'xs') : ''}<span><b>${esc(x.name || x.player?.name || 'Spieler')}</b><em>${x.p ? `+${pts(x)} P` : 'daneben'}</em></span></div>`).join('');
      const [tx, ty] = at(t, o.rim - 10);
      needle = `<line class="wzm-wl-needle" x1="${o.cx}" y1="${o.cy}" x2="${f(tx)}" y2="${f(ty)}"/>`;
    }
    const legend = reveal
      ? `<div class="wzm-info wzm-wl-legend"><small>Zonen</small>${Wl?.legendText ? `<p>${esc(Wl.legendText(q))}</p>` : ''}<p class="wzm-wl-keys"><span><i class="is-4"></i>Volltreffer</span><span><i class="is-3"></i>Nah dran</span><span><i class="is-2"></i>Grob</span></p><p>Jede Linie zeigt den Tipp eines Spielers.</p>${m.best ? `<p><b>${esc(m.best.name)}</b> lag am nächsten dran.</p>` : ''}</div>`
      : `<div class="wzm-info"><small>Wo liegt …</small><p class="wzm-clue">${esc(m.clue || '–')}</p><p>Dreht euren Zeiger auf dem Handy – die geheime Stelle ist verdeckt.</p></div>`;
    container.innerHTML = `<div class="wzm wzm-wavelength${reveal ? ' is-reveal' : ''}">${titleHTML(q)}<div class="wzm-wl-row"><div class="wzm-wl-stage" style="--w:${o.w}px;--h:${o.h}px"><svg viewBox="0 0 ${o.w} ${o.h}" aria-hidden="true">${bands}${slices}<g class="wzm-wl-dots">${dots}</g>${lines}${needle}<circle class="wzm-wl-hub" cx="${o.cx}" cy="${o.cy}" r="40"/></svg>${tags}<div class="wzm-wl-poles"><span>◀ ${esc(m.left)}</span><span>${esc(m.right)} ▶</span></div></div>${legend}</div></div>`;
  }

  // ---------- Zeitduell: „Am Zug“ + Uhr, Bild im Goldrahmen, „Als Nächstes“ + Restzeit
  const fmtClock = ms => (M()?.fmtClock ? M().fmtClock(ms) : `${Math.ceil(Math.max(0, ms) / 1000)} s`);
  function duelBeamer(q, container, ctx) {
    const def = Types()?.get('time-duel');
    if (!def || !M()?.duelModel) return false;
    def.render(q, container, ctx);
    const root = container.querySelector('.duel'); if (!root) return false;
    root.classList.add('wzm-duel');
    let now = root.querySelector('.wzm-duel-now'), next = root.querySelector('.wzm-duel-next'), foot = root.querySelector('.wzm-duel-foot');
    if (!now) { now = document.createElement('div'); now.className = 'wzm-duel-card wzm-duel-now'; root.prepend(now); }
    if (!next) { next = document.createElement('div'); next.className = 'wzm-duel-card wzm-duel-next'; root.querySelector('.duel-stage')?.after(next); }
    if (!foot) { foot = document.createElement('p'); foot.className = 'wzm-duel-foot'; next.after(foot); }
    root._wzmCtx = ctx;
    const paint = () => {
      const c = root._wzmCtx || {};
      const m = M().duelModel(c.game, c.players);
      const players = list(c.players);
      root.classList.toggle('is-reveal', Boolean(c.reveal));
      if (c.reveal) {
        const places = def.game?.placements ? def.game.placements(c.game) : [];
        const by = id => players.find(p => p.id === id) || { id, name: 'Spieler', avatar: '🙂' };
        const k = `r${JSON.stringify(places.map(p => [p.playerId, p.rank, p.out]))}`;
        if (now.dataset.key !== k) { now.dataset.key = k; const w = places[0] ? by(places[0].playerId) : null; now.innerHTML = w ? `<span class="wzm-eyebrow">Gewinnt das Duell</span>${cookie(w, players, 'l')}<b class="wzm-duel-name">${esc(w.name)}</b><b class="wzm-duel-clock wzm-gold">${fmtClock(places[0].remainingMs)}</b><span class="wzm-duel-sub">Restzeit</span>` : '<span class="wzm-eyebrow">Duell beendet</span>'; }
        if (next.dataset.key !== k) { next.dataset.key = k; next.innerHTML = `<span class="wzm-eyebrow">Platzierung</span><div class="wzm-duel-places">${places.map(p => `<div${p.out ? ' class="is-out"' : ''}><b>${p.rank}.</b>${cookie(by(p.playerId), players, 'xs')}<span>${esc(by(p.playerId).name)}</span><em>${p.out ? 'raus' : fmtClock(p.remainingMs)}</em></div>`).join('')}</div>`; }
        foot.textContent = '';
        return;
      }
      const kNow = JSON.stringify([m.active?.id, m.phase, m.alive]);
      if (now.dataset.key !== kNow) { now.dataset.key = kNow; now.innerHTML = m.active ? `<span class="wzm-eyebrow">${m.phase === 'paused' ? 'Pause' : 'Am Zug'}</span>${cookie(m.active, players, 'l')}<b class="wzm-duel-name">${esc(m.active.name)}</b><b class="wzm-duel-clock wzm-gold"></b><span class="wzm-duel-sub">läuft · ${m.alive} von ${m.total} im Spiel</span>` : `<span class="wzm-eyebrow">${m.phase === 'done' ? 'Duell beendet' : 'Gleich geht’s los'}</span><span class="wzm-duel-sub">${m.total ? `${m.total} Spieler` : 'Der Zufall bestimmt, wer beginnt.'}</span>`; }
      const kNext = JSON.stringify([m.next?.id]);
      if (next.dataset.key !== kNext) { next.dataset.key = kNext; next.innerHTML = m.next ? `<span class="wzm-eyebrow">Als Nächstes</span>${cookie(m.next, players, 'l')}<b class="wzm-duel-name">${esc(m.next.name)}</b><b class="wzm-duel-clock is-wait"></b><span class="wzm-duel-sub">wartet</span>` : `<span class="wzm-eyebrow">Als Nächstes</span><span class="wzm-duel-sub">${m.active ? 'Nur noch eine Uhr läuft' : '–'}</span>`; }
      const ft = `Bild ${m.pos}${m.then ? ` · danach: ${m.then.name}` : ''}`;
      if (foot.textContent !== ft) foot.textContent = ft;
      const cn = now.querySelector('.wzm-duel-clock'); if (cn && m.active) { const txt = fmtClock(m.active.ms); if (cn.textContent !== txt) cn.textContent = txt; cn.classList.toggle('is-critical', m.active.ms <= 5000); }
      const cx = next.querySelector('.wzm-duel-clock'); if (cx && m.next) { const txt = fmtClock(m.next.ms); if (cx.textContent !== txt) cx.textContent = txt; }
    };
    paint();
    if (!root._wzmLoop) root._wzmLoop = setInterval(() => { if (!root.isConnected) { clearInterval(root._wzmLoop); root._wzmLoop = null; return; } paint(); }, 100);
    return true;
  }

  // ---------- Fight List: Begriffe als Chips, „Sanduhr“, Spielerliste
  function sandHTML(ctx) {
    const t = sandClock(ctx.endsAt);
    return t == null ? '' : board(`<b class="wzm-gold wzm-sand-time">${t}</b><span class="wzm-board-label">Sanduhr</span>`, ' wzm-sand');
  }
  function mountSand(container, ctx) {
    const el = container.querySelector('.wzm-sand-time'); if (!el || !ctx.endsAt) return;
    const loop = setInterval(() => { if (!el.isConnected) { clearInterval(loop); return; } const t = sandClock(ctx.endsAt); if (el.textContent !== t) el.textContent = t; }, 250);
  }
  function fightBeamer(q, container, ctx) {
    const reveal = Boolean(ctx.reveal);
    const players = list(ctx.players);
    const side = rows => `<div class="wzm-fl-right">${reveal ? '' : sandHTML(ctx)}<div class="wzm-fl-side wzm-fl-n${Math.min(rows.length, 13)}">${rows.join('') || '<p class="wzm-duel-sub">Keine Antworten</p>'}</div></div>`;
    if (!reveal) {
      const done = new Set(Object.keys(ctx.answers || {}));
      const many = players.length > 8; // viele Spieler: kurzer Status, damit Namen Platz haben
      const rows = players.map(p => `<div class="wzm-fl-p${done.has(p.id) ? ' is-done' : ''}">${cookie(p, players, 'xs')}<span>${esc(p.name)}</span><b>${done.has(p.id) ? (many ? '✓' : '✓ abgegeben') : (many ? '…' : 'überlegt …')}</b></div>`);
      container.innerHTML = `<div class="wzm wzm-fight">${titleHTML(q)}<div class="wzm-fl-row"><div class="wzm-fl-main"><div class="wzm-fl-count">${board(`<b class="wzm-gold">${num(q.maxEntries, 5)}</b>`, ' wzm-fl-board')}<span>Begriffe pro Spieler – jeder Treffer zählt</span></div><div class="wzm-fl-chips"><span class="wzm-fl-chip is-ghost">Ein Begriff pro Zeile …</span></div></div>${side(rows)}</div></div>`;
      mountSand(container, ctx);
      return;
    }
    const m = M()?.fightModel ? M().fightModel(q, ctx) : { solutions: [], found: 0, rows: [] };
    const chips = m.solutions.map(s => `<span class="wzm-fl-chip${s.found ? '' : ' is-miss'}">${esc(s.text)}</span>`).join('');
    const rows = m.rows.map(r => { const p = players.find(x => x.id === r.id) || { id: r.id, name: r.name }; return `<div class="wzm-fl-p is-done">${cookie(p, players, 'xs')}<span>${esc(r.name)}</span><b>${m.rows.length > 8 ? r.hits : `${r.hits} ${r.hits === 1 ? 'Begriff' : 'Begriffe'}`}</b></div>`; });
    container.innerHTML = `<div class="wzm wzm-fight is-reveal">${titleHTML(q)}<div class="wzm-fl-row"><div class="wzm-fl-main"><div class="wzm-fl-count">${board(`<b class="wzm-gold">${m.found}</b>`, ' wzm-fl-board')}<span>von ${m.solutions.length} Begriffen gefunden</span></div><div class="wzm-fl-chips">${chips}</div></div>${side(rows)}</div></div>`;
  }

  // ================================================================ Handy (bisherige Eingabe + Winterzauber-Ergänzungen)
  const baseRender = (q, container, ctx) => { Types()?.get(q.type)?.render(q, container, ctx, window.SylasphereTypeKit); };
  function stepButtons(cls, items, onStep) {
    const row = document.createElement('div'); row.className = cls;
    items.forEach(([k, label]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn wzm-step'; b.textContent = label; b.addEventListener('click', () => onStep(k)); row.append(b); });
    return row;
  }
  function estimatePhone(q, container, ctx) {
    baseRender(q, container, ctx);
    container.querySelector('.question-shell')?.classList.add('wzm-phone-est');
    const input = container.querySelector('input.estimate-range');
    if (!input || ctx.readOnly || ctx.reveal) return;
    const step = Math.max(1e-9, num(q.step, 1));
    const row = stepButtons('wzm-steps', [[-10, '−10'], [-1, '−1'], [1, '+1'], [10, '+10']], k => { const v = clamp(Math.round((num(input.value) + k * step) / step) * step, num(q.min), num(q.max, 100)); input.value = String(Number(v.toFixed(6))); input.dispatchEvent(new Event('input', { bubbles: true })); });
    container.querySelector('.range-labels')?.after(row);
  }
  function wavelengthPhone(q, container, ctx) {
    baseRender(q, container, ctx);
    container.querySelector('.question-shell')?.classList.add('wzm-phone-wl');
    const face = container.querySelector('svg.wl-svg .wl-face');
    if (face) {
      const n = 12, C = 100, R = 92;
      const pt = (v, r) => { const t = Math.PI * (1 - v / 100); return [C + r * Math.cos(t), C - r * Math.sin(t)]; };
      const wedges = Array.from({ length: n }, (_, i) => { const [x1, y1] = pt(i / n * 100, R), [x2, y2] = pt((i + 1) / n * 100, R); return `<path class="${i % 2 ? 'is-b' : 'is-a'}" d="M${C},${C} L${f(x1)},${f(y1)} A${R},${R} 0 0 1 ${f(x2)},${f(y2)} Z"/>`; }).join('');
      face.insertAdjacentHTML('afterend', `<g class="wzm-wl-wedges">${wedges}</g>`);
    }
    const range = container.querySelector('input.wl-range');
    if (!range || ctx.readOnly || ctx.reveal) return;
    range.after(stepButtons('wzm-nudge', [[-2, '◀ etwas links'], [2, 'etwas rechts ▶']], k => { range.value = String(clamp(num(range.value, 50) + k, 0, 100)); range.dispatchEvent(new Event('input', { bubbles: true })); }));
  }

  // ================================================================ Registrieren
  const api = { ID, kugelTiles, estimateLanes, garlandTicks, buzzOrder, secText, sandClock, BULBS, WL, EQ_BARS, BELL, mcBeamer, mediaBeamer, dilemmaBeamer, trueFalseBeamer, surveyBeamer, buzzerBeamer, estimateBeamer, wavelengthBeamer, duelBeamer, fightBeamer };
  window.SylasphereWinterzauberModes = api;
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
