(function () {
  'use strict';
  /*
   * Design „Casino-Nacht“ (id: casino) – Effekte (v48)
   * Übergang = Jeton fällt auf den Filz (am Beamer übernimmt das der Spielautomat, siehe designs/casino/scenes/casino.js),
   * Siegerehrung mit Jackpot 7-7-7 (Handy), Töne im Browser erzeugt (Jeton-Klackern, Glöckchen) – keine Original-Sounds.
   */
  const t = (s, f, at, d, type = 'sine', v = 0.25, to = null) => s.tone({ f, at, d, type, v, to });
  const clack = (s, at = 0) => { t(s, 2400, at, 0.025, 'square', 0.06, 1800); t(s, 1700, at + 0.03, 0.03, 'square', 0.05, 1200); };
  window.SylasphereThemes.register({
    id: 'casino',
    decor: [],
    transition: {
      duration: 1100,
      html: (ctx, esc) => `<div class="cz-tt"><i class="cz-tt-chip" aria-hidden="true"></i>${ctx.kicker ? `<small>${esc(ctx.kicker)}</small>` : ''}<strong>${esc(ctx.title)}</strong>${ctx.sub ? `<span>${esc(ctx.sub)}</span>` : ''}</div>`
    },
    ceremony: {
      effect: 'none',
      before: () => '<div class="cz-mini-jackpot" aria-hidden="true"><small>Jackpot</small><b>7 7 7</b></div>',
      title: ({ role, place, winner, winners, tie, esc }) => role === 'player'
        ? (place === 1 ? (tie ? 'Geteilter Jackpot – Platz 1!' : 'Jackpot – Platz 1!') : `Platz ${place || '–'}`)
        : (tie ? `Gleichstand! ${window.SchmobinApp.winnerNames(winners)}` : winner ? `${esc(winner.name)} gewinnt` : 'Spiel beendet')
    },
    sounds: {
      open: s => clack(s),
      tick: s => t(s, 1800, 0, 0.02, 'square', 0.05),
      last: s => t(s, 2200, 0, 0.04, 'square', 0.07),
      lock: s => { clack(s); clack(s, 0.07); },
      correct: s => { [1319, 1568, 2093].forEach((f, i) => t(s, f, i * 0.07, 0.35, 'triangle', 0.18)); },
      wrong: s => { t(s, 220, 0, 0.22, 'sawtooth', 0.12, 160); },
      buzz: s => { t(s, 880, 0, 0.08, 'square', 0.12); t(s, 660, 0.08, 0.12, 'square', 0.12); },
      turn: s => clack(s),
      reveal: s => { for (let i = 0; i < 12; i++) clack(s, i * 0.06); t(s, 1568, 0.75, 0.5, 'triangle', 0.18); },
      transition: s => { for (let i = 0; i < 5; i++) clack(s, i * 0.05); },
      fanfare: s => { for (let i = 0; i < 16; i++) t(s, 1800 + (i % 4) * 220, i * 0.05, 0.05, 'triangle', 0.08); [523, 659, 784, 1047].forEach((f, i) => t(s, f, 0.85 + i * 0.1, 0.6, 'triangle', 0.18)); }
    }
  });
})();
