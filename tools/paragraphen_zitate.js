// node tools/paragraphen_zitate.js <quest-dir> <gesetze.json> : listet alle Paragraphen-Zitate in allen Quest-Texten (JSON auf stdout).
// Nutzt quest/paragraphen.js (derselbe Parser wie in der App). Antworttexte (optionen[].text) werden übersprungen.
const fs = require("fs"), vm = require("vm"), path = require("path");
const Q = path.resolve(process.argv[2]), G = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const P = require(path.join(Q, "paragraphen.js"));
const win = {}, ctx = vm.createContext({ window: win, document: {} });
const html = fs.readFileSync(path.join(Q, "index.html"), "utf8");
for (const m of html.matchAll(/<script src="([^"?]+)/g)) {
  if (/^(app|erfolge|glossar|stand|paragraphen)/.test(m[1])) continue;
  vm.runInContext(fs.readFileSync(path.join(Q, m[1]), "utf8"), ctx);
}
const SKIP = /\/(id|klasse|titel|fach|bild|bild_beschreibung|bild_alt|typ|kennung|bezug_fall|gebiet)$|optionen\[\d+\]\/text$/;
const seen = new Set(), out = [];
function walk(o, p, id) {
  if (typeof o === "string") {
    if (SKIP.test(p)) return;
    const k = id + "\u0000" + o; if (seen.has(k)) return; seen.add(k);   // gleiche Texte in FAELLE und FALLx nur einmal
    for (const it of P.parse(o, G)) out.push({ fall: id, feld: p.replace(/^\w+/, ""), zitat: o.slice(it.start, it.end), key: it.gesetz ? P.key(it) : null, gesetz: it.gesetz, typ: it.typ, nr: it.nr, abs: it.abs, kontext: o.slice(Math.max(0, it.start - 40), it.end + 50) });
    return;
  }
  if (Array.isArray(o)) { o.forEach((v, i) => walk(v, p + "[" + i + "]", id)); return; }
  if (o && typeof o === "object") { const nid = o.id || id; for (const k in o) walk(o[k], p + "/" + k, nid); }
}
for (const k of ["FAELLE", "BAUSTEINE", "KURZFAELLE", "MUSTERFAELLE"]) walk(win[k], k, "");
process.stdout.write(JSON.stringify(out));
