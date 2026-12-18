(function () {
  'use strict';
  const App = window.SchmobinApp;
  const Quiz = window.SchmobinQuiz;
  const Validator = window.SchmobinValidator;
  const Session = window.SchmobinSession;
  const Online = window.JHQuizOnlineSession;
  const Firebase = window.JHQuizFirebase;
  const Renderers = window.SchmobinRenderers;
  const Timer = window.SchmobinTimer;
  const Gate = window.SylasphereModeratorGate;
  const Flow = window.SylasphereModeratorFlow;

  let activeQuiz = null;
  let engine = null;
  let state = null;
  let timer = null;
  let transport = 'local';
  // Moderator-Entscheidungen je Frage: { frageId: { spielerId: true|false } }
  const reviews = {};
  // Zeitduell: Das Moderator-Gerät ist die Uhr (Schleife + Schreibschutz gegen doppelte Ereignisse)
  const duel = { busy: false, writtenSeq: 0, processed: new Set(), loop: null };
  const panelCache = { html: '', node: null }; // Einordnen-Panel nur neu zeichnen, wenn sich etwas ändert
  // v31: aufgeklappter Spieler (Punkte ±), zuletzt gesehener Status (für „Mitspielen“ ein-/ausklappen)
  let expandedPlayer = '';
  let lastStatus = '';
  let step = null;

  const els = {};
  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    await window.SylasphereTypes?.ready; // Fragetyp-Module sind geladen
    ['library-panel','quiz-library','back-to-library','quiz-summary','create-session','create-online-session','firebase-status','setup-panel','session-panel','session-code','session-status','session-mode','transport-hint','players-list','player-count','question-area','answer-status','round-progress','timer-number','timer-ring','btn-next-step','mod-next-hint','mod-end-actions','btn-replay','btn-other-quiz','mod-share','mod-share-code','mod-qbar','mod-qbar-label','mod-qbar-count','btn-prev','btn-next','btn-finish','btn-pause','btn-undo','mod-tools','btn-new-session','btn-fullscreen','validation-box','player-link','spectator-link','copy-player-link','copy-spectator-link'].forEach(id => els[id] = document.getElementById(id));
    bind();
    if (Gate) await Gate.whenUnlocked();
    await loadQuizList();

    const requested = (App.getParam('code') || '').toUpperCase();
    const requestedMode = String(App.getParam('mode') || '').toLowerCase();
    if (requested) {
      if (requestedMode === 'online') await connectOnlineSession(requested, true);
      else if (Session.exists(requested)) connectLocalSession(requested);
      else await connectOnlineSession(requested, false);
    }
  }

  function bind() {
    els['back-to-library']?.addEventListener('click', () => showLibrary(true));

    els['create-session']?.addEventListener('click', () => safe(async () => {
      const validation = validateForStart(); if (!validation) return;
      await connectEngine(Session.create(validation.normalized), 'local');
      history.replaceState(null, '', `?code=${engine.code}&mode=local`);
      App.toast(`Lokale Sitzung ${engine.code} erstellt.`, 'success'); rememberPlayed();
    }));

    els['create-online-session']?.addEventListener('click', () => safe(async () => {
      const validation = validateForStart(); if (!validation) return;
      const button = els['create-online-session'];
      const original = button.textContent;
      button.disabled = true; button.textContent = '🌐 Firebase verbindet …';
      setFirebaseStatus('Verbindung zu Firebase wird aufgebaut …');
      try {
        if (Gate) await Gate.ensureOnlineGrant();
        let instance;
        try { instance = await Online.create(validation.normalized); }
        catch (error) {
          const explained = Gate?.explainCreateError(error);
          if (explained) { setFirebaseStatus(explained, 'error'); throw new Error(explained); }
          throw error;
        }
        await connectEngine(instance, 'online');
        history.replaceState(null, '', `?code=${engine.code}&mode=online`);
        setFirebaseStatus('✓ Online-Modus bereit. Spieler können von überall beitreten.', 'ready');
        App.toast(`Online-Sitzung ${engine.code} erstellt.`, 'success'); rememberPlayed();
      } finally {
        button.textContent = original;
        button.disabled = !activeQuiz || !Validator.validate(activeQuiz).valid;
      }
    }));

    // v31: ein großer Knopf für den nächsten Schritt (wie die Leertaste)
    els['btn-next-step']?.addEventListener('click', () => doStep());
    els['btn-replay']?.addEventListener('click', () => replay());
    els['btn-pause']?.addEventListener('click', togglePause);
    els['btn-undo']?.addEventListener('click', () => undo());
    document.getElementById('btn-addtime')?.addEventListener('click', () => addTime()); // v57
    document.getElementById('btn-remote')?.addEventListener('click', () => openRemoteDialog()); // v57
    // v57: Soundboard – Leiste + Tasten 1–8 (nur während einer Sitzung)
    window.SylasphereSoundboard?.mount(document.getElementById('soundboard-bar'));
    window.SylasphereSoundboard?.bindKeys(() => Boolean(engine && state && !document.querySelector('.remote-modal')));
    window.SylasphereSoundboard?.onChange(() => publishRemote());
    els['btn-other-quiz']?.addEventListener('click', () => els['btn-new-session'].click());
    document.getElementById('btn-report')?.addEventListener('click', () => window.open(reportURL(), '_blank', 'noopener')); // v46
    // Spieler antippen → Punkte-Knöpfe ein-/ausblenden
    els['players-list']?.addEventListener('click', event => {
      if (event.target.closest('.score-controls')) return;
      const row = event.target.closest('.player-row');
      if (!row) return;
      expandedPlayer = expandedPlayer === row.dataset.player ? '' : row.dataset.player;
      renderPlayers();
    });
    // Design für die Sitzung: zusammengeklappt „Wie im Quiz · Ändern …“
    document.getElementById('session-theme-toggle')?.addEventListener('click', event => {
      const box = document.getElementById('session-theme');
      box.hidden = !box.hidden;
      event.currentTarget.setAttribute('aria-expanded', String(!box.hidden));
      event.currentTarget.textContent = box.hidden ? 'Ändern …' : 'Fertig';
    });
    // Moderator-Prüfung (✓/✗) per Klick in der Antwortliste
    els['answer-status']?.addEventListener('click', event => {
      const btn = event.target.closest('[data-review-player]');
      if (!btn || !engine) return;
      const question = engine.getCurrent(state).question;
      if (!question) return;
      reviews[question.id] = reviews[question.id] || {};
      reviews[question.id][btn.dataset.reviewPlayer] = Object.assign({}, reviews[question.id][btn.dataset.reviewPlayer], { [btn.dataset.reviewPart || '']: btn.dataset.verdict === 'true' });
      renderQuestion(engine.getCurrent(state));
      publishRemote(); // v57: Fernbedienung sieht die Prüfung sofort
    });
    // Fight List: Trefferzahl anpassen
    els['answer-status']?.addEventListener('click', event => {
      const btn = event.target.closest('[data-count-player]');
      if (!btn || !engine) return;
      const question = engine.getCurrent(state).question;
      if (!question) return;
      const pid = btn.dataset.countPlayer;
      const record = state.answers[question.id]?.[pid];
      const current = countFor(question, pid, record?.answer).count;
      reviews[question.id] = reviews[question.id] || {};
      reviews[question.id][pid] = { count: Math.max(0, current + Number(btn.dataset.delta)) };
      renderQuestion(engine.getCurrent(state));
    });
    // Zeitduell: Starten, Richtig, Passen, Pause, Beenden
    els['answer-status']?.addEventListener('click', event => {
      const btn = event.target.closest('[data-duel]');
      if (!btn || btn.disabled) return;
      // v42: Knopf mit Eingabefeld (z. B. Wert eintragen) → „aktion=wert“
      const field = btn.dataset.duelInput ? els['answer-status'].querySelector(btn.dataset.duelInput) : null;
      duelAction(field ? `${btn.dataset.duel}=${field.value}` : btn.dataset.duel);
    });
    els['answer-status']?.addEventListener('input', event => { if (event.target.id) event.target.dataset.dirty = '1'; });
    els['answer-status']?.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || !event.target.matches?.('.picks-edit input')) return;
      event.preventDefault(); event.target.parentElement.querySelector('[data-duel]')?.click();
    });
    // Song-Steuerung: Stufe abspielen, nächste Stufe, Ton auf diesem Gerät, Auflösung erneut
    els['answer-status']?.addEventListener('click', event => {
      const btn = event.target.closest('[data-song-action]');
      if (!btn || !engine) return;
      const action = btn.dataset.songAction;
      window.SylasphereMedia?.unlock();
      if (action === 'play') safe(() => engine.playStage());
      if (action === 'next') { if (isStepStages(engine.getCurrent(state)?.question)) nextStage(); else safe(() => engine.advanceStage()); }
      if (action === 'reveal') safe(() => engine.playReveal());
      if (action === 'mute') { const m = window.SylasphereMedia; m?.setEnabled(!m.status().enabled); renderQuestion(engine.getCurrent(state)); }
    });
    els['btn-prev']?.addEventListener('click', () => safe(() => engine.move(-1)));
    els['btn-next']?.addEventListener('click', () => { if (boardActive()) skipBoardTurn(); else safe(() => engine.move(1)); });
    els['btn-finish']?.addEventListener('click', () => { document.getElementById('mod-more')?.removeAttribute('open'); if (confirm('Quiz wirklich beenden? Es geht direkt zur Siegerehrung.')) safe(() => engine.finish({ highlights: window.SylasphereHighlights?.compute(state) || [] })); });
    els['btn-new-session']?.addEventListener('click', async () => {
      try { await engine?.destroy?.(); } catch (_) {}
      engine = null; state = null; timer?.stop(); transport = 'local';
      els['session-panel'].hidden = true; showLibrary(true); document.body.classList.remove('has-mod-bar'); history.replaceState(null, '', location.pathname);
    });
    els['btn-fullscreen']?.addEventListener('click', async () => {
      try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); else await document.exitFullscreen(); }
      catch (_) { App.toast('Vollbild konnte nicht aktiviert werden.', 'error'); }
    });
    els['copy-player-link']?.addEventListener('click', () => copyJoinLink('player'));
    els['copy-spectator-link']?.addEventListener('click', () => copyJoinLink('spectator'));

    document.addEventListener('keydown', event => {
      if (!engine || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      // Zeitduell läuft: eigene Tasten, Leertaste schließt NICHT die Frage
      if (duelGame() && state?.questionStartedAt && !state.game && !state.scoredQuestionIds?.includes(engine.getCurrent(state).question?.id)) {
        if (event.code === 'Space' || event.key === 'Enter') { event.preventDefault(); duelAction('start'); }
        return;
      }
      // Einordnen & andere Spiele mit eigenem Panel: keine Kurztasten, Leertaste schließt nicht die Frage
      if (duelGame()?.host && state?.game && !duelGame().isOver?.(state.game) && !state.scoredQuestionIds?.includes(engine.getCurrent(state).question?.id)) { // v32: nach Spielende löst die Leertaste auf
        if (event.code === 'Space') event.preventDefault();
        return;
      }
      if (duelGame() && state?.game && state.game.phase !== 'done' && !state.scoredQuestionIds?.includes(engine.getCurrent(state).question?.id)) {
        if (event.key === 'Enter') { event.preventDefault(); duelAction('correct'); }
        else if (event.key.toLowerCase() === 'p') { event.preventDefault(); duelAction('pass'); }
        else if (event.code === 'Space') { event.preventDefault(); duelAction(state.game.phase === 'paused' ? 'resume' : 'pause'); }
        return;
      }
      // v31: Leertaste = derselbe nächste Schritt wie der große Knopf
      if (event.code === 'Space') { event.preventDefault(); doStep(); }
      if (event.key.toLowerCase() === 'p' && !event.ctrlKey && !event.metaKey) { event.preventDefault(); togglePause(); } // v33: P = Pause
      if (event.key.toLowerCase() === 'z' && (event.ctrlKey || event.metaKey) && undoStack.length) { event.preventDefault(); undo(); }
      if (event.key === 'ArrowRight' && !step?.skip.disabled) safe(() => engine.move(1));
      if (event.key === 'ArrowLeft' && !step?.prev.disabled) safe(() => engine.move(-1));
    });
  }

  function validateForStart() {
    if (!activeQuiz) { App.toast('Bitte zuerst ein gültiges Quiz laden.', 'error'); return null; }
    const validation = Validator.validate(activeQuiz);
    if (!validation.valid) { showValidation(validation); return null; }
    return validation;
  }

  async function connectOnlineSession(code, loud = true) {
    try {
      setFirebaseStatus('Online-Sitzung wird geladen …');
      const instance = await Online.connect(code, 'moderator');
      await connectEngine(instance, 'online');
      history.replaceState(null, '', `?code=${instance.code}&mode=online`);
      setFirebaseStatus('✓ Online-Modus verbunden.', 'ready');
    } catch (error) {
      setFirebaseStatus(Firebase.friendlyError(error), 'error');
      if (loud) App.toast(Firebase.friendlyError(error), 'error');
    }
  }

  function connectLocalSession(code) { return connectEngine(new Session(code), 'local'); }

  async function connectEngine(instance, mode) {
    if (engine && engine !== instance) { try { await engine.destroy?.(); } catch (_) {} }
    engine = instance; transport = mode;
    const existing = mode === 'online' ? await engine.waitForState() : engine.load();
    if (!existing) { try { await engine.destroy?.(); } catch (_) {} engine = null; throw new Error('Sitzung nicht gefunden.'); }
    window.SylasphereThemes?.setBrand(false); // v47: laufende Sitzung im Design des Quiz, Bibliothek in der Marke
    els['setup-panel'].hidden = true; els['library-panel'].hidden = true; els['session-panel'].hidden = false; document.body.classList.add('has-mod-bar');
    window.SylasphereJoin?.keepAwake(true); // Bildschirm des Moderator-Geräts bleibt an (Uhr beim Zeitduell!)
    engine.subscribe(render);
    engine.onReaction?.(reaction => window.SylasphereReactions?.show(reaction, id => (state?.players || []).find(p => p.id === id)?.name || '')); // v27
  }

  // v46: Quiz-Bibliothek (js/core/library.js) statt Dropdown – „Starten“ wählt das Quiz, dann Sitzung erstellen
  let library = null;
  let activeKey = '';
  function showLibrary(on) {
    window.SylasphereThemes?.setBrand(true);
    els['library-panel'].hidden = !on;
    els['setup-panel'].hidden = on;
    if (on) { library?.reload(); history.replaceState(null, '', location.pathname); }
  }
  async function loadQuizList() {
    library = window.SylasphereLibrary.mount(els['quiz-library'], {
      primary: 'start', title: 'Quiz-Bibliothek',
      onStart: item => loadSelectedQuiz(item.key),
      onEdit: item => { location.href = `./editor.html?open=${encodeURIComponent(item.key)}`; },
      onImport: async file => { try { activeKey = ''; setQuiz(await App.readJSONFile(file), file.name); showLibrary(false); } catch (error) { App.toast(error.message, 'error'); } }
    });
    const wanted = App.getParam('quiz');
    if (wanted && !App.getParam('code')) await loadSelectedQuiz(wanted);
  }

  async function loadSelectedQuiz(value) {
    if (!value) return;
    try {
      if (value.startsWith('cloud:')) {
        const data = await window.SylasphereCloud.load(value.slice(6));
        activeKey = value; setQuiz(data, '☁️ Meine Quizze'); showLibrary(false);
        return;
      }
      if (value.startsWith('pub:')) { // v51: veröffentlichtes Beispiel (Firestore)
        for (let i = 0; i < 40 && !window.SylasphereExamples?.available(); i++) await new Promise(r => setTimeout(r, 100)); // Anmeldung abwarten
        const data = await window.SylasphereExamples.load(value.slice(4));
        activeKey = value; setQuiz(data, '📁 Beispiel'); showLibrary(false);
        return;
      }
      const safeFile = value.replace(/^\.\//, '');
      const response = await fetch(`./data/${safeFile}?cb=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      activeKey = safeFile; setQuiz(await response.json(), '📁 Beispiel'); showLibrary(false);
    } catch (error) { App.toast(`Quiz konnte nicht geladen werden: ${error.message}`, 'error'); }
  }
  /** v46: „zuletzt gespielt“ merken (Gerät + bei eigenen Quizzen online) */
  function rememberPlayed() {
    if (!activeKey) return;
    window.SylasphereLibrary?.markPlayed(activeKey);
    if (activeKey.startsWith('cloud:')) window.SylasphereCloud?.touchPlayed(activeKey.slice(6)).catch(() => {});
  }

  function setQuiz(input, source = '') {
    const validation = Validator.validate(input);
    activeQuiz = validation.normalized;
    const q = activeQuiz.quiz;
    const questionCount = q.rounds.reduce((sum, round) => sum + round.questions.length, 0);
    const categories = Quiz.extractCategories(activeQuiz);
    els['quiz-summary'].innerHTML = `
      <div class="quiz-summary-head"><div><span class="eyebrow">${App.escapeHTML(source || 'Quiz')}</span><h2>${App.escapeHTML(q.title)}</h2><p>${App.escapeHTML(q.description)}</p></div><div class="stat-badge"><strong>${questionCount}</strong><span>Fragen</span></div></div>
      <div class="chip-row">${categories.map(c => { const t = Quiz.topic(c, q.categories); return `<span class="chip topic-chip" style="--cat-hue:${t.hue}">${t.icon} ${App.escapeHTML(c)}</span>`; }).join('')}</div>
      <div class="microcopy">${q.rounds.length} Runde${q.rounds.length === 1 ? '' : 'n'}${(() => { const n = Quiz.practiceIds(activeQuiz).size; return n ? ` · 🧪 ${n} Probefrage${n === 1 ? '' : 'n'} (zählt nicht)` : ''; })()} · ${validation.errors.length} Fehler · ${validation.warnings.length} Hinweise</div>`;
    // Design: Vorgabe aus dem Quiz, für diese Sitzung änderbar (wird an alle Geräte übertragen)
    window.SylasphereThemes?.applyQuiz(activeQuiz);
    const themeBox = document.getElementById('session-theme');
    const quizTheme = activeQuiz.quiz.settings.theme;
    const themeName = document.getElementById('session-theme-name');
    const nameOf = id => window.SylasphereThemes?.get(id || window.SylasphereThemes.DEFAULT)?.name || '';
    if (themeName) themeName.textContent = `Wie im Quiz · ${nameOf(quizTheme)}`;
    if (themeBox && window.SylasphereThemes) themeBox.replaceChildren(window.SylasphereThemes.picker(quizTheme, id => {
      activeQuiz.quiz.settings.theme = id;
      window.SylasphereThemes.apply(id);
      if (themeName) themeName.textContent = id === quizTheme ? `Wie im Quiz · ${nameOf(id)}` : `Für diese Sitzung · ${nameOf(id)}`;
    }));
    showValidation(validation);
    els['create-session'].disabled = !validation.valid;
    els['create-online-session'].disabled = !validation.valid;
  }

  function showValidation(validation) {
    if (!els['validation-box']) return;
    const items = [...validation.errors.map(x => ({...x, kind:'error'})), ...validation.warnings.map(x => ({...x, kind:'warning'}))];
    if (!items.length) { els['validation-box'].innerHTML = '<div class="notice notice--success">Quiz-Datei ist plausibel und spielbereit.</div>'; return; }
    els['validation-box'].innerHTML = `<details ${validation.errors.length ? 'open' : ''}><summary>${validation.errors.length} Fehler · ${validation.warnings.length} Hinweise</summary><div class="validation-list">${items.slice(0, 18).map(item => `<div class="validation-item validation-item--${item.kind}"><code>${App.escapeHTML(item.path)}</code><span>${App.escapeHTML(item.message)}</span></div>`).join('')}${items.length > 18 ? `<div class="microcopy">+ ${items.length - 18} weitere</div>` : ''}</div></details>`;
  }

  function setFirebaseStatus(message, kind = 'info') {
    if (!els['firebase-status']) return;
    els['firebase-status'].textContent = message;
    els['firebase-status'].dataset.state = kind;
  }

  // v47: Übergänge (js/core/motion.js) – nur wenn sich die Phase ändert (neue Frage, Auflösung, Zwischenstand …)
  let motionPhase = '';
  function render(next) {
    document.body.classList.toggle('is-trial', Boolean(next?.trial)); // v53: Probelauf-Kennzeichen
    const Motion = window.SylasphereMotion;
    const key = Motion && engine ? Motion.phaseKey(next, engine.getCurrent(next)) : '';
    const animate = Boolean(Motion && motionPhase && key && key !== motionPhase);
    motionPhase = key;
    if (animate) Motion.run(() => renderNow(next), { view: 'moderator' }); else { renderNow(next); Motion?.tag(); }
  }
  // v48: Premium-Designs mit eigenen Szenen (z. B. Casino) laufen nur auf Beamer + Handy – der Moderator bleibt in der
  // ruhigen Marke Sylasphere und zeigt nur einen kleinen Hinweis „♠ Design: Casino“. Alle Steuerelemente bleiben gleich.
  function syncCalmDesign() {
    const T = window.SylasphereThemes;
    if (!T?.list) return;
    const id = state?.quiz?.quiz?.settings?.theme || '';
    const def = T.list().find(t => t.id === id) || null;
    const calm = Boolean(def?.calmModerator);
    if (calm !== Boolean(T.isBrand?.())) T.setBrand(calm);
    const badge = document.getElementById('session-design');
    if (!badge) return;
    badge.hidden = !calm;
    badge.dataset.design = calm ? def.id : '';
    App.setText(badge, calm ? `${def.badge || '🎨'} Design: ${def.short || def.name}` : '');
  }
  let lastSoundDesign = null;
  function renderNow(next) {
    state = next;
    window.SylasphereTopics?.use(state.quiz?.quiz?.categories); // eigene Themen des Quiz
    window.SylasphereThemes?.applyQuiz(state.quiz, state.currentRoundIndex); // Design des Quiz (v29: optional pro Runde)
    syncCalmDesign();
    const sbDesign = state.quiz?.quiz?.settings?.theme || ''; // v57: Design-Klänge fürs Soundboard (Manifest-Feld „soundboard“)
    if (window.SylasphereSoundboard && sbDesign !== lastSoundDesign) { lastSoundDesign = sbDesign; window.SylasphereSoundboard.setDesign(sbDesign); }
    window.SylasphereThemes?.observe(state); // v29: Übergang zwischen Fragen (auch auf dem Beamer-Rechner)
    const current = engine.getCurrent(state);
    App.setText(els['session-code'], state.code);
    App.setText(els['session-status'], statusLabel(state));
    if (els['session-mode']) {
      els['session-mode'].textContent = transport === 'online' ? (state.onlineConnected === false ? '↻ Reconnect' : '🌐 Online') : '💻 Lokal';
      els['session-mode'].classList.toggle('is-online', transport === 'online' && state.onlineConnected !== false);
      els['session-mode'].classList.toggle('is-offline', transport === 'online' && state.onlineConnected === false);
    }
    const modeQuery = transport === 'online' ? '&mode=online' : '&mode=local';
    if (els['player-link']) els['player-link'].href = `./spieler.html?code=${encodeURIComponent(state.code)}${modeQuery}`;
    if (els['spectator-link']) els['spectator-link'].href = `./zuschauer.html?code=${encodeURIComponent(state.code)}${modeQuery}`;
    if (els['transport-hint']) els['transport-hint'].textContent = transport === 'online'
      ? '🌐 Diesen Link kannst du an Spieler an anderen Orten schicken. Kein Login nötig.'
      : '💻 Lokaler Testmodus: Spieler-/Zuschaueransicht im selben Browser/Gerät öffnen.';
    const qIndexGlobal = questionGlobalIndex(state);
    const total = Quiz.allQuestions(state.quiz).length;
    // v31: in der Lobby und am Ende keine „Frage x/y“
    App.setText(els['round-progress'], state.status === 'finished' ? `${state.quiz.quiz.title} · Spiel beendet` : state.quiz.quiz.title); // Frage x/y steht an der Frage selbst
    // „Mitspielen / Präsentieren“: in der Lobby offen, im Spiel eingeklappt (nur beim Wechsel, danach frei auf-/zuklappbar)
    if (state.status !== lastStatus) { if (els['mod-share']) els['mod-share'].open = state.status === 'lobby'; lastStatus = state.status; }
    App.setText(els['mod-share-code'], `Code ${state.code}`);
    renderQbar(current, qIndexGlobal, total);
    hostShow(); // v34: Brett/Finale – Moderator-Rechner führt den Stand
    hostStages(current); // v37: Stufen-Spielmodi – aufgedeckten Stand veröffentlichen, Auto-Weiter
    renderPlayers(); renderQuestion(current); augmentShowResult(current); renderTimer(); renderButtons(current);
    syncRemote(); // v57: Fernbedienung (Status veröffentlichen, Befehle annehmen)
    if (state.status === 'finished') saveResults(); // v28: XP & Statistiken beim Spielende
    window.SylasphereSfx?.observe(state, { current }); // v27 (auf der Moderator-Seite standardmäßig aus)
    // QR-Code zum Beitreten (nur neu zeichnen, wenn sich Raum oder Modus ändert)
    const qrBox = document.getElementById('join-qr-small');
    const qrKey = `${state.code}|${transport}`;
    if (qrBox) qrBox.hidden = state.status === 'lobby'; // v46: in der Lobby steht der große QR-Code schon in der Mitte
    if (qrBox && qrBox.dataset.key !== qrKey && window.SylasphereJoin) { qrBox.dataset.key = qrKey; qrBox.innerHTML = window.SylasphereJoin.joinCard(state.code, transport, { size: 'small', title: 'QR für Spieler' }); }
  }

  // ---------------------------------------------------------------- v57: Fernbedienung am Handy + Soundboard
  // Die Fernbedienung schickt nur Befehle (js/core/remote-link.js); hier laufen sie durch dieselben Funktionen wie die
  // Knöpfe am Laptop. Der Laptop veröffentlicht dafür einen kompakten Status (Frage, Lösung, Timer, Antworten).
  let remote = null, remoteFor = '', remoteStarting = null;
  function syncRemote() {
    if (!engine || !state || !window.SylasphereRemote) return;
    const id = `${transport}:${state.code}`;
    if (remoteFor !== id && !remoteStarting) {
      remote?.stop(); remote = null; remoteFor = id;
      remoteStarting = window.SylasphereRemote.host({ code: state.code, transport, engine, trial: Boolean(state.trial), onCommand: runRemote })
        .then(link => { remote = link; publishRemote(); refreshRemoteDialog(); })
        .catch(error => { console.warn('Fernbedienung nicht verfügbar', error); remoteFor = ''; })
        .finally(() => { remoteStarting = null; });
      return;
    }
    publishRemote();
  }
  function addTime(seconds = 30) {
    if (!engine?.addTime || !state?.questionOpen) return;
    safe(() => engine.addTime(seconds));
  }
  /** Auflösen von der Fernbedienung (wie der Auflösen-Schritt, auch wenn die Frage noch offen ist) */
  async function resolveNow() {
    const current = engine.getCurrent(state);
    const q = current.question;
    if (!q || !state.questionStartedAt || state.scoredQuestionIds?.includes(q.id)) return;
    if (step?.key === 'resolve' || step?.key === 'close' || step?.key === 'stage') {
      if (state.questionOpen && q.type !== 'buzzer') await engine.lockQuestion();
      remember('Auflösung', q.type === 'buzzer' ? '' : q.id);
      await resolveWithShow(q);
    } else if (step?.key === 'game-start' || state.game) {
      App.toast('Dieses Spiel wird am Laptop im Spiel-Feld gesteuert.', 'info');
    }
  }
  function runRemote(cmd) {
    if (!engine || !state) return;
    const SB = window.SylasphereSoundboard;
    const q = engine.getCurrent(state).question;
    switch (cmd.a) {
      case 'next': doStep(); break;
      case 'toggle-open':
        if (state.questionOpen && q?.type !== 'buzzer') safe(() => engine.lockQuestion());
        else if (step?.key === 'open') doStep();
        break;
      case 'resolve': safe(() => resolveNow()); break;
      case 'add-time': addTime(30); break;
      case 'pause': togglePause(); break;
      case 'undo': if (undoStack.length) undo(); break;
      case 'sound': SB?.play(cmd.args.id); break;
      case 'sound-mute': SB?.setMuted(Boolean(cmd.args.muted)); break;
      case 'sound-volume': SB?.setVolume(cmd.args.volume); break;
      case 'score': remember('Punkte'); safe(() => engine.adjustPlayerScore(String(cmd.args.pid), Math.round(Number(cmd.args.delta)))); break;
      case 'verdict': {
        if (!q || state.scoredQuestionIds?.includes(q.id)) break;
        reviews[q.id] = reviews[q.id] || {};
        reviews[q.id][String(cmd.args.pid)] = Object.assign({}, reviews[q.id][String(cmd.args.pid)], { [String(cmd.args.part || '')]: cmd.args.value === true });
        renderQuestion(engine.getCurrent(state)); publishRemote();
        break;
      }
      default: break;
    }
  }
  /** Status für die Fernbedienung (ohne Funktionen, klein halten) */
  function remoteStatus() {
    const current = engine.getCurrent(state);
    const q = current.question;
    const answers = q ? (state.answers?.[q.id] || {}) : {};
    const resolved = Boolean(q && state.scoredQuestionIds?.includes(q.id));
    const offset = transport === 'online' ? (Number(engine.context?.serverOffset) || 0) : 0;
    const reviewable = Boolean(q && !resolved && Quiz.needsReview?.(q) && Quiz.reviewMode?.(q) !== 'count' && !Quiz.typeDef(q.type)?.reviewPanel);
    const parts = q ? partsOf(q) : [];
    const players = App.rankPlayers(state.players || []);
    const rows = players.map(p => {
      const a = answers[p.id];
      const row = { id: p.id, name: p.name, avatar: p.avatar || '🙂', score: Math.round(Number(p.score) || 0), answered: Boolean(a) };
      if (a && q) {
        try { row.answer = String(Quiz.answerLabel(q, a.answer) ?? '').slice(0, 140); } catch (_) { row.answer = '…'; }
        if (resolved) row.points = Math.round(Number(a.awardedPoints) || 0);
        if (reviewable) row.review = parts.map(part => ({ key: part.key, label: part.label || '', value: verdictFor(q, p.id, a.answer, part.key).value }));
      }
      return row;
    });
    let solution = '', extra = '';
    if (q) { try { const s = Quiz.moderatorSolution(q, state.questionResults?.[q.id] || null); solution = String(s.text || ''); extra = String(s.extra || '').replace(/<[^>]+>/g, ' ').trim(); } catch (_) {} }
    const total = Quiz.allQuestions(state.quiz).length;
    const sb = window.SylasphereSoundboard?.status() || { enabled: false, muted: false, volume: 0 };
    return {
      v: 1, code: state.code, mode: transport, title: state.quiz?.quiz?.title || '', status: state.status,
      paused: Boolean(state.paused), pausedRemaining: state.paused?.remaining ?? null,
      step: step ? { label: step.label, disabled: Boolean(step.disabled), key: step.key, hint: step.hint || '' } : null,
      undo: undoStack.length ? undoStack[undoStack.length - 1].label : '',
      q: q ? {
        id: q.id, no: questionGlobalIndex(state) + 1, total, round: current.round?.title || '', text: String(q.text || q.question || '').slice(0, 400),
        mode: `${Quiz.TYPE_ICONS[q.type] || '•'} ${Quiz.TYPE_LABELS[q.type] || q.type}${Quiz.isPractice(q, state.quiz) ? ' · 🧪 Probe' : ''}`, practice: Quiz.isPractice(q, state.quiz), points: Quiz.pointsLabel(q), pts: Math.max(0, Math.round(Number(q.points) || 0)),
        solution: solution.slice(0, 300), extra: extra.slice(0, 300),
        started: Boolean(state.questionStartedAt), open: Boolean(state.questionOpen), resolved, buzzer: q.type === 'buzzer',
        endsAt: state.questionEndsAt ? Number(state.questionEndsAt) + offset : null, duration: Number(q.timer) || 0,
        canOpen: step?.key === 'open', canResolve: Boolean(state.questionStartedAt && !resolved && ['resolve', 'close', 'stage'].includes(step?.key)), reviewable
      } : null,
      answered: Object.keys(answers).length, players: players.length,
      rows, sound: sb
    };
  }
  function publishRemote() { if (remote && engine && state) { try { remote.publish(remoteStatus()); } catch (error) { console.warn('Fernbedienung-Status', error); } } }
  // Dialog „📱 Fernbedienung“: QR-Code + Link
  function remoteDialogHTML() {
    if (!remote) return '<p class="microcopy">Verbinde …</p>';
    const url = new URL(remote.url, location.href).href;
    const local = remote.mode === 'local';
    const qr = window.SylasphereJoin?.svg ? window.SylasphereJoin.svg(url) : '';
    return `${local ? '<div class="notice notice--warning"><strong>Lokaler Raum:</strong> Die Fernbedienung funktioniert nur in diesem Browser (z. B. im Probelauf oder in einem zweiten Fenster). Für dein Handy starte einen <b>Online-Raum</b>.</div>' : '<p class="microcopy">Mit dem Handy scannen und mit <b>demselben Moderator-Konto</b> anmelden. Spieler können die Fernbedienung nicht öffnen.</p>'}
      ${local ? '' : `<div class="remote-qr">${qr}</div>`}
      <div class="share-row"><input class="input" readonly value="${App.escapeHTML(url)}" aria-label="Link zur Fernbedienung" data-remote-url><button type="button" class="btn btn--small" data-remote-copy>⧉ Kopieren</button></div>
      <a class="btn ${local ? 'btn--primary' : 'btn--ghost'}" href="${App.escapeHTML(url)}" target="_blank" rel="noopener">${local ? '📱 Fernbedienung in neuem Fenster öffnen ↗' : 'Hier öffnen ↗'}</a>
      <p class="microcopy">Laptop und Handy bleiben synchron und lassen sich gleichzeitig bedienen. Töne vom Soundboard kommen immer hier am Laptop.</p>`;
  }
  function openRemoteDialog() {
    if (!engine || !state) return;
    syncRemote();
    const back = document.createElement('div');
    back.className = 'remote-modal'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', 'Fernbedienung');
    back.innerHTML = `<div class="remote-modal-card panel panel-pad"><div class="remote-modal-head"><h2>📱 Fernbedienung</h2><button type="button" class="icon-btn" data-remote-close aria-label="Schließen">✕</button></div><div class="remote-modal-body">${remoteDialogHTML()}</div></div>`;
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = event => { if (event.key === 'Escape') close(); };
    back.addEventListener('click', event => {
      if (event.target === back || event.target.closest('[data-remote-close]')) close();
      if (event.target.closest('[data-remote-copy]')) { const v = back.querySelector('[data-remote-url]')?.value || ''; navigator.clipboard?.writeText(v).then(() => App.toast('Link kopiert', 'success')).catch(() => back.querySelector('[data-remote-url]')?.select()); }
    });
    document.addEventListener('keydown', onKey);
    document.body.append(back);
  }
  function refreshRemoteDialog() { const body = document.querySelector('.remote-modal .remote-modal-body'); if (body) body.innerHTML = remoteDialogHTML(); }

  // ---------------------------------------------------------------- v37: Stufen-Spielmodi (Hinweis-Kaskade, Bild-Enthüllung)
  const stageHost = { publishing: '', clockKey: '', elapsed: 0, last: 0, timer: 0 };
  const isStepStages = q => Quiz.typeDef(q?.type)?.stageFlow === 'step';
  /** Das Moderator-Gerät veröffentlicht, was bei der aktuellen Stufe sichtbar ist (Hinweise bzw. verfremdetes Bild) */
  function hostStages(current) {
    const q = current?.question;
    const def = Quiz.typeDef(q?.type);
    if (!q || !def?.stageReveal || !engine?.setStageReveal || !state.questionStartedAt || state.scoredQuestionIds?.includes(q.id)) return;
    const stage = Number(state.stage) || 0;
    const key = `${q.id}:${stage}`;
    const sr = state.stageReveal;
    if ((sr && sr.qid === q.id && Number(sr.stage) === stage) || stageHost.publishing === key) return;
    stageHost.publishing = key;
    Promise.resolve(def.stageReveal(q, stage))
      .then(value => { const fresh = engine.getCurrent(state).question; if (fresh?.id === q.id && (Number(state.stage) || 0) === stage) return engine.setStageReveal(value); })
      .catch(error => App.toast(transport === 'online' ? Firebase.friendlyError(error) : error.message, 'error'))
      .finally(() => { if (stageHost.publishing === key) stageHost.publishing = ''; if (state) hostStages(engine.getCurrent(state)); });
    if (!stageHost.timer) stageHost.timer = setInterval(stageTick, 500);
  }
  /** Auto-Weiter: zählt nur, solange die Frage offen und nicht pausiert ist */
  function stageTick() {
    if (!engine || !state) return;
    const q = engine.getCurrent(state)?.question;
    const now = Date.now();
    const seconds = Number(q?.autoAdvance) || 0;
    const stages = Quiz.stagesOf(q);
    const stage = Number(state.stage) || 0;
    const key = q ? `${q.id}:${stage}` : '';
    if (key !== stageHost.clockKey) { stageHost.clockKey = key; stageHost.elapsed = 0; stageHost.last = now; }
    const running = isStepStages(q) && seconds > 0 && stages && stage < stages.length - 1 && state.status === 'playing' && state.questionOpen && !state.paused && !state.scoredQuestionIds?.includes(q.id);
    if (running) stageHost.elapsed += now - stageHost.last;
    stageHost.last = now;
    const left = running ? Math.max(0, Math.ceil(seconds - stageHost.elapsed / 1000)) : null;
    const out = document.querySelector('[data-stage-countdown]');
    if (out) out.textContent = left == null ? (state.paused ? '⏸ pausiert' : '') : `nächste Stufe in ${left} s`;
    if (running && stageHost.elapsed >= seconds * 1000 && !stepping) { stageHost.elapsed = -1e9; nextStage(); }
  }
  async function nextStage() {
    const q = engine.getCurrent(state)?.question;
    if (!q || !Quiz.stagesOf(q)) return;
    const before = Number(state.stage) || 0;
    undoStack.push({ label: `Stufe ${before + 2}`, stage: before, questionId: q.id });
    if (undoStack.length > 10) undoStack.shift();
    updateTools();
    await safe(() => engine.advanceStage());
  }

  function statusLabel(s) {
    if (s.status === 'lobby') return 'Lobby';
    if (s.status === 'finished') return 'Beendet';
    const current = engine?.getCurrent(s);
    if (!s.questionOpen && current?.question && s.scoredQuestionIds?.includes(current.question.id)) return 'Aufgelöst';
    if (!s.questionOpen && current?.question && s.questionStartedAt) return 'Antworten geschlossen';
    return s.questionOpen ? 'Frage läuft' : 'Bereit';
  }

  function questionGlobalIndex(s) {
    let n = 0; const quiz = s.quiz.quiz;
    for (let i = 0; i < s.currentRoundIndex; i++) n += quiz.rounds[i]?.questions.length || 0;
    return n + s.currentQuestionIndex;
  }

  // v31: Antwortstatus der aktuellen Frage pro Spieler (✓ geantwortet / ⏳ wartet / +P nach der Auflösung)
  function playerStatus(player) {
    if (boardActive() && state.show?.kind === 'board' && ['pick', 'wager'].includes(state.show.phase)) return player.id === (state.show.current?.by || state.show.active) ? '<span class="mod-pstatus is-wait">🎯 ist dran</span>' : (window.SylasphereShow.nextUp(state.show) === player.id ? '<span class="mod-pstatus">als Nächstes</span>' : '');
    if (state.status === 'lobby') return player.ready ? '<span class="mod-pstatus is-done">✓ bereit</span>' : '<span class="mod-pstatus is-wait">⏳ noch nicht bereit</span>';
    const current = engine.getCurrent(state);
    const q = current.question;
    if (state.status !== 'playing' || !q || !state.questionStartedAt || Quiz.gameOf(q)) return '';
    const record = state.answers[q.id]?.[player.id];
    const resolved = state.scoredQuestionIds?.includes(q.id);
    if (resolved) {
      if (!record) return '<span class="mod-pstatus is-none">— keine Antwort</span>';
      if (/^Mitgeraten/.test(String(record.scoreDetail || ''))) return `<span class="mod-pstatus is-none">👀 mitgeraten ${/hätte gestimmt/.test(record.scoreDetail) ? '✓' : '✗'}</span>`; // v34
      const pts = Math.round(Number(record.awardedPoints) || 0);
      return `<span class="mod-pstatus ${pts > 0 ? 'is-plus' : 'is-zero'}">${pts < 0 ? '−' : '+'}${Math.abs(pts)} P${Quiz.isPractice(q, state.quiz) ? ' (Probe)' : ''}</span>`;
    }
    if (q.type === 'buzzer') return record ? '<span class="mod-pstatus is-done">⚡ gebuzzert</span>' : '';
    return record ? '<span class="mod-pstatus is-done">✓ geantwortet</span>' : '<span class="mod-pstatus is-wait">⏳ wartet</span>';
  }
  // ================================================================ v34: Show-Formate (Themen-Brett, Einsatz-Finale)
  const Show = () => window.SylasphereShow;
  const ShowUI = () => window.SylasphereShowUI;
  const curRound = () => state?.quiz?.quiz?.rounds?.[state.currentRoundIndex] || null;
  const boardActive = () => Boolean(state && state.status === 'playing' && Quiz.isBoardRound(curRound()));
  const finalActive = () => Boolean(state && state.status === 'playing' && Quiz.isFinalWager(state.quiz, state.currentRoundIndex, state.currentQuestionIndex));
  const lobbyIds = () => state.players.slice().sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)).map(p => p.id);
  const presentIds = () => state.players.map(p => p.id);
  const nameOf = id => state.players.find(p => p.id === id)?.name || 'Spieler';
  let showBusy = false;
  async function writeShow(next, after) {
    if (!next || next === state.show || showBusy) return;
    showBusy = true;
    try { await engine.setShow(next); if (after) await after(); }
    catch (error) { App.toast(transport === 'online' ? Firebase.friendlyError(error) : error.message, 'error'); }
    finally { showBusy = false; }
  }
  /** Bei jedem Stand: Brett starten, Feldwahl/Einsatz der Spieler übernehmen */
  function hostShow() {
    if (showBusy || !engine?.setShow) return;
    const round = curRound();
    if (!boardActive()) return;
    const show = state.show;
    if (!show || show.kind !== 'board' || show.roundId !== round.id) {
      const prev = show?.kind === 'board' ? show : null;
      writeShow(Show().startBoard(round, state.currentRoundIndex, lobbyIds(), { startIndex: prev ? Show().nextStartIndex(prev, lobbyIds()) : 0 }));
      return;
    }
    const key = Show().pickKey(show);
    if (show.phase === 'pick') {
      const p = state.players.find(x => x.id === show.active);
      if (!p) { writeShow(Show().skipTurn(show, round, presentIds())); return; } // Spieler weg → weiter
      if (p.pick?.key === key && p.pick.qid) applyPick(p.pick.qid, false);
    } else if (show.phase === 'wager') {
      const p = state.players.find(x => x.id === show.current?.by);
      if (p?.pick?.key === key && p.pick.stake != null) writeShow(Show().setStake(show, round, p.id, p.pick.stake, p.score));
    }
  }
  function applyPick(qid, force) {
    const round = curRound();
    const next = Show().pick(state.show, round, state.show.active, qid, { force });
    if (next === state.show) return;
    const qi = round.questions.findIndex(q => q.id === qid);
    writeShow(next, () => engine.goTo(state.currentRoundIndex, qi));
  }
  function skipBoardTurn() {
    const show = state.show;
    if (!show || !['pick', 'wager'].includes(show.phase)) { App.toast('Überspringen geht, solange jemand ein Feld wählt.', 'info'); return; }
    if (!confirm(`${nameOf(show.current?.by || show.active)} überspringen? Das Feld bleibt frei.`)) return;
    writeShow(Show().skipTurn(show, curRound(), presentIds()));
  }
  async function boardNext() {
    const q = engine.getCurrent(state).question;
    const result = state.questionResults?.[q?.id]?.board || null;
    await writeShow(Show().finishCell(state.show, curRound(), result, presentIds()));
  }
  async function boardShared() {
    const round = curRound();
    const next = Show().openShared(state.show, round);
    if (next === state.show) return;
    const qi = round.questions.findIndex(q => q.id === next.current?.qid);
    await writeShow(next, () => (qi >= 0 ? engine.goTo(state.currentRoundIndex, qi) : null));
  }
  const judgeFor = (q, options) => (pid, answer) => Quiz.judge(q, answer, { result: options.verdicts ? { verdicts: options.verdicts } : null, playerId: pid });
  async function resolveWithShow(q) {
    const options = resolveOptions();
    const show = state.show;
    const answers = state.answers[q.id] || {};
    if (boardActive() && show?.kind === 'board' && show.current?.qid === q.id) {
      const round = curRound();
      const sc = Show().scoreCell(show, round, state.players, answers, judgeFor(q, options), 1);
      return engine.resolveQuestion(Object.assign({}, options, { override: sc.scores, extraResult: sc.result }));
    }
    if (finalActive() && show?.kind === 'final' && show.qid === q.id) {
      const fin = Show().scoreFinal(state.players, answers, show.stakes, judgeFor(q, options), a => Quiz.answerLabel(q, a));
      await engine.resolveQuestion(Object.assign({}, options, { override: fin.scores, extraResult: { final: fin.rows } }));
      return engine.setShow(Object.assign({}, show, { phase: 'reveal', rows: fin.rows, index: 0 }));
    }
    return engine.resolveQuestion(options);
  }
  async function openFinalWager() {
    const q = engine.getCurrent(state).question;
    await engine.setShow(Show().startFinal(q.id));
    await engine.openWager(Show().wagerId(q.id));
  }
  async function closeFinalWager() {
    const q = engine.getCurrent(state).question;
    const stakes = Show().collectStakes(state.players, state.answers[Show().wagerId(q.id)] || {});
    await engine.setShow(Object.assign({}, state.show, { phase: 'ready', stakes }));
    await engine.closeWager(q.id);
  }
  /** Nach der Auflösung: „Hätten es auch gewusst“ bzw. Finale Spieler für Spieler */
  function augmentShowResult(current) {
    const q = current.question;
    if (!q || !state.scoredQuestionIds?.includes(q.id) || !window.SylasphereShowUI) return;
    const r = state.questionResults?.[q.id] || {};
    let html = '';
    if (r.board) html = ShowUI().alsoRightHTML(r.board, state.players);
    if (state.show?.kind === 'final' && state.show.qid === q.id && state.show.phase === 'reveal') html = ShowUI().finalRevealHTML(state.show.rows, Number(state.show.index) || 0, state.players);
    if (html) els['answer-status'].insertAdjacentHTML('afterbegin', html);
  }
  /** Eigener „nächster Schritt“ für Brett und Finale (sonst null → normaler Ablauf) */
  function showStep(current) {
    const q = current.question;
    const small = { prev: { disabled: true }, skip: { disabled: true }, finish: { disabled: false } };
    if (boardActive()) {
      const show = state.show;
      if (!show || show.kind !== 'board') return Object.assign({ key: 'wait', label: '⏳ Brett wird vorbereitet …', disabled: true, hint: '' }, small);
      const started = Boolean(state.questionStartedAt), resolved = Boolean(q && state.scoredQuestionIds?.includes(q.id));
      const onCell = q && show.current?.qid === q.id;
      if (show.phase === 'pick') return Object.assign({}, small, { key: 'wait', label: `⏳ ${nameOf(show.active)} wählt …`, disabled: true, hint: 'Oder im Brett ein Feld anklicken', skip: { disabled: false } });
      if (show.phase === 'wager') return Object.assign({}, small, { key: 'wait', label: `💎 ${nameOf(show.current?.by)} setzt …`, disabled: true, hint: 'Oder den Einsatz unten eintragen', skip: { disabled: false } });
      if (show.phase === 'shared') return Object.assign({}, small, { key: 'board-shared', label: `▶ Feld für alle öffnen (${Show().freeCells(show, curRound()).length} übrig)`, disabled: false, hint: 'Die letzten Felder spielen alle mit' });
      if (show.phase === 'done') return Object.assign({}, small, { key: 'board-end', label: state.currentRoundIndex >= state.quiz.quiz.rounds.length - 1 ? '🏁 Zur Siegerehrung' : '➜ Nächste Runde', disabled: false, hint: 'Alle Felder sind gespielt' });
      if (onCell && resolved) return Object.assign({}, small, { key: 'board-next', label: '▦ Zurück zum Brett', disabled: false, hint: '' });
      if (onCell && !started) return Object.assign({}, small, { key: 'open', label: '❓ Frage öffnen', disabled: false, hint: show.current?.shared ? 'Alle spielen mit' : `${nameOf(show.current?.by)} antwortet` });
      if (!onCell) return Object.assign({ key: 'wait', label: '⏳ …', disabled: true, hint: '' }, small);
      return null; // Frage läuft: normal schließen/auflösen
    }
    if (finalActive()) {
      const show = state.show?.kind === 'final' && state.show.qid === q?.id ? state.show : null;
      const resolved = Boolean(q && state.scoredQuestionIds?.includes(q.id));
      if (!show && !state.questionStartedAt) return { key: 'wager-open', label: '💰 Einsätze einsammeln', disabled: false, hint: 'Einsatz-Finale: jeder setzt geheim' };
      if (show?.phase === 'wager') {
        const n = Object.keys(state.answers[Show().wagerId(q.id)] || {}).length;
        return { key: 'wager-close', label: `⏹ Einsätze schließen (${n}/${state.players.length})`, disabled: false, hint: 'Wer nichts setzt, setzt 0' };
      }
      if (resolved && show?.phase === 'reveal') {
        const rows = Array.isArray(show.rows) ? show.rows : Object.values(show.rows || {});
        const i = Number(show.index) || 0;
        if (i < rows.length - 1) return { key: 'final-next', label: `▶ Nächster Spieler (${i + 2}/${rows.length})`, disabled: false, hint: 'Auflösung vom Letzten zum Ersten' };
        return { key: 'finish', label: '🏁 Zur Siegerehrung', disabled: false, hint: '' };
      }
    }
    return null;
  }
  /** v35: Lobby – Link „Spielmodi ansehen“ (nur die Spielmodi dieses Quiz) */
  function modesLink() {
    const ids = window.SylasphereModes?.inQuiz(state.quiz) || [];
    if (!ids.length) return '';
    const all = ids.map(id => window.SylasphereModes.get(id)).filter(Boolean).map(m => `${m.icon} ${m.label}`);
    const labels = all.slice(0, 5).join(' · ') + (all.length > 5 ? ` · +${all.length - 5} weitere` : ''); // v46: höchstens 5
    return `<p class="lobby-modes"><a class="btn btn--small" href="./spielmodi.html?nur=${encodeURIComponent(ids.join(','))}" target="_blank" rel="noopener">🎲 Spielmodi ansehen</a><span class="microcopy">Heute: ${App.escapeHTML(labels)}</span></p>`;
  }
  /** v35: Kommt ein Spielmodus zum ersten Mal dran, erklären Beamer und Handys ihn kurz – hier der Hinweis + Tipps für den Moderator */
  let modeNoticeOpen = false; // aufgeklappt lassen, auch wenn neu gezeichnet wird
  document.addEventListener('toggle', event => { if (event.target.matches?.('.mode-notice > details')) modeNoticeOpen = event.target.open; }, true);
  function modeNoticeHTML(current) {
    const Modes = window.SylasphereModes;
    const id = Modes && !state.questionStartedAt ? Modes.target(state, current) : '';
    if (!id || !Modes.isNew(state, id)) return '';
    const mode = Modes.get(id);
    const lead = Modes.enabled(state) ? 'Beamer und Handys erklären kurz, wie es geht (Leertaste am Beamer blendet aus).' : '„Spielmodi erklären“ ist in diesem Quiz aus – ggf. kurz selbst erklären.';
    return `<div class="notice mode-notice"><span>🆕 <b>Neu: ${App.escapeHTML(mode.icon)} ${App.escapeHTML(mode.label)}</b> – ${lead}</span><details${modeNoticeOpen ? ' open' : ''}><summary>So geht's + Tipps für dich</summary>${Modes.detailHTML(id, { open: true })}</details></div>`;
  }
  /** Moderator-Mitte für Brett und Finale; true = gezeichnet */
  function renderShowPanel(current) {
    const area = els['question-area'];
    const q = current.question;
    if (boardActive()) {
      const show = state.show;
      const round = curRound();
      if (!show || show.kind !== 'board') { area.innerHTML = '<div class="empty-state">Brett wird vorbereitet …</div>'; els['answer-status'].innerHTML = ''; return true; }
      const onCell = q && show.current?.qid === q.id;
      if (onCell && state.questionStartedAt) return false; // Frage läuft → normale Ansicht
      const key = JSON.stringify(['board', show.seq, show.phase, state.players.map(p => [p.id, p.name, p.avatar])]);
      if (area.dataset.key !== key) {
        area.dataset.key = key; area.dataset.presentKey = '';
        area.innerHTML = `<div class="show-mod">${ShowUI().turnHTML(show, state.players)}${show.phase === 'play' || show.phase === 'wager' ? ShowUI().zoomHTML(round, show, state.players) : ''}${ShowUI().boardHTML(round, show, { players: state.players, clickable: show.phase === 'pick', showDoubles: true, compact: true })}</div>`;
        area.querySelectorAll('[data-qid]').forEach(btn => btn.addEventListener('click', () => { if (confirm(`Dieses Feld für ${nameOf(state.show.active)} wählen?`)) applyPick(btn.dataset.qid, true); }));
      }
      const max = show.phase === 'wager' ? Show().maxDoubleStake(state.players.find(p => p.id === show.current?.by)?.score, round) : 0;
      els['answer-status'].innerHTML = modeNoticeHTML(current) + (show.phase === 'pick' ? '<p class="microcopy">Nur du siehst 💎 (Doppel-Feld). Ein Feld anklicken = für den Spieler wählen.</p>'
        : show.phase === 'wager' ? `<div class="notice show-mod-stake"><span>💎 Einsatz für ${App.escapeHTML(nameOf(show.current?.by))} (0 – ${max} P):</span><input class="input" type="number" min="0" max="${max}" step="10" data-stake value="${Math.min(max, 100)}"><button type="button" class="btn btn--small" data-stake-set>Übernehmen</button></div>`
        : show.phase === 'play' ? `<div class="notice">${show.current?.shared ? '👥 Alle spielen dieses Feld mit.' : `${App.escapeHTML(nameOf(show.current?.by))} antwortet${round.board.othersGuess ? ', die anderen raten ohne Punkte mit' : ''}.`} Leertaste: Frage öffnen.</div>${moderatorSolution(q, null, true)}`
        : show.phase === 'shared' ? '<div class="notice">👥 Die restlichen Felder reichen nicht mehr für eine ganze Runde – alle spielen sie gemeinsam (normale Wertung).</div>'
        : '<div class="notice notice--success">✓ Alle Felder gespielt.</div>');
      els['answer-status'].querySelector('[data-stake-set]')?.addEventListener('click', () => {
        const value = Number(els['answer-status'].querySelector('[data-stake]').value);
        writeShow(Show().setStake(state.show, round, state.show.current.by, value, state.players.find(p => p.id === state.show.current.by)?.score, { force: true }));
      });
      return true;
    }
    if (finalActive() && !state.questionStartedAt) {
      const show = state.show?.kind === 'final' && state.show.qid === q.id ? state.show : null;
      const wagers = state.answers[Show().wagerId(q.id)] || {};
      area.dataset.key = ''; area.dataset.presentKey = '';
      const rows = state.players.map(p => {
        const stake = show?.stakes?.[p.id] ?? wagers[p.id]?.answer?.stake;
        return `<div class="show-wager-row"><span>${App.escapeHTML(App.avatar(p.avatar))} ${App.escapeHTML(p.name)}</span><span>${App.formatPoints(p.score)}</span><b>${stake != null ? `${Math.round(stake)} P` : '⏳'}</b></div>`;
      }).join('');
      area.innerHTML = `<div class="round-intro moderator-intro"><span class="eyebrow">💰 Einsatz-Finale</span><h2>${App.escapeHTML(q.category || 'Finale')}</h2><p>${show ? (show.phase === 'wager' ? 'Die Spieler setzen gerade geheim.' : 'Einsätze sind geschlossen – Frage öffnen.') : 'Zuerst setzt jeder geheim 0 bis alle eigenen Punkte (bei 0 oder weniger bis 100).'}</p></div>`;
      els['answer-status'].innerHTML = `${modeNoticeHTML(current)}<div class="show-wagers"><span class="eyebrow">Einsätze (nur du siehst die Beträge)</span>${rows}</div>${moderatorSolution(q, null, true)}`;
      return true;
    }
    return false;
  }

  // v33: Online-Punkt – online über Firebase-Anwesenheit, lokal über regelmäßige Meldungen der Spieler-Tabs
  function isOnline(p) {
    if (transport === 'online') return p.active !== false;
    return p.seenAt ? Date.now() - Number(p.seenAt) < 30000 : p.active !== false;
  }
  function renamePlayer(id) {
    const player = state.players.find(p => p.id === id);
    if (!player) return;
    const name = prompt(`Neuer Name für ${player.name}:`, player.name);
    if (name == null || !name.trim() || name.trim() === player.name) return;
    safe(() => engine.renamePlayer(id, name.trim()));
  }
  function removePlayer(id) {
    const player = state.players.find(p => p.id === id);
    if (!player || !confirm(`${player.name} aus dem Raum entfernen? Punkte und Antworten dieses Spielers werden gelöscht.`)) return;
    expandedPlayer = '';
    safe(() => engine.removePlayer(id));
  }
  // v33: Rückgängig – Punktestand vor der letzten Wertung/Punkteänderung (bis zu 10 Schritte)
  const undoStack = [];
  function remember(label, unresolve = '') {
    if (!engine?.scoreSnapshot) return;
    undoStack.push({ label, unresolve, snapshot: engine.scoreSnapshot(), questionId: engine.getCurrent(state).question?.id || '', show: state.show ? JSON.parse(JSON.stringify(state.show)) : null });
    if (undoStack.length > 10) undoStack.shift();
    updateTools();
  }
  async function undo() {
    const entry = undoStack.pop();
    updateTools();
    if (!entry) return;
    if (entry.stage != null) { // v37: „Nächste Stufe“ zurücknehmen
      if (engine.getCurrent(state).question?.id === entry.questionId && engine.setStage) { await safe(() => engine.setStage(entry.stage)); App.toast(`Zurück zu Stufe ${entry.stage + 1}.`, 'success'); }
      return;
    }
    const current = engine.getCurrent(state).question?.id || '';
    const unresolve = entry.unresolve && entry.unresolve === current ? entry.unresolve : '';
    await safe(() => engine.restoreScores(entry.snapshot, { unresolve }));
    if (entry.show !== undefined && engine.setShow) await safe(() => engine.setShow(entry.show)); // v34: Brett-/Finale-Stand mit zurück
    App.toast(unresolve ? 'Auflösung zurückgenommen – Punkte wie vorher.' : 'Punkteänderung zurückgenommen.', 'success');
  }
  function togglePause() {
    if (!engine?.pause || state?.status !== 'playing') return;
    safe(() => (state.paused ? engine.resume() : engine.pause()));
  }
  function updateTools() {
    if (!els['mod-tools'] || !state) return;
    els['mod-tools'].hidden = state.status !== 'playing';
    els['btn-undo'].disabled = !undoStack.length;
    els['btn-undo'].title = undoStack.length ? `Rückgängig: ${undoStack[undoStack.length - 1].label}` : 'Nichts zum Rückgängigmachen';
    els['btn-pause'].textContent = state.paused ? '▶ Weiter' : '⏸ Pause';
    els['btn-pause'].classList.toggle('btn--primary', Boolean(state.paused));
    document.body.classList.toggle('is-paused', Boolean(state.paused));
    const add = document.getElementById('btn-addtime'); if (add) add.disabled = !state.questionOpen || (!state.questionEndsAt && !(state.paused && state.paused.remaining != null)); // v57
  }
  function readyHint() {
    if (state.status !== 'lobby' || !state.players.length) return '';
    const missing = state.players.filter(p => !p.ready);
    if (!missing.length) return `✓ Alle ${state.players.length} sind bereit`;
    return `${state.players.length - missing.length} von ${state.players.length} bereit · es fehlt: ${missing.map(p => p.name).join(', ')}`;
  }

  function renderPlayers() {
    const lobby = state.status === 'lobby'; // v45: vor dem Start keine Platzierungen (alle hätten „1“)
    const players = lobby ? state.players.map(p => Object.assign({}, p, { place: '' })) : App.rankPlayers(state.players);
    App.setText(els['player-count'], String(players.length));
    if (!players.length) { els['players-list'].innerHTML = '<div class="empty-state compact">Noch keine Spieler beigetreten.</div>'; return; }
    if (expandedPlayer && !players.some(p => p.id === expandedPlayer)) expandedPlayer = '';
    els['players-list'].innerHTML = players.map(p => {
      const open = p.id === expandedPlayer;
      return `
      <div class="player-row${open ? ' is-open' : ''}" data-player="${App.escapeHTML(p.id)}" data-morph="p-${App.escapeHTML(p.id)}" role="button" tabindex="0" aria-expanded="${open}" title="Antippen: Punkte ändern">
        <div class="player-rank"${lobby ? ' aria-hidden="true"' : ''}>${p.place}</div><div class="avatar mod-avatar">${App.escapeHTML(App.avatar(p.avatar))}<i class="mod-dot ${isOnline(p) ? 'is-on' : 'is-off'}" title="${isOnline(p) ? 'online' : 'nicht verbunden'}"></i></div>
        <div class="player-name"><strong>${App.escapeHTML(p.name)}${window.SylasphereProgress?.badge(p) || ''}</strong><span>${App.formatPoints(p.score)}${isOnline(p) ? '' : ' · nicht verbunden'}</span>${playerStatus(p)}</div>
        ${open ? `<div class="score-controls score-controls--precise" aria-label="Punkte von ${App.escapeHTML(p.name)} anpassen">
          <button type="button" class="score-step" data-delta="-10" title="10 Punkte abziehen">−10</button>
          <button type="button" class="score-step score-step--one" data-delta="-1" title="1 Punkt abziehen">−1</button>
          <input class="score-input" type="number" step="1" value="${Math.round(Number(p.score) || 0)}" inputmode="numeric" aria-label="Punktestand von ${App.escapeHTML(p.name)} direkt setzen" title="Punktestand direkt eingeben">
          <button type="button" class="score-step score-step--one" data-delta="1" title="1 Punkt addieren">+1</button>
          <button type="button" class="score-step" data-delta="10" title="10 Punkte addieren">+10</button>
        </div><div class="mod-player-tools"><button type="button" class="btn btn--small btn--ghost" data-rename>✎ Umbenennen</button><button type="button" class="btn btn--small btn--danger" data-remove>✕ Entfernen</button></div>` : ''}
      </div>`;
    }).join('');
    els['players-list'].querySelectorAll('.player-row').forEach(row => {
      row.addEventListener('keydown', event => { if ((event.key === 'Enter' || event.key === ' ') && event.target === row) { event.preventDefault(); event.stopPropagation(); row.click(); } });
      row.querySelectorAll('.score-step').forEach(button => button.addEventListener('click', () => { remember('Punkte'); safe(() => engine.adjustPlayerScore(row.dataset.player, Number(button.dataset.delta))); }));
      row.querySelector('[data-rename]')?.addEventListener('click', event => { event.stopPropagation(); renamePlayer(row.dataset.player); });
      row.querySelector('[data-remove]')?.addEventListener('click', event => { event.stopPropagation(); removePlayer(row.dataset.player); });
      const input = row.querySelector('.score-input');
      if (!input) return;
      const applyExactScore = () => {
        const value = Number(input.value);
        if (!Number.isFinite(value)) { render(state); return; }
        remember('Punkte'); safe(() => engine.setPlayerScore(row.dataset.player, Math.round(value)));
      };
      input.addEventListener('change', applyExactScore);
      input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); input.blur(); } });
      input.addEventListener('focus', () => input.select());
    });
  }

  // v31: Kopfzeile der Frage mit Timer-Ring (nur während einer Frage)
  let lastUndoQuestion = '';
  function renderQbar(current, index, total) {
    const bar = els['mod-qbar'];
    if (!bar) return;
    const show = state.status === 'playing' && Boolean(current.question);
    bar.hidden = !show;
    if (!show) return;
    const board = boardActive() && state.show?.kind === 'board' ? state.show : null; // v34
    const onCell = board && board.current?.qid === current.question.id;
    App.setText(els['mod-qbar-label'], board ? ShowUI().progressText(current.round, board) : `${current.round?.title || ''} · Frage ${index + 1} / ${total}${Quiz.isPractice(current.question, state.quiz) ? ' · 🧪 Probefrage – zählt nicht' : ''}`); // v65: Probefragen zählen im Zähler mit
    const answers = Object.keys(state.answers[current.question.id] || {}).length;
    const text = board && !onCell ? (board.phase === 'done' ? '✓ Alle Felder gespielt' : board.phase === 'shared' ? '👥 Restliche Felder für alle' : `🎯 ${nameOf(board.active)} wählt ein Feld`)
      : !state.questionStartedAt ? `${Quiz.topic(current.question.category).icon} ${current.question.category || 'Ohne Thema'} · ${Quiz.TYPE_LABELS[current.question.type] || ''}${onCell ? ` · Feld ${board.current.value}${board.current.double ? ' 💎' : ''}` : ''}`
      : Quiz.gameOf(current.question) ? (Quiz.TYPE_LABELS[current.question.type] || 'Spiel')
      : `${answers} von ${state.players.length} haben ${current.question.type === 'buzzer' ? 'gebuzzert' : 'geantwortet'}`;
    App.setText(els['mod-qbar-count'], state.paused ? '⏸ Pause – Timer angehalten, Beamer zeigt die Rangliste' : text);
    // Rückgängig gilt nur für die aktuelle Frage
    if (lastUndoQuestion !== current.question.id) { lastUndoQuestion = current.question.id; undoStack.length = 0; updateTools(); }
  }

  function renderQuestion(current) {
    if (state.status === 'lobby' && window.SylasphereJoin) {
      // Lobby: großer QR-Code, falls der Moderator-Bildschirm gezeigt wird
      const key = `lobby|${state.code}|${transport}`;
      if (els['question-area'].dataset.key !== key) { els['question-area'].dataset.key = key; els['question-area'].innerHTML = `<div class="lobby-join">${window.SylasphereJoin.joinCard(state.code, transport, { size: 'large' })}${modesLink()}</div>`; }
      els['answer-status'].innerHTML = `<div class="notice">${state.players.length ? `${state.players.length} Spieler in der Lobby. Starte das Spiel, wenn alle da sind.` : 'Noch keine Spieler – QR-Code scannen oder Link teilen.'}</div>`;
      return;
    }
    els['question-area'].dataset.key = '';
    if (state.status === 'finished') {
      els['question-area'].innerHTML = finalPodium(App.rankPlayers(state.players)); els['answer-status'].innerHTML = resultsNotice(); return;
    }
    if (!current.question) { els['question-area'].innerHTML = '<div class="empty-state">Keine Frage verfügbar.</div>'; return; }
    if (standingsInfo().shown) { // v45: Zwischenstand wie auf dem Beamer (kompakt)
      const view = Standings().view(state);
      const html = Standings().beamerHTML(view, { compact: true });
      if (els['question-area'].dataset.standings !== html) { els['question-area'].dataset.standings = html; els['question-area'].innerHTML = html; Standings().animate(els['question-area']); }
      els['answer-status'].innerHTML = `<div class="notice">Alle sehen jetzt den Zwischenstand. Weiter mit der Leertaste${view.nextTitle ? ` → <b>${App.escapeHTML(view.nextTitle)}</b>` : ''}.</div>`;
      return;
    }
    delete els['question-area'].dataset.standings;
    if (renderShowPanel(current)) return; // v34: Brett / Einsatz-Finale
    if (!state.questionStartedAt) {
      els['question-area'].innerHTML = `<div class="round-intro moderator-intro"><span class="eyebrow">${App.escapeHTML(current.round?.title || 'Nächste Runde')}</span><div class="round-intro-icon">${Quiz.topic(current.question.category).icon}</div><h2>${App.escapeHTML(current.question.category || 'Ohne Thema')}</h2><p>${Quiz.TYPE_ICONS[current.question.type] || '•'} ${Quiz.TYPE_LABELS[current.question.type] || current.question.type} · ${App.escapeHTML(Quiz.pointsLabel(current.question))}${current.question.type === 'buzzer' ? ' · ohne Zeitlimit' : ` · ${current.question.timer || 0}s`}</p>${Quiz.isPractice(current.question, state.quiz) ? '<p><span class="mod-practice">🧪 Probefrage – zählt nicht</span></p>' : ''}</div>`;
      els['answer-status'].innerHTML = `${modeNoticeHTML(current)}<div class="notice">Die Frage wird den Spielern erst beim Öffnen angezeigt.</div>${moderatorSolution(current.question, null, true)}`; return;
    }

    const questionResult = state.questionResults?.[current.question.id] || null;
    const resolved = state.scoredQuestionIds?.includes(current.question.id);
    const pendingReveal = !state.questionOpen && state.questionStartedAt && !resolved;
    if (Quiz.gameOf(current.question)) { renderDuel(current.question, resolved, questionResult); return; }
    if (Renderers.hasPresent(current.question)) {
      // v32: Präsentations-Ansicht wie auf dem Beamer (keine leeren Eingabefelder); nur bei echten Änderungen neu zeichnen
      const liveAnswers = state.answers[current.question.id] || {};
      const live = Renderers.presentLive(current.question) ? Object.entries(liveAnswers).map(([id, r]) => `${id}:${r?.answer?.stage ?? ''}`).sort().join(',') : '';
      const key = JSON.stringify([current.question.id, resolved, questionResult ?? null, live, state.players.length]);
      const area = els['question-area'];
      if (area.dataset.presentKey === key && area.querySelector('.question-shell')) Quiz.typeDef(current.question.type)?.update?.(current.question, area, { readOnly: true, reveal: resolved, result: questionResult, stage: state.stage, stageReveal: state.stageReveal || null, players: state.players, answers: liveAnswers });
      else { Renderers.renderPresent(current.question, area, { reveal: resolved, result: questionResult, stage: state.stage, stageReveal: state.stageReveal || null, players: state.players, answers: liveAnswers, role: 'moderator' }); area.dataset.presentKey = key; }
    } else { els['question-area'].dataset.presentKey = ''; Renderers.renderModerator(current.question, els['question-area'], { readOnly: true, reveal: resolved, result: questionResult, stage: state.stage }); }
    window.SylasphereMedia?.sync(state.media, current.question); // Ton auch auf dem Moderator-Gerät (abschaltbar)
    const answers = state.answers[current.question.id] || {};
    const submitted = Object.keys(answers).length; const total = state.players.length;
    const correct = resolved ? Quiz.correctAnswerText(current.question, questionResult) : '';
    const label = Quiz.solutionLabel(current.question);

    if (current.question.type === 'buzzer') {
      const buzzer = questionResult && questionResult.kind === 'buzzer' ? questionResult : { status: state.questionOpen ? 'open' : 'idle', eliminatedIds: [] };
      const eligible = Math.max(0, total - (buzzer.eliminatedIds || []).length);
      const contender = buzzer.contenderName || findPlayerName(buzzer.contenderId);
      let html = `<div class="response-meter"><div><strong>${submitted}/${total}</strong><span>Buzzer-Versuche</span></div><div class="meter"><span style="width:${total ? Math.round(submitted / total * 100) : 0}%"></span></div></div>`;
      html += `<div class="stat-cards"><div><span>Status</span><strong>${buzzer.status === 'locked' ? 'Prüfung läuft' : buzzer.status === 'resolved' ? 'Aufgelöst' : buzzer.status === 'exhausted' ? 'Kein Spieler frei' : state.questionOpen ? 'Buzzer offen' : 'Geschlossen'}</strong></div><div><span>Verbleibend</span><strong>${eligible}</strong></div></div>`;
      if (buzzer.contenderId) html += `<div class="reveal-box"><span>Schnellster Spieler</span><strong>${App.escapeHTML(contender || 'Spieler')}</strong>${buzzer.mode === 'text' && buzzer.contenderAnswer ? `<small>${App.escapeHTML(String(buzzer.contenderAnswer))}</small>` : '<small>Antwort erfolgt mündlich</small>'}</div>`;
      if ((buzzer.eliminatedIds || []).length) {
        const blocked = (buzzer.eliminatedIds || []).map(findPlayerName).filter(Boolean).map(name => `<span class="chip">${App.escapeHTML(name)}</span>`).join('');
        if (blocked) html += `<div class="chip-row" style="margin-top:12px">${blocked}</div>`;
      }
      if (!resolved) html += moderatorSolution(current.question, questionResult);
      if (!resolved) html += `<div class="buzzer-admin-actions"><button type="button" class="btn btn--reveal" data-buzzer-action="resolve">${buzzer.contenderId ? '✅ Richtig werten & auflösen' : 'Ohne Gewinner auflösen'}</button><button type="button" class="btn" data-buzzer-action="wrong" ${buzzer.contenderId ? '' : 'disabled'}>❌ Falsch · Spieler sperren & neu freigeben</button></div>`;
      if (resolved && correct) html += `<div class="reveal-box"><span>${label}</span><strong>${App.escapeHTML(correct)}</strong></div>`;
      if (resolved) html += answerRows(current.question, answers);
      els['answer-status'].innerHTML = html;
      els['answer-status'].querySelector('[data-buzzer-action="resolve"]')?.addEventListener('click', () => { remember('Buzzer-Auflösung'); safe(() => engine.resolveQuestion()); });
      els['answer-status'].querySelector('[data-buzzer-action="wrong"]')?.addEventListener('click', () => safe(() => engine.markBuzzerIncorrect()));
      return;
    }

    const hold = pendingReveal ? '<div class="notice notice--warning reveal-hold"><strong>Antwortphase beendet.</strong><span>Die Lösung ist für die Spieler noch verborgen. Klicke auf „✓ Auflösen“ (Leertaste), wenn du bereit bist.</span></div>' : '';
    const review = Quiz.needsReview(current.question) && !resolved ? reviewPanel(current.question, answers) : '';
    const songControl = stagePanel(current.question, resolved);
    els['answer-status'].innerHTML = `${songControl}<div class="response-meter"><div><strong>${submitted}/${total}</strong><span>Antworten</span></div><div class="meter"><span style="width:${total ? Math.round(submitted / total * 100) : 0}%"></span></div></div>${hold}${review}${correct ? `<div class="reveal-box"><span>${label}</span><strong>${App.escapeHTML(correct)}</strong></div>` : moderatorSolution(current.question, questionResult)}${resolved ? answerRows(current.question, answers) : ''}`;
  }

  // ---------------------------------------------------------------- Zeitduell (v22)
  function duelGame() { return Quiz.gameOf(engine?.getCurrent(state)?.question); }
  /** Neuen Spielstand schreiben – nie zwei Schreibvorgänge gleichzeitig */
  async function applyDuel(next) {
    if (!next || next === state?.game || duel.busy) return;
    duel.busy = true;
    duel.writtenSeq = Number(next.seq) || 0;
    try { await engine.setGame(next); }
    catch (error) { App.toast(error.message, 'error'); }
    finally { duel.busy = false; }
  }
  function duelAction(action, attempt = 0) {
    const current = engine?.getCurrent(state);
    const Game = Quiz.gameOf(current?.question);
    if (!Game || !state) return;
    // Schreibt das Gerät gerade (oder ist der eigene Stand noch nicht zurück)? Kurz warten, damit kein Klick verloren geht.
    if (duel.busy || (state.game && (Number(state.game.seq) || 0) < duel.writtenSeq)) {
      if (attempt < 25) setTimeout(() => duelAction(action, attempt + 1), 80);
      return;
    }
    const now = Date.now();
    const q = current.question;
    if (action === 'start') {
      const ids = state.players.filter(p => p.active !== false).map(p => p.id);
      if (!ids.length) return App.toast('Es ist noch kein Spieler im Raum.', 'error');
      return applyDuel(Game.start(q, ids, now));
    }
    if (!state.game) return;
    // Spiele mit eigenem Panel (Einordnen): Knöpfe gehen direkt an das Spiel-Modul
    if (Game.host) {
      if (action === 'stop' && !confirm('Spiel jetzt beenden? Die Punkte ergeben sich aus den bisher richtig eingeordneten Karten.')) return;
      return applyDuel(Game.act(state.game, q, action, now));
    }
    if (action === 'correct') return applyDuel(Game.correct(state.game, q, now));
    if (action === 'pass') return applyDuel(Game.pass(state.game, q, now));
    if (action === 'pause') return applyDuel(Game.pause(state.game, now));
    if (action === 'resume') return applyDuel(Game.resume(state.game, now));
    if (action === 'stop') {
      if (!confirm('Duell jetzt beenden? Die Platzierung ergibt sich aus der aktuellen Restzeit.')) return;
      const g = Game.normalize(state.game);
      g.phase = 'done'; g.active = ''; g.runningSince = null; g.reveal = null; g.endReason = 'stopped'; g.seq = (g.seq || 0) + 1;
      if (state.game.phase === 'play' && state.game.runningSince) g.clocks[state.game.active] = Game.remaining(state.game, state.game.active, now);
      return applyDuel(g);
    }
  }
  // Uhr-Schleife: prüft Zeitablauf und Ende der Lösungsanzeige
  function duelTick() {
    const current = engine?.getCurrent(state);
    const Game = Quiz.gameOf(current?.question);
    if (!Game || !state?.game || duel.busy) return;
    if ((Number(state.game.seq) || 0) < duel.writtenSeq) return; // eigener Stand noch nicht zurückgekommen
    if (Game.isOver ? Game.isOver(state.game) : state.game.phase === 'done') {
      if (state.questionOpen) { duel.busy = true; Promise.resolve(engine.lockQuestion()).catch(() => {}).finally(() => { duel.busy = false; }); }
      return;
    }
    const next = Game.tick(state.game, current.question, Date.now());
    if (next !== state.game) applyDuel(next);
  }
  // Getippte Antworten (Modus „Tippen“) automatisch prüfen
  function duelCheckGuesses(q) {
    const Game = Quiz.gameOf(q);
    const game = state.game;
    if (!Game || !game || game.phase !== 'play' || duel.busy) return;
    const record = state.answers[q.id]?.[game.active];
    const answer = record?.answer;
    // Einordnen: Zug des aktiven Spielers (Karte + Stelle) prüft das Spiel-Modul
    // v42: Spiele können mehrere Spieler gleichzeitig zulassen (inputFrom), z. B. „Knapp daneben – alle gleichzeitig“
    if (Game.host) {
      const from = Game.inputFrom ? Game.inputFrom(game, q) : [game.active];
      for (const pid of from) {
        const a = state.answers[q.id]?.[pid]?.answer;
        if (!a || typeof a !== 'object') continue;
        const key = `${pid}|${a.turn}|${a.round ?? ''}|${a.item ?? ''}|${a.slot ?? ''}|${a.index ?? ''}|${a.text ?? ''}`;
        if (duel.processed.has(key)) continue;
        duel.processed.add(key);
        applyDuel(Game.input(game, q, pid, a, Date.now()));
        return; // ein Zug pro Durchlauf – der nächste kommt mit dem neuen Stand
      }
      return;
    }
    if (!answer || typeof answer !== 'object' || Number(answer.pos) !== Number(game.pos)) return;
    // v24: Spieler hat selbst gepasst (in beiden Modi erlaubt)
    if (answer.pass) {
      const key = `${game.active}|${answer.pos}|pass`;
      if (duel.processed.has(key)) return;
      duel.processed.add(key);
      applyDuel(Game.pass(game, q, Date.now()));
      return;
    }
    if (q.answerMode !== 'typed') return;
    const key = `${game.active}|${answer.pos}|${record.submittedAt}|${answer.text}`;
    if (duel.processed.has(key)) return;
    duel.processed.add(key);
    applyDuel(Game.guess(game, q, game.active, answer.text, Date.now()));
  }
  function renderDuel(q, resolved, result) {
    const Game = Quiz.gameOf(q);
    const game = state.game ? Game.normalize(state.game) : null;
    Renderers.renderModerator(q, els['question-area'], { readOnly: true, reveal: resolved, result, game, players: state.players, role: 'moderator' });
    if (!duel.loop) duel.loop = setInterval(duelTick, 120);
    duelCheckGuesses(q);
    const esc = App.escapeHTML;
    const name = id => findPlayerName(id) || 'Spieler';
    if (Game.panel) {
      const html = resolved ? hostedResult(q, result, name) : Game.panel(q, game, { esc, name, count: state.players.filter(p => p.active !== false).length });
      if (panelCache.html === html && panelCache.node && panelCache.node === els['answer-status'].firstElementChild) return;
      const open = [...els['answer-status'].querySelectorAll('details')].map(d => d.open); // aufgeklappte Bereiche behalten
      // v42: getippte Werte in Eingabefeldern (noch nicht bestätigt) und den Fokus behalten
      const typed = Object.fromEntries([...els['answer-status'].querySelectorAll('input[id]')].filter(i => i.dataset.dirty).map(i => [i.id, i.value]));
      const focusId = document.activeElement?.closest?.('#answer-status') ? document.activeElement.id : '';
      els['answer-status'].innerHTML = html;
      Object.entries(typed).forEach(([id, v]) => { const i = document.getElementById(id); if (i) { i.value = v; i.dataset.dirty = '1'; } });
      if (focusId) document.getElementById(focusId)?.focus();
      panelCache.html = html; panelCache.node = els['answer-status'].firstElementChild;
      els['answer-status'].querySelectorAll('details').forEach((d, k) => { if (open[k]) d.open = true; });
      return;
    }
    let html = '';
    if (resolved) {
      const places = result?.placements || [];
      html = `<div class="reveal-box"><span>Ergebnis</span><strong>${esc(Quiz.correctAnswerText(q, result))}</strong></div><div class="answer-review">${places.map(p => `<div><span>${p.rank}. ${esc(p.name || name(p.playerId))}</span><span>${p.out ? 'ausgeschieden' : `${(p.remainingMs / 1000).toFixed(1).replace('.', ',')} s übrig`}</span><strong class="${(state.answers[q.id]?.[p.playerId]?.awardedPoints || 0) > 0 ? 'score-positive' : ''}">+${Math.round(state.answers[q.id]?.[p.playerId]?.awardedPoints || 0)} P</strong></div>`).join('')}</div>`;
    } else if (!game) {
      const count = state.players.filter(p => p.active !== false).length;
      html = `<div class="duel-control"><div class="duel-control-info"><strong>${count} Spieler · ${(q.items || []).length} Bilder · ${q.clockSeconds} s pro Spieler</strong><span>${q.answerMode === 'typed' ? '⌨️ Spieler tippen – richtige Antworten erkennt das System.' : '🗣 Mündlich – du drückst ✓ oder Passen.'} Passen kostet ${q.passPenalty} s.</span></div><button type="button" class="btn btn--primary duel-big" data-duel="start" ${count ? '' : 'disabled'}>🎲 Duell starten</button></div>`;
    } else if (game.phase === 'done') {
      const places = Game.placements(game);
      html = `<div class="duel-control"><div class="notice notice--success"><strong>🏁 Duell beendet${game.endReason === 'out-of-images' ? ' – alle Bilder gespielt' : ''}.</strong> Tippe auf „✓ Auflösen“ (Leertaste), dann gibt es Punkte nach Platzierung.</div><div class="answer-review">${places.map(p => `<div><span>${p.rank}. ${esc(name(p.playerId))}</span><span>${p.out ? 'ausgeschieden' : `${(p.remainingMs / 1000).toFixed(1).replace('.', ',')} s übrig`}</span><strong>${Game.parsePlaces(q.placePoints)[p.rank - 1] || 0} %</strong></div>`).join('')}</div></div>`;
    } else {
      const item = game.phase === 'reveal' ? { answer: game.reveal?.answer } : (q.items || [])[game.deck[game.pos]] || {};
      const playing = game.phase === 'play';
      const guess = game.lastGuess && game.lastGuess.by === game.active ? `<div class="duel-last-guess">Letzter Versuch von ${esc(name(game.active))}: <b>✗ ${esc(game.lastGuess.text)}</b></div>` : '';
      html = `<div class="duel-control">
        <div class="reveal-box moderator-solution duel-solution"><span>🔒 Lösung · nur für dich · Bild ${Math.min(game.pos + 1, game.deck.length)}/${game.deck.length}</span><strong>${esc(item.answer || '–')}</strong><small>${game.phase === 'reveal' ? 'Lösung wird gerade allen gezeigt …' : `${esc(name(game.active))} ist dran`}</small></div>
        ${guess}
        <div class="duel-buttons"><button type="button" class="btn btn--success duel-big" data-duel="correct" ${playing ? '' : 'disabled'}>✓ Richtig</button><button type="button" class="btn duel-big duel-pass" data-duel="pass" ${playing ? '' : 'disabled'}>⏭ Passen <small>−${q.passPenalty} s</small></button></div>
        <div class="duel-secondary">${game.phase === 'paused' ? '<button type="button" class="btn btn--small" data-duel="resume">▶ Weiter</button>' : `<button type="button" class="btn btn--small" data-duel="pause" ${playing ? '' : 'disabled'}>⏸ Pause</button>`}<button type="button" class="btn btn--ghost btn--small" data-duel="stop">🏁 Duell beenden</button></div>
        <p class="microcopy">Tastatur: <b>Enter</b> = richtig · <b>P</b> = passen · <b>Leertaste</b> = Pause/Weiter</p></div>`;
    }
    els['answer-status'].innerHTML = html;
  }

  // Ergebnis eines Spiels mit eigenem Panel (Einordnen) nach der Auflösung
  function hostedResult(q, result, name) {
    const esc = App.escapeHTML;
    const rows = (result?.players || []).map(p => { const pts = Math.round(state.answers[q.id]?.[p.playerId]?.awardedPoints || 0); return `<div><span>${p.rank}. ${esc(p.name || name(p.playerId))}${p.winner ? ' 🏆' : ''}</span><span>${p.info != null ? esc(p.info) : `✓ ${p.correct}${p.out ? ' · raus' : ''}`}</span><strong class="${pts > 0 ? 'score-positive' : ''}">+${pts} P</strong></div>`; }).join('');
    return `<div class="reveal-box"><span>Ergebnis</span><strong>${esc(Quiz.correctAnswerText(q, result) || '–')}</strong></div><div class="answer-review">${rows}</div>`;
  }

  // Lösung dauerhaft für den Moderator – vor, während und nach der Frage (Spieler sehen sie erst bei der Auflösung).
  function moderatorSolution(question, result, withQuestion = false) {
    if (!question) return '';
    // Text und Zusatzinfo (z. B. Toleranz) liefert das Fragetyp-Modul
    const label = Quiz.solutionLabel(question);
    const { text, extra: extraText } = Quiz.moderatorSolution(question, result);
    const extra = extraText ? `<small>${App.escapeHTML(extraText)}</small>` : '';
    const preview = withQuestion && question.text ? `<small class="moderator-solution-question">${App.escapeHTML(question.text)}</small>` : '';
    return `<div class="reveal-box moderator-solution"><span>🔒 ${label} · nur für dich sichtbar</span>${preview}<strong>${App.escapeHTML(text)}</strong>${extra}</div>`;
  }

  // Prüf-Teile: eine Prüfung (Lückentext) oder mehrere (Song: Titel + Interpret)
  const partsOf = question => Quiz.reviewParts(question) || [{ key: '', label: '' }];
  // Endgültige Entscheidung je Teil: explizit gesetzt → sonst Vorschlag (autoCheck) → sonst offen
  function verdictFor(question, playerId, answer, part = '') {
    const explicit = reviews[question.id]?.[playerId]?.[part];
    if (typeof explicit === 'boolean') return { value: explicit, source: 'moderator' };
    const suggestion = Quiz.autoCheck(question, answer, part);
    if (suggestion === 'fuzzy') return { value: true, source: 'auto', fuzzy: true }; // v37: ≈ Tippfehler erkannt – zählt als richtig
    return typeof suggestion === 'boolean' ? { value: suggestion, source: 'auto' } : { value: null, source: 'open' };
  }
  function resolveOptions() {
    const question = engine?.getCurrent(state)?.question;
    if (!question || !Quiz.needsReview(question)) return {};
    if (Quiz.reviewMode(question) === 'count') {
      const answers = state.answers[question.id] || {};
      return { verdicts: Object.fromEntries(Object.entries(answers).map(([pid, record]) => [pid, countFor(question, pid, record.answer).count])) };
    }
    const parts = Quiz.reviewParts(question);
    const answers = state.answers[question.id] || {};
    return { verdicts: Object.fromEntries(Object.entries(answers).map(([pid, record]) => [pid, parts
      ? Object.fromEntries(parts.map(part => [part.key, verdictFor(question, pid, record.answer, part.key).value === true]))
      : verdictFor(question, pid, record.answer).value === true])) };
  }
  // Fight List: Trefferzahl je Spieler – Vorschlag vom System, per −/+ anpassbar
  function countFor(question, playerId, answer) {
    const suggestion = Quiz.countMatches(question, answer);
    const explicit = reviews[question.id]?.[playerId]?.count;
    return { count: Number.isFinite(explicit) ? explicit : suggestion.count, suggestion, changed: Number.isFinite(explicit) && explicit !== suggestion.count };
  }
  function countPanel(question, answers) {
    const entries = Object.entries(answers || {});
    if (!entries.length) return '<div class="notice review-empty">Noch keine Antworten zum Prüfen.</div>';
    const per = Number(question.pointsPerAnswer) || 0;
    const cap = Number(question.maxPoints) || 0; // v38: Fight List – Obergrenze nur, wenn gesetzt
    const rows = entries.map(([pid, a]) => {
      const { count, suggestion, changed } = countFor(question, pid, a.answer);
      const chips = suggestion.items.map(item => {
        const mark = item.kind === 'exact' ? '✓' : item.kind === 'fuzzy' ? '≈' : item.kind === 'double' ? '2×' : '✗';
        const title = item.solution ? ` title="erkannt als: ${App.escapeHTML(item.solution)}"` : item.kind === 'double' ? ' title="doppelt – zählt nur einmal"' : '';
        return `<span class="count-term is-${item.kind}"${title}><b>${mark}</b> ${App.escapeHTML(item.term)}${item.kind === 'fuzzy' ? ` <em>→ ${App.escapeHTML(item.solution)}</em>` : ''}</span>`;
      }).join('') || '<span class="count-term is-none">– keine Begriffe –</span>';
      const points = cap > 0 ? Math.min(cap, count * per) : count * per;
      return `<div class="review-row count-row${changed ? ' is-changed' : ''}"><div class="review-who"><strong>${App.escapeHTML(findPlayerName(pid) || 'Spieler')}</strong><div class="count-terms">${chips}</div></div><div class="count-stepper"><button type="button" class="review-btn" data-count-player="${App.escapeHTML(pid)}" data-delta="-1" aria-label="Ein Treffer weniger">−</button><span><b>${count}</b><small>Treffer · ${Math.round(points)} P</small></span><button type="button" class="review-btn" data-count-player="${App.escapeHTML(pid)}" data-delta="1" aria-label="Ein Treffer mehr">+</button></div></div>`;
    }).join('');
    return `<div class="review-panel"><div class="review-head"><strong>Treffer prüfen</strong><span>✓ erkannt · ≈ mit Tippfehler erkannt · ✗ nicht erkannt – Zahl bei Bedarf mit −/+ anpassen</span></div>${rows}</div>`;
  }
  function reviewPanel(question, answers) {
    if (Quiz.reviewMode(question) === 'count') return countPanel(question, answers);
    // v26: Fragetyp mit eigener Prüf-Ansicht (z. B. 3×3-Grid: Feld antippen zum Umdrehen)
    const custom = Quiz.typeDef(question.type)?.reviewPanel;
    if (custom) return custom(question, answers, { esc: App.escapeHTML, name: findPlayerName, verdict: (pid, answer, part) => verdictFor(question, pid, answer, part) });
    const entries = Object.entries(answers || {});
    if (!entries.length) return '<div class="notice review-empty">Noch keine Antworten zum Prüfen.</div>';
    const parts = partsOf(question);
    const stages = Quiz.stagesOf(question);
    let open = 0;
    const rows = entries.map(([pid, a]) => {
      const verdicts = parts.map(part => verdictFor(question, pid, a.answer, part.key));
      open += verdicts.filter(v => v.value === null).length;
      const cls = verdicts.every(v => v.value === true) ? 'is-right' : verdicts.some(v => v.value === null) ? 'is-open' : verdicts.some(v => v.value === true) ? 'is-partial' : 'is-wrong';
      const auto = verdicts.some(v => v.fuzzy) ? '<small class="review-fuzzy">≈ Tippfehler erkannt – zählt als richtig</small>'
        : verdicts.some(v => v.source === 'auto') ? `<small>Vorschlag: ${verdicts.every(v => v.value === true) ? '✓ Treffer' : '✗ kein Treffer'}</small>` : '';
      const stageNote = stages && a.answer && typeof a.answer === 'object' ? `<small>Stufe ${(Number(a.answer.stage) || 0) + 1} · ${stages[Math.min(stages.length - 1, Number(a.answer.stage) || 0)].percent} %</small>` : '';
      const shown = parts.length > 1 && a.answer && typeof a.answer === 'object'
        ? parts.map(part => `<span class="review-part-answer"><em>${App.escapeHTML(part.label)}:</em> ${App.escapeHTML(String(a.answer[part.key] || '–'))}</span>`).join('')
        : `<span>${App.escapeHTML(Quiz.answerLabel(question, a.answer))}</span>`;
      const buttons = parts.map((part, i) => `<div class="review-actions">${part.label ? `<span class="review-part-label">${App.escapeHTML(part.label)}</span>` : ''}<button type="button" class="review-btn review-btn--right${verdicts[i].value === true ? ' is-active' : ''}" data-review-player="${App.escapeHTML(pid)}" data-review-part="${part.key}" data-verdict="true" aria-label="${App.escapeHTML(part.label || 'Antwort')} richtig">✓</button><button type="button" class="review-btn review-btn--wrong${verdicts[i].value === false ? ' is-active' : ''}" data-review-player="${App.escapeHTML(pid)}" data-review-part="${part.key}" data-verdict="false" aria-label="${App.escapeHTML(part.label || 'Antwort')} falsch">✗</button></div>`).join('');
      return `<div class="review-row ${cls}"><div class="review-who"><strong>${App.escapeHTML(findPlayerName(pid) || 'Spieler')}</strong>${shown}${stageNote}${auto}</div><div class="review-action-group">${buttons}</div></div>`;
    }).join('');
    return `<div class="review-panel"><div class="review-head"><strong>Antworten prüfen</strong><span>${open ? `${open} offen – ungeprüfte zählen als falsch` : 'Alle geprüft ✓'}</span></div>${rows}</div>`;
  }

  // Steuerung für Stufen-Fragen (Song-Enthüllung)
  function stagePanel(question, resolved) {
    const stages = Quiz.stagesOf(question);
    if (!stages) return '';
    const stage = Math.min(stages.length - 1, Number(state.stage) || 0);
    const media = window.SylasphereMedia?.status() || { enabled: false };
    const perStage = stages.map(() => 0);
    Object.values(state.answers[question.id] || {}).forEach(record => { const i = Math.min(stages.length - 1, Number(record?.answer?.stage) || 0); perStage[i]++; });
    const last = stage >= stages.length - 1;
    if (isStepStages(question)) {
      // v37: Hinweis-Kaskade / Bild-Enthüllung – Stufen mit Einlogg-Zahl, Weiter (= Leertaste), Auto-Weiter-Anzeige
      const chipsStep = stages.map((s, i) => `<div class="song-stage${!resolved && i === stage ? ' is-current' : ''}${!resolved && i < stage ? ' is-past' : ''}"><b>${i + 1}</b><small>${s.percent} % · ${perStage[i]} eingeloggt</small></div>`).join('');
      const auto = Number(question.autoAdvance) > 0 ? `<span class="microcopy" data-stage-countdown aria-live="polite"></span>` : '';
      const controlsStep = resolved || !state.questionOpen ? '' : `<button type="button" class="btn btn--primary" data-song-action="next" ${state.questionOpen && !last && !state.paused ? '' : 'disabled'}>⏭ Nächste Stufe${last ? ' – letzte erreicht' : ` (${stage + 2}/${stages.length})`}</button>${auto}`;
      return `<div class="song-control"><div class="song-stages">${chipsStep}</div>${controlsStep ? `<div class="song-control-actions">${controlsStep}</div>` : ''}<p class="microcopy">${Number(question.autoAdvance) > 0 ? `Automatisch weiter alle ${Number(question.autoAdvance)} s (pausiert mit ⏸). ` : ''}Leertaste = nächste Stufe. Eingeloggte Antworten sind fest; wer bis zur letzten Stufe nicht einloggt, bekommt 0.</p></div>`;
    }
    const chips = stages.map((s, i) => `<div class="song-stage${!resolved && i === stage ? ' is-current' : ''}${!resolved && i < stage ? ' is-past' : ''}"><b>${i + 1}</b><span>${String(s.duration).replace('.', ',')} s</span><small>${s.percent} % · ${perStage[i]} Antw.</small></div>`).join('');
    const sound = `<button type="button" class="btn btn--small${media.enabled ? '' : ' is-off'}" data-song-action="mute">${media.enabled ? '🔊 Ton hier an' : '🔇 Ton hier aus'}</button>`;
    const controls = resolved
      ? `<button type="button" class="btn" data-song-action="reveal">▶ Auflösung erneut abspielen</button>${sound}`
      : `<button type="button" class="btn btn--success" data-song-action="play" ${state.questionStartedAt ? '' : 'disabled'}>▶ Stufe ${stage + 1} · ${String(stages[stage].duration).replace('.', ',')} s</button><button type="button" class="btn btn--primary" data-song-action="next" ${state.questionOpen && !last ? '' : 'disabled'}>⏭ Weiter${last ? '' : ` · ${String(stages[stage + 1].duration).replace('.', ',')} s`}</button>${sound}`;
    return `<div class="song-control"><div class="song-stages">${chips}</div><div class="song-control-actions">${controls}</div><p class="microcopy">Jeder Klick auf ▶ spielt die aktuelle Stufe erneut für alle. Spieler können antworten, bis du zur nächsten Stufe wechselst oder die Antworten schließt.</p></div>`;
  }

  function findPlayerName(playerId) {
    return state.players.find(player => player.id === playerId)?.name || '';
  }

  // v31: alle Spieler – auch die ohne Antwort („— keine Antwort“)
  function answerRows(question, answers) {
    const rows = App.rankPlayers(state.players).map(player => {
      const a = answers[player.id];
      if (!a) return `<div class="is-missing"><span>${App.escapeHTML(player.name)}</span><span>— keine Antwort</span><strong>+0 P</strong></div>`;
      const shown = Quiz.answerLabel(question, a.answer);
      return `<div><span>${App.escapeHTML(player.name)}</span><span>${App.escapeHTML(shown)}</span><strong class="${Number(a.awardedPoints) > 0 ? 'score-positive' : ''}">+${Math.round(a.awardedPoints || 0)} P</strong></div>`;
    });
    return `<div class="answer-review">${rows.join('')}</div>`;
  }

  function finalPodium(ranked) {
    // v29: Siegerehrung im Stil des Themes (js/core/themes.js)
    return window.SylasphereThemes.ceremony(ranked, { role: 'moderator', eyebrow: 'Spiel beendet', title: App.winnerTitle(ranked) || 'Fertig!', after: window.SylasphereHighlights?.html(state.highlights) || '' });
  }


  // ---------- v28: Ergebnisse speichern (XP, Spieler- und Moderator-Statistik) ----------
  const saving = { code: '', status: 'idle', summary: null };
  async function saveResults() {
    if (!engine?.saveResults || saving.code === state.code) return;
    saving.code = state.code; saving.status = 'busy'; saving.summary = null;
    try {
      // Spielende über „Weiter“ statt „Beenden“: Highlights nachträglich berechnen, damit alle sie sehen
      if (!state.highlights) { const cards = window.SylasphereHighlights?.compute(state) || []; if (cards.length) await engine.finish({ highlights: cards }); }
      saving.summary = await engine.saveResults(state); saving.status = 'done';
    }
    catch (error) { console.warn('Ergebnisse nicht gespeichert', error); saving.status = 'error'; saving.code = ''; }
    await saveReport(); // v46
    if (state?.status === 'finished') els['answer-status'].innerHTML = resultsNotice();
  }
  // v46: Spielbericht – im Browser merken (auch lokal) und bei Online-Spielen mit Konto in „Meine Spiele“ speichern
  const reportState = { code: '', status: '', id: '', message: '' };
  async function saveReport() {
    const Report = window.SylasphereReport, Reports = window.SylasphereReports;
    const fresh = engine?.load?.() || state;
    if (!Report || !Reports || fresh?.status !== 'finished') return;
    const key = `${fresh.code}|${fresh.finishedAt || ''}`;
    if (reportState.code === key) return;
    reportState.code = key; reportState.status = 'local'; reportState.id = ''; reportState.message = '';
    const report = Report.build(fresh, { mode: transport === 'online' ? 'online' : 'local' });
    Reports.keepLocal(fresh.code, report);
    if (transport === 'online' && Reports.available()) {
      reportState.status = 'busy';
      try { reportState.id = (await Reports.save(report)).id; reportState.status = 'saved'; }
      catch (error) { console.warn('Spielbericht nicht gespeichert', error); reportState.status = 'error'; reportState.message = Firebase.friendlyError ? Firebase.friendlyError(error) : error.message; }
    }
    const btn = document.getElementById('btn-report'); if (btn) btn.disabled = false;
  }
  function reportURL() { return reportState.id ? `./bericht.html?id=${encodeURIComponent(reportState.id)}` : `./bericht.html?room=${encodeURIComponent(state?.code || '')}`; }
  function reportNotice() {
    if (!reportState.status) return '';
    if (reportState.status === 'saved') return `<div class="notice notice--success">📄 Spielbericht gespeichert („Meine Spiele“) – <a href="${reportURL()}" target="_blank" rel="noopener">ansehen, als CSV oder PDF</a></div>`;
    if (reportState.status === 'busy') return '<div class="notice">📄 Spielbericht wird gespeichert …</div>';
    if (reportState.status === 'error') return `<div class="notice notice--warning">📄 Spielbericht konnte nicht online gespeichert werden (sind die Firebase-Regeln für v46 veröffentlicht?). <a href="${reportURL()}" target="_blank" rel="noopener">Hier in diesem Browser ansehen</a></div>`;
    return `<div class="notice">📄 <a href="${reportURL()}" target="_blank" rel="noopener">Spielbericht ansehen</a> (CSV/PDF)${transport === 'online' ? ' – zum Speichern in „Meine Spiele“ mit Moderator-Konto anmelden.' : ' – lokale Spiele werden nicht online gespeichert.'}</div>`;
  }
  function resultsNotice() { return xpNotice() + reportNotice(); }
  function xpNotice() {
    if (transport !== 'online') return '<div class="notice">💻 Lokaler Modus: XP und Statistiken werden nur bei Online-Spielen gespeichert.</div>';
    if (saving.status === 'busy' || saving.status === 'idle') return '<div class="notice">💾 Ergebnisse werden gespeichert …</div>';
    if (saving.status === 'error' || !saving.summary) return '<div class="notice notice--warning">Ergebnisse konnten nicht gespeichert werden. Sind die neuen Firebase-Regeln (v28) veröffentlicht?</div>';
    const s = saving.summary;
    const list = s.saved.map(p => `${App.escapeHTML(p.name)} +${p.xp} XP`).join(' · ');
    const head = !s.saved.length ? 'Keine Spieler mit Konto – es wurden keine XP vergeben.'
      : s.eligible ? `⭐ XP vergeben: ${list}` : `💾 Ergebnisse gespeichert (ohne XP): ${s.saved.map(p => App.escapeHTML(p.name)).join(' · ')}`;
    return `<div class="notice ${s.errors ? 'notice--warning' : 'notice--success'} results-notice">${head}${s.eligible ? '' : `<br><small>${App.escapeHTML(s.reason)}</small>`}${s.skipped ? `<br><small>${s.skipped} ${s.skipped === 1 ? 'Gast' : 'Gäste'} ohne Konto.</small>` : ''}${s.errors ? `<br><small>Bei ${s.errors} Spieler${s.errors === 1 ? '' : 'n'} hat das Speichern nicht geklappt.</small>` : ''}<br><small>Schwerste Fragen und Statistik: <a href="./profil.html">Profil ↗</a></small></div>`;
  }

  async function copyJoinLink(kind) {
    if (!state?.code) return;
    const file = kind === 'spectator' ? 'zuschauer.html' : 'spieler.html';
    const mode = transport === 'online' ? 'online' : 'local';
    const url = new URL(`./${file}?code=${encodeURIComponent(state.code)}&mode=${mode}`, location.href).href;
    try { await App.copyText(url); App.toast(kind === 'spectator' ? 'Presenter-Link kopiert.' : 'Spieler-Link kopiert.', 'success'); }
    catch (_) { App.toast('Link konnte nicht kopiert werden.', 'error'); }
  }

  // v31: Timer als runder SVG-Ring (immer kreisrund, Linie überall gleich dick). --p = Anteil der Restzeit 0…1
  function setRing(progress, text, cls = '') {
    const ring = els['timer-ring'];
    if (!ring) return;
    ring.style.setProperty('--p', String(App.clamp(Number(progress) || 0, 0, 1)));
    ring.classList.remove('is-critical', 'is-ended', 'is-idle');
    if (cls) ring.classList.add(cls);
    App.setText(els['timer-number'], text);
  }
  function renderTimer() {
    timer?.stop();
    const current = engine?.getCurrent(state);
    if (current?.question?.type === 'buzzer' && state.questionStartedAt && !state.scoredQuestionIds?.includes(current.question.id)) { setRing(1, '⚡'); return; }
    const resolved = Boolean(current?.question && state.scoredQuestionIds?.includes(current.question.id));
    if (Quiz.gameOf(current?.question) && state.questionStartedAt) { setRing(0, '⏱', 'is-idle'); return; }
    const pendingReveal = Boolean(current?.question && state.questionStartedAt && !state.questionOpen && !resolved);
    if (els['timer-ring']) els['timer-ring'].hidden = (pendingReveal || resolved) && !(state.paused && state.paused.remaining != null); // v32: nach dem Schließen kein „0“ mehr – Ring ausblenden
    if (state.paused && state.paused.remaining != null) { // v33: Pause – Restzeit eingefroren
      const total = Math.max(1, (Number(current?.question?.timer) || 0) * 1000);
      setRing(state.paused.remaining / total, `${Math.ceil(state.paused.remaining / 1000)}`, 'is-idle'); return;
    }
    if (pendingReveal || resolved) return;
    if (!state.questionOpen || !state.questionEndsAt) { setRing(state.questionStartedAt ? 1 : 0, state.questionStartedAt ? '∞' : `${current?.question?.timer || 0}s`, 'is-idle'); return; }
    const total = Math.max(1, state.questionEndsAt - (state.questionStartedAt || Date.now()));
    timer = new Timer((seconds, ms) => {
      window.SylasphereSfx?.countdown(seconds);
      setRing(ms == null ? 0 : ms / total, String(seconds ?? '–'), seconds != null && seconds <= 5 ? 'is-critical' : '');
    }, () => { const fresh = engine.load(); if (fresh?.questionOpen) safe(() => engine.lockQuestion()); });
    timer.start(state.questionEndsAt);
  }

  // v45: Zwischenstand nach der Runde (Logik in js/core/standings.js)
  const Standings = () => window.SylasphereStandings;
  const standingsInfo = () => Standings().roundInfo(state);

  // v31: Steuerung – großer Knopf „nächster Schritt“, klein darunter Zurück/Überspringen/Beenden
  function flowFacts(current) {
    const q = current.question;
    const resolved = Boolean(q && state.scoredQuestionIds?.includes(q.id));
    const Game = Quiz.gameOf(q);
    const total = Quiz.allQuestions(state.quiz).length;
    const index = questionGlobalIndex(state);
    const buzz = q?.type === 'buzzer' ? (state.questionResults?.[q.id] || {}) : null;
    const game = state.game && state.game.questionId === q?.id ? state.game : state.game;
    return {
      status: state.status, players: state.players.length, hasQuestion: Boolean(q),
      started: Boolean(q && state.questionStartedAt), open: Boolean(state.questionOpen), resolved,
      isFirst: index <= 0, isLast: index >= total - 1,
      isBuzzer: q?.type === 'buzzer', contender: Boolean(buzz?.contenderId),
      stageStep: isStepStages(q), stage: Number(state.stage) || 0, stageLast: Math.max(0, (Quiz.stagesOf(q)?.length || 1) - 1), paused: Boolean(state.paused),
      isGame: Boolean(Game), gameRunning: Boolean(Game && game), gameDone: Boolean(Game && game && (Game.isOver ? Game.isOver(game) : game.phase === 'done')),
      // v45: Zwischenstand nach der Runde
      roundEnd: Boolean(current.round && state.currentQuestionIndex >= (current.round.questions || []).length - 1 && standingsInfo().hasNext),
      standingsOn: Standings().enabled(state), standingsShown: standingsInfo().shown, nextRound: standingsInfo().next?.title || ''
    };
  }
  function renderButtons(current) {
    step = Flow.next(flowFacts(current));
    let custom = showStep(current); // v34: Brett / Einsatz-Finale
    // v45: Brett fertig → erst der Zwischenstand (außer nach der letzten Runde)
    if (custom?.key === 'board-end' && standingsInfo().hasNext) {
      custom = Standings().enabled(state) && !standingsInfo().shown
        ? Object.assign({}, custom, { key: 'standings', label: '📊 Zwischenstand', hint: 'Top 5 auf dem Beamer, jeder sieht seinen Platz' })
        : Object.assign({}, custom, { label: `➜ Nächste Runde: ${standingsInfo().next?.title || ''}` });
    }
    if (custom) step = Object.assign({}, step, custom);
    els['btn-next'].textContent = boardActive() ? '⏭ Überspringen' : 'Überspringen ›';
    const big = els['btn-next-step'];
    big.textContent = step.label;
    big.disabled = step.disabled;
    big.dataset.step = step.key;
    App.setText(els['mod-next-hint'], readyHint() || step.hint || '');
    updateTools();
    els['btn-prev'].disabled = step.prev.disabled;
    els['btn-next'].disabled = step.skip.disabled;
    els['btn-finish'].disabled = step.finish.disabled;
    const finished = state.status === 'finished';
    els['mod-end-actions'].hidden = !finished;
    big.hidden = finished;
    document.querySelector('.mod-small')?.toggleAttribute('hidden', finished || state.status === 'lobby');
    const more = document.getElementById('mod-more'); if (more) { more.hidden = finished || state.status === 'lobby'; if (more.hidden) more.open = false; } // v46: „Beenden“ im ⋯-Menü
    document.querySelector('.mod-next-label')?.toggleAttribute('hidden', finished);
  }
  let stepping = false;
  async function doStep() {
    if (!engine || !state || stepping) return;
    renderButtons(engine.getCurrent(state));
    if (!step || step.disabled) return;
    stepping = true;
    try {
      const key = step.key;
      if (key === 'start-game') await engine.startGame();
      else if (key === 'open') await engine.startQuestion();
      else if (key === 'close') await engine.lockQuestion();
      else if (key === 'stage') await nextStage();
      else if (key === 'resolve') {
        const q = engine.getCurrent(state).question;
        if (state.questionOpen && q?.type !== 'buzzer') await engine.lockQuestion();
        remember('Auflösung', q?.type === 'buzzer' ? '' : q?.id);
        await resolveWithShow(q);
      }
      else if (key === 'standings') await engine.showStandings(); // v45
      else if (key === 'board-next') await boardNext();
      else if (key === 'board-shared') await boardShared();
      else if (key === 'board-end') await engine.goTo(state.currentRoundIndex + 1, 0);
      else if (key === 'wager-open') await openFinalWager();
      else if (key === 'wager-close') await closeFinalWager();
      else if (key === 'final-next') await engine.setShow(Object.assign({}, state.show, { index: (Number(state.show.index) || 0) + 1 }));
      else if (key === 'game-start') duelAction('start');
      else if (key === 'next' || key === 'finish') await engine.move(1);
      else if (key === 'replay') await replay();
    } catch (error) {
      App.toast(transport === 'online' ? Firebase.friendlyError(error) : error.message, 'error');
    } finally { stepping = false; }
  }
  // v31: Nochmal spielen – gleiche Spieler, Punkte und Antworten auf 0, zurück in die Lobby
  async function replay() {
    if (!engine?.restart) return;
    const note = transport === 'online' ? '\n\nHinweis: XP gibt es pro Raum nur einmal. Wer in diesem Raum schon XP bekommen hat, bekommt in der nächsten Runde keine – für neue XP einen neuen Raum starten.' : '';
    if (!confirm(`Nochmal spielen? Alle bleiben im Raum, Punkte und Antworten werden auf 0 gesetzt.${note}`)) return;
    Object.keys(reviews).forEach(key => delete reviews[key]);
    duel.processed.clear(); duel.writtenSeq = 0;
    saving.code = ''; saving.status = 'idle'; saving.summary = null; // Ergebnisse der neuen Runde wieder sichern
    reportState.code = ''; reportState.status = ''; reportState.id = ''; const rb = document.getElementById('btn-report'); if (rb) rb.disabled = true;
    await safe(() => engine.restart());
    App.toast('Neue Runde – alle Spieler sind in der Lobby.', 'success');
  }

  async function safe(fn) {
    try { await fn(); }
    catch (error) {
      const message = transport === 'online' ? Firebase.friendlyError(error) : error.message;
      App.toast(message, 'error');
      if (transport === 'online' && /Firebase/i.test(message)) setFirebaseStatus(message, 'error');
    }
  }
})();
