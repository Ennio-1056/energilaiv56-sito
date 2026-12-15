/* Il collegamento all'app è cifrato: senza la password non è leggibile nemmeno nel codice di questa pagina. */
(function () {
  'use strict';
  var APP = /*APP*/{"taichi":{"nome":"Tai Chi","s":"S0NwUwzUK7luOIacQx9NUQ==","i":"ygNSWg18JPn+EqyL","d":"lPbFfmd64i9Pn2WPi3Y6MpLWRoJPpl3lvRoCc9AEes77wNCe9Y3+rv0GJSfAWDcJ2al87QhlqGciQRImyGyoNGPE/YZ+lfCC7lz+4yaMYynhQD25BI2JZ64UhgRWkyXXgRvaynW/iPgwWk2zfRN9z4PUaQ8MwR1NMMPs2SZrP5SOlw=="},"audiolibri":{"nome":"Audiolibri","s":"d1gWgEaaZrArel/Xxu+pgA==","i":"bgstnkUjEBN8FZvv","d":"VBZbwHrFMjlUPhK4HrNyD/ssHahS5YMfnu+OFaV1iuG06rZFYj/HhHhOKdLHOFq9QdqTOgNBuC59hlC/9VymMMpvNEkwyrR0qwBGS7jSDbl+js0CHmQtlyI/per9hY5gIboQ/3m9qzF2STXTdDOK/N0F1xeEKgLYmbnsVuNTb5Q="}}/*APP*/;
  var k = new URLSearchParams(location.search).get('app');
  var app = Object.prototype.hasOwnProperty.call(APP, k) ? APP[k] : null;
  var $ = function (id) { return document.getElementById(id); };
  if (!app) { $('ris-form').hidden = true; $('ris-testo').textContent = 'Scegli un’applicazione dalla pagina App.'; return; }
  $('ris-titolo').textContent = app.nome;
  document.title = app.nome + ' · Energilaiv56';
  function b(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  $('ris-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var esito = $('ris-esito'), bt = $('ris-form').querySelector('button');
    if (!window.crypto || !crypto.subtle) { esito.textContent = 'Apri questa pagina dal sito, con indirizzo https.'; return; }
    bt.disabled = true; esito.textContent = 'Un momento…';
    try {
      var m = await crypto.subtle.importKey('raw', new TextEncoder().encode($('ris-psw').value.trim()), 'PBKDF2', false, ['deriveKey']);
      var c = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b(app.s), iterations: 600000 }, m, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      var url = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(app.i) }, c, b(app.d)));
      esito.textContent = 'Password corretta, apro l’applicazione…';
      location.href = url;
    } catch (e) { esito.textContent = 'Password errata.'; bt.disabled = false; $('ris-psw').select(); }
  });
})();
