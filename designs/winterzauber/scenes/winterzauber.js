(function () {
  'use strict';

  /*
   * Winterzauber – Szenen Paket 1 (v64)
   * ------------------------------------------------------------------
   * Umsetzung der Vorlagen design/vorlagen/winterzauber/ (Main, RundenIntro, Leiste12, Zwischenstand, Siegerehrung,
   * HandyErgebnis) mit echten Spieldaten. Nur Darstellung: Spiellogik und Daten kommen unverändert aus Engine,
   * SylasphereStandings und SylasphereHighlights.
   *
   * Registriert Bildschirme über SylasphereDesigns.registerScreen('winterzauber', …) – siehe js/core/designs.js.
   * Die Modelle (lobbyModel, stockingLayout, introModel, adventDoors, barLayout, barModel, tableModel, awards,
   * ceremonyModel, phoneResultModel, mouseSpot) sind ohne DOM und in Node getestet (tests/v64-winterzauber.js).
   * Deko-Schicht (Girlande, Sockelleiste mit Kirchenmaus, Schneefall) = mountDeco() – liegt in der Beamer-Bühne
   * HINTER allen Inhalten, aria-hidden, ohne Klickziele.
   * Eigene Zeichnungen: Kugeln A–D, Plätzchen, Strümpfe, Kerzen, Baum, Mond + Schlitten-Silhouette, Katze, Maus,
   * Stechpalme, Geschenke, Stern – keine bekannten Figuren, Filmmotive oder Marken.
   * Bewegung: alle Animationen haben eine ruhige Variante (html[data-motion="reduced"] in scenes/winterzauber.css).
   */

  const ID = 'winterzauber';
  // Spielerfarben (Tokens wool-1 … wool-5) – feste Farbe pro Spieler nach Beitritt (Plätzchen-Avatar, Strumpf)
  const WOOL = ['#c8303c', '#1f7a55', '#3c68c9', '#8b4fc4', '#b8561c'];
  // Kugeln A–D (Tokens kugel-a … kugel-d); Buchstabe in Kugelfarbe, bei Gold dunkel (on-gold)
  const KUGELN = [
    { color: '#c8303c', ink: '#c8303c' },
    { color: '#1f7a55', ink: '#1f7a55' },
    { color: '#e2a72e', ink: '#2b1700' },
    { color: '#3c68c9', ink: '#3c68c9' }
  ];
  // Geschenke auf dem Podest: Platz 1 Beerenrot, 2 Tannengrün, 3 Violett (Vorlage Zwischenstand/Siegerehrung)
  const GIFT = { 1: '#b8323a', 2: '#1e4a37', 3: '#8b4fc4' };

  const App = () => window.SchmobinApp;
  const Quiz = () => window.SchmobinQuiz;
  const esc = v => (App()?.escapeHTML ? App().escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const avatar = a => (App()?.avatar ? App().avatar(a) : (a || '🙂'));
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const reduced = () => Boolean(window.SylasphereThemes?.reducedMotion?.());
  const list = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  /** v65: gewertete Fragen ohne Probefragen */
  const countedList = state => (window.SchmobinQuiz?.countedIds ? [...window.SchmobinQuiz.countedIds(state)] : list(state?.scoredQuestionIds));

  // ---------------------------------------------------------------- Bausteine
  /** Feste Plätzchen-Farbe pro Spieler: Reihenfolge des Beitritts (bleibt das ganze Spiel gleich) */
  function woolIndex(players, pid) {
    const order = list(players).slice().sort((a, b) => num(a.joinedAt) - num(b.joinedAt) || String(a.id).localeCompare(String(b.id)));
    const i = order.findIndex(p => p.id === pid);
    return i < 0 ? 0 : i % WOOL.length;
  }
  const woolColor = (players, pid) => WOOL[woolIndex(players, pid)];
  /** Plätzchen-Avatar: Emoji auf Spielerfarbe, cremefarbener Zuckerguss-Ring */
  const cookie = (color, content, size = 'm', extra = '') => `<span class="wz-cookie wz-cookie--${size}" style="--wool:${color}"${extra}>${esc(content)}</span>`;
  /** Christbaumkugel (viewBox 0 0 120 140, Form aus den Vorlagen): goldene Kappe mit Öse, Buchstabe groß im Cremekreis */
  function kugelSVG(index, letter, width = 135) {
    const k = KUGELN[((index % 4) + 4) % 4];
    const L = letter == null ? String.fromCharCode(65 + index) : String(letter);
    return `<svg class="wz-kugel" width="${width}" height="${Math.round(width * 140 / 120)}" viewBox="0 0 120 140" aria-hidden="true"><circle cx="60" cy="8" r="6" fill="none" stroke="#d9a441" stroke-width="3"/><rect x="47" y="13" width="26" height="16" rx="3" fill="#d9a441"/><path d="M52 15 V27 M60 15 V27 M68 15 V27" stroke="#a8701a" stroke-width="2"/><circle cx="60" cy="82" r="52" fill="${k.color}"/><path d="M12 68 Q60 54 108 68 M12 98 Q60 112 108 98" stroke="#fdf4e3" stroke-opacity=".55" stroke-width="4" fill="none"/><ellipse cx="36" cy="58" rx="10" ry="17" fill="#fff" fill-opacity=".32" transform="rotate(30 36 58)"/><circle cx="60" cy="83" r="23" fill="#fdf4e3"/><text x="60" y="94" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="700" font-size="31" fill="${k.ink}">${esc(L)}</text></svg>`;
  }
  /** Strumpf in Spielerfarbe mit Emoji (Vorlage Main, viewBox 0 0 80 112) */
  const stockingSVG = (color, emoji, w = 120) => `<svg class="wz-stocking-svg" width="${w}" height="${Math.round(w * 1.4)}" viewBox="0 0 80 112" aria-hidden="true"><path d="M14 18 H60 V66 C60 80 68 86 76 90 C82 100 76 110 62 110 H34 C20 110 14 98 14 84 Z" fill="${color}"/><path d="M14 40 H60 M14 52 H60" stroke="#fdf4e3" stroke-opacity=".35" stroke-width="3" stroke-dasharray="4 4"/><rect x="9" y="4" width="56" height="22" rx="9" fill="#fdf4e3"/><text x="37" y="80" text-anchor="middle" font-size="26">${esc(emoji)}</text></svg>`;
  /** Kerze (Flamme, Docht, Wachs, Teller) – Höhe des Wachses in px */
  const candle = h => `<span class="wz-candle"><i class="wz-flame"></i><i class="wz-wick"></i><i class="wz-wax" style="height:${h}px"></i><i class="wz-plate"></i></span>`;
  const candles = (heights, cls = '') => `<div class="wz-candles ${cls}" aria-hidden="true">${heights.map(candle).join('')}</div>`;
  /** Geschmückter Baum mit Stern (viewBox 0 0 100 140) */
  const tree = (w = 216, cls = '') => `<svg class="wz-tree ${cls}" width="${w}" height="${Math.round(w * 1.4)}" viewBox="0 0 100 140" aria-hidden="true"><path d="M50 14 L22 58 H38 L14 94 H34 L8 128 H92 L66 94 H86 L62 58 H78Z" fill="#1e4a37" stroke="#173b2c" stroke-width="2"/><path d="M30 52 Q50 64 72 50 M22 88 Q50 104 80 86 M16 122 Q50 136 86 120" stroke="#f4b942" stroke-width="1.5" fill="none" stroke-dasharray="1 4" stroke-linecap="round"/><circle cx="50" cy="40" r="5" fill="#f4b942"/><circle cx="38" cy="62" r="5" fill="#c8303c"/><circle cx="64" cy="66" r="5" fill="#3c68c9"/><circle cx="30" cy="86" r="5" fill="#f4b942"/><circle cx="52" cy="92" r="5" fill="#c8303c"/><circle cx="72" cy="90" r="5" fill="#f4b942"/><circle cx="44" cy="112" r="5" fill="#3c68c9"/><circle cx="24" cy="114" r="5" fill="#c8303c"/><circle cx="66" cy="116" r="5" fill="#1f7a55"/><rect x="44" y="128" width="12" height="12" fill="#3a2016"/><path d="M50 2 L53 10 L61 10 L55 15 L57 23 L50 18 L43 23 L45 15 L39 10 L47 10Z" fill="#f4b942"/></svg>`;
  /** Goldener Stern (viewBox 0 0 120 120) */
  const STAR = '<svg class="wz-star" width="200" height="200" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 6 L74 44 L114 46 L82 70 L94 110 L60 86 L26 110 L38 70 L6 46 L46 44 Z" fill="#f4b942" stroke="#ffd98a" stroke-width="4" stroke-linejoin="round"/><path d="M60 22 L68 46 L60 74 L52 46 Z" fill="#fff" opacity=".35"/></svg>';
  /** Stechpalmenzweig (viewBox 0 0 60 60) */
  const holly = (w = 54, rot = -20, cls = '') => `<svg class="wz-holly ${cls}" width="${w}" height="${w}" viewBox="0 0 60 60" aria-hidden="true" style="transform:rotate(${rot}deg)"><path d="M30 30 C22 22 10 24 4 16 C10 14 12 8 10 4 C18 8 22 6 26 2 C28 10 34 18 30 30Z" fill="#2d6a4f" stroke="#173b2c" stroke-width="1.5"/><path d="M30 30 C38 22 50 24 56 16 C50 14 48 8 50 4 C42 8 38 6 34 2 C32 10 26 18 30 30Z" fill="#1e4a37" stroke="#173b2c" stroke-width="1.5"/><circle cx="26" cy="33" r="6" fill="#c8303c"/><circle cx="35" cy="34" r="6" fill="#b8323a"/><circle cx="30" cy="41" r="6" fill="#d8434e"/><circle cx="24" cy="31" r="2" fill="#fff" opacity=".6"/></svg>`;
  /** Rentierschlitten als Silhouette vor dem Mond (viewBox 0 0 360 100) – frei gezeichnet, keine Figur */
  const SLEIGH = '<svg class="wz-sleigh-svg" width="380" height="106" viewBox="0 0 360 100" aria-hidden="true"><g fill="#0e0705" stroke="#0e0705" stroke-linecap="round"><path d="M250 60 H330 C338 60 342 52 340 44 L336 30 H318 L322 44 H268 L262 30 H246Z" stroke-width="0"/><path d="M240 74 H338 C350 74 354 66 350 60" fill="none" stroke-width="4"/><path d="M252 62 L248 74 M330 62 L334 74" stroke-width="3"/><path d="M262 30 C262 18 290 16 296 30" stroke-width="0"/><ellipse cx="170" cy="56" rx="26" ry="10" stroke-width="0"/><path d="M150 60 L140 76 M160 62 L158 78 M182 62 L188 78 M192 58 L204 72" stroke-width="3" fill="none"/><path d="M146 52 L132 40 L126 42" stroke-width="5" fill="none"/><path d="M128 40 L118 26 M124 34 L112 32 M122 38 L116 22" stroke-width="2" fill="none"/><ellipse cx="90" cy="48" rx="26" ry="10" stroke-width="0"/><path d="M70 52 L60 68 M80 54 L78 70 M102 54 L108 70 M112 50 L124 64" stroke-width="3" fill="none"/><path d="M66 44 L52 32 L46 34" stroke-width="5" fill="none"/><path d="M48 32 L38 18 M44 26 L32 24 M42 30 L36 14" stroke-width="2" fill="none"/><path d="M114 48 C130 50 140 52 146 54 M194 54 C220 56 236 56 250 58" stroke-width="1.5" fill="none"/></g></svg>';
  /** Schlafende Katze vor dem Kamin (viewBox 0 0 170 90) */
  const CAT = '<svg class="wz-cat-svg" width="170" height="90" viewBox="0 0 170 90" aria-hidden="true"><ellipse cx="85" cy="84" rx="84" ry="8" fill="#000" opacity=".25"/><path d="M150 70 C168 66 170 46 156 40" stroke="#d9822b" stroke-width="10" fill="none" stroke-linecap="round"/><ellipse cx="96" cy="62" rx="58" ry="24" fill="#d9822b"/><path d="M60 52 C70 44 90 42 110 48" stroke="#b8561c" stroke-width="5" fill="none"/><path d="M80 70 C96 64 116 64 130 70" stroke="#b8561c" stroke-width="5" fill="none"/><circle cx="46" cy="60" r="22" fill="#e38f38"/><path d="M30 46 L28 28 L42 40Z M52 40 L62 26 L64 44Z" fill="#e38f38"/><path d="M36 60 q4 4 8 0 M50 60 q4 4 8 0" stroke="#5b3621" stroke-width="2.5" fill="none"/><circle cx="47" cy="66" r="2" fill="#e8a0a8"/><text class="wz-zz" x="70" y="30" font-family="Fraunces, Georgia, serif" font-style="italic" font-size="18" fill="#fdf4e3" opacity=".7">z z</text></svg>';
  // Was die Kirchenmaus trägt (Vorlagen: Käse, Keks, Geschenk, Stern)
  const MOUSE_ITEMS = {
    kaese: '<path d="M8 44 L26 32 L28 46Z" fill="#f4b942" stroke="#a8701a" stroke-width="1.5"/><circle cx="20" cy="41" r="2" fill="#a8701a"/>',
    keks: '<circle cx="18" cy="38" r="8" fill="#c98a4b" stroke="#8a5a36" stroke-width="2"/><circle cx="15" cy="36" r="1.6" fill="#5b3621"/><circle cx="20" cy="40" r="1.6" fill="#5b3621"/>',
    geschenk: '<rect x="8" y="34" width="18" height="14" rx="2" fill="#c8303c"/><rect x="15.5" y="34" width="3" height="14" fill="#f4b942"/><rect x="8" y="39" width="18" height="3" fill="#f4b942"/>',
    stern: '<path d="M17 30 L20 37 L27 37 L21 41 L23 48 L17 44 L11 48 L13 41 L7 37 L14 37Z" fill="#f4b942"/>'
  };
  /** Kirchenmaus: grau, roter Schal, trägt etwas (viewBox 0 0 80 64) */
  const mouseSVG = (item = 'kaese', w = 46) => `<svg width="${w}" height="${Math.round(w * 64 / 80)}" viewBox="0 0 80 64" aria-hidden="true"><path d="M62 50 C74 50 78 40 72 34" stroke="#8d817a" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="44" cy="46" rx="22" ry="15" fill="#9a8f88"/><circle cx="28" cy="34" r="13" fill="#a59a93"/><circle cx="24" cy="20" r="8" fill="#a59a93"/><circle cx="24" cy="20" r="4.5" fill="#e8a0a8"/><circle cx="36" cy="22" r="7" fill="#a59a93"/><circle cx="36" cy="22" r="3.8" fill="#e8a0a8"/><circle cx="23" cy="33" r="2.4" fill="#21120d"/><circle cx="16" cy="38" r="3" fill="#e8a0a8"/><path d="M30 42 C36 46 44 46 50 42 L52 47 C44 52 34 51 28 47Z" fill="#c8303c"/><path d="M48 44 L54 56 L49 57 Z" fill="#c8303c"/>${MOUSE_ITEMS[item] || MOUSE_ITEMS.kaese}</svg>`;
  /** Geschenk mit Schleife (für Regale und Stapel) */
  const gift = (color, w = 40, h = 32) => `<span class="wz-gift" style="--gift:${color};width:${w}px;height:${h}px"><i class="wz-gift-v"></i><i class="wz-gift-h"></i><i class="wz-gift-bow" style="--bw:${Math.round(w * 0.43)}px"></i></span>`;

  /** „Runde 2 · Musik & Klänge“ – ohne doppeltes „Runde 2“, wenn der Titel schon so beginnt */
  function roundLabel(no, title) {
    const rest = roundName(title);
    return rest ? `Runde ${no} · ${rest}` : `Runde ${no}`;
  }
  /** Rundentitel ohne „Runde n“ */
  const roundName = title => String(title || '').trim().replace(/^runde\s*\d+\s*[·:\-–]?\s*/i, '');

  // ---------------------------------------------------------------- Deko-Schicht (Girlande, Sockelleiste + Maus, Schnee)
  // Plätze der Kirchenmaus aus den Vorlagen: Mauseloch + Maus (x in px auf der 1920er-Bühne) + Gegenstand.
  // Steht die Maus rechts vom Loch, schaut sie nach links (gespiegelt).
  const MOUSE_SPOTS = [
    { hole: 374, x: 330, item: 'kaese' }, { hole: 194, x: 150, item: 'keks' }, { hole: 604, x: 560, item: 'geschenk' }, { hole: 1124, x: 1080, item: 'stern' },
    { hole: 1266, x: 1290, item: 'stern' }, { hole: 1506, x: 1530, item: 'geschenk' }, { hole: 1676, x: 1700, item: 'kaese' }, { hole: 876, x: 900, item: 'keks' }
  ];
  /** Szene → Mausplatz („Finde die Maus“): Lobby + Zwischenstand Käse links, Intro + Siegerehrung Keks, Fragen wechseln */
  function mouseSpot(screen, key = '') {
    const fixed = { lobby: 0, 'round-intro': 1, standings: 0, ceremony: 1 }[screen];
    let i = fixed;
    if (i == null) { let h = 0; for (const ch of `${screen}|${key}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0; i = h % MOUSE_SPOTS.length; }
    const s = MOUSE_SPOTS[i];
    return Object.assign({ index: i, flip: s.x > s.hole }, s);
  }
  /** Tannengirlande über die ganze Breite (Vorlage): Bögen, Lichterkette in Kugelfarben, Schleifen, kleine Kugeln */
  function garlandSVG() {
    const arc = 'M0 6 ' + Array.from({ length: 9 }, (_, i) => `Q ${120 + i * 240} 40 ${240 + i * 240} 6`).join(' ');
    const colors = ['#c8303c', '#f4b942', '#1f7a55', '#3c68c9'];
    let bulbs = '', n = 0;
    for (let seg = 0; seg < 8; seg++) [48, 96, 144, 192].forEach((dx, k) => {
      const x = seg * 240 + dx, y = k === 0 || k === 3 ? 29 : 34, c = colors[k];
      bulbs += `<path d="M${x} ${y - 12} v6" stroke="#21120d" stroke-width="2"/><g class="wz-bulb" style="--i:${n++}"><ellipse cx="${x}" cy="${y}" rx="5" ry="7.5" fill="${c}"/><circle cx="${x}" cy="${y}" r="13" fill="${c}" opacity=".18"/></g>`;
    });
    const balls = [[360, 10, '#e2a72e'], [840, 6, '#1f7a55'], [1320, 14, '#e2a72e'], [1800, 10, '#1f7a55']].map(([x, l, c]) => `<g transform="translate(${x} 30)"><path d="M0 -6 V${l}" stroke="#d9a441" stroke-width="1.5"/><circle cy="${l + 8}" r="8" fill="${c}"/><circle cx="-3" cy="${l + 5}" r="2.5" fill="#fff" opacity=".45"/></g>`).join('');
    const bows = Array.from({ length: 9 }, (_, i) => `<g transform="translate(${i * 240} 6)"><path d="M0 0 L-12 -8 L-12 8Z M0 0 L12 -8 L12 8Z" fill="#b8323a"/><circle r="4" fill="#8e2128"/><path d="M-2 2 L-8 16 M2 2 L8 16" stroke="#b8323a" stroke-width="4"/></g>`).join('');
    return `<svg class="wz-garland" width="1920" height="96" viewBox="0 0 1920 96" aria-hidden="true"><path d="${arc}" stroke="#173b2c" stroke-width="26" fill="none"/><path d="${arc}" stroke="#1e4a37" stroke-width="18" fill="none"/><path d="${arc}" stroke="#2d6a4f" stroke-width="16" fill="none" stroke-dasharray="2 5"/>${bulbs}${balls}${bows}</svg>`;
  }
  /** Leiser Schneefall: Punkte 4–8 px, sehr transparent (feste Verteilung, kein Zufall) */
  const snowHTML = (n = 36) => Array.from({ length: n }, (_, i) => { const s = [4, 6, 8][i % 3]; return `<i style="left:${(i * 173 + 31) % 1900}px;width:${s}px;height:${s}px;opacity:${(0.1 + (i % 4) * 0.05).toFixed(2)};--t:${16 + (i % 7) * 2}s;--d:${-((i * 2.3) % 18).toFixed(1)}s;--x:${(i % 5) * 14 - 28}px"></i>`; }).join('');
  /** HTML der Deko-Schicht für eine Szene (ohne DOM, getestet) */
  function decoHTML(spot) {
    return `${garlandSVG()}<div class="wz-snow">${snowHTML()}</div><div class="wz-sockel"></div><span class="wz-hole" style="left:${spot.hole}px"></span><span class="wz-mouse${spot.flip ? ' is-flip' : ''}" style="left:${spot.x}px" data-item="${spot.item}">${mouseSVG(spot.item)}</span>`;
  }
  /** Deko-Schicht in die Beamer-Bühne hängen (nur zuschauer.html) und bei Szenenwechsel die Maus umsetzen */
  function mountDeco() {
    if (typeof document === 'undefined' || !document.getElementById) return null;
    const stage = document.getElementById('beamer-stage');
    if (!stage) return null;
    let layer = stage.querySelector(':scope > .wz-deco');
    if (!layer) { layer = document.createElement('div'); layer.className = 'wz-deco'; layer.setAttribute('aria-hidden', 'true'); stage.prepend(layer); }
    let last = '';
    const update = () => {
      if (document.documentElement.getAttribute('data-theme') !== ID) { if (last) { layer.innerHTML = ''; last = ''; } return; }
      const q = document.getElementById('spectator-question');
      const live = document.getElementById('spectator-live');
      const screen = q?.dataset.screen || live?.dataset.phase || 'frage';
      const progress = document.getElementById('spectator-progress')?.textContent || '';
      const spot = mouseSpot(screen, progress);
      const key = `${spot.index}`;
      if (key === last) return;
      last = key;
      layer.innerHTML = decoHTML(spot);
    };
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    mo.observe(stage, { subtree: true, attributes: true, attributeFilter: ['data-screen', 'data-phase'], childList: true, characterData: true });
    update();
    return layer;
  }

  // ---------------------------------------------------------------- Lobby (Vorlage Main): Kamin, ein Strumpf pro Spieler
  const LOBBY_MAX = 24;
  /** Strümpfe auf 1–3 Reihen: bis 7 groß (1 Reihe), bis 16 mittel (2 Reihen), sonst klein (3 Reihen) → [{x, row}] + size */
  function stockingLayout(n) {
    if (n <= 0) return { size: 'l', rows: 1, spots: [] };
    const rows = n <= 7 ? 1 : n <= 16 ? 2 : 3;
    const per = Math.ceil(n / rows);
    const spots = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / per), inRow = row === rows - 1 ? n - row * per : per, c = i % per;
      const x = inRow === 1 ? 50 : 10 + (c * 80) / (inRow - 1);
      spots.push({ x: Math.round(x * 10) / 10, row });
    }
    return { size: rows === 1 ? 'l' : rows === 2 ? 'm' : 's', rows, spots };
  }
  /** → { title, count, players[{id,name,avatar,wool,x,row,away}], more, free, size, rows, modes[], modesMore } */
  function lobbyModel(state) {
    const players = list(state?.players).slice().sort((a, b) => num(a.joinedAt) - num(b.joinedAt) || String(a.id).localeCompare(String(b.id)));
    const shown = players.length > LOBBY_MAX ? players.slice(0, LOBBY_MAX - 1) : players;
    const more = players.length - shown.length;
    const free = !more && players.length < LOBBY_MAX; // gestrichelter „freier Haken“
    const lay = stockingLayout(shown.length + (more || free ? 1 : 0));
    const Modes = window.SylasphereModes;
    const ids = Modes ? Modes.inQuiz(state?.quiz) : [];
    const modes = ids.map(id => Modes.get(id)).filter(Boolean).map(m => m.label);
    const extra = lay.spots[lay.spots.length - 1];
    return {
      title: state?.quiz?.quiz?.title || 'Quiz', count: players.length,
      players: shown.map((p, i) => ({ id: p.id, name: p.name, avatar: p.avatar, wool: woolColor(players, p.id), x: lay.spots[i].x, row: lay.spots[i].row, away: p.active === false })),
      more: more ? { count: more, x: extra.x, row: extra.row } : null,
      free: free ? { x: extra.x, row: extra.row } : null,
      size: lay.size, rows: lay.rows,
      modes: modes.slice(0, 5), modesMore: Math.max(0, modes.length - 5)
    };
  }
  const STOCKING_W = { l: 120, m: 84, s: 70 };
  const lobbySeen = new Set();
  let lobbyCode = '';
  function lobbyHTML(state, transport) {
    const m = lobbyModel(state);
    if (lobbyCode !== state.code) { lobbyCode = state.code; lobbySeen.clear(); }
    const first = !lobbySeen.size;
    const Join = window.SylasphereJoin;
    const url = Join ? Join.joinUrl(state.code, transport) : '';
    let shortUrl = '';
    try { shortUrl = new URL('./', location.href).href.replace(/^https?:\/\//, '').replace(/\/$/, ''); } catch (_) {}
    const w = STOCKING_W[m.size];
    const stockings = m.players.map(p => {
      const isNew = !first && !lobbySeen.has(p.id);
      return `<div class="wz-stocking${isNew ? ' is-new' : ''}${p.away ? ' is-away' : ''}" style="left:${p.x}%" data-row="${p.row}" data-pid="${esc(p.id)}"><i class="wz-hook"></i><span class="wz-stocking-body" data-morph="p-${esc(p.id)}">${stockingSVG(p.wool, avatar(p.avatar), w)}</span><strong>${esc(p.name)}</strong></div>`;
    }).join('')
      + (m.more ? `<div class="wz-stocking wz-stocking--more" style="left:${m.more.x}%" data-row="${m.more.row}"><i class="wz-hook"></i><span class="wz-stocking-body">${stockingSVG('#a8701a', `+${m.more.count}`, w)}</span><strong>weitere</strong></div>` : '')
      + (m.free ? `<div class="wz-stocking wz-stocking--free" style="left:${m.free.x}%" data-row="${m.free.row}"><span class="wz-free"></span><strong>freier Haken</strong></div>` : '');
    const rails = Array.from({ length: m.rows - 1 }, (_, i) => `<i class="wz-rail" data-row="${i + 1}"></i>`).join('');
    const html = `<div class="wz-scene wz-lobby wz-size-${m.size}">
      <div class="wz-head"><div class="wz-head-title">${esc(m.title)} · Winterzauber</div><div class="wz-head-count">${m.count === 1 ? '1 Gast' : `${m.count} Gäste`} am Kamin</div></div>
      <div class="wz-lobby-main">
        <div class="wz-hearth">
          <div class="wz-lobby-code"><div class="wz-sign"><span class="wz-sign-label">Raumcode</span><span class="wz-candle-num wz-code" data-morph="code">${esc(state.code)}</span></div></div>
          <div class="wz-mantel" aria-hidden="true"></div>
          <div class="wz-mantel-lights" aria-hidden="true">${Array.from({ length: 30 }, (_, i) => `<i style="left:${(2 + i * 3.2).toFixed(1)}%;top:${i % 2 ? 24 : 18}px;--c:${['#c8303c', '#f4b942', '#1f7a55', '#3c68c9'][i % 4]};--i:${i}"></i>`).join('')}</div>
          ${candles([56, 80], 'wz-mantel-candles')}
          <div class="wz-milk" aria-hidden="true"><i class="wz-glass"></i><span class="wz-plate-cookies"><i></i><i></i><i></i><i></i><i></i></span></div>
          ${rails}
          <div class="wz-fireplace" aria-hidden="true"><i class="wz-fire"></i><span class="wz-logs"><i></i><i></i><i></i></span><span class="wz-cat">${CAT}</span><span class="wz-lobby-mouse">${mouseSVG('kaese', 70)}</span></div>
          ${stockings}${m.count ? '' : '<span class="wz-lobby-empty">Noch hängt kein Strumpf – QR-Code scannen!</span>'}
        </div>
        <div class="wz-qr"><div class="wz-qr-box">${Join && url ? Join.svg(url) : ''}</div><span class="wz-qr-title">Scannen &amp; mitspielen</span><span class="wz-qr-alt">oder <b>${esc(shortUrl)}</b> öffnen und den Code eingeben</span></div>
      </div>
      <div class="wz-today">${m.modes.length ? `<span>Heute am Kamin:</span> <b>${m.modes.map(esc).join(' · ')}</b>${m.modesMore ? ` <span>+ ${m.modesMore} weitere</span>` : ''}` : ''}</div>
    </div>`;
    m.players.forEach(p => lobbySeen.add(p.id));
    return { html, key: JSON.stringify([state.code, transport, m.players.map(p => [p.id, p.name, p.avatar, p.away]), m.more?.count || 0, Boolean(m.free), m.modes, m.modesMore]) };
  }

  // ---------------------------------------------------------------- Runden-Intro (Vorlage RundenIntro): Adventstürchen
  /** Schriftgröße des Rundentitels (Zierschrift) – lieber kleiner und umbrechen als abschneiden */
  function titleSize(text) { const l = String(text).length; return l <= 18 ? 'l' : l <= 28 ? 'm' : l <= 42 ? 's' : 'xs'; }
  const DOOR_COLORS = ['#b8323a', '#1e4a37', '#b8323a', '#b8323a', '#1e4a37', '#3a2016', '#b8323a', '#1e4a37', '#3a2016', '#b8323a', '#1e4a37', '#3a2016'];
  const DOOR_NUMBERS = [7, 15, 22, 11, 4, 19, 9, 13, 1, 24, 6, 17, 3, 20, 12, 8, 23, 5, 18, 10, 14, 21, 16, 2];
  const DOOR_SLOT = [6, 2, 9, 4, 11, 0, 7, 10, 1, 5, 8, 3];
  /** 12 Türchen (4 × 3), das Türchen der Rundennummer an einer festen Stelle offen → [{no, color, open}] */
  function adventDoors(roundNo) {
    const r = Math.max(1, Math.round(num(roundNo)) || 1);
    const slot = DOOR_SLOT[(r - 1) % 12];
    const others = DOOR_NUMBERS.filter(n => n !== r).slice(0, 11);
    let k = 0;
    return DOOR_COLORS.map((color, i) => (i === slot ? { no: r, color, open: true } : { no: others[k++], color, open: false }));
  }
  /** → { first, roundNo, title, titleSize, count, modes[], modesMore, questionNo, total, category, mode, icon, points, doors } */
  function introModel(state, current) {
    const rounds = list(state?.quiz?.quiz?.rounds);
    const ri = num(state?.currentRoundIndex), qi = num(state?.currentQuestionIndex);
    const round = rounds[ri] || {};
    const count = list(round.questions).length;
    const Q = Quiz();
    const labels = [];
    list(round.questions).forEach(q => { const l = Q?.TYPE_LABELS?.[q.type] || q.type; if (l && !labels.includes(l)) labels.push(l); });
    let questionNo = qi + 1; for (let i = 0; i < ri; i++) questionNo += list(rounds[i]?.questions).length;
    const total = rounds.reduce((s, r) => s + list(r?.questions).length, 0);
    const q = current?.question || list(round.questions)[qi] || {};
    const title = roundName(round.title) || q.category || 'Gemischt';
    return {
      first: qi === 0, roundNo: ri + 1, roundsTotal: rounds.length, title, titleSize: titleSize(title), count,
      roundLabel: roundLabel(ri + 1, round.title), doors: adventDoors(ri + 1),
      modes: labels.slice(0, 5), modesMore: Math.max(0, labels.length - 5),
      questionNo, total, category: q.category || title, mode: Q?.TYPE_LABELS?.[q.type] || q.type || '', icon: Q?.TYPE_ICONS?.[q.type] || '',
      points: Q?.pointsLabel ? Q.pointsLabel(q) : ''
    };
  }
  function introHTML(state, current) {
    const m = introModel(state, current);
    if (!m.first) {
      // nächste Frage innerhalb der Runde: Holzschild mit Frage-Nummer, Thema und Spielmodus
      return {
        key: `q:${m.questionNo}:${m.category}:${m.mode}`,
        html: `<div class="wz-scene wz-next" data-mode-host><span class="wz-kicker">Nächste Frage</span><div class="wz-sign wz-next-sign"><span class="wz-sign-label">Frage ${m.questionNo} / ${m.total}</span><h1 class="wz-next-title">${esc(m.category)}</h1><i class="wz-sign-line"></i><span class="wz-next-mode">${esc(m.icon)} ${esc(m.mode)}${m.points ? ` · ${esc(m.points)}` : ''}</span></div><div class="wz-next-round">${esc(m.roundLabel)}</div></div>`
      };
    }
    const doors = m.doors.map(d => d.open
      ? `<div class="wz-door is-open"><div class="wz-door-inside">${STAR.replace('width="200" height="200"', 'width="86" height="86"')}</div><div class="wz-door-leaf" style="--door:${d.color}"></div></div>`
      : `<div class="wz-door" style="--door:${d.color}"><span>${d.no}</span></div>`).join('');
    return {
      key: `r:${m.roundNo}:${m.title}:${m.count}`,
      html: `<div class="wz-scene wz-intro" data-mode-host>
        <div class="wz-moon" aria-hidden="true">${SLEIGH}<i class="wz-moon-disc"></i></div>
        <span class="wz-kicker">Das nächste Türchen</span>
        <div class="wz-intro-main">
          <div class="wz-calendar">${holly(80, -30, 'wz-calendar-holly')}<div class="wz-doors">${doors}</div></div>
          <div class="wz-sign wz-intro-sign"><span class="wz-sign-label">Türchen ${m.roundNo}</span><span class="wz-candle-num wz-intro-round">Runde ${m.roundNo}</span><i class="wz-sign-line"></i><span class="wz-script wz-script--${m.titleSize}">${esc(m.title)}</span><span class="wz-sign-label is-small">${m.count} ${m.count === 1 ? 'Frage' : 'Fragen'}</span></div>
        </div>
        <div class="wz-intro-modes">${m.modes.map(esc).join(' · ')}${m.modesMore ? ` · + ${m.modesMore} weitere` : ''}</div>
        ${candles([110, 150, 90], 'wz-intro-candles')}${tree(216, 'wz-intro-tree')}</div>`
    };
  }

  // ---------------------------------------------------------------- Spielerleiste (Vorlage Leiste12)
  /** bis 6 einzeilig, 7–12 zweizeilig, ab 13 die besten 11 + „+n weitere“ */
  function barLayout(n) {
    n = Math.max(0, num(n));
    if (n <= 6) return { rows: 1, cols: Math.max(1, n), shown: n, more: 0 };
    if (n <= 12) return { rows: 2, cols: Math.ceil(n / 2), shown: n, more: 0 };
    return { rows: 2, cols: 6, shown: 11, more: n - 11 };
  }
  function barModel(state, current) {
    const players = list(state?.players);
    const ranked = App()?.rankPlayers ? App().rankPlayers(players) : players.slice().sort((a, b) => num(b.score) - num(a.score));
    const layout = barLayout(ranked.length);
    const qid = current?.question?.id;
    const answers = (qid && state?.answers?.[qid]) || {};
    const started = Boolean(state?.questionStartedAt);
    const resolved = Boolean(qid && list(state?.scoredQuestionIds).includes(qid));
    return {
      layout, started, resolved,
      items: ranked.slice(0, layout.shown).map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: Math.round(num(p.score)), place: p.place, wool: woolColor(players, p.id), answered: Boolean(answers[p.id]), gain: resolved ? Math.round(num(answers[p.id]?.awardedPoints)) : 0 })),
      practice: Boolean(Quiz()?.currentIsPractice?.(state, current?.question)) // v65: Probefrage – Zuwachs nur „(Probe)“
    };
  }
  function barHTML(state, current) {
    const m = barModel(state, current);
    if (!m.items.length) return '';
    const items = m.items.map(p => `<div class="wz-bar-item" data-pid="${esc(p.id)}" data-morph="p-${esc(p.id)}">${cookie(p.wool, avatar(p.avatar), 's')}<div class="wz-bar-text"><span class="wz-bar-name">${esc(p.name)}</span><span class="wz-bar-score"><b>${p.score}</b>${m.started ? `<i class="wz-dot${p.answered ? ' is-on' : ''}" title="${p.answered ? 'hat geantwortet' : 'noch keine Antwort'}"></i>` : ''}${p.gain > 0 ? (m.practice ? `<em class="is-practice">+${p.gain} (Probe)</em>` : `<em>+${p.gain}</em>`) : ''}</span></div></div>`).join('');
    const more = m.layout.more ? `<div class="wz-bar-item wz-bar-more">${cookie('#a8701a', `+${m.layout.more}`, 's')}<span class="wz-bar-name">+${m.layout.more} weitere</span></div>` : '';
    return `<div class="wz-bar wz-bar--rows${m.layout.rows}" style="--cols:${m.layout.cols}">${items}${more}</div>`;
  }

  // ---------------------------------------------------------------- Zwischenstand „Wer hat die meisten Geschenke?“
  const PODIUM_MAX = 3;
  /** Position des Päckchens auf dem Regal in % (bleibt immer ganz sichtbar) */
  const shelfPct = (score, lead) => Math.max(4, Math.min(96, Math.round((Math.max(0, num(score)) / Math.max(1, lead)) * 1000) / 10));
  /** → { roundNo, roundLabel, nextLabel, nextCount, podium[{…, slot, gift}], shelves[{…, pct, fromPct}], compact, cols } */
  function tableModel(view, players) {
    if (!view) return null;
    const lead = Math.max(1, ...view.rows.map(r => Math.max(0, num(r.score))));
    const prevLead = Math.max(1, ...view.rows.map(r => Math.max(0, num(r.prevScore))));
    const S = window.SylasphereStandings;
    const row = r => ({ id: r.id, name: r.name, avatar: r.avatar, score: Math.round(num(r.score)), prevScore: Math.round(num(r.prevScore)), place: r.place, wool: woolColor(players || view.rows, r.id), move: S?.moveLabel(r) ?? '', moveClass: S?.moveClass(r) ?? 'none' });
    const top = view.rows.slice(0, PODIUM_MAX).map(row);
    // Podest 2 – 1 – 3; Höhe + Geschenkfarbe nach Platz (Gleichstand = gleiche Höhe)
    const podium = [top[1], top[0], top[2]].filter(Boolean).map(p => { const slot = Math.min(3, p.place || 3); return Object.assign(p, { slot, gift: GIFT[slot] }); });
    const shelves = view.rows.slice(PODIUM_MAX).map(r => Object.assign(row(r), { pct: shelfPct(r.score, lead), fromPct: shelfPct(r.prevScore, view.hasArrows ? lead : prevLead) }));
    return {
      roundNo: view.roundNo, roundLabel: roundLabel(view.roundNo, view.roundTitle),
      nextLabel: view.nextTitle ? roundLabel(view.roundNo + 1, view.nextTitle) : '', nextCount: view.nextCount,
      podium, shelves, compact: shelves.length > 4, cols: shelves.length > 16 ? 3 : shelves.length > 5 ? 2 : 1
    };
  }
  /** Geschenk-Podest (Schleife + Nummer im Kreis); cross = auch waagrechtes Band (Siegerehrung) */
  const giftBlock = (p, cross) => `<div class="wz-pod-gift${cross ? ' is-cross' : ''}" style="--gift:${p.gift}"><i class="wz-pod-ribbon"></i>${cross ? '<i class="wz-pod-ribbon-h"></i>' : ''}<span class="wz-pod-no">${p.place}</span></div>`;
  function standingsHTML(state, view) {
    const m = tableModel(view, state?.players);
    if (!m) return null;
    const calm = reduced();
    const podium = m.podium.map(p => `<div class="wz-pod is-${p.slot}" data-pid="${esc(p.id)}" data-morph="p-${esc(p.id)}">${p.move && p.move !== '–' ? `<span class="wz-move is-${p.moveClass}">${esc(p.move)}</span>` : '<span class="wz-move"></span>'}${cookie(p.wool, avatar(p.avatar), p.slot === 1 ? 'l' : 'm')}<span class="wz-pod-name">${esc(p.name)}</span><b class="wz-pod-score wz-candle-num" data-count-from="${p.prevScore}" data-count-to="${p.score}">${p.score}</b>${giftBlock(p, false)}</div>`).join('');
    const shelves = m.shelves.map(r => `<div class="wz-shelf-row" data-pid="${esc(r.id)}"><span class="wz-shelf-place">${r.place}</span><span class="wz-shelf-who">${cookie(r.wool, avatar(r.avatar), 'xs')}<span class="wz-shelf-name">${esc(r.name)}${r.move && r.move !== '–' ? `<em class="wz-move is-${r.moveClass}">${esc(r.move)}</em>` : ''}</span></span><span class="wz-shelf"><span class="wz-shelf-gift" style="--to:${r.pct};--from:${calm ? r.pct : r.fromPct}">${gift(r.wool, 40, 32)}</span></span><b class="wz-shelf-score wz-candle-num">${r.score}</b></div>`).join('');
    const next = m.nextLabel ? `Weiter mit <b>${esc(m.nextLabel)}</b>${m.nextCount ? ` · ${m.nextCount} ${m.nextCount === 1 ? 'Frage' : 'Fragen'}` : ''}` : '';
    return {
      key: JSON.stringify([state.standings?.at, m.podium.map(t => [t.id, t.score, t.name, t.avatar]), m.shelves.map(r => [r.id, r.score, r.name, r.avatar])]),
      html: `<div class="wz-scene wz-standings${m.compact ? ' is-compact' : ''}"><div class="wz-head"><div class="wz-head-title">Zwischenstand nach ${esc(m.roundLabel)}</div></div><h1 class="wz-standings-title">Wer hat die meisten Geschenke?</h1><div class="wz-podium wz-podium--table">${tree(172, 'wz-podium-tree')}${podium}${candles([70, 100], 'wz-podium-candles')}</div>${shelves ? `<div class="wz-shelves" style="--cols:${m.cols}">${shelves}</div>` : ''}<div class="wz-standings-foot">${next ? `<span>${next}</span>` : ''}</div></div>`,
      mount: el => { window.SylasphereStandings?.animate(el, calm ? 0 : 1200); }
    };
  }

  // ---------------------------------------------------------------- Siegerehrung (Vorlage Siegerehrung)
  // Auszeichnungen des Abends (SylasphereHighlights) im Winter-Ton
  const AWARD_NAMES = { 'Treffsicher': 'Hellster Stern', 'Buzzer-König': 'Schnellste Glocke', 'Knappste Schätzung': 'Punktlandung', 'Punkte-Rakete': 'Sternschnuppe', 'Brett-König': 'Brett-Wichtel', 'Alles auf eine Karte': 'Große Bescherung', 'Pechvogel des Abends': 'Nächstes Jahr' };
  /** Bis zu vier Auszeichnungen aus den echten Spieldaten: Highlights, ergänzt um „Hellster Stern“ (meiste Treffer) und „Nächstes Jahr“ (letzter Platz) */
  function awards(state, max = 4) {
    const out = [];
    const seen = new Set();
    const add = a => { if (out.length < max && a && a.names.length && !seen.has(a.title)) { seen.add(a.title); out.push(a); } };
    const names = Object.fromEntries(list(state?.players).map(p => [p.id, p.name]));
    const scored = countedList(state); // v65: ohne Probefragen
    const hits = {};
    scored.forEach(qid => Object.entries(state.answers?.[qid] || {}).forEach(([pid, rec]) => { if (names[pid] && num(rec?.awardedPoints) > 0) hits[pid] = (hits[pid] || 0) + 1; }));
    const best = Math.max(0, ...Object.values(hits));
    if (best > 0) { const ids = Object.keys(hits).filter(id => hits[id] === best); add({ title: 'Hellster Stern', names: ids.slice(0, 2).map(id => names[id]), detail: `${best} von ${scored.length} richtig` }); }
    const cards = Array.isArray(state?.highlights) ? state.highlights : (window.SylasphereHighlights?.compute?.(state) || []); // lokal ohne gespeicherte Highlights: selbst berechnen
    list(cards).forEach(c => { if (!c) return; const title = AWARD_NAMES[c.title] || c.title; if (title === 'Hellster Stern') return; add({ title, names: list(c.names), detail: c.detail || '' }); });
    if (out.length < max) {
      const ranked = App()?.rankPlayers ? App().rankPlayers(list(state?.players)) : [];
      const lastPlace = ranked.length ? ranked[ranked.length - 1].place : 0;
      if (ranked.length >= 3 && lastPlace > 1) add({ title: 'Nächstes Jahr', names: ranked.filter(p => p.place === lastPlace).slice(0, 2).map(p => p.name), detail: 'dranbleiben!' });
    }
    return out.slice(0, max);
  }
  /** Name in der Titelzeile: Schriftgröße nach Länge (nie abschneiden) */
  const winnerSize = text => { const l = String(text).length; return l <= 18 ? 'l' : l <= 30 ? 'm' : 's'; };
  function ceremonyModel(state, ranked) {
    ranked = ranked || (App()?.rankPlayers ? App().rankPlayers(list(state?.players)) : []);
    const winners = ranked.filter(p => p.place === 1);
    const title = !ranked.length ? 'Spiel beendet' : winners.length > 1 ? `${winners.slice(0, 3).map(p => p.name).join(' & ')} teilen den Stern` : `${ranked[0].name} gewinnt`;
    const top = ranked.slice(0, 3);
    const podium = [top[1], top[0], top[2]].filter(Boolean).map(p => { const slot = Math.min(3, p.place || 3); return { id: p.id, name: p.name, avatar: p.avatar, score: Math.round(num(p.score)), place: p.place, slot, gift: GIFT[slot], wool: woolColor(state?.players, p.id) }; });
    return { title, titleSize: winnerSize(title), tie: winners.length > 1, podium, awards: awards(state) };
  }
  // Schneeflocken nur in den Randstreifen links/rechts oben (nie über Titel, Namen oder Podest)
  const flakes = (n = 34) => Array.from({ length: n }, (_, i) => { const right = i % 2 === 1; const x = right ? 1500 + ((i * 61) % 380) : 30 + ((i * 61) % 380); return `<i style="left:${x}px;top:${60 + ((i * 97) % 460)}px;font-size:${[18, 26, 34, 42][i % 4]}px;color:${i % 3 === 1 ? '#ffd98a' : '#fdf4e3'};--r:${(i * 47) % 180}deg;--d:${((i % 9) * 0.25).toFixed(2)}s">✻</i>`; }).join('');
  function ceremonyHTML(state, ranked) {
    const m = ceremonyModel(state, ranked);
    const podium = m.podium.map(p => `<div class="wz-pod is-${p.slot}">${cookie(p.wool, avatar(p.avatar), p.slot === 1 ? 'xl' : 'l')}<span class="wz-pod-name">${esc(p.name)}</span><b class="wz-pod-score wz-candle-num">${p.score} P</b>${giftBlock(p, true)}</div>`).join('');
    const awardsHTML = m.awards.map((a, i) => `<div class="wz-award" style="--i:${i}"><small>${esc(a.title)}</small><strong>${esc(a.names.join(' & '))}</strong><span>${esc(a.detail)}</span></div>`).join('');
    const stack = `<div class="wz-gift-stack" aria-hidden="true">${gift('#3c68c9', 70, 56)}${gift('#1f7a55', 54, 43)}${gift('#c8303c', 86, 68)}</div>`;
    return {
      key: JSON.stringify([m.podium.map(p => [p.id, p.score, p.name, p.avatar]), m.awards]),
      html: `<div class="wz-scene wz-ceremony"><div class="wz-flakes" aria-hidden="true">${flakes()}</div><div class="wz-ceremony-sleigh" aria-hidden="true">${SLEIGH}</div><div class="wz-champ">${STAR}<div class="wz-champ-text"><span class="wz-champ-label">Champion des Abends</span><h1 class="wz-winner wz-winner--${m.titleSize}">${esc(m.title)}</h1></div></div><div class="wz-podium wz-podium--final">${tree(250, 'wz-final-tree')}${podium}${stack}</div>${awardsHTML ? `<div class="wz-awards">${awardsHTML}</div>` : ''}</div>`
    };
  }

  // ---------------------------------------------------------------- Handy-Ergebnis (Vorlage HandyErgebnis)
  /** Kugel der richtigen Antwort (A–D), falls der Spielmodus Antwort-Optionen hat */
  function solutionKugel(question, solution) {
    const opts = list(question?.options);
    if (opts.length < 2) return -1;
    let i = opts.findIndex(o => question.correctAnswer != null && String(o.id) === String(question.correctAnswer));
    if (i < 0 && solution) i = opts.findIndex(o => String(o.text ?? '').trim() === String(solution).trim());
    return i;
  }
  function phoneResultModel(ctx) {
    const { state, playerId, record, solution, current } = ctx || {};
    const points = Math.round(num(record?.awardedPoints));
    const S = window.SylasphereStandings;
    const t = S && state ? S.phoneText(S.view(state), playerId) : null;
    const kugel = solutionKugel(current?.question, solution);
    const practice = Boolean(Quiz()?.currentIsPractice?.(state, current?.question)); // v65: Probefrage – zählt nicht
    return {
      verdict: practice && record && points > 0 ? 'Richtig!' : !record ? 'Keine Kugel' : points > 0 ? 'Volltreffer' : 'Daneben', practice, points, hasRecord: Boolean(record),
      solution: solution || '', kugel, letter: kugel >= 0 ? String.fromCharCode(65 + kugel) : '',
      detail: record?.scoreDetail || '',
      place: t ? { place: t.place, gapText: t.gapText, moveText: t.moveText, moveClass: t.moveClass } : null
    };
  }
  function phoneResultHTML(ctx) {
    const m = phoneResultModel(ctx);
    const gain = m.practice && m.points > 0 ? `Du hättest +${m.points} bekommen` : m.points > 0 ? `+${m.points}` : m.hasRecord ? '±0' : '–';
    const probe = m.practice ? `<span class="wz-result-practice">🧪 Probefrage – zählt nicht</span>` : '';
    const sol = m.solution ? `<span class="wz-result-solution">${m.letter ? `${esc(m.letter)} · ` : 'Lösung · '}${esc(m.solution)}</span>` : '';
    return `<div class="wz-result${m.points > 0 ? ' is-win' : ''}"><span class="wz-result-verdict">${esc(m.verdict)}</span><b class="wz-result-points${m.practice && m.points > 0 ? ' is-practice' : ''}">${gain}</b>${probe}${sol}${m.detail ? `<small>${esc(m.detail)}</small>` : ''}</div>${m.kugel >= 0 ? `<div class="wz-result-kugel">${kugelSVG(m.kugel, m.letter, 110)}</div>` : ''}${m.place ? `<div class="wz-place"><span>Dein Platz</span><strong>${esc(m.place.gapText)}</strong>${m.place.moveText ? `<em class="is-${m.place.moveClass}">${esc(m.place.moveText)}</em>` : ''}</div>` : ''}<p class="wz-next-q">Gleich kommt die nächste Frage.</p>`;
  }

  // ---------------------------------------------------------------- Registrieren
  const api = { BULBS: 32, litBulbs: p => Math.max(0, Math.min(32, Math.round((Number(p?.value) || 0) * 32))), ID, WOOL, KUGELN, GIFT, STAR, SLEIGH, woolIndex, woolColor, cookie, kugelSVG, stockingSVG, candle, tree, holly, mouseSVG, gift, roundLabel, roundName, MOUSE_SPOTS, mouseSpot, garlandSVG, decoHTML, mountDeco, stockingLayout, lobbyModel, lobbyHTML, titleSize, adventDoors, introModel, introHTML, barLayout, barModel, barHTML, shelfPct, tableModel, standingsHTML, AWARD_NAMES, awards, winnerSize, ceremonyModel, ceremonyHTML, solutionKugel, phoneResultModel, phoneResultHTML };
  window.SylasphereWinterzauber = api;
  const D = window.SylasphereDesigns;
  if (D?.registerScreen) {
    D.registerScreen(ID, 'lobby', ({ state, transport }) => (state ? lobbyHTML(state, transport) : null));
    D.registerScreen(ID, 'progress', () => ({ html: '', key: 'lichter' })); // v68: Girlanden-Lichter folgen --quiz-progress (kulisse.css)
    D.registerScreen(ID, 'round-intro', ({ state, current }) => (state && current?.question ? introHTML(state, current) : null));
    D.registerScreen(ID, 'player-bar', ({ state, current }) => (state ? barHTML(state, current) : null));
    D.registerScreen(ID, 'standings', ({ state, view }) => (state && view ? standingsHTML(state, view) : null));
    D.registerScreen(ID, 'ceremony', ({ state, ranked }) => (state ? ceremonyHTML(state, ranked) : null));
    D.registerScreen(ID, 'phone-result', ctx => (ctx?.state ? phoneResultHTML(ctx) : null));
  }
  // Deko-Schicht nur am Beamer (zuschauer.html hat #beamer-stage); Moderator und Handy ohne
  if (typeof document !== 'undefined' && document.addEventListener) {
    const go = () => mountDeco();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})();
