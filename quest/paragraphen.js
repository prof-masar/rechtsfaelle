/* Paragraphen-Zitate erkennen (§, §§, Art.) – reine Textanalyse, kein Netzwerk, kein Tracking.
   RQParagraphen.parse(text, gesetze) liefert Treffer { start, end, gesetz, typ: "§"|"Art", nr: "879", abs: [], z: [], lit: [] }.
   Ein Treffer entsteht nur, wenn das Gesetz direkt beim Zitat steht (Kürzel oder voller Name mit Kürzel in Klammer).
   gesetze: { "ABGB": { formen: ["Allgemeines bürgerliches Gesetzbuch", …] }, … }
   Dieselbe Datei nutzt tools/paragraphen_holen.py (über node), damit App und Abruf dieselben Zitate sehen. */
(function (root) {
  "use strict";
  var NUM = "\\d+[a-z]?";
  var START = /(§§|§|Art\.|Art|Artikel)[\s\u00a0]*(?=\d)/g;
  var cache = { src: null };
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function prep(gesetze) {
    if (cache.src === gesetze) return cache;
    var abk = Object.keys(gesetze || {}).sort(function (a, b) { return b.length - a.length; });
    cache = {
      src: gesetze,
      abkRe: abk.length ? new RegExp("^[\\s\\u00a0]+(?:(?:des|der|dem|im|vom|zum|gem\\.|nach)[\\s\\u00a0]+)?(" + abk.map(escRe).join("|") + ")(?![\\p{L}\\p{N}-])", "u") : null,
      langRe: abk.length ? new RegExp("^[\\s\\u00a0]+(?:(?:des|der|dem|im|vom|zum)[\\s\\u00a0]+)?([^()\\[\\]§;:.!?]{2,170}?)[\\s\\u00a0]+[(\\[](?:Europäische Menschenrechtskonvention, )?(" + abk.map(escRe).join("|") + ")[)\\]]", "u") : null,
      gesetze: gesetze || {}
    };
    return cache;
  }
  var SP = "[\\s\\u00a0]*";
  var reNum = new RegExp("^" + NUM + "(?![\\d])");
  var reAbs = new RegExp("^" + SP + "(?:Abs\\.?|Absatz|Absätze)" + SP + "(" + NUM + ")(?![\\d])");
  var reZ = new RegExp("^" + SP + "(?:Z\\.?|Ziffer|Ziff\\.)" + SP + "(" + NUM + ")(?![\\d])");
  var reLit = /^[\s\u00a0]*lit\.?[\s\u00a0]*([a-z])(?![\p{L}])/u;
  var reSatz = /^[\s\u00a0]*(?:Satz|S\.)[\s\u00a0]*\d+(?![\d])/;
  var reFf = /^[\s\u00a0]*ff?\.?(?![\p{L}])/u;
  var reSep = /^[\s\u00a0]*(,|und|bis|oder|sowie|bzw\.|iVm|i\. ?V\. ?m\.|–|-)(?![\p{L}])[\s\u00a0]*/u;
  var reMarker = /^(§§|§|Art\.|Art|Artikel)[\s\u00a0]*(?=\d)/;

  function parse(text, gesetze) {
    text = String(text == null ? "" : text);
    var P = prep(gesetze), out = [], m;
    START.lastIndex = 0;
    while ((m = START.exec(text)) !== null) {
      if (m.index > 0 && /[\p{L}\p{N}]/u.test(text.charAt(m.index - 1)) && m[1].charAt(0) === "A") continue;
      var typ = m[1].charAt(0) === "§" ? "§" : "Art";
      var pos = m.index + m[0].length, items = [], cur = null, last = "par", itemStart = m.index;
      while (true) {
        var rest = text.slice(pos), r;
        if (!cur) {
          r = reNum.exec(rest);
          if (!r) break;
          cur = { start: itemStart, typ: typ, nr: r[0], abs: [], z: [], lit: [] };
          pos += r[0].length; last = "par";
          continue;
        }
        if ((r = reAbs.exec(rest))) { cur.abs.push(r[1]); pos += r[0].length; last = "abs"; continue; }
        if ((r = reZ.exec(rest))) { cur.z.push(r[1]); pos += r[0].length; last = "z"; continue; }
        if ((r = reLit.exec(rest))) { cur.lit.push(r[1]); pos += r[0].length; last = "lit"; continue; }
        if ((r = reSatz.exec(rest)) || (r = reFf.exec(rest))) { pos += r[0].length; continue; }
        var s = reSep.exec(rest);
        if (s) {
          var after = rest.slice(s[0].length), mk = reMarker.exec(after);
          if (mk) {
            cur.end = pos; items.push(cur); cur = null;
            typ = mk[1].charAt(0) === "§" ? "§" : "Art"; itemStart = pos + s[0].length; pos = itemStart + mk[0].length; continue;
          }
          var n2 = reNum.exec(after);
          if (n2) {
            if (last === "abs") { cur.abs.push(n2[0]); pos += s[0].length + n2[0].length; continue; }
            if (last === "z") { cur.z.push(n2[0]); pos += s[0].length + n2[0].length; continue; }
            cur.end = pos; items.push(cur);
            cur = { start: pos + s[0].length, typ: typ, nr: n2[0], abs: [], z: [], lit: [] };
            pos += s[0].length + n2[0].length; last = "par"; continue;
          }
          var a2 = new RegExp("^(?:Abs\\.?|Z\\.?|lit\\.?)" + SP + "\\w").exec(after);
          if (a2) { pos += s[0].length; continue; }
          var l2 = /^([a-z])(?![\p{L}\p{N}])/u.exec(after);
          if (l2 && last === "lit") { cur.lit.push(l2[1]); pos += s[0].length + 1; continue; }
        }
        break;
      }
      if (cur) { cur.end = pos; items.push(cur); }
      if (!items.length) continue;
      var tail = text.slice(pos), g = null, lm;
      if (P.abkRe && (lm = P.abkRe.exec(tail))) g = lm[1];
      else if (P.langRe && (lm = P.langRe.exec(tail))) {
        var lang = lm[1].trim().replace(/^(?:des|der|dem|im|vom|zum)\s+/, ""), info = P.gesetze[lm[2]] || {};
        if ((info.formen || []).indexOf(lang) >= 0) g = lm[2];
      }
      items.forEach(function (it) {
        /* Treffer-Ende ohne nachlaufende Leerzeichen */
        var e = it.end; while (e > it.start && /[\s\u00a0,]/.test(text.charAt(e - 1))) e--;
        it.end = e; it.gesetz = g; out.push(it);
      });
      START.lastIndex = Math.max(pos, START.lastIndex);
    }
    return out;
  }
  function key(it) { return it.gesetz + "|" + (it.typ === "§" ? "§" : "Art") + it.nr; }
  var api = { parse: parse, key: key };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RQParagraphen = api;
})(typeof window !== "undefined" ? window : this);
