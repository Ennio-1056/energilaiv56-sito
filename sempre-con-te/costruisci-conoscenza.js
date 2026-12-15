// Costruisce knowledge.json dai file HTML veri del tuo sito.
// Uso (dalla cartella che contiene le pagine del sito):
//   node sempre-con-te/costruisci-conoscenza.js . sempre-con-te/knowledge.json
const fs = require("fs");
const path = require("path");

const cartella = process.argv[2] || ".";
const uscita = process.argv[3] || "knowledge.json";
const escludi = new Set(["cerca.html", "link.html"]);

function pulisci(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(nav|header|footer)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|section|article|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&egrave;/g, "è").replace(/&agrave;/g, "à")
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}
function titoloDi(html, file) {
  const m = html.match(/<title>([^<]*)<\/title>/i);
  return (m ? m[1] : file).replace(/\s*[-|–].*$/, "").trim() || file;
}

const voci = [];
for (const file of fs.readdirSync(cartella)) {
  if (!file.endsWith(".html") || escludi.has(file)) continue;
  const html = fs.readFileSync(path.join(cartella, file), "utf8");
  const testo = pulisci(html);
  const titolo = titoloDi(html, file);
  // spezzo in blocchi di circa 900 caratteri, a fine paragrafo
  let blocco = "", n = 0;
  for (const riga of testo.split("\n")) {
    blocco += (blocco ? " " : "") + riga.trim();
    if (blocco.length > 900) { voci.push({ titolo: titolo + (n ? " (" + (n + 1) + ")" : ""), sezione: titolo, url: file, testo: blocco }); blocco = ""; n++; }
  }
  if (blocco.length > 40) voci.push({ titolo: titolo + (n ? " (" + (n + 1) + ")" : ""), sezione: titolo, url: file, testo: blocco });
}
fs.writeFileSync(uscita, JSON.stringify(voci, null, 1));
console.log("Scritte " + voci.length + " voci in " + uscita);
