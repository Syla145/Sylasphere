(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  /*
   * Punktlandung (v41) – wie Hotspot, aber jeder zieht einen Kreis um die Stelle, wo er das Ziel vermutet.
   * Richtig ist, wessen Kreis den Zielpunkt enthält. Es punktet NUR, wer den kleinsten richtigen Kreis hat
   * (bei exakt gleich großen Kreisen alle Gleichen). Kreisgröße frei – auch übers ganze Bild.
   * Antwort: { x, y, rad, r } – Mittelpunkt in % der Bildbreite/-höhe, Radius in % der Bildbreite, r = Höhe/Breite.
   */
  // v52: Untergrenze relativ zum Bild (0,25 % der Bildbreite) – im Zoom lassen sich sehr kleine Kreise ziehen
  const RAD_MIN = 0.25, RAD_MAX = 100;
  /** Regler 0…1000 logarithmisch: feine Schritte bei kleinen Kreisen */
  const SLIDER = 1000;
  const radFromSlider = v => Number((RAD_MIN * Math.pow(RAD_MAX / RAD_MIN, Kit.clamp(Number(v) || 0, 0, SLIDER) / SLIDER)).toFixed(2));
  const sliderFromRad = r => Math.round(Math.log(Kit.clamp(Number(r) || 15, RAD_MIN, RAD_MAX) / RAD_MIN) / Math.log(RAD_MAX / RAD_MIN) * SLIDER);
  const fmtRad = r => { const n = Number(r); return (n < 1 ? n.toFixed(2) : n < 10 ? n.toFixed(1) : String(Math.round(n))).replace('.', ','); };
  const clamp = Kit.clamp;
  const ratioOf = (q, answer) => (Number(q.imageRatio) > 0 ? Number(q.imageRatio) : (Number(answer?.r) > 0 ? Number(answer.r) : 1));
  const valid = a => a && typeof a === 'object' && Number.isFinite(Number(a.x)) && Number.isFinite(Number(a.y)) && Number(a.rad) > 0;
  /** Abstand Kreismitte → Ziel in % der Bildbreite (echter Kreis über das Seitenverhältnis) */
  const distance = (q, a) => Math.hypot(Number(a.x) - Number(q.targetX), (Number(a.y) - Number(q.targetY)) * ratioOf(q, a));
  const hits = (q, a) => valid(a) && distance(q, a) <= Number(a.rad) + 1e-9;

  /** Sieger: kleinster Kreis, der das Ziel enthält (gleich groß → alle) */
  function winners(q, answers) {
    const right = Object.entries(answers || {}).filter(([, rec]) => hits(q, rec?.answer)).map(([id, rec]) => ({ id, rad: Number(rec.answer.rad) }));
    if (!right.length) return { winners: [], best: null, hits: [] };
    const best = Math.min(...right.map(r => r.rad));
    return { winners: right.filter(r => Math.abs(r.rad - best) < 0.005).map(r => r.id), best, hits: right.map(r => r.id) };
  }

  function stageWithImage(q, readOnly) {
    const App = window.SchmobinApp;
    const stage = Kit.el('div', `hotspot-stage pinpoint-stage${readOnly ? ' is-readonly' : ''}`);
    const src = App.sanitizeURL(q.image || '');
    const img = document.createElement('img'); img.src = src; img.alt = q.imageAlt || 'Bild'; img.draggable = false;
    const fit = () => stage.style.setProperty('--hs-ratio', String(img.naturalWidth ? img.naturalHeight / img.naturalWidth : (Number(q.imageRatio) || 1)));
    if (Number(q.imageRatio) > 0) fit();
    img.addEventListener('load', fit);
    stage.append(img);
    return { stage, img, src };
  }
  function circle(a, cls = '') {
    const c = Kit.el('span', `pinpoint-circle ${cls}`.trim());
    c.style.left = `${a.x}%`; c.style.top = `${a.y}%`; c.style.width = `${Number(a.rad) * 2}%`;
    return c;
  }
  function target(q) {
    const t = Kit.el('span', 'hotspot-marker hotspot-marker--target');
    t.style.left = `${q.targetX}%`; t.style.top = `${q.targetY}%`;
    return t;
  }

  window.SylasphereTypes.register({
    type: 'pinpoint',
    // v53: Probelauf-Bot – Kreis um das Ziel (mutig klein) oder daneben
    botAnswer(q, bot) {
      const r = ratioOf(q, null), a = bot.rng() * Math.PI * 2;
      const off = Kit.Bot.between(bot.rng, 0.3, 6), ok = Kit.Bot.hit(bot);
      const rad = Number(Kit.clamp(ok ? off + Kit.Bot.between(bot.rng, 0.3, 8) : off * Kit.Bot.between(bot.rng, 0.3, 0.9), RAD_MIN, RAD_MAX).toFixed(2));
      return { x: Number(Kit.clamp(Number(q.targetX) + Math.cos(a) * off, 0, 100).toFixed(2)), y: Number(Kit.clamp(Number(q.targetY) + Math.sin(a) * off / r, 0, 100).toFixed(2)), rad, r };
    },
    label: 'Punktlandung',
    icon: '◎',
    help: {
      group: 'Bild',
      short: 'Zieh einen Kreis um die gesuchte Stelle – der kleinste richtige Kreis gewinnt.',
      steps: [
        'Tippe ins Bild, wo du das Gesuchte vermutest – dort sitzt dein Kreis.',
        'Stell die Kreisgröße ein: groß ist sicher, klein bringt den Sieg.',
        'Bei der Auflösung siehst du den Zielpunkt und alle Kreise.'
      ],
      scoring: 'Nur wer den kleinsten Kreis hat, in dem der Zielpunkt liegt, bekommt die Punkte. Alle anderen bekommen 0.',
      moderator: 'Für Landkarten, Wimmelbilder oder Fotos. Vorbereiten: Bild hochladen und den Zielpunkt anklicken. Die Kreisgröße wählen die Spieler selbst – je mutiger, desto besser.'
    },
    solutionLabel: 'Zielpunkt',
    moderatorAlwaysReveal: true,
    presentShowsSolution: true,

    defaults: () => ({ text: 'Wo liegt Rom?', image: './assets/Weltkarte.jpg', targetX: 51.2, targetY: 47.2, imageRatio: 0.7742 }),

    normalize(q) {
      q.image = String(q.image ?? q.imageUrl ?? '');
      q.imageAlt = String(q.imageAlt ?? '');
      q.targetX = clamp(Kit.numberOr(q.targetX ?? q.x, 50), 0, 100);
      q.targetY = clamp(Kit.numberOr(q.targetY ?? q.y, 50), 0, 100);
    },
    validate(q, report) {
      if (!String(q.image || '').trim()) report.error('image', 'Punktlandung benötigt ein Bild.');
      else Kit.validateMedia(q, 'image', 'image', report);
    },
    hideSolution(pq) { delete pq.targetX; delete pq.targetY; },

    resolve: (q, answers) => Object.assign({ kind: 'pinpoint' }, winners(q, answers)),
    score(q, answer, { base, result, playerId }) {
      if (!valid(answer)) return { points: 0, detail: 'Kein Kreis gesetzt' };
      const hit = hits(q, answer);
      const won = result?.winners ? result.winners.map(String).includes(String(playerId)) : hit;
      const size = `Kreis ${fmtRad(answer.rad)} %`;
      return { points: won ? base : 0, detail: won ? `🏆 Kleinster Treffer · ${size}` : hit ? `Treffer, aber ein kleinerer Kreis war besser · ${size}` : `Daneben · ${size}` };
    },
    solutionText: (q, result) => (result?.winners?.length ? `Zielpunkt markiert · kleinster Treffer ${fmtRad(result.best)} %` : 'Zielpunkt markiert'),
    moderatorSolution: () => ({ text: 'Grün markiert auf dem Bild' }),
    answerLabel: (q, a) => (valid(a) ? `Kreis ${fmtRad(a.rad)} %` : 'Kein Kreis'),
    mark: (q, a) => (valid(a) ? { x: Number(a.x), y: Number(a.y), rad: Number(a.rad) } : null),

    present(q, container, ctx) {
      const wrap = Kit.baseQuestion(q);
      const { stage, src } = stageWithImage(q, true);
      stage.classList.add('is-present');
      if (!src) { wrap.append(Kit.el('div', 'empty-state compact', 'Keine Bildquelle.')); container.replaceChildren(wrap); return; }
      if (ctx.reveal) {
        const won = new Set((ctx.result?.winners || []).map(String));
        const hitSet = new Set((ctx.result?.hits || []).map(String));
        // große Kreise zuerst, damit kleine oben liegen
        const list = (ctx.result?.entries || []).filter(e => e.mark && Number(e.mark.rad) > 0).sort((a, b) => b.mark.rad - a.mark.rad);
        list.forEach(e => { const id = String(e.playerId); stage.append(circle(e.mark, won.has(id) ? 'is-winner' : hitSet.has(id) ? 'is-hit' : 'is-miss')); });
        // v52: sehr kleine Kreise → Beamer zeigt automatisch einen Ausschnitt um die Lösung (Schilder-Abstände passen sich an)
        const rads = list.map(e => Number(e.mark.rad));
        const s = window.SylasphereZoom?.revealScale(Number(ctx.result?.best) > 0 ? Number(ctx.result.best) : (rads.length ? Math.min(...rads) : 0)) || 1;
        // Namensschilder: liegen zwei Kreismitten nah beieinander, rücken die Schilder auseinander (Namen nie verdeckt)
        const placed = [];
        list.slice().sort((a, b) => a.mark.y - b.mark.y || a.mark.x - b.mark.x).forEach(e => {
          // sichtbarer Bereich (beim Ausschnitt nur ein Teil des Bildes) – Schilder bleiben darin
          const view = s > 1 && window.SylasphereZoom ? window.SylasphereZoom.focusView(q.targetX, q.targetY, s) : { s: 1, x: 0, y: 0 };
          const lo = { x: -view.x / s + 6 / s, y: -view.y / s + 6 / s }, hi = { x: (100 - view.x) / s - 6 / s, y: (100 - view.y) / s - 17 / s }; // Schild reicht ~15 % unter den Anker
          const free = (x, y) => !placed.some(p => Math.abs(p.x - x) < 14 / s && Math.abs(p.y - y) < 20 / s);
          const x = Kit.clamp(e.mark.x, lo.x, hi.x);
          const base = Kit.clamp(e.mark.y + (s > 1 ? 9 / s : 0), lo.y, hi.y); // im Ausschnitt unter die (kleinen) Kreise, damit sie sichtbar bleiben
          let y = base;
          // abwechselnd darunter/darüber ausweichen, nie aus dem sichtbaren Bereich
          for (let i = 1; i < 16 && !free(x, y); i++) {
            const cand = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 20 / s;
            if (cand >= lo.y && cand <= hi.y) y = cand;
          }
          placed.push({ x, y });
          const id = String(e.playerId);
          const pin = Kit.el('span', `hotspot-pin${won.has(id) ? ' is-hit' : ''}`);
          pin.style.left = `${x}%`; pin.style.top = `${y}%`;
          pin.innerHTML = Kit.pinHTML(Kit.playerOf(ctx.players, e.playerId), '', won.has(id) ? '🏆' : '');
          stage.append(pin);
        });
        stage.append(target(q));
        if (s > 1) { window.SylasphereZoom.focus(stage, q.targetX, q.targetY, s); wrap.append(stage, Kit.el('div', 'present-note zoom-note', `🔍 Ausschnitt um die Lösung · ${String(s.toFixed(1)).replace('.', ',')}×`)); container.replaceChildren(wrap); return; }
      }
      wrap.append(stage);
      if (!ctx.reveal) wrap.append(Kit.el('div', 'present-note', '◎ Zieht euren Kreis – der kleinste richtige gewinnt'));
      container.replaceChildren(wrap);
    },

    render(q, container, ctx) {
      const wrap = Kit.baseQuestion(q);
      const { stage, img, src } = stageWithImage(q, ctx.readOnly);
      if (!src) { wrap.append(Kit.el('div', 'empty-state compact', 'Keine Bildquelle.')); container.replaceChildren(wrap); return; }
      const ratio = () => (img.naturalWidth && img.naturalHeight ? img.naturalHeight / img.naturalWidth : (Number(q.imageRatio) || 1));
      let answer = valid(ctx.currentAnswer) ? Object.assign({}, ctx.currentAnswer) : null;
      const mine = Kit.el('span', 'pinpoint-circle is-mine'); const dot = Kit.el('span', 'hotspot-marker hotspot-marker--answer');
      const draw = () => {
        mine.hidden = dot.hidden = !answer;
        if (!answer) return;
        mine.style.left = dot.style.left = `${answer.x}%`; mine.style.top = dot.style.top = `${answer.y}%`; mine.style.width = `${answer.rad * 2}%`;
      };
      stage.append(mine, dot);
      if (ctx.reveal) {
        const won = (ctx.result?.winners || []).map(String).includes(String(ctx.playerId));
        if (answer) mine.classList.add(won ? 'is-winner' : hits(q, answer) ? 'is-hit' : 'is-miss');
        stage.append(target(q));
      }
      const size = document.createElement('input'); size.type = 'range'; size.className = 'range pinpoint-size'; size.min = '0'; size.max = String(SLIDER); size.step = '1';
      size.value = String(sliderFromRad(answer?.rad ?? 15)); size.setAttribute('aria-label', 'Kreisgröße'); size.disabled = Boolean(ctx.readOnly);
      const out = Kit.el('span', 'field-hint pinpoint-size-out');
      const sync = () => { out.textContent = answer ? `${fmtRad(answer.rad)} % der Bildbreite` : 'Erst ins Bild tippen'; };
      const send = () => { draw(); sync(); ctx.onAnswer?.(answer ? { x: answer.x, y: answer.y, rad: answer.rad, r: Number(ratio().toFixed(4)) } : null); };
      let zoom = null;
      if (!ctx.readOnly) {
        stage.tabIndex = 0; stage.setAttribute('role', 'button'); stage.setAttribute('aria-label', 'Kreismitte im Bild setzen (zwei Finger zoomen)');
        size.addEventListener('input', () => { if (answer) { answer.rad = Kit.clamp(radFromSlider(size.value), RAD_MIN, RAD_MAX); send(); } else sync(); });
      }
      // v52: Zoom + Lupe. Punkt setzen/ziehen, am Kreisrand ziehen = Größe ändern. Alles bleibt in % des Bildes.
      const hist = [];
      const onPoint = (pt, phase) => {
        if (phase === 'undo') { if (hist.length) { answer = hist.pop(); send(); } return; }
        if (phase === 'start') { hist.push(answer ? Object.assign({}, answer) : null); if (hist.length > 3) hist.shift(); }
        if (!pt) return;
        if (phase === 'resize' || phase === 'resize-end' || (phase === 'start' && answer && resizing)) {
          if (!answer) return;
          const rad = Math.hypot(pt.x - answer.x, (pt.y - answer.y) * ratio());
          answer.rad = Number(Kit.clamp(rad, RAD_MIN, RAD_MAX).toFixed(2));
          size.value = String(sliderFromRad(answer.rad));
        } else {
          answer = { x: Number(pt.x.toFixed(2)), y: Number(pt.y.toFixed(2)), rad: answer?.rad ?? (radFromSlider(size.value) || 15) };
        }
        if (phase === 'end' || phase === 'resize-end') send(); else { draw(); sync(); }
      };
      let resizing = false;
      const hitTest = (pt, pxPct) => {
        resizing = false;
        if (!answer) return null;
        const d = Math.hypot(pt.x - answer.x, (pt.y - answer.y) * ratio()) * pxPct; // Abstand in Bildschirm-Pixeln
        const rim = answer.rad * pxPct;
        if (rim > 34 && Math.abs(d - rim) < 22) { resizing = true; return 'resize'; }
        if (d < 26) return 'move';
        return null;
      };
      draw(); sync();
      if (window.SylasphereZoom) zoom = window.SylasphereZoom.attach(stage, { key: `${q.id || ''}:${ctx.reveal ? 'r' : 'q'}`, readOnly: Boolean(ctx.readOnly), onPoint, hitTest });
      const controls = Kit.el('label', 'field-group pinpoint-controls');
      controls.append(Kit.el('span', 'field-label', '◎ Kreisgröße – klein = mutig'), size, out);
      wrap.append(stage);
      if (zoom) wrap.append(zoom.controls);
      if (!ctx.reveal) wrap.append(controls, Kit.el('p', 'question-hint', `◎ ${Kit.modeText('pinpoint')} Zwei Finger zoomen, am Kreisrand ziehen ändert die Größe.`));
      container.replaceChildren(wrap);
    },

    editor(q, ui, box) {
      const { div, input, labelField } = ui;
      const App = window.SchmobinApp;
      const image = input('text', q.image || '', 'input'); image.placeholder = './assets/bild.jpg oder https://…';
      box.append(labelField('Bild', image));
      window.SylasphereMediaLibrary?.enhance(image, 'image');
      const stage = div('hotspot-stage hotspot-editor-stage');
      const preview = document.createElement('img'); preview.alt = 'Zielpunkt festlegen'; preview.draggable = false;
      const mark = div('hotspot-marker hotspot-marker--target');
      stage.append(preview, mark);
      preview.addEventListener('load', () => {
        if (!preview.naturalWidth) return;
        const ratio = Number((preview.naturalHeight / preview.naturalWidth).toFixed(4));
        stage.style.setProperty('--hs-ratio', String(ratio));
        if (ratio !== Number(q.imageRatio)) { q.imageRatio = ratio; ui.queueSave(); }
      });
      const sync = () => {
        mark.style.left = `${q.targetX}%`; mark.style.top = `${q.targetY}%`;
        const src = App.sanitizeURL(q.image || ''); mark.hidden = !src;
        if (src && preview.getAttribute('src') !== src) preview.src = src;
      };
      image.addEventListener('input', e => { q.image = e.target.value; sync(); ui.queueSave(); });
      // v52: Zielpunkt mit Zoom + Lupe setzen (genauer als bisher, Werte in % des Bildes)
      const before = [];
      const zoom = window.SylasphereZoom?.attach(stage, { onPoint: (pt, phase) => {
        if (!preview.getAttribute('src')) return;
        if (phase === 'start') before.push([q.targetX, q.targetY]);
        if (phase === 'undo') { const b = before.pop(); if (b) { [q.targetX, q.targetY] = b; sync(); ui.queueSave(); } return; }
        if (!pt) return;
        q.targetX = Number(pt.x.toFixed(2)); q.targetY = Number(pt.y.toFixed(2)); sync();
        if (phase === 'end') ui.queueSave();
      } });
      sync();
      box.append(div('editor-help', 'Klicke oder tippe auf den Zielpunkt (zum Zoomen: Strg + Mausrad, zwei Finger oder die Knöpfe). Die Spieler ziehen einen Kreis darum – nur der kleinste Kreis, der den Punkt enthält, bekommt die Punkte.'), stage);
      if (zoom) box.append(zoom.controls);
    }
  });

  window.SylaspherePinpoint = { winners, hits, distance, radFromSlider, sliderFromRad, fmtRad, RAD_MIN, RAD_MAX }; // für Tests
})();
