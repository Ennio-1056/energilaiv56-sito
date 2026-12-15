# Sempre con te: primo prototipo

## Cosa fa
1. Si apre con la fotocamera e riconosce chi sta guardando (solo persone che hai registrato).
2. Se non è sicuro, chiede "Chi sei?" con i nomi su pulsanti.
3. Saluta con la frase scelta per quella persona (es. "Ciao Gary, come stai?").
4. Poi risponde alle domande usando solo i testi del tuo sito. Se non trova nulla lo dice, non inventa.

## Come provarlo
La fotocamera funziona solo da un indirizzo https o da localhost, quindi non dal file aperto con doppio clic.
- Provando sul PC: nella cartella `sempre-con-te` esegui `python3 -m http.server 8000` e apri http://localhost:8000
- Online: metti la cartella `sempre-con-te` accanto alle pagine del tuo sito (GitHub Pages o hosting), indirizzo `.../sempre-con-te/`

## La tua voce
- **Subito, senza servizi a pagamento:** registra tu i saluti. Metti nella cartella `voce/` un file `saluto-gary.mp3` (nome in minuscolo, senza spazi né accenti). Se il file c'è, viene suonato al posto della voce sintetica.
- **Per le risposte più frequenti:** in `knowledge.json` aggiungi `"audio": "brianza.mp3"` a una voce e metti il file in `voce/`.
- **Voce clonata (fase 2):** serve un piccolo servizio tuo che chiami un sintetizzatore con la tua voce clonata e restituisca l'audio. Il suo indirizzo va in `vocePersonaleUrl` in `config.js`. La chiave del servizio non va mai scritta nel file della pagina.

## Dati del sito
`knowledge.json` contiene ora una base iniziale scritta dai riassunti delle pagine. Per usare i testi veri:
`node sempre-con-te/costruisci-conoscenza.js . sempre-con-te/knowledge.json`
(da eseguire nella cartella con i file HTML del sito).

## Risposte più libere (fase 2)
Ora la risposta è il brano più pertinente del sito. Per risposte discorsive serve un servizio che riceva domanda e brani e li rielabori con un modello di linguaggio: indirizzo in `rispostaUrl`.

## Privacy
I volti registrati sono descritti da numeri e restano nel browser di quel dispositivo; nessuna immagine viene salvata o inviata. Registra solo persone che hanno dato il consenso. Per ogni persona c'è il pulsante "Togli".
