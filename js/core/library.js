(function () {
  'use strict';

  /*
   * Quiz-Bibliothek (v46) – gemeinsame Ansicht für Moderator-Start und Editor-Start.
   * ------------------------------------------------------------------
   * Karten statt Dropdown: Titelbild (settings.cover) oder Design-Farbe, Titel, Fragenanzahl,
   * geschätzte Dauer, verwendete Spielmodi (max. 4 Symbole + „+n“), „zuletzt gespielt / bearbeitet“.
   * Quellen: „Meine Quizze“ (SylasphereCloud, Übersicht userQuizzes/<uid>/index) und die Beispiele
   * (data/quiz-list.json – Kennzahlen werden aus den Dateien berechnet). Dazu „📄 Meine Spiele“ (Spielberichte).
   *
   * Logik ohne DOM (estimate, filterItems, cardHTML …) wird in Node getestet; mount() baut die Oberfläche.
   */
  const LAST_PLAYED_KEY = 'sylasphere:lastPlayed';
  const MAX_MODES = 4;
  const Quiz = () => window.SchmobinQuiz;
  const App = () => window.SchmobinApp;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

  // ---------- Kennzahlen ----------
  const BUFFER_S = 25;       // Öffnen, Auflösen, Erklären pro Frage
  const NO_TIMER_S = 45;     // Fragen ohne Timer (Buzzer, Lückentext …)
  const GAME_S = 150;        // rundenbasierte Spiele (Zeitduell, Einordnen, Nenn-Spiele …)
  const ROUND_S = 20;        // Rundenwechsel / Zwischenstand
  /** → { questions, rounds, seconds, minutes, modes: [Spielmodus-IDs in Reihenfolge des ersten Auftretens] } */
  function estimate(quizData) {
    const quiz = quizData?.quiz || quizData || {};
    const rounds = Array.isArray(quiz.rounds) ? quiz.rounds : [];
    const defaultTimer = num(quiz.settings?.defaultTimer) || 20;
    const modes = [];
    let seconds = 0, questions = 0;
    rounds.forEach(round => {
      seconds += ROUND_S;
      (round.questions || []).forEach(q => {
        questions += 1;
        if (q?.type && !modes.includes(q.type)) modes.push(q.type);
        const game = Quiz()?.gameOf?.(q);
        const timed = Quiz()?.hasTimer ? Quiz().hasTimer(q) : num(q?.timer) > 0;
        const t = game ? GAME_S : timed ? (num(q.timer) || defaultTimer) : NO_TIMER_S;
        seconds += t + BUFFER_S;
      });
    });
    if (quiz.settings?.finalWager) seconds += 60;
    const minutes = questions ? Math.max(1, Math.round(seconds / 60 / (seconds > 900 ? 5 : 1)) * (seconds > 900 ? 5 : 1)) : 0;
    return { questions, rounds: rounds.length, seconds, minutes, modes };
  }

  /** Zusätzliche Felder für die Übersicht in „Meine Quizze“ (cloud-quizzes.js) */
  function indexFields(quizData) {
    const e = estimate(quizData);
    const cover = String(quizData?.quiz?.settings?.cover || '').trim();
    return { modes: e.modes.slice(0, 30).join(','), minutes: e.minutes, cover: /^https?:\/\//.test(cover) || cover.startsWith('./') || cover.startsWith('assets/') ? cover.slice(0, 600) : '' };
  }

  // ---------- zuletzt gespielt (pro Gerät; eigene Quizze zusätzlich online) ----------
  function lastPlayedMap() { try { return JSON.parse(localStorage.getItem(LAST_PLAYED_KEY) || '{}') || {}; } catch (_) { return {}; } }
  function markPlayed(key) {
    if (!key) return;
    try { const map = lastPlayedMap(); map[key] = Date.now(); localStorage.setItem(LAST_PLAYED_KEY, JSON.stringify(map)); } catch (_) {}
  }

  // ---------- Einträge ----------
  /** Eintrag aus „Meine Quizze“ (Index) */
  function cloudItem(entry, played = {}) {
    const modes = Array.isArray(entry.modes) ? entry.modes : String(entry.modes || '').split(',').filter(Boolean);
    const key = `cloud:${entry.id}`;
    return {
      key, id: entry.id, source: 'mine', title: String(entry.title || 'Ohne Titel'), description: String(entry.description || ''),
      questions: num(entry.questionCount), minutes: num(entry.minutes) || (num(entry.questionCount) ? Math.max(1, Math.round(num(entry.questionCount) * 70 / 60)) : 0),
      modes, cover: String(entry.cover || ''), theme: String(entry.theme || ''),
      updatedAt: num(entry.updatedAt), playedAt: Math.max(num(entry.lastPlayedAt), num(played[key]))
    };
  }
  /** Eintrag für ein Beispiel-Quiz (Datei in data/) */
  function exampleItem(listEntry, quizData, played = {}, order = 0) {
    const file = String(listEntry.file || listEntry.filename || '');
    const key = file;
    const e = quizData ? estimate(quizData) : { questions: 0, minutes: 0, modes: [] };
    return {
      key, file, source: 'example', title: String(listEntry.title || quizData?.quiz?.title || file), description: String(listEntry.description || quizData?.quiz?.description || ''),
      questions: e.questions, minutes: e.minutes, modes: e.modes, cover: String(listEntry.cover || quizData?.quiz?.settings?.cover || ''), theme: String(listEntry.theme || quizData?.quiz?.settings?.theme || ''),
      // v63: cover in quiz-list.json (Vorschaubild) hat Vorrang vor settings.cover der Quizdatei
      // v61: Abschnitt unter „📁 Beispiele“: 'normal' | '<design-id>' | 'demos' (ohne Angabe = Weitere Demos)
      group: String(listEntry.group || 'demos').trim() || 'demos', order: num(order),
      updatedAt: 0, playedAt: num(played[key])
    };
  }

  /**
   * v62: Reiter „📁 Beispiele“ in genau drei Rubriken (ohne DOM), leere Rubriken entfallen:
   * 🎨 Designs (je Design ein Beispielquiz = group ≠ 'demos'; Normal → Designs in Katalog-Reihenfolge → unbekannte wie in quiz-list.json)
   * → 📣 Veröffentlicht (publicExamples, neueste zuerst) → 🧪 Weitere Demos (group 'demos', eingeklappt).
   * → [{ id, title, icon, collapsed, items }]
   */
  function themeCatalog(catalog) { return catalog || window.SylasphereThemes?.list?.() || []; }
  function exampleSections(items, { catalog } = {}) {
    const list = (items || []).filter(isExample);
    const byOrder = (a, b) => num(a.order) - num(b.order);
    const repo = list.filter(it => it.source === 'example').sort(byOrder);
    const themes = themeCatalog(catalog);
    const rank = it => { if (it.group === 'normal') return -1; const i = themes.findIndex(t => t.id === it.group); return i < 0 ? 999 : i; };
    const designs = repo.filter(it => it.group !== 'demos').sort((a, b) => rank(a) - rank(b) || byOrder(a, b));
    return [
      { id: 'designs', title: 'Designs', icon: '🎨', collapsed: false, items: designs },
      { id: 'public', title: 'Veröffentlicht', icon: '📣', collapsed: false, items: list.filter(it => it.source === 'public').sort((a, b) => num(b.publishedAt) - num(a.publishedAt)) },
      { id: 'demos', title: 'Weitere Demos', icon: '🧪', collapsed: true, items: repo.filter(it => it.group === 'demos') }
    ].filter(sec => sec.items.length);
  }

  /** v62: Badge einer Design-Beispielkarte: „❓ Normal“ (v63) bzw. Design-Symbol + Name (z. B. „🏈 Gameday“) */
  function designLabel(group, catalog) {
    if (!group || group === 'demos') return '';
    if (group === 'normal') return '❓ Normal'; // v63
    const t = themeCatalog(catalog).find(x => x.id === group) || window.SylasphereThemes?.get?.(group) || null;
    return `${t?.badge ? `${t.badge} ` : ''}${t?.name || group}`;
  }

  /** v62: Rubriken als HTML – jede mit normalem Karten-Raster; open = Set der aufgeklappten eingeklappten Rubriken */
  function sectionsHTML(sections, cardOptions = {}, open = new Set()) {
    return sections.map(sec => {
      const head = `<span class="lib-sec-icon" aria-hidden="true">${sec.icon}</span><span class="lib-sec-title">${esc(sec.title)}</span><span class="lib-sec-count">${sec.items.length}</span>`;
      const cards = `<div class="lib-grid lib-sec-grid">${sec.items.map(it => cardHTML(it, cardOptions)).join('')}</div>`;
      return sec.collapsed
        ? `<details class="lib-sec lib-sec--${esc(sec.id)}" data-sec="${esc(sec.id)}"${open.has(sec.id) ? ' open' : ''}><summary class="lib-sec-head">${head}</summary>${cards}</details>`
        : `<section class="lib-sec lib-sec--${esc(sec.id)}" data-sec="${esc(sec.id)}"><h3 class="lib-sec-head">${head}</h3>${cards}</section>`;
    }).join('');
  }

  /** v51: Eintrag für ein veröffentlichtes Beispiel (Firestore publicExamples/<id>) */
  function publicItem(entry, played = {}) {
    const key = `pub:${entry.id}`;
    const modes = Array.isArray(entry.modes) ? entry.modes : String(entry.modes || '').split(',').filter(Boolean);
    return {
      key, id: entry.id, source: 'public', title: String(entry.title || 'Ohne Titel'), description: String(entry.description || ''),
      questions: num(entry.questionCount), minutes: num(entry.minutes), modes, cover: String(entry.cover || ''), theme: String(entry.theme || ''),
      author: String(entry.author || ''), publishedAt: num(entry.publishedAt),
      updatedAt: 0, playedAt: num(played[key])
    };
  }
  /** Beispiel = Repo-Datei (data/) oder veröffentlichtes Beispiel */
  const isExample = item => item?.source === 'example' || item?.source === 'public';

  /** Suche (Titel, Beschreibung) + Filter 'all' | 'mine' | 'examples'; eigene zuerst, dann zuletzt gespielt/bearbeitet */
  function filterItems(items, { query = '', filter = 'all' } = {}) {
    const q = String(query || '').trim().toLocaleLowerCase('de');
    return (items || [])
      .filter(it => filter === 'all' || (filter === 'mine' ? it.source === 'mine' : isExample(it)))
      .filter(it => !q || `${it.title} ${it.description}`.toLocaleLowerCase('de').includes(q))
      .sort((a, b) => (a.source === b.source ? 0 : a.source === 'mine' ? -1 : 1) || Math.max(b.playedAt, b.updatedAt) - Math.max(a.playedAt, a.updatedAt));
  }

  function when(ms) {
    if (!ms) return '';
    const d = new Date(ms), today = new Date();
    const yest = new Date(today); yest.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return `heute ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
    if (d.toDateString() === yest.toDateString()) return 'gestern';
    return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: d.getFullYear() === today.getFullYear() ? undefined : '2-digit' });
  }
  function coverStyle(item) {
    const theme = window.SylasphereThemes?.get?.(item.theme || window.SylasphereThemes?.DEFAULT) || null;
    const sw = theme?.swatch || ['#0c1327', '#7c5cff', '#28d7d0'];
    const gradient = `linear-gradient(135deg, ${sw[0]}, ${sw[1]} 60%, ${sw[2]})`;
    const url = item.cover && App()?.sanitizeURL ? App().sanitizeURL(item.cover) : '';
    // v63: dunkler Verlauf oben/unten, damit Badge und Spielmodus-Symbole auf bunten Bildern lesbar bleiben
    return url ? `background:${gradient};background-image:linear-gradient(to bottom, rgba(0,0,0,.35), transparent 35%, transparent 50%, rgba(0,0,0,.6)), url("${String(url).replace(/"/g, '%22')}"), ${gradient};background-size:cover;background-position:center` : `background:${gradient}`;
  }

  /** Karten-HTML. primary: 'start' (Moderator) oder 'edit' (Editor) */
  function cardHTML(item, { primary = 'start', canPublish = false } = {}) {
    const icons = Quiz()?.TYPE_ICONS || {};
    const labels = Quiz()?.TYPE_LABELS || {};
    const modes = item.modes.slice(0, MAX_MODES).map(t => `<span title="${esc(labels[t] || t)}">${esc(icons[t] || '•')}</span>`).join('') + (item.modes.length > MAX_MODES ? `<i title="${esc(item.modes.slice(MAX_MODES).map(t => labels[t] || t).join(', '))}">+${item.modes.length - MAX_MODES}</i>` : '');
    const meta = [
      item.questions ? `${item.questions} ${item.questions === 1 ? 'Frage' : 'Fragen'}` : '',
      item.minutes ? `⏱ ~${item.minutes} Min` : '',
      item.playedAt ? `▶ gespielt ${when(item.playedAt)}` : item.updatedAt ? `✎ bearbeitet ${when(item.updatedAt)}` : item.publishedAt ? `📢 ${when(item.publishedAt)}` : ''
    ].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
    const mine = item.source === 'mine';
    const startBtn = `<button type="button" class="btn ${primary === 'start' ? 'btn--primary lib-grow' : ''}" data-lib="start" title="Starten">▶${primary === 'start' ? ' Starten' : ''}</button>`;
    const example = isExample(item);
    // v51: Beispiele werden nie selbst verändert – Bearbeiten öffnet eine Kopie
    const editBtn = example
      ? `<button type="button" class="btn ${primary === 'edit' ? 'btn--primary lib-grow' : 'lib-row'}" data-lib="edit" title="Als Kopie bearbeiten – das Beispiel bleibt unverändert">✎ Als Kopie bearbeiten</button>`
      : `<button type="button" class="btn ${primary === 'edit' ? 'btn--primary lib-grow' : ''}" data-lib="edit" title="Bearbeiten">✎${primary === 'edit' ? ' Bearbeiten' : ''}</button>`;
    // v51: Admins veröffentlichen eigene Quizze als Beispiel
    const publish = mine && canPublish
      ? (item.published
        ? `<button type="button" class="btn lib-pub" data-lib="publish" title="Das Beispiel durch den aktuellen Stand ersetzen">📢 Neu veröffentlichen</button><button type="button" class="btn lib-pub" data-lib="unpublish" title="Beispiel zurückziehen – dein Quiz bleibt erhalten">Zurückziehen</button>`
        : `<button type="button" class="btn lib-pub" data-lib="publish" title="Eine Kopie als Beispiel für alle angemeldeten Moderatoren veröffentlichen">📢 Als Beispiel veröffentlichen</button>`)
      : '';
    const dupBtn = `<button type="button" class="btn" data-lib="duplicate" title="Duplizieren">⧉</button>`;
    // v53: Probelauf – das Quiz allein am Laptop mit Bots testen (lokal, nichts geht online)
    const trialBtn = `<button type="button" class="btn lib-row lib-trial" data-lib="trial" title="Allein mit Bots testen – Moderator, Beamer und Handy auf einem Bildschirm">🧪 Probelauf</button>`;
    const actions = (primary === 'edit' ? editBtn + startBtn + dupBtn : example ? startBtn + dupBtn + editBtn : startBtn + editBtn + dupBtn)
      + (mine ? `<button type="button" class="btn btn--danger" data-lib="delete" title="Löschen">🗑</button>` : '')
      + trialBtn
      + publish;
    const tag = mine ? `☁️ Meins${item.published ? ' · 📢 veröffentlicht' : ''}` : item.source === 'public' ? `📁 Beispiel${item.author ? ` · ${item.author}` : ''}` : designLabel(item.group) || '📁 Beispiel'; // v62: Design-Beispiele zeigen ihr Design
    return `<article class="lib-card" data-key="${esc(item.key)}"><div class="lib-cover" style="${esc(coverStyle(item))}"><span class="lib-tag">${esc(tag)}</span><div class="lib-modes">${modes}</div></div><div class="lib-body"><h3>${esc(item.title)}</h3>${item.description ? `<p>${esc(item.description)}</p>` : ''}<div class="lib-meta">${meta}</div><div class="lib-actions">${actions}</div></div></article>`;
  }

  // ---------- Oberfläche ----------
  /**
   * mount(container, { primary, newCard, onStart(item), onEdit(item), onImport(file), extraLinks: [{label, onClick}] })
   * Lädt Beispiele + „Meine Quizze“ selbst; Duplizieren/Löschen erledigt die Bibliothek.
   */
  function mount(container, options = {}) {
    if (!container) return null;
    // v62: Reiter Beispiele · Meine Quizze · Meine Spiele (kein „Alle“); Start immer auf „Beispiele“ (options.filter für den Editor)
    const TABS = [['examples', '📁 Beispiele'], ['mine', '☁️ Meine Quizze'], ['games', '📄 Meine Spiele']];
    const ui = { items: [], query: '', filter: TABS.some(([id]) => id === options.filter) ? options.filter : 'examples', loading: true, error: '', reports: null, open: new Set() };
    container.classList.add('lib');
    container.innerHTML = `<div class="lib-bar"><h2 class="lib-title">📚 ${esc(options.title || 'Quiz-Bibliothek')}</h2><input class="input lib-search" type="search" placeholder="🔍 Quiz suchen …" aria-label="Quiz suchen"><div class="lib-filter" role="tablist" aria-label="Filter">${TABS.map(([id, label]) => `<button type="button" role="tab" data-filter="${id}" aria-selected="${id === ui.filter}">${label}</button>`).join('')}</div></div><div class="lib-grid" aria-live="polite"></div><div class="lib-foot"></div>`;
    const grid = container.querySelector('.lib-grid');
    const search = container.querySelector('.lib-search');
    const foot = container.querySelector('.lib-foot');
    // Fußzeile: JSON-Import und weitere Links
    const importLabel = document.createElement('label'); importLabel.className = 'lib-link'; importLabel.innerHTML = '⬆ JSON importieren<input type="file" accept=".json,application/json" hidden>';
    importLabel.querySelector('input').addEventListener('change', event => { const file = event.target.files?.[0]; if (file) options.onImport?.(file); event.target.value = ''; });
    foot.append(document.createTextNode('Eigene Datei? '), importLabel);
    (options.extraLinks || []).forEach(link => { const b = document.createElement('button'); b.type = 'button'; b.className = 'lib-link'; b.textContent = link.label; b.addEventListener('click', link.onClick); foot.append(b); });

    const render = () => {
      container.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.filter === ui.filter)));
      if (ui.filter === 'games') { renderReports(); return; }
      const list = filterItems(ui.items, ui);
      const newCard = options.newCard ? `<button type="button" class="lib-new" data-lib-new><span>＋</span><b>Neues Quiz</b><small>Leer starten – die erste Runde ist schon angelegt</small></button>` : '';
      const empty = ui.loading ? '<p class="microcopy lib-empty">Lade Quizze …</p>' : !list.length ? `<p class="microcopy lib-empty">${ui.query ? 'Kein Quiz passt zur Suche.' : ui.filter === 'mine' ? (window.SylasphereCloud?.available() ? 'Noch keine eigenen Quizze – lege im Editor eins an.' : 'Melde dich mit einem Moderator-Konto an, um eigene Quizze zu sehen.') : 'Keine Quizze gefunden.'}</p>` : '';
      const cardOptions = Object.assign({}, options, { canPublish: Boolean(window.SylasphereExamples?.canPublish()) });
      // v62: „📁 Beispiele“ in drei Rubriken (Designs, Veröffentlicht, Weitere Demos eingeklappt – bei Suche aufgeklappt); „Neues Quiz“ unter „Meine Quizze“
      const examples = ui.filter === 'examples';
      const body = examples
        ? sectionsHTML(exampleSections(list), cardOptions, ui.query.trim() ? new Set(['demos']) : ui.open)
        : list.map(it => cardHTML(it, cardOptions)).join('');
      grid.classList.toggle('lib-grid--sections', examples);
      grid.innerHTML = (examples || ui.query.trim() ? '' : newCard) + body + empty + (ui.error ? `<div class="notice notice--warning lib-empty">${esc(ui.error)}</div>` : '');
    };
    const renderReports = async () => {
      const R = window.SylasphereReports;
      grid.innerHTML = '<p class="microcopy lib-empty">Lade Spielberichte …</p>';
      if (!R?.available()) { grid.innerHTML = '<p class="microcopy lib-empty">Spielberichte werden bei Online-Spielen mit Moderator-Konto gespeichert. Melde dich an, um sie hier zu sehen.</p>'; return; }
      try { ui.reports = await R.list(); }
      catch (error) { grid.innerHTML = `<div class="notice notice--warning lib-empty">Spielberichte konnten nicht geladen werden: ${esc(window.SylasphereAccount?.errorText?.(error) || error.message)}</div>`; return; }
      if (ui.filter !== 'games') return;
      const q = ui.query.trim().toLocaleLowerCase('de');
      const rows = ui.reports.filter(r => !q || String(r.title).toLocaleLowerCase('de').includes(q));
      grid.innerHTML = rows.length ? rows.map(r => `<a class="lib-report" href="./bericht.html?id=${encodeURIComponent(r.id)}"><b>📄 ${esc(r.title)}</b><span>${esc(when(r.at))} · ${num(r.players)} Spieler${r.winner ? ` · 🏆 ${esc(r.winner)}` : ''}</span></a>`).join('') : '<p class="microcopy lib-empty">Noch keine gespeicherten Spiele. Nach jedem Online-Spiel landet hier der Spielbericht.</p>';
    };
    const load = async () => {
      ui.loading = !ui.items.length; if (ui.loading) render(); // beim Nachladen bleiben die Karten stehen
      const played = lastPlayedMap();
      const items = [];
      const errors = [];
      const Cloud = window.SylasphereCloud;
      const cloudPromise = Cloud?.available() ? Cloud.list().catch(error => { errors.push(`Meine Quizze: ${window.SylasphereAccount?.errorText?.(error) || error.message}`); return []; }) : Promise.resolve([]);
      const examplesPromise = fetch(`./data/quiz-list.json?cb=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))
        .then(list => Promise.all((Array.isArray(list) ? list : list.quizzes || []).map((entry, i) => fetch(`./data/${String(entry.file || '').replace(/^\.\//, '')}`).then(r => r.ok ? r.json() : null).catch(() => null).then(data => exampleItem(entry, data, played, i)))))
        .catch(error => { errors.push(`Beispiele: ${error.message}`); return []; });
      const Ex = window.SylasphereExamples;
      const publicPromise = Ex?.available() ? Ex.list({ fresh: true }).catch(error => { errors.push(`Veröffentlichte Beispiele: ${Ex.errorText(error)}`); return []; }) : Promise.resolve([]);
      const [cloud, examples, published] = await Promise.all([cloudPromise, examplesPromise, publicPromise]);
      const pubIds = new Set(published.map(p => p.id));
      cloud.forEach(entry => items.push(Object.assign(cloudItem(entry, played), { published: pubIds.has(entry.id) })));
      items.push(...examples, ...published.map(entry => publicItem(entry, played)));
      ui.items = items; ui.loading = false; ui.error = errors.join(' · ');
      render();
    };
    search.addEventListener('input', () => { ui.query = search.value; render(); });
    // v61: aufgeklappte Abschnitte (Weitere Demos) über das Neuzeichnen hinweg merken
    grid.addEventListener('toggle', event => { const sec = event.target.closest?.('details[data-sec]'); if (!sec || ui.query.trim()) return; if (sec.open) ui.open.add(sec.dataset.sec); else ui.open.delete(sec.dataset.sec); }, true);
    container.querySelector('.lib-filter').addEventListener('click', event => { const b = event.target.closest('[data-filter]'); if (!b) return; ui.filter = b.dataset.filter; render(); });
    grid.addEventListener('click', async event => {
      if (event.target.closest('[data-lib-new]')) { options.onNew?.(); return; }
      const btn = event.target.closest('[data-lib]'); if (!btn) return;
      const item = ui.items.find(it => it.key === btn.closest('[data-key]')?.dataset.key); if (!item) return;
      const action = btn.dataset.lib;
      if (action === 'start') options.onStart?.(item);
      else if (action === 'edit') options.onEdit?.(item);
      else if (action === 'duplicate') duplicate(item, btn);
      else if (action === 'delete') remove(item, btn);
      else if (action === 'trial') trial(item, btn);
      else if (action === 'publish') publishItem(item, btn);
      else if (action === 'unpublish') unpublishItem(item, btn);
    });
    async function duplicate(item, btn) {
      const Cloud = window.SylasphereCloud;
      if (!Cloud?.available()) { App()?.toast('Zum Duplizieren bitte mit einem Moderator-Konto anmelden – die Kopie landet in „Meine Quizze“.', 'error'); return; }
      btn.disabled = true;
      try {
        if (item.source === 'mine') await Cloud.duplicate(item.id);
        else if (item.source === 'public') {
          const data = await window.SylasphereExamples.load(item.id);
          if (data?.quiz) data.quiz.title = `${data.quiz.title || item.title} (Kopie)`;
          await Cloud.save(data);
        } else {
          const data = await fetch(`./data/${item.file}`).then(r => r.json());
          if (data?.quiz) data.quiz.title = `${data.quiz.title || item.title} (Kopie)`;
          await Cloud.save(data);
        }
        App()?.toast('Kopie in „Meine Quizze“ angelegt.', 'success');
        await load();
      } catch (error) { App()?.toast(window.SylasphereAccount?.errorText?.(error) || error.message, 'error'); btn.disabled = false; }
    }
    async function remove(item, btn) {
      if (item.source !== 'mine') return;
      if (!confirm(`„${item.title}“ endgültig aus „Meine Quizze“ löschen?\n\nDas kann nicht rückgängig gemacht werden.`)) return;
      btn.disabled = true;
      try { await window.SylasphereCloud.remove(item.id); options.onDeleted?.(item); App()?.toast('Gelöscht.', 'success'); await load(); }
      catch (error) { App()?.toast(window.SylasphereAccount?.errorText?.(error) || error.message, 'error'); btn.disabled = false; }
    }
    /** v53: Quiz für den Probelauf bereitlegen (localStorage) und probelauf.html öffnen */
    async function trial(item, btn) {
      btn.disabled = true;
      try {
        const data = item.source === 'mine' ? await window.SylasphereCloud.load(item.id)
          : item.source === 'public' ? await window.SylasphereExamples.load(item.id)
            : await fetch(`./data/${item.file}`).then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
        openTrial(data, item.source === 'mine' ? '☁️ Meine Quizze' : '📁 Beispiel');
      } catch (error) { App()?.toast(`Probelauf nicht möglich: ${window.SylasphereAccount?.errorText?.(error) || error.message}`, 'error'); btn.disabled = false; }
    }
    async function publishItem(item, btn) {
      const Ex = window.SylasphereExamples;
      if (!Ex?.canPublish() || item.source !== 'mine') return;
      const again = item.published;
      if (!confirm(again
        ? `„${item.title}“ neu veröffentlichen?\n\nDas Beispiel wird durch den aktuellen Stand deines Quiz ersetzt.`
        : `„${item.title}“ als Beispiel veröffentlichen?\n\nAlle angemeldeten Moderatoren sehen dann eine Kopie (mit Lösungen) unter „📁 Beispiele“. Spätere Änderungen an deinem Quiz bleiben privat, bis du erneut veröffentlichst.`)) return;
      btn.disabled = true;
      try {
        const result = await Ex.publish(item.id);
        App()?.toast(again ? 'Beispiel aktualisiert.' : 'Als Beispiel veröffentlicht.', 'success');
        if (result.media.problems.length) App()?.toast(`Achtung: ${result.media.problems.length} Medien-Link(s) können andere evtl. nicht öffnen (${result.media.problems[0].reason}). Bitte die Datei neu hochladen und erneut veröffentlichen.`, 'error');
        await load();
      } catch (error) { App()?.toast(Ex.errorText(error), 'error'); btn.disabled = false; }
    }
    async function unpublishItem(item, btn) {
      const Ex = window.SylasphereExamples;
      if (!Ex?.canPublish()) return;
      if (!confirm(`Beispiel „${item.title}“ zurückziehen?\n\nDein Quiz in „Meine Quizze“ bleibt unverändert erhalten.`)) return;
      btn.disabled = true;
      try { await Ex.unpublish(item.id); App()?.toast('Beispiel zurückgezogen.', 'success'); await load(); }
      catch (error) { App()?.toast(Ex.errorText(error), 'error'); btn.disabled = false; }
    }
    load();
    return { reload: load, get items() { return ui.items; }, avail: undefined };
  }

  /** v53: Probelauf starten (auch vom Editor genutzt) */
  function openTrial(data, source = '', target = '') {
    localStorage.setItem('sylasphere:trialQuiz', JSON.stringify({ data, source, at: Date.now() }));
    if (target) window.open('./probelauf.html', target); else location.href = './probelauf.html';
  }

  window.SylasphereLibrary = { openTrial, estimate, indexFields, cloudItem, exampleItem, publicItem, isExample, filterItems, exampleSections, sectionsHTML, designLabel, cardHTML, coverStyle, mount, markPlayed, lastPlayedMap, when, MAX_MODES };
})();
