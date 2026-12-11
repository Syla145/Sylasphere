(function () {
  'use strict';
  const Kit = window.SylasphereTypeKit;

  function withUnit(value, unit) { return `${value}${unit ? ` ${unit}` : ''}`; }

  window.SylasphereTypes.register({
    type: 'estimate',
    // v53: Probelauf-Bot – streut um die Lösung (je höher die Trefferquote, desto enger)
    botAnswer(q, bot) {
      const min = Number(q.min) || 0, max = Number(q.max) || 100, step = Number(q.step) || 1;
      const v = Number(q.correctAnswer) + Kit.Bot.noise(bot.rng) * (max - min) * 0.3 * (1.1 - (Number(bot.skill) || 0.6));
      return Number(Kit.clamp(Math.round(v / step) * step, min, max).toFixed(6));
    },
    label: 'Schätzfrage',
    icon: '≈',
    // v35: Erklärung für Spieler und Moderatoren (Neu-Karte, ?, Editor, spielmodi.html)
    help: {
      group: 'Schätzen',
      short: 'Keiner weiß es genau – schätz so gut du kannst.',
      steps: [
        'Stell deine Schätzung mit dem Regler ein.',
        'Schick ab, bevor die Zeit abläuft.',
        'Bei der Auflösung siehst du alle Tipps auf der Skala.'
      ],
      scoring: 'Je nach Einstellung: Wer am nächsten dran ist, gewinnt – oder alle innerhalb der Toleranz bekommen Punkte – oder je näher, desto mehr Punkte.',
      moderator: 'Für Zahlen, Jahreszahlen, Entfernungen und Rekorde – auch wer nichts weiß, kann mitspielen. Vorbereiten: Lösung, sinnvollen Bereich (Min/Max), Einheit und Wertung wählen. Stolperfalle: Ist der Bereich zu groß, lässt sich der Regler kaum genau einstellen.'
    },

    defaults: () => ({ min: 0, max: 100, step: 1, correctAnswer: 50, unit: '' }),

    normalize(q) {
      q.min = Kit.numberOr(q.min, 0);
      q.max = Kit.numberOr(q.max, 100);
      q.step = Math.max(0.000001, Kit.numberOr(q.step, 1));
      if (q.correctAnswer == null && q.answer != null) q.correctAnswer = q.answer;
      q.correctAnswer = Kit.numberOr(q.correctAnswer, q.min);
      if (q.unit == null) q.unit = '';
      if (q.tolerance != null && q.tolerance !== '') q.tolerance = Math.max(0, Kit.numberOr(q.tolerance, 0));
      else q.tolerance = null;
      q.toleranceMode = String(q.toleranceMode || 'absolute') === 'percent' ? 'percent' : 'absolute';
      // v24: Wertung – 'closest' (Nächste/r gewinnt), 'tolerance' (nur innerhalb der Toleranz), 'proportional' (je näher, desto mehr)
      if (!['closest', 'tolerance', 'proportional'].includes(q.scoring)) q.scoring = q.tolerance != null ? 'tolerance' : 'closest';
    },

    validate(q, report) {
      if (!(Number(q.max) > Number(q.min))) report.error('max', 'Max muss größer als Min sein.');
      if (!Number.isFinite(Number(q.correctAnswer))) report.error('correctAnswer', 'Zielwert fehlt oder ist ungültig.');
      if (Number(q.correctAnswer) < Number(q.min) || Number(q.correctAnswer) > Number(q.max)) report.warn('correctAnswer', 'Zielwert liegt außerhalb des Reglerbereichs.');
      if (q.tolerance != null && (!Number.isFinite(Number(q.tolerance)) || Number(q.tolerance) < 0)) report.error('tolerance', 'Toleranz muss leer oder eine Zahl ≥ 0 sein.');
      if (q.tolerance != null && !['absolute', 'percent'].includes(String(q.toleranceMode || 'absolute'))) report.error('toleranceMode', 'Toleranzmodus muss „absolute“ oder „percent“ sein.');
    },

    // Punkte sinken linear mit dem Abstand zum Zielwert; innerhalb der Toleranz gibt es volle Punkte.
    // Für „Nächste/r gewinnt“: kleinste Abweichung aller Antworten ermitteln
    resolve(q, answers) {
      if (q.scoring !== 'closest') return null;
      const target = Number(q.correctAnswer);
      const distances = Object.values(answers || {}).map(r => Math.abs(Number(r?.answer) - target)).filter(Number.isFinite);
      return { kind: 'closest', best: distances.length ? Math.min(...distances) : null };
    },
    score(q, answer, { base, result }) {
      const value = Number(answer);
      if (answer == null || answer === '' || !Number.isFinite(value)) return { points: 0, detail: '' };
      const target = Number(q.correctAnswer);
      const off = Math.abs(value - target);
      const threshold = q.tolerance == null ? 0 : (q.toleranceMode === 'percent' ? Math.abs(target) * Math.max(0, Number(q.tolerance) || 0) / 100 : Math.max(0, Number(q.tolerance) || 0));
      const detail = `Abweichung: ${withUnit(Number(off.toFixed(3)), q.unit)}`;
      if (q.scoring === 'closest') {
        const best = result?.kind === 'closest' ? result.best : off;
        const hit = best != null && off <= best + 1e-9;
        return { points: hit || off <= threshold ? base : 0, detail: hit ? `Am nächsten dran · ${detail}` : detail };
      }
      if (q.scoring === 'tolerance') return { points: off <= threshold ? base : 0, detail: off <= threshold ? `Innerhalb der Toleranz · ${detail}` : detail };
      const range = Math.max(Math.abs(q.max - q.min), q.step || 1);
      const distance = Math.abs(value - target);
      let points = Math.round(base * Math.max(0, 1 - distance / range));
      if (q.tolerance != null) {
        const tolerance = Math.max(0, Number(q.tolerance) || 0);
        const threshold = q.toleranceMode === 'percent' ? Math.abs(target) * tolerance / 100 : tolerance;
        if (distance <= threshold) points = base;
      }
      return { points, detail: `Abweichung: ${withUnit(Number(distance.toFixed(3)), q.unit)}` };
    },

    solutionText(q) { return withUnit(q.correctAnswer, q.unit); },
    // v34: Themen-Brett / Einsatz-Finale – richtig nur innerhalb der Toleranz (ohne Toleranz: genau der Zielwert), keine Teilpunkte
    judge(q, answer) {
      const value = Number(answer);
      if (answer == null || answer === '' || !Number.isFinite(value)) return false;
      const target = Number(q.correctAnswer);
      const threshold = q.tolerance == null ? 0 : (q.toleranceMode === 'percent' ? Math.abs(target) * Math.max(0, Number(q.tolerance) || 0) / 100 : Math.max(0, Number(q.tolerance) || 0));
      return Math.abs(value - target) <= threshold + 1e-9;
    },
    moderatorSolution(q) {
      if (q.tolerance == null) return {};
      return { extra: `Toleranz: ±${q.tolerance}${q.toleranceMode === 'percent' ? ' %' : (q.unit ? ` ${q.unit}` : '')}` };
    },
    answerLabel(q, answer) { return withUnit(answer ?? '–', q.unit); },

    render(q, container, ctx) {
      const { el, escapeHTML } = Kit;
      const wrap = Kit.baseQuestion(q);
      const block = el('div', 'estimate-block');
      const min = Number(q.min); const max = Number(q.max); const step = Number(q.step || 1);
      // null/'' = noch keine Antwort (Number(null) wäre 0 → falsche Anzeige „0 …“)
      const raw = ctx.currentAnswer;
      const hasAnswer = raw != null && raw !== '' && Number.isFinite(Number(raw));
      let value = hasAnswer ? Number(raw) : Kit.clamp(min + Math.round((max - min) / 2 / step) * step, min, max);
      const output = el('output', 'estimate-value', !hasAnswer && ctx.readOnly ? '–' : withUnit(value, q.unit));
      const rangeWrap = el('div', 'range-wrap');
      const input = document.createElement('input');
      input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value; input.disabled = Boolean(ctx.readOnly);
      input.className = 'estimate-range';
      if (ctx.reveal) {
        const target = Kit.clamp((Number(q.correctAnswer) - min) / Math.max(0.000001, max - min) * 100, 0, 100);
        const marker = el('span', 'range-target'); marker.style.left = `${target}%`; marker.title = `Lösung: ${withUnit(q.correctAnswer, q.unit)}`;
        rangeWrap.append(marker);
      }
      rangeWrap.append(input);
      const labels = el('div', 'range-labels');
      labels.innerHTML = `<span>${escapeHTML(withUnit(min, q.unit))}</span><span>${escapeHTML(withUnit(max, q.unit))}</span>`;
      input.addEventListener('input', () => { value = Number(input.value); output.textContent = withUnit(value, q.unit); ctx.onAnswer?.(value); });
      block.append(output, rangeWrap, labels); wrap.append(block); container.replaceChildren(wrap);
      if (!hasAnswer && !ctx.readOnly) ctx.onAnswer?.(value);
    },

    // v32: Beamer/Moderator – „Zwischen X und Y“, bei der Auflösung Lösung + alle Tipps als Avatare auf der Skala
    presentShowsSolution: true,
    mark(q, answer) { const n = Number(answer); return answer == null || answer === '' || !Number.isFinite(n) ? null : n; },
    present(q, container, ctx) {
      const { el, escapeHTML } = Kit;
      const wrap = Kit.baseQuestion(q);
      const min = Number(q.min), max = Number(q.max);
      const pos = v => Kit.clamp((Number(v) - min) / Math.max(0.000001, max - min) * 100, 0, 100);
      const block = el('div', `estimate-present${ctx.reveal ? ' is-revealed' : ''}`);
      if (!ctx.reveal) {
        block.innerHTML = `<div class="estimate-range-text">Zwischen <b>${escapeHTML(withUnit(min, q.unit))}</b> und <b>${escapeHTML(withUnit(max, q.unit))}</b></div>`;
      } else {
        const entries = (ctx.result?.entries || []).filter(e => Number.isFinite(Number(e.mark)));
        // Tipps übereinander stapeln, wenn sie zu dicht liegen
        const rows = []; const pins = entries.slice().sort((a, b) => a.mark - b.mark).map(e => {
          const p = pos(e.mark); let row = rows.findIndex(last => p - last >= 7); if (row < 0) { row = rows.length; rows.push(p); } else rows[row] = p;
          const player = Kit.playerOf(ctx.players, e.playerId);
          return `<span class="estimate-pin-wrap${e.correct ? ' is-hit' : ''}" style="left:${p}%;--row:${row}">${Kit.pinHTML(player, '', withUnit(e.mark, q.unit))}<em>${escapeHTML(withUnit(e.mark, q.unit))}</em></span>`;
        }).join('');
        block.style.setProperty('--rows', String(Math.max(1, rows.length)));
        block.innerHTML = `<output class="estimate-value">${escapeHTML(withUnit(q.correctAnswer, q.unit))}</output>
          <div class="estimate-scale"><div class="estimate-pins">${pins}</div><div class="estimate-track"><span class="estimate-needle" style="left:${pos(q.correctAnswer)}%"><b>${escapeHTML(withUnit(q.correctAnswer, q.unit))}</b></span></div>
          <div class="range-labels"><span>${escapeHTML(withUnit(min, q.unit))}</span><span>${escapeHTML(withUnit(max, q.unit))}</span></div></div>`;
      }
      wrap.append(block); container.replaceChildren(wrap);
    },

    editor(q, ui, box) {
      const { div, input, labelField } = ui;
      const grid = div('dynamic-grid');
      let updateTolerancePreview = () => {};
      [['Min', 'min'], ['Max', 'max'], ['Schritt', 'step'], ['Zielwert', 'correctAnswer'], ['Einheit', 'unit']].forEach(([label, key]) => {
        const inp = input(key === 'unit' ? 'text' : 'number', q[key] ?? '', 'input'); if (key !== 'unit') inp.step = 'any';
        inp.addEventListener('input', e => { q[key] = key === 'unit' ? e.target.value : Number(e.target.value); updateTolerancePreview(); ui.queueSave(); });
        grid.append(labelField(label, inp));
      });
      box.append(grid);

      const toleranceBox = div('tolerance-editor');
      const preset = document.createElement('select'); preset.className = 'select';
      const currentMode = q.toleranceMode || 'absolute';
      const currentTol = q.tolerance == null ? null : Number(q.tolerance);
      const presetValue = currentTol == null ? 'none' : (currentMode === 'percent' && [5, 10, 20].includes(currentTol) ? `pct-${currentTol}` : 'custom');
      [['none', 'Keine Toleranz'], ['pct-5', '5 %'], ['pct-10', '10 %'], ['pct-20', '20 %'], ['custom', 'Benutzerdefiniert']].forEach(([value, label]) => {
        const o = document.createElement('option'); o.value = value; o.textContent = label; o.selected = value === presetValue; preset.append(o);
      });
      const customRow = div('tolerance-custom-row');
      const modeSelect = document.createElement('select'); modeSelect.className = 'select';
      [['percent', 'Prozentual (%)'], ['absolute', 'Fester Wert (±)']].forEach(([value, label]) => { const o = document.createElement('option'); o.value = value; o.textContent = label; o.selected = currentMode === value; modeSelect.append(o); });
      const valueInput = input('number', currentTol ?? 5, 'input'); valueInput.min = '0'; valueInput.step = 'any';
      customRow.append(labelField('Art', modeSelect), labelField('Wert', valueInput));
      const preview = div('tolerance-preview');
      updateTolerancePreview = () => {
        const target = Number(q.correctAnswer);
        const tolerance = q.tolerance == null ? null : Number(q.tolerance);
        if (!Number.isFinite(target) || tolerance == null || !Number.isFinite(tolerance)) {
          preview.textContent = 'Keine Volltreffer-Toleranz: Die Punkte richten sich nur nach der Entfernung zum Zielwert.';
          return;
        }
        const absolute = (q.toleranceMode || 'absolute') === 'percent' ? Math.abs(target) * tolerance / 100 : tolerance;
        const unit = q.unit ? ` ${q.unit}` : '';
        const fmt = n => Number(Number(n).toFixed(4)).toLocaleString('de-DE');
        preview.innerHTML = `<strong>Volle Punkte:</strong> ${fmt(target - absolute)}${Kit.escapeHTML(unit)} bis ${fmt(target + absolute)}${Kit.escapeHTML(unit)} <span>(${q.toleranceMode === 'percent' ? `${tolerance} %` : `±${tolerance}${Kit.escapeHTML(unit)}`})</span>`;
      };
      const syncToleranceControls = () => {
        const selected = preset.value;
        if (selected === 'none') { q.tolerance = null; q.toleranceMode = 'absolute'; customRow.hidden = true; }
        else if (selected.startsWith('pct-')) { q.tolerance = Number(selected.split('-')[1]); q.toleranceMode = 'percent'; customRow.hidden = true; }
        else { customRow.hidden = false; q.toleranceMode = modeSelect.value; q.tolerance = Math.max(0, Number(valueInput.value) || 0); }
        updateTolerancePreview(); ui.queueSave();
      };
      preset.addEventListener('change', syncToleranceControls);
      modeSelect.addEventListener('change', syncToleranceControls);
      valueInput.addEventListener('input', syncToleranceControls);
      customRow.hidden = preset.value !== 'custom';
      toleranceBox.append(labelField('Toleranz', preset), customRow, preview);
      box.append(toleranceBox);
      const scoring = document.createElement('select'); scoring.className = 'select';
      scoring.innerHTML = '<option value="closest">Nächste/r gewinnt – wer am nächsten dran ist (und alle innerhalb der Toleranz) bekommt volle Punkte</option><option value="tolerance">Nur innerhalb der Toleranz – alle anderen 0 Punkte</option><option value="proportional">Je näher, desto mehr – Punkte sinken mit dem Abstand</option>';
      scoring.value = q.scoring || 'closest';
      scoring.addEventListener('change', e => { q.scoring = e.target.value; ui.queueSave(); });
      box.append(labelField('Wertung', scoring));
      updateTolerancePreview();
    },

    stats: {
      aggregate(q, records) {
        const nums = records.map(record => Number(record?.answer)).filter(Number.isFinite);
        if (!nums.length) return { kind: 'estimate', count: 0 };
        return { kind: 'estimate', count: nums.length, average: nums.reduce((sum, n) => sum + n, 0) / nums.length, min: Math.min(...nums), max: Math.max(...nums) };
      },
      render(stats, q) {
        if (!(Number(stats.count) > 0)) return '';
        return Kit.statCards([['Ø Schätzung', withUnit(Number(Number(stats.average).toFixed(1)), q.unit)], ['Spanne', `${stats.min}–${stats.max}`]]);
      }
    }
  });
})();
