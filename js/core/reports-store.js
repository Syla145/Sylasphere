(function () {
  'use strict';

  /*
   * Spielberichte speichern (v46) – nur Online-Spiele mit freigeschaltetem Moderator-Konto.
   *   gameReports/<uid>/index/<id> → { title, at, players, winner }   (Liste „📄 Meine Spiele“)
   *   gameReports/<uid>/data/<id>  → { json }                          (kompletter Bericht, siehe game-report.js)
   * Nur der Besitzer liest und schreibt (Firebase-Regeln v46). Es bleiben die 50 neuesten Berichte.
   * Pro Gerät liegt der letzte Bericht eines Raums zusätzlich in sessionStorage (auch lokal, ohne Konto).
   */
  const KEEP = 50;
  const SESSION_PREFIX = 'sylasphere:report:';
  const Account = () => window.SylasphereAccount;
  const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{4,40}$/.test(id);

  function available() { return Boolean(Account()?.canModerate?.()); }
  function ctx() {
    if (!available()) throw new Error('Spielberichte gibt es mit einem freigeschalteten Moderator-Konto.');
    const context = Account().context();
    const dbm = context.modules.database;
    return { dbm, uid: Account().state().user.uid, ref: path => dbm.ref(context.db, path) };
  }
  function idFor(report) { return `${Number(report.at || Date.now()).toString(36)}_${String(report.code || 'spiel').replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'spiel'}`; }

  async function save(report) {
    const { dbm, uid, ref } = ctx();
    const id = idFor(report);
    const index = window.SylasphereReport.indexEntry(report);
    await dbm.update(ref('/'), { [`gameReports/${uid}/data/${id}`]: { json: JSON.stringify(report) }, [`gameReports/${uid}/index/${id}`]: index });
    // Aufräumen: nur die neuesten KEEP behalten
    try {
      const all = await list();
      const old = all.slice(KEEP);
      if (old.length) { const updates = {}; old.forEach(r => { updates[`gameReports/${uid}/data/${r.id}`] = null; updates[`gameReports/${uid}/index/${r.id}`] = null; }); await dbm.update(ref('/'), updates); }
    } catch (_) {}
    return { id };
  }
  async function list() {
    const { dbm, uid, ref } = ctx();
    const value = (await dbm.get(ref(`gameReports/${uid}/index`))).val() || {};
    return Object.entries(value).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => (b.at || 0) - (a.at || 0));
  }
  async function load(id) {
    if (!validId(id)) throw new Error('Unbekannter Spielbericht.');
    const { dbm, uid, ref } = ctx();
    const value = (await dbm.get(ref(`gameReports/${uid}/data/${id}`))).val();
    if (!value?.json) throw new Error('Dieser Spielbericht wurde nicht gefunden (vielleicht gelöscht).');
    return JSON.parse(value.json);
  }
  async function remove(id) {
    if (!validId(id)) return;
    const { dbm, uid, ref } = ctx();
    await dbm.update(ref('/'), { [`gameReports/${uid}/data/${id}`]: null, [`gameReports/${uid}/index/${id}`]: null });
  }
  // Pro Gerät (Tab): Bericht des gerade beendeten Spiels – auch lokal und ohne Konto
  // (localStorage hält nur den letzten Bericht – damit sich nichts ansammelt)
  function keepLocal(code, report) { try { const json = JSON.stringify(report); sessionStorage.setItem(SESSION_PREFIX + code, json); localStorage.setItem(SESSION_PREFIX + 'last', json); } catch (_) {} }
  function readLocal(code) {
    try {
      const fromTab = sessionStorage.getItem(SESSION_PREFIX + code);
      if (fromTab) return JSON.parse(fromTab);
      const last = JSON.parse(localStorage.getItem(SESSION_PREFIX + 'last') || 'null');
      return last && last.code === code ? last : null;
    } catch (_) { return null; }
  }

  window.SylasphereReports = { available, save, list, load, remove, keepLocal, readLocal, idFor, KEEP };
})();
