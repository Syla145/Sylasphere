(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  /*
   * Wavelength (v41) – Skala zwischen zwei Polen (z. B. „kalt ↔ heiß“), ein Begriff („Kaffee“) und eine geheime Zielposition.
   * Alle drehen gleichzeitig den Zeiger. Punkte nach Zone um das Ziel: 4 (Mitte) / 3 / 2 / 0 – umgerechnet auf die Fragenpunkte
   * (4 = volle Punkte). Zonenbreiten im Editor einstellbar (Standard ±2 / ±6 / ±10 Prozentpunkte).
   * Die Zeiger der Spieler erscheinen am Beamer erst bei der Auflösung.
   */
  const clamp = Kit.clamp;
  const DEFAULT_ZONES = [2, 6, 10]; // halbe Breite der Zonen 4 / 3 / 2
  const zonesOf = q => (Array.isArray(q.zones) && q.zones.length === 3 ? q.zones : DEFAULT_ZONES);
  const valueOf = a => { const v = Number(a && typeof a === 'object' ? a.v : a); return Number.isFinite(v) ? clamp(v, 0, 100) : null; };
  /** 4 / 3 / 2 / 0 Zonenpunkte */
  function zonePoints(q, v) {
    if (v == null) return 0;
    const d = Math.abs(v - Number(q.target));
    const [a, b, c] = zonesOf(q);
    return d <= a ? 4 : d <= b ? 3 : d <= c ? 2 : 0;
  }

  // ---------- Halbkreis (SVG): Wert 0 = linker Pol, 100 = rechter Pol
  const CX = 100, CY = 100, R = 92;
  const pt = (v, r = R) => { const t = Math.PI * (1 - clamp(v, 0, 100) / 100); return [CX + r * Math.cos(t), CY - r * Math.sin(t)]; };
  const f = n => n.toFixed(2);
  function wedge(a, b) {
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    return `M${CX},${CY} L${f(x1)},${f(y1)} A${R},${R} 0 0 1 ${f(x2)},${f(y2)} Z`;
  }
  function dialSVG(q, { value = null, reveal = false, cover = false } = {}) {
    const t = Number(q.target);
    const [a, b, c] = zonesOf(q);
    const bands = reveal ? [[t - c, t - b, 2], [t - b, t - a, 3], [t - a, t + a, 4], [t + a, t + b, 3], [t + b, t + c, 2]]
      .map(([x, y, p]) => [clamp(x, 0, 100), clamp(y, 0, 100), p]).filter(([x, y]) => y > x)
      .map(([x, y, p]) => `<path class="wl-band wl-band--${p}" d="${wedge(x, y)}"/>`).join('') : '';
    const labels = reveal ? [[t, '4'], [t - (a + b) / 2, '3'], [t + (a + b) / 2, '3'], [t - (b + c) / 2, '2'], [t + (b + c) / 2, '2']]
      .filter(([v]) => v >= 1 && v <= 99).map(([v, s]) => { const [x, y] = pt(v, R - 10); return `<text class="wl-band-label" x="${f(x)}" y="${f(y)}">${s}</text>`; }).join('') : '';
    const needle = value == null ? '' : (() => { const [x, y] = pt(value, R - 6); return `<line class="wl-needle" x1="${CX}" y1="${CY}" x2="${f(x)}" y2="${f(y)}"/>`; })();
    const shield = cover ? `<path class="wl-cover" d="${wedge(0, 100)}"/><text class="wl-cover-text" x="${CX}" y="${CY - 38}">?</text>` : '';
    return `<svg class="wl-svg" viewBox="0 0 200 106" role="img" aria-label="Skala von ${Kit.escapeHTML(q.leftLabel)} bis ${Kit.escapeHTML(q.rightLabel)}">
      <path class="wl-face" d="${wedge(0, 100)}"/>${bands}${labels}${shield}${needle}<circle class="wl-hub" cx="${CX}" cy="${CY}" r="9"/></svg>`;
  }
  function dial(q, opts) {
    const box = Kit.el('div', `wl-dial${opts.reveal ? ' is-revealed' : ''}`);
    const arc = Kit.el('div', 'wl-arc'); arc.innerHTML = dialSVG(q, opts); box.append(arc);
    const poles = Kit.el('div', 'wl-poles');
    poles.append(Kit.el('span', 'wl-pole wl-pole--left', `← ${q.leftLabel}`), Kit.el('span', 'wl-pole wl-pole--right', `${q.rightLabel} →`));
    box.append(poles);
    return box;
  }
  function clueCard(q) {
    const c = Kit.el('div', 'wl-clue');
    c.append(Kit.el('span', 'eyebrow', 'Wo liegt …'), Kit.el('strong', '', q.clue || '–'));
    return c;
  }

  window.SylasphereTypes.register({
    type: 'wavelength',
    // v53: Probelauf-Bot – streut um das Ziel
    botAnswer: (q, bot) => ({ v: Number(Kit.clamp(Number(q.target) + Kit.Bot.noise(bot.rng) * 40 * (1.1 - (Number(bot.skill) || 0.6)), 0, 100).toFixed(1)) }),
    label: 'Wavelength',
    icon: '🎚️',
    help: {
      group: 'Schätzen',
      short: 'Wo liegt der Begriff zwischen den zwei Polen? Je näher an der geheimen Stelle, desto mehr Punkte.',
      steps: [
        'Oben stehen zwei Gegensätze (z. B. kalt ↔ heiß) und ein Begriff (z. B. „Kaffee“).',
        'Dreh den Zeiger dorthin, wo der Begriff deiner Meinung nach liegt – du kannst bis zum Ende ändern.',
        'Bei der Auflösung wird die geheime Zone aufgedeckt und alle Zeiger erscheinen.'
      ],
      scoring: 'Mitte der Zone = 4 Punkte (volle Punkte), daneben 3, dann 2, außerhalb 0. Umgerechnet auf die Punkte der Frage.',
      moderator: 'Für Bauchgefühl-Fragen ohne „richtige“ Antwort. Vorbereiten: zwei Gegensätze, einen Begriff und die geheime Zielposition festlegen – die Zonenbreite kannst du einstellen.'
    },
    solutionLabel: 'Zielzone',
    presentShowsSolution: true,
    presentLive: false,

    defaults: () => ({ text: 'Wo liegt der Begriff auf der Skala?', leftLabel: 'kalt', rightLabel: 'heiß', clue: 'Kaffee', target: 78, zones: DEFAULT_ZONES.slice() }),

    normalize(q) {
      q.leftLabel = String(q.leftLabel ?? q.left ?? 'links').trim().slice(0, 40) || 'links';
      q.rightLabel = String(q.rightLabel ?? q.right ?? 'rechts').trim().slice(0, 40) || 'rechts';
      q.clue = String(q.clue ?? '').trim().slice(0, 80);
      q.target = clamp(Kit.numberOr(q.target, 50), 0, 100);
      const z = Array.isArray(q.zones) ? q.zones.map(Number) : DEFAULT_ZONES;
      const a = clamp(Kit.numberOr(z[0], 2), 0.5, 30), b = clamp(Math.max(a, Kit.numberOr(z[1], 6)), a, 40), c = clamp(Math.max(b, Kit.numberOr(z[2], 10)), b, 50);
      q.zones = [a, b, c];
    },
    validate(q, report) {
      if (!q.clue) report.error('clue', 'Wavelength braucht einen Begriff.');
      if (!q.leftLabel || !q.rightLabel) report.error('leftLabel', 'Beide Pole brauchen einen Namen.');
    },
    hideSolution(pq) { delete pq.target; },

    score(q, answer, { base }) {
      const v = valueOf(answer);
      if (v == null) return { points: 0, detail: 'Kein Zeiger gesetzt' };
      const p = zonePoints(q, v);
      return { points: Math.round(base * p / 4), detail: p ? `${p}er-Zone` : 'Außerhalb der Zone' };
    },
    solutionText: q => `Ziel bei ${Math.round(q.target)} (0 = ${q.leftLabel}, 100 = ${q.rightLabel})`,
    moderatorSolution: q => ({ text: `${Math.round(q.target)} von 100`, extra: `0 = ${q.leftLabel} · 100 = ${q.rightLabel} · Zonen ±${q.zones.join(' / ±')}` }),
    answerLabel: (q, a) => { const v = valueOf(a); return v == null ? '–' : `${Math.round(v)} von 100`; },
    mark: (q, a) => { const v = valueOf(a); return v == null ? null : { v, p: zonePoints(q, v) }; },

    present(q, container, ctx) {
      const wrap = Kit.baseQuestion(q);
      const stage = Kit.el('div', 'wl-stage');
      stage.append(clueCard(q));
      const d = dial(q, { reveal: ctx.reveal, cover: !ctx.reveal });
      if (ctx.reveal) {
        // Zeiger aller Spieler (erst bei der Auflösung), Avatare gestaffelt, damit Namen nicht übereinander liegen
        const entries = (ctx.result?.entries || []).filter(e => e.mark && Number.isFinite(Number(e.mark.v))).sort((a, b) => a.mark.v - b.mark.v);
        const svg = d.querySelector('svg');
        entries.forEach((e, i) => {
          const [x, y] = pt(e.mark.v, R - 6);
          svg.insertAdjacentHTML('beforeend', `<line class="wl-needle wl-needle--player${e.mark.p ? ` is-p${e.mark.p}` : ''}" x1="${CX}" y1="${CY}" x2="${f(x)}" y2="${f(y)}"/>`);
          const [px, py] = pt(e.mark.v, R - 20 - (i % 3) * 22);
          const pin = Kit.el('span', `wl-pin${e.mark.p ? ' is-hit' : ''}`);
          pin.style.left = `${px / 2}%`; pin.style.top = `${py / 1.06}%`;
          pin.innerHTML = Kit.pinHTML(Kit.playerOf(ctx.players, e.playerId), '', `${e.mark.p} P`);
          d.querySelector('.wl-arc').append(pin);
        });
      }
      stage.append(d);
      wrap.append(stage);
      container.replaceChildren(wrap);
    },

    render(q, container, ctx) {
      const wrap = Kit.baseQuestion(q);
      const stage = Kit.el('div', 'wl-stage');
      stage.append(clueCard(q));
      let v = valueOf(ctx.currentAnswer);
      const d = dial(q, { value: v ?? 50, reveal: ctx.reveal });
      stage.append(d);
      const range = document.createElement('input'); range.type = 'range'; range.className = 'range wl-range'; range.min = '0'; range.max = '100'; range.step = '0.5';
      range.value = String(v ?? 50); range.disabled = Boolean(ctx.readOnly); range.setAttribute('aria-label', `Zeiger zwischen ${q.leftLabel} und ${q.rightLabel}`);
      const set = (next, send = true) => {
        v = clamp(Number(next) || 0, 0, 100);
        range.value = String(v);
        const needle = d.querySelector('.wl-needle'); const [x, y] = pt(v, R - 6);
        if (needle) { needle.setAttribute('x2', f(x)); needle.setAttribute('y2', f(y)); }
        if (send) ctx.onAnswer?.({ v: Number(v.toFixed(1)) });
      };
      if (!ctx.readOnly) {
        const svg = d.querySelector('svg');
        const fromPointer = event => {
          const r = svg.getBoundingClientRect();
          const x = (event.clientX - r.left) / r.width * 200 - CX, y = CY - (event.clientY - r.top) / r.height * 106;
          set((1 - Math.atan2(Math.max(0, y), x) / Math.PI) * 100);
        };
        let dragging = false;
        svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture?.(e.pointerId); fromPointer(e); });
        svg.addEventListener('pointermove', e => { if (dragging) fromPointer(e); });
        svg.addEventListener('pointerup', () => { dragging = false; });
        range.addEventListener('input', () => set(range.value));
      }
      wrap.append(stage);
      if (!ctx.reveal) wrap.append(range, Kit.el('p', 'question-hint', ctx.readOnly ? '🎚️ Dein Zeiger ist gespeichert.' : `🎚️ ${v == null ? 'Dreh den Zeiger (ziehen oder Regler) – ' : ''}${Kit.modeText('wavelength')}`));
      else if (v != null) wrap.append(Kit.el('div', 'song-own-answer', `Dein Zeiger: ${Math.round(v)} · ${zonePoints(q, v)}er-Zone`));
      container.replaceChildren(wrap);
    },

    editor(q, ui, box) {
      const { div, input, labelField } = ui;
      const left = input('text', q.leftLabel, 'input'), right = input('text', q.rightLabel, 'input'), clue = input('text', q.clue, 'input');
      left.maxLength = right.maxLength = 40; clue.maxLength = 80; clue.placeholder = 'z. B. Kaffee';
      const g = div('dynamic-grid'); g.append(labelField('Linker Pol', left), labelField('Rechter Pol', right));
      box.append(g, labelField('Begriff', clue));
      const preview = div('wl-editor');
      const target = input('range', q.target, 'range'); target.min = '0'; target.max = '100'; target.step = '0.5';
      const out = div('field-hint');
      const draw = () => {
        preview.replaceChildren(dial(q, { reveal: true }));
        out.textContent = `Ziel: ${Math.round(q.target)} von 100 (0 = ${q.leftLabel}, 100 = ${q.rightLabel})`;
        const svg = preview.querySelector('svg');
        svg.addEventListener('pointerup', e => {
          const r = svg.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width * 200 - CX, y = CY - (e.clientY - r.top) / r.height * 106;
          q.target = Number(((1 - Math.atan2(Math.max(0, y), x) / Math.PI) * 100).toFixed(1)); target.value = String(q.target); draw(); ui.queueSave();
        });
      };
      left.addEventListener('input', e => { q.leftLabel = e.target.value; draw(); ui.queueSave(); });
      right.addEventListener('input', e => { q.rightLabel = e.target.value; draw(); ui.queueSave(); });
      clue.addEventListener('input', e => { q.clue = e.target.value; ui.queueSave(); });
      target.addEventListener('input', e => { q.target = Number(e.target.value); draw(); ui.queueSave(); });
      const wrapT = div('song-volume'); wrapT.append(target, out);
      box.append(labelField('Geheime Zielposition (auch in die Skala tippen)', wrapT), preview);
      const zrow = div('stage-percent-row');
      ['4 Punkte: ±', '3 Punkte: ±', '2 Punkte: ±'].forEach((label, i) => {
        const zf = input('number', q.zones[i], 'input'); zf.min = '0.5'; zf.max = '50'; zf.step = '0.5';
        zf.addEventListener('input', e => { q.zones[i] = clamp(Number(e.target.value) || DEFAULT_ZONES[i], 0.5, 50); draw(); ui.queueSave(); });
        zrow.append(labelField(label, zf));
      });
      box.append(labelField('Zonenbreite (Abstand zum Ziel, von 100)', zrow));
      draw();
    }
  });

  window.SylasphereWavelength = { zonePoints, pt }; // für Tests
})();
