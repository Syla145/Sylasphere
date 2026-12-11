(function () {
  'use strict';

  /*
   * Veröffentlichte Beispiele (v51)
   * ------------------------------------------------------------------
   * Admins können eigene Quizze aus „Meine Quizze“ als Beispiel veröffentlichen.
   * Firestore: publicExamples/<id> (id = id des Original-Quiz in „Meine Quizze“)
   *   { title, description, author, authorUid, publishedAt, json, questionCount, minutes, modes, cover, theme }
   * json ist eine KOPIE des Quiz zum Zeitpunkt der Veröffentlichung – Änderungen am Original
   * wirken erst nach erneutem „Veröffentlichen“.
   * Lesen: alle angemeldeten Konten (nicht Gäste) · Schreiben: nur Admins (firestore.rules).
   *
   * Bilder/Audio: Uploads stehen als Download-Link mit Token im Quiz (cloud-media.js) und sind
   * damit für alle lesbar, die das Quiz spielen – unabhängig von storage.rules. mediaCheck() warnt
   * vor Links, die andere nicht öffnen können (Storage-Link ohne Token, blob:, data: zu groß …).
   */
  const COLLECTION = 'publicExamples';
  const MAX_JSON = 900000; // Firestore: max. 1 MiB pro Dokument (inkl. Felder)
  const Account = () => window.SylasphereAccount;
  const App = () => window.SchmobinApp;
  let firestoreModule = null;
  let cache = null; // { at, items }

  const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{4,40}$/.test(id);
  const signedIn = () => Boolean(Account()?.isAccount?.() && !Account().state().user?.isAnonymous);

  // ---------------------------------------------------------------- ohne DOM (getestet)
  /** Alle Medien-Links eines Quiz (Bilder, Audio, Titelbild) */
  function mediaUrls(quizData) {
    const out = new Set();
    const walk = (value, key = '') => {
      if (typeof value === 'string') {
        if (/^(https?:|blob:|data:|gs:|\.\/|assets\/)/i.test(value) && (/(image|img|audio|cover|src|url|media|bild|song|file)/i.test(key) || /firebasestorage|\.(png|jpe?g|webp|gif|svg|avif|mp3|m4a|ogg|wav|webm|aac|flac)(\?|$)/i.test(value))) out.add(value);
        return;
      }
      if (Array.isArray(value)) value.forEach(v => walk(v, key));
      else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => walk(v, k));
    };
    walk(quizData);
    return [...out];
  }
  /** Prüft, ob andere die Medien laden können → { total, problems: [{ url, reason }] } */
  function mediaCheck(quizData) {
    const urls = mediaUrls(quizData);
    const problems = [];
    urls.forEach(url => {
      if (/^blob:/i.test(url)) problems.push({ url, reason: 'nur auf deinem Gerät (blob:)' });
      else if (/^gs:/i.test(url)) problems.push({ url, reason: 'interner Speicher-Pfad ohne Download-Link' });
      else if (/firebasestorage\.(googleapis\.com|app)/i.test(url) && !/[?&]token=/.test(url)) problems.push({ url, reason: 'Speicher-Link ohne Freigabe-Token' });
      else if (/^http:\/\//i.test(url)) problems.push({ url, reason: 'unsicherer http-Link (wird oft blockiert)' });
    });
    return { total: urls.length, problems };
  }
  /** Firestore-Dokument aus Quiz + Übersicht bauen */
  function buildDoc(quizData, { author = '', authorUid = '', now = Date.now() } = {}) {
    const json = JSON.stringify(quizData);
    if (json.length > MAX_JSON) throw new Error('Das Quiz ist zu groß zum Veröffentlichen (max. ca. 900 KB). Meist liegt es an eingebetteten Bildern – bitte als Datei hochladen.');
    const quiz = quizData?.quiz || {};
    const rounds = Array.isArray(quiz.rounds) ? quiz.rounds : [];
    const extra = window.SylasphereLibrary ? window.SylasphereLibrary.indexFields(quizData) : {};
    return {
      title: String(quiz.title || 'Ohne Titel').slice(0, 160),
      description: String(quiz.description || '').slice(0, 300),
      author: String(author || '').slice(0, 80),
      authorUid: String(authorUid || ''),
      publishedAt: now,
      questionCount: rounds.reduce((s, r) => s + (Array.isArray(r.questions) ? r.questions.length : 0), 0),
      minutes: Number(extra.minutes) || 0,
      modes: String(extra.modes || ''),
      cover: String(extra.cover || ''),
      theme: String(quiz.settings?.theme || '').slice(0, 20),
      json
    };
  }
  /** Kopie zum Bearbeiten/Duplizieren: unabhängiges Objekt */
  const copyOf = data => JSON.parse(JSON.stringify(data));

  // ---------------------------------------------------------------- Firestore
  async function firestore() {
    const context = Account()?.context?.();
    if (!context?.app || !window.JHQuizFirebase) throw new Error('Firebase ist nicht verbunden.');
    if (!firestoreModule) firestoreModule = await import(`https://www.gstatic.com/firebasejs/${window.JHQuizFirebase.version}/firebase-firestore-lite.js`);
    return { mod: firestoreModule, fs: firestoreModule.getFirestore(context.app) };
  }
  /** Liste der veröffentlichten Beispiele (ohne json) – nur für angemeldete Konten */
  async function list({ fresh = false } = {}) {
    if (!signedIn()) return [];
    if (cache && !fresh && Date.now() - cache.at < 20000) return cache.items;
    const { mod, fs } = await firestore();
    const snap = await mod.getDocs(mod.collection(fs, COLLECTION));
    const items = snap.docs.map(d => { const v = d.data() || {}; const { json, ...meta } = v; return Object.assign({ id: d.id }, meta, { size: String(json || '').length }); })
      .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
    const data = {}; snap.docs.forEach(d => { data[d.id] = d.data()?.json || ''; });
    cache = { at: Date.now(), items, data };
    return items;
  }
  /** Das veröffentlichte Quiz laden (immer als unabhängige Kopie) */
  async function load(id) {
    if (!validId(id)) throw new Error('Unbekanntes Beispiel.');
    if (!signedIn()) throw new Error('Veröffentlichte Beispiele gibt es nur mit Anmeldung.');
    let json = cache?.data?.[id];
    if (!json) {
      const { mod, fs } = await firestore();
      const snap = await mod.getDoc(mod.doc(fs, COLLECTION, id));
      if (!snap.exists()) throw new Error('Dieses Beispiel wurde zurückgezogen.');
      json = snap.data()?.json;
    }
    if (!json) throw new Error('Dieses Beispiel ist leer.');
    return JSON.parse(json); // jedes Mal neu geparst = unabhängige Kopie
  }
  /** Admin: eigenes Quiz (Meine Quizze) veröffentlichen bzw. die Kopie aktualisieren */
  async function publish(cloudId) {
    if (!Account()?.isAdmin?.()) throw new Error('Nur Admins können Beispiele veröffentlichen.');
    if (!validId(cloudId)) throw new Error('Unbekanntes Quiz.');
    const data = await window.SylasphereCloud.load(cloudId);
    const user = Account().state().user;
    const doc = buildDoc(data, { author: user?.name || '', authorUid: user?.uid || '' });
    const { mod, fs } = await firestore();
    await mod.setDoc(mod.doc(fs, COLLECTION, cloudId), doc);
    cache = null;
    return { id: cloudId, media: mediaCheck(data) };
  }
  /** Admin: Veröffentlichung zurückziehen (das Original in „Meine Quizze“ bleibt) */
  async function unpublish(cloudId) {
    if (!Account()?.isAdmin?.()) throw new Error('Nur Admins können Beispiele zurückziehen.');
    if (!validId(cloudId)) return;
    const { mod, fs } = await firestore();
    await mod.deleteDoc(mod.doc(fs, COLLECTION, cloudId));
    cache = null;
  }

  window.SylasphereExamples = {
    available: signedIn,
    canPublish: () => Boolean(Account()?.isAdmin?.()),
    list, load, publish, unpublish,
    mediaUrls, mediaCheck, buildDoc, copyOf, validId, COLLECTION, MAX_JSON,
    errorText: error => Account()?.errorText?.(error) || App()?.escapeHTML?.(error?.message) || String(error?.message || error)
  };
})();
