(function () {
  'use strict';

  /*
   * Große Auflösung am Beamer (v45) – für Spielmodi mit Antwortverteilung
   * (Multiple Choice, Wahr/falsch, Bilderquiz, Audio-Quiz, Dilemma, Publikums-Duell).
   * Der Typ meldet über bigReveal(q, result) die „richtigen“ Options-IDs (bei Dilemma die Mehrheit,
   * beim Publikums-Duell die Top-Antwort). Logik + HTML als Text, ohne DOM (in Node getestet).
   *
   * Daten: counts (aus den Statistiken; online vom Moderator berechnet) und result.entries
   * (öffentlich: Name, richtig/falsch, Punkte und – seit v45 – die gewählte Option „choice“ für die Avatare).
   */
  const Quiz = () => window.SchmobinQuiz;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const avatarOf = a => (window.SchmobinApp?.avatar ? window.SchmobinApp.avatar(a) : (a || '🙂'));
  const LETTERS = 'ABCDEFGH';

  function supports(question) { return Boolean(question && Quiz()?.typeDef(question.type)?.bigReveal); }

  /**
   * → { options: [{ id, text, letter, count, share, correct, avatars:[{id,name,avatar}] }], answered, correct, rate, headline, sub, winners, noMajority }
   * counts: { optionId: n } · entries: result.entries · players: state.players
   */
  function model(question, { result = null, counts = null, players = [] } = {}) {
    const def = Quiz()?.typeDef(question?.type);
    if (!def?.bigReveal) return null;
    const entries = Array.isArray(result?.entries) ? result.entries : Object.values(result?.entries || {});
    const winners = (def.bigReveal(question, result) || []).map(String);
    const byOption = {};
    entries.forEach(e => { if (e && e.choice != null) (byOption[String(e.choice)] ||= []).push(e); });
    const answered = entries.length;
    const options = (question.options || []).map((o, i) => {
      const id = String(o.id);
      const fromEntries = (byOption[id] || []).length;
      const count = Math.max(Number(counts?.[id]) || 0, fromEntries);
      const avatars = (byOption[id] || []).map(e => { const p = players.find(x => x.id === e.playerId); return { id: e.playerId, name: e.name || p?.name || '', avatar: p?.avatar || '🙂' }; });
      return { id, text: String(o.text ?? ''), letter: LETTERS[i] || String(i + 1), count, correct: winners.includes(id), avatars, survey: o.value != null && question.type === 'survey' ? Number(o.value) : null };
    });
    // v55: Spieler ohne Antwort zählen als falsch (Quote über alle Spieler im Raum)
    const answeredIds = new Set(entries.map(e => String(e.playerId)));
    const missing = (players || []).filter(p => p && !answeredIds.has(String(p.id))).map(p => ({ id: p.id, name: p.name || '', avatar: p.avatar || '🙂' }));
    const given = Math.max(answered, options.reduce((s, o) => s + o.count, 0));
    const total = given + (entries.length ? missing.length : 0);
    options.forEach(o => { o.share = given ? o.count / given : 0; });
    const correct = entries.length ? entries.filter(e => e.correct).length : options.filter(o => o.correct).reduce((s, o) => s + o.count, 0);
    const rate = total ? Math.round(correct / total * 100) : 0;
    const noMajority = question.type === 'consensus' && Boolean(result?.noMajority) && total > 0;
    const what = question.type === 'consensus' ? 'in der Mehrheit' : question.type === 'survey' ? 'mit der Top-Antwort' : 'richtig';
    const headline = !given ? 'Keine Antworten' : noMajority ? (result?.tie ? 'Gleichstand' : 'Keine Mehrheit') : `${rate} %`;
    const sub = !given ? 'Niemand hat geantwortet.' : noMajority ? (result?.tie ? 'Gleichstand an der Spitze – niemand bekommt Punkte.' : 'Alle haben unterschiedlich gewählt – keine Punkte.') : `${correct} von ${total} ${what}`;
    return { options, answered: total, given, correct, rate, headline, sub, winners, noMajority, missing: entries.length ? missing : [] };
  }

  const MAX_AVATARS = 8;
  /** HTML für den Beamer: Frage klein, Quote groß, Balken in A/B/C/D-Farben mit Avataren, Namen kompakt darunter */
  function beamerHTML(question, data, options = {}) {
    const m = model(question, data);
    if (!m) return '';
    const img = question.image && options.image !== false ? `<img class="big-reveal-thumb" src="${esc(window.SchmobinApp?.sanitizeURL ? window.SchmobinApp.sanitizeURL(question.image) : question.image)}" alt="">` : '';
    const bars = m.options.map((o, i) => {
      const state = m.noMajority || !m.winners.length ? '' : o.correct ? ' is-correct' : ' is-wrong';
      const extra = o.avatars.length > MAX_AVATARS ? `<span class="big-reveal-more">+${o.avatars.length - MAX_AVATARS}</span>` : '';
      const avatars = o.avatars.slice(0, MAX_AVATARS).map(a => `<span title="${esc(a.name)}">${esc(avatarOf(a.avatar))}</span>`).join('') + extra;
      const tag = o.correct && !m.noMajority ? `<em class="big-reveal-tag">${question.type === 'consensus' ? '✓ Mehrheit' : question.type === 'survey' ? '✓ Top-Antwort' : '✓ richtig'}</em>` : '';
      const survey = o.survey != null ? `<small class="big-reveal-survey">Umfrage ${esc(o.survey)} %</small>` : '';
      return `<div class="big-reveal-bar c${i % 4}${state}" style="--share:${Math.max(0, Math.min(1, o.share)).toFixed(3)};--i:${i}"><span class="big-reveal-letter">${esc(o.letter)}</span><div class="big-reveal-track"><i class="big-reveal-fill"></i><div class="big-reveal-label"><span class="big-reveal-text"><b>${esc(o.text)}</b>${tag}${survey}</span><span class="big-reveal-avatars">${avatars}</span><span class="big-reveal-count">${o.count}</span></div></div></div>`;
    }).join('');
    const entries = Array.isArray(data?.result?.entries) ? data.result.entries : [];
    const chips = options.names === false || !entries.length ? '' : `<div class="big-reveal-names">${entries.map(e => `<span class="${e.correct ? 'is-ok' : 'is-no'}">${e.correct ? '✓' : '✗'} ${esc(e.name)}${e.points ? ` +${Math.round(e.points)}${e.practice ? ' (Probe)' : ''}` : ''}</span>`).join('')}${m.missing.length ? `<span class="big-reveal-none">⏳ Keine Antwort: ${m.missing.map(p => `${esc(avatarOf(p.avatar))} ${esc(p.name)}`).join(' · ')}</span>` : ''}</div>`;
    return `<div class="big-reveal${m.noMajority ? ' is-nomajority' : ''}"><div class="big-reveal-head">${img}<p class="big-reveal-q">${esc(question.text || question.question || '')}</p></div><div class="big-reveal-rate"><strong>${esc(m.headline)}</strong><span>${esc(m.sub)}</span></div><div class="big-reveal-bars">${bars}</div>${chips}</div>`;
  }

  /** Eine Zeile fürs Handy: „67 % lagen richtig – du auch ✓“ */
  function phoneLine(question, data, playerId) {
    const m = model(question, data);
    if (!m || !m.answered) return '';
    const entries = Array.isArray(data?.result?.entries) ? data.result.entries : [];
    const me = entries.find(e => e.playerId === playerId);
    if (m.noMajority) return data?.result?.tie ? '<div class="notice big-reveal-phone">🤝 Gleichstand an der Spitze – niemand bekommt Punkte.</div>' : '<div class="notice big-reveal-phone">🤷 Keine Mehrheit – alle haben unterschiedlich gewählt.</div>';
    const verb = question.type === 'consensus' ? 'waren in der Mehrheit' : question.type === 'survey' ? 'haben die Top-Antwort getroffen' : 'lagen richtig';
    const tail = !me ? '' : me.correct ? ' – du auch ✓' : ' – du leider nicht';
    const none = !me && (data?.players || []).some(p => p.id === playerId) ? ' – du hattest keine Antwort' : '';
    return `<div class="notice ${me?.correct ? 'notice--success' : ''} big-reveal-phone"><b>${m.rate} % ${verb}</b> · ${m.correct} von ${m.answered}${tail}${none}</div>`;
  }

  window.SylasphereBigReveal = { supports, model, beamerHTML, phoneLine };
})();
