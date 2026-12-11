(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  window.SylasphereTypes.register({
    type: 'hotspot',
    // v53: Probelauf-Bot – Punkt im Zielbereich (Trefferquote) oder daneben
    botAnswer(q, bot) {
      const r = Number(q.imageRatio) > 0 ? Number(q.imageRatio) : 1, rad = Number(q.radius) || 10;
      const a = bot.rng() * Math.PI * 2, d = Kit.Bot.hit(bot) ? bot.rng() * rad * 0.8 : rad * (1.4 + bot.rng() * 2.5);
      return { x: Number(Kit.clamp(Number(q.targetX) + Math.cos(a) * d, 0, 100).toFixed(2)), y: Number(Kit.clamp(Number(q.targetY) + Math.sin(a) * d / r, 0, 100).toFixed(2)), r };
    },
    label: 'Hotspot',
    icon: '⌖',
    // v35: Erklärung für Spieler und Moderatoren (Neu-Karte, ?, Editor, spielmodi.html)
    help: {
      group: 'Bild',
      short: 'Tippe auf die richtige Stelle im Bild.',
      steps: [
        'Das Bild erscheint auf deinem Handy.',
        'Tippe dorthin, wo du das Gesuchte vermutest – du kannst noch korrigieren.',
        'Bei der Auflösung siehst du den Zielbereich und alle Klickpunkte.'
      ],
      scoring: 'Innerhalb des Zielbereichs = volle Punkte, daneben = 0.',
      moderator: 'Für Landkarten, Wimmelbilder oder Details auf Fotos. Vorbereiten: Bild hochladen, Zielpunkt anklicken und den Radius einstellen. Stolperfalle: Ein zu kleiner Radius frustriert am Handy – lieber etwas großzügiger.'
    },
    solutionLabel: 'Zielbereich',
    // Der Moderator sieht den Zielbereich immer auf dem Bild
    moderatorAlwaysReveal: true,

    defaults: () => ({ image: './assets/demo-landmark.svg', targetX: 50, targetY: 50, radius: 10 }),

    normalize(q) {
      q.image = String(q.image ?? q.imageUrl ?? '');
      q.imageAlt = String(q.imageAlt ?? '');
      q.targetX = Math.min(100, Math.max(0, Kit.numberOr(q.targetX ?? q.x, 50)));
      q.targetY = Math.min(100, Math.max(0, Kit.numberOr(q.targetY ?? q.y, 50)));
      q.radius = Math.min(50, Math.max(1, Kit.numberOr(q.radius ?? q.tolerance, 10)));
    },

    validate(q, report) {
      if (!String(q.image || '').trim()) report.error('image', 'Hotspot benötigt eine Bildquelle.');
      else Kit.validateMedia(q, 'image', 'image', report);
      if (!Number.isFinite(Number(q.targetX)) || Number(q.targetX) < 0 || Number(q.targetX) > 100) report.error('targetX', 'Ziel-X muss zwischen 0 und 100 liegen.');
      if (!Number.isFinite(Number(q.targetY)) || Number(q.targetY) < 0 || Number(q.targetY) > 100) report.error('targetY', 'Ziel-Y muss zwischen 0 und 100 liegen.');
      if (!Number.isFinite(Number(q.radius)) || Number(q.radius) <= 0 || Number(q.radius) > 50) report.error('radius', 'Trefferradius muss > 0 und ≤ 50 sein.');
    },

    score(q, answer, { base }) {
      const x = Number(answer?.x); const y = Number(answer?.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { points: 0, detail: '' };
      // v24: Radius in % der Bildbreite; Höhe über das Seitenverhältnis umrechnen → echter Kreis, auf jedem Gerät gleich
      const ratio = Number(q.imageRatio) > 0 ? Number(q.imageRatio) : (Number(answer?.r) > 0 ? Number(answer.r) : 1);
      const distance = Math.hypot(x - Number(q.targetX), (y - Number(q.targetY)) * ratio);
      const hit = distance <= Number(q.radius);
      return { points: hit ? base : 0, detail: `${hit ? 'Treffer' : 'Daneben'} · Abstand ${Number(distance.toFixed(1))}%` };
    },

    solutionText: () => 'Markierter Zielbereich',
    moderatorSolution: () => ({ text: 'Grün markiert auf dem Bild' }),
    answerLabel(q, answer) {
      const x = Number(answer?.x), y = Number(answer?.y);
      return Number.isFinite(x) && Number.isFinite(y) ? `X ${x.toFixed(1)}% · Y ${y.toFixed(1)}%` : 'Kein Punkt gewählt';
    },
    // Zielposition vor der Auflösung verstecken
    hideSolution(pq) { delete pq.targetX; delete pq.targetY; delete pq.radius; },

    // v32: Beamer/Moderator – bei der Auflösung alle Klickpunkte mit Avatar + Zielbereich
    presentShowsSolution: true,
    mark(q, answer) {
      if (!answer || typeof answer !== 'object') return null;
      const x = Number(answer.x), y = Number(answer.y);
      return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
    },
    present(q, container, ctx) {
      const { el } = Kit;
      const App = window.SchmobinApp;
      const wrap = Kit.baseQuestion(q);
      const src = App.sanitizeURL(q.image || q.imageUrl || '');
      if (!src) { wrap.append(el('div', 'empty-state compact', 'Keine Bildquelle.')); container.replaceChildren(wrap); return; }
      const stage = el('div', 'hotspot-stage is-readonly is-present');
      const img = document.createElement('img'); img.src = src; img.alt = q.imageAlt || 'Hotspot-Bild'; img.draggable = false;
      const fit = () => stage.style.setProperty('--hs-ratio', String(img.naturalWidth ? img.naturalHeight / img.naturalWidth : (Number(q.imageRatio) || 1)));
      if (Number(q.imageRatio) > 0) fit();
      img.addEventListener('load', fit);
      stage.append(img);
      if (ctx.reveal) {
        const zone = el('span', 'hotspot-zone');
        zone.style.left = `${q.targetX}%`; zone.style.top = `${q.targetY}%`; zone.style.width = `${q.radius * 2}%`;
        const target = el('span', 'hotspot-marker hotspot-marker--target');
        target.style.left = `${q.targetX}%`; target.style.top = `${q.targetY}%`;
        stage.append(zone, target);
        (ctx.result?.entries || []).forEach(e => {
          if (!e.mark || !Number.isFinite(Number(e.mark.x))) return;
          const pin = el('span', `hotspot-pin ${e.correct ? 'is-hit' : 'is-miss'}`);
          pin.style.left = `${e.mark.x}%`; pin.style.top = `${e.mark.y}%`;
          pin.innerHTML = Kit.pinHTML(Kit.playerOf(ctx.players, e.playerId), '', e.correct ? 'Treffer' : 'Daneben');
          stage.append(pin);
        });
        // v55: darunter klar, wer getroffen hat (mit Punkten)
        const list = document.createElement('div'); list.innerHTML = Kit.hitListHTML(ctx.result?.entries, ctx.players);
        // v52: sehr kleiner Zielbereich → Beamer zeigt automatisch einen Ausschnitt um die Lösung
        const s = window.SylasphereZoom?.revealScale(Number(q.radius)) || 1;
        if (s > 1) { window.SylasphereZoom.focus(stage, q.targetX, q.targetY, s); wrap.append(stage, el('div', 'present-note zoom-note', `🔍 Ausschnitt um die Lösung · ${String(s.toFixed(1)).replace('.', ',')}×`), ...list.childNodes); container.replaceChildren(wrap); return; }
        wrap.append(stage, ...list.childNodes); container.replaceChildren(wrap); return;
      }
      wrap.append(stage);
      container.replaceChildren(wrap);
    },

    render(q, container, ctx) {
      const { el } = Kit;
      const App = window.SchmobinApp;
      const wrap = Kit.baseQuestion(q);
      const src = App.sanitizeURL(q.image || q.imageUrl || '');
      if (!src) {
        wrap.append(el('div', 'empty-state compact', 'Keine Bildquelle für diese Hotspot-Frage.'));
        container.replaceChildren(wrap); return;
      }
      const stage = el('div', `hotspot-stage${ctx.readOnly ? ' is-readonly' : ''}`);
      const img = document.createElement('img'); img.src = src; img.alt = q.imageAlt || 'Hotspot-Bild'; img.draggable = false;
      const ratioOf = () => (img.naturalWidth && img.naturalHeight ? img.naturalHeight / img.naturalWidth : (Number(q.imageRatio) || 1));
      stage.append(img);
      const fit = () => stage.style.setProperty('--hs-ratio', String(ratioOf()));
      if (Number(q.imageRatio) > 0) fit();
      img.addEventListener('load', fit);
      let answer = ctx.currentAnswer && typeof ctx.currentAnswer === 'object' ? { x: Number(ctx.currentAnswer.x), y: Number(ctx.currentAnswer.y) } : null;
      const answerMarker = el('span', 'hotspot-marker hotspot-marker--answer');
      const placeAnswer = point => {
        answer = point;
        answerMarker.style.left = `${point.x}%`; answerMarker.style.top = `${point.y}%`; answerMarker.hidden = false;
      };
      if (answer && Number.isFinite(answer.x) && Number.isFinite(answer.y)) placeAnswer(answer); else answerMarker.hidden = true;
      stage.append(answerMarker);
      if (ctx.reveal) {
        const zone = el('span', 'hotspot-zone');
        zone.style.left = `${q.targetX}%`; zone.style.top = `${q.targetY}%`;
        zone.style.width = `${q.radius * 2}%`; // Höhe folgt über aspect-ratio → Kreis
        const target = el('span', 'hotspot-marker hotspot-marker--target');
        target.style.left = `${q.targetX}%`; target.style.top = `${q.targetY}%`;
        stage.append(zone, target);
      }
      // v52: Zoom (zwei Finger, Doppeltipp, Knöpfe) + Lupe beim Setzen/Ziehen; Punkt bleibt in % des Bildes
      let zoom = null;
      if (!ctx.readOnly) { stage.tabIndex = 0; stage.setAttribute('role', 'button'); stage.setAttribute('aria-label', 'Zielpunkt im Bild auswählen (zwei Finger zoomen)'); }
      const hist = [];
      const onPoint = (pt, phase) => {
        if (phase === 'undo') {
          if (!hist.length) return;
          const prev = hist.pop();
          if (prev) { placeAnswer(prev); ctx.onAnswer?.(prev); } else { answer = null; answerMarker.hidden = true; ctx.onAnswer?.(null); }
          return;
        }
        if (phase === 'start') { hist.push(answer && Number.isFinite(answer.x) ? Object.assign({}, answer) : null); if (hist.length > 3) hist.shift(); }
        if (!pt) return;
        const point = { x: Number(pt.x.toFixed(2)), y: Number(pt.y.toFixed(2)), r: Number(ratioOf().toFixed(4)) };
        placeAnswer(point);
        if (phase === 'end') ctx.onAnswer?.(point);
      };
      const hitTest = (pt, pxPct) => (answer && Number.isFinite(answer.x) && Math.hypot(pt.x - answer.x, (pt.y - answer.y) * ratioOf()) * pxPct < 26 ? 'move' : null);
      if (window.SylasphereZoom) zoom = window.SylasphereZoom.attach(stage, { key: `${q.id || ''}:${ctx.reveal ? 'r' : 'q'}`, readOnly: Boolean(ctx.readOnly), onPoint, hitTest });
      wrap.append(stage);
      if (zoom) wrap.append(zoom.controls);
      wrap.append(el('p', 'question-hint', ctx.reveal ? '⌖ Der Zielbereich ist eingeblendet.' : `⌖ ${Kit.modeText('hotspot')} Zwei Finger oder Doppeltipp zoomen.`));
      container.replaceChildren(wrap);
    },

    editor(q, ui, box) {
      const { div, input, labelField } = ui;
      const App = window.SchmobinApp;
      const image = input('text', q.image || '', 'input'); image.placeholder = './assets/bild.jpg oder https://…';
      box.append(labelField('Bildquelle', image));
      window.SylasphereMediaLibrary?.enhance(image, 'image');

      const grid = div('dynamic-grid');
      const xInput = input('number', q.targetX ?? 50, 'input'); xInput.min = '0'; xInput.max = '100'; xInput.step = '0.1';
      const yInput = input('number', q.targetY ?? 50, 'input'); yInput.min = '0'; yInput.max = '100'; yInput.step = '0.1';
      const radiusInput = input('number', q.radius ?? 10, 'input'); radiusInput.min = '1'; radiusInput.max = '50'; radiusInput.step = '0.1';
      grid.append(labelField('Ziel X (%)', xInput), labelField('Ziel Y (%)', yInput), labelField('Trefferradius (%)', radiusInput));
      box.append(grid);

      const stage = div('hotspot-stage hotspot-editor-stage');
      const previewImage = document.createElement('img');
      previewImage.alt = 'Hotspot-Zielbereich im Editor'; previewImage.draggable = false;
      const zone = div('hotspot-zone');
      const target = div('hotspot-marker hotspot-marker--target');
      stage.append(previewImage, zone, target);
      // Seitenverhältnis merken, damit der Treffer-Kreis auf allen Geräten gleich groß ist
      previewImage.addEventListener('load', () => {
        if (!previewImage.naturalWidth) return;
        const ratio = Number((previewImage.naturalHeight / previewImage.naturalWidth).toFixed(4));
        stage.style.setProperty('--hs-ratio', String(ratio));
        if (ratio !== Number(q.imageRatio)) { q.imageRatio = ratio; ui.queueSave(); }
      });

      const syncPreview = () => {
        const x = Kit.clamp(Number(q.targetX) || 0, 0, 100);
        const y = Kit.clamp(Number(q.targetY) || 0, 0, 100);
        const radius = Kit.clamp(Number(q.radius) || 1, 1, 50);
        zone.style.left = `${x}%`; zone.style.top = `${y}%`; zone.style.width = `${radius * 2}%`;
        target.style.left = `${x}%`; target.style.top = `${y}%`;
        const src = App.sanitizeURL(q.image || '');
        zone.hidden = target.hidden = !src;
        if (src && previewImage.getAttribute('src') !== src) previewImage.src = src;
        if (!src) previewImage.removeAttribute('src');
      };
      const updateNumber = (key, control, min, max) => {
        control.addEventListener('input', e => { q[key] = Kit.clamp(Number(e.target.value) || min, min, max); syncPreview(); ui.queueSave(); });
      };
      updateNumber('targetX', xInput, 0, 100);
      updateNumber('targetY', yInput, 0, 100);
      updateNumber('radius', radiusInput, 1, 50);
      image.addEventListener('input', e => { q.image = e.target.value; syncPreview(); ui.queueSave(); });
      // v52: Zielpunkt mit Zoom + Lupe setzen
      const before = [];
      const zoom = window.SylasphereZoom?.attach(stage, { onPoint: (pt, phase) => {
        if (!previewImage.getAttribute('src')) return;
        if (phase === 'start') before.push([q.targetX, q.targetY]);
        if (phase === 'undo') { const b = before.pop(); if (b) { [q.targetX, q.targetY] = b; xInput.value = q.targetX; yInput.value = q.targetY; syncPreview(); ui.queueSave(); } return; }
        if (!pt) return;
        q.targetX = Number(pt.x.toFixed(1)); q.targetY = Number(pt.y.toFixed(1));
        xInput.value = q.targetX; yInput.value = q.targetY; syncPreview();
        if (phase === 'end') ui.queueSave();
      } });
      syncPreview();
      box.append(div('editor-help', 'Zielpunkt direkt im Bild setzen: Klicke oder tippe auf die gesuchte Position (zoomen: Strg + Mausrad, zwei Finger oder die Knöpfe). Den Radius kannst du darunter feinjustieren.'), stage);
      if (zoom) box.append(zoom.controls);
    },

    stats: {
      aggregate(q, records) { return { kind: 'hotspot', hits: records.filter(record => Number(record?.awardedPoints) > 0).length, total: records.length }; },
      render(stats) {
        return Kit.statCards([['Treffer', `${stats.hits || 0}/${stats.total || 0}`], ['Trefferquote', `${stats.total ? Math.round((stats.hits || 0) / stats.total * 100) : 0}%`]]);
      }
    }
  });
})();
