(function () {
  'use strict';

  /*
   * Design-Pakete und Szenen (v47)
   * ------------------------------------------------------------------
   * Jedes Design ist ein Ordner designs/<id>/ mit
   *   manifest.json  – { id, name, stufe: "frei"|"premium", fonts[], sounds, tokens, kulisse, scenes{}, fest, soundboard{} } – v54: fest: true = Show-Design mit eigenen Szenen, gilt auf allen Geräten (THEMES-Eintrag fest: true)
   *   scenes/        – optionale Szenen pro Spielmodus (z. B. scenes/multiple-choice.js)
   * Die Liste steht in designs/index.json. Bestehende Designs (Neon, Mario Kart …) sind Pakete ohne eigene
   * Szenen – ihr Aussehen kommt weiter aus css/themes/<id>.css und js/themes/<id>.js.
   *
   * Szenen machen nur die Darstellung: Spielmodi (js/question-types/types/*.js) liefern weiter Daten und Logik.
   * Pro Design und Spielmodus gibt es optional eine Szene mit bis zu drei Ansichten:
   *   beamer(question, container, ctx, kit)     – Beamer/Zuschauer (renderPresent bzw. Spiele am Beamer)
   *   moderator(question, container, ctx, kit)  – Mitte der Moderator-Ansicht
   *   phone(question, container, ctx, kit)      – Handy (renderPlayer)
   * Fehlt die Szene oder gibt sie false zurück, greift die bisherige Darstellung – nichts bricht.
   * Szenen-Dateien registrieren sich mit SylasphereDesigns.registerScene('<design>', '<spielmodus>', { … }).
   */
  const VIEWS = ['beamer', 'moderator', 'phone'];
  const scenes = new Map();          // "<design>|<typ>" → { beamer, moderator, phone }
  const manifests = new Map();       // id → manifest
  const loadedScripts = new Set();
  let indexPromise = null;
  const key = (design, type) => `${design}|${type}`;
  const base = () => { try { return new URL('./designs/', document.baseURI).href; } catch (_) { return './designs/'; } };

  /** Szene registrieren (aus designs/<id>/scenes/<typ>.js) */
  function registerScene(design, type, views) {
    if (!design || !type || !views) throw new Error('registerScene braucht Design, Spielmodus und Ansichten.');
    const clean = {};
    VIEWS.forEach(v => { if (typeof views[v] === 'function') clean[v] = views[v]; });
    if (views.live) clean.live = true;
    if (views.reveal === false) clean.reveal = false; // v50: Szene gestaltet nur – Lösung/Antworten zeigt weiter der Beamer darunter // v49: Beamer-Szene zeigt eingehende Antworten live (neu zeichnen, sobald jemand antwortet)
    scenes.set(key(design, type), Object.assign(scenes.get(key(design, type)) || {}, clean));
    return clean;
  }
  const activeDesign = () => (window.SylasphereThemes?.isBrand?.() ? '' : window.SylasphereThemes?.current?.() || '');
  /** Gibt es für (Design, Spielmodus, Ansicht) eine Szene? */
  function sceneFor(type, view, design = activeDesign()) {
    if (!design || !type) return null;
    const s = scenes.get(key(design, type));
    return s && typeof s[view] === 'function' ? s[view] : null;
  }
  /** v49: Soll die Beamer-Szene bei neuen Antworten neu gezeichnet werden? */
  /** v50: Zeigt die Beamer-Szene die Auflösung selbst (sonst Lösung/Antworten wie bisher darunter)? */
  function sceneOwnsReveal(type, design = activeDesign()) { const sc = design && scenes.get(key(design, type)); return Boolean(sc && typeof sc.beamer === 'function' && sc.reveal !== false); }
  function sceneLive(type, design = activeDesign()) { return Boolean(design && scenes.get(key(design, type))?.live); }
  /**
   * Versucht eine Szene zu zeichnen. → true, wenn die Szene gezeichnet hat; sonst false (dann zeichnet der Aufrufer wie bisher).
   * Fehler in einer Szene führen nie zum Absturz: es greift die bisherige Darstellung.
   */
  function render(view, question, container, ctx, kit) {
    const fn = sceneFor(question?.type, view);
    if (!fn) return false;
    try {
      const result = fn(question, container, ctx, kit);
      if (result === false) return false;
      container.dataset.scene = `${activeDesign()}:${question.type}:${view}`;
      return true;
    } catch (error) {
      console.warn('Szene fehlgeschlagen – bisherige Darstellung', error);
      return false;
    }
  }
  /** Ansicht aus dem Rendering-Kontext ableiten */
  function viewOf(ctx, fallback) {
    if (ctx?.role === 'spectator') return 'beamer';
    if (ctx?.role === 'moderator') return 'moderator';
    if (ctx?.role === 'player') return 'phone';
    return fallback;
  }

  // ---------- Bildschirme (v48) ----------
  /*
   * Neben den Szenen pro Spielmodus kann ein Design ganze Bildschirme übernehmen, die nicht zu einem Spielmodus gehören:
   *   'lobby'         – Beamer-Lobby (ctx: { state, transport })
   *   'round-intro'   – Beamer vor der Frage (ctx: { state, current }) – Runden-Start bzw. nächste Frage
   *   'player-bar'    – Beamer-Spielerleiste statt Live-Tabelle (ctx: { state, current })
   *   'standings'     – Beamer-Zwischenstand (ctx: { state, view })
   *   'ceremony'      – Beamer-Siegerehrung (ctx: { state, ranked })
   *   'phone-result'  – Handy-Ergebniskarte nach der Auflösung (ctx: { state, current, playerId, record, solution })
   * Ein Bildschirm liefert HTML (String) oder { html, key?, mount(el) } – null/false = bisherige Darstellung.
   * v68: 'progress' (ctx.progress = Quiz.progress) darf zusätzlich { header } liefern = Text statt „Runde x/y“ in der Kopfzeile ('' = keiner).
   */
  const SCREENS = ['lobby', 'round-intro', 'player-bar', 'standings', 'ceremony', 'phone-result', 'show-board', 'final-wager', 'final-reveal', 'progress']; // v50: Themen-Brett + Einsatz-Finale; v68: Fortschritt
  const screens = new Map();         // "<design>|<bildschirm>" → fn(ctx)
  function registerScreen(design, name, fn) {
    if (!design || !name || typeof fn !== 'function') throw new Error('registerScreen braucht Design, Bildschirm und Funktion.');
    screens.set(key(design, name), fn);
    return fn;
  }
  function hasScreen(name, design = activeDesign()) { return Boolean(design && screens.has(key(design, name))); }
  /** Bildschirm berechnen → { html, key, mount } oder null (Fehler → null, nie Absturz) */
  function screen(name, ctx = {}, design = activeDesign()) {
    const fn = design ? screens.get(key(design, name)) : null;
    if (!fn) return null;
    try {
      const out = fn(ctx);
      if (out == null || out === false) return null;
      const html = typeof out === 'string' ? out : String(out.html || '');
      return { html, key: out.key != null ? String(out.key) : hash(html), mount: typeof out.mount === 'function' ? out.mount : null, header: typeof out === 'object' && out.header != null ? String(out.header) : null, design, name };
    } catch (error) {
      console.warn(`Bildschirm ${name} fehlgeschlagen – bisherige Darstellung`, error);
      return null;
    }
  }
  /** Bildschirm in ein Element zeichnen (nur wenn sich etwas geändert hat). → true = gezeichnet */
  function paint(el, name, ctx = {}) {
    const out = screen(name, ctx);
    if (!out || !el) return false;
    const k = `screen:${out.design}:${name}:${out.key}`;
    if (el.dataset.renderKey !== k) {
      el.innerHTML = out.html; el.dataset.renderKey = k; el.dataset.scene = `${out.design}:${name}`;
      try { out.mount?.(el, ctx); } catch (error) { console.warn('Bildschirm-Animation fehlgeschlagen', error); }
    }
    return true;
  }
  function hash(text) { let h = 5381; const s = String(text); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return `${s.length}.${(h >>> 0).toString(36)}`; }

  // ---------- Pakete (Manifeste) ----------
  function loadIndex() {
    if (!indexPromise) indexPromise = fetch(`${base()}index.json`, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : { designs: [] })).catch(() => ({ designs: [] }));
    return indexPromise;
  }
  async function manifest(id) {
    if (manifests.has(id)) return manifests.get(id);
    const data = await fetch(`${base()}${encodeURIComponent(id)}/manifest.json`, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const m = normalizeManifest(data, id);
    manifests.set(id, m);
    return m;
  }
  /** Manifest prüfen/ergänzen (auch in Node getestet) */
  function normalizeManifest(data, id = '') {
    const m = data && typeof data === 'object' ? data : {};
    return {
      id: String(m.id || id), name: String(m.name || id), stufe: m.stufe === 'premium' ? 'premium' : 'frei',
      fonts: Array.isArray(m.fonts) ? m.fonts.map(String) : [], sounds: m.sounds ? String(m.sounds) : '',
      tokens: m.tokens ? String(m.tokens) : '', kulisse: m.kulisse ? String(m.kulisse) : '',
      scenes: m.scenes && typeof m.scenes === 'object' ? Object.fromEntries(Object.entries(m.scenes).map(([t, f]) => [String(t), String(f)])) : {},
      ready: m.ready !== false,
      // v57: eigene Soundboard-Klänge pro Knopf (Knopf-ID → eingebauter Klang oder Datei im Paket), siehe js/core/soundboard.js
      soundboard: m.soundboard && typeof m.soundboard === 'object' ? Object.fromEntries(Object.entries(m.soundboard).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [String(k), String(v).trim()])) : {}
    };
  }
  async function list() {
    const index = await loadIndex();
    return Promise.all((index.designs || []).map(id => manifest(id)));
  }
  /** Szenen eines Designs nachladen (Script-Tags aus designs/<id>/scenes/…). Ohne Szenen: nichts zu tun. */
  async function preload(id) {
    if (!id || typeof document === 'undefined') return 0;
    const m = await manifest(id);
    const files = Object.values(m.scenes || {}).filter(f => /^scenes\/[\w.-]+\.js$/.test(f));
    const already = src => [...document.scripts].some(s => s.src && s.src.split('?')[0] === src); // v48: fest eingebunden (zuschauer/spieler/moderator)
    await Promise.all(files.map(file => new Promise(resolve => {
      const src = `${base()}${id}/${file}`;
      if (loadedScripts.has(src) || already(src)) { loadedScripts.add(src); return resolve(); }
      loadedScripts.add(src);
      const s = document.createElement('script'); s.src = src; s.defer = true; s.onload = s.onerror = () => resolve();
      document.head.append(s);
    })));
    if (files.length) document.dispatchEvent(new CustomEvent('sylasphere:scenes', { detail: { id } }));
    return files.length;
  }

  window.SylasphereDesigns = { registerScene, sceneFor, sceneLive, sceneOwnsReveal, render, viewOf, registerScreen, hasScreen, screen, paint, hash, SCREENS, manifest, list, preload, normalizeManifest, VIEWS, _scenes: scenes, _screens: screens };
})();
