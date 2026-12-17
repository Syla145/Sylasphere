(function () {
  'use strict';
  /*
   * Design „Gameday“ (id: gameday) – Effekte (v58)
   * Übergang = Ball fliegt in einer Kurve über das Feld (am Beamer übernimmt das der Kickoff, siehe designs/gameday/scenes/gameday.js),
   * Siegerehrung mit Pokal (Handy), Töne im Browser erzeugt (Pfiff, Tribünen-Rauschen, Trommel) – keine Original-Sounds.
   */
  const t = (s, f, at, d, type = 'sine', v = 0.25, to = null) => s.tone({ f, at, d, type, v, to });
  const n = (s, at, d, v, hp = 1200) => s.noise({ at, d, v, hp });
  // kurzer Schiri-Pfiff: zwei leicht verstimmte Sinustöne mit schnellem Vibrato
  const whistle = (s, at = 0, d = 0.22) => { t(s, 2900, at, d, 'sine', 0.12, 3050); t(s, 2960, at, d, 'sine', 0.08, 3120); };
  const drum = (s, at = 0, v = 0.3) => t(s, 120, at, 0.16, 'sine', v, 55);
  window.SylasphereThemes.register({
    id: 'gameday',
    decor: [],
    transition: {
      duration: 1100,
      html: (ctx, esc) => `<div class="gd-tt"><i class="gd-tt-ball" aria-hidden="true"></i>${ctx.kicker ? `<small>${esc(ctx.kicker)}</small>` : ''}<strong>${esc(ctx.title)}</strong>${ctx.sub ? `<span>${esc(ctx.sub)}</span>` : ''}</div>`
    },
    ceremony: {
      effect: 'confetti',
      before: () => `<div class="gd-mini-trophy" aria-hidden="true"><small>Final · Champion</small>${window.SylasphereGameday?.TROPHY || ''}</div>`,
      title: ({ role, place, winner, winners, tie, esc }) => role === 'player'
        ? (place === 1 ? (tie ? 'Geteilter Titel – Platz 1!' : 'Champion – Platz 1!') : `Platz ${place || '–'}`)
        : (tie ? `Gleichstand! ${window.SchmobinApp.winnerNames(winners)}` : winner ? `${esc(winner.name)} gewinnt` : 'Spiel beendet')
    },
    sounds: {
      open: s => whistle(s, 0, 0.18),
      tick: s => drum(s, 0, 0.12),
      last: s => drum(s, 0, 0.22),
      lock: s => { t(s, 660, 0, 0.06, 'square', 0.08); t(s, 990, 0.05, 0.08, 'square', 0.08); },
      correct: s => { [523, 659, 784, 1047].forEach((f, i) => t(s, f, i * 0.08, 0.3, 'sawtooth', 0.09)); },
      wrong: s => { whistle(s, 0, 0.12); whistle(s, 0.18, 0.12); },
      buzz: s => { t(s, 330, 0, 0.35, 'sawtooth', 0.14); t(s, 415, 0, 0.35, 'sawtooth', 0.1); },
      turn: s => drum(s, 0, 0.2),
      reveal: s => { for (let i = 0; i < 8; i++) drum(s, i * 0.09, 0.1 + i * 0.03); n(s, 0.75, 0.8, 0.12, 900); t(s, 784, 0.75, 0.5, 'sawtooth', 0.1); },
      transition: s => { drum(s, 0); drum(s, 0.14); drum(s, 0.28, 0.4); },
      fanfare: s => { [[392, 0], [523, 0.16], [659, 0.32], [784, 0.48], [659, 0.72], [784, 0.88]].forEach(([f, at]) => t(s, f, at, at > 0.8 ? 0.7 : 0.18, 'sawtooth', 0.12)); n(s, 0.9, 1.2, 0.1, 1100); }
    }
  });
})();
