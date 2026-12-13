(function () {
  'use strict';

  /*
   * Einstellungen (v26) – gelten nur für dieses Gerät
   * ------------------------------------------------------------------
   * ⚙️ oben rechts auf Spieler-, Zuschauer- und Moderator-Seite:
   *  - Design: wie im Quiz (Standard) oder ein eigenes Design für dieses Gerät
   *  - Musik: an/aus und Lautstärke (Song-Enthüllung, Audio-Quiz)
   *  - v27: Soundeffekte an/aus (pro Seite) + Lautstärke, Vibration an/aus, Emoji-Reaktionen an/aus
   *  - v29: Animationen reduzieren (ohne eigene Wahl wie die Systemeinstellung des Geräts)
   * Gespeichert wird im Browser (localStorage) – nichts davon geht an andere Geräte.
   */
  const App = () => window.SchmobinApp;
  const Themes = () => window.SylasphereThemes;
  const Media = () => window.SylasphereMedia;
  const Sfx = () => window.SylasphereSfx;
  const REACTIONS_KEY = 'sylasphere:reactions';
  function reactionsOn() { try { return localStorage.getItem(REACTIONS_KEY) !== '0'; } catch (_) { return true; } }
  function setReactions(on) { try { localStorage.setItem(REACTIONS_KEY, on ? '1' : '0'); } catch (_) {} document.dispatchEvent(new CustomEvent('sylasphere:settings', { detail: { reactions: on } })); }
  const esc = value => String(value ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]);

  function button() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-btn settings-btn';
    btn.textContent = '⚙️';
    btn.title = 'Einstellungen für dieses Gerät';
    btn.setAttribute('aria-label', 'Einstellungen');
    btn.addEventListener('click', open);
    return btn;
  }

  const roleOf = () => Sfx()?.role() || 'player';
  function sfxSection() {
    const sfx = Sfx();
    if (!sfx) return '';
    const page = { player: 'Spieler-Seite', spectator: 'Zuschauer-Seite', moderator: 'Moderator-Seite' }[sfx.role()] || 'diese Seite';
    const vib = sfx.role() === 'player'
      ? `<label class="settings-switch"><input type="checkbox" data-vibrate ${sfx.vibrationEnabled() ? 'checked' : ''} ${sfx.vibrationSupported() ? '' : 'disabled'}><span>Vibrieren (z. B. wenn du dran bist)</span></label>${sfx.vibrationSupported() ? '' : '<p class="microcopy">Dieses Gerät oder dieser Browser kann nicht vibrieren (z. B. iPhone).</p>'}`
      : '';
    return `<section class="settings-section"><h3>🔔 Soundeffekte & Vibration</h3>
        <label class="settings-switch"><input type="checkbox" data-sfx-on ${sfx.enabled() ? 'checked' : ''}><span>Soundeffekte auf der ${page}</span></label>
        <div class="settings-slider"><span aria-hidden="true">🔈</span><input type="range" min="0" max="100" step="5" value="${sfx.volume()}" data-sfx-volume aria-label="Lautstärke der Soundeffekte"><span aria-hidden="true">🔊</span><b data-sfx-value>${sfx.volume()} %</b></div>
        <button type="button" class="btn btn--small" data-sfx-test>▶ Probe</button>
        ${vib}
        <p class="microcopy">Countdown, richtig/falsch, Buzzer und Tusch bei der Auflösung. Auf der Moderator-Seite standardmäßig aus, damit es am Beamer-Rechner nicht doppelt klingt.</p>
      </section>${soundboardSection(sfx.role())}`;
  }

  // v57: Soundboard (nur Moderator-Seite) – an/aus + Lautstärke; die Fernbedienung spielt immer hier am Laptop
  function soundboardSection(role) {
    const sb = window.SylasphereSoundboard;
    if (!sb || role !== 'moderator') return '';
    return `<section class="settings-section"><h3>🎛️ Soundboard</h3>
        <label class="settings-switch"><input type="checkbox" data-sb-on ${sb.enabled() ? 'checked' : ''}><span>Soundboard-Knöpfe (Applaus, Tusch …) abspielen</span></label>
        <div class="settings-slider"><span aria-hidden="true">🔈</span><input type="range" min="0" max="100" step="5" value="${sb.volume()}" data-sb-volume aria-label="Lautstärke Soundboard"><span aria-hidden="true">🔊</span><b data-sb-value>${sb.volume()} %</b></div>
        <p class="microcopy">Der Ton kommt immer aus diesem Gerät (Laptop/Beamer-Lautsprecher) – auch wenn du am Handy auf der Fernbedienung drückst. Tasten 1–8.</p>
      </section>`;
  }

  function motionNote() {
    const setting = Themes()?.motionSetting?.() || '';
    const base = 'Hintergrund steht still, Übergänge werden zu einer kurzen Überblendung, kein Konfetti.';
    return setting ? `${base} Eigene Wahl für dieses Gerät.` : `${base} Folgt gerade der Systemeinstellung des Geräts.`;
  }

  function open() {
    const themes = Themes()?.list() || [];
    const media = Media();
    const backdrop = document.createElement('div');
    backdrop.className = 'preview-backdrop settings-backdrop';
    const box = document.createElement('div');
    box.className = 'panel settings-modal';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Einstellungen');
    const device = Themes()?.deviceTheme?.() || '';
    const fixed = Themes()?.fixedTheme?.() || null; // v54: festes Show-Design des laufenden Quiz
    const dis = fixed ? ' disabled aria-disabled="true"' : '';
    box.innerHTML = `
      <div class="media-modal-head"><div><span class="eyebrow">⚙️ Nur dieses Gerät</span><h2>Einstellungen</h2></div><button type="button" class="icon-btn" data-close title="Schließen">✕</button></div>
      <section class="settings-section"><h3>🎨 Design</h3>
        <div class="settings-themes${fixed ? ' is-locked' : ''}" role="radiogroup"${fixed ? ' aria-disabled="true"' : ''}>
          <button type="button" class="theme-option settings-auto${device ? '' : ' is-selected'}" data-theme-choice="" role="radio" aria-checked="${!device}"${dis}><span class="theme-swatch settings-auto-swatch">Quiz</span><strong>Wie im Quiz</strong></button>
          ${themes.map(t => `<button type="button" class="theme-option${device === t.id ? ' is-selected' : ''}" data-theme-choice="${esc(t.id)}" role="radio" aria-checked="${device === t.id}"${dis} title="${esc(t.description)}"><span class="theme-swatch" style="background:${esc(t.swatch[0])}">${t.swatch.slice(1).map(c => `<i style="background:${esc(c)}"></i>`).join('')}</span><strong>${esc(t.name)}</strong></button>`).join('')}
        </div>
        ${fixed ? `<p class="notice settings-fixed" data-theme-fixed>🔒 Dieses Quiz läuft im Design „${esc(fixed.name)}“ – das Design ist vom Moderator festgelegt.${device ? ' Deine eigene Wahl gilt wieder bei Quizzen ohne festes Design.' : ''}</p>` : '<p class="microcopy">„Wie im Quiz“ übernimmt das Design, das der Moderator gewählt hat.</p>'}
      </section>
      <section class="settings-section"><h3>🎞️ Animationen</h3>
        <label class="settings-switch"><input type="checkbox" data-motion-toggle ${Themes()?.reducedMotion?.() ? 'checked' : ''}><span>Animationen reduzieren</span></label>
        <p class="microcopy" data-motion-note>${motionNote()}</p>
        <button type="button" class="link-btn" data-motion-system ${Themes()?.motionSetting?.() ? '' : 'hidden'}>Wie die Systemeinstellung</button>
      </section>
      <section class="settings-section"><h3>🎵 Musik</h3>
        ${media ? `<label class="settings-switch"><input type="checkbox" data-music-on ${media.enabled() ? 'checked' : ''}><span>Musik auf diesem Gerät abspielen</span></label>
        <div class="settings-slider"><span aria-hidden="true">🔈</span><input type="range" min="0" max="100" step="5" value="${media.volume()}" data-music-volume aria-label="Musik-Lautstärke"><span aria-hidden="true">🔊</span><b data-music-value>${media.volume()} %</b></div>
        <button type="button" class="btn btn--small" data-music-test>▶ Probehören</button>
        <p class="microcopy">Gilt für Song-Enthüllung und Audio-Fragen. Tipp für Streams: Auf dem Moderator-Rechner ausschalten, wenn der Ton schon über den Beamer läuft.</p>` : '<p class="microcopy">Auf dieser Seite wird keine Musik abgespielt.</p>'}
      </section>
      ${sfxSection()}
      <section class="settings-section"><h3>😀 Emoji-Reaktionen</h3>
        <label class="settings-switch"><input type="checkbox" data-reactions ${reactionsOn() ? 'checked' : ''}><span>${roleOf() === 'player' ? 'Reaktions-Leiste unter der Frage zeigen' : 'Reaktionen der Spieler auf dem Bildschirm zeigen'}</span></label>
      </section>`;
    backdrop.append(box);
    document.body.append(backdrop);
    const $ = sel => box.querySelector(sel);
    const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = event => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    $('[data-close]').addEventListener('click', close);
    backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); });

    box.querySelectorAll('[data-theme-choice]').forEach(b => b.addEventListener('click', () => {
      if (Themes()?.fixedTheme?.()) return; // v54: festes Design – Auswahl gesperrt
      box.querySelectorAll('[data-theme-choice]').forEach(x => { x.classList.toggle('is-selected', x === b); x.setAttribute('aria-checked', String(x === b)); });
      Themes()?.setDeviceTheme(b.dataset.themeChoice);
    }));
    if (media) {
      $('[data-music-on]').addEventListener('change', e => media.setEnabled(e.target.checked));
      $('[data-music-volume]').addEventListener('input', e => { const v = media.setVolume(e.target.value); $('[data-music-value]').textContent = `${v} %`; });
      $('[data-music-test]').addEventListener('click', async () => {
        await media.unlock();
        if (!media.enabled()) { media.setEnabled(true); $('[data-music-on]').checked = true; }
        const ok = await media.play('./assets/demo-tone.mp3', { offset: 0, duration: 1.2, fade: 0.3, volume: 1 });
        if (!ok) App()?.toast('Ton konnte nicht abgespielt werden.', 'error');
      });
    }
    const sfx = Sfx();
    if (sfx) {
      $('[data-sfx-on]')?.addEventListener('change', e => sfx.setEnabled(e.target.checked));
      $('[data-sb-on]')?.addEventListener('change', e => window.SylasphereSoundboard?.setEnabled(e.target.checked)); // v57
      $('[data-sb-volume]')?.addEventListener('input', e => { const n = window.SylasphereSoundboard?.setVolume(e.target.value); const b = $('[data-sb-value]'); if (b) b.textContent = `${n} %`; });
      $('[data-sfx-volume]')?.addEventListener('input', e => { const v = sfx.setVolume(e.target.value); $('[data-sfx-value]').textContent = `${v} %`; });
      $('[data-sfx-volume]')?.addEventListener('change', () => sfx.play('correct'));
      $('[data-sfx-test]')?.addEventListener('click', () => { if (!sfx.enabled()) { sfx.setEnabled(true); $('[data-sfx-on]').checked = true; } setTimeout(() => sfx.play('reveal'), 60); });
      $('[data-vibrate]')?.addEventListener('change', e => { sfx.setVibration(e.target.checked); if (e.target.checked) sfx.vibrate('turn'); });
    }
    $('[data-reactions]')?.addEventListener('change', e => setReactions(e.target.checked));
    const syncMotion = () => { $('[data-motion-toggle]').checked = Boolean(Themes()?.reducedMotion()); $('[data-motion-note]').textContent = motionNote(); $('[data-motion-system]').hidden = !Themes()?.motionSetting(); };
    $('[data-motion-toggle]')?.addEventListener('change', e => { Themes()?.setMotion(e.target.checked ? 'reduced' : 'full'); syncMotion(); });
    $('[data-motion-system]')?.addEventListener('click', () => { Themes()?.setMotion(''); syncMotion(); });
    setTimeout(() => $('[data-close]').focus(), 30);
  }

  function mount() {
    const header = document.querySelector('.app-header');
    if (!header || header.querySelector('.settings-btn') || document.body.dataset.settings === 'off') return;
    let actions = header.querySelector('.top-actions');
    if (!actions) { actions = document.createElement('div'); actions.className = 'top-actions'; header.append(actions); }
    actions.prepend(button());
  }
  document.addEventListener('DOMContentLoaded', mount);

  window.SylasphereSettings = { open, mount, reactionsOn, setReactions };
})();
