// Costruisce knowledge.json: le voci scritte a mano (conoscenza-base.json) più il testo intero delle pagine del sito.
// Uso, dalla cartella del sito:   node sempre-con-te/costruisci-conoscenza.js
// Da rifare ogni volta che si aggiunge o si cambia una pagina.
const fs = require("fs");
const path = require("path");
const sito = path.resolve(__dirname, "..");
const escludi = new Set(["cerca.html", "area-riservata.html", "index.html", "link.html", "contatti.html", "viaggi.html"]);
const MAX = 700;

const ENT = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»",
  hellip: "…", middot: "·", ndash: "–", mdash: "—", larr: "←", rarr: "→", copy: "©", deg: "°", euro: "€", times: "×" };
const ACC = { grave: "\u0300", acute: "\u0301", circ: "\u0302", uml: "\u0308", tilde: "\u0303", cedil: "\u0327" };
function decodifica(s) {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&([a-zA-Z])(grave|acute|circ|uml|tilde|cedil);/g, (_, l, a) => (l + ACC[a]).normalize("NFC"))
    .replace(/&([a-z]+);/gi, (m, n) => (n in ENT ? ENT[n] : m));
}
const testo = h => decodifica(h.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
const punto = s => (/[.!?:;…»”"]$/.test(s) ? s : s + ".");

const voci = JSON.parse(fs.readFileSync(path.join(__dirname, "conoscenza-base.json"), "utf8")).map(v => ({ ...v, base: 1 }));
let pagine = 0;

for (const file of fs.readdirSync(sito).sort()) {
  if (!/^[a-z0-9][a-z0-9-]*\.html$/.test(file) || escludi.has(file)) continue;
  const html = fs.readFileSync(path.join(sito, file), "utf8");
  const pagina = decodifica((html.match(/<title>([^<]*)/i) || [, file])[1]).replace(/\s*·\s*Energilaiv56\s*$/, "").trim();
  const sezione = testo((html.match(/aria-current="page">([\s\S]*?)<\/a>/) || [, ""])[1]) || pagina;
  let m = (html.match(/<main[\s\S]*?<\/main>/i) || [""])[0];
  m = m.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|form|iframe|button)\b[\s\S]*?<\/\1>/gi, " ")
       .replace(/<p[^>]*class="note"[^>]*>\s*<a[^>]*>[\s\S]*?<\/a>\s*<\/p>/gi, " ")
       .replace(/<ol class="indice">[\s\S]*?<\/ol>/gi, " ")
       .replace(/<p[^>]*class="su"[^>]*>[\s\S]*?<\/p>/gi, " ")
       .replace(/<a[^>]*class="(?:continua|btn)"[^>]*>[\s\S]*?<\/a>/gi, " ");
  pagine++;

  // Pagine-elenco: basta l'elenco dei titoli
  if (/class="cards"/.test(m)) {
    const t = [...m.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)].map(x => testo(x[1])).filter(Boolean);
    if (t.length) voci.push({ titolo: pagina + ": elenco", pagina, sezione, url: file, elenco: 1, testo: "In " + pagina + " trovi: " + t.join("; ") + "." });
    continue;
  }

  // Divido in paragrafi, ricordando titolo e punto della pagina
  const corta = testo(m).length < 1700;
  let titolo = "", ancora = "", righe = [];
  const blocchi = [];
  const chiudi = () => { if (righe.length) blocchi.push({ titolo, ancora, righe }); righe = []; };
  // marco i confini dei blocchi e poi lavoro riga per riga
  const piatto = m.replace(/\s+/g, " ")
    .replace(/<section\b[^>]*\bid="([^"]+)"[^>]*>/gi, "\n\u0001$1\n")
    .replace(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi, (_, n, a, t) => {
      const id = (a.match(/\bid="([^"]+)"/) || [])[1];
      return "\n" + (id ? "\u0001" + id + "\n" : "") + (/sottotitolo/.test(a) ? "" : "\u0002") + testo(t) + "\n";
    })
    .replace(/<\/?(p|li|ul|ol|figcaption|blockquote|tr|td|th|dt|dd|dl|div|section|article|figure|br|table|main)\b[^>]*>/gi, "\n");
  for (const r of piatto.split("\n")) {
    if (r[0] === "\u0001") { chiudi(); ancora = r.slice(1).trim(); continue; }
    if (r[0] === "\u0002") {
      const t = testo(r.slice(1));
      if (corta) continue;             // nelle pagine brevi tengo tutto insieme
      chiudi(); titolo = t === pagina ? "" : t; continue;
    }
    const t = testo(r);
    if (t.length > 1 && !/^[▶←→·|\s]+$/.test(t)) righe.push(punto(t));
  }
  chiudi();

  for (const b of blocchi) {
    let cur = "";
    const salva = () => {
      if (cur.length > 40) voci.push({ titolo: pagina + (b.titolo ? ": " + b.titolo.replace(/^\d+\.\s*/, "") : ""), pagina, sezione, url: file + (b.ancora ? "#" + b.ancora : ""), testo: cur, ...(corta ? { breve: 1 } : {}) });
      cur = "";
    };
    for (const r of b.righe) { if (!corta && cur && cur.length + r.length > MAX) salva(); cur += (cur ? " " : "") + r; }
    salva();
  }
}
fs.writeFileSync(path.join(__dirname, "knowledge.json"), "[\n" + voci.map(v => JSON.stringify(v)).join(",\n") + "\n]\n");
console.log("Lette " + pagine + " pagine, scritte " + voci.length + " voci in knowledge.json");
