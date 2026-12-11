(function () {
  'use strict';

  /*
   * Gemeinsames Werkzeugkit für Fragetyp-Module.
   * Enthält Hilfsfunktionen, die mehrere Typen teilen (Antwortoptionen,
   * Grundgerüst einer Frage, Bild/Audio, Options-Editor, Statistik-Bausteine).
   * Wird von der Registry vor den Typ-Dateien geladen.
   */
  const App = () => window.SchmobinApp;

  // ---------- Daten-Helfer ----------
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function numberOr(value, fallback) { const n = Number(value); return Number.isFinite(n) ? n : fallback; }
  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  function normalizeTerm(value) { return String(value || '').normalize('NFKC').trim().toLocaleLowerCase('de-DE').replace(/\s+/g, ' '); }
  function escapeHTML(value) { return App().escapeHTML(value); }

  function normalizeOptions(options) {
    if (!Array.isArray(options)) return [];
    return options.map((option, index) => {
      if (option && typeof option === 'object') return { id: String(option.id ?? String.fromCharCode(97 + index)), text: String(option.text ?? option.label ?? '') };
      return { id: String.fromCharCode(97 + index), text: String(option ?? '') };
    });
  }
  function optionById(question, id) { return (question.options || []).find(option => String(option.id) === String(id)); }
  function correctOption(question) {
    const options = question.options || [];
    const correct = String(question.correctAnswer ?? '');
    // Explizite Options-IDs/-Texte haben Vorrang; numerische Indizes bleiben für alte Quizdateien gültig.
    const direct = options.find(option => String(option.id) === correct) || options.find(option => option.text === correct);
    if (direct) return direct;
    const index = Number(correct);
    return Number.isInteger(index) && index >= 0 && index < options.length ? options[index] : null;
  }
  /** Immer gleich gemischt für denselben seed (z. B. Fragen-ID) – alle Geräte sehen dieselbe Reihenfolge */
  function seededShuffle(list, seed) {
    let h = 2166136261;
    for (const ch of String(seed || 'seed')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    const rand = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  function defaultOptions() { return [{ id: 'a', text: 'Antwort A' }, { id: 'b', text: 'Antwort B' }, { id: 'c', text: 'Antwort C' }, { id: 'd', text: 'Antwort D' }]; }

  // Gemeinsame Prüfung für Auswahl-Fragen
  function validateOptions(q, report, { needsCorrect = false } = {}) {
    if (!Array.isArray(q.options) || q.options.length < 2) report.error('options', 'Mindestens zwei Antwortoptionen sind erforderlich.');
    if ((q.options || []).some(o => !String(o.text || '').trim())) report.error('options', 'Antwortoptionen dürfen nicht leer sein.');
    const optionIds = (q.options || []).map(o => String(o.id || '').trim()).filter(Boolean);
    if (new Set(optionIds).size !== optionIds.length) report.error('options', 'Antwortoptionen enthalten doppelte IDs.');
    if (needsCorrect) {
      const index = Number(q.correctAnswer);
      const valid = new Set(optionIds).has(String(q.correctAnswer)) || (Number.isInteger(index) && index >= 0 && index < q.options.length) || q.options.some(o => o.text === String(q.correctAnswer));
      if (!valid) report.error('correctAnswer', 'Korrekte Antwort passt zu keiner Option.');
    }
  }

  // ---------- Darstellung ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function typeMeta(type) { return window.SylasphereTypes?.get(type) || { label: type, icon: '•' }; }

  function baseQuestion(question) {
    const wrap = el('div', `question-shell question-type-${question.type}`);
    const topic = window.SchmobinQuiz.topic(question.category);
    wrap.style.setProperty('--cat-hue', String(topic.hue));
    const meta = el('div', 'question-meta');
    const def = typeMeta(question.type);
    meta.append(el('span', 'pill pill--category', `${topic.icon} ${question.category || 'Ohne Thema'}`));
    meta.append(el('span', 'pill pill--type', `${def.icon || '•'} ${def.label || question.type}`));
    meta.append(el('span', 'pill pill--points', window.SchmobinQuiz?.pointsLabel ? window.SchmobinQuiz.pointsLabel(question) : `${question.points} Punkte`));
    if (question.timer > 0) meta.append(el('span', 'pill pill--timer', `${question.timer}s`)); // v31: Spieler/Beamer blenden Typ + Zeit aus (Timer läuft als Balken/Ring)
    wrap.append(meta, el('h2', 'question-title', question.text));
    return wrap;
  }
  function addImage(question, wrap) {
    const src = App().sanitizeURL(question.image || question.imageUrl || '');
    if (!src) return;
    const figure = el('figure', 'question-image');
    const img = document.createElement('img');
    img.src = src; img.alt = question.imageAlt || 'Bild zur Quizfrage'; img.loading = 'eager';
    figure.append(img); wrap.append(figure);
  }
  function addAudio(question, wrap) {
    const src = App().sanitizeURL(question.audio || question.audioUrl || '');
    const card = el('div', 'audio-card');
    card.append(el('div', 'audio-icon', '♪'));
    const body = el('div', 'audio-body');
    body.append(el('strong', '', question.audioLabel || 'Audio-Hinweis'));
    if (src) {
      const audio = document.createElement('audio');
      audio.controls = true; audio.preload = 'metadata'; audio.src = src; audio.setAttribute('playsinline', '');
      body.append(audio);
    } else body.append(el('span', 'microcopy', 'Keine Audioquelle hinterlegt.'));
    card.append(body); wrap.append(card);
  }

  /**
   * Antwort-Kacheln für alle Auswahl-Typen.
   * options: { media: 'image'|'audio', winners: [ids], detail(option) -> html, strength(option) -> 0..100, hint }
   */
  function renderChoice(question, container, ctx, options = {}) {
    const wrap = baseQuestion(question);
    if (options.media === 'image') addImage(question, wrap);
    if (options.media === 'audio') addAudio(question, wrap);
    const grid = el('div', 'answer-grid');
    let selected = ctx.currentAnswer ?? null;
    const winners = new Set((options.winners || []).map(String));
    (question.options || []).forEach((option, index) => {
      const button = el('button', 'answer-btn');
      button.type = 'button';
      button.dataset.answerId = option.id;
      const detail = ctx.reveal && options.detail ? options.detail(option) : '';
      button.innerHTML = `<span class="answer-index">${String.fromCharCode(65 + index)}</span><span class="answer-copy"><b>${escapeHTML(option.text)}</b>${detail}</span>`;
      if (String(selected) === String(option.id)) button.classList.add('is-selected');
      if (ctx.reveal && winners.size) {
        if (winners.has(String(option.id))) button.classList.add('is-correct');
        else if (String(selected) === String(option.id)) button.classList.add('is-wrong');
      }
      if (ctx.reveal && options.strength) {
        button.style.setProperty('--answer-strength', `${Math.max(4, Math.round(options.strength(option)))}%`);
        button.classList.add('has-strength');
      }
      if (ctx.readOnly) button.disabled = true;
      button.addEventListener('click', () => {
        selected = option.id;
        grid.querySelectorAll('.answer-btn').forEach(b => b.classList.toggle('is-selected', b === button));
        ctx.onAnswer?.(selected);
      });
      grid.append(button);
    });
    if (options.hint && !ctx.reveal) wrap.append(el('p', 'question-hint', options.hint));
    wrap.append(grid);
    container.replaceChildren(wrap);
  }

  // ---------- Editor ----------
  /**
   * Options-Editor für Auswahl-Typen.
   * mode: 'correct' (Radio für richtige Antwort) | 'survey' (Prozentwerte) | 'consensus' (ohne Lösung)
   */
  function choiceEditor(q, ui, box, mode) {
    const { div, input, button } = ui;
    const list = div('');
    (q.options || []).forEach((opt, i) => {
      const row = div(`option-row option-row--${mode}`);
      if (mode === 'correct') {
        const radio = document.createElement('input');
        radio.type = 'radio'; radio.name = `correct_${q.id}`; radio.checked = String(correctOption(q)?.id || '') === String(opt.id); radio.title = 'Richtige Antwort';
        radio.addEventListener('change', () => { q.correctAnswer = opt.id; ui.queueSave(); });
        row.append(radio);
      } else row.append(div('option-kind', mode === 'survey' ? `${i + 1}.` : '•'));
      // v30: Kennung (a, b, c …) wird automatisch vergeben – hier nur der Buchstabe zur Orientierung
      const badge = div('option-letter', String.fromCharCode(65 + (i % 26)));
      badge.title = 'Antwort ' + String.fromCharCode(65 + (i % 26));
      const txt = input('text', opt.text, 'input'); txt.addEventListener('input', e => { opt.text = e.target.value; ui.queueSave(); });
      txt.setAttribute('aria-label', `Antwort ${String.fromCharCode(65 + (i % 26))}`);
      row.append(badge, txt);
      if (mode === 'survey') {
        const value = input('number', opt.value ?? 0, 'input'); value.min = '0'; value.max = '100'; value.step = '0.1'; value.title = 'Anteil in Prozent';
        value.addEventListener('input', e => { opt.value = Number(e.target.value) || 0; ui.queueSave(); });
        row.append(value);
      }
      row.append(button('✕', 'icon-btn', () => {
        q.options.splice(i, 1);
        if (mode === 'correct' && !q.options.some(o => String(o.id) === String(q.correctAnswer))) q.correctAnswer = q.options[0]?.id || '';
        ui.structuralChange();
      }));
      list.append(row);
    });
    box.append(list, button('+ Antwort', 'btn btn--small', () => {
      q.options = q.options || [];
      const id = nextOptionId(q.options); // v30: freie Kennung, auch nach dem Löschen einzelner Antworten
      const option = { id, text: `Antwort ${String.fromCharCode(65 + (q.options.length % 26))}` };
      if (mode === 'survey') option.value = 0;
      q.options.push(option);
      if (mode === 'correct') q.correctAnswer ||= id;
      ui.structuralChange();
    }));
  }
  /** Nächste freie Antwort-Kennung (a, b, c … z, a2 …) */
  function nextOptionId(options) {
    const used = new Set((options || []).map(o => String(o.id)));
    for (let n = 1; n < 50; n++) for (let i = 0; i < 26; i++) { const id = String.fromCharCode(97 + i) + (n > 1 ? n : ''); if (!used.has(id)) return id; }
    return `o${Date.now().toString(36)}`;
  }
  function textField(q, ui, key, label, placeholder, onChange) {
    const control = ui.input('text', q[key] ?? '', 'input');
    if (placeholder) control.placeholder = placeholder;
    control.addEventListener('input', e => { q[key] = e.target.value; onChange?.(); ui.queueSave(); });
    return ui.labelField(label, control);
  }

  // ---------- Mediendateien (v20) ----------
  // Formate, die auf allen Geräten (auch älteren iPhones) zuverlässig laufen
  const MEDIA_FORMATS = {
    image: { good: ['webp', 'jpg', 'jpeg', 'png', 'svg', 'gif', 'avif'], label: 'Bild' },
    audio: { good: ['mp3', 'm4a', 'aac'], label: 'Audio' },
    video: { good: ['mp4', 'webm'], label: 'Video' }
  };
  const FORMAT_HINTS = {
    heic: 'HEIC (iPhone-Fotoformat) läuft in vielen Browsern nicht – bitte als JPG oder WebP speichern.',
    heif: 'HEIF läuft in vielen Browsern nicht – bitte als JPG oder WebP speichern.',
    tif: 'TIFF zeigt kein Browser an – bitte als JPG oder WebP speichern.',
    tiff: 'TIFF zeigt kein Browser an – bitte als JPG oder WebP speichern.',
    bmp: 'BMP ist sehr groß – besser als JPG oder WebP speichern.',
    wav: 'WAV ist etwa zehnmal so groß wie MP3 – für schnelles Laden besser als MP3 speichern.',
    flac: 'FLAC ist sehr groß und läuft nicht überall – besser als MP3 speichern.',
    ogg: 'OGG läuft auf älteren iPhones nicht – besser als MP3 speichern.',
    oga: 'OGG läuft auf älteren iPhones nicht – besser als MP3 speichern.',
    opus: 'Opus läuft auf älteren iPhones nicht – besser als MP3 speichern.',
    wma: 'WMA läuft in Browsern nicht – bitte als MP3 speichern.',
    mov: 'MOV läuft nicht in allen Browsern – besser als MP4 (H.264) speichern.',
    avi: 'AVI läuft in Browsern nicht – bitte als MP4 (H.264) speichern.',
    mkv: 'MKV läuft nicht in allen Browsern – besser als MP4 (H.264) speichern.'
  };
  function mediaKindOf(path) {
    const ext = mediaExt(path);
    return Object.keys(MEDIA_FORMATS).find(kind => MEDIA_FORMATS[kind].good.includes(ext))
      || (['heic', 'heif', 'tif', 'tiff', 'bmp'].includes(ext) ? 'image' : ['wav', 'flac', 'ogg', 'oga', 'opus', 'wma'].includes(ext) ? 'audio' : ['mov', 'avi', 'mkv'].includes(ext) ? 'video' : '');
  }
  function mediaExt(path) {
    const clean = String(path || '').split(/[?#]/)[0];
    const match = /\.([a-z0-9]{2,5})$/i.exec(clean);
    return match ? match[1].toLowerCase() : '';
  }
  /**
   * Hinweise zu einer Medienangabe (ohne Netzwerk): Format, Dateiname, fremde Links.
   * kind: 'image' | 'audio' | 'video'; options.needsCors: Datei wird per Web Audio geladen (Song-Enthüllung)
   * Rückgabe: [{ level: 'error' | 'warn' | 'info', text }]
   */
  function mediaAdvice(path, kind, options = {}) {
    const raw = String(path || '').trim();
    const out = [];
    if (!raw) return out;
    if (/^data:/i.test(raw)) {
      if (raw.length > 300000) out.push({ level: 'warn', text: 'Die Datei ist direkt ins Quiz eingebettet und sehr groß. Besser ins Repo (assets/) hochladen und den Pfad eintragen.' });
      return out;
    }
    const external = /^https?:\/\//i.test(raw);
    if (/^http:\/\//i.test(raw)) out.push({ level: 'warn', text: 'Unsichere Adresse (http://) – wird auf der https-Website oft blockiert. Mit https:// oder als Datei im Repo verwenden.' });
    if (/drive\.google\.|docs\.google\.|dropbox\.com|1drv\.ms|onedrive\.live|icloud\.com/i.test(raw)) out.push({ level: 'warn', text: 'Links zu Google Drive, Dropbox, OneDrive oder iCloud funktionieren fast nie. Datei lieber ins Repo (assets/) hochladen.' });
    else if (/youtube\.com|youtu\.be|spotify\.com|open\.spotify/i.test(raw)) out.push({ level: 'error', text: 'YouTube- und Spotify-Links sind keine Mediendateien und funktionieren hier nicht.' });
    if (!external && /^[a-z]:\\|^\/(users|home)\//i.test(raw)) out.push({ level: 'error', text: 'Das ist ein Pfad auf deinem Computer. Datei ins Repo (assets/) hochladen und z. B. ./assets/bild.jpg eintragen.' });
    const ext = mediaExt(raw);
    const actual = mediaKindOf(raw);
    if (ext && actual && actual !== kind) out.push({ level: 'error', text: `Das ist eine ${MEDIA_FORMATS[actual].label}-Datei (.${ext}), hier wird ${kind === 'image' ? 'ein Bild' : kind === 'audio' ? 'eine Audiodatei' : 'ein Video'} erwartet.` });
    else if (FORMAT_HINTS[ext]) out.push({ level: ext === 'wav' || ext === 'bmp' ? 'warn' : 'error', text: FORMAT_HINTS[ext] });
    else if (!ext && !external) out.push({ level: 'warn', text: 'Keine Dateiendung erkennbar (z. B. .jpg oder .mp3).' });
    if (!external) {
      const name = raw.split('/').pop();
      if (/\s/.test(raw)) out.push({ level: 'warn', text: 'Leerzeichen im Dateinamen machen oft Ärger – besser Bindestriche verwenden (z. B. eiffel-turm.jpg).' });
      else if (/[äöüßÄÖÜ]|[^\x00-\x7f]/.test(name)) out.push({ level: 'warn', text: 'Umlaute/Sonderzeichen im Dateinamen machen oft Ärger – besser nur a–z, 0–9 und Bindestriche.' });
      if (!out.some(item => item.level === 'error') && !/^(\.\/|\.\.\/)?assets\//.test(raw) && !/^\.?\/?data\//.test(raw)) out.push({ level: 'info', text: 'Tipp: Mediendateien gehören in den Ordner assets/, z. B. ./assets/bilder/…' });
    } else if (options.needsCors && !window.SylasphereCloudMedia?.isStorageUrl(raw) && !/^https:\/\/firebasestorage\.googleapis\.com\//i.test(raw)) {
      // v55: Text passend zur Datei-Art (vorher stand auch bei der Bild-Enthüllung der Song-Hinweis)
      out.push({ level: 'warn', text: options.corsText || (kind === 'image'
        ? 'Fremde Bild-Links funktionieren bei der Bild-Enthüllung oft nur eingeschränkt (das stufenweise Zeichnen braucht eine Freigabe der fremden Seite). Bild lieber hochladen.'
        : 'Fremde Links funktionieren bei der Song-Enthüllung meist nicht (der sekundengenaue Ausschnitt braucht eine Freigabe der fremden Seite). Datei lieber ins Repo hochladen.') });
    }
    return out;
  }
  /** Für validate(): Hinweise als Fehler/Warnungen im Prüfbericht */
  function validateMedia(q, key, kind, report, options) {
    mediaAdvice(q[key], kind, options).forEach(item => {
      if (item.level === 'error') report.error(key, item.text);
      else if (item.level === 'warn') report.warn(key, item.text);
    });
  }
  /** Textfeld für eine Mediendatei: im Editor mit Dateiauswahl (📁) und Live-Prüfung */
  function mediaField(q, ui, key, label, kind, placeholder, onChange, options) {
    const field = textField(q, ui, key, label, placeholder, onChange);
    const control = field.querySelector('input');
    window.SylasphereMediaLibrary?.enhance(control, kind, options);
    return field;
  }

  // ---------- Statistik ----------
  function choiceAggregate(question, records, result) {
    const counts = result?.counts ? clone(result.counts) : Object.fromEntries((question.options || []).map(option => [String(option.id), 0]));
    if (!result?.counts) records.forEach(record => {
      const key = String(record?.answer ?? '');
      if (Object.prototype.hasOwnProperty.call(counts, key)) counts[key] += 1;
    });
    return { kind: 'choice', counts };
  }
  function choiceStatsHTML(stats, question) {
    const counts = stats.counts || {};
    const max = Math.max(1, ...Object.values(counts).map(Number));
    return `<div class="stat-bars">${(question.options || []).map(o => `<div><span>${escapeHTML(o.text)}</span><div class="bar"><i style="width:${Math.round((Number(counts[o.id]) || 0) / max * 100)}%"></i></div><b>${Number(counts[o.id]) || 0}</b></div>`).join('')}</div>`;
  }
  const choiceStats = { aggregate: choiceAggregate, render: choiceStatsHTML };
  function statCards(cards) {
    return `<div class="stat-cards">${cards.map(([label, value]) => `<div><span>${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong></div>`).join('')}</div>`;
  }

  // ---- Freitext mit Lösungen vergleichen (v26, aus Fight List übernommen):
  // exakt, einzelnes Wort ab 4 Buchstaben (z. B. Nachname „Obama“) oder mit kleinem Tippfehler
  function editDistance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      let best = row[0];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        best = Math.min(best, row[j]);
      }
      if (best > limit) return limit + 1;
      prev = row;
    }
    return prev[b.length];
  }
  const typoTolerance = term => (term.length >= 8 ? 2 : term.length >= 4 ? 1 : 0);
  const cleanTerm = value => normalizeTerm(value).replace(/[.,'’"!?()\-]/g, ' ').replace(/\s+/g, ' ').trim();
  /** Bewertung 0 (exakt) … 3 (Tippfehler in einem Wort) oder null (kein Treffer) */
  function termScore(term, solution) {
    const t = cleanTerm(term), full = cleanTerm(solution);
    if (!t || !full) return null;
    const words = full.split(' ').filter(w => w.length >= 4);
    if (full === t) return 0;
    if (words.includes(t)) return 1;
    if (editDistance(t, full, typoTolerance(full)) <= typoTolerance(full)) return 2;
    if (t.length >= 4 && words.some(w => editDistance(t, w, typoTolerance(w)) <= typoTolerance(w))) return 3;
    return null;
  }
  /** Bester Treffer eines Begriffs in einer Lösungsliste: { kind: 'exact'|'fuzzy'|'none', solution, index } */
  function matchTerm(term, solutions, skip = null) {
    let best = null;
    (solutions || []).forEach((solution, index) => {
      if (skip?.has(index)) return;
      const score = termScore(term, solution);
      if (score !== null && (!best || score < best.score)) best = { index, score };
    });
    if (!best) return { kind: 'none' };
    return { kind: best.score <= 1 ? 'exact' : 'fuzzy', solution: String(solutions[best.index]), index: best.index };
  }

  /** v32: Spieler zu einer ID (für Avatare in Präsentationen) */
  function playerOf(players, id) {
    const p = (players || []).find(x => String(x.id) === String(id));
    return { name: p?.name || 'Spieler', avatar: App()?.avatar ? App().avatar(p?.avatar) : (p?.avatar || '🙂') };
  }
  /** Avatar-Pin mit kleinem Namen (Name auch als Tooltip) */
  function pinHTML(player, extraClass = '', extra = '') {
    return `<span class="present-pin ${extraClass}" title="${escapeHTML(player.name)}${extra ? ` · ${escapeHTML(extra)}` : ''}"><i>${escapeHTML(player.avatar)}</i><small>${escapeHTML(player.name)}</small></span>`;
  }

  /** v55: Liste „✓ Getroffen: …“ / „✗ Daneben: …“ mit Avatar, vollem Namen und Punkten (Hotspot, Punktlandung) */
  function hitListHTML(entries, players, { hit = 'Getroffen', miss = 'Daneben', isHit = e => Boolean(e.correct) } = {}) {
    const list = (entries || []).filter(e => e && e.mark);
    if (!list.length) return '';
    const chip = e => { const p = playerOf(players, e.playerId); return `<span class="hit-chip"><i>${escapeHTML(p.avatar)}</i><b>${escapeHTML(e.name || p.name)}</b><em>${Math.round(Number(e.points) || 0)} P</em></span>`; };
    const hits = list.filter(isHit).sort((a, b) => (b.points || 0) - (a.points || 0)), misses = list.filter(e => !isHit(e));
    const row = (cls, label, arr) => `<div class="hit-row ${cls}"><strong>${label} (${arr.length})</strong><div class="hit-chips">${arr.length ? arr.map(chip).join('') : '<span class="hit-none">niemand</span>'}</div></div>`;
    return `<div class="hit-list">${row('is-hit', `✓ ${hit}`, hits)}${row('is-miss', `✗ ${miss}`, misses)}</div>`;
  }

  /** v35: Hinweistext aus der Erklärung des Spielmodus (eine Textquelle: help in types/<typ>.js) */
  function modeText(type, key = 'short', index = null) {
    const help = window.SylasphereTypes?.get(type)?.help;
    const value = help?.[key];
    return String((Array.isArray(value) ? value[index ?? 0] : value) || '');
  }

  // ---------- v37: Stufen-Spielmodi mit Einloggen (Hinweis-Kaskade, Bild-Enthüllung) ----------
  /*
   * Gemeinsame Logik: Stufen werden nacheinander aufgedeckt, jeder loggt EINMAL eine Freitext-Antwort ein
   * (gesperrt, Stufe stempelt die Engine). Punkte = Fragenpunkte × Prozent der Stufe, falsch = 0.
   * Prüfung: exakt/Variante = ✓, Tippfehler (matchTerm „fuzzy“) = ≈ (zählt als richtig), sonst ✗ – der Moderator kann umdrehen.
   * Aufgedeckte Inhalte kommen online nur über state.stageReveal (schreibt das Moderator-Gerät), nie über die Frage selbst.
   */
  const Stages = (() => {
    const defaultPercents = n => Array.from({ length: n }, (_, i) => Math.max(0, 100 - 20 * i));
    const list = value => (Array.isArray(value) ? value : String(value ?? '').split(/\n|\|/)).map(v => String(v).trim()).filter(Boolean);
    function normalize(q, count) {
      q.timer = 0;
      q.solution = String(q.solution ?? q.correctAnswer ?? '').trim().slice(0, 120);
      q.aliases = list(q.aliases).map(v => v.slice(0, 120)).slice(0, 20);
      const given = Array.isArray(q.percents) ? q.percents : [];
      const defaults = defaultPercents(count);
      q.percents = defaults.map((d, i) => clamp(Math.round(numberOr(given[i], d)), 0, 100));
      q.autoAdvance = clamp(Math.round(numberOr(q.autoAdvance, 0)), 0, 600); // 0 = Moderator schaltet weiter
    }
    function validate(q, report, count) {
      if (!q.solution) report.error('solution', 'Lösung fehlt.');
      q.percents.forEach((pct, i) => { if (i && pct > q.percents[i - 1]) report.warn('percents', `Stufe ${i + 1} gibt mehr Punkte als Stufe ${i}.`); });
      if (q.autoAdvance > 0 && q.autoAdvance < 5) report.warn('autoAdvance', 'Automatisch weiter unter 5 Sekunden ist sehr knapp.');
      if (count < 2) report.error('stages', 'Mindestens zwei Stufen sind nötig.');
    }
    const solutions = q => [q.solution, ...(q.aliases || [])].filter(Boolean);
    const textOf = answer => (answer && typeof answer === 'object' ? String(answer.text || '').trim() : '');
    const count = q => (Array.isArray(q.percents) && q.percents.length) || 1;
    const stageOf = (q, answer) => clamp(Math.round(numberOr(answer?.stage, 0)), 0, count(q) - 1);
    /** true (✓ exakt/Variante), 'fuzzy' (≈ Tippfehler), false (✗) */
    function check(q, answer) {
      const text = textOf(answer);
      if (!text) return false;
      const m = matchTerm(text, solutions(q));
      return m.kind === 'exact' ? true : m.kind === 'fuzzy' ? 'fuzzy' : false;
    }
    function isRight(q, answer, result, playerId) {
      const v = result?.verdicts ? result.verdicts[playerId] : undefined;
      if (typeof v === 'boolean') return v && Boolean(textOf(answer));
      return check(q, answer) !== false;
    }
    function score(q, answer, { base, result, playerId }) {
      if (!textOf(answer)) return { points: 0, detail: 'Nicht eingeloggt' };
      const s = stageOf(q, answer); const pct = q.percents[s] ?? 0;
      const ok = isRight(q, answer, result, playerId);
      return { points: ok ? Math.round(base * pct / 100) : 0, detail: `Stufe ${s + 1} · ${pct} % · ${ok ? 'richtig' : 'falsch'}` };
    }
    const judge = (q, answer, { result, playerId } = {}) => Boolean(textOf(answer)) && isRight(q, answer, result, playerId);
    const answerLabel = (q, answer) => (textOf(answer) ? `${textOf(answer)} · Stufe ${stageOf(q, answer) + 1}` : '–');
    const mark = (q, answer) => (textOf(answer) ? { s: stageOf(q, answer), f: check(q, answer) === 'fuzzy' ? 1 : 0 } : null);
    const recordStage = r => { const v = r?.answer?.stage ?? r?.stage; return v == null ? NaN : Number(v); };

    /** Stufen-Leiste; mit ctx.answers + players: Avatare derer, die bei der Stufe eingeloggt haben */
    function rail(q, ctx, { vertical = false, pins = true } = {}) {
      const box = el('div', `stage-rail${vertical ? ' is-vertical' : ''}`);
      const current = clamp(Math.round(numberOr(ctx.stage, 0)), 0, count(q) - 1);
      const records = Object.entries(ctx.answers || {});
      q.percents.forEach((pct, i) => {
        const chip = el('div', 'stage-chip');
        chip.dataset.stage = String(i);
        chip.innerHTML = `<b>${vertical ? `Stufe ${i + 1}` : i + 1}</b><small>${pct} %</small>`;
        if (pins) {
          const who = records.filter(([, r]) => Number.isFinite(recordStage(r)) && clamp(recordStage(r), 0, count(q) - 1) === i);
          if (who.length) { const p = el('div', 'stage-pins'); p.innerHTML = who.map(([id]) => pinHTML(playerOf(ctx.players, id))).join(''); chip.append(p); }
        }
        box.append(chip);
      });
      markRail(box, current, ctx.reveal);
      return box;
    }
    function markRail(root, current, reveal) {
      root.querySelectorAll('.stage-chip').forEach(chip => {
        const i = Number(chip.dataset.stage);
        chip.classList.toggle('is-current', !reveal && i === current);
        chip.classList.toggle('is-past', !reveal && i < current);
        chip.classList.toggle('is-future', !reveal && i > current);
      });
    }
    /** Auflösung: Lösung groß, dann pro Spieler Stufe + Antwort + Punkte */
    function resultCard(q, ctx) {
      const card = el('div', 'stage-result');
      const head = el('div', 'stage-solution');
      head.append(el('span', 'eyebrow', 'Lösung'), el('strong', '', q.solution || '–'));
      card.append(head);
      const entries = Array.isArray(ctx.result?.entries) ? ctx.result.entries : [];
      if (ctx.players?.length) {
        const byId = new Map(entries.map(e => [String(e.playerId), e]));
        const rows = ctx.players.map(p => ({ p, e: byId.get(String(p.id)) }))
          .sort((a, b) => (b.e?.points || 0) - (a.e?.points || 0) || (numberOr(a.e?.mark?.s, 99) - numberOr(b.e?.mark?.s, 99)));
        const listBox = el('div', 'stage-result-list');
        listBox.innerHTML = rows.map(({ p, e }) => {
          const who = playerOf(ctx.players, p.id);
          if (!e) return `<div class="stage-result-row is-missing"><span class="stage-who"><i>${escapeHTML(who.avatar)}</i><strong>${escapeHTML(who.name)}</strong></span><span>–</span><span>nicht eingeloggt</span><b>0</b></div>`;
          const text = String(e.answer || '').replace(/ · Stufe \d+$/, '');
          const sign = e.correct ? (e.mark?.f ? '≈✓' : '✓') : '✗';
          return `<div class="stage-result-row ${e.correct ? 'is-right' : 'is-wrong'}"><span class="stage-who"><i>${escapeHTML(who.avatar)}</i><strong>${escapeHTML(who.name)}</strong></span><span>${e.mark ? `Stufe ${numberOr(e.mark.s, 0) + 1}` : ''}</span><span>„${escapeHTML(text)}“ ${sign}</span><b>+${Math.round(e.points || 0)}</b></div>`;
        }).join('');
        card.append(listBox);
      }
      return card;
    }
    /** Handy: Eingabe + Hinweis; eingeloggt = gesperrt */
    function loginArea(q, ctx) {
      const box = el('div', 'stage-login');
      const answer = ctx.currentAnswer && typeof ctx.currentAnswer === 'object' ? ctx.currentAnswer : null;
      if (ctx.reveal) {
        if (textOf(answer)) box.append(el('div', 'song-own-answer', `Deine Antwort: ${answerLabel(q, answer)}`));
        return box;
      }
      if (ctx.readOnly) {
        if (textOf(answer)) box.append(el('div', 'song-own-answer is-locked', `🔒 Deine Antwort: „${textOf(answer)}“`));
        return box;
      }
      const input = document.createElement('input');
      input.className = 'input stage-input'; input.type = 'text'; input.maxLength = 120; input.autocomplete = 'off'; input.spellcheck = false;
      input.placeholder = 'Deine Antwort …'; input.value = textOf(answer); input.setAttribute('aria-label', 'Deine Antwort');
      input.addEventListener('input', () => { const t = input.value.trim(); ctx.onAnswer?.(t ? { text: input.value.slice(0, 120) } : null); });
      box.append(input, el('p', 'question-hint', 'Einloggen ist fest – danach kannst du nichts mehr ändern. Wer bis zur letzten Stufe nicht einloggt, bekommt 0.'));
      return box;
    }
    /** Editor: Lösung + Varianten, Punkte je Stufe, Weiterschalten (gemeinsam für beide Stufen-Modi) */
    function editorCommon(q, ui, box, stageLabel = 'Stufe') {
      const { div, input, labelField } = ui;
      const sol = input('text', q.solution || '', 'input'); sol.maxLength = 120; sol.placeholder = 'z. B. Tokio';
      sol.addEventListener('input', e => { q.solution = e.target.value; ui.queueSave(); });
      const area = document.createElement('textarea'); area.className = 'input textarea'; area.rows = 2; area.value = (q.aliases || []).join('\n'); area.placeholder = 'z. B. Tokyo';
      area.addEventListener('input', e => { q.aliases = list(e.target.value); ui.queueSave(); });
      const g = div('dynamic-grid'); g.append(labelField('Lösung', sol), labelField('Weitere gültige Lösungen / Schreibweisen (je Zeile)', area));
      box.append(g, div('editor-help', 'Tippfehler erkennt das System selbst (≈) – du kannst vor der Auflösung jede Antwort umdrehen.'));
      const pctBox = div('stage-percent-editor');
      pctBox.append(div('field-label', `Punkte je ${stageLabel} (% der Fragenpunkte)`));
      const row = div('stage-percent-row');
      q.percents.forEach((pct, i) => {
        const f = input('number', pct, 'input'); f.min = '0'; f.max = '100'; f.step = '5'; f.setAttribute('aria-label', `${stageLabel} ${i + 1} in Prozent`);
        f.addEventListener('input', e => { q.percents[i] = clamp(Math.round(Number(e.target.value) || 0), 0, 100); ui.queueSave(); });
        row.append(labelField(`${i + 1}`, f));
      });
      pctBox.append(row);
      const auto = input('number', q.autoAdvance || 0, 'input'); auto.min = '0'; auto.max = '600'; auto.step = '5';
      auto.addEventListener('input', e => { q.autoAdvance = clamp(Math.round(Number(e.target.value) || 0), 0, 600); ui.queueSave(); });
      const ga = div('dynamic-grid'); ga.append(labelField('Automatisch weiter alle … Sekunden (0 = Moderator mit „Nächster Schritt“/Leertaste)', auto));
      box.append(pctBox, ga);
    }
    return { defaultPercents, normalize, validate, solutions, textOf, stageOf, check, isRight, score, judge, answerLabel, mark, rail, markRail, resultCard, loginArea, list, editorCommon };
  })();

  // ---------- v42: Listen importieren (CSV/Excel) – Spalte A Name, B Wert/Rang, C Bildlink ----------
  const Table = (() => {
    /** Zahl aus „1.234,5“, „1,234.5“, „66,7“, „120 Mio“ … */
    function number(raw) {
      let t = String(raw ?? '').replace(/[^\d,.\-]/g, '');
      if (!t) return null;
      if (/,\d{1,2}$/.test(t) || (t.includes(',') && !t.includes('.'))) t = t.replace(/\./g, '').replace(',', '.');
      else t = t.replace(/,/g, '');
      const n = Number(t);
      return Number.isFinite(n) ? n : null;
    }
    function splitLine(line, sep) {
      const out = []; let cur = ''; let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') { if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted; }
        else if (ch === sep && !quoted) { out.push(cur); cur = ''; }
        else cur += ch;
      }
      out.push(cur);
      return out.map(c => c.trim());
    }
    /** Text (CSV mit ; , oder Tab, Kopfzeile optional) → [{ name, value, image }] */
    function parse(text) {
      const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (!lines.length) return [];
      const first = lines[0];
      const sep = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
      const rows = lines.map(l => splitLine(l, sep));
      if (rows.length && /name|begriff|antwort|spieler/i.test(rows[0][0] || '') && number(rows[0][1]) == null) rows.shift(); // Kopfzeile
      return rows.filter(r => r[0]).map(r => ({ name: r[0].slice(0, 120), value: number(r[1]), image: String(r[2] || '').trim() }));
    }
    const TEMPLATE = 'Name;Wert;Bild\nElon Musk;1;https://…/musk.jpg\nJeff Bezos;2;\nBernard Arnault;3;\n';
    /** Editor-Baustein: Datei hochladen (.csv/.txt/.tsv) oder Text einfügen; Vorlage herunterladen */
    function importer(ui, { title = 'Liste importieren', hint = '', onRows, template = TEMPLATE, valueLabel = 'Wert' } = {}) {
      const box = ui.div('table-import');
      const head = ui.div('table-import-head');
      head.append(ui.div('field-label', title));
      const file = document.createElement('input'); file.type = 'file'; file.accept = '.csv,.txt,.tsv,text/csv,text/plain'; file.hidden = true;
      const pick = ui.button('📄 Datei hochladen (CSV)', 'btn btn--small', () => file.click());
      const dl = ui.button('⬇ Vorlage', 'btn btn--small btn--ghost', () => {
        const blob = new Blob(['﻿' + template], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sylasphere-liste.csv'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
      head.append(pick, dl, file);
      const area = document.createElement('textarea'); area.className = 'input textarea'; area.rows = 3;
      area.placeholder = `Oder einfügen (z. B. aus Excel kopiert):\nName;${valueLabel};Bildlink`;
      const take = ui.button('Übernehmen', 'btn btn--small', () => use(area.value));
      const use = text => {
        const rows = parse(text);
        if (!rows.length) { App().toast(`Keine Zeile erkannt. Format: Name; ${valueLabel}; Bildlink (optional)`, 'error'); return; }
        onRows?.(rows); area.value = '';
        App().toast(`${rows.length} Zeilen übernommen.`, 'success');
      };
      file.addEventListener('change', async () => { const f = file.files?.[0]; if (f) use(await f.text()); file.value = ''; });
      box.append(head, ui.div('editor-help', hint || `Format: eine Zeile pro Eintrag – Spalte A Name, Spalte B ${valueLabel}, Spalte C Bildlink (optional). In Excel „Speichern unter → CSV (Trennzeichen-getrennt)“. Trennzeichen ; , oder Tab, Kopfzeile darf drin sein.`), area, take);
      return box;
    }
    return { parse, number, importer, TEMPLATE };
  })();
  /** v42: Platz-Prozente (100 / 70 / 50 / 30, Rest 10) */
  const PLACE_PERCENTS = [100, 70, 50, 30];
  const placePercent = rank => (PLACE_PERCENTS[rank - 1] ?? 10);

  // ---------- v42: Nenn-Spiele (Knapp daneben, Zielsumme) – Spiellogik ohne DOM ----------
  /*
   * Spieler nennen reihum (oder alle gleichzeitig) Namen. Steht der Name in der hinterlegten Liste, kommt der Wert
   * automatisch, sonst trägt der Moderator ihn ein. Jeder Name nur einmal pro Spiel. Das Moderator-Gerät führt den Stand.
   * cfg(q) liefert: { rounds, mode: 'turns'|'all', distance(picksOfPlayer, q) → Zahl (kleiner = besser) }
   */
  /** v55: Reihenfolge einer Runde (0-basiert): gerade Runden wie ausgelost, ungerade umgekehrt */
  const snakeOrder = (order, round) => (Number(round) % 2 ? order.slice().reverse() : order.slice());
  /** v55: Doppelte Namen verboten „innerhalb einer Runde“ (Standard) oder „im ganzen Spiel“ */
  const dupScope = q => (q?.dupScope === 'game' ? 'game' : 'round');
  function Picks(cfg) {
    const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
    const list = v => (Array.isArray(v) ? v : []);
    function normalize(game) {
      if (!game || typeof game !== 'object') return null;
      const g = JSON.parse(JSON.stringify(game));
      g.order = list(g.order).map(String); g.waiting = list(g.waiting).map(String); g.used = list(g.used).map(String);
      g.roundOrder = list(g.roundOrder).map(String);
      g.picks = g.picks && typeof g.picks === 'object' ? g.picks : {};
      g.order.forEach(id => { g.picks[id] = list(g.picks[id]).map(p => Object.assign({}, p, { value: p?.value == null || !Number.isFinite(Number(p.value)) ? null : Number(p.value) })); });
      g.round = num(g.round, 0); g.turn = num(g.turn, 1); g.seq = num(g.seq, 1);
      g.note = g.note || null;
      return g;
    }
    const bump = g => { g.seq = (g.seq || 0) + 1; return g; };
    function beginRound(g, q) {
      const c = cfg(q);
      if (g.round >= c.rounds) { g.phase = missing(g) ? 'check' : 'done'; g.active = ''; g.waiting = []; return g; }
      // v55: Schlangen-Reihenfolge – Runde 1 wie ausgelost, Runde 2 genau umgekehrt, Runde 3 wieder wie Runde 1 …
      g.roundOrder = snakeOrder(g.order, g.round);
      g.waiting = g.roundOrder.slice();
      // v55: „Doppelte Namen verboten innerhalb einer Runde“ (Standard) → Sperrliste zu Beginn jeder Runde leeren
      if (dupScope(q) === 'round') g.used = [];
      g.active = c.mode === 'all' ? '' : g.waiting[0];
      g.phase = 'play';
      return g;
    }
    const missing = g => g.order.some(id => (g.picks[id] || []).some(p => p.value == null));
    function start(q, ids, now = Date.now(), rand = Math.random) {
      const order = ids.map(String);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      const g = { kind: 'picks', questionId: String(q.id || ''), order, picks: Object.fromEntries(order.map(id => [id, []])), used: [], round: 0, turn: 1, note: null, startedAt: now, seq: 1 };
      return order.length ? beginRound(g, q) : Object.assign(g, { phase: 'done', active: '', waiting: [] });
    }
    /** Liste: exakter/ungefährer Treffer → { index, name, value, image } */
    function lookup(q, text) {
      const names = list(q.list).map(e => e.name);
      if (!names.length) return null;
      const m = matchTerm(text, names);
      if (m.kind === 'none') return null;
      const e = q.list[m.index];
      return { index: m.index, name: e.name, value: e.value == null ? null : Number(e.value), image: e.image || '' };
    }
    function input(inputGame, q, playerId, answer, now = Date.now()) {
      const g = normalize(inputGame);
      const id = String(playerId);
      if (!g || g.phase !== 'play' || !answer || typeof answer !== 'object') return inputGame;
      const c = cfg(q);
      if (c.mode === 'all' ? (!g.waiting.includes(id) || num(answer.round, -1) !== g.round) : (g.active !== id || num(answer.turn, -1) !== g.turn)) return inputGame;
      const text = String(answer.text || '').trim().slice(0, 80);
      if (!text) return inputGame;
      const hit = lookup(q, text);
      const key = hit ? `L${hit.index}` : normalizeTerm(cleanTerm(text));
      if (g.used.includes(key)) { g.note = { by: id, text, reason: 'used', at: now }; g.turn += 1; return bump(g); }
      g.used.push(key);
      g.picks[id].push({ round: g.round, text: hit ? hit.name : text, said: text, value: hit ? hit.value : null, image: hit ? hit.image : '', auto: Boolean(hit && hit.value != null) });
      g.note = { by: id, text: hit ? hit.name : text, reason: 'ok', at: now };
      g.waiting = g.waiting.filter(x => x !== id);
      g.turn += 1;
      if (!g.waiting.length) { g.round += 1; beginRound(g, q); }
      else if (c.mode !== 'all') g.active = g.waiting[0];
      return bump(g);
    }
    /** Moderator: skip | stop | val:<spieler>:<nr>=<wert> */
    function act(inputGame, q, action, now = Date.now()) {
      const g = normalize(inputGame);
      if (!g) return inputGame;
      const val = /^val:([^:]+):(\d+)=(.*)$/.exec(String(action));
      if (val) {
        const p = g.picks[val[1]]?.[Number(val[2])];
        if (!p) return inputGame;
        const n = Table.number(val[3]);
        p.value = n; p.auto = false;
        if (g.phase === 'check' && !missing(g)) g.phase = 'done';
        return bump(g);
      }
      if (action === 'skip' && g.phase === 'play') {
        const who = cfg(q).mode === 'all' ? g.waiting.slice() : [g.active];
        who.forEach(id => g.picks[id].push({ round: g.round, text: '– (übersprungen)', said: '', value: null, image: '', auto: false, skipped: true }));
        g.waiting = g.waiting.filter(x => !who.includes(x));
        g.turn += 1; g.note = null;
        if (!g.waiting.length) { g.round += 1; beginRound(g, q); } else g.active = g.waiting[0];
        return bump(g);
      }
      if (action === 'stop' && g.phase !== 'done') { g.phase = missing(g) ? 'check' : 'done'; g.active = ''; g.waiting = []; return bump(g); }
      if (action === 'finish' && g.phase === 'check') { g.phase = 'done'; return bump(g); }
      return inputGame;
    }
    const tick = inputGame => inputGame;
    const isOver = game => Boolean(game && game.phase === 'done');
    function placements(inputGame, q) {
      const g = normalize(inputGame);
      if (!g) return [];
      const dist = id => { const d = cfg(q).distance(g.picks[id] || [], q); return Number.isFinite(d) ? d : Infinity; };
      const rows = g.order.map(id => ({ playerId: id, distance: dist(id) }));
      return rows.map(r => Object.assign(r, { rank: 1 + rows.filter(o => o.distance < r.distance).length }))
        .map(r => Object.assign(r, { tied: rows.some(o => o !== r && o.distance === r.distance), winner: r.rank === 1 }))
        .sort((a, b) => a.rank - b.rank);
    }
    const pointsFor = (q, place, base) => (place && Number.isFinite(place.distance) ? Math.round(base * placePercent(place.rank) / 100) : 0);
    /** Wer darf gerade nennen? (alle gleichzeitig → alle Wartenden) */
    const inputFrom = (game, q) => (cfg(q).mode === 'all' ? (game?.waiting || []) : [game?.active].filter(Boolean));
    /** Demo (spielmodi.html / Editor-Vorschau): Bot nennt einen Namen aus der Liste oder einen Platzhalter */
    function demoMove(game, q, botId, now = Date.now()) {
      const g = normalize(game);
      const free = list(q.list).find((e, i) => !g.used.includes(`L${i}`));
      return input(game, q, botId, { turn: g.turn, round: g.round, text: free ? free.name : `Bot-Tipp ${g.turn}` }, now);
    }
    /** Demo: fehlende Werte zufällig eintragen (der „Moderator“ ist in der Demo das System) */
    function demoAssist(game, q) {
      const g = normalize(game);
      let changed = false;
      g.order.forEach(id => (g.picks[id] || []).forEach(p => { if (p.value == null) { p.value = Math.round(1 + Math.random() * 50); changed = true; } }));
      if (!changed) return game;
      if (g.phase === 'check') g.phase = 'done';
      return bump(g);
    }
    return { start, input, act, tick, isOver, placements, pointsFor, normalize, lookup, missing, inputFrom, demoMove, demoAssist, host: true };
  }
  /** v42: Zahl schön (Tausenderpunkte, Komma) */
  const fmtNumber = v => (v == null || !Number.isFinite(Number(v)) ? '?' : Number(v).toLocaleString('de-DE', { maximumFractionDigits: 2 }));

  // ---------- v42: Anzeige der Nenn-Spiele (Tabelle, Eingabe, Moderator-Panel) ----------
  const PicksUI = (() => {
    const esc = v => escapeHTML(v);
    const nameOf = (players, id) => playerOf(players, id);
    /** Tabelle: Zeilen = Runden (Ziele) bzw. Nennungen, Spalten = Spieler; Fußzeile = Ergebnis */
    function table(q, game, players, { rowLabel, footer, cellExtra, hidden, order, winners }) {
      if (!game) return '';
      // hidden (v43): Werte/Abstände erst bei der Auflösung zeigen – sonst wäre es zu leicht
      // v56: order = Spalten-Reihenfolge der Auflösung (schlechtester zuerst, Gewinner zuletzt) → Spalte für Spalte aufdecken
      const ids = Array.isArray(order) && order.length ? order : (game.order || []);
      const staged = Array.isArray(order) && order.length > 0;
      const col = i => (staged ? ` style="--col:${i}"` : '');
      const win = id => (staged && (winners || []).includes(id) ? ' is-winner' : '');
      const rows = Math.max(...ids.map(id => (game.picks[id] || []).length), game.phase === 'play' ? game.round + 1 : 0, 0);
      const head = `<tr><th></th>${ids.map((id, i) => { const p = nameOf(players, id); return `<th class="picks-head${game.active === id ? ' is-active' : ''}${win(id)}${staged ? ' picks-col' : ''}"${col(i)}><span class="picks-avatar">${esc(p.avatar)}</span><span class="picks-name">${esc(p.name)}</span></th>`; }).join('')}</tr>`;
      let body = '';
      for (let r = 0; r < rows; r++) {
        body += `<tr class="${game.phase === 'play' && r === game.round ? 'is-current' : ''}"><th>${rowLabel(r)}</th>${ids.map((id, i) => {
          const pick = (game.picks[id] || []).find(x => x.round === r) || (q.kind === 'sum' ? (game.picks[id] || [])[r] : null);
          const cls = `${win(id)}${staged ? ' picks-col' : ''}`;
          // v56: leere bzw. verdeckte Felder zeigen nur „?“
          if (!pick) return `<td class="is-empty${cls}"${col(i)}><span class="picks-q">?</span></td>`;
          const img = pick.image ? `<img src="${esc(App().sanitizeURL(pick.image))}" alt="" loading="lazy">` : '';
          if (hidden) return `<td class="${cls.trim()}"${col(i)}>${img}<strong>${esc(pick.text)}</strong><small class="picks-hidden">?</small></td>`;
          return `<td class="${cls.trim()}"${col(i)}>${img}<strong>${esc(pick.text)}</strong><small>${pick.value == null ? '⏳ Wert folgt' : esc(fmtNumber(pick.value))}${cellExtra ? cellExtra(pick, r) : ''}</small></td>`;
        }).join('')}</tr>`;
      }
      const foot = footer ? `<tr class="picks-total"><th>${footer.label}</th>${ids.map((id, i) => `<td class="${(win(id) + (staged ? ' picks-col' : '')).trim()}"${col(i)}>${hidden ? '<span class="picks-q">?</span>' : footer.cell(id)}</td>`).join('')}</tr>` : '';
      return `<div class="picks-table-wrap"><table class="picks-table${staged ? ' is-staged-reveal' : ''}">${head}${body}${foot}</table></div>`;
    }
    /** v56: Auflösungs-Reihenfolge – größter Abstand zuerst, Gewinner zuletzt (unvollständige ganz vorne) */
    function revealOrder(placements) {
      return (placements || []).slice().sort((a, b) => (b.distance === a.distance ? 0 : !Number.isFinite(b.distance) ? 1 : !Number.isFinite(a.distance) ? -1 : b.distance - a.distance)).map(p => String(p.playerId));
    }
    /** Werte sieht nur der Moderator – Spieler und Beamer erst bei der Auflösung */
    const valuesHidden = ctx => !ctx.reveal && ctx.role !== 'moderator';
    /** v55: Reihenfolge der aktuellen Runde – wer ist dran, wer kommt als Nächstes (nur reihum) */
    function orderHTML(game, players) {
      if (!game || game.phase !== 'play' || !game.active) return '';
      const order = (game.roundOrder && game.roundOrder.length ? game.roundOrder : snakeOrder(game.order || [], game.round)).map(String);
      const waiting = (game.waiting || []).map(String);
      const nextId = waiting.find(id => id !== game.active) || '';
      const items = order.map(id => {
        const p = nameOf(players, id);
        const state = id === game.active ? 'is-active' : !waiting.includes(id) ? 'is-done' : id === nextId ? 'is-next' : '';
        const tag = id === game.active ? '<em>dran</em>' : id === nextId ? '<em>als Nächstes</em>' : !waiting.includes(id) ? '<em>✓</em>' : '';
        return `<li class="picks-order-item ${state}"><span class="picks-order-avatar">${esc(p.avatar)}</span><span class="picks-order-name">${esc(p.name)}</span>${tag}</li>`;
      }).join('');
      return `<div class="picks-order"><span class="picks-order-label">Runde ${Number(game.round) + 1}${Number(game.round) % 2 ? ' · umgekehrt' : ''}</span><ol>${items}</ol></div>`;
    }
    function status(game, players, reveal) {
      if (!game) return '<div class="notice picks-status">Gleich geht’s los – der Moderator startet das Spiel.</div>';
      if (game.phase === 'play' && game.active) return `<div class="notice picks-status is-turn">👉 <strong>${esc(nameOf(players, game.active).name)}</strong> ist dran</div>${orderHTML(game, players)}`;
      if (game.phase === 'play') return `<div class="notice picks-status is-turn">✍️ Alle nennen gleichzeitig – noch ${game.waiting.length}</div>`;
      if (game.phase === 'check') return '<div class="notice picks-status">⏳ Der Moderator trägt die letzten Werte ein …</div>';
      return `<div class="notice notice--success picks-status">🏁 ${reveal ? 'Auflösung – so sieht’s aus:' : 'Fertig – gleich kommt die Auflösung.'}</div>`;
    }
    function canInput(q, game, me, mode) {
      if (!game || game.phase !== 'play' || !me) return false;
      return mode === 'all' ? (game.waiting || []).includes(me) : game.active === me;
    }
    /** Handy: Eingabe „Nennen“ (nur wer dran ist) + Hinweis bei doppeltem Namen */
    function inputBox(container, q, game, ctx, mode, placeholder) {
      const me = String(ctx.playerId || '');
      const box = el('div', 'picks-input');
      if (game?.note?.by === me && game.note.reason === 'used') box.append(el('div', 'notice notice--warning', `„${game.note.text}“ wurde ${dupScope(q) === 'round' ? 'in dieser Runde' : 'in diesem Spiel'} schon genannt – nimm einen anderen.`));
      if (!canInput(q, game, me, mode) || ctx.reveal || !ctx.onInput) { container.append(box); return; }
      const row = el('div', 'picks-input-row');
      const input = document.createElement('input'); input.className = 'input'; input.type = 'text'; input.maxLength = 80; input.autocomplete = 'off'; input.placeholder = placeholder; input.setAttribute('aria-label', placeholder);
      const send = el('button', 'btn btn--primary', 'Nennen'); send.type = 'button';
      const go = () => { const t = input.value.trim(); if (!t) return; send.disabled = true; ctx.onInput({ turn: game.turn, round: game.round, text: t, at: Date.now() }); };
      send.addEventListener('click', go);
      input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      row.append(input, send);
      box.append(el('div', 'picks-your-turn', mode === 'all' ? '✍️ Deine Nennung' : '👉 Du bist dran!'), row);
      container.append(box);
      setTimeout(() => input.focus({ preventScroll: true }), 30);
    }
    /** Moderator-Panel: Start, Werte eintragen/korrigieren, Überspringen, Beenden */
    function panel(q, game, h, { rowLabel, count }) {
      const e = h.esc;
      if (!game) return `<div class="duel-control"><div class="duel-control-info"><strong>${h.count} Spieler · ${count}</strong><span>Reihenfolge wird ausgelost. Steht ein Name in deiner Liste, kommt der Wert automatisch – sonst trägst du ihn hier ein.</span></div><button type="button" class="btn btn--primary duel-big" data-duel="start" ${h.count ? '' : 'disabled'}>🎲 Spiel starten</button></div>`;
      const rows = [];
      (game.order || []).forEach(id => (game.picks[id] || []).forEach((p, k) => {
        rows.push(`<div class="picks-edit${p.value == null ? ' is-missing' : ''}"><span><strong>${e(h.name(id))}</strong> · ${e(rowLabel(p.round))}: ${e(p.text)}${p.said && p.said !== p.text ? ` <small>(„${e(p.said)}“)</small>` : ''}${p.auto ? ' <small>📋 aus Liste</small>' : ''}</span><input class="input" id="pv-${e(id)}-${k}" inputmode="decimal" value="${p.value == null ? '' : e(String(p.value))}" placeholder="Wert"><button type="button" class="btn btn--small" data-duel="val:${e(id)}:${k}" data-duel-input="#pv-${e(id)}-${k}">✓</button></div>`);
      }));
      const missing = (game.order || []).some(id => (game.picks[id] || []).some(p => p.value == null));
      const top = game.phase === 'play'
        ? `<div class="notice">${game.active ? `👉 <strong>${e(h.name(game.active))}</strong> ist dran` : `✍️ Alle nennen gleichzeitig – noch ${game.waiting.length}`}</div>`
        : game.phase === 'check' ? `<div class="notice notice--warning"><strong>Noch Werte offen.</strong> Trag sie unten ein – dann geht es weiter.</div>`
          : '<div class="notice notice--success"><strong>🏁 Spiel fertig.</strong> Tippe auf „✓ Auflösen“ (Leertaste). Werte kannst du bis dahin noch ändern.</div>';
      const buttons = `<div class="duel-secondary">${game.phase === 'play' ? '<button type="button" class="btn btn--small" data-duel="skip">⏭ Überspringen</button>' : ''}${game.phase !== 'done' ? '<button type="button" class="btn btn--ghost btn--small" data-duel="stop">🏁 Spiel beenden</button>' : ''}${game.phase === 'check' && !missing ? '<button type="button" class="btn btn--small" data-duel="finish">✓ Fertig</button>' : ''}</div>`;
      return `<div class="duel-control picks-panel">${top}${rows.length ? `<div class="picks-edits">${rows.join('')}</div>` : ''}${buttons}</div>`;
    }
    /** v55: Editor-Auswahl „Doppelte Namen verboten: innerhalb einer Runde / im ganzen Spiel“ */
    function dupField(q, ui) {
      const sel = document.createElement('select'); sel.className = 'select';
      sel.innerHTML = '<option value="round">innerhalb einer Runde (Standard)</option><option value="game">im ganzen Spiel</option>';
      sel.value = dupScope(q); sel.addEventListener('change', e => { q.dupScope = e.target.value; ui.queueSave(); });
      return ui.labelField('Doppelte Namen verboten', sel);
    }
    return { table, status, inputBox, panel, canInput, valuesHidden, orderHTML, dupField, revealOrder };
  })();

  // ---------------------------------------------------------------- v53: Bots für den Probelauf
  /*
   * Helfer für die optionale Typ-Funktion botAnswer(q, bot) – bot = { rng, skill (0…1), me, players, game, stage, state }.
   * botAnswer gibt die Antwort zurück, wie sie ein Spieler abschicken würde (engine.submitAnswer), oder null (= noch nicht / nicht dran).
   */
  const Bot = (() => {
    const hit = (bot, factor = 1) => bot.rng() < Math.min(0.98, Math.max(0.02, (Number(bot.skill) || 0.6) * factor));
    const pick = (rng, arr) => (arr && arr.length ? arr[Math.floor(rng() * arr.length) % arr.length] : undefined);
    const between = (rng, a, b) => a + rng() * (b - a);
    /** ungefähr normalverteilt (−1…1 meist) */
    const noise = rng => (rng() + rng() + rng() - 1.5) / 1.5;
    const WRONG = ['Keine Ahnung', 'Banane', 'Paris', 'Elvis', 'Mond', 'Blau', 'Pizza', 'Berlin', 'Kartoffel', 'Einhorn'];
    /** Tippfehler: zwei Buchstaben tauschen oder einen weglassen */
    function typo(text, rng) {
      const t = String(text || '');
      if (t.length < 4) return t;
      const i = 1 + Math.floor(rng() * (t.length - 2));
      return rng() < 0.5 ? t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2) : t.slice(0, i) + t.slice(i + 1);
    }
    /** Lösungstext: richtig, mit Tippfehler (meist noch erkannt) oder ein falscher Begriff */
    function text(bot, solution, others = []) {
      if (!solution) return pick(bot.rng, WRONG);
      if (hit(bot)) return bot.rng() < 0.2 ? typo(solution, bot.rng) : String(solution);
      const wrong = others.filter(o => cleanTerm(o) !== cleanTerm(solution));
      return pick(bot.rng, wrong.length ? wrong : WRONG);
    }
    /** Auswahl-Kachel: richtige Option-ID mit Wahrscheinlichkeit skill, sonst eine andere */
    function choice(q, bot, correctId) {
      const ids = (q.options || []).map(o => String(o.id));
      if (!ids.length) return null;
      const right = String(correctId ?? q.correctAnswer ?? '');
      if (ids.includes(right) && hit(bot)) return right;
      return pick(bot.rng, ids.filter(id => id !== right)) ?? ids[0];
    }
    /** Liste mit gelegentlichen Vertauschungen (Sortieren, Zuordnen) */
    function swapSome(list, bot) {
      const out = list.slice();
      const swaps = hit(bot, 1.15) ? 0 : 1 + Math.floor(bot.rng() * 2);
      for (let k = 0; k < swaps && out.length > 1; k++) { const i = Math.floor(bot.rng() * out.length); const j = (i + 1 + Math.floor(bot.rng() * (out.length - 1))) % out.length; [out[i], out[j]] = [out[j], out[i]]; }
      return out;
    }
    /** Stufen-Modi: früher einloggen, je sicherer der Bot ist (null = noch warten) */
    function wantsStage(bot, stage, count) {
      const last = Math.max(0, (Number(count) || 1) - 1);
      if (stage >= last) return true;
      return bot.rng() < 0.2 + (Number(bot.skill) || 0.6) * 0.35 + stage * 0.2;
    }
    return { hit, pick, between, noise, typo, text, choice, swapSome, wantsStage, WRONG };
  })();

  window.SylasphereTypeKit = {
    Bot,
    modeText, Stages, Table, PLACE_PERCENTS, placePercent, Picks, fmtNumber, PicksUI, snakeOrder, dupScope,
    playerOf, pinHTML, hitListHTML,
    clone, numberOr, clamp, normalizeTerm, escapeHTML, cleanTerm, matchTerm, editDistance,
    nextOptionId, MEDIA_FORMATS, mediaExt, mediaKindOf, mediaAdvice, validateMedia, mediaField,
    normalizeOptions, optionById, correctOption, defaultOptions, validateOptions, seededShuffle,
    el, baseQuestion, addImage, addAudio, renderChoice,
    choiceEditor, textField,
    choiceStats, statCards,
    app: App
  };
})();
