(function () {
  'use strict';
  /*
   * Design „Winterzauber“ (id: winterzauber) – Effekte (v64)
   * Übergang = Adventstürchen geht auf (am Beamer übernimmt das das Runden-Intro, siehe designs/winterzauber/scenes/winterzauber.js),
   * Siegerehrung mit goldenem Stern (Handy), leiser Schnee als Hintergrund-Deko (decor „snow“, nur Handy – am Beamer liegt die
   * Deko-Schicht in der Bühne), Töne im Browser erzeugt (Glöckchen, Spieluhr, Glocke) – keine Original-Sounds, keine Melodien
   * bekannter Lieder.
   */
  const t = (s, f, at, d, type = 'sine', v = 0.25, to = null) => s.tone({ f, at, d, type, v, to });
  const n = (s, at, d, v, hp = 1200) => s.noise({ at, d, v, hp });
  // helles Glöckchen: Grundton + unharmonische Obertöne, schnell verklingend
  const bell = (s, f, at = 0, v = 0.16, d = 0.5) => { t(s, f, at, d, 'sine', v); t(s, f * 2.76, at, d * 0.6, 'sine', v * 0.35); t(s, f * 5.4, at, d * 0.3, 'sine', v * 0.15); };
  // Spieluhr: kurze, helle Dreieckstöne
  const box = (s, f, at = 0, v = 0.14) => { t(s, f, at, 0.45, 'triangle', v); t(s, f * 2, at, 0.25, 'sine', v * 0.3); };
  window.SylasphereThemes.register({
    id: 'winterzauber',
    decor: ['snow'],
    transition: {
      duration: 1100,
      html: (ctx, esc) => `<div class="wz-tt"><i class="wz-tt-door" aria-hidden="true"></i>${ctx.kicker ? `<small>${esc(ctx.kicker)}</small>` : ''}<strong>${esc(ctx.title)}</strong>${ctx.sub ? `<span>${esc(ctx.sub)}</span>` : ''}</div>`
    },
    ceremony: {
      effect: 'confetti',
      before: () => `<div class="wz-mini-star" aria-hidden="true"><small>Champion des Abends</small>${window.SylasphereWinterzauber?.STAR || ''}</div>`,
      title: ({ role, place, winner, winners, tie, esc }) => role === 'player'
        ? (place === 1 ? (tie ? 'Geteilter Stern – Platz 1!' : 'Hellster Stern – Platz 1!') : `Platz ${place || '–'}`)
        : (tie ? `Gleichstand! ${window.SchmobinApp.winnerNames(winners)}` : winner ? `${esc(winner.name)} gewinnt` : 'Spiel beendet')
    },
    sounds: {
      open: s => { bell(s, 1568, 0); bell(s, 2093, 0.12); },
      tick: s => t(s, 1760, 0, 0.05, 'sine', 0.06),
      last: s => bell(s, 1318, 0, 0.1, 0.25),
      lock: s => { box(s, 1318, 0, 0.1); box(s, 1760, 0.08, 0.08); },
      correct: s => { [1047, 1318, 1568, 2093].forEach((f, i) => bell(s, f, i * 0.09, 0.13)); },
      wrong: s => { t(s, 392, 0, 0.32, 'triangle', 0.14, 349); t(s, 330, 0.3, 0.45, 'triangle', 0.12, 294); },
      buzz: s => { bell(s, 1046, 0, 0.2, 0.8); bell(s, 1318, 0.02, 0.12, 0.8); },
      turn: s => bell(s, 1568, 0, 0.12, 0.3),
      reveal: s => { for (let i = 0; i < 10; i++) bell(s, 2093 + (i % 3) * 200, i * 0.07, 0.05, 0.2); [523, 659, 784].forEach(f => t(s, f, 0.75, 0.9, 'triangle', 0.08)); },
      transition: s => { [1568, 1318, 1760].forEach((f, i) => box(s, f, i * 0.12, 0.1)); },
      fanfare: s => { [[784, 0], [988, 0.18], [1175, 0.36], [1568, 0.54], [1318, 0.8], [1568, 0.98]].forEach(([f, at]) => box(s, f, at, 0.13)); n(s, 0.9, 0.9, 0.04, 6000); }
    }
  });
})();
