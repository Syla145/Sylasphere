(function () {
  'use strict';

  /*
   * Design-Pakete und Szenen (v47)
   * ------------------------------------------------------------------
   * Jedes Design ist ein Ordner designs/<id>/ mit
   *   manifest.json  – { id, name, stufe: "frei"|"premium", fonts[], sounds, tokens, kulisse, scenes{} }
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
      ready: m.ready !== false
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
    await Promise.all(files.map(file => new Promise(resolve => {
      const src = `${base()}${id}/${file}`;
      if (loadedScripts.has(src)) return resolve();
      loadedScripts.add(src);
      const s = document.createElement('script'); s.src = src; s.defer = true; s.onload = s.onerror = () => resolve();
      document.head.append(s);
    })));
    if (files.length) document.dispatchEvent(new CustomEvent('sylasphere:scenes', { detail: { id } }));
    return files.length;
  }

  window.SylasphereDesigns = { registerScene, sceneFor, render, viewOf, manifest, list, preload, normalizeManifest, VIEWS, _scenes: scenes };
})();
