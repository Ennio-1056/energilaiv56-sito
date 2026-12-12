/* Ricerca nel sito: legge le pagine seguendo i link a partire dalla Home,
   le tiene in memoria per la visita e cerca le parole nel titolo e nel testo. Nessun servizio esterno. */
(function () {
  'use strict';
  var form = document.getElementById('cerca-form');
  var campo = document.getElementById('cerca-campo');
  var stato = document.getElementById('cerca-stato');
  var lista = document.getElementById('cerca-risultati');
  if (!form || !campo || !window.fetch || !window.DOMParser) return;
  if (location.protocol === 'file:') {
    stato.textContent = 'La ricerca funziona sul sito o nell’anteprima (http://localhost:8080), non aprendo i file dal disco.';
    form.querySelector('button').disabled = true;
    return;
  }

  var CHIAVE = 'cerca-indice-v2';
  var indice = null, inCorso = null;

  function norm(t) {
    return (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[’‘`]/g, "'");
  }
  function esc(t) {
    return t.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function nomePagina(href) {
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return null;
      var p = u.pathname.split('/').pop();
      if (!/^[a-z0-9][a-z0-9\-]*\.html$/i.test(p)) return null;
      if (u.pathname.replace(/[^/]*$/, '') !== location.pathname.replace(/[^/]*$/, '')) return null;
      return p.toLowerCase();
    } catch (e) { return null; }
  }

  function scarica(nome, tentativi) {
    return fetch(nome, { cache: 'no-cache' }).then(function (r) {
      if (r.ok) return r.text();
      if (r.status === 404) return '';
      throw new Error(r.status);
    }).catch(function (e) {
      if (tentativi > 0) return new Promise(function (ok) { setTimeout(ok, 400); }).then(function () { return scarica(nome, tentativi - 1); });
      throw e;
    });
  }

  var errori = 0;
  function leggiPagina(nome) {
    return scarica(nome, 3).then(function (html) {
      if (!html) return null;
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var link = [];
      Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
        var n = nomePagina(a.getAttribute('href'));
        if (n) link.push(n);
      });
      var main = doc.querySelector('main') || doc.body;
      Array.prototype.forEach.call(main.querySelectorAll('script, style, nav, .note, form'), function (el) { el.remove(); });
      var h = main.querySelector('h1, h2');
      var titolo = (h ? h.textContent : (doc.title || nome).replace(/\s*·\s*Energilaiv56\s*$/, '')).trim();
      var etichetta = main.querySelector('.voce-meta .etichetta');
      var testo = (main.textContent || '').replace(/\s+/g, ' ').trim();
      return { p: nome, t: titolo, e: etichetta ? etichetta.textContent.trim() : '', x: testo, l: link };
    }).catch(function () { errori++; return null; });
  }

  function costruisci() {
    if (indice) return Promise.resolve(indice);
    if (inCorso) return inCorso;
    try {
      var salvato = sessionStorage.getItem(CHIAVE);
      if (salvato) { indice = JSON.parse(salvato); return Promise.resolve(indice); }
    } catch (e) {}
    var visti = { 'index.html': true }, coda = ['index.html'], pagine = [], attivi = 0;
    inCorso = new Promise(function (fine) {
      function avanti() {
        while (attivi < 6 && coda.length) {
          var nome = coda.shift();
          attivi++;
          leggiPagina(nome).then(function (pg) {
            attivi--;
            if (pg) {
              if (pg.p !== 'cerca.html') pagine.push({ p: pg.p, t: pg.t, e: pg.e, x: pg.x });
              pg.l.forEach(function (n) { if (!visti[n]) { visti[n] = true; coda.push(n); } });
            }
            stato.textContent = 'Sto leggendo il sito… ' + pagine.length + ' pagine';
            if (!coda.length && !attivi) fine(pagine); else avanti();
          });
        }
      }
      avanti();
    }).then(function (pagine) {
      indice = pagine;
      if (!errori) { try { sessionStorage.setItem(CHIAVE, JSON.stringify(pagine)); } catch (e) {} }
      else { indice = null; inCorso = null; }   // indice incompleto: alla prossima ricerca si rilegge
      return pagine;
    });
    return inCorso;
  }

  function estratto(testo, parole) {
    var n = norm(testo), pos = -1;
    parole.forEach(function (w) { var i = n.indexOf(w); if (i >= 0 && (pos < 0 || i < pos)) pos = i; });
    var inizio = Math.max(0, pos - 80), fine = Math.min(testo.length, inizio + 220);
    var pezzo = testo.slice(inizio, fine);
    var out = esc(pezzo), nPezzo = norm(pezzo);
    // evidenzia le parole (sul testo originale, usando le posizioni del testo normalizzato)
    var segni = [];
    parole.forEach(function (w) {
      var i = 0;
      while ((i = nPezzo.indexOf(w, i)) >= 0) { segni.push([i, i + w.length]); i += w.length; }
    });
    if (segni.length) {
      segni.sort(function (a, b) { return a[0] - b[0]; });
      out = ''; var c = 0;
      segni.forEach(function (s) {
        if (s[0] < c) return;
        out += esc(pezzo.slice(c, s[0])) + '<mark>' + esc(pezzo.slice(s[0], s[1])) + '</mark>';
        c = s[1];
      });
      out += esc(pezzo.slice(c));
    }
    return (inizio > 0 ? '… ' : '') + out + (fine < testo.length ? ' …' : '');
  }

  function cerca(q) {
    var parole = norm(q).split(/[^a-z0-9']+/).filter(function (w) { return w.length > 1; });
    lista.innerHTML = '';
    if (!parole.length) { stato.textContent = 'Scrivi almeno una parola di due lettere.'; return; }
    stato.textContent = 'Sto leggendo il sito…';
    costruisci().then(function (pagine) {
      var trovate = [];
      pagine.forEach(function (pg) {
        var t = norm(pg.t), x = norm(pg.x), punti = 0;
        for (var i = 0; i < parole.length; i++) {
          var w = parole[i];
          if (t.indexOf(w) >= 0) punti += 10;
          else if (x.indexOf(w) < 0) return;
          punti += Math.min(5, x.split(w).length - 1);
        }
        trovate.push({ pg: pg, punti: punti });
      });
      trovate.sort(function (a, b) { return b.punti - a.punti; });
      stato.textContent = trovate.length
        ? (trovate.length === 1 ? '1 pagina trovata' : trovate.length + ' pagine trovate') + ' per «' + q + '».'
        : 'Nessuna pagina trovata per «' + q + '». Prova con un’altra parola.';
      lista.innerHTML = trovate.slice(0, 60).map(function (r) {
        return '<li><a href="' + r.pg.p + '">' + esc(r.pg.t) + '</a>' +
          (r.pg.e ? ' <span class="etichetta spunto">' + esc(r.pg.e) + '</span>' : '') +
          '<p>' + estratto(r.pg.x, parole) + '</p></li>';
      }).join('');
    });
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var q = campo.value.trim();
    history.replaceState(null, '', q ? '?q=' + encodeURIComponent(q) : location.pathname);
    cerca(q);
  });
  var iniziale = new URLSearchParams(location.search).get('q');
  if (iniziale) { campo.value = iniziale; cerca(iniziale); }
  else costruisci().then(function (p) { stato.textContent = 'Pronto: ' + p.length + ' pagine in cui cercare.'; });
})();
