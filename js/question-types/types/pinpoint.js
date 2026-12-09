(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  /*
   * Punktlandung (v41) – wie Hotspot, aber jeder zieht einen Kreis um die Stelle, wo er das Ziel vermutet.
   * Richtig ist, wessen Kreis den Zielpunkt enthält. Es punktet NUR, wer den kleinsten richtigen Kreis hat
   * (bei exakt gleich großen Kreisen alle Gleichen). Kreisgröße frei – auch übers ganze Bild.
   * Antwort: { x, y, rad, r } – Mittelpunkt in % der Bildbreite/-höhe, Radius in % der Bildbreite, r = Höhe/Breite.
   */
  const RAD_MIN = 1, RAD_MAX = 100;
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
    return { winners: right.filter(r => Math.abs(r.rad - best) < 0.05).map(r => r.id), best, hits: right.map(r => r.id) };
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
      const size = `Kreis ${Number(Number(answer.rad).toFixed(1))} %`;
      return { points: won ? base : 0, detail: won ? `🏆 Kleinster Treffer · ${size}` : hit ? `Treffer, aber ein kleinerer Kreis war besser · ${size}` : `Daneben · ${size}` };
    },
    solutionText: (q, result) => (result?.winners?.length ? `Zielpunkt markiert · kleinster Treffer ${Number(Number(result.best).toFixed(1))} %` : 'Zielpunkt markiert'),
    moderatorSolution: () => ({ text: 'Grün markiert auf dem Bild' }),
    answerLabel: (q, a) => (valid(a) ? `Kreis ${Number(Number(a.rad).toFixed(1))} %` : 'Kein Kreis'),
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
        // Namensschilder: liegen zwei Kreismitten nah beieinander, rücken die Schilder auseinander (Namen nie verdeckt)
        const placed = [];
        list.slice().sort((a, b) => a.mark.y - b.mark.y || a.mark.x - b.mark.x).forEach(e => {
          let { x, y } = e.mark;
          for (let i = 0; i < 12 && placed.some(p => Math.abs(p.x - x) < 13 && Math.abs(p.y - y) < 15); i++) y = y + 15 > 97 ? y - 30 : y + 15;
          placed.push({ x, y });
          const id = String(e.playerId);
          const pin = Kit.el('span', `hotspot-pin${won.has(id) ? ' is-hit' : ''}`);
          pin.style.left = `${x}%`; pin.style.top = `${y}%`;
          pin.innerHTML = Kit.pinHTML(Kit.playerOf(ctx.players, e.playerId), '', won.has(id) ? '🏆' : '');
          stage.append(pin);
        });
        stage.append(target(q));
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
      const size = document.createElement('input'); size.type = 'range'; size.className = 'range pinpoint-size'; size.min = String(RAD_MIN); size.max = String(RAD_MAX); size.step = '0.5';
      size.value = String(answer?.rad ?? 15); size.setAttribute('aria-label', 'Kreisgröße'); size.disabled = Boolean(ctx.readOnly);
      const out = Kit.el('span', 'field-hint pinpoint-size-out');
      const sync = () => { out.textContent = answer ? `${Number(answer.rad).toFixed(1).replace('.', ',')} % der Bildbreite` : 'Erst ins Bild tippen'; };
      const send = () => { draw(); sync(); ctx.onAnswer?.(answer ? { x: answer.x, y: answer.y, rad: answer.rad, r: Number(ratio().toFixed(4)) } : null); };
      if (!ctx.readOnly) {
        stage.tabIndex = 0; stage.setAttribute('role', 'button'); stage.setAttribute('aria-label', 'Kreismitte im Bild setzen');
        stage.addEventListener('pointerup', event => {
          const rect = stage.getBoundingClientRect();
          answer = {
            x: Number(clamp((event.clientX - rect.left) / rect.width * 100, 0, 100).toFixed(2)),
            y: Number(clamp((event.clientY - rect.top) / rect.height * 100, 0, 100).toFixed(2)),
            rad: Number(size.value) || 15
          };
          send();
        });
        size.addEventListener('input', () => { if (answer) { answer.rad = clamp(Number(size.value) || 15, RAD_MIN, RAD_MAX); send(); } else sync(); });
      }
      draw(); sync();
      const controls = Kit.el('label', 'field-group pinpoint-controls');
      controls.append(Kit.el('span', 'field-label', '◎ Kreisgröße – klein = mutig'), size, out);
      wrap.append(stage);
      if (!ctx.reveal) wrap.append(controls, Kit.el('p', 'question-hint', `◎ ${Kit.modeText('pinpoint')}`));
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
      stage.addEventListener('pointerup', event => {
        if (!preview.getAttribute('src')) return;
        const rect = stage.getBoundingClientRect();
        q.targetX = Number(clamp((event.clientX - rect.left) / Math.max(1, rect.width) * 100, 0, 100).toFixed(1));
        q.targetY = Number(clamp((event.clientY - rect.top) / Math.max(1, rect.height) * 100, 0, 100).toFixed(1));
        sync(); ui.queueSave();
      });
      sync();
      box.append(div('editor-help', 'Klicke oder tippe auf den Zielpunkt. Die Spieler ziehen einen Kreis darum – nur der kleinste Kreis, der den Punkt enthält, bekommt die Punkte.'), stage);
    }
  });

  window.SylaspherePinpoint = { winners, hits, distance }; // für Tests
})();
