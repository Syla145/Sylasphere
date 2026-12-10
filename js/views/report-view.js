(function () {
  'use strict';

  /*
   * Spielbericht-Seite (v46): bericht.html?id=<id> (gespeichert in „Meine Spiele“, mit Konto)
   * oder bericht.html?room=<Code> (Bericht des gerade beendeten Spiels aus diesem Browser – auch lokal).
   * CSV für Excel und druckbare Ansicht (Browser → „Als PDF speichern“).
   */
  const App = window.SchmobinApp;
  const R = () => window.SylasphereReport;
  const Store = () => window.SylasphereReports;
  const $ = id => document.getElementById(id);
  let report = null;

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    await window.SylasphereTypes?.ready;
    $('report-csv').addEventListener('click', downloadCsv);
    $('report-print').addEventListener('click', () => window.print());
    const id = App.getParam('id');
    const room = String(App.getParam('room') || '').toUpperCase();
    try {
      if (room) {
        report = Store().readLocal(room);
        if (!report) throw new Error('Für diesen Raum liegt in diesem Browser kein Spielbericht vor. Gespeicherte Berichte findest du in der Bibliothek unter „📄 Meine Spiele“.');
      } else if (id) {
        try { await window.SylasphereAccount?.init(); } catch (_) {}
        for (let i = 0; i < 50 && !Store().available(); i++) await new Promise(r => setTimeout(r, 100)); // Anmeldung abwarten
        if (!Store().available()) throw new Error('Bitte mit deinem Moderator-Konto anmelden, um gespeicherte Spielberichte zu sehen.');
        report = await Store().load(id);
      } else throw new Error('Kein Spielbericht ausgewählt. Gespeicherte Berichte findest du in der Bibliothek unter „📄 Meine Spiele“.');
      show();
    } catch (error) {
      $('report-box').innerHTML = `<div class="notice notice--warning">${App.escapeHTML(window.SylasphereAccount?.errorText?.(error) || error.message)}</div>`;
    }
    try { $('account-slot')?.replaceWith(window.SylasphereAccountUI.headerButton({})); } catch (_) {}
  }

  function show() {
    $('report-box').innerHTML = R().html(report);
    document.title = `Spielbericht · ${report.title} · Sylasphere`;
    $('report-csv').disabled = false; $('report-print').disabled = false;
    $('report-status').textContent = App.getParam('id') ? '☁️ Gespeichert in „Meine Spiele“' : report.mode === 'online' ? '' : '💻 Lokales Spiel – nur in diesem Browser';
  }

  function downloadCsv() {
    if (!report) return;
    const blob = new Blob([R().csv(report)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    const date = new Date(report.at).toISOString().slice(0, 10);
    a.href = URL.createObjectURL(blob);
    a.download = `Spielbericht ${report.title.replace(/[\\/:*?"<>|]/g, '')} ${date}.csv`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
})();
