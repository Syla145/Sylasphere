(function () {
  'use strict';

  /*
   * Soundboard (v57)
   * ------------------------------------------------------------------
   * 8 Knöpfe für den Moderator: Applaus, Trommelwirbel, Tusch, Falsch, Richtig, Spannung, Lachen, Fanfare.
   * Alle Klänge werden im Browser erzeugt (Web Audio) – keine Dateien, keine Lizenzfragen.
   * Der Ton kommt immer am Gerät mit der Moderator-Ansicht (Laptop/Beamer-Lautsprecher), auch wenn der
   * Knopf auf der Handy-Fernbedienung gedrückt wird (die schickt nur den Befehl).
   *
   * Einstellungen pro Gerät (localStorage):
   *   sylasphere:soundboard        '1'/'0' – Soundboard an/aus (⚙️ Einstellungen, Standard an)
   *   sylasphere:soundboard-mute   '1' = stumm (Knopf in der Leiste)
   *   sylasphere:soundboard-volume 0…100 (Standard 80)
   *
   * Designs dürfen eigene Klänge pro Knopf mitbringen: Feld "soundboard" im Design-Manifest,
   *   z. B. { "applaus": "chips" } (eingebauter Klang, siehe EXTRA) oder { "tusch": "sounds/tusch.mp3" }
   *   (Datei im Design-Paket designs/<id>/, frei lizenziert, Quelle in CREDITS.md). Fehlt ein Eintrag oder
   *   lädt eine Datei nicht, klingt der Standard-Klang.
   *
   * Modell ohne DOM: ITEMS, byKey(), resolve(id, manifest) – für Tests.
   */
  const ITEMS = [
    { id: 'applaus', label: 'Applaus', icon: '👏', key: '1' },
    { id: 'trommel', label: 'Trommelwirbel', icon: '🥁', key: '2' },
    { id: 'tusch', label: 'Tusch', icon: '🎺', key: '3' },
    { id: 'falsch', label: 'Falsch', icon: '❌', key: '4' },
    { id: 'richtig', label: 'Richtig', icon: '🔔', key: '5' },
    { id: 'spannung', label: 'Spannung', icon: '😬', key: '6' },
    { id: 'lachen', label: 'Lachen', icon: '😂', key: '7' },
    { id: 'fanfare', label: 'Fanfare', icon: '🎉', key: '8' }
  ];
  const ON_KEY = 'sylasphere:soundboard';
  const MUTE_KEY = 'sylasphere:soundboard-mute';
  const VOLUME_KEY = 'sylasphere:soundboard-volume';
  const read = (key, fallback) => { try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch (_) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, String(value)); } catch (_) {} };

  const byKey = key => ITEMS.find(item => item.key === String(key)) || null;
  const byId = id => ITEMS.find(item => item.id === id) || null;
  function enabled() { return read(ON_KEY, '1') === '1'; }
  function setEnabled(on) { write(ON_KEY, on ? '1' : '0'); emit(); }
  function muted() { return read(MUTE_KEY, '0') === '1'; }
  function setMuted(on) { write(MUTE_KEY, on ? '1' : '0'); emit(); }
  function volume() { const v = Number(read(VOLUME_KEY, 80)); return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 80; }
  function setVolume(v) { const n = Math.max(0, Math.min(100, Math.round(Number(v) || 0))); write(VOLUME_KEY, n); if (master) master.gain.value = gainOf(n); emit(); return n; }
  const gainOf = v => (v / 100) * 0.9;
  const listeners = new Set();
  function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  function emit() { listeners.forEach(fn => { try { fn(status()); } catch (_) {} }); }
  function status() { return { enabled: enabled(), muted: muted(), volume: volume() }; }

  // ---------------------------------------------------------------- Audio-Bausteine
  let ctx = null;
  let master = null;
  function audio() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = gainOf(volume());
    // sanfter Begrenzer, damit Applaus + Fanfare nicht übersteuern
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    return ctx;
  }
  function unlock() { const c = audio(); if (c && c.state !== 'running') c.resume().catch(() => {}); }
  // Audio erst nach einer Berührung erlaubt (Browser-Regel) – nicht auf der Fernbedienung, die spielt nie selbst
  if (typeof document !== 'undefined' && document.addEventListener) ['pointerdown', 'keydown', 'touchend'].forEach(type => document.addEventListener(type, () => { if (enabled() && document.body?.dataset.role !== 'remote') unlock(); }, { capture: true, passive: true }));

  function tone(c, { f = 440, at = 0, d = 0.2, type = 'sine', v = 0.4, to = null, vib = 0, vibRate = 6, attack = 0.01, release = null }) {
    const t0 = c.currentTime + at;
    const osc = c.createOscillator(); const g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + d);
    if (vib) { const lfo = c.createOscillator(); const lg = c.createGain(); lfo.frequency.value = vibRate; lg.gain.value = vib; lfo.connect(lg).connect(osc.frequency); lfo.start(t0); lfo.stop(t0 + d + 0.05); }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + attack);
    g.gain.setValueAtTime(v, t0 + Math.max(attack, d - (release ?? d * 0.4)));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    osc.connect(g).connect(master);
    osc.start(t0); osc.stop(t0 + d + 0.05);
  }
  let noiseBuffer = null;
  function noiseSource(c) {
    if (!noiseBuffer) { noiseBuffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const src = c.createBufferSource(); src.buffer = noiseBuffer; src.loop = true; return src;
  }
  /** Rauschen durch einen Filter: Klatschen, Becken, Snare, Chips */
  function hit(c, { at = 0, d = 0.08, v = 0.4, type = 'bandpass', f = 1500, q = 1, decay = 'exp' }) {
    const t0 = c.currentTime + at;
    const src = noiseSource(c); const filter = c.createBiquadFilter(); const g = c.createGain();
    filter.type = type; filter.frequency.value = f; filter.Q.value = q;
    g.gain.setValueAtTime(v, t0);
    if (decay === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); else g.gain.linearRampToValueAtTime(0.0001, t0 + d);
    src.connect(filter).connect(g).connect(master);
    src.start(t0, Math.random()); src.stop(t0 + d + 0.02);
  }

  // ---------------------------------------------------------------- Standard-Klänge
  const rand = (a, b) => a + Math.random() * (b - a);
  const BUILTIN = {
    // viele einzelne Klatscher, erst dicht, dann ausklingend (~2,8 s)
    applaus: c => {
      for (let i = 0; i < 140; i++) {
        const at = Math.pow(Math.random(), 1.6) * 2.6;
        const fade = 1 - at / 3;
        hit(c, { at, d: rand(0.03, 0.07), v: rand(0.5, 1.1) * fade, f: rand(900, 2600), q: rand(0.8, 2) });
      }
      hit(c, { at: 0, d: 2.8, v: 0.18, type: 'bandpass', f: 1400, q: 0.5, decay: 'lin' });
    },
    // Snare-Wirbel 2 s, lauter werdend, Abschluss mit Becken
    trommel: c => {
      const n = 46;
      for (let i = 0; i < n; i++) hit(c, { at: i * 0.044, d: 0.06, v: 0.08 + (i / n) * 0.3, type: 'highpass', f: 1800, q: 0.7 });
      tone(c, { f: 110, at: 2.05, d: 0.25, type: 'sine', v: 0.6, to: 60 });
      hit(c, { at: 2.05, d: 1.4, v: 0.35, type: 'highpass', f: 5000, q: 0.5 });
    },
    // „Ba-dum-tss“
    tusch: c => {
      tone(c, { f: 180, d: 0.16, type: 'sine', v: 0.55, to: 120 });
      hit(c, { d: 0.1, v: 0.25, type: 'highpass', f: 1600 });
      tone(c, { f: 130, at: 0.2, d: 0.2, type: 'sine', v: 0.6, to: 80 });
      tone(c, { f: 60, at: 0.42, d: 0.3, type: 'sine', v: 0.6, to: 40 });
      hit(c, { at: 0.42, d: 1.3, v: 0.4, type: 'highpass', f: 6000, q: 0.4 });
    },
    // trauriges „wah wah wah waaah“ (Posaune)
    falsch: c => {
      [[392, 0], [370, 0.38], [349, 0.76]].forEach(([f, at]) => tone(c, { f, at, d: 0.34, type: 'sawtooth', v: 0.22, vib: 4, attack: 0.03 }));
      tone(c, { f: 330, at: 1.14, d: 1.1, type: 'sawtooth', v: 0.22, to: 300, vib: 9, vibRate: 7, attack: 0.03 });
    },
    // heller Gong/Ding mit Obertönen
    richtig: c => {
      [[1318, 0.45], [2637, 0.15], [3951, 0.07]].forEach(([f, v]) => tone(c, { f, d: 1.4, type: 'sine', v, attack: 0.005, release: 1.35 }));
      [[1760, 0.35], [3520, 0.1]].forEach(([f, v]) => tone(c, { f, at: 0.12, d: 1.5, type: 'sine', v, attack: 0.005, release: 1.45 }));
    },
    // dunkler Spannungston, langsam anschwellend mit Tremolo (~3 s)
    spannung: c => {
      [110, 116.5, 165].forEach(f => tone(c, { f, d: 3, type: 'sawtooth', v: 0.08, attack: 1.6, release: 0.6, vib: 1.5, vibRate: 5 }));
      for (let i = 0; i < 10; i++) tone(c, { f: 55, at: i * 0.3, d: 0.18, type: 'sine', v: 0.25 + i * 0.03 });
    },
    // „Ha-ha-ha“: kurze Stöße mit fallender Tonhöhe, zwei Stimmen
    lachen: c => {
      for (let i = 0; i < 7; i++) {
        const at = i * 0.17; const f = 320 - i * 14;
        tone(c, { f, at, d: 0.12, type: 'triangle', v: 0.35, to: f * 0.85, attack: 0.01 });
        hit(c, { at, d: 0.1, v: 0.12, f: 1200, q: 2 });
      }
      for (let i = 0; i < 5; i++) tone(c, { f: 460 - i * 20, at: 0.08 + i * 0.21, d: 0.11, type: 'triangle', v: 0.2, to: 380 - i * 20 });
    },
    // Blechbläser-Fanfare
    fanfare: c => {
      const notes = [[523, 0, 0.14], [523, 0.15, 0.14], [523, 0.3, 0.14], [659, 0.45, 0.3], [784, 0.8, 0.22], [659, 1.05, 0.16], [784, 1.24, 0.9]];
      notes.forEach(([f, at, d]) => { tone(c, { f, at, d, type: 'sawtooth', v: 0.16, attack: 0.02 }); tone(c, { f: f * 2, at, d, type: 'square', v: 0.05, attack: 0.02 }); });
      [523, 659, 784].forEach(f => tone(c, { f: f / 2, at: 1.24, d: 0.9, type: 'triangle', v: 0.14 }));
      hit(c, { at: 1.24, d: 1, v: 0.18, type: 'highpass', f: 5000, q: 0.4 });
    }
  };
  /** Zusätzliche eingebaute Klänge, die Designs im Manifest wählen können */
  const EXTRA = {
    // Casino: Chips klackern auf den Tisch (statt Applaus)
    chips: c => {
      for (let i = 0; i < 26; i++) {
        const at = i * rand(0.035, 0.07) + (i > 18 ? 0.25 : 0);
        hit(c, { at, d: rand(0.02, 0.05), v: rand(0.9, 1.4), f: rand(2600, 4200), q: rand(6, 12) });
        tone(c, { f: rand(2200, 3400), at, d: 0.04, type: 'sine', v: 0.18 });
      }
    },
    // Casino: Jackpot-Glöckchen (statt Fanfare)
    jackpot: c => { for (let i = 0; i < 14; i++) tone(c, { f: [1568, 2093, 2637][i % 3], at: i * 0.09, d: 0.35, type: 'sine', v: 0.25, attack: 0.004 }); },
    // Casino: Roulette-Kugel klackert aus (statt Trommelwirbel)
    roulette: c => { let t = 0; for (let i = 0; i < 24; i++) { t += 0.04 + i * 0.006; hit(c, { at: t, d: 0.03, v: 0.8, f: 3000, q: 8 }); } tone(c, { f: 1800, at: t + 0.05, d: 0.25, type: 'sine', v: 0.35 }); },
    // v58 Gameday: Jubel der Menge – breites Rauschen schwillt an, dazu verstreute „Hey!“-Rufe und Klatscher (~3 s)
    menge: c => {
      hit(c, { at: 0, d: 3, v: 0.32, type: 'bandpass', f: 700, q: 0.4, decay: 'lin' });
      hit(c, { at: 0.15, d: 2.6, v: 0.22, type: 'bandpass', f: 1600, q: 0.6, decay: 'lin' });
      for (let i = 0; i < 14; i++) { const at = rand(0.1, 1.8); const f = rand(260, 520); tone(c, { f, at, d: rand(0.25, 0.5), type: 'sawtooth', v: 0.05, to: f * rand(1.1, 1.35), attack: 0.04 }); }
      for (let i = 0; i < 70; i++) hit(c, { at: Math.pow(Math.random(), 1.3) * 2.4, d: rand(0.03, 0.06), v: rand(0.3, 0.7), f: rand(1000, 2400), q: rand(0.8, 2) });
    },
    // v58 Gameday: Trommelwirbel einer Marching-Band (Snare + große Trommel) mit Schlag am Ende
    drumline: c => {
      for (let i = 0; i < 40; i++) hit(c, { at: i * 0.045, d: 0.05, v: 0.1 + (i / 40) * 0.35, type: 'highpass', f: 2000, q: 0.7 });
      [0, 0.45, 0.9, 1.35].forEach(at => tone(c, { f: 90, at, d: 0.22, type: 'sine', v: 0.45, to: 50 }));
      tone(c, { f: 100, at: 1.85, d: 0.4, type: 'sine', v: 0.7, to: 45 });
      hit(c, { at: 1.85, d: 1.2, v: 0.4, type: 'highpass', f: 5000, q: 0.4 });
    },
    // v58 Gameday: Air-Horn – drei Stöße aus verstimmten Sägezähnen
    airhorn: c => {
      [[0, 0.32], [0.4, 0.32], [0.8, 0.9]].forEach(([at, d]) => [466, 470, 233, 699].forEach((f, k) => tone(c, { f, at, d, type: 'sawtooth', v: k === 2 ? 0.14 : 0.1, attack: 0.015, release: 0.05, vib: k === 1 ? 3 : 0 })));
    },
    // v58 Gameday: Schiri-Pfiff (kurz-kurz-lang) mit Triller
    pfiff: c => {
      [[0, 0.14], [0.22, 0.14], [0.44, 0.75]].forEach(([at, d]) => { tone(c, { f: 2900, at, d, type: 'sine', v: 0.28, vib: 140, vibRate: 28, attack: 0.008, release: 0.03 }); tone(c, { f: 2965, at, d, type: 'sine', v: 0.16, vib: 120, vibRate: 31, attack: 0.008, release: 0.03 }); hit(c, { at, d, v: 0.12, f: 3000, q: 4, decay: 'lin' }); });
    },
    // v58 Gameday: Stadion-Orgel – aufsteigender Lauf zum Anfeuern (eigene Tonfolge)
    stadionorgel: c => {
      [[392, 0, 0.16], [494, 0.18, 0.16], [587, 0.36, 0.16], [784, 0.54, 0.34], [587, 0.95, 0.14], [784, 1.12, 0.6]].forEach(([f, at, d]) => { tone(c, { f, at, d, type: 'square', v: 0.07, attack: 0.01 }); tone(c, { f: f * 2, at, d, type: 'sine', v: 0.08, attack: 0.01 }); tone(c, { f: f / 2, at, d, type: 'triangle', v: 0.1, attack: 0.01 }); });
    },
    // v58 Gameday: Marsch-Fanfare mit großer Trommel und Becken
    marschfanfare: c => {
      const notes = [[392, 0, 0.12], [523, 0.14, 0.12], [659, 0.28, 0.12], [784, 0.42, 0.36], [659, 0.82, 0.12], [784, 0.96, 0.9]];
      notes.forEach(([f, at, d]) => { tone(c, { f, at, d, type: 'sawtooth', v: 0.15, attack: 0.02 }); tone(c, { f: f * 1.5, at, d, type: 'square', v: 0.04, attack: 0.02 }); });
      [0, 0.42, 0.96].forEach(at => tone(c, { f: 85, at, d: 0.25, type: 'sine', v: 0.5, to: 50 }));
      hit(c, { at: 0.96, d: 1.2, v: 0.25, type: 'highpass', f: 5000, q: 0.4 });
    },
    // v64 Winterzauber: Schlittenglöckchen – helle, verstimmte Glöckchen im Galopp-Rhythmus, lauter werdend (~2 s)
    schlittenglocken: c => {
      for (let i = 0; i < 24; i++) {
        const at = i * 0.085 + (i % 2 ? 0.02 : 0); const v = 0.05 + (i / 24) * 0.12;
        [2637, 3136, 3520].forEach((f, k) => tone(c, { f: f * rand(0.99, 1.01), at: at + k * 0.006, d: 0.18, type: 'sine', v: v * (k ? 0.5 : 1), attack: 0.002 }));
        hit(c, { at, d: 0.05, v: v * 1.6, type: 'highpass', f: 6000, q: 0.6 });
      }
      [2093, 2637, 3136].forEach(f => tone(c, { f, at: 2.05, d: 1.1, type: 'sine', v: 0.14, attack: 0.003, release: 1 }));
    },
    // v64 Winterzauber: Kaminknistern – tiefes Feuerrauschen mit unregelmäßigen Knackern (~3 s)
    kaminknistern: c => {
      hit(c, { at: 0, d: 3, v: 0.16, type: 'lowpass', f: 500, q: 0.5, decay: 'lin' });
      let at = 0.05;
      while (at < 2.9) { hit(c, { at, d: rand(0.01, 0.03), v: rand(0.5, 1.2), type: 'bandpass', f: rand(1800, 5200), q: rand(3, 9) }); at += Math.pow(Math.random(), 2) * 0.35 + 0.02; }
    },
    // v64 Winterzauber: „Ho-ho“ – zwei tiefe, weiche Akkordstöße (ohne Stimme)
    hoho: c => {
      [[0, 0.32], [0.42, 0.6]].forEach(([at, d]) => [98, 123.5, 147, 196].forEach((f, k) => tone(c, { f, at, d, type: k ? 'triangle' : 'sawtooth', v: k ? 0.16 : 0.08, attack: 0.03, release: 0.15, to: f * 0.97 })));
    },
    // v64 Winterzauber: Glockenschlag – große Kirchenglocke mit langem Nachklang
    glockenschlag: c => {
      [[392, 0.4], [784, 0.18], [1083, 0.12], [1568, 0.07], [196, 0.22]].forEach(([f, v]) => tone(c, { f, d: 3, type: 'sine', v, attack: 0.004, release: 2.9 }));
      hit(c, { d: 0.08, v: 0.25, type: 'bandpass', f: 1200, q: 2 });
    },
    // v64 Winterzauber: Spieluhr-Fanfare – eigene, helle Tonfolge (keine Melodie eines bekannten Liedes)
    spieluhr: c => {
      [[784, 0], [988, 0.16], [1175, 0.32], [1568, 0.48], [1318, 0.72], [1175, 0.88], [1568, 1.04], [1976, 1.3]].forEach(([f, at], i) => {
        tone(c, { f, at, d: i === 7 ? 1.3 : 0.5, type: 'triangle', v: 0.2, attack: 0.003, release: i === 7 ? 1.25 : 0.45 });
        tone(c, { f: f * 2, at, d: 0.3, type: 'sine', v: 0.06, attack: 0.003 });
      });
      [392, 494, 587].forEach(f => tone(c, { f, at: 1.3, d: 1.3, type: 'sine', v: 0.08, attack: 0.01, release: 1.2 }));
    }
  };

  // ---------------------------------------------------------------- Design-Klänge
  let designId = '';
  let designMap = {};
  const fileCache = new Map(); // url → Promise<AudioBuffer|null>
  /** Was spielt Knopf id im Design? → { kind: 'builtin'|'extra'|'file', name|url } (ohne DOM, für Tests) */
  function resolve(id, manifest) {
    const entry = manifest && manifest.soundboard && typeof manifest.soundboard === 'object' ? manifest.soundboard[id] : null;
    if (typeof entry === 'string' && entry.trim()) {
      const name = entry.trim();
      if (EXTRA[name]) return { kind: 'extra', name };
      if (BUILTIN[name]) return { kind: 'builtin', name };
      if (/^[\w./-]+\.(mp3|ogg|wav|m4a)$/i.test(name) && !name.includes('..')) return { kind: 'file', url: `./designs/${manifest.id}/${name.replace(/^\.\//, '')}` };
    }
    return { kind: 'builtin', name: id };
  }
  async function setDesign(id) {
    designId = String(id || '');
    designMap = {};
    if (!designId || !window.SylasphereDesigns?.manifest) return;
    try { const m = await window.SylasphereDesigns.manifest(designId); if (m && m.id === designId) designMap = m; } catch (_) {}
  }
  function loadFile(c, url) {
    if (!fileCache.has(url)) fileCache.set(url, fetch(url).then(r => (r.ok ? r.arrayBuffer() : null)).then(buf => (buf ? new Promise(res => c.decodeAudioData(buf, res, () => res(null))) : null)).catch(() => null));
    return fileCache.get(url);
  }

  // ---------------------------------------------------------------- Abspielen
  const lastPlayed = new Map();
  /** Spielt einen Knopf. Rückgabe: true = gespielt, sonst Grund ('off', 'muted', 'unknown', 'audio') */
  function play(id) {
    const item = byId(id);
    if (!item) return 'unknown';
    if (!enabled()) return 'off';
    if (muted()) return 'muted';
    const c = audio();
    if (!c) return 'audio';
    if (c.state !== 'running') c.resume().catch(() => {});
    const now = Date.now();
    if (now - (lastPlayed.get(id) || 0) < 150) return true; // Doppelklick/zweites Gerät gleichzeitig
    lastPlayed.set(id, now);
    const how = resolve(id, designMap);
    try {
      if (how.kind === 'extra') EXTRA[how.name](c);
      else if (how.kind === 'file') {
        loadFile(c, how.url).then(buffer => {
          if (!buffer) { BUILTIN[id](c); return; }
          const src = c.createBufferSource(); src.buffer = buffer; src.connect(master); src.start();
        });
      } else BUILTIN[how.name](c);
    } catch (_) { return 'audio'; }
    flash(id);
    return true;
  }

  // ---------------------------------------------------------------- Leiste (Moderator-Ansicht)
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  /** HTML der Leiste; showKeys = Tastenkürzel anzeigen (Laptop) */
  function barHTML({ showKeys = true, compact = false } = {}) {
    const s = status();
    const buttons = ITEMS.map(item => `<button type="button" class="sb-btn" data-sound="${item.id}" title="${esc(item.label)}${showKeys ? ` (Taste ${item.key})` : ''}"><span class="sb-icon" aria-hidden="true">${item.icon}</span><span class="sb-label">${esc(item.label)}</span>${showKeys ? `<kbd>${item.key}</kbd>` : ''}</button>`).join('');
    return `<div class="soundboard${compact ? ' is-compact' : ''}${s.muted ? ' is-muted' : ''}${s.enabled ? '' : ' is-off'}" role="group" aria-label="Soundboard">
      <div class="sb-grid">${buttons}</div>
      <div class="sb-controls"><button type="button" class="sb-mute" data-sound-mute aria-pressed="${s.muted}">${s.muted ? '🔇 Stumm' : '🔊 Ton an'}</button><label class="sb-volume"><span class="sr-only">Lautstärke Soundboard</span><input type="range" min="0" max="100" step="5" value="${s.volume}" data-sound-volume aria-label="Lautstärke Soundboard"><b data-sound-volume-value>${s.volume} %</b></label>${s.enabled ? '' : '<small class="sb-off">Soundboard in ⚙️ ausgeschaltet</small>'}</div>
    </div>`;
  }
  /**
   * Leiste in ein Element setzen. opts.onPress(id) statt selbst abzuspielen (Fernbedienung → Befehl an den Laptop),
   * opts.onMute(bool), opts.onVolume(n) entsprechend.
   */
  function mount(el, opts = {}) {
    if (!el) return null;
    const draw = () => { el.innerHTML = barHTML(opts); };
    draw();
    el.addEventListener('click', event => {
      const b = event.target.closest('[data-sound]');
      if (b) { if (opts.onPress) opts.onPress(b.dataset.sound); else play(b.dataset.sound); return; }
      if (event.target.closest('[data-sound-mute]')) { const next = !(opts.status ? opts.status().muted : muted()); if (opts.onMute) opts.onMute(next); else setMuted(next); if (!opts.status) draw(); }
    });
    el.addEventListener('input', event => {
      const r = event.target.closest('[data-sound-volume]');
      if (!r) return;
      const label = el.querySelector('[data-sound-volume-value]'); if (label) label.textContent = `${r.value} %`;
      if (opts.onVolume) opts.onVolume(Number(r.value)); else setVolume(r.value);
    });
    const off = opts.status ? null : onChange(() => { if (!el.contains(document.activeElement) || document.activeElement?.type !== 'range') draw(); });
    return { redraw: draw, destroy: () => off?.() };
  }
  /** Tastenkürzel 1–8 (nur wenn nicht in einem Eingabefeld) */
  function bindKeys(isActive = () => true) {
    document.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;
      const item = byKey(event.key);
      if (!item || !isActive()) return;
      event.preventDefault();
      play(item.id);
    });
  }
  function flash(id) {
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    document.querySelectorAll(`.soundboard [data-sound="${id}"]`).forEach(b => { b.classList.remove('is-playing'); void b.offsetWidth; b.classList.add('is-playing'); });
  }

  window.SylasphereSoundboard = { ITEMS, byKey, byId, resolve, play, unlock, setDesign, enabled, setEnabled, muted, setMuted, volume, setVolume, status, onChange, barHTML, mount, bindKeys, EXTRA: Object.keys(EXTRA), BUILTIN: Object.keys(BUILTIN) };
})();
