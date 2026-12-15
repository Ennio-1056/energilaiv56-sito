// Impostazioni di "Sempre con te". Modifica solo questo file.
window.SCT = {
  // Saluto usato se per una persona non ne hai scritto uno suo. {nome} viene sostituito.
  salutoGenerico: "Ciao {nome}, come stai?",

  // Cartella con le TUE registrazioni. Se esiste il file, viene riprodotto al posto della voce sintetica.
  // Saluto personale:  voce/saluto-<nome in minuscolo>.mp3   (es. voce/saluto-gary.mp3)
  // Risposta registrata: campo "audio" di una voce in knowledge.json
  cartellaVoce: "voce/",

  // Voce clonata (opzionale, fase 2): indirizzo di un tuo servizio che riceve {"testo": "..."}
  // e restituisce un file audio. Lascia null per usare la voce italiana del dispositivo.
  vocePersonaleUrl: null,

  // Risposte generate (opzionale, fase 2): indirizzo di un tuo servizio che riceve
  // {"domanda": "...", "persona": "...", "passaggi": [...]} e restituisce {"risposta": "..."}.
  // Lascia null per rispondere solo con i testi del sito.
  rispostaUrl: null,

  // Quanto deve somigliare un volto a quello registrato (più basso = più severo).
  sogliaVolto: 0.5,

  // Secondi di attesa prima di chiedere "Chi sei?".
  attesaRiconoscimento: 8,

  emailContatto: "ennio.ferrario@gmail.com"
};
