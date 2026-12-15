/* Versioni dimostrative: sostituisce il server di Google con dati finti, tenuti solo in memoria.
   Nessun dato viene letto o salvato da nessuna parte. */
(function () {
  'use strict';
  var due = function (n) { return String(n).padStart(2, '0'); };
  function adesso() { var d = new Date(); return due(d.getDate()) + '/' + due(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + due(d.getHours()) + ':' + due(d.getMinutes()); }
  var FN = {};

  // Contentometro e Dolorimetro
  var righe = 1;
  FN.salva = function () { return ++righe; };
  FN.getNonInviati = function () { return []; };
  FN.segnaInviati = function () {};

  // MemoCards (Scopa d'assi)
  FN.getAssets = function () { return window.DEMO_CARTE; };
  FN.salvaMano = function () { return true; };
  FN.salvaCsv = function () { return ''; };

  // Irrigazione
  var giorni = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica', 'Sempre'];
  var memorizzato = true, inCorso = null, ultimo = '';
  var prog = { salvato: '', righe: giorni.map(function (g, i) {
    return { ora: i === 7 ? '00:00' : '06:30', durate: i === 7 ? [1, 1, 1, 1] : [10, 15, 10, 5], attivo: i === 0 || i === 2 || i === 4 };
  }) };
  if (document.documentElement.dataset.demo === 'irrigazione') {
    FN.stato = function () {
      return { giorni: giorni, programma: prog, memorizzato: memorizzato, inCorso: !!inCorso, messaggio: inCorso || ultimo };
    };
    FN.applica = function (r) { prog = { righe: r, salvato: adesso() }; memorizzato = true; return 'Programmazione attivata ' + prog.salvato; };
    FN.annulla = function () {
      memorizzato = false; ultimo = '';
      prog = { salvato: '', righe: giorni.map(function () { return { ora: '00:00', durate: [1, 1, 1, 1], attivo: false }; }) };
      return 'Annullata ogni programmazione';
    };
    FN.manuale = function (r) {
      if (inCorso) return 'Irrigazione già in corso';
      var d = r[7].durate, n = d.findIndex(function (x) { return x > 0; });
      if (n < 0) return 'Nessuna durata impostata';
      inCorso = 'Linea ' + (n + 1) + ' ON (simulazione)';
      return inCorso;
    };
    FN.stop = function () { inCorso = null; ultimo = 'Irrigazione interrotta'; return ultimo; };
  }

  // Pranzo dei 70 anni (nomi inventati)
  if (document.documentElement.dataset.demo === 'pranzo') {
    var persone = [['Mario Rossi', 'Sì'], ['Anna Bianchi', 'Sì'], ['Luigi Verdi', 'No'], ['Carla Neri', null], ['Piero Esempio', null]]
      .map(function (p) { return { nome: p[0], risposta: p[1] }; });
    FN.stato = function () { return { conElenco: true, persone: persone }; };
    FN.salva = function (nome, risposta) {
      persone.forEach(function (p) { if (p.nome === nome) p.risposta = risposta; });
      return FN.stato();
    };
  }

  function chiamata(ok, ko) {
    return new Proxy({}, { get: function (_, nome) {
      if (nome === 'withSuccessHandler') return function (f) { return chiamata(f, ko); };
      if (nome === 'withFailureHandler') return function (f) { return chiamata(ok, f); };
      return function () {
        var a = arguments;
        setTimeout(function () {
          var r;
          try { r = FN[nome].apply(null, a); r = r === undefined ? r : JSON.parse(JSON.stringify(r)); }
          catch (e) { if (ko) ko(e); return; }
          if (ok) ok(r);
        }, 250);
      };
    } });
  }
  window.google = { script: { run: chiamata() } };

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div');
    b.style.cssText = 'background:#fff6e0;color:#5c430c;border:1px solid #ecd9a6;border-radius:8px;padding:8px 12px;margin:0 auto 14px;max-width:34rem;font:14px/1.4 system-ui,"Segoe UI",sans-serif;text-align:center;box-sizing:border-box';
    b.innerHTML = '<a href="../app.html" style="color:#1f4d35;font-weight:600">← Torna alle App</a><br>Versione dimostrativa: i dati sono inventati e nulla viene salvato.';
    document.body.insertBefore(b, document.body.firstChild);
  });
})();
