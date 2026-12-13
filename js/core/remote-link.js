(function () {
  'use strict';

  /*
   * Moderator-Fernbedienung – Verbindung Laptop ↔ Handy (v57)
   * ------------------------------------------------------------------
   * Die Fernbedienung schickt nur BEFEHLE; der Laptop (Moderator-Ansicht) führt sie mit derselben Logik aus
   * wie seine eigenen Knöpfe und veröffentlicht einen kompakten STATUS (Frage, Lösung, Timer, Antworten).
   * So gibt es nur eine Quelle der Wahrheit, beide Geräte bleiben synchron und sind gleichzeitig bedienbar.
   *
   * Online (Firebase): rooms/<code>/host/remote/{ key, status, cmd/<id> }
   *   „host“ darf laut Regeln nur das Moderator-Konto lesen/schreiben (meta.ownerUid) → die Fernbedienung
   *   funktioniert nur mit demselben Konto (Anmeldung am Handy). Zusätzlich muss der Schlüssel aus dem Link passen.
   *   Keine Änderung an den Firebase-Regeln nötig.
   * Lokal / Probelauf: BroadcastChannel „sylasphere-remote-<code>“ – nur im selben Browser (anderer Tab/iframe).
   *   Ein echtes Handy erreicht einen lokalen Raum nicht (kein Server) → Hinweis „Online-Raum starten“.
   *
   * Ohne DOM testbar: ACTIONS, makeKey, linkURL, check(cmd, key).
   */
  const ACTIONS = ['next', 'toggle-open', 'resolve', 'add-time', 'pause', 'undo', 'sound', 'sound-mute', 'sound-volume', 'score', 'verdict', 'hello'];
  const SOUND_IDS = ['applaus', 'trommel', 'tusch', 'falsch', 'richtig', 'spannung', 'lachen', 'fanfare'];
  const MAX_AGE = 60 * 1000; // ältere Befehle (z. B. nach Neuladen des Laptops) werden verworfen

  function makeKey(rand = Math.random) {
    const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    let k = '';
    for (let i = 0; i < 16; i++) k += abc[Math.floor(rand() * abc.length) % abc.length];
    return k;
  }
  /** Link zur Fernbedienung (relativ zur aktuellen Seite) */
  function linkURL({ code, mode = 'online', key, trial = false, base = '' } = {}) {
    const q = new URLSearchParams({ code: String(code || '').toUpperCase(), mode: mode === 'local' ? 'local' : 'online', key: String(key || '') });
    if (trial) q.set('trial', '1');
    return `${base || './'}fernbedienung.html?${q.toString()}`;
  }
  /** Befehl prüfen: richtiger Schlüssel, bekannte Aktion, sinnvolle Argumente → bereinigter Befehl oder null */
  function check(cmd, key, now = Date.now()) {
    if (!cmd || typeof cmd !== 'object' || !key || cmd.key !== key) return null;
    const a = String(cmd.a || '');
    if (!ACTIONS.includes(a)) return null;
    if (Number.isFinite(Number(cmd.at)) && now - Number(cmd.at) > MAX_AGE) return null;
    const args = cmd.args && typeof cmd.args === 'object' ? cmd.args : {};
    if (a === 'sound' && !SOUND_IDS.includes(String(args.id))) return null;
    if (a === 'score' && (!args.pid || !Number.isFinite(Number(args.delta)) || Math.abs(Number(args.delta)) > 10000)) return null;
    if (a === 'verdict' && (!args.pid || typeof args.value !== 'boolean')) return null;
    if (a === 'sound-volume' && !Number.isFinite(Number(args.volume))) return null;
    return { id: String(cmd.id || ''), a, args, at: Number(cmd.at) || now };
  }
  const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const keyStore = code => `sylasphere:remote-key:${String(code).toUpperCase()}`;
  const statusStore = code => `sylasphere:remote-status:${String(code).toUpperCase()}`;
  const channelName = code => `sylasphere-remote-${String(code).toUpperCase()}`;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };

  // ---------------------------------------------------------------- Laptop (Moderator-Ansicht)
  /**
   * host({ code, transport: 'local'|'online', engine, trial, onCommand(cmd) }) → Promise<{ key, url, publish(status), stop() }>
   */
  async function host({ code, transport, engine, trial = false, onCommand }) {
    const seen = new Set();
    const accept = cmd => { if (!cmd || (cmd.id && seen.has(cmd.id))) return; if (cmd.id) seen.add(cmd.id); if (seen.size > 500) seen.clear(); try { onCommand?.(cmd); } catch (error) { console.warn('Fernbedienung', error); } };
    let lastJSON = '';
    if (transport !== 'online') {
      let key = lsGet(keyStore(code));
      if (!key) { key = makeKey(); lsSet(keyStore(code), key); }
      const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(channelName(code)) : null;
      let last = null;
      if (bc) bc.onmessage = event => {
        const msg = event.data || {};
        if (msg.t === 'cmd') { const cmd = check(msg, key); if (cmd?.a === 'hello') { if (last) bc.postMessage({ t: 'status', s: last }); } else accept(cmd); }
      };
      return {
        key, mode: 'local', url: linkURL({ code, mode: 'local', key, trial }),
        publish(status) { const json = JSON.stringify(status); if (json === lastJSON) return; lastJSON = json; last = status; lsSet(statusStore(code), json); bc?.postMessage({ t: 'status', s: status }); },
        stop() { try { bc?.close(); } catch (_) {} }
      };
    }
    const dbm = engine.modules.database, db = engine.db;
    const base = `rooms/${engine.code}/host/remote`;
    const ref = p => dbm.ref(db, `${base}/${p}`);
    let key = (await dbm.get(ref('key'))).val();
    if (typeof key !== 'string' || key.length < 12) { key = makeKey(); await dbm.set(ref('key'), key); }
    const offset = () => Number(engine.context?.serverOffset) || 0;
    const off = dbm.onChildAdded(ref('cmd'), snap => {
      const cmd = check(Object.assign({}, snap.val(), { id: snap.key }), key, Date.now() + offset());
      dbm.remove(snap.ref).catch(() => {});
      if (cmd && cmd.a !== 'hello') accept(cmd);
    });
    let timer = null, pending = null;
    const flush = () => { timer = null; if (!pending) return; const s = pending; pending = null; dbm.set(ref('status'), JSON.parse(JSON.stringify(s))).catch(() => {}); };
    return {
      key, mode: 'online', url: linkURL({ code: engine.code, mode: 'online', key }),
      // höchstens ~4× pro Sekunde schreiben (spart Firebase-Kontingent), nur bei Änderungen
      publish(status) { const json = JSON.stringify(status); if (json === lastJSON) return; lastJSON = json; pending = status; if (!timer) timer = setTimeout(flush, 250); },
      stop() { try { off?.(); } catch (_) {} clearTimeout(timer); }
    };
  }

  // ---------------------------------------------------------------- Handy (Fernbedienung)
  /**
   * client({ code, mode, key, onStatus(status), onError(text) }) → Promise<{ send(a, args), close(), serverNow() }>
   * Online: setzt eine Anmeldung mit dem Moderator-Konto voraus (Firebase-Kontext „moderator“).
   */
  async function client({ code, mode, key, onStatus, onError }) {
    code = String(code || '').toUpperCase();
    if (mode === 'local') {
      if (lsGet(keyStore(code)) !== key) throw new Error('Diese Fernbedienung gehört zu einem lokalen Raum in einem anderen Browser. Ein Handy erreicht lokale Räume nicht – starte am Laptop einen Online-Raum.');
      const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(channelName(code)) : null;
      if (!bc) throw new Error('Dieser Browser kann keine lokale Fernbedienung (BroadcastChannel fehlt).');
      bc.onmessage = event => { if (event.data?.t === 'status') onStatus?.(event.data.s); };
      const cached = lsGet(statusStore(code)); if (cached) { try { onStatus?.(JSON.parse(cached)); } catch (_) {} }
      const send = (a, args = {}) => bc.postMessage({ t: 'cmd', key, id: uid(), a, args, at: Date.now() });
      send('hello');
      return { send, close: () => bc.close(), serverNow: () => Date.now() };
    }
    const Firebase = window.JHQuizFirebase;
    const ctx = await Firebase.ready('moderator', { anonymous: false });
    const user = ctx.auth.currentUser;
    if (!user || user.isAnonymous) throw new Error('Bitte mit deinem Moderator-Konto anmelden.');
    const dbm = ctx.modules.database;
    const meta = (await dbm.get(dbm.ref(ctx.db, `rooms/${code}/meta`))).val();
    if (!meta) throw new Error('Raum nicht gefunden – läuft das Quiz noch?');
    if (meta.ownerUid !== user.uid) throw new Error('Dieser Raum gehört zu einem anderen Moderator-Konto. Melde dich am Handy mit demselben Konto an wie am Laptop.');
    const base = `rooms/${code}/host/remote`;
    const stored = (await dbm.get(dbm.ref(ctx.db, `${base}/key`))).val();
    if (!stored || stored !== key) throw new Error('Der Link der Fernbedienung ist abgelaufen. Öffne am Laptop „📱 Fernbedienung“ und scanne den QR-Code neu.');
    const off = dbm.onValue(dbm.ref(ctx.db, `${base}/status`), snap => { const s = snap.val(); if (s) onStatus?.(s); }, error => onError?.(Firebase.friendlyError(error)));
    const serverNow = () => Date.now() + (Number(ctx.serverOffset) || 0);
    const send = (a, args = {}) => dbm.push(dbm.ref(ctx.db, `${base}/cmd`), { key, a, args, at: serverNow() }).catch(error => onError?.(Firebase.friendlyError(error)));
    return { send, close: () => { try { off(); } catch (_) {} }, serverNow };
  }

  window.SylasphereRemote = { ACTIONS, SOUND_IDS, makeKey, linkURL, check, host, client, MAX_AGE };
})();
