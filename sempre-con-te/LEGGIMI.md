# Sempre con te: primo prototipo

## Cosa fa
1. Si apre con la fotocamera e riconosce chi sta guardando (solo persone che hai registrato).
2. Se non è sicuro, chiede "Chi sei?" con i nomi su pulsanti.
3. Saluta con la frase scelta per quella persona (es. "Ciao Gary, come stai?").
4. Poi risponde alle domande: con Claude, che usa i testi del sito quando servono, oppure, se non è collegato, solo con i testi del sito.

## Come provarlo
La fotocamera funziona solo da un indirizzo https o da localhost, quindi non dal file aperto con doppio clic.
- Provando sul PC: nella cartella `sempre-con-te` esegui `python3 -m http.server 8000` e apri http://localhost:8000
- Online: metti la cartella `sempre-con-te` accanto alle pagine del tuo sito (GitHub Pages o hosting), indirizzo `.../sempre-con-te/`

## La tua voce
- **Subito, senza servizi a pagamento:** registra tu i saluti. Stanno nella scheda Saluti del foglio privato e vengono suonati al posto della voce sintetica. Non vanno messi nella cartella `voce/`, che è pubblica.
- **Dal PC, senza spostare file:** nell'anteprima locale c'è il pannello "Registra il saluto", che salva nella cartella Voce del PC e, se il foglio privato è collegato, lo manda lì. Sul sito pubblicato il pannello non compare.
- **Per le risposte più frequenti:** in `conoscenza-base.json` aggiungi `"audio": "brianza.mp3"` a una voce e metti il file in `voce/`.
- **Voce clonata (fase 2):** serve un piccolo servizio tuo che chiami un sintetizzatore con la tua voce clonata e restituisca l'audio. Il suo indirizzo va in `vocePersonaleUrl` in `config.js`. La chiave del servizio non va mai scritta nel file della pagina.

## Dati del sito
- `conoscenza-base.json`: le voci scritte a mano (riassunti e registrazioni). È il file da modificare. In `"chiavi"` si possono aggiungere altre parole con cui trovare la voce.
- `knowledge.json`: si crea da solo, unendo quelle voci al testo intero delle pagine. Non va modificato a mano.
Dopo aver aggiunto o cambiato una pagina, dalla cartella del sito: `node sempre-con-te/costruisci-conoscenza.js`

## Risposte di Claude
Lo script Google nella cartella `SempreConTe-Claude` (fuori dal sito) riceve la domanda e i brani del sito più vicini e chiede la risposta a Claude. Il suo indirizzo va in `rispostaUrl` in `config.js`; la chiave sta solo nelle proprietà dello script. Se lo script manca o non risponde, l'app torna a usare i soli testi del sito.

## Frasi, risposte e saluti privati
Stanno in un Foglio Google privato, letto dallo script nella cartella `SempreConTe-Privato` (fuori dal sito). Il suo indirizzo va in `privatoUrl` in `config.js`. Risponde solo a chi manda il codice segreto, che si scrive una volta su ogni dispositivo e non va mai messo nei file del sito.
- Scheda **Persone**: nome e frase detta dopo il saluto. Più righe per lo stesso nome = frasi che si alternano.
- Scheda **Risposte**: domanda, risposta e, se serve, per chi. La stessa domanda su più righe = risposte che si alternano.
- Scheda **Saluti**: le registrazioni, mandate dal pannello "Registra il saluto" dell'anteprima.

Le risposte alle domande comuni (come stai, grazie, una barzelletta…) sono in `frasi-pronte.js`, che è pubblico.

## Privacy
I volti registrati sono descritti da numeri e restano nel browser di quel dispositivo; nessuna immagine viene salvata o inviata. Registra solo persone che hanno dato il consenso. Per ogni persona c'è il pulsante "Togli".
