// Impostazioni di "Sempre con te". Modifica solo questo file.
window.SCT = {
  // Saluto usato se per una persona non ne hai scritto uno suo. {nome} viene sostituito.
  salutoGenerico: "Ciao {nome}, come stai?",

  // Cartella con le registrazioni pubbliche. I saluti personali NON vanno qui: stanno nel foglio privato.
  // Risposta registrata: campo "audio" di una voce in knowledge.json
  cartellaVoce: "voce/",

  // Voce clonata (opzionale, fase 2): indirizzo di un tuo servizio che riceve {"testo": "..."}
  // e restituisce un file audio. Lascia null per usare la voce italiana del dispositivo.
  vocePersonaleUrl: null,

  // Risposte di Claude: indirizzo (.../exec) dello script Google SempreConTe-Claude, che custodisce la chiave.
  // Claude riceve la domanda e i brani del sito più vicini, e li usa solo se servono.
  // Con null, o se lo script non risponde, l'app usa solo i testi del sito.
  rispostaUrl: null,

  // Frasi e saluti privati: indirizzo (.../exec) dello script Google SempreConTe-Privato.
  // Risponde solo a chi ha scritto il codice segreto. Il codice NON va scritto qui: questo file è pubblico.
  privatoUrl: "https://script.google.com/macros/s/AKfycbwPImCMZPaL4uYQIysAIna2wMWRKFYBJ8v7-z8G4x3_V4m62nxaMyojuv9qXaLZF_u8Mw/exec",

  // Quanto deve somigliare un volto a quello registrato (più basso = più severo).
  sogliaVolto: 0.5,

  // Secondi di attesa prima di chiedere "Chi sei?".
  attesaRiconoscimento: 8,

  emailContatto: "ennio.ferrario@gmail.com"
};
