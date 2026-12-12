/* Reazioni agli scritti: pollice su / giù e commenti moderati.
   I dati stanno in un foglio Google ("Reazioni sito") gestito da uno script Apps Script. */
(function () {
  'use strict';
  var URL = 'https://script.google.com/macros/s/AKfycbzxrWJl5naLGrMvHayk1pPX8ZZpmAa5SYk7fqg-FeBO7_JD5W_PHkKM4cd35UlcDAQ/exec';
  var main = document.querySelector('main');
  if (!main || main.querySelector('.cards') || !window.fetch) return;
  var pagina = (location.pathname.split('/').pop() || '').toLowerCase();
  if (!/^[a-z0-9][a-z0-9\-]*\.html$/.test(pagina)) return;
  if (pagina === 'index.html' || pagina === 'contatti.html' || pagina === 'viaggi.html' || pagina === 'cerca.html') return;

  // ---- stile
  var css = document.createElement('style');
  css.textContent =
    '.reaz{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:.2rem 0 1.2rem;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.reaz button,.reaz a{display:inline-flex;align-items:center;gap:.35rem;font:inherit;font-size:.95rem;padding:.3rem .8rem;border:1px solid var(--line,#ddd);border-radius:999px;background:#fff;color:#333;cursor:pointer;text-decoration:none}' +
    '.reaz button:hover,.reaz a:hover{border-color:var(--accent,#2f6b4f)}' +
    '.reaz button[aria-pressed="true"]{background:#e8f3ec;border-color:var(--accent,#2f6b4f);color:var(--accent-dark,#1f4d38);font-weight:600}' +
    '.commenti{margin-top:2rem;padding-top:1.2rem;border-top:1px solid var(--line,#ddd)}' +
    '.commenti .c1{padding:.7rem .9rem;border:1px solid var(--line,#ddd);border-radius:10px;margin:.6rem 0;background:#fff}' +
    '.commenti .c1 b{color:var(--accent-dark,#1f4d38)} .commenti .c1 small{color:#777;margin-left:.4rem}' +
    '.commenti .c1 p{margin:.35rem 0 0;white-space:pre-wrap}' +
    '.commenti form{display:grid;gap:.5rem;margin-top:1rem;max-width:40rem}' +
    '.commenti input,.commenti textarea{font:inherit;padding:.5rem .6rem;border:1px solid var(--line,#ccc);border-radius:8px;width:100%;box-sizing:border-box}' +
    '.commenti textarea{min-height:6rem;resize:vertical}' +
    '.commenti .trappola{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}' +
    '.commenti .msg{font-size:.9rem;color:var(--accent-dark,#1f4d38)}';
  document.head.appendChild(css);

  // ---- barra dei pulsanti, sotto la data
  var bar = document.createElement('div');
  bar.className = 'reaz';
  bar.innerHTML =
    '<button type="button" data-v="su" aria-pressed="false" title="Mi piace">👍 <span>0</span></button>' +
    '<button type="button" data-v="giu" aria-pressed="false" title="Non mi piace">👎 <span>0</span></button>' +
    '<a href="#commenti" title="Commenti">💬 <span>0</span></a>';
  var meta = main.querySelector('.voce-meta');
  var sez = main.querySelector('section') || main;
  if (meta) meta.insertAdjacentElement('afterend', bar);
  else sez.insertBefore(bar, sez.firstChild);

  // ---- sezione commenti, in fondo allo scritto
  var box = document.createElement('div');
  box.className = 'commenti';
  box.id = 'commenti';
  box.innerHTML =
    '<h3>Commenti</h3><div class="lista"><p class="note">Nessun commento, per ora.</p></div>' +
    '<form><label>Il tuo nome (facoltativo)<input name="nome" maxlength="40" autocomplete="name"></label>' +
    '<label>Il tuo commento<textarea name="testo" maxlength="1000" required></textarea></label>' +
    '<label class="trappola" aria-hidden="true">Sito<input name="sito" tabindex="-1" autocomplete="off"></label>' +
    '<div><button class="btn" type="submit">Invia il commento</button></div>' +
    '<p class="note">I commenti vengono pubblicati dopo una mia verifica. Non viene salvato nessun dato oltre al nome e al testo che scrivi.</p>' +
    '<p class="msg" role="status"></p></form>';
  var ultimi = sez.querySelectorAll(':scope > p.note');
  var torna = ultimi.length ? ultimi[ultimi.length - 1] : null;
  if (torna && /Torna a/.test(torna.textContent)) sez.insertBefore(box, torna);
  else sez.appendChild(box);

  var chiave = 'reaz:' + pagina;
  function mioVoto() { try { return localStorage.getItem(chiave) || ''; } catch (e) { return ''; } }
  function salvaVoto(v) { try { if (v) localStorage.setItem(chiave, v); else localStorage.removeItem(chiave); } catch (e) {} }
  function mostra(d) {
    if (typeof d.su === 'number') bar.querySelector('[data-v="su"] span').textContent = d.su;
    if (typeof d.giu === 'number') bar.querySelector('[data-v="giu"] span').textContent = d.giu;
    var mv = mioVoto();
    bar.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === mv ? 'true' : 'false'); });
  }
  function mostraCommenti(lista) {
    bar.querySelector('a span').textContent = lista.length;
    if (!lista.length) return;
    var cont = box.querySelector('.lista');
    cont.textContent = '';
    lista.forEach(function (c) {
      var d = document.createElement('div'); d.className = 'c1';
      var n = document.createElement('b'); n.textContent = c.nome || 'Anonimo';
      var s = document.createElement('small'); s.textContent = c.data || '';
      var p = document.createElement('p'); p.textContent = c.testo;
      d.appendChild(n); d.appendChild(s); d.appendChild(p); cont.appendChild(d);
    });
  }
  function invia(o) {
    return fetch(URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o) })
      .then(function (r) { return r.json(); });
  }

  fetch(URL + '?pagina=' + encodeURIComponent(pagina))
    .then(function (r) { return r.json(); })
    .then(function (d) { if (!d.errore) { mostra(d); mostraCommenti(d.commenti || []); } })
    .catch(function () { mostra({}); });

  var occupato = false;
  bar.querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (occupato) return;
      var v = b.getAttribute('data-v'), prima = mioVoto(), nuovo = prima === v ? '' : v;
      occupato = true;
      salvaVoto(nuovo); mostra({});
      invia({ azione: 'voto', pagina: pagina, voto: nuovo, prima: prima })
        .then(function (d) { if (!d.errore) mostra(d); else salvaVoto(prima); })
        .catch(function () { salvaVoto(prima); mostra({}); })
        .then(function () { occupato = false; });
    });
  });

  var form = box.querySelector('form'), msg = box.querySelector('.msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bt = form.querySelector('button'); bt.disabled = true; msg.textContent = 'Invio in corso…';
    invia({ azione: 'commento', pagina: pagina, nome: form.nome.value, testo: form.testo.value, sito: form.sito.value })
      .then(function (d) {
        if (d.errore) { msg.textContent = 'Non è stato possibile inviare il commento.'; return; }
        form.reset();
        msg.textContent = 'Grazie! Il commento comparirà dopo la verifica.';
      })
      .catch(function () { msg.textContent = 'Non è stato possibile inviare il commento, riprova più tardi.'; })
      .then(function () { bt.disabled = false; });
  });
})();
