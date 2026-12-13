(function () {
  'use strict';

  /*
   * Moderator-Fernbedienung am Handy (v57) – fernbedienung.html?code=…&mode=online|local&key=…
   * ------------------------------------------------------------------
   * Zeigt den Status, den der Laptop veröffentlicht (js/core/remote-link.js), und schickt Befehle zurück.
   * Online nur mit demselben Moderator-Konto (Anmeldung über moderator-gate.js), lokal nur im selben Browser
   * (Probelauf, zweites Fenster). Bildschirm bleibt an (Wake Lock über SylasphereJoin.keepAwake).
   */
  const App = () => window.SchmobinApp;
  const esc = v => (window.SchmobinApp ? window.SchmobinApp.escapeHTML(v) : String(v ?? ''));
  const params = new URLSearchParams(location.search);
  const code = String(params.get('code') || '').toUpperCase();
  const mode = params.get('mode') === 'local' ? 'local' : 'online';
  const key = String(params.get('key') || '');
  let link = null;
  let status = null;
  let lastSeen = 0;
  let tick = null;
  let busyUntil = 0;

  // Lokal braucht es keine Anmeldung (gleicher Browser, Schlüssel im localStorage) → Anmeldekarte vor dem Start entfernen
  if (mode === 'local') document.getElementById('moderator-gate')?.remove();

  const $ = id => document.getElementById(id);
  function fail(text) {
    $('rc-main').innerHTML = `<div class="notice notice--warning rc-error"><strong>Fernbedienung nicht verbunden</strong><p>${esc(text)}</p></div><a class="btn btn--ghost" href="./moderator.html">Zur Moderator-Ansicht</a>`;
  }

  async function start() {
    if (!code || code.length !== 6 || key.length < 12) { fail('Der Link ist unvollständig. Öffne am Laptop „📱 Fernbedienung“ und scanne den QR-Code.'); return; }
    $('rc-room').textContent = `Raum ${code}`;
    if (mode === 'online') await window.SylasphereModeratorGate?.whenUnlocked();
    try {
      link = await window.SylasphereRemote.client({ code, mode, key, onStatus: s => { status = s; lastSeen = Date.now(); render(); }, onError: text => toast(text) });
    } catch (error) { fail(error.message || String(error)); return; }
    window.SylasphereJoin?.keepAwake(true); // Bildschirm-Sperre verhindern (wenn das Gerät Wake Lock kann)
    bind();
    tick = setInterval(renderClock, 250);
    setTimeout(() => { if (!status) $('rc-main').innerHTML = '<div class="notice">Warte auf den Laptop … Ist die Moderator-Ansicht mit diesem Raum geöffnet?</div>'; }, 4000);
  }
  function toast(text) { App()?.toast ? App().toast(text, 'error') : console.warn(text); }
  function send(a, args = {}) {
    if (!link) return;
    link.send(a, args);
    busyUntil = Date.now() + 350;
    if (navigator.vibrate) { try { navigator.vibrate(15); } catch (_) {} }
  }

  // ---------------------------------------------------------------- Anzeige
  const fmtClock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`; };
  function remaining() {
    const q = status?.q;
    if (!q || !q.open) return null;
    if (status.paused && status.pausedRemaining != null) return Number(status.pausedRemaining);
    if (!q.endsAt) return null;
    return Number(q.endsAt) - link.serverNow();
  }
  function renderClock() {
    const el = $('rc-timer');
    if (!el || !status) return;
    const ms = remaining();
    el.textContent = ms == null ? (status.q?.open ? '∞' : '–') : fmtClock(ms);
    el.classList.toggle('is-low', ms != null && ms <= 5000);
    el.classList.toggle('is-paused', Boolean(status.paused));
    const stale = Date.now() - lastSeen > 15000 && mode === 'online';
    $('rc-conn')?.classList.toggle('is-stale', stale);
  }
  function phaseText(s) {
    if (s.status === 'lobby') return 'Lobby – Spieler treten bei';
    if (s.status === 'finished') return 'Spiel beendet';
    const q = s.q;
    if (!q) return 'Läuft';
    if (q.resolved) return 'Aufgelöst';
    if (s.paused) return 'Pausiert';
    if (q.open) return 'Antworten offen';
    if (q.started) return 'Geschlossen – bereit zum Auflösen';
    return 'Bereit';
  }
  function rowHTML(r, q) {
    const reviews = (r.review || []).map(part => `<div class="rc-review">${part.label ? `<small>${esc(part.label)}</small>` : ''}<button type="button" class="rc-mini rc-ok${part.value === true ? ' is-active' : ''}" data-verdict="${esc(r.id)}" data-part="${esc(part.key)}" data-value="true" aria-label="${esc(r.name)} ${esc(part.label || '')} richtig">✓</button><button type="button" class="rc-mini rc-no${part.value === false ? ' is-active' : ''}" data-verdict="${esc(r.id)}" data-part="${esc(part.key)}" data-value="false" aria-label="${esc(r.name)} ${esc(part.label || '')} falsch">✗</button></div>`).join('');
    const right = !r.review && q && q.pts ? `<button type="button" class="rc-mini rc-ok" data-score="${esc(r.id)}" data-delta="${q.pts}" aria-label="${esc(r.name)}: richtig, ${q.pts} Punkte geben">✓ +${q.pts}</button>` : '';
    const answer = r.answered ? `<span class="rc-answer">${esc(r.answer || '')}</span>` : '<span class="rc-answer is-missing">— keine Antwort</span>';
    const pts = r.points != null ? `<b class="rc-pts${r.points > 0 ? ' is-plus' : ''}">+${r.points}</b>` : '';
    return `<li class="rc-row"><div class="rc-who"><span class="rc-avatar" aria-hidden="true">${esc(r.avatar)}</span><span class="rc-name">${esc(r.name)}</span><span class="rc-score">${r.score} P</span></div>
      <div class="rc-line">${answer}${pts}</div>
      <div class="rc-btns">${reviews}<button type="button" class="rc-mini" data-score="${esc(r.id)}" data-delta="-10" aria-label="${esc(r.name)}: 10 Punkte abziehen">−10</button><button type="button" class="rc-mini" data-score="${esc(r.id)}" data-delta="10" aria-label="${esc(r.name)}: 10 Punkte addieren">+10</button>${right}</div></li>`;
  }
  let lastHTML = '';
  function render() {
    const s = status;
    if (!s) return;
    const q = s.q;
    const playing = s.status === 'playing';
    const open = Boolean(q?.open);
    const nextLabel = s.step?.label || 'Weiter';
    const html = `
      <section class="rc-now panel">
        <div class="rc-top"><span class="eyebrow">${q ? `${esc(q.round)} · Frage ${q.no} / ${q.total}` : esc(s.title)}</span><span id="rc-conn" class="rc-conn" title="Verbindung">●</span></div>
        ${q && playing ? `<h1 class="rc-q">${esc(q.text)}</h1><div class="rc-chips"><span class="chip">${esc(q.mode)}</span><span class="chip">${esc(q.points)}</span></div>
          <div class="rc-solution"><span class="eyebrow">🔑 Lösung (nur du)</span><strong>${esc(q.solution || '–')}</strong>${q.extra ? `<small>${esc(q.extra)}</small>` : ''}</div>` : `<h1 class="rc-q">${esc(phaseText(s))}</h1>`}
        <div class="rc-stats"><div class="rc-timer-box"><span id="rc-timer" class="rc-timer">–</span><small>${esc(phaseText(s))}</small></div><div class="rc-count"><strong>${s.answered} von ${s.players}</strong><small>${s.status === 'lobby' ? 'Spieler im Raum' : 'haben geantwortet'}</small></div></div>
      </section>
      <button type="button" class="btn btn--primary rc-next" data-cmd="next" ${s.step?.disabled || s.status === 'finished' ? 'disabled' : ''}><span>Weiter ›</span><small>${esc(nextLabel)}</small></button>
      <div class="rc-actions" role="group" aria-label="Steuerung">
        <button type="button" class="btn rc-act" data-cmd="toggle-open" ${open ? (q?.buzzer ? 'disabled' : '') : (q?.canOpen ? '' : 'disabled')}>${open ? '🔒 Frage schließen' : '🔓 Frage öffnen'}</button>
        <button type="button" class="btn rc-act" data-cmd="resolve" ${q?.canResolve ? '' : 'disabled'}>✓ Auflösen</button>
        <button type="button" class="btn rc-act" data-cmd="add-time" ${open && (q?.endsAt || s.paused) ? '' : 'disabled'}>+30 Sek.</button>
        <button type="button" class="btn rc-act${s.paused ? ' btn--primary' : ''}" data-cmd="pause" ${playing ? '' : 'disabled'}>${s.paused ? '▶ Weiter' : '⏸ Pause'}</button>
        <button type="button" class="btn rc-act rc-undo" data-cmd="undo" ${s.undo ? '' : 'disabled'} title="${esc(s.undo ? `Rückgängig: ${s.undo}` : 'Nichts zum Rückgängigmachen')}">↶ Rückgängig${s.undo ? `<small>${esc(s.undo)}</small>` : ''}</button>
      </div>
      <details class="panel panel-pad rc-sounds" ${soundsOpen ? 'open' : ''}><summary><strong>🎛️ Soundboard</strong> <small class="microcopy">Ton kommt am Laptop</small></summary><div id="rc-soundboard">${window.SylasphereSoundboard ? window.SylasphereSoundboard.barHTML({ showKeys: false, compact: true }).replace(/value="\d+" data-sound-volume/, `value="${s.sound?.volume ?? 80}" data-sound-volume`).replace(/<b data-sound-volume-value>\d+ %<\/b>/, `<b data-sound-volume-value>${s.sound?.volume ?? 80} %</b>`).replace(/data-sound-mute aria-pressed="(true|false)">[^<]*</, `data-sound-mute aria-pressed="${Boolean(s.sound?.muted)}">${s.sound?.muted ? '🔇 Stumm' : '🔊 Ton an'}<`) : ''}${s.sound && !s.sound.enabled ? '<p class="microcopy">Am Laptop ist das Soundboard in ⚙️ ausgeschaltet.</p>' : ''}</div></details>
      ${s.status !== 'lobby' ? `<section class="panel panel-pad rc-list"><h2>Antworten <small>${q?.reviewable ? '✓/✗ prüfen, ' : ''}Punkte anpassen</small></h2><ul>${(s.rows || []).map(r => rowHTML(r, q)).join('')}</ul></section>` : `<section class="panel panel-pad rc-list"><h2>Spieler</h2><ul>${(s.rows || []).map(r => `<li class="rc-row"><div class="rc-who"><span class="rc-avatar">${esc(r.avatar)}</span><span class="rc-name">${esc(r.name)}</span></div></li>`).join('') || '<li class="microcopy">Noch niemand im Raum.</li>'}</ul></section>`}`;
    if (html === lastHTML) { renderClock(); return; }
    // Lautstärke-Regler nicht unter dem Finger austauschen
    if (document.activeElement?.matches?.('[data-sound-volume]')) return;
    lastHTML = html;
    $('rc-main').innerHTML = html;
    renderClock();
  }
  let soundsOpen = true;
  function bind() {
    const main = $('rc-main');
    main.addEventListener('click', event => {
      if (Date.now() < busyUntil && event.target.closest('[data-cmd="next"]')) return; // Doppeltipp auf „Weiter“ abfangen
      const cmd = event.target.closest('[data-cmd]');
      if (cmd && !cmd.disabled) { send(cmd.dataset.cmd); return; }
      const sound = event.target.closest('[data-sound]');
      if (sound) { send('sound', { id: sound.dataset.sound }); sound.classList.remove('is-playing'); void sound.offsetWidth; sound.classList.add('is-playing'); return; }
      if (event.target.closest('[data-sound-mute]')) { send('sound-mute', { muted: !status?.sound?.muted }); return; }
      const v = event.target.closest('[data-verdict]');
      if (v) { send('verdict', { pid: v.dataset.verdict, part: v.dataset.part || '', value: v.dataset.value === 'true' }); return; }
      const sc = event.target.closest('[data-score]');
      if (sc) send('score', { pid: sc.dataset.score, delta: Number(sc.dataset.delta) });
    });
    main.addEventListener('change', event => { if (event.target.matches('[data-sound-volume]')) send('sound-volume', { volume: Number(event.target.value) }); });
    main.addEventListener('input', event => { if (event.target.matches('[data-sound-volume]')) { const b = main.querySelector('[data-sound-volume-value]'); if (b) b.textContent = `${event.target.value} %`; } });
    main.addEventListener('toggle', event => { if (event.target.matches?.('.rc-sounds')) soundsOpen = event.target.open; }, true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) window.SylasphereJoin?.keepAwake(true); });
  }

  document.addEventListener('DOMContentLoaded', start);
  window.SylasphereRemoteView = { render: () => render(), get status() { return status; } };
})();
