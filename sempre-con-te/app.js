(function () {
  "use strict";
  var C = window.SCT;
  var MODELLI = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model/";
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Persone registrate (solo su questo dispositivo) ----------
  function leggiPersone() {
    try { return JSON.parse(localStorage.getItem("sct_persone") || "[]"); } catch (e) { return []; }
  }
  function salvaPersone(p) {
    try { localStorage.setItem("sct_persone", JSON.stringify(p)); } catch (e) {}
  }
  var persone = leggiPersone();
  var persona = null;

  function slug(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, ""); }
  function salutoDi(p) { return p.saluto || C.salutoGenerico.replace("{nome}", p.nome); }

  // ---------- Voce ----------
  var audioCorrente = null;
  function ferma() {
    if (audioCorrente) { audioCorrente.pause(); audioCorrente = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
  function suonaFile(url) {
    return new Promise(function (ok, no) {
      var a = new Audio(url);
      audioCorrente = a;
      a.onended = function () { ok(true); };
      a.onerror = function () { no(new Error("audio non trovato")); };
      a.play().catch(no);
    });
  }
  function parlaSintetica(testo) {
    return new Promise(function (ok) {
      if (!window.speechSynthesis) return ok(false);
      var u = new SpeechSynthesisUtterance(testo.replace(/\s+/g, " "));
      u.lang = "it-IT"; u.rate = 0.95;
      var v = speechSynthesis.getVoices().filter(function (x) { return /^it/i.test(x.lang); });
      if (v.length) u.voice = v[0];
      u.onend = function () { ok(true); };
      u.onerror = function () { ok(false); };
      speechSynthesis.speak(u);
    });
  }
  async function parla(testo, fileAudio) {
    ferma();
    // 1) la tua registrazione, se c'è
    if (fileAudio) {
      try { await suonaFile(fileAudio); return; } catch (e) {}
    }
    // 2) la tua voce clonata, se hai configurato il servizio
    if (C.vocePersonaleUrl) {
      try {
        var r = await fetch(C.vocePersonaleUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ testo: testo }) });
        if (r.ok) {
          var url = URL.createObjectURL(await r.blob());
          await suonaFile(url); return;
        }
      } catch (e) {}
    }
    // 3) voce italiana del dispositivo
    await parlaSintetica(testo);
  }

  // ---------- Chat ----------
  function aggiungi(chi, testo, nota) {
    var d = document.createElement("div");
    d.className = "m " + chi;
    d.textContent = testo;
    if (nota) { var s = document.createElement("small"); s.textContent = nota; d.appendChild(s); }
    $("chat").appendChild(d);
    $("chat").scrollTop = $("chat").scrollHeight;
  }

  // ---------- Conoscenza: ricerca nei testi del sito ----------
  var STOP = new Set("il lo la gli le uno una del dello della dei degli delle con per tra fra che chi cui non sono hai mio mia tuo tua suo sua questo questa quello quella sito come cosa quale quali quanto dove quando perche parli parla puoi dimmi dammi vorrei sapere hanno essere anche molto ancora tutto tutti nel nella sul sulla dal dalla alla alle agli".split(" "));
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " "); }
  function toks(s) { return norm(s).split(/\s+/).filter(function (w) { return w.length > 2 && !STOP.has(w); }).map(function (w) { return w.slice(0, 6); }); }

  var base = [], df = {};
  function indicizza(voci) {
    base = voci.map(function (v) {
      var tf = {};
      toks((v.titolo + " ") .repeat(3) + v.testo).forEach(function (t) { tf[t] = (tf[t] || 0) + 1; });
      Object.keys(tf).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
      return { v: v, tf: tf };
    });
  }
  function cerca(domanda, n) {
    var q = toks(domanda), N = base.length || 1;
    return base.map(function (d) {
      var s = 0, hit = 0;
      q.forEach(function (t) {
        if (d.tf[t]) { hit++; s += (1 + Math.log(d.tf[t])) * Math.log(1 + N / df[t]); }
      });
      return { v: d.v, s: s, hit: hit };
    }).filter(function (x) { return x.hit > 0 && x.s >= 1.2; })
      .sort(function (a, b) { return b.s - a.s; }).slice(0, n || 3);
  }
  function estratto(t) {
    var fr = t.split(/(?<=[.!?])\s+/);
    var out = "";
    for (var i = 0; i < fr.length && out.length < 330; i++) out += (out ? " " : "") + fr[i];
    return out;
  }
  async function rispondi(domanda) {
    var trovati = cerca(domanda, 3);
    if (!trovati.length) {
      return { testo: "Questo sul mio sito non l'ho trovato, e preferisco non inventare. Se vuoi, scrivimi a " + C.emailContatto + " e ne parliamo.", audio: null, fonte: null };
    }
    if (C.rispostaUrl) {
      try {
        var r = await fetch(C.rispostaUrl, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ domanda: domanda, persona: persona && persona.nome, passaggi: trovati.map(function (x) { return x.v; }) }) });
        if (r.ok) { var j = await r.json(); if (j.risposta) return { testo: j.risposta, audio: null, fonte: trovati[0].v }; }
      } catch (e) {}
    }
    var b = trovati[0].v;
    return { testo: estratto(b.testo), audio: b.audio ? (b.audio.indexOf("/") < 0 ? C.cartellaVoce + b.audio : b.audio) : null, fonte: b };
  }
  async function conversa(domanda) {
    domanda = domanda.trim();
    if (!domanda) return;
    aggiungi("io", domanda);
    var r = await rispondi(domanda);
    aggiungi("lui", r.testo, r.fonte ? "Ne parlo nella sezione " + r.fonte.sezione : null);
    await parla(r.testo, r.audio);
  }

  // ---------- Riconoscimento del volto ----------
  var video = $("video"), stato = $("stato");
  var opzioni;
  async function avviaCamera() {
    var s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false });
    video.srcObject = s;
    await new Promise(function (ok) { video.onloadedmetadata = ok; });
    await video.play();
  }
  async function caricaModelli() {
    stato.textContent = "Carico il riconoscimento del volto…";
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODELLI),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODELLI),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODELLI)
    ]);
    opzioni = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
  }
  async function descrittore() {
    var r = await faceapi.detectSingleFace(video, opzioni).withFaceLandmarks().withFaceDescriptor();
    return r ? r.descriptor : null;
  }
  function chiEQuesto(d) {
    var migliore = null, dist = 9;
    persone.forEach(function (p) {
      p.volti.forEach(function (v) {
        var x = faceapi.euclideanDistance(d, new Float32Array(v));
        if (x < dist) { dist = x; migliore = p; }
      });
    });
    return dist <= C.sogliaVolto ? migliore : null;
  }
  function attendi(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  async function riconosci() {
    stato.textContent = "Guardo chi c'è…";
    var inizio = Date.now(), ultimo = null, conferme = 0;
    while (Date.now() - inizio < C.attesaRiconoscimento * 1000) {
      if (persone.length) {
        var d = await descrittore();
        var p = d && chiEQuesto(d);
        if (p) {
          if (ultimo && ultimo.nome === p.nome) conferme++; else { ultimo = p; conferme = 1; }
          if (conferme >= 3) return p;
        } else { conferme = 0; ultimo = null; }
      }
      await attendi(450);
    }
    return null;
  }
  function mostraScelte() {
    var box = $("scelte"); box.innerHTML = "";
    persone.forEach(function (p) {
      var b = document.createElement("button"); b.className = "sec"; b.textContent = p.nome;
      b.onclick = function () { $("chiSei").classList.add("nascosto"); inizia(p); };
      box.appendChild(b);
    });
    var altro = document.createElement("button"); altro.className = "sec"; altro.textContent = "Un ospite";
    altro.onclick = function () { $("chiSei").classList.add("nascosto"); inizia({ nome: "amico", saluto: "Ciao, piacere di conoscerti! Cosa ti piacerebbe sapere?", volti: [] }); };
    box.appendChild(altro);
    $("chiSei").classList.remove("nascosto");
  }

  async function inizia(p) {
    persona = p;
    stato.textContent = "Ciao " + p.nome + "!";
    $("dialogo").classList.remove("nascosto");
    if (opzioni) $("gestione").classList.remove("nascosto");   // senza fotocamera non si possono registrare volti
    var frase = salutoDi(p);
    aggiungi("lui", frase);
    await parla(frase, C.cartellaVoce + "saluto-" + slug(p.nome) + ".mp3");
  }

  // ---------- Registrazione nuove persone ----------
  function disegnaElenco() {
    var box = $("elenco"); box.innerHTML = "";
    persone.forEach(function (p, i) {
      var b = document.createElement("button"); b.className = "sec"; b.textContent = "Togli " + p.nome;
      b.onclick = function () { persone.splice(i, 1); salvaPersone(persone); disegnaElenco(); };
      box.appendChild(b);
    });
  }
  async function registra() {
    var nome = $("nuovoNome").value.trim();
    if (!nome) { stato.textContent = "Scrivi prima il nome."; return; }
    stato.textContent = "Guarda la fotocamera, non muoverti…";
    var volti = [], tent = 0;
    while (volti.length < 5 && tent < 40) {
      tent++;
      var d = await descrittore();
      if (d) volti.push(Array.from(d));
      await attendi(350);
    }
    if (volti.length < 3) { stato.textContent = "Non ti vedo bene: avvicinati e riprova con più luce."; return; }
    persone = persone.filter(function (p) { return p.nome.toLowerCase() !== nome.toLowerCase(); });
    persone.push({ nome: nome, saluto: $("nuovoSaluto").value.trim(), volti: volti });
    salvaPersone(persone); disegnaElenco();
    $("nuovoNome").value = ""; $("nuovoSaluto").value = "";
    stato.textContent = "Registrato: " + nome + ".";
  }

  // ---------- Microfono (dove il browser lo permette) ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function ascolta() {
    if (!SR) { aggiungi("lui", "Su questo dispositivo il microfono non è disponibile: scrivimi la domanda."); return; }
    ferma();
    var r = new SR(); r.lang = "it-IT"; r.interimResults = false;
    $("btnMic").textContent = "…";
    r.onresult = function (e) { conversa(e.results[0][0].transcript); };
    r.onend = function () { $("btnMic").textContent = "🎤"; };
    r.onerror = function () { $("btnMic").textContent = "🎤"; };
    r.start();
  }

  // ---------- Avvio ----------
  $("btnInizia").onclick = async function () {
    $("avvio").classList.add("nascosto");
    $("scena").classList.remove("nascosto");
    // sblocca l'audio con un gesto dell'utente
    if (window.speechSynthesis) { speechSynthesis.getVoices(); }
    try {
      var risp = await fetch("knowledge.json"); indicizza(await risp.json());
    } catch (e) { stato.textContent = "Non riesco a leggere knowledge.json."; return; }
    try {
      await avviaCamera();
      await caricaModelli();
    } catch (e) {
      stato.textContent = "Fotocamera non disponibile: scegli chi sei.";
      $("gestione").classList.add("nascosto");
      mostraScelte(); return;
    }
    disegnaElenco();
    $("gestione").classList.remove("nascosto");
    var p = await riconosci();
    if (p) inizia(p); else mostraScelte();
  };
  $("btnRegistra").onclick = registra;
  $("btnMic").onclick = ascolta;
  $("form").onsubmit = function (e) {
    e.preventDefault();
    var t = $("domanda").value; $("domanda").value = "";
    conversa(t);
  };
})();
