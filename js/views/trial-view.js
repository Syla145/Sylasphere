(function () {
  'use strict';

  /*
   * Probelauf (v53) – probelauf.html
   * ------------------------------------------------------------------
   * Ein Quiz allein am Laptop testen: eigener LOKALER Raum (localStorage + BroadcastChannel, Kennzeichen state.trial),
   * Moderator-Ansicht, Beamer-Vorschau (1920×1080, gleichmäßig verkleinert) und ein Handy-Rahmen (390 px) als
   * eingebettete Seiten desselben Raums. Bots spielen mit (js/core/bots.js). Nichts geht nach Firebase:
   * keine XP, keine Statistik, kein online gespeicherter Spielbericht, kein Online-Raum.
   *
   * Quiz-Quelle: localStorage „sylasphere:trialQuiz“ (von Bibliothek/Editor gesetzt) oder ?file=<Datei in data/>.
   */
  const App = window.SchmobinApp;
  const Session = window.SchmobinSession;
  const QUIZ_KEY = 'sylasphere:trialQuiz';
  const ROOM_KEY = 'sylasphere:trialRoom';
  const PREFS_KEY = 'sylasphere:trial';
  const LAST_SESSION_KEY = 'schmobin:last-session';
  const STAGE_W = 1920, STAGE_H = 1080, PHONE_W = 390, PHONE_H = 800;
  const $ = id => document.getElementById(id);
  let engine = null, driver = null;

  const prefs = (() => { try { return Object.assign({ count: 5, skill: 60, speed: 1 }, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch (_) { return { count: 5, skill: 60, speed: 1 }; } })();
  const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {} };

  document.addEventListener('DOMContentLoaded', init);

  async function loadQuiz() {
    const file = App.getParam('file');
    if (file) {
      const safe = String(file).replace(/^\.\//, '').replace(/\.\.+/g, '');
      const res = await fetch(`./data/${safe}?cb=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Quiz-Datei nicht gefunden (HTTP ${res.status}).`);
      return { data: await res.json(), source: `📁 ${safe}` };
    }
    const raw = localStorage.getItem(QUIZ_KEY);
    if (!raw) throw new Error('Kein Quiz ausgewählt. Starte den Probelauf über „🧪 Probelauf“ in der Bibliothek oder im Editor.');
    const stash = JSON.parse(raw);
    return { data: stash.data || stash, source: stash.source || '' };
  }

  function note(text, kind = '') {
    const box = $('trial-notes');
    if (!box || [...box.children].some(n => n.textContent === text)) return;
    const n = document.createElement('div'); n.className = `notice${kind ? ` notice--${kind}` : ''}`; n.textContent = text;
    box.append(n);
  }

  async function init() {
    await window.SylasphereTypes?.ready;
    let quiz;
    try { quiz = await loadQuiz(); }
    catch (error) { App.setText($('trial-quiz'), 'Kein Quiz'); note(error.message, 'error'); return; }
    const validation = window.SchmobinValidator?.validate(quiz.data);
    if (validation && !validation.valid) note(`Das Quiz hat ${validation.errors.length} Fehler – der Probelauf versucht es trotzdem. (Im Editor „✓ Prüfen“.)`, 'warning');
    const normalized = validation?.normalized || quiz.data;
    App.setText($('trial-quiz'), normalized?.quiz?.title || 'Quiz');
    document.title = `Probelauf: ${normalized?.quiz?.title || 'Quiz'} · Sylasphere`;

    // Eigener lokaler Raum – den vorigen Probelauf-Raum aufräumen, „letzte Sitzung“ des Moderators nicht überschreiben
    try { const old = localStorage.getItem(ROOM_KEY); if (old) localStorage.removeItem(`schmobin:session:${old}`); } catch (_) {}
    const last = localStorage.getItem(LAST_SESSION_KEY);
    engine = Session.create(normalized);
    if (last) localStorage.setItem(LAST_SESSION_KEY, last); else localStorage.removeItem(LAST_SESSION_KEY);
    localStorage.setItem(ROOM_KEY, engine.code);
    engine.mutate(s => { s.trial = { at: Date.now(), source: quiz.source || '' }; });

    driver = window.SylasphereBots.create(engine, { count: prefs.count, skill: prefs.skill / 100, speed: prefs.speed, onNote: text => note(text) });
    driver.start();

    const q = `code=${encodeURIComponent(engine.code)}&mode=local&trial=1`;
    $('trial-mod').src = `./moderator.html?${q}`;
    $('trial-beamer').src = `./zuschauer.html?${q}`;
    $('trial-phone').src = `./spieler.html?${q}`;
    $('trial-beamer-open').href = `./zuschauer.html?${q}`;
    bind();
    fit();
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(fit); document.querySelectorAll('.trial-stage-wrap,.trial-phone-wrap').forEach(el => ro.observe(el)); }
    window.addEventListener('resize', fit);
    window.addEventListener('pagehide', () => driver?.stop());
  }

  /** Beamer: 1920×1080 gleichmäßig verkleinert · Handy: 390 px breit, notfalls verkleinert */
  function fit() {
    const sw = $('trial-beamer')?.parentElement;
    if (sw) { const k = Math.max(0.05, Math.min(sw.clientWidth / STAGE_W, 1)); $('trial-beamer').style.transform = `scale(${k})`; sw.style.height = `${Math.round(STAGE_H * k)}px`; }
    const pw = $('trial-phone')?.parentElement;
    if (pw) { const k = Math.max(0.3, Math.min(1, pw.clientWidth / PHONE_W)); $('trial-phone').style.transform = `scale(${k})`; pw.style.height = `${Math.round(PHONE_H * k)}px`; }
  }

  function bind() {
    const count = $('trial-count'), skill = $('trial-skill'), out = $('trial-skill-out');
    count.value = String(prefs.count); skill.value = String(prefs.skill); out.textContent = `${prefs.skill} %`;
    count.addEventListener('change', () => { const n = Math.max(1, Math.min(16, Math.round(Number(count.value) || 5))); count.value = String(n); prefs.count = n; savePrefs(); driver.setCount(n); });
    skill.addEventListener('input', () => { prefs.skill = Number(skill.value); out.textContent = `${prefs.skill} %`; savePrefs(); driver.setSkill(prefs.skill / 100); });
    document.querySelectorAll('[data-speed]').forEach(b => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === Number(prefs.speed)));
      b.addEventListener('click', () => {
        prefs.speed = Number(b.dataset.speed); savePrefs(); driver.setSpeed(prefs.speed);
        document.querySelectorAll('[data-speed]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      });
    });
    $('trial-now').addEventListener('click', () => { const n = driver.answerNow(); App.toast(n ? `${n} Bot${n === 1 ? '' : 's'} haben geantwortet.` : 'Gerade gibt es nichts zu beantworten.', n ? 'success' : 'info'); });
    $('trial-pause').addEventListener('click', event => {
      const on = !driver.config.paused; driver.pause(on);
      event.currentTarget.setAttribute('aria-pressed', String(on));
      event.currentTarget.textContent = on ? '▶ Bots weiter' : '⏸ Bots pausieren';
    });
    $('trial-skip').addEventListener('click', () => {
      const s = engine.load();
      try {
        if (s.status === 'lobby') engine.startGame();
        else if (s.status === 'playing') {
          // ohne Wertung weiter: nächste Frage (bzw. nächste Runde / Spielende)
          const rounds = s.quiz.quiz.rounds; let ri = s.currentRoundIndex, qi = s.currentQuestionIndex + 1;
          while (ri < rounds.length && qi >= rounds[ri].questions.length) { ri += 1; qi = 0; }
          engine.goTo(ri, qi);
        }
        else App.toast('Das Spiel ist schon zu Ende – „↺ Neu starten“.', 'info');
      } catch (error) { App.toast(error.message, 'error'); }
    });
    // v57: Handy-Rahmen zeigt wahlweise die Spieler-Ansicht oder die Moderator-Fernbedienung (gleicher lokaler Raum)
    document.querySelectorAll('[data-phone]').forEach(b => b.addEventListener('click', async () => {
      document.querySelectorAll('[data-phone]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      if (b.dataset.phone === 'player') { $('trial-phone').src = `./spieler.html?code=${encodeURIComponent(engine.code)}&mode=local&trial=1`; return; }
      let key = '';
      for (let i = 0; i < 50 && !key; i++) { try { key = localStorage.getItem(`sylasphere:remote-key:${engine.code}`) || ''; } catch (_) {} if (!key) await new Promise(r => setTimeout(r, 100)); }
      if (!key) { App.toast('Die Moderator-Ansicht ist noch nicht bereit – gleich nochmal versuchen.', 'info'); return; }
      $('trial-phone').src = window.SylasphereRemote.linkURL({ code: engine.code, mode: 'local', key, trial: true });
    }));
    $('trial-restart').addEventListener('click', () => {
      if (!confirm('Probelauf neu starten? Punkte und Antworten werden gelöscht, die Bots bleiben.')) return;
      driver.reset(); engine.restart(); engine.mutate(s => { s.trial = s.trial || { at: Date.now() }; });
      App.toast('Neu gestartet – zurück in der Lobby.', 'success');
    });
  }

  window.SylasphereTrial = { fit, get engine() { return engine; }, get driver() { return driver; } };
})();
