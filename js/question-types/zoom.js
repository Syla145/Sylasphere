(function () {
  'use strict';

  /*
   * Bild-Zoom für Punktlandung und Hotspot (v52) – SylasphereZoom
   * ------------------------------------------------------------------
   * Der Bildrahmen (.hotspot-stage) bekommt eine Ebene .zoom-layer mit Bild + Markierungen.
   * Gezoomt wird nur die Ansicht (CSS-Transform der Ebene). Positionen und Kreise bleiben in %
   * des Bildes – Zoom ändert nie die Wertung.
   *
   *   Ansicht v = { s, x, y }: Vergrößerung s (1…4) und Verschiebung x/y in % der Rahmengröße.
   *   Bildpunkt c (in %) erscheint im Rahmen bei p = x + c · s.
   *
   * Gesten (Handy): zwei Finger = zoomen + verschieben, ein Finger = verschieben (wenn gezoomt),
   * Doppeltipp = 2× an der Stelle, Tippen/Ziehen = Punkt setzen (mit Lupe über dem Finger).
   * Maus: Strg + Mausrad zoomt (gezoomt auch ohne Strg), Knöpfe „−“, „+“, „⤢ Ganzes Bild“.
   * Beamer: focus() zeigt bei der Auflösung einen festen Ausschnitt (keine Gesten).
   */
  const MAX = 4;
  // Ansicht pro Frage merken: die Spieleransicht wird nach jeder Antwort neu gezeichnet – der Zoom bleibt
  const memory = new Map();
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const round = v => Math.round(v * 1000) / 1000;

  // ---------------------------------------------------------------- Rechnung (ohne DOM, getestet)
  function clampView(v, max = MAX) {
    const s = clamp(Number(v?.s) || 1, 1, max);
    const lo = 100 - 100 * s;
    return { s: round(s), x: round(clamp(Number(v?.x) || 0, lo, 0)), y: round(clamp(Number(v?.y) || 0, lo, 0)) };
  }
  /** Zoom um Faktor f; der Rahmenpunkt (px, py in %) bleibt unter dem Finger */
  function zoomAt(v, px, py, f, max = MAX) {
    const s2 = clamp(v.s * f, 1, max);
    const cx = (px - v.x) / v.s, cy = (py - v.y) / v.s;
    return clampView({ s: s2, x: px - cx * s2, y: py - cy * s2 }, max);
  }
  /** Ansicht, die den Bildpunkt (cx, cy in %) mittig zeigt */
  const focusView = (cx, cy, s, max = MAX) => clampView({ s, x: 50 - cx * s, y: 50 - cy * s }, max);
  /** Rahmenpunkt (in %) → Bildpunkt (in %) */
  const toImage = (v, px, py) => ({ x: (px - v.x) / v.s, y: (py - v.y) / v.s });
  /** Beamer: Vergrößerung für die Auflösung – sehr kleine Kreise (Radius in % der Bildbreite) groß zeigen */
  function revealScale(rad) {
    const r = Number(rad);
    if (!(r > 0)) return 1;
    const s = clamp(10 / r, 1, MAX);
    return s < 1.25 ? 1 : round(s);
  }
  /** Doppeltipp: 2× an der Stelle; weiter verdoppeln; ganz drin → zurück aufs ganze Bild */
  const doubleTapView = (v, px, py, max = MAX) => (v.s >= max - 0.01 ? clampView({ s: 1 }) : zoomAt(v, px, py, v.s < 2 ? 2 / v.s : 2, max));

  // ---------------------------------------------------------------- DOM
  const transformOf = v => `translate(${v.x}%, ${v.y}%) scale(${v.s})`;
  function ensureLayer(stage) {
    let layer = stage.querySelector(':scope > .zoom-layer');
    if (layer) return layer;
    layer = document.createElement('div'); layer.className = 'zoom-layer';
    layer.append(...[...stage.childNodes]);
    stage.append(layer);
    return layer;
  }
  function paint(stage, layer, v) {
    layer.style.transform = v.s > 1 ? transformOf(v) : '';
    stage.style.setProperty('--zoom', String(v.s));
    stage.style.setProperty('--inv', String(round(1 / v.s)));
    stage.classList.toggle('is-zoomed', v.s > 1);
  }

  /** Beamer/Moderator: fester Ausschnitt um einen Bildpunkt (keine Gesten) */
  function focus(stage, cx, cy, s) {
    const layer = ensureLayer(stage);
    const v = focusView(Number(cx) || 50, Number(cy) || 50, s);
    paint(stage, layer, v);
    stage.classList.add('is-focus');
    return v;
  }

  /**
   * Interaktiver Zoom.
   * opts.onPoint(point | null, phase)  point = { x, y } in % des Bildes; phase: 'start' | 'move' | 'resize' | 'end' | 'undo'
   * opts.hitTest(point, pxPerPct) → 'move' | 'resize' | null   (Finger auf eigener Markierung/Kreisrand?)
   * opts.readOnly → nur zoomen/verschieben
   * Rückgabe: { controls, view, set(v), reset(), destroy() }
   */
  function attach(stage, opts = {}) {
    const layer = ensureLayer(stage);
    const max = opts.max || MAX;
    const key = opts.key ? String(opts.key) : '';
    let view = clampView(key && memory.has(key) ? memory.get(key) : { s: 1 }, max);
    const pointers = new Map();
    let mode = '';          // '', 'pinch', 'pan', 'pending', 'mark', 'move', 'resize'
    let start = null;       // Startdaten der Geste
    let lastTap = null;     // { t, x, y } für Doppeltipp
    let holdTimer = 0;
    stage.classList.add('is-zoomable');

    const rect = () => stage.getBoundingClientRect();
    const framePct = (cx, cy) => { const r = rect(); return { x: (cx - r.left) / Math.max(1, r.width) * 100, y: (cy - r.top) / Math.max(1, r.height) * 100 }; };
    const imagePoint = (cx, cy) => { const p = framePct(cx, cy); const c = toImage(view, p.x, p.y); return { x: round(clamp(c.x, 0, 100)), y: round(clamp(c.y, 0, 100)) }; };
    const pxPerPct = () => rect().width / 100 * view.s;
    const set = v => { view = clampView(v, max); paint(stage, layer, view); if (key) { memory.set(key, view); if (memory.size > 20) memory.delete(memory.keys().next().value); } level.textContent = `${Number(view.s.toFixed(1)).toString().replace('.', ',')}×`; minus.disabled = view.s <= 1.001; plus.disabled = view.s >= max - 0.001; fit.disabled = view.s <= 1.001; };

    // ---- Knöpfe unter dem Bild (≥ 44 px)
    const controls = document.createElement('div'); controls.className = 'zoom-controls';
    const btn = (label, aria, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn zoom-btn'; b.textContent = label; b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; };
    const minus = btn('−', 'Verkleinern', () => set(zoomAt(view, 50, 50, 1 / 1.6, max)));
    const plus = btn('+', 'Vergrößern', () => set(zoomAt(view, 50, 50, 1.6, max)));
    const fit = btn('⤢ Ganzes Bild', 'Ganzes Bild zeigen', () => set({ s: 1 }));
    const level = document.createElement('span'); level.className = 'zoom-level'; level.setAttribute('aria-live', 'polite');
    controls.append(minus, level, plus, fit);

    // ---- Lupe über dem Finger
    let loupe = null;
    const LOUPE = 128, LOUPE_ZOOM = 2;
    function showLoupe(cx, cy) {
      if (opts.loupe === false) return;
      if (!loupe || !loupe.isConnected) { // eine gemeinsame Lupe für die ganze Seite
        loupe = document.querySelector('body > .zoom-loupe');
        if (!loupe) { loupe = document.createElement('div'); loupe.className = 'zoom-loupe'; loupe.setAttribute('aria-hidden', 'true'); document.body.append(loupe); }
      }
      const r = rect();
      const k = view.s * LOUPE_ZOOM;
      const lx = (cx - r.left - view.x / 100 * r.width) / view.s;   // Fingerpunkt in Ebenen-Koordinaten (px, ungezoomt)
      const ly = (cy - r.top - view.y / 100 * r.height) / view.s;
      const clone = layer.cloneNode(true);
      clone.removeAttribute('id');
      clone.style.cssText = `position:absolute;left:0;top:0;width:${r.width}px;height:${r.height}px;transform-origin:0 0;transform:translate(${LOUPE / 2 - lx * k}px, ${LOUPE / 2 - ly * k}px) scale(${k})`;
      loupe.replaceChildren(clone);
      loupe.style.setProperty('--inv', String(round(1 / k)));
      const above = cy - LOUPE - 36 > 4;
      loupe.style.left = `${clamp(cx - LOUPE / 2, 4, window.innerWidth - LOUPE - 4)}px`;
      loupe.style.top = `${above ? cy - LOUPE - 36 : cy + 36}px`;
      loupe.hidden = false;
    }
    const hideLoupe = () => { if (loupe) loupe.hidden = true; };

    // ---- Gesten
    const pinchInfo = () => { const [a, b] = [...pointers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
    const cancelMark = () => { if (['mark', 'move', 'resize'].includes(mode)) opts.onPoint?.(null, 'undo'); hideLoupe(); };
    function onDown(e) {
      if (e.button > 0) return;
      try { stage.setPointerCapture?.(e.pointerId); } catch (_) { /* z. B. bereits beendeter Zeiger */ }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      clearTimeout(holdTimer);
      if (pointers.size === 2) {
        cancelMark();
        mode = 'pinch'; const p = pinchInfo(); start = { d: p.d, view, mid: framePct(p.mx, p.my) };
        return;
      }
      if (pointers.size > 2) return;
      start = { x: e.clientX, y: e.clientY, t: Date.now(), view };
      const hit = opts.readOnly ? null : opts.hitTest?.(imagePoint(e.clientX, e.clientY), pxPerPct());
      if (hit) { mode = hit; opts.onPoint?.(imagePoint(e.clientX, e.clientY), 'start'); showLoupe(e.clientX, e.clientY); return; }
      if (view.s > 1 || opts.readOnly) {
        mode = 'pending';
        if (!opts.readOnly) holdTimer = setTimeout(() => { if (mode === 'pending') { mode = 'mark'; opts.onPoint?.(imagePoint(start.x, start.y), 'start'); showLoupe(start.x, start.y); } }, 320);
        return;
      }
      mode = 'mark';
      opts.onPoint?.(imagePoint(e.clientX, e.clientY), 'start');
      showLoupe(e.clientX, e.clientY);
    }
    function onMove(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (mode === 'pinch' && pointers.size >= 2) {
        const p = pinchInfo(); const mid = framePct(p.mx, p.my);
        const scaled = zoomAt(start.view, start.mid.x, start.mid.y, p.d / Math.max(1, start.d), max);
        set({ s: scaled.s, x: scaled.x + (mid.x - start.mid.x), y: scaled.y + (mid.y - start.mid.y) });
        return;
      }
      if (mode === 'pending' && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) { clearTimeout(holdTimer); mode = 'pan'; }
      if (mode === 'pan') {
        const r = rect();
        set({ s: start.view.s, x: start.view.x + (e.clientX - start.x) / r.width * 100, y: start.view.y + (e.clientY - start.y) / r.height * 100 });
        return;
      }
      if (mode === 'mark' || mode === 'move' || mode === 'resize') {
        opts.onPoint?.(imagePoint(e.clientX, e.clientY), mode === 'resize' ? 'resize' : 'move');
        showLoupe(e.clientX, e.clientY);
      }
    }
    function onUp(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      clearTimeout(holdTimer);
      if (mode === 'pinch') { if (!pointers.size) mode = ''; else { mode = 'pan-wait'; } return; }
      if (mode === 'pan-wait') { mode = ''; return; }
      const tap = start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10 && Date.now() - start.t < 350;
      const now = Date.now();
      const double = tap && lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
      if (double) {
        lastTap = null;
        if (mode === 'mark' || mode === 'move') opts.onPoint?.(null, 'undo'); // zweites Tippen setzt keinen Punkt
        opts.onPoint?.(null, 'undo');                                           // … und das erste auch nicht
        hideLoupe();
        const p = framePct(e.clientX, e.clientY);
        set(doubleTapView(view, p.x, p.y, max));
        mode = ''; return;
      }
      lastTap = tap ? { t: now, x: e.clientX, y: e.clientY } : null;
      if (mode === 'pending' && tap && !opts.readOnly) { opts.onPoint?.(imagePoint(e.clientX, e.clientY), 'start'); opts.onPoint?.(imagePoint(e.clientX, e.clientY), 'end'); }
      else if (mode === 'mark' || mode === 'move' || mode === 'resize') opts.onPoint?.(imagePoint(e.clientX, e.clientY), mode === 'resize' ? 'resize-end' : 'end');
      hideLoupe();
      mode = '';
    }
    function onCancel(e) { pointers.delete(e.pointerId); clearTimeout(holdTimer); if (mode !== 'pinch') cancelMark(); hideLoupe(); if (!pointers.size) mode = ''; }
    function onWheel(e) {
      if (!e.ctrlKey && view.s <= 1) return; // Seite normal scrollen lassen
      e.preventDefault();
      const p = framePct(e.clientX, e.clientY);
      set(zoomAt(view, p.x, p.y, Math.exp(-e.deltaY * 0.0025), max));
    }
    const stopGesture = e => e.preventDefault(); // iOS Safari: Seite nicht mitzoomen
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onCancel);
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('gesturestart', stopGesture);
    stage.addEventListener('gesturechange', stopGesture);
    stage.addEventListener('dblclick', e => e.preventDefault());
    set(view);

    return {
      controls,
      get view() { return view; },
      set, reset: () => set({ s: 1 }),
      /** Bildpunkt in Bildschirm-Pixeln pro % (für Trefferprüfung von Markierungen) */
      pxPerPct,
      destroy() { hideLoupe(); stage.removeEventListener('wheel', onWheel); }
    };
  }

  window.SylasphereZoom = { attach, focus, ensureLayer, clampView, zoomAt, focusView, toImage, revealScale, doubleTapView, MAX };
})();
