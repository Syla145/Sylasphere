(function () {
  'use strict';

  /*
   * Probelauf-Bots (v53) – SylasphereBots
   * ------------------------------------------------------------------
   * Bots sind normale Spieler in einem LOKALEN Raum (session-engine.js, localStorage + BroadcastChannel).
   * Der Treiber hört auf den Spielstand und gibt für jeden Bot Antworten ab – über dieselben Wege wie ein Handy
   * (engine.submitAnswer, setPick, submitWager). Was ein Bot antwortet, entscheidet der Spielmodus selbst über
   * die optionale Funktion botAnswer(q, bot) im Typ (js/question-types/types/*.js, Helfer Kit.Bot).
   *   bot = { rng, skill, me, players, game, stage, state }
   * Fehlt botAnswer, gibt der Bot nichts ab und der Probelauf zeigt einen Hinweis.
   * Nichts davon geht nach Firebase.
   */
  const Quiz = () => window.SchmobinQuiz;
  const Show = () => window.SylasphereShow;

  // Feste, lustige Namen (einer absichtlich lang – max. 28 Zeichen wie im Spiel)
  const BOTS = [
    ['Quizzy McQuizface', '🤖'], ['Bernadette-Sophie Langenhaus', '🦄'], ['Kevin Kartoffel', '🥔'], ['Paula Pixel', '👾'],
    ['Rudi Ratefuchs', '🦊'], ['Lotte Lässig', '🦥'], ['Bodo Bluff', '🃏'], ['Mia Mitraten', '🐱'],
    ['Toni Tüftel', '🔧'], ['Hanna Hirnschmalz', '🧠'], ['Fritz Fragezeichen', '❓'], ['Elli Eule', '🦉'],
    ['Olli Orakel', '🔮'], ['Gabi Glückstreffer', '🍀'], ['Jonas Joker', '🎭'], ['Zora Zufall', '🎲']
  ];
  const MAX = BOTS.length;

  /** Kleiner, reproduzierbarer Zufall pro Bot und Frage (mulberry32) */
  function rngFrom(seedText) {
    let h = 1779033703 ^ String(seedText).length;
    for (let i = 0; i < String(seedText).length; i++) { h = Math.imul(h ^ String(seedText).charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  /** Verzögerung bis zur Antwort (ms): zufällig innerhalb der Zeit, nie ganz am Ende */
  function delayFor(rng, { now, startedAt, endsAt, speed = 1, quick = false }) {
    if (quick) return 80 + rng() * 400;
    if (endsAt && endsAt > now) { const left = endsAt - now; return Math.max(150, Math.min(left - 400, (0.15 + rng() * 0.65) * (endsAt - (startedAt || now)))); }
    return (1500 + rng() * 5500) / Math.max(1, speed); // ohne Timer: 1,5–7 s
  }
  /** Ist der Bot bei diesem Brett-Feld dran? (Brett: nur wer gewählt hat, außer bei Gemeinschaftsfeldern) */
  function mayAnswer(state, botId) {
    const show = state?.show;
    if (show?.kind === 'board' && show.phase === 'play' && show.current && !show.current.shared && !show.current.coGuess) return show.current.by === botId;
    return true;
  }

  /**
   * Treiber für einen lokalen Raum.
   * opts: { count, skill, speed, onNote(text), onChange() }
   */
  function create(engine, opts = {}) {
    const cfg = { count: clampCount(opts.count ?? 5), skill: clampSkill(opts.skill ?? 0.6), speed: [1, 2, 4].includes(Number(opts.speed)) ? Number(opts.speed) : 1, paused: false };
    const timers = new Map();      // key → timeout
    const done = new Set();        // erledigte Schlüssel (Bot + Frage + Zug)
    const missing = new Set();     // Spielmodi ohne botAnswer
    let state = engine.load();
    let sped = '';
    let unsub = null;

    function clampCount(n) { return Math.max(1, Math.min(MAX, Math.round(Number(n) || 5))); }
    function clampSkill(s) { return Math.max(0.05, Math.min(0.98, Number(s) || 0.6)); }
    const bots = (s = state) => (s?.players || []).filter(p => p.bot);
    const note = text => opts.onNote?.(text);

    /** Bots in den Raum holen / entfernen (feste Namen in fester Reihenfolge) */
    function syncPlayers() {
      const have = bots(engine.load());
      for (let i = have.length; i < cfg.count; i++) {
        const [name, avatar] = BOTS[i];
        const id = engine.joinPlayer(name, avatar);
        engine.mutate(s => { const p = s.players.find(x => x.id === id); if (p) { p.bot = true; p.botNo = i; } });
      }
      have.slice(cfg.count).forEach(p => engine.removePlayer(p.id));
    }

    function schedule(key, ms, fn) {
      if (done.has(key) || timers.has(key)) return;
      timers.set(key, setTimeout(() => { timers.delete(key); if (cfg.paused) return; try { fn(); } catch (error) { console.warn('Bot', error); } }, Math.max(0, ms)));
    }
    /** Läuft noch dieselbe Frage (gleicher Start)? Sonst verfällt ein geplanter Bot-Zug */
    const still = (qid, startedAt) => { const f = engine.load(); return Boolean(f && engine.getCurrent(f)?.question?.id === qid && f.questionStartedAt === startedAt); };
    function clearAll() { timers.forEach(t => clearTimeout(t)); timers.clear(); }

    function botCtx(q, bot, s, extra = '') {
      return { rng: rngFrom(`${bot.id}|${q.id}|${extra}|${s.stage || 0}`), skill: cfg.skill, me: bot.id, players: s.players, game: s.game || null, stage: Number(s.stage) || 0, state: s };
    }

    function onState(s) {
      state = s;
      if (!s) return;
      // Geschwindigkeit: Fragen-Timer verkürzen (nur die Zeit, nicht die Wertung)
      const cur = engine.getCurrent(s);
      const q = cur?.question;
      if (q && s.questionStartedAt && s.questionEndsAt && cfg.speed > 1) {
        const key = `${q.id}|${s.questionStartedAt}`;
        if (sped !== key) {
          sped = key;
          const ends = s.questionStartedAt + Math.round((s.questionEndsAt - s.questionStartedAt) / cfg.speed);
          if (ends < s.questionEndsAt) engine.mutate(st => { if (st.questionStartedAt === s.questionStartedAt && st.questionEndsAt) st.questionEndsAt = Math.max(Date.now() + 1500, ends); });
        }
      }
      if (cfg.paused || s.status !== 'playing') return;
      const list = bots(s);
      if (!list.length) return;
      // ---- Themen-Brett: Feld wählen / Einsatz beim Doppelfeld
      const show = s.show;
      if (show?.kind === 'board' && Show()) {
        const round = s.quiz?.quiz?.rounds?.[s.currentRoundIndex];
        const by = show.phase === 'pick' ? show.active : show.phase === 'wager' ? show.current?.by : '';
        const bot = list.find(b => b.id === by);
        if (bot && round) {
          const pk = Show().pickKey(show);
          const needs = show.phase === 'pick' ? !(bot.pick?.key === pk && bot.pick.qid) : !(bot.pick?.key === pk && bot.pick.stake != null);
          if (needs) {
            const rng = rngFrom(`${bot.id}|${pk}`);
            schedule(`board|${pk}|${show.phase}`, (900 + rng() * 1600) / cfg.speed, () => {
              if (show.phase === 'pick') {
                const free = Show().freeCells(show, round);
                const cell = free[Math.floor(rng() * free.length)];
                if (cell) engine.setPick(bot.id, { key: pk, qid: cell.qid });
              } else {
                const max = Show().maxDoubleStake(bot.score, round);
                engine.setPick(bot.id, { key: pk, stake: Math.round(max * (0.2 + rng() * 0.8) / 10) * 10 });
              }
            });
          }
        }
      }
      // ---- Einsatz-Finale: geheim setzen (vor der Frage)
      if (show?.kind === 'final' && show.phase === 'wager' && q && !s.questionStartedAt && Show()) {
        const wid = Show().wagerId(q.id);
        list.forEach(bot => {
          if (s.answers?.[wid]?.[bot.id]) return;
          const rng = rngFrom(`${bot.id}|${wid}`);
          schedule(`wager|${wid}|${bot.id}`, (700 + rng() * 2500) / cfg.speed, () => {
            const max = Show().finalMaxStake(bot.score);
            const r = rng();
            const stake = r < 0.12 ? 0 : r > 0.85 ? max : Math.round(max * (0.15 + rng() * 0.7) / 10) * 10;
            engine.submitWager(bot.id, wid, Show().clampFinal(stake, bot.score));
            done.add(`wager|${wid}|${bot.id}`);
          });
        });
      }
      if (!q || !s.questionStartedAt) return;
      if (s.scoredQuestionIds?.includes(q.id)) return;
      const def = window.SylasphereTypes?.get(q.type);
      if (!def) return;
      if (typeof def.botAnswer !== 'function') {
        if (!missing.has(q.type)) { missing.add(q.type); note(`ℹ️ „${Quiz().TYPE_LABELS?.[q.type] || q.type}“ hat noch kein Bot-Verhalten – die Bots geben hier nichts ab.`); }
        return;
      }
      const game = Quiz().gameOf?.(q);
      if (game) {
        // Reihum-Spiele: nur wer dran ist (bzw. mitspielen darf) handelt – ein Zug pro Spielstand
        if (!s.game) return;
        list.forEach(bot => {
          const ctx = botCtx(q, bot, s, `${s.game.turn}|${s.game.round}|${s.game.pos}|${s.game.phase}`);
          const answer = def.botAnswer(q, ctx);
          if (answer == null) return;
          const key = `game|${q.id}|${bot.id}|${s.game.turn ?? ''}|${s.game.round ?? ''}|${s.game.pos ?? ''}`;
          const at = s.questionStartedAt;
          schedule(key, (700 + ctx.rng() * 1500) / cfg.speed, () => { if (!still(q.id, at)) return; engine.submitAnswer(bot.id, answer); done.add(key); });
        });
        return;
      }
      // Buzzer: der Erste gewinnt; nach „falsch“ dürfen die anderen wieder
      if (def.interaction === 'buzzer') {
        const res = s.questionResults?.[q.id];
        if (!s.questionOpen || (res && res.status && res.status !== 'open')) return;
        const round = res?.reopenedCount || 0;
        list.forEach(bot => {
          if ((res?.eliminatedIds || []).includes(bot.id)) return;
          const ctx = botCtx(q, bot, s, `buzz${round}`);
          const key = `buzz|${q.id}|${round}|${bot.id}`;
          const at = s.questionStartedAt;
          schedule(key, (1200 + ctx.rng() * 6000) / cfg.speed, () => { if (!still(q.id, at)) return; engine.submitAnswer(bot.id, def.botAnswer(q, ctx)); done.add(key); });
        });
        return;
      }
      if (!s.questionOpen) return;
      const stage = Number(s.stage) || 0;
      list.forEach(bot => {
        if (!mayAnswer(s, bot.id)) return;
        if (s.answers?.[q.id]?.[bot.id]) return; // schon abgegeben
        const ctx = botCtx(q, bot, s);
        const key = `q|${q.id}|${bot.id}|${stage}`;
        schedule(key, delayFor(ctx.rng, { now: Date.now(), startedAt: s.questionStartedAt, endsAt: s.questionEndsAt, speed: cfg.speed }), () => {
          const fresh = engine.load();
          if (!still(q.id, s.questionStartedAt) || !fresh.questionOpen || fresh.answers?.[q.id]?.[bot.id]) return;
          const answer = def.botAnswer(q, botCtx(q, bot, fresh));
          if (answer == null) return; // z. B. Stufen-Modus: später einloggen
          engine.submitAnswer(bot.id, answer);
          done.add(key);
        });
      });
    }

    /** Alle Bots geben sofort ab (Steuerleiste „Bots antworten jetzt“) */
    function answerNow() {
      const s = engine.load(); state = s;
      const q = engine.getCurrent(s)?.question;
      if (!q || !s.questionStartedAt) return 0;
      const def = window.SylasphereTypes?.get(q.type);
      if (!def?.botAnswer) { note(`ℹ️ „${Quiz().TYPE_LABELS?.[q.type] || q.type}“ hat noch kein Bot-Verhalten.`); return 0; }
      let n = 0;
      clearAll(); // geplante Antworten verwerfen – jetzt sofort
      bots(s).forEach(bot => {
        if (!mayAnswer(s, bot.id)) return;
        if (!Quiz().gameOf?.(q) && s.answers?.[q.id]?.[bot.id]) return;
        const ctx = botCtx(q, bot, s, Quiz().gameOf?.(q) ? `${s.game?.turn}|${s.game?.round}|${s.game?.pos}` : '');
        let answer = def.botAnswer(q, ctx);
        if (answer == null && Quiz().stagesOf?.(q)) answer = def.botAnswer(q, Object.assign({}, ctx, { stage: 99 })); // jetzt einloggen
        if (answer == null) return;
        if (def.interaction === 'buzzer' && n) return; // nur einer drückt
        if (engine.submitAnswer(bot.id, answer) !== false) n += 1;
      });
      return n;
    }

    function start() {
      syncPlayers();
      unsub = engine.subscribe(onState);
      onState(engine.load());
    }

    return {
      start,
      get config() { return Object.assign({}, cfg); },
      setCount(n) { cfg.count = clampCount(n); syncPlayers(); },
      setSkill(sk) { cfg.skill = clampSkill(sk); },
      setSpeed(sp) { cfg.speed = [1, 2, 4].includes(Number(sp)) ? Number(sp) : 1; sped = ''; onState(engine.load()); },
      pause(on) { cfg.paused = Boolean(on); if (cfg.paused) clearAll(); else onState(engine.load()); },
      answerNow,
      reset() { clearAll(); done.clear(); },
      missingTypes: () => [...missing],
      stop() { clearAll(); unsub?.(); }
    };
  }

  window.SylasphereBots = { create, BOTS, MAX, rngFrom, delayFor, mayAnswer };
})();
