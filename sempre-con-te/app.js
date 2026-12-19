(function () {
  "use strict";
  var C = window.SCT, F = window.SCT_FRASI;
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
  var audioCorrente = null, turno = 0;
  function ferma() {
    turno++;                             // chi stava parlando sa di essere stato interrotto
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

  // ---------- Frasi e saluti privati (Foglio Google di Ennio, tramite script) ----------
  // Il codice segreto si scrive una volta per dispositivo. Frasi e audio restano solo in memoria.
  function codice() { try { return localStorage.getItem("sct_codice") || ""; } catch (e) { return ""; } }
  async function privato(dati, cod) {
    var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 30000);
    try {
      // senza intestazione JSON: gli script Google non accettano la richiesta preliminare del browser
      var r = await fetch(C.privatoUrl, { method: "POST", signal: stop.signal, body: JSON.stringify(Object.assign({ codice: cod || codice() }, dati)) });
      var j = await r.json();
      if (j.errore) throw new Error(j.errore);
      return j;
    } finally { clearTimeout(t); }
  }
  var privati = { persone: {}, risposte: [] }, inArrivo = null;
  function caricaPrivati() {
    if (!C.privatoUrl || !codice()) return;
    var chiesta = inArrivo = privato({ azione: "leggi", nomi: persone.map(function (p) { return p.nome; }) })
      .then(function (j) { if (inArrivo === chiesta) privati = j; })
      .catch(function (e) {
        console.warn("Frasi private non disponibili:", e.message);
        if (e.message === "codice") esitoCodice("Il codice non è più valido: scrivi quello nuovo.");
      });
  }
  function audioPrivato(p) {
    try {
      var b = atob(p.audio), a = new Uint8Array(b.length);
      for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
      return URL.createObjectURL(new Blob([a], { type: "audio/mpeg" }));
    } catch (e) { return null; }
  }
  // Le frasi di una persona si alternano nell'ordine del foglio, anche da un giorno all'altro
  function prossimaFrase(nome, frasi) {
    if (!frasi.length) return "";
    var chiave = "sct_frase_" + slug(nome), n = 0;
    try { n = (Number(localStorage.getItem(chiave)) || 0) % frasi.length; localStorage.setItem(chiave, n + 1); } catch (e) {}
    return frasi[n].replace("{nome}", nome);
  }
  function chiaveDomanda(s) {
    return norm(s).split(/\s+/).filter(function (w) { return w && !/^(ciao|scusa|ma|e|tu|ennio|per|favore|allora|senti)$/.test(w); }).join(" ");
  }
  function rispostaPrivata(domanda) {
    var k = chiaveDomanda(domanda), io = persona ? slug(persona.nome) : "";
    if (!k) return null;
    var adatte = privati.risposte.filter(function (x) {
      return (!x.per.length || x.per.indexOf(io) >= 0) && x.domanda.split(/[\/\n]/).some(function (d) { return chiaveDomanda(d) === k; });
    });
    var sue = adatte.filter(function (x) { return x.per.length; });     // quelle scritte proprio per questa persona vincono
    if (sue.length) adatte = sue;
    return adatte.length ? varia("foglio " + io + " " + k, adatte.map(function (x) { return x.risposta; })) : null;
  }
  function esitoCodice(t) { $("esitoCodice").textContent = t; }
  function mostraCollegamento() {
    $("campoCodice").classList.toggle("nascosto", !!codice());
    $("btnScollega").classList.toggle("nascosto", !codice());
  }
  async function collega() {
    var c = $("codice").value.trim();
    if (!c) { esitoCodice("Scrivi il codice."); return; }
    $("btnCollega").disabled = true; esitoCodice("Controllo il codice…");
    try {
      await privato({ azione: "leggi", nomi: [] }, c);
      localStorage.setItem("sct_codice", c);
      $("codice").value = ""; mostraCollegamento(); caricaPrivati();
      esitoCodice("Dispositivo collegato.");
    } catch (e) { esitoCodice(e.message === "codice" ? "Il codice non è giusto: controllalo e riprova." : "Non riesco a collegarmi: controlla internet e riprova."); }
    $("btnCollega").disabled = false;
  }
  function scollega() {
    try { localStorage.removeItem("sct_codice"); } catch (e) {}
    inArrivo = null; privati = { persone: {}, risposte: [] };
    mostraCollegamento(); esitoCodice("Dispositivo scollegato.");
  }

  // ---------- Chat ----------
  function aggiungi(chi, testo, fonti) {
    var d = document.createElement("div");
    d.className = "m " + chi;
    d.textContent = testo;
    (fonti || []).forEach(function (v, i) {
      var s = document.createElement("small");
      if (i === 0) s.textContent = v.url ? "Dalla pagina: " : "Dalla registrazione: ";
      else s.textContent = "Vedi anche: ";
      var e = document.createElement(v.url ? "a" : "span");
      e.textContent = v.pagina || v.titolo;
      if (v.url) { e.href = "../" + v.url; e.target = "_blank"; e.rel = "noopener"; e.style.color = "inherit"; }
      s.appendChild(e); d.appendChild(s);
    });
    $("chat").appendChild(d);
    $("chat").scrollTop = $("chat").scrollHeight;
  }

  // ---------- Conoscenza: ricerca nei testi del sito ----------
  var STOP = new Set(("il lo la gli le uno una del dello della dei degli delle con per tra fra che chi cui non sono hai mio mia miei tuo tua tuoi suo sua questo questa quello quella " +
    "sito come cosa cos quale quali quanto quanti quante dove quando perche parli parla parlami parlarmi puoi dimmi dammi vorrei voglio sapere sai conosci racconta raccontami spiega spiegami " +
    "pensi trovo trova trovi significa vuol dire visto vista hanno era essere anche molto ancora tutto tutti nel nella nei nelle sul sulla dal dalla alla alle agli allo stato stata fatto ciao grazie favore posso potrei com qual era eri sei dice dici chiama chiami facevate facevi facevano fate fai fare c e parliamo parlare parlato argomento piacerebbe piace interessa ascoltare sentire invece allora quindi proprio").split(" "));
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " "); }
  function toks(s) { return norm(s).split(/\s+/).filter(function (w) { return w.length > 2 && !STOP.has(w); }).map(radice); }
  // radice semplice: toglie la vocale finale (concerto/concerti) e tiene al massimo 7 lettere
  function radice(w) { return (w.length > 4 ? w.replace(/(hi|he|[aeiou])$/, "") : w).slice(0, 7); }

  var base = [], df = {}, media = 1;
  function indicizza(voci) {
    var tot = 0;
    base = voci.map(function (v) {
      var tf = {}, tit = {}, parole = toks(v.testo);
      parole.forEach(function (t) { tf[t] = (tf[t] || 0) + 1; });
      toks(v.titolo + " " + (v.chiavi || "")).forEach(function (t) { tit[t] = 1; });
      Object.keys(Object.assign({}, tf, tit)).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
      tot += parole.length;
      return { v: v, tf: tf, tit: tit, nt: toks(v.titolo).length, n: parole.length };
    });
    media = tot / (base.length || 1);
  }
  function peso(t) { return Math.log(1 + base.length / ((df[t] || 0) + 0.5)); }
  function cerca(domanda, n, soglia, vicino) {
    if (/^(ma |ciao )?(tu )?(chi sei|come ti chiami|presentati)/.test(norm(domanda).trim())) return base.slice(0, 1).map(function (d) { return { v: d.v }; });
    var q = Array.from(new Set(toks(domanda)));
    var max = q.reduce(function (s, t) { return s + peso(t); }, 0);
    if (!max) return [];
    return base.map(function (d) {
      var s = 0, coperto = 0;
      q.forEach(function (t) {
        if (!d.tf[t] && !d.tit[t]) return;
        var f = d.tf[t] || 0, p = peso(t);
        coperto += p;
        s += p * (f * 2.2 / (f + 1.2 * (0.5 + 0.5 * d.n / media)) + (d.tit[t] ? 1.6 : 0));
      });
      var titolo = d.nt;
      var nelTitolo = q.filter(function (t) { return d.tit[t]; }).length;
      if (titolo) s *= 1 + 0.5 * Math.min(1, nelTitolo / titolo);     // titolo che corrisponde quasi del tutto
      if (d.v.elenco) s *= 0.6;
      if (d.v.base) s *= 1.25;                            // le voci scritte a mano hanno la precedenza
      if (vicino) s *= pagina(d.v) === pagina(vicino) ? 3 : d.v.sezione === vicino.sezione ? 1.8 : 1;   // si resta in argomento
      var debole = q.length === 1 && !nelTitolo && !d.v.base && (d.tf[q[0]] || 0) < 2;   // una sola parola trovata per caso
      return { v: d.v, s: debole ? 0 : s * coperto / max, copertura: coperto / max, titolo: nelTitolo > 0 };
    }).filter(function (x) { return x.s > 0 && x.copertura >= (soglia || 0.7); })  // se manca una parola importante, meglio dire "non lo so"
      .sort(function (a, b) { return b.s - a.s; }).slice(0, n || 3);
  }
  function pagina(v) { return (v.url || "").split("#")[0]; }
  function frasi(t) { return t.split(/(?<=[.!?…][»”"]?)\s+/); }
  // Le frasi a partire dalla numero k, fino a circa 420 caratteri; "fine" è la prima non letta
  function pezzo(fr, k) {
    var out = "", i = k;
    for (; i < fr.length && (!out || out.length + fr[i].length < 420); i++) out += (out ? " " : "") + fr[i];
    return { testo: out, fine: i };
  }
  // Il punto del testo che risponde meglio: la frase con più parole della domanda
  function inizioMigliore(fr, domanda) {
    var q = new Set(toks(domanda)), k = 0, migliore = -1;
    fr.forEach(function (f, i) {
      var s = 0, gia = {};
      toks(f + " " + (fr[i + 1] || "")).forEach(function (w) { if (q.has(w) && !gia[w]) { gia[w] = 1; s += peso(w); } });
      if (s > migliore + 0.01) { migliore = s; k = i; }
    });
    return k;
  }

  // ---------- Filo del discorso (risposte con i soli testi del sito) ----------
  // tema: di cosa si sta parlando e fin dove si è letto; proposta: l'argomento appena offerto; ultima: per ripetere
  var tema = null, proposta = null, ultima = null;
  var ARGOMENTI = F.argomenti;
  function dimentica() { tema = proposta = ultima = null; storia = []; }
  function semplice(t) { return { testo: t, audio: null, fonte: null }; }
  // vero se la frase è fatta solo di queste parole
  function soloParole(t, elenco) { var e = elenco.split(" "); return !!t && t.split(" ").every(function (w) { return e.indexOf(w) >= 0; }); }

  // Una frase a caso dal gruppo, mai la stessa due volte di seguito
  var dette = {};
  function varia(gruppo, elenco) {
    var e = elenco || F[gruppo], i = Math.floor(Math.random() * e.length);
    if (e.length > 1 && i === dette[gruppo]) i = (i + 1) % e.length;
    dette[gruppo] = i;
    return e[i].replace("{argomenti}", F.argomenti).replace("{nome}", persona ? persona.nome : "");
  }
  // Saluti, convenevoli e domande che non riguardano il sito
  function convenevoli(t) {
    if (/^((ciao|salve|buongiorno|buon giorno|buonasera|buona sera|ehi) )?(e tu )?(come (stai|va|ti senti|te la passi)|tutto bene)( (oggi|tu|bene|stamattina|stasera))*$/.test(t)) return varia("comeStai");
    if (/^(ciao|salve|buongiorno|buon giorno|buonasera|buona sera|ehi)( (ennio|a te))?$/.test(t)) return varia("ciao");
    if (/\b(male|malissimo|solo|sola|triste|giu|stanco|stanca)\b/.test(t) && soloParole(t, "sto mi sento sono un po molto tanto oggi male malissimo solo sola triste giu stanco stanca e") ||
        /^non (sto|mi sento) (tanto |molto )?bene( oggi)?$/.test(t)) return varia("stoMale");
    if (/\b(bene|benissimo)\b/.test(t) && soloParole(t, "anche anch io si sto va mi sento tutto molto abbastanza bene benissimo grazie dai e oggi")) return varia("stoBene");
    if (/^(ok )?(grazie|ti ringrazio)( (mille|tante|a te|di tutto))*$/.test(t)) return varia("grazie");
    if (/^(ciao ciao|arrivederci|a presto|a domani|buonanotte|buona notte|addio)$/.test(t)) return varia("arrivederci");
    if (/^(ma |scusa )?(tu )?(sei|parlo con|sto parlando con) (davvero |proprio )?(ennio|un robot|una macchina|un computer|un programma|una persona( vera)?|vero|reale|umano|finto|un intelligenza artificiale)( davvero)?$/.test(t)) return varia("seiVero");
    if (/^(e |ma )?(tu )?(cosa|che|che cosa) (fai|stai facendo|combini|fai di bello|stai facendo di bello)( (oggi|adesso|ora|stasera))?$/.test(t)) return varia("cosaFai");
    if (/^((sai |ti ricordi )?(chi sono( io)?|come mi chiamo|il mio nome|qual e il mio nome)|mi (riconosci|conosci)|ti ricordi di me)$/.test(t)) return varia(persona && persona.nome !== "amico" ? "chiSonoIo" : "nonTiConosco");
    if (/^(sai )?(che tempo (fa|fara|c e)|com e il tempo|piove|piovera|fa (caldo|freddo)|c e il sole|(quali sono |dimmi )?le previsioni)( (oggi|domani|fuori|adesso|li|li da te|del tempo))*$/.test(t)) return varia("tempo");
    if (/\b(barzellett\w*|freddur\w*)\b/.test(t) || /^(fammi|mi fai) ridere$/.test(t)) return varia("barzelletta");
    if (/^(anche io |anch io )?(ti voglio( tanto)? bene|ti adoro|ti amo|mi manchi|mi sei mancato|mi vuoi bene)( (tanto|molto))?$/.test(t)) return varia("affetto");
    if (/^(sei |che )?(stat[oa] |molto |proprio |davvero )?(brav[oa]|bravissim[oa]|simpatic[oa]|gentile|forte|un genio|in gamba|complimenti)$/.test(t)) return varia("complimenti");
    if (/^(ma )?(sei |che )?(uno |un |proprio )?(stupid[oa]|scem[oa]|noios[oa]|antipatic[oa]|inutile|non capisci( niente| nulla)?)$/.test(t)) return varia("scortese");
    if (/^((cosa|che cosa) hai mangiato|hai (fame|sete|mangiato)|ti piace mangiare|cosa mangi)( (oggi|ieri|a pranzo|a cena))?$/.test(t)) return varia("mangiare");
    if (/^((tanti )?auguri( di)? )?buon natale( (a te|anche a te|ennio))?$/.test(t)) return varia("natale");
    if (/^((tanti )?auguri( di)? )?(buon anno|buon capodanno|felice anno nuovo)( (a te|anche a te|ennio))?$/.test(t)) return varia("capodanno");
    if (/^(tanti |tantissimi )?auguri|^(buona pasqua|buone feste|buon ferragosto|buona domenica)( (a te|anche a te|ennio))?$/.test(t)) return varia("auguri");
    if (/\b(cosa|che) (altro )?(puoi|sai|possiamo) (fare|parlare|raccontar|dir)|\bcosa posso chieder|\bdi cosa parliamo|^(non (lo )?so|non saprei|scegli tu|fai tu|boh)\b/.test(t)) return F.argomenti;
    if (/^(mi dici |sai )?che (ore sono|ora e)( adesso| ora)?$/.test(t)) return "Sono le " + new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) + ".";
    if (/^(mi dici |sai )?che giorno e( oggi)?$/.test(t)) return "Oggi è " + new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + ".";
    if (/^(quanti anni hai|dove (abiti|vivi)|sei sposato|hai figli|quando sei nato)$/.test(t)) return varia("nonCapito");
    return null;
  }
  function racconta(v, k, altre) {
    var p = pezzo(frasi(v.testo), k);
    var lette = tema && pagina(tema.v) === pagina(v) ? tema.lette : new Set();
    lette.add(v);
    tema = { v: v, fine: p.fine, lette: lette };
    return { testo: p.testo, altre: altre || [], audio: null, fonte: v };
  }
  function continua() {
    if (tema.fine < frasi(tema.v.testo).length) return racconta(tema.v, tema.fine);
    var resto = base.map(function (d) { return d.v; }).filter(function (v) { return pagina(v) && pagina(v) === pagina(tema.v); });
    var dopo = resto.slice(resto.indexOf(tema.v) + 1).concat(resto).filter(function (v) { return !tema.lette.has(v); })[0];
    return dopo ? racconta(dopo, 0) : semplice("Su questo ti ho detto tutto quello che ho scritto. " + ARGOMENTI);
  }
  function daiTesti(domanda) {
    var t = norm(domanda).replace(/\s+/g, " ").trim(), offerta = proposta;
    proposta = null;
    if (offerta && soloParole(t, "si certo ok va bene volentieri dimmi racconta raccontami raccontamelo perche no dai grazie pure")) return racconta(offerta, 0);
    if (/^(scusa )?(non ho (capito|sentito)|(puoi |me lo )?ripet\w*|come hai detto|come scusa)( (per favore|grazie|bene))*$/.test(t)) return ultima || semplice(ARGOMENTI);
    if (/^(no|no grazie|basta|basta cosi)$/.test(t)) { tema = null; return semplice("Va bene. Quando vuoi, chiedimi altro."); }
    var breve = convenevoli(t);
    if (breve) return semplice(breve);
    if (soloParole(t, "si ok e bello bella bene interessante certo dai ma davvero poi ancora altro continua avanti vai prosegui racconta raccontami raccontamelo dimmi parlami di piu qualcos qualcosa cos che cosa c tutto pure perche come mai")) return tema ? continua() : semplice(ARGOMENTI);

    var q = toks(domanda);
    // "e quando?", "dove?", "di cosa parla?": nessuna parola nuova, si resta sull'argomento di prima
    if (!q.length && tema && !/chi sei|come ti chiami|presentati/.test(t)) {
      var capo = base.filter(function (d) { return d.v.breve && pagina(d.v) === pagina(tema.v); })[0];
      return racconta(capo && /\b(quando|dove|anno|data)\b/.test(t) ? capo.v : tema.v, 0);
    }
    var segue = tema && (q.length <= 2 || /^(e|ma|anche|li|quello|quella|lui|lei|loro) /.test(t));
    var trovati = cerca(domanda, 6, 0, segue ? tema.v : null);
    if (trovati.length) {
      var b = trovati[0].v, fr = frasi(b.testo);
      var dallInizio = b.base || b.testo.length < 420 || (b.breve && /\b(quando|dove|anno|data)\b/.test(t));
      var ris = racconta(b, dallInizio ? 0 : inizioMigliore(fr, domanda), altrePagine(trovati));
      if (b.audio) ris.audio = b.audio.indexOf("/") < 0 ? C.cartellaVoce + b.audio : b.audio;
      return ris;
    }
    // niente di preciso: si offre l'argomento più vicino, se il titolo ne parla
    var vicini = cerca(domanda, 12, 0.3).filter(function (x) { return x.titolo; });
    if (vicini.length) {
      proposta = vicini[0].v;
      return semplice("Proprio questo sul mio sito non l'ho trovato. Ho però scritto qualcosa su «" + proposta.titolo.split(": ").pop() + "». Vuoi che te lo racconti?");
    }
    return semplice("Questo sul mio sito non l'ho trovato, e preferisco non inventare. " + ARGOMENTI);
  }

  // Risposta di Claude, tramite lo script Google: riceve i brani più vicini e decide se usarli
  async function chiediAClaude(domanda) {
    var viste = new Set(), brani = [], prima = storia.filter(function (b) { return b.chi === "io"; }).pop();
    cerca(domanda, 5, 0.3).concat(prima ? cerca(prima.testo + " " + domanda, 3, 0.3) : []).forEach(function (x) {
      if (!viste.has(x.v) && brani.length < 6) { viste.add(x.v); brani.push(x.v); }
    });
    var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 40000);
    try {
      // senza intestazione JSON: gli script Google non accettano la richiesta preliminare del browser
      var r = await fetch(C.rispostaUrl, { method: "POST", signal: stop.signal,
        body: JSON.stringify({ domanda: domanda, storia: storia.slice(-6), brani: brani.map(function (v) { return { titolo: v.titolo, testo: v.testo }; }) }) });
      var j = await r.json();
      if (!j.risposta) throw new Error(j.errore || "risposta vuota");
      var fonti = [], pagine = {};
      (j.usati || []).forEach(function (n) {
        var v = brani[n], u = v && (v.url || "").split("#")[0];
        if (v && !pagine[u] && fonti.length < 3) { pagine[u] = 1; fonti.push(v); }
      });
      return { testo: j.risposta, audio: null, fonte: fonti[0] || null, altre: fonti.slice(1) };
    } finally { clearTimeout(t); }
  }
  async function rispondi(domanda) {
    var t = norm(domanda).replace(/\s+/g, " ").trim(), dopoFrase = fraseAppenaDetta;
    fraseAppenaDetta = false;
    var mia = rispostaPrivata(domanda);
    if (mia) { proposta = null; return ultima = semplice(mia); }
    if (C.rispostaUrl) {
      try { return await chiediAClaude(domanda); } catch (e) { console.warn("Claude non risponde, uso i testi del sito:", e.message); }
    }
    // "Abbiamo vinto!" detto dopo una frase personale è un racconto, non una ricerca nel sito
    if (dopoFrase && t.split(" ").length > 1 && domanda.indexOf("?") < 0 && !convenevoli(t) &&
        !/\b(chi|cosa|che|come|quando|dove|quale|quali|quanto|quanti|perche|parlami|parliamo|raccontami|dimmi|spiegami|ripeti|capito)\b/.test(t)) return ultima = semplice(varia("raccontoAscoltato"));
    return ultima = daiTesti(domanda);
  }
  function altrePagine(trovati) {
    var viste = {}, out = [];
    viste[(trovati[0].v.url || "").split("#")[0]] = 1;
    trovati.slice(1).forEach(function (x) {
      var u = (x.v.url || "").split("#")[0];
      if (u && !viste[u] && out.length < 2) { viste[u] = 1; out.push(x.v); }
    });
    return out;
  }
  var fraseAppenaDetta = false, storia = [], pensando = false;   // ultime battute, per capire domande come "e quando è successo?"
  async function conversa(domanda) {
    domanda = domanda.trim().slice(0, 500);
    if (!domanda || pensando) return;
    ferma();
    aggiungi("io", domanda);
    var chi = persona, r, attesa = document.createElement("div");
    attesa.className = "m lui"; attesa.textContent = "Ci penso…";
    $("chat").appendChild(attesa); $("chat").scrollTop = $("chat").scrollHeight;
    pensando = true; $("btnInvia").disabled = $("btnMic").disabled = true;
    try { r = await rispondi(domanda); }
    finally { attesa.remove(); pensando = false; $("btnInvia").disabled = $("btnMic").disabled = false; }
    if (chi !== persona) return;       // nel frattempo è arrivata un'altra persona
    storia.push({ chi: "io", testo: domanda }, { chi: "lui", testo: r.testo });
    storia = storia.slice(-6);
    aggiungi("lui", r.testo, r.fonte ? [r.fonte].concat(r.altre || []) : null);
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
  // Con ?avvio=1 (apertura all'accensione del PC) parte da sola.
  // La fotocamera resta accesa solo mentre riconosce o registra un volto.
  var DA_SOLA = /[?&]avvio=1\b/.test(location.search);
  async function cameraPronta() {
    var traccia = video.srcObject && video.srcObject.getVideoTracks()[0];
    if (!traccia || traccia.readyState === "ended") await avviaCamera();   // il telefono può spegnerla quando si cambia app
    else if (video.paused) await video.play();
  }
  function spegniCamera() {
    if (video.srcObject) video.srcObject.getTracks().forEach(function (t) { t.stop(); });
    video.srcObject = null;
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
    while (persone.length && Date.now() - inizio < (DA_SOLA ? 30 : C.attesaRiconoscimento) * 1000) {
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
    var vuoto = !persone.length && opzioni;      // prima volta su questo dispositivo: si guida alla registrazione
    $("testoChiSei").textContent = vuoto ? "Su questo dispositivo non conosco ancora nessuno. Scrivi il tuo nome qui sotto e premi «Registra il volto»: basta farlo una volta." : "Non ti ho riconosciuto. Chi sei?";
    $("chiSei").classList.remove("nascosto");
    if (vuoto) { $("gestione").open = true; $("nuovoNome").focus(); }
  }

  // Cerca chi c'è davanti: all'avvio e ogni volta che si preme "Riconoscimi"
  async function cercaPersona() {
    var b = $("btnRiconosci");
    b.classList.remove("nascosto"); b.disabled = true;
    ferma();
    $("chiSei").classList.add("nascosto");
    var p = null;
    try {
      await cameraPronta();
      p = await riconosci();
      if (!p) stato.textContent = persone.length ? "Non ti ho riconosciuto." : "Non conosco ancora nessuno: aggiungi una persona qui sotto.";
    } catch (e) { stato.textContent = "Fotocamera non disponibile: scegli chi sei."; }
    b.disabled = false;
    spegniCamera();
    if (p) inizia(p); else mostraScelte();
  }

  async function inizia(p) {
    if (persona && persona.nome !== p.nome) { $("chat").innerHTML = ""; dimentica(); }   // persona nuova, conversazione nuova
    persona = p;
    stato.textContent = "Ciao " + p.nome + "!";
    $("dialogo").classList.remove("nascosto");
    if (opzioni) $("gestione").classList.remove("nascosto");   // senza fotocamera non si possono registrare volti
    fraseAppenaDetta = false;
    ferma();
    var mio = turno;
    if (inArrivo) await Promise.race([inArrivo, attendi(5000)]);     // di solito sono già arrivate durante il riconoscimento
    if (mio !== turno || persona !== p) return;
    var dati = privati.persone[slug(p.nome)] || { frasi: [] }, saluto = salutoDi(p);
    var voce = dati.audio && audioPrivato(dati);
    aggiungi("lui", saluto);
    var detto = parla(saluto, voce);
    mio = turno;
    await detto;
    if (voce) URL.revokeObjectURL(voce);
    var frase = mio === turno && prossimaFrase(p.nome, dati.frasi);    // se è già partita una domanda, la frase aspetta la prossima volta
    if (!frase) return;
    aggiungi("lui", frase);
    fraseAppenaDetta = true;
    ultima = semplice(frase);
    await parla(frase);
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
    try { await cameraPronta(); } catch (e) { stato.textContent = "Fotocamera non disponibile."; return; }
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
    salvaPersone(persone); disegnaElenco(); caricaPrivati();
    $("nuovoNome").value = ""; $("nuovoSaluto").value = "";
    stato.textContent = "Registrato: " + nome + ".";
  }

  // ---------- Volti presi dalle foto (lette sul dispositivo, mai salvate né inviate) ----------
  var MASSIMO_VOLTI = 20, STESSA_PERSONA = 0.6;
  function leggiFoto(file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c);
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error("formato non leggibile")); };
      img.src = url;
    });
  }
  async function usaFoto(files) {
    var nome = $("nuovoNome").value.trim(), saluto = $("nuovoSaluto").value.trim();
    var opz = new faceapi.TinyFaceDetectorOptions({ inputSize: 608, scoreThreshold: 0.5 });
    var buoni = [], scarti = [];
    for (var i = 0; i < files.length; i++) {
      $("esitoFoto").textContent = "Leggo la foto " + (i + 1) + " di " + files.length + "…";
      try {
        var r = await faceapi.detectAllFaces(await leggiFoto(files[i]), opz).withFaceLandmarks().withFaceDescriptors();
        if (r.length === 1) buoni.push({ file: files[i].name, volto: Array.from(r[0].descriptor) });
        else scarti.push(files[i].name + ": " + (r.length ? "ci sono più volti" : "non vedo un volto"));
      } catch (e) { scarti.push(files[i].name + ": " + (e.message === "formato non leggibile" ? e.message : "non sono riuscito a leggerla")); }
    }
    var gia = persone.filter(function (p) { return p.nome.toLowerCase() === nome.toLowerCase(); })[0];
    var vecchi = gia ? gia.volti : [];
    // una foto vale se somiglia ad almeno metà delle altre: scarta quelle di un'altra persona
    var tutti = vecchi.concat(buoni.map(function (b) { return b.volto; }));
    var nuovi = buoni.filter(function (b) {
      var altri = tutti.filter(function (v) { return v !== b.volto; });
      var simili = altri.filter(function (v) { return faceapi.euclideanDistance(b.volto, v) <= STESSA_PERSONA; }).length;
      if (simili * 2 >= altri.length) return true;
      scarti.push(b.file + ": non somiglia " + (vecchi.length ? "al volto già registrato" : "alle altre foto"));
      return false;
    }).map(function (b) { return b.volto; });
    var note = scarti.length ? "\nFoto scartate:\n" + scarti.join("\n") : "";
    if (!nuovi.length) { $("esitoFoto").textContent = "Nessuna foto adatta per " + nome + ": nessun volto aggiunto." + note; return; }
    persone = persone.filter(function (p) { return p !== gia; });
    persone.push({ nome: gia ? gia.nome : nome, saluto: saluto || (gia && gia.saluto) || "", volti: vecchi.concat(nuovi).slice(-MASSIMO_VOLTI) });
    salvaPersone(persone); disegnaElenco(); caricaPrivati();
    $("nuovoNome").value = ""; $("nuovoSaluto").value = "";
    $("esitoFoto").textContent = "Fatto: " + (gia ? gia.nome : nome) + ", foto aggiunte adesso: " + nuovi.length + ", in tutto: " + Math.min(vecchi.length + nuovi.length, MASSIMO_VOLTI) + "." +
      (vecchi.length + nuovi.length < 3 ? " Per riconoscere meglio, aggiungine altre con lo stesso nome." : "") + note;
  }
  $("btnFoto").onclick = function () {
    if (!$("nuovoNome").value.trim()) { $("esitoFoto").textContent = "Scrivi prima il nome."; return; }
    $("fileFoto").click();
  };
  $("fileFoto").onchange = async function () {
    var files = Array.from(this.files); this.value = "";
    if (!files.length) return;
    var campi = ["btnFoto", "btnRegistra", "nuovoNome"];
    campi.forEach(function (id) { $(id).disabled = true; });
    try { await usaFoto(files); }
    catch (e) { $("esitoFoto").textContent = "Non sono riuscito a leggere le foto: riprova."; }
    campi.forEach(function (id) { $(id).disabled = false; });
  };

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

  // ---------- Registrazione dei saluti (solo nell'anteprima sul PC, con anteprima.py) ----------
  var registratore = null, registrazione = null, registrati = [];
  function esito(t) { $("esitoSaluto").textContent = t; }
  async function elencoSaluti() {
    var r = await fetch("/api/saluti");
    if (!r.ok) return false;
    var s = registrati = (await r.json()).saluti;
    $("btnMandaTutti").classList.toggle("nascosto", !(s.length && C.privatoUrl));
    $("elencoSaluti").textContent = s.length ? "Saluti già registrati: " + s.join(", ") + "." : "";
    return true;
  }
  async function mandaSaluto(nome) {
    var r = await fetch("/Voce/saluto-" + nome + ".mp3");
    if (!r.ok) throw new Error("registrazione non trovata");
    var a = new Uint8Array(await r.arrayBuffer()), s = "";
    for (var i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192));
    await privato({ azione: "salva", nome: nome, audio: btoa(s) });
  }
  async function mandaTutti() {
    if (!codice()) { esito("Prima collega questo dispositivo con il codice segreto."); return; }
    $("btnMandaTutti").disabled = true;
    var falliti = [];
    for (var i = 0; i < registrati.length; i++) {
      esito("Mando nel foglio: " + registrati[i] + " (" + (i + 1) + " di " + registrati.length + ")…");
      try { await mandaSaluto(registrati[i]); } catch (e) { falliti.push(registrati[i]); }
    }
    esito(falliti.length ? "Non sono arrivati nel foglio: " + falliti.join(", ") + ". Riprova." : "Fatto: saluti nel foglio: " + registrati.length + ".");
    caricaPrivati();
    $("btnMandaTutti").disabled = false;
  }
  async function registraSaluto() {
    if (registratore) { registratore.stop(); return; }
    if (!slug($("nomeSaluto").value)) { esito("Scrivi prima il nome."); return; }
    ferma(); $("provaSaluto").pause();
    var flusso;
    $("btnSaluto").disabled = true;
    try { flusso = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { esito("Microfono non disponibile: controlla che sia collegato e che il browser abbia il permesso."); return; }
    finally { $("btnSaluto").disabled = false; }
    var pezzi = [], r = registratore = new MediaRecorder(flusso);
    var limite = setTimeout(function () { if (r.state !== "inactive") r.stop(); }, 30000);
    r.ondataavailable = function (e) { if (e.data.size) pezzi.push(e.data); };
    r.onstop = function () {
      clearTimeout(limite);
      flusso.getTracks().forEach(function (t) { t.stop(); });
      registratore = null;
      registrazione = new Blob(pezzi, { type: r.mimeType });
      var a = $("provaSaluto");
      if (a.src) URL.revokeObjectURL(a.src);
      a.src = URL.createObjectURL(registrazione);
      a.classList.remove("nascosto"); $("btnSalvaSaluto").classList.remove("nascosto");
      $("btnSaluto").textContent = "Rifai";
      esito("Riascolta: se va bene premi Salva.");
    };
    $("provaSaluto").classList.add("nascosto"); $("btnSalvaSaluto").classList.add("nascosto");
    r.start();
    $("btnSaluto").textContent = "■ Ferma";
    esito("Sto registrando, parla pure (al massimo 30 secondi)…");
  }
  async function salvaSaluto() {
    var nome = slug($("nomeSaluto").value);
    if (!nome) { esito("Scrivi prima il nome."); return; }
    $("btnSalvaSaluto").disabled = $("btnSaluto").disabled = true;
    esito("Salvo…");
    try {
      var r = await fetch("/api/saluti?nome=" + nome, { method: "POST", body: registrazione });
      var j = await r.json();
      if (!r.ok) throw new Error(j.errore);
      $("provaSaluto").pause();
      $("provaSaluto").classList.add("nascosto"); $("btnSalvaSaluto").classList.add("nascosto");
      $("btnSaluto").textContent = "Registra il saluto"; $("nomeSaluto").value = "";
      if (C.privatoUrl && codice()) {
        esito("Salvato sul PC. Lo mando nel foglio…");
        try { await mandaSaluto(nome); caricaPrivati(); esito("Salvato, e già disponibile su tutti i dispositivi collegati."); }
        catch (e) { esito("Salvato sul PC, ma non è arrivato nel foglio. Riprova con «Manda tutti nel foglio»."); }
      } else esito("Salvato nella cartella Voce: " + j.file);
      elencoSaluti().catch(function () {});
    } catch (e) {
      esito(e instanceof TypeError ? "L'anteprima non risponde: riapri \"Anteprima sito\" e premi di nuovo Salva." : e.message);
    }
    $("btnSalvaSaluto").disabled = $("btnSaluto").disabled = false;
  }
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && window.MediaRecorder && navigator.mediaDevices) {
    elencoSaluti().then(function (ok) { if (ok) $("saluti").classList.remove("nascosto"); }).catch(function () {});
    $("btnSaluto").onclick = registraSaluto;
    $("btnSalvaSaluto").onclick = salvaSaluto;
    $("btnMandaTutti").onclick = mandaTutti;
  }

  // ---------- Avvio ----------
  if (C.privatoUrl) {
    $("collegamento").classList.remove("nascosto");
    $("btnCollega").onclick = collega; $("btnScollega").onclick = scollega;
    mostraCollegamento();
  }
  if (C.rispostaUrl) $("notaClaude").classList.remove("nascosto");
  $("btnInizia").onclick = async function () {
    $("avvio").classList.add("nascosto");
    $("scena").classList.remove("nascosto");
    caricaPrivati();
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
    cercaPersona();
  };
  $("btnRiconosci").onclick = cercaPersona;
  $("btnRegistra").onclick = async function () { 
    var primi = !persone.length;
    await registra();
    if (primi && persone.length) cercaPersona();      // appena registrato il primo volto, lo saluta subito
    else spegniCamera();
  };
  $("btnMic").onclick = ascolta;
  $("form").onsubmit = function (e) {
    e.preventDefault();
    if (pensando) return;
    var t = $("domanda").value; $("domanda").value = "";
    conversa(t);
  };
  if (DA_SOLA) $("btnInizia").click();
})();
