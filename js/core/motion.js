(function () {
  'use strict';

  /*
   * Übergänge (v47) – View Transitions API mit FLIP-Rückfall.
   * ------------------------------------------------------------------
   * SylasphereMotion.run(update, { view }) zeichnet den neuen Zustand (update) und lässt Elemente, die bleiben,
   * an ihre neue Position gleiten: alles mit data-morph="<schlüssel>" (Spieler-Zeilen, Punkte, Raumcode).
   *   view: 'beamer' (600 ms) | 'moderator' (280 ms) | 'phone' (≤ 280 ms – Handy nie über 300 ms)
   * Nur bei Phasenwechseln (neue Frage, Auflösung, Zwischenstand …) – nie bei Eingaben: update() läuft dann
   * sofort, ohne Übergang.
   * Aus bei prefers-reduced-motion bzw. ⚙️ „Animationen reduzieren“ (SylasphereThemes.reducedMotion) und
   * nach ruckeligen Übergängen (Leistungs-Ausweichstufe, pro Gerät in sessionStorage gemerkt).
   */
  const DURATION = { beamer: 600, moderator: 280, phone: 260 };
  const SLOW_KEY = 'sylasphere:motion-slow';
  let slowCount = 0;
  const isSlow = () => { try { return sessionStorage.getItem(SLOW_KEY) === '1'; } catch (_) { return false; } };
  const reduced = () => Boolean(window.SylasphereThemes?.reducedMotion?.());
  const supportsVT = () => typeof document !== 'undefined' && typeof document.startViewTransition === 'function';
  function enabled() { return typeof document !== 'undefined' && !reduced() && !isSlow() && document.visibilityState !== 'hidden'; }

  /** Schlüssel → gültiger view-transition-name */
  const vtName = key => `m-${String(key).replace(/[^A-Za-z0-9_-]/g, '_')}`;
  /** data-morph-Elemente benennen (jeder Name nur einmal – sonst bricht die View Transition ab) */
  function tag(root = document) {
    const seen = new Set();
    root.querySelectorAll('[data-morph]').forEach(el => {
      const name = vtName(el.dataset.morph);
      if (seen.has(name) || !el.getClientRects().length) { el.style.viewTransitionName = ''; return; }
      seen.add(name); el.style.viewTransitionName = name;
    });
  }
  function rects() {
    const map = new Map();
    document.querySelectorAll('[data-morph]').forEach(el => { if (!map.has(el.dataset.morph) && el.getClientRects().length) map.set(el.dataset.morph, el.getBoundingClientRect()); });
    return map;
  }

  /** Leistung beobachten: lange Frames während eines Übergangs → Ausweichstufe (keine Übergänge mehr) */
  function watch(duration) {
    if (!window.requestAnimationFrame || !window.performance) return;
    let last = performance.now(), long = 0, frames = 0;
    const end = last + duration;
    const step = now => {
      const d = now - last; last = now; frames += 1;
      if (d > 50) long += 1;
      if (now < end) requestAnimationFrame(step);
      else if (frames > 3 && long / frames > 0.3) {
        slowCount += 1;
        if (slowCount >= 2) { try { sessionStorage.setItem(SLOW_KEY, '1'); } catch (_) {} console.info('Übergänge abgeschaltet (Gerät zu langsam).'); }
      }
    };
    requestAnimationFrame(step);
  }

  /** FLIP-Rückfall: Positionen vorher/nachher messen und mit der Web Animations API hinübergleiten */
  function flip(update, duration) {
    const before = rects();
    update();
    const easing = 'cubic-bezier(.65,0,.35,1)';
    document.querySelectorAll('[data-morph]').forEach(el => {
      const a = before.get(el.dataset.morph);
      if (!a || !el.animate) return;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration, easing });
    });
    watch(duration);
  }

  let running = null;
  /**
   * Zustand mit Übergang zeichnen. Läuft gerade ein Übergang, wird der neue Zustand sofort gezeichnet (keine Warteschlange).
   * → true, wenn animiert wurde.
   */
  let latest = null; // v49: jüngster Zustand – ein verspäteter View-Transition-Rückruf zeichnet nie einen veralteten Stand
  function run(update, { view = 'beamer' } = {}) {
    const duration = DURATION[view] || 280;
    latest = update;
    if (!enabled() || running) { update(); if (running) tag(); return false; }
    document.documentElement.style.setProperty('--vt-dur', `${duration}ms`);
    // View Transition nur am Beamer (wird nicht bedient): während einer View Transition fängt eine Ebene Antippen ab.
    // Handy und Moderator nutzen FLIP – Eingaben werden nie verzögert.
    if (supportsVT() && view === 'beamer') {
      tag();
      try {
        const vt = document.startViewTransition(() => { (latest || update)(); tag(); });
        running = vt;
        watch(duration);
        const done = () => { clearTimeout(guard); if (running === vt) running = null; };
        // Sicherung: hängt ein Übergang (z. B. Fenster im Hintergrund, keine Frames), sofort den neuen Stand zeigen
        const guard = setTimeout(() => { try { vt.skipTransition(); } catch (_) {} done(); }, duration + 600);
        vt.finished.then(done, done);
        vt.ready?.catch?.(() => {});
        return true;
      } catch (_) { running = null; update(); return false; }
    }
    flip(update, duration);
    return true;
  }

  /** Phasen-Schlüssel eines Spielstands: Übergänge nur, wenn sich dieser ändert (nie bei Eingaben/Ticks) */
  function phaseKey(state, current) {
    if (!state) return '';
    const q = current?.question;
    return [state.status, state.currentRoundIndex, state.currentQuestionIndex, q?.id || '', state.questionStartedAt ? 1 : 0,
      q && state.scoredQuestionIds?.includes(q.id) ? 1 : 0, state.standings?.at || '', state.paused ? 1 : 0, state.show?.phase || ''].join('|');
  }

  window.SylasphereMotion = { run, tag, enabled, phaseKey, vtName, DURATION, _flip: flip };
})();
