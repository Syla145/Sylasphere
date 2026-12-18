(function () {
  'use strict';

  /*
   * Spielbericht (v46) – für den Moderator nach dem Spiel. Logik ohne DOM (in Node getestet).
   * ------------------------------------------------------------------
   * build(state) → knapper Bericht: Endstand, pro Frage Trefferquote, pro Spieler richtig/falsch/keine Antwort,
   * Highlights. Gespeichert werden nur Namen, Punkte, „r/f/–“ je Frage und Highlights – keine Antworttexte.
   * „richtig“ = Punkte für die Frage bekommen (bei Schätzfragen o. Ä. also auch Teilpunkte).
   * Nur gespielte (aufgelöste) Fragen zählen.
   *
   * Format: { v, at, title, code, mode, players: [{ name, score, place, grid }], questions: [{ text, type, n, c }], highlights: [{ icon, title, names }] }
   *   grid = ein Zeichen pro Frage (Reihenfolge wie questions): r = richtig, f = falsch, - = keine Antwort
   */
  const VERSION = 1;
  const Quiz = () => window.SchmobinQuiz;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const short = (text, max) => { const t = String(text ?? '').replace(/\s+/g, ' ').trim(); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };

  function build(state, { at = Date.now(), mode = '' } = {}) {
    const quiz = state?.quiz?.quiz || {};
    const all = Quiz()?.allQuestions ? Quiz().allQuestions(state.quiz) : (quiz.rounds || []).flatMap(r => (r.questions || []).map(question => ({ question, round: r })));
    const scored = Quiz()?.countedIds ? Quiz().countedIds(state) : new Set(state?.scoredQuestionIds || []); // v65: ohne Probefragen
    const played = all.map(x => x.question || x).filter(q => q && scored.has(q.id));
    const ranked = window.SchmobinApp?.rankPlayers ? window.SchmobinApp.rankPlayers(state.players || []) : (state.players || []).slice().sort((a, b) => num(b.score) - num(a.score)).map((p, i) => Object.assign({}, p, { place: i + 1 }));
    const questions = played.map(q => {
      const answers = state.answers?.[q.id] || {};
      const records = Object.values(answers);
      const n = records.length;
      const c = records.filter(r => num(r?.awardedPoints) > 0).length;
      return { id: q.id, text: short(q.text || q.question || '', 100), type: String(q.type || ''), n, c };
    });
    const players = ranked.map(p => ({
      name: short(p.name, 40), score: Math.round(num(p.score)), place: num(p.place) || 0,
      grid: played.map(q => { const r = state.answers?.[q.id]?.[p.id]; return !r ? '-' : num(r.awardedPoints) > 0 ? 'r' : 'f'; }).join('')
    }));
    const highlights = (Array.isArray(state.highlights) ? state.highlights : []).slice(0, 8).map(h => ({ icon: short(h.icon, 8), title: short(h.title, 40), names: (Array.isArray(h.names) ? h.names : (h.winners || []).map(w => w?.name ?? w)).map(x => short(x, 40)).slice(0, 4) }));
    return {
      v: VERSION, at, title: short(quiz.title || 'Quiz', 160), code: String(state.code || ''), mode: mode || (state.online ? 'online' : 'local'),
      players, questions: questions.map(({ id, ...rest }) => rest), highlights
    };
  }

  /** Zählt r/f/– pro Spieler */
  function counts(grid) { const g = String(grid || ''); return { r: (g.match(/r/g) || []).length, f: (g.match(/f/g) || []).length, none: (g.match(/-/g) || []).length }; }
  const rate = q => (q.n ? Math.round(q.c / q.n * 100) : null);
  /** Reihenfolge für die Tabelle: die (bis zu 3) schwersten zuerst (🔥), danach die übrigen in Spielreihenfolge */
  function questionOrder(report, hardest = 3) {
    const idx = report.questions.map((q, i) => i);
    const hard = idx.filter(i => rate(report.questions[i]) != null && rate(report.questions[i]) < 100).sort((a, b) => rate(report.questions[a]) - rate(report.questions[b]) || a - b).slice(0, hardest);
    return { order: hard.concat(idx.filter(i => !hard.includes(i))), hard: new Set(hard) };
  }
  const typeLabel = t => Quiz()?.TYPE_LABELS?.[t] || t;
  const dateText = ms => new Date(ms).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  /** CSV für Excel (Semikolon, UTF-8 mit BOM). Zwei Blöcke: Endstand und Fragen × Spieler */
  function csv(report) {
    const cell = v => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const line = arr => arr.map(cell).join(';');
    const out = [];
    out.push(line(['Spielbericht', report.title]), line(['Datum', dateText(report.at)]), line(['Raum', report.code, report.mode === 'online' ? 'Online' : 'Lokal']), '');
    out.push(line(['Platz', 'Name', 'Punkte', 'richtig', 'falsch', 'keine Antwort']));
    report.players.forEach(p => { const c = counts(p.grid); out.push(line([p.place, p.name, p.score, c.r, c.f, c.none])); });
    out.push('', line(['Nr.', 'Frage', 'Spielmodus', 'Antworten', 'richtig', 'Trefferquote %', ...report.players.map(p => p.name)]));
    report.questions.forEach((q, i) => out.push(line([i + 1, q.text, typeLabel(q.type), q.n, q.c, rate(q) ?? '', ...report.players.map(p => ({ r: 'richtig', f: 'falsch', '-': '–' }[p.grid[i]] || ''))])));
    if (report.highlights.length) { out.push('', line(['Highlights'])); report.highlights.forEach(h => out.push(line([`${h.icon} ${h.title}`, h.names.join(' & ')]))); }
    return '﻿' + out.join('\r\n');
  }

  /** Bericht als HTML (Bildschirm + Druck) */
  function html(report, { note = '' } = {}) {
    const { order, hard } = questionOrder(report);
    const mark = ch => (ch === 'r' ? '<td class="rep-r" title="richtig">✓</td>' : ch === 'f' ? '<td class="rep-f" title="falsch">✗</td>' : '<td class="rep-n" title="keine Antwort">–</td>');
    const standings = report.players.map(p => { const c = counts(p.grid); return `<tr><td>${p.place}</td><td>${esc(p.name)}</td><td class="rep-num">${p.score.toLocaleString('de-DE')}</td><td class="rep-r">${c.r}</td><td class="rep-f">${c.f}</td><td class="rep-n">${c.none}</td></tr>`; }).join('');
    const qrows = order.map(i => { const q = report.questions[i]; const r = rate(q); return `<tr class="${hard.has(i) ? 'rep-hard' : ''}"><td>${i + 1}</td><td>${hard.has(i) ? '🔥 ' : ''}${esc(q.text)}</td><td>${esc(typeLabel(q.type))}</td><td class="rep-rate">${r == null ? '–' : `<span class="rep-bar" style="width:${Math.max(2, r * .7)}px"></span>${r} %`}</td>${report.players.map(p => mark(p.grid[i])).join('')}</tr>`; }).join('');
    const hl = report.highlights.length ? `<section><h2>✨ Highlights</h2><div class="rep-hl">${report.highlights.map(h => `<span>${esc(h.icon)} ${esc(h.title)}: <b>${esc(h.names.join(' & ') || '–')}</b></span>`).join('')}</div></section>` : '';
    return `<article class="report"><header class="rep-head"><div><h1>📄 Spielbericht · ${esc(report.title)}</h1><p class="rep-sub">${esc(dateText(report.at))} · ${report.mode === 'online' ? 'Online' : 'Lokal'}${report.code ? ` · Raum ${esc(report.code)}` : ''} · ${report.players.length} Spieler · ${report.questions.length} Fragen</p></div></header>
      <section><h2>🏆 Endstand</h2><div class="rep-scroll"><table><thead><tr><th>Platz</th><th>Name</th><th>Punkte</th><th>richtig</th><th>falsch</th><th>keine Antwort</th></tr></thead><tbody>${standings}</tbody></table></div></section>
      <section><h2>❓ Fragen <small>(schwerste zuerst, 🔥)</small></h2><div class="rep-scroll"><table class="rep-questions"><thead><tr><th>#</th><th>Frage</th><th>Spielmodus</th><th>Trefferquote</th>${report.players.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${qrows || '<tr><td colspan="4">Keine Fragen gespielt.</td></tr>'}</tbody></table></div></section>
      ${hl}<p class="rep-note">${esc(note || '„Richtig“ heißt: Punkte für die Frage bekommen. Gespeichert werden nur Namen, Punkte, richtig/falsch je Frage und Highlights – keine Antworttexte.')}</p></article>`;
  }

  /** Kurzinfo für die Liste „Meine Spiele“ */
  function indexEntry(report) {
    const winners = report.players.filter(p => p.place === 1).map(p => p.name);
    return { title: report.title, at: report.at, players: report.players.length, winner: short(winners.join(' & '), 60) };
  }

  window.SylasphereReport = { build, csv, html, counts, rate, questionOrder, indexEntry, VERSION };
})();
