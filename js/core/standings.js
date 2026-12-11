(function () {
  'use strict';

  /*
   * Zwischenstand nach jeder Runde (v45) – Logik ohne DOM (in Node getestet).
   * ------------------------------------------------------------------
   * Nach der letzten Frage einer Runde (nicht nach der letzten Runde) zeigt der Moderator „📊 Zwischenstand“.
   * Die Engine merkt sich dabei den Stand der Runde in state.roundSummaries (wie beim Rundenwechsel)
   * und setzt state.standings = { roundId, at }. Die Pfeile (▲2 / ▼1) vergleichen mit dem Stand der
   * vorherigen Runde; beim ersten Zwischenstand gibt es noch keine Pfeile (vorher waren alle auf Platz 1).
   * Abschaltbar pro Quiz: settings.roundStandings === false.
   */

  const TOP = 5;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const rankOf = (score, scores) => 1 + scores.filter(s => s > score).length;

  /** Ist der Zwischenstand für dieses Quiz eingeschaltet? (Standard: an) */
  function enabled(state) { return state?.quiz?.quiz?.settings?.roundStandings !== false; }

  /** Rundeninfo: ist die aktuelle Runde zu Ende und kommt danach noch eine? */
  function roundInfo(state) {
    const rounds = state?.quiz?.quiz?.rounds || [];
    const ri = Math.max(0, num(state?.currentRoundIndex));
    const round = rounds[ri] || null;
    const next = rounds[ri + 1] || null;
    return { ri, round, next, hasNext: Boolean(next), shown: Boolean(round && state?.standings && state.standings.roundId === round.id) };
  }

  /** Stand der vorherigen Runde (letzte gespeicherte Runde vor der aktuellen) – oder null */
  function previousSummary(state, ri) {
    const rounds = state?.quiz?.quiz?.rounds || [];
    const list = Array.isArray(state?.roundSummaries) ? state.roundSummaries : Object.values(state?.roundSummaries || {});
    for (let i = ri - 1; i >= 0; i--) {
      const hit = list.find(s => s && s.roundId === rounds[i]?.id);
      if (hit) return hit;
    }
    return null;
  }

  /**
   * Alles für die Anzeige:
   * → { roundTitle, roundNo, nextTitle, nextCount, hasArrows, rows: [{ id, name, avatar, score, place, tied, prevScore, prevPlace, move, gain, isNew }] }
   *   move > 0 = aufgestiegen, < 0 = abgerutscht, 0 = gleich, null = keine Pfeile (erster Zwischenstand / neu dabei)
   */
  function view(state) {
    const { ri, round, next } = roundInfo(state);
    if (!round) return null;
    const players = state.players || [];
    const scores = players.map(p => num(p.score));
    const prev = previousSummary(state, ri);
    const prevRows = prev ? (Array.isArray(prev.standings) ? prev.standings : Object.values(prev.standings || {})) : [];
    const prevScores = prevRows.map(r => num(r.score));
    const sorted = players.slice().sort((a, b) => num(b.score) - num(a.score) || num(a.joinedAt) - num(b.joinedAt));
    const rows = sorted.map(p => {
      const score = num(p.score);
      const place = rankOf(score, scores);
      const before = prevRows.find(r => r.id === p.id);
      const prevScore = before ? num(before.score) : 0;
      const prevPlace = before ? rankOf(prevScore, prevScores) : null;
      return {
        id: p.id, name: p.name, avatar: p.avatar, score, place,
        tied: scores.filter(s => s === score).length > 1,
        prevScore, prevPlace, gain: score - prevScore,
        move: prev && before ? prevPlace - place : null, isNew: Boolean(prev && !before)
      };
    });
    return {
      roundTitle: round.title || `Runde ${ri + 1}`, roundNo: ri + 1,
      nextTitle: next ? (next.title || `Runde ${ri + 2}`) : '', nextCount: next ? (next.questions || []).length : 0,
      hasArrows: Boolean(prev), rows
    };
  }

  const fmt = n => `${Math.round(Math.abs(num(n)))} P`;
  /** „▲2“ / „▼1“ / „–“ / „neu“ / '' */
  function moveLabel(row) {
    if (!row) return '';
    if (row.isNew) return 'neu';
    if (row.move == null) return '';
    return row.move > 0 ? `▲${row.move}` : row.move < 0 ? `▼${-row.move}` : '–';
  }
  function moveClass(row) { return !row || row.move == null ? (row?.isNew ? 'new' : 'none') : row.move > 0 ? 'up' : row.move < 0 ? 'down' : 'same'; }

  /**
   * Text fürs Handy: { place, headline, gapText, moveText, gainText }
   * „Du führst – 30 P vor Ben“ · „Du bist auf Platz 2 – 40 P hinter Anna“ · „Gleichstand auf Platz 1 mit Anna“
   */
  function phoneText(v, playerId) {
    const rows = v?.rows || [];
    const me = rows.find(r => r.id === playerId);
    if (!me) return null;
    const others = rows.filter(r => r.id !== playerId);
    const same = others.filter(r => r.score === me.score);
    const ahead = others.filter(r => r.score > me.score).sort((a, b) => a.score - b.score)[0] || null; // direkt vor mir
    const behind = others.filter(r => r.score < me.score).sort((a, b) => b.score - a.score)[0] || null; // direkt hinter mir
    let gapText;
    if (!others.length) gapText = 'Du spielst allein – weiter so!';
    else if (me.place === 1 && same.length) gapText = `Gleichstand auf Platz 1 mit ${same.slice(0, 2).map(r => r.name).join(' & ')}${same.length > 2 ? ' …' : ''}`;
    else if (me.place === 1) gapText = `Du führst – ${fmt(me.score - behind.score)} vor ${behind.name}`;
    else gapText = `Du bist auf Platz ${me.place} – ${fmt(ahead.score - me.score)} hinter ${ahead.name}`;
    const moveText = me.isNew ? 'Neu dabei' : me.move == null ? '' : me.move > 0 ? `▲${me.move} seit der letzten Runde` : me.move < 0 ? `▼${-me.move} seit der letzten Runde` : 'Platz gehalten';
    const gainText = `${Math.round(me.score)} P · ${me.gain >= 0 ? '+' : '−'}${fmt(me.gain)} in dieser Runde`;
    return { place: me.place, tied: me.tied, gapText, moveText, moveClass: moveClass(me), gainText };
  }


  // ---------- HTML (Strings, ohne DOM) ----------
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const avatarOf = a => (window.SchmobinApp?.avatar ? window.SchmobinApp.avatar(a) : (a || '🙂'));
  /** v55: Beamer (und Moderator-Mitte): Platz 1–3 groß hervorgehoben, darunter ALLE übrigen kompakt (2–3 Spalten) – nie „+n weitere“ */
  const TOP_BIG = 3;
  const restColumns = n => (n > 14 ? 3 : n > 5 ? 2 : 1);
  function beamerHTML(v, options = {}) {
    if (!v) return '';
    const big = v.rows.slice(0, TOP_BIG);
    const rest = v.rows.slice(TOP_BIG);
    const lead = Math.max(1, ...v.rows.map(r => r.score));
    const rows = big.map((r, i) => {
      const gap = i > 0 && big[0].score > r.score ? `<small>${Math.round(big[0].score - r.score)} P hinter Platz 1</small>` : '';
      const fill = Math.max(4, Math.round(Math.max(0, r.score) / lead * 100));
      return `<div class="standings-row is-top is-top${Math.min(3, r.place)}${r.place === 1 ? ' is-first' : ''}" style="--i:${i}" data-pid="${esc(r.id)}" data-morph="p-${esc(r.id)}"><i class="standings-fill" style="width:${fill}%"></i><span class="standings-rank">${r.place}</span><span class="standings-move is-${moveClass(r)}">${esc(moveLabel(r))}</span><span class="standings-avatar">${esc(avatarOf(r.avatar))}</span><span class="standings-name"><b>${esc(r.name)}</b>${gap}</span><span class="standings-points"><b data-count-from="${Math.round(r.prevScore)}" data-count-to="${Math.round(r.score)}">${Math.round(r.score)}</b><small>${r.gain >= 0 ? '+' : '−'}${Math.round(Math.abs(r.gain))}</small></span></div>`;
    }).join('');
    const small = rest.map((r, i) => `<div class="standings-small" style="--i:${i + TOP_BIG}" data-pid="${esc(r.id)}" data-morph="p-${esc(r.id)}"><b class="standings-small-rank">${r.place}</b><span class="standings-move is-${moveClass(r)}">${esc(moveLabel(r))}</span><span class="standings-small-avatar">${esc(avatarOf(r.avatar))}</span><span class="standings-small-name">${esc(r.name)}</span><b class="standings-small-score">${Math.round(r.score)}</b></div>`).join('');
    const restHTML = rest.length ? `<div class="standings-rest" style="--cols:${restColumns(rest.length)}">${small}</div>` : '';
    const next = v.nextTitle ? `<div class="standings-next">Als Nächstes: <b>${esc(v.nextTitle)}</b>${v.nextCount ? ` · ${v.nextCount} ${v.nextCount === 1 ? 'Frage' : 'Fragen'}` : ''}</div>` : '';
    return `<div class="standings-beamer${options.compact ? ' is-compact' : ''}"><div class="standings-head"><span class="eyebrow">Nach ${esc(v.roundTitle)}</span><h1>📊 Zwischenstand</h1></div><div class="standings-list">${rows}</div>${restHTML}${next}</div>`;
  }
  /** Handy: eigener Platz, Abstand, Veränderung + kleine Top-5-Liste */
  function phoneHTML(v, playerId) {
    if (!v) return '';
    const t = phoneText(v, playerId);
    const mine = t ? `<div class="standings-me"><span class="eyebrow">Nach ${esc(v.roundTitle)}</span><span class="standings-me-label">Dein Platz</span><strong class="standings-me-place">${t.place}.</strong>${t.moveText ? `<span class="standings-move is-${t.moveClass}">${esc(t.moveText)}</span>` : ''}<span class="standings-me-gap">${esc(t.gapText)}</span><small>${esc(t.gainText)}</small></div>` : `<div class="standings-me"><span class="eyebrow">Nach ${esc(v.roundTitle)}</span><strong class="standings-me-gap">📊 Zwischenstand</strong></div>`;
    const list = v.rows.map(r => `<div class="standings-mini-row${r.id === playerId ? ' is-me' : ''}"><b>${r.place}</b><span>${esc(avatarOf(r.avatar))}</span><span class="standings-mini-name">${esc(r.name)}${r.id === playerId ? ' (du)' : ''}</span><i class="standings-move is-${moveClass(r)}">${esc(moveLabel(r))}</i><b>${Math.round(r.score)}</b></div>`).join('');
    const next = v.nextTitle ? `<div class="notice standings-next-phone">Gleich geht es weiter mit <b>${esc(v.nextTitle)}</b>.</div>` : '';
    return `<div class="standings-phone">${mine}<div class="standings-mini"><span class="eyebrow">Alle ${v.rows.length} Spieler</span>${list}</div>${next}</div>`;
  }
  /** Punkte hochzählen (nur im Browser; bei „Animationen reduzieren“ sofort der Endwert) */
  function animate(root, duration = 1400) {
    const els = [...(root?.querySelectorAll?.('[data-count-to]') || [])];
    const reduced = window.SylasphereThemes?.reducedMotion?.();
    els.forEach(el => {
      const from = Number(el.dataset.countFrom) || 0, to = Number(el.dataset.countTo) || 0;
      if (reduced || from === to || !window.requestAnimationFrame) { el.textContent = String(to); return; }
      const start = performance.now();
      const tick = now => { const k = Math.min(1, (now - start) / duration); const e = 1 - Math.pow(1 - k, 3); el.textContent = String(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(tick); };
      el.textContent = String(from); requestAnimationFrame(tick);
    });
  }

  window.SylasphereStandings = { enabled, roundInfo, previousSummary, view, moveLabel, moveClass, phoneText, beamerHTML, phoneHTML, animate, TOP };
})();
