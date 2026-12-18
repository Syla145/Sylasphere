(function () {
  'use strict';
  const Quiz = window.SchmobinQuiz;
  const STORAGE_PREFIX = 'schmobin:session:';
  const LAST_SESSION_KEY = 'schmobin:last-session';

  class SessionEngine {
    constructor(code) {
      this.code = String(code || '').toUpperCase();
      this.key = `${STORAGE_PREFIX}${this.code}`;
      this.listeners = new Set();
      this.reactionListeners = new Set(); // v27: Emoji-Reaktionen (nur Nachrichten, nicht im Spielstand)
      this.channel = null;
      this.storageHandler = null;
      this.poll = null;
      this.lastSerialized = '';
      this.attach();
    }
    static generateCode() {
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      if (window.crypto?.getRandomValues) {
        const arr = new Uint32Array(6); crypto.getRandomValues(arr);
        for (const n of arr) code += alphabet[n % alphabet.length];
      } else for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
      return code;
    }
    static create(quizInput) {
      let code;
      do { code = SessionEngine.generateCode(); } while (localStorage.getItem(`${STORAGE_PREFIX}${code}`));
      const quiz = Quiz.normalizeQuiz(quizInput);
      const now = Date.now();
      const state = {
        version: 3,
        code,
        createdAt: now,
        updatedAt: now,
        status: 'lobby',
        quiz,
        players: [],
        currentRoundIndex: 0,
        currentQuestionIndex: 0,
        questionOpen: false,
        questionStartedAt: null,
        questionEndsAt: null,
        answers: {},
        questionResults: {},
        scoredQuestionIds: [],
        roundSummaries: [],
        standings: null,
        finishedAt: null
      };
      localStorage.setItem(`${STORAGE_PREFIX}${code}`, JSON.stringify(state));
      localStorage.setItem(LAST_SESSION_KEY, code);
      return new SessionEngine(code);
    }
    static lastCode() { return localStorage.getItem(LAST_SESSION_KEY) || ''; }
    static exists(code) { return Boolean(localStorage.getItem(`${STORAGE_PREFIX}${String(code || '').toUpperCase()}`)); }
    attach() {
      if (!this.code) return;
      try {
        this.channel = new BroadcastChannel(`schmobin:${this.code}`);
        // v25: immer den aktuellen Stand aus dem Speicher lesen – die mitgeschickte Kopie kann schon veraltet sein
        // (sonst überschreibt eine späte Nachricht eines Spielers den neueren Stand des Moderators im Speicher)
        this.channel.onmessage = event => {
          if (event.data?.type === 'reaction') { this.dispatchReaction(event.data); return; }
          this.emit(this.load());
        };
      } catch (_) { this.channel = null; }
      this.storageHandler = event => { if (event.key === this.key) this.emit(this.load()); };
      window.addEventListener('storage', this.storageHandler);
      this.poll = setInterval(() => {
        const raw = localStorage.getItem(this.key) || '';
        if (raw && raw !== this.lastSerialized) this.emit(this.load());
      }, 1200);
    }
    destroy() {
      this.channel?.close();
      if (this.storageHandler) window.removeEventListener('storage', this.storageHandler);
      if (this.poll) clearInterval(this.poll);
      this.listeners.clear();
    }
    ensureState(state) {
      if (!state || typeof state !== 'object') return state;
      state.version = Math.max(Number(state.version) || 1, 3);
      state.players = Array.isArray(state.players) ? state.players : [];
      state.answers = state.answers && typeof state.answers === 'object' ? state.answers : {};
      state.questionResults = state.questionResults && typeof state.questionResults === 'object' ? state.questionResults : {};
      state.scoredQuestionIds = Array.isArray(state.scoredQuestionIds) ? state.scoredQuestionIds : [];
      state.roundSummaries = Array.isArray(state.roundSummaries) ? state.roundSummaries : [];
      return state;
    }
    load() {
      const raw = localStorage.getItem(this.key);
      if (!raw) return null;
      try { this.lastSerialized = raw; return this.ensureState(JSON.parse(raw)); }
      catch (_) { return null; }
    }
    save(state) {
      this.ensureState(state);
      state.updatedAt = Date.now();
      const raw = JSON.stringify(state);
      localStorage.setItem(this.key, raw);
      localStorage.setItem(LAST_SESSION_KEY, this.code);
      this.lastSerialized = raw;
      try { this.channel?.postMessage({ type: 'state', state }); } catch (_) {}
      this.emit(state);
      return state;
    }
    mutate(mutator) {
      const state = this.load();
      if (!state) throw new Error('Sitzung nicht gefunden.');
      mutator(state);
      return this.save(state);
    }
    subscribe(callback) {
      this.listeners.add(callback);
      const state = this.load();
      if (state) callback(state);
      return () => this.listeners.delete(callback);
    }
    emit(state) {
      if (!state) return;
      this.listeners.forEach(fn => { try { fn(state); } catch (error) { console.error(error); } });
    }
    /** v27: Emoji-Reaktion senden (lokal über BroadcastChannel an andere Tabs) */
    sendReaction(playerId, emoji) {
      const msg = { type: 'reaction', playerId: String(playerId || ''), emoji: String(emoji || '').slice(0, 16), at: Date.now() };
      if (!msg.emoji) return false;
      this.dispatchReaction(msg);
      try { this.channel?.postMessage(msg); } catch (_) {}
      return true;
    }
    onReaction(callback) { this.reactionListeners.add(callback); return () => this.reactionListeners.delete(callback); }
    dispatchReaction(msg) { this.reactionListeners.forEach(fn => { try { fn({ playerId: msg.playerId, emoji: msg.emoji, at: msg.at }); } catch (error) { console.error(error); } }); }
    getCurrent(state = this.load()) {
      const quiz = state?.quiz?.quiz;
      const round = quiz?.rounds?.[state.currentRoundIndex];
      const question = round?.questions?.[state.currentQuestionIndex];
      return { quiz, round, question };
    }
    initialBuzzerState(question) {
      return {
        kind: 'buzzer',
        mode: String(question?.buzzerMode || 'spoken'),
        status: 'open',
        contenderId: '',
        contenderName: '',
        contenderAnswer: null,
        winnerId: '',
        winnerName: '',
        winnerAnswer: null,
        eliminatedIds: [],
        reopenedCount: 0,
        lastIncorrectId: '',
        lastIncorrectAnswer: null,
        resolvedAt: null
      };
    }
    joinPlayer(name, avatar = '🦊', preferredId = '') {
      const cleanName = String(name || '').trim().slice(0, 28);
      if (!cleanName) throw new Error('Bitte einen Spielernamen eingeben.');
      let playerId = preferredId;
      this.mutate(state => {
        let player = state.players.find(p => p.id === playerId);
        if (!player) {
          const used = new Set(state.players.map(p => p.name.toLocaleLowerCase('de-DE')));
          let finalName = cleanName;
          if (used.has(finalName.toLocaleLowerCase('de-DE'))) {
            let n = 2; while (used.has(`${cleanName} ${n}`.toLocaleLowerCase('de-DE'))) n++;
            finalName = `${cleanName} ${n}`;
          }
          playerId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
          state.players.push({ id: playerId, name: finalName, avatar: String(avatar || '🦊'), score: 0, joinedAt: Date.now(), active: true });
        } else {
          player.name = cleanName;
          player.avatar = String(avatar || player.avatar || '🦊');
          player.active = true;
        }
      });
      return playerId;
    }
    removePlayer(playerId) {
      this.mutate(state => {
        state.players = state.players.filter(p => p.id !== playerId);
        state.removedIds = Array.from(new Set([...(state.removedIds || []), String(playerId)])); // v33: kein automatisches Wiederverbinden
      });
    }
    // ---------------- v34: Show-Formate
    setShow(show) { this.mutate(state => { state.show = show ? Quiz.clone(show) : null; }); }
    setPick(playerId, pick) { this.mutate(state => { const player = state.players.find(p => p.id === playerId); if (player) player.pick = pick ? Quiz.clone(pick) : null; }); return true; }
    goTo(ri, qi) {
      this.mutate(state => {
        const quiz = state.quiz.quiz;
        if (ri !== state.currentRoundIndex && quiz.rounds[state.currentRoundIndex]) {
          const round = quiz.rounds[state.currentRoundIndex];
          const entry = { roundId: round.id, title: round.title, standings: state.players.slice().sort((a, b) => b.score - a.score).map(p => ({ id: p.id, name: p.name, score: p.score })), at: Date.now() };
          const i = state.roundSummaries.findIndex(x => x.roundId === entry.roundId); if (i >= 0) state.roundSummaries[i] = entry; else state.roundSummaries.push(entry);
        }
        state.questionOpen = false; state.questionEndsAt = null; state.questionStartedAt = null; state.stage = 0; state.stageReveal = null; state.media = null; state.game = null;
        state.standings = null; // v45
        if (ri >= quiz.rounds.length) { state.status = 'finished'; state.finishedAt = Date.now(); return; }
        state.status = 'playing'; state.currentRoundIndex = ri; state.currentQuestionIndex = qi;
      });
    }
    openWager() {}
    closeWager() {}
    submitWager(playerId, wagerId, stake) {
      this.mutate(state => { state.answers[wagerId] = state.answers[wagerId] || {}; state.answers[wagerId][playerId] = { answer: { stake: Math.max(0, Math.round(Number(stake) || 0)) }, submittedAt: Date.now() }; });
      return true;
    }
    // ---------------- v33: Moderator-Werkzeuge
    renamePlayer(playerId, name) {
      const clean = String(name || '').trim().slice(0, 28);
      if (!clean) throw new Error('Bitte einen Namen eingeben.');
      this.mutate(state => { const player = state.players.find(p => p.id === playerId); if (player) player.name = clean; });
    }
    setReady(playerId, ready = true) { this.mutate(state => { const player = state.players.find(p => p.id === playerId); if (player) player.ready = Boolean(ready); }); }
    /** Lokal: Spieler-Tabs melden sich regelmäßig (Online-Punkt beim Moderator) */
    heartbeat(playerId) { this.mutate(state => { const player = state.players.find(p => p.id === playerId); if (player) { player.seenAt = Date.now(); player.active = true; } }); }
    pause() {
      this.mutate(state => {
        if (state.paused) return;
        const now = Date.now();
        const remaining = state.questionOpen && state.questionEndsAt ? Math.max(0, Number(state.questionEndsAt) - now) : null;
        state.paused = { since: now, remaining };
        if (remaining != null) state.questionEndsAt = null;
      });
    }
    resume() {
      this.mutate(state => {
        if (!state.paused) return;
        if (state.paused.remaining != null && state.questionOpen) state.questionEndsAt = Date.now() + Number(state.paused.remaining);
        state.paused = null;
      });
    }
    /** v57: Zeit verlängern (+30 Sek. von der Fernbedienung) – auch während der Pause */
    addTime(seconds = 30) {
      const ms = Math.max(0, Number(seconds) || 0) * 1000;
      this.mutate(state => {
        if (!state.questionOpen) return;
        if (state.paused && state.paused.remaining != null) state.paused.remaining = Number(state.paused.remaining) + ms;
        else if (state.questionEndsAt) state.questionEndsAt = Number(state.questionEndsAt) + ms;
      });
    }
    /** Punktestand für „Rückgängig“ merken */
    scoreSnapshot() { const state = this.load(); return { scores: Object.fromEntries(state.players.map(p => [p.id, Number(p.score) || 0])) }; }
    /** Rückgängig: Punkte zurücksetzen; optional die Auflösung einer Frage zurücknehmen */
    restoreScores(snapshot, options = {}) {
      this.mutate(state => {
        state.players.forEach(p => { if (Object.prototype.hasOwnProperty.call(snapshot?.scores || {}, p.id)) p.score = Math.round(Number(snapshot.scores[p.id]) || 0); });
        const qid = String(options.unresolve || '');
        if (qid && state.scoredQuestionIds.includes(qid)) {
          state.scoredQuestionIds = state.scoredQuestionIds.filter(id => id !== qid);
          delete state.questionResults[qid];
          Object.values(state.answers[qid] || {}).forEach(record => { delete record.awardedPoints; delete record.scoreDetail; delete record.scoredAt; });
          state.media = null;
        }
      });
    }
    startGame() { this.mutate(state => { state.status = 'playing'; state.currentRoundIndex = 0; state.currentQuestionIndex = 0; state.questionOpen = false; state.questionStartedAt = null; state.questionEndsAt = null; }); }
    startQuestion() {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        if (!question) throw new Error('Keine Frage verfügbar.');
        if (state.scoredQuestionIds?.includes(question.id)) throw new Error('Diese Frage wurde bereits ausgewertet. Bitte zur nächsten Frage wechseln.');
        if (state.questionStartedAt) throw new Error('Diese Frage wurde bereits gestartet. Bitte erst auflösen oder zur nächsten Frage wechseln.');
        const questionTimer = Quiz.hasTimer(question) ? Number(question.timer) : 0;
        const defaultTimer = Number(state.quiz.quiz.settings.defaultTimer);
        const duration = Math.max(0, Number.isFinite(questionTimer) ? questionTimer : (Number.isFinite(defaultTimer) ? defaultTimer : 0));
        state.status = 'playing';
        state.standings = null; // v45
        state.questionOpen = true;
        state.questionStartedAt = Date.now();
        state.questionEndsAt = duration > 0 ? Date.now() + duration * 1000 : null;
        state.answers[question.id] = state.answers[question.id] || {};
        if (question.type === 'buzzer') state.questionResults[question.id] = this.initialBuzzerState(question);
        state.stage = 0; state.stageReveal = null;       // Stufen-Fragen beginnen bei Stufe 1 (Index 0)
        state.media = null;    // letzter Abspiel-Befehl
        state.game = null;     // Mini-Spiel (Zeitduell) startet der Moderator separat
      });
    }
    // ---------- Stufen & Medien (Song-Enthüllung) ----------
    mediaCommand(state, question, kind) {
      return { nonce: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, kind, stage: Number(state.stage) || 0, questionId: question.id, at: Date.now() };
    }
    /** Aktuelle Stufe (erneut) für alle abspielen */
    playStage() {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        if (!question || !Quiz.stagesOf(question) || !state.questionStartedAt) throw new Error('Keine laufende Stufen-Frage.');
        state.media = this.mediaCommand(state, question, 'snippet');
      });
    }
    /** Nächste Stufe freigeben und abspielen */
    advanceStage() {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        const stages = Quiz.stagesOf(question);
        if (!question || !stages || !state.questionStartedAt) throw new Error('Keine laufende Stufen-Frage.');
        if (!state.questionOpen) throw new Error('Die Antworten sind bereits geschlossen.');
        state.stage = Math.min((Number(state.stage) || 0) + 1, stages.length - 1);
        state.media = this.mediaCommand(state, question, 'snippet');
      });
    }
    /** v37: Stufe direkt setzen (Rückgängig bei „Nächste Stufe“) */
    setStage(stage) {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        const stages = Quiz.stagesOf(question);
        if (!question || !stages || !state.questionStartedAt) return;
        state.stage = Math.max(0, Math.min(stages.length - 1, Math.round(Number(stage) || 0)));
      });
    }
    /** v37: Aufgedeckter Stand einer Stufe (Hinweise bzw. verfremdetes Bild) – schreibt nur das Moderator-Gerät */
    setStageReveal(value) {
      this.mutate(state => { state.stageReveal = value ? Quiz.clone(value) : null; });
    }
    /** Auflösungs-Ausschnitt (z. B. Refrain) erneut abspielen */
    playReveal() {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        if (!question || !Quiz.revealsMedia(question)) return;
        state.media = this.mediaCommand(state, question, 'reveal');
      });
    }
    /** Spielstand eines Mini-Spiels (Zeitduell) setzen – nur das Moderator-Gerät ruft das auf */
    setGame(game) {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        if (!question || !state.questionStartedAt || state.scoredQuestionIds.includes(question.id)) return;
        state.game = game ? Quiz.clone(game) : null;
      });
    }
    lockQuestion() {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        if (!question || !state.questionStartedAt) return;
        if (state.scoredQuestionIds.includes(question.id)) return;
        state.questionOpen = false;
        state.questionEndsAt = null;
      });
    }
    // Backwards-compatible name: "close" now only closes the answer phase.
    closeQuestion() { return this.lockQuestion(); }
    // options.verdicts: { playerId: true|false } – Moderator-Prüfung (z. B. Lückentext)
    resolveQuestion(options = {}) {
      this.mutate(state => {
        const { question, round } = this.getCurrent(state);
        if (!question) return;
        if (!state.questionStartedAt) throw new Error('Die Frage wurde noch nicht gestartet.');
        if (state.questionOpen && question.type !== 'buzzer') throw new Error('Bitte zuerst die Antworten schließen.');
        if (state.scoredQuestionIds.includes(question.id)) return;
        state.questionOpen = false; state.questionEndsAt = null;
        const answers = state.answers[question.id] || {};
        const multiplier = 1; // v55: Runden-Multiplikator abgeschafft
        const practice = Quiz.isPractice(question, state.quiz); // v65: Probefrage – gewertet und angezeigt, aber nicht gutgeschrieben
        const credit = points => practice ? 0 : points;
        // Typen wie „Gleich gedacht“ berechnen ihr Ergebnis erst aus allen Antworten
        const names = Object.fromEntries(state.players.map(player => [player.id, player.name]));
        let typeResult = Quiz.isBuzzer(question) ? null : Quiz.resolveResult(question, answers, Object.assign({ game: state.game || null, names }, options));
        if (options.extraResult) typeResult = Object.assign({}, typeResult || {}, Quiz.clone(options.extraResult)); // v34: z. B. Brett-Ergebnis
        if (typeResult) state.questionResults[question.id] = typeResult;
        if (question.type === 'buzzer') {
          const result = state.questionResults[question.id] && state.questionResults[question.id].kind === 'buzzer' ? state.questionResults[question.id] : this.initialBuzzerState(question);
          const winnerId = String(result.contenderId || '');
          const winnerPlayer = winnerId ? state.players.find(player => player.id === winnerId) : null;
          if (winnerId && !answers[winnerId]) answers[winnerId] = { answer: Quiz.clone(result.contenderAnswer), submittedAt: Date.now() };
          state.players.forEach(player => {
            const submission = answers[player.id];
            if (!submission) return;
            const points = winnerId && player.id === winnerId ? Math.round(Math.max(0, Number(question.points) || 0) * Math.max(0, Number(multiplier) || 0)) : 0;
            submission.awardedPoints = points;
            submission.scoreDetail = player.id === winnerId ? 'Schnellste richtige Antwort' : 'Nicht gewertet';
            submission.scoredAt = Date.now();
            player.score = Math.round((Number(player.score) || 0) + credit(points));
          });
          result.status = 'resolved';
          result.winnerId = winnerId;
          result.winnerName = winnerPlayer?.name || '';
          result.winnerAnswer = winnerId ? (answers[winnerId]?.answer ?? result.contenderAnswer) : null;
          result.resolvedAt = Date.now();
          state.questionResults[question.id] = result;
        } else {
          state.players.forEach(player => {
            let submission = answers[player.id];
            const override = options.override || null; // v34: Brett/Finale – Punkte kommen vom Moderator-Rechner
            if (!submission && (Quiz.scoresAllPlayers(question) || override?.[player.id])) submission = answers[player.id] = { answer: null, submittedAt: Date.now() }; // z. B. Zeitduell: Punkte nach Platzierung
            if (!submission) return;
            const result = override ? (override[player.id] || { points: 0, detail: '' }) : Quiz.scoreAnswer(question, submission.answer, multiplier, typeResult, player.id);
            submission.awardedPoints = result.points;
            submission.scoreDetail = result.detail;
            submission.scoredAt = Date.now();
            player.score = Math.round((Number(player.score) || 0) + credit(result.points));
          });
          if (Quiz.publishesAnswers(question)) {
            const names = new Map(state.players.map(player => [player.id, player.name]));
            state.questionResults[question.id] = Object.assign({}, typeResult || {}, { entries: Quiz.answerEntries(question, answers, id => names.get(id), practice) });
          }
        }
        if (Quiz.revealsMedia(question)) state.media = this.mediaCommand(state, question, 'reveal');
        state.scoredQuestionIds.push(question.id);
      });
    }
    submitAnswer(playerId, answer) {
      const current = this.getCurrent(this.load());
      if (current.question?.type === 'buzzer') return this.buzz(playerId, answer);
      let accepted = false;
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        if (!state.questionOpen || !question) return;
        if (state.questionEndsAt && Date.now() > state.questionEndsAt + 500) return;
        if (!state.players.some(p => p.id === playerId)) return;
        state.answers[question.id] = state.answers[question.id] || {};
        if (Quiz.locksOnSubmit(question) && state.answers[question.id][playerId]) return; // Antwort ist gesperrt
        let value = Quiz.clone(answer);
        if (Quiz.stagesOf(question) && value && typeof value === 'object') value.stage = Number(state.stage) || 0; // Stufe zum Zeitpunkt der Abgabe
        state.answers[question.id][playerId] = { answer: value, submittedAt: Date.now() };
        accepted = true;
      });
      return accepted;
    }
    buzz(playerId, answer = null) {
      let accepted = false;
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        if (!state.questionOpen || !question || question.type !== 'buzzer') return;
        const player = state.players.find(p => p.id === playerId);
        if (!player) return;
        const result = state.questionResults[question.id] && state.questionResults[question.id].kind === 'buzzer' ? state.questionResults[question.id] : this.initialBuzzerState(question);
        if (result.status !== 'open') return;
        if ((result.eliminatedIds || []).includes(playerId)) return;
        state.answers[question.id] = state.answers[question.id] || {};
        state.answers[question.id][playerId] = { answer: Quiz.clone(answer), submittedAt: Date.now() };
        result.status = 'locked';
        result.contenderId = playerId;
        result.contenderName = player.name;
        result.contenderAnswer = Quiz.clone(answer);
        state.questionResults[question.id] = result;
        state.questionOpen = false;
        state.questionEndsAt = null;
        accepted = true;
      });
      return accepted;
    }
    markBuzzerIncorrect() {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        if (!question || question.type !== 'buzzer' || !state.questionStartedAt) throw new Error('Keine aktive Buzzer-Frage.');
        const result = state.questionResults[question.id] && state.questionResults[question.id].kind === 'buzzer' ? state.questionResults[question.id] : this.initialBuzzerState(question);
        if (!result.contenderId) throw new Error('Noch kein Spieler hat gebuzzert.');
        if (!result.eliminatedIds.includes(result.contenderId)) result.eliminatedIds.push(result.contenderId);
        const wrongPlayerId = result.contenderId;
        const penalty = Math.max(0, Number(question.penalty) || 0);
        if (penalty > 0 && !Quiz.isPractice(question, state.quiz)) { // v65: Probefrage ohne Abzug
          const wrongPlayer = state.players.find(player => player.id === wrongPlayerId);
          if (wrongPlayer) wrongPlayer.score = Math.round((Number(wrongPlayer.score) || 0) - penalty);
        }
        result.lastIncorrectId = result.contenderId;
        result.lastIncorrectAnswer = result.contenderAnswer;
        result.contenderId = '';
        result.contenderName = '';
        result.contenderAnswer = null;
        const remaining = state.players.filter(player => !result.eliminatedIds.includes(player.id));
        if (remaining.length) {
          result.status = 'open';
          result.reopenedCount = Number(result.reopenedCount || 0) + 1;
          state.questionOpen = true;
        } else {
          result.status = 'exhausted';
          state.questionOpen = false;
        }
        state.questionEndsAt = null;
        state.questionResults[question.id] = result;
      });
    }
    setPlayerScore(playerId, score) {
      this.mutate(state => {
        const player = state.players.find(p => p.id === playerId);
        if (player) player.score = Math.round(Number(score) || 0);
      });
    }
    adjustPlayerScore(playerId, delta) {
      this.mutate(state => {
        const player = state.players.find(p => p.id === playerId);
        if (player) player.score = Math.round((Number(player.score) || 0) + (Number(delta) || 0));
      });
    }
    move(direction = 1) {
      this.mutate(state => {
        const { question } = this.getCurrent(state);
        const unresolved = Boolean(question && state.questionStartedAt && !state.scoredQuestionIds.includes(question.id));
        if (unresolved) throw new Error('Bitte die aktuelle Frage zuerst auflösen.');
        state.questionOpen = false;
        state.questionEndsAt = null;
        state.stage = 0; state.stageReveal = null; state.media = null; state.game = null; state.questionStartedAt = null;
        state.standings = null; // v45
        const quiz = state.quiz.quiz;
        let ri = state.currentRoundIndex;
        let qi = state.currentQuestionIndex + direction;
        if (direction > 0) {
          while (ri < quiz.rounds.length) {
            if (qi < quiz.rounds[ri].questions.length) break;
            if (quiz.rounds[ri]) {
              const standings = state.players.slice().sort((a, b) => b.score - a.score).map(p => ({ id: p.id, name: p.name, score: p.score }));
              { const entry = { roundId: quiz.rounds[ri].id, title: quiz.rounds[ri].title, standings, at: Date.now() }; const i = state.roundSummaries.findIndex(s => s.roundId === entry.roundId); if (i >= 0) state.roundSummaries[i] = entry; else state.roundSummaries.push(entry); }
            }
            ri++; qi = 0;
          }
          if (ri >= quiz.rounds.length) {
            state.status = 'finished'; state.finishedAt = Date.now();
            ri = Math.max(0, quiz.rounds.length - 1); qi = Math.max(0, quiz.rounds[ri]?.questions.length - 1);
          }
        } else {
          while (ri >= 0 && qi < 0) { ri--; if (ri >= 0) qi = quiz.rounds[ri].questions.length - 1; }
          if (ri < 0) { ri = 0; qi = 0; }
        }
        state.currentRoundIndex = ri;
        state.currentQuestionIndex = qi;
      });
    }
    /** v45: Zwischenstand nach der Runde zeigen – Stand der Runde merken (roundSummaries) und state.standings setzen */
    showStandings() {
      this.mutate(state => {
        const round = state.quiz.quiz.rounds[state.currentRoundIndex];
        if (!round) return;
        const entry = { roundId: round.id, title: round.title, standings: state.players.slice().sort((a, b) => b.score - a.score).map(p => ({ id: p.id, name: p.name, score: p.score })), at: Date.now() };
        const i = state.roundSummaries.findIndex(x => x.roundId === entry.roundId); if (i >= 0) state.roundSummaries[i] = entry; else state.roundSummaries.push(entry);
        state.standings = { roundId: round.id, at: Date.now() };
      });
    }
    /** v28: XP und Statistiken gibt es nur online (lokal haben Spieler kein Konto) */
    saveResults() { return Promise.resolve({ local: true, eligible: false, reason: 'Im lokalen Modus gibt es keine XP.', saved: [], skipped: 0, errors: 0 }); }

    finish(extra = {}) { this.mutate(state => { state.standings = null; state.status = 'finished'; state.questionOpen = false; state.questionEndsAt = null; state.finishedAt = Date.now(); state.highlights = Array.isArray(extra.highlights) ? Quiz.clone(extra.highlights) : null; }); }
    /** v31: Nochmal spielen – gleiche Spieler, Punkte auf 0, zurück in die Lobby */
    restart() {
      this.mutate(state => {
        state.players.forEach(p => p.score = 0); state.answers = {}; state.questionResults = {}; state.scoredQuestionIds = []; state.roundSummaries = [];
        state.status = 'lobby'; state.currentRoundIndex = 0; state.currentQuestionIndex = 0;
        state.questionOpen = false; state.questionStartedAt = null; state.questionEndsAt = null;
        state.stage = 0; state.stageReveal = null; state.media = null; state.game = null; state.finishedAt = null; state.highlights = null;
        state.paused = null; state.show = null; state.standings = null; state.players.forEach(p => { p.ready = false; p.pick = null; });
      });
    }
    resetScores() { this.mutate(state => { state.players.forEach(p => p.score = 0); state.answers = {}; state.questionResults = {}; state.scoredQuestionIds = []; state.roundSummaries = []; }); }
  }

  window.SchmobinSession = SessionEngine;
})();
