/* Lehrerversion der Recht Quest (Vorschau) – Datenzugriff.
   Liest nur die vorhandenen Falldaten (kurzfaelle.js, muster.js, fall1.js … fall14.js), die Gliederung (gliederung.js)
   und die Paragraphen-Wortlaute (paragraphen_daten.js). Es wird kein Inhalt verändert, ergänzt oder umformuliert. */
(function () {
  "use strict";
  var G = window.RQ_GLIEDERUNG || { bereiche: [] };
  var kurz = window.KURZFAELLE || [], muster = window.MUSTERFAELLE || [], lang = window.FAELLE || [];

  function fallZuCode(code) {
    var i, m = /^F(\d+)$/.exec(code);
    if (m) { for (i = 0; i < lang.length; i++) if (lang[i].id.indexOf("recht-fall" + m[1] + "-") === 0) return lang[i]; return null; }
    var list = /^M\d+$/.test(code) ? muster : kurz;
    for (i = 0; i < list.length; i++) if (list[i].kennung === code) return list[i];
    return null;
  }
  function istLang(f) { return lang.indexOf(f) >= 0; }

  var bereiche = [], nachCode = {};
  G.bereiche.forEach(function (b, bi) {
    var B = { nr: bi + 1, name: b.name, zeile: b.zeile, themen: [] };
    (b.themen || []).forEach(function (t) {
      var T = { nr: B.themen.length + 1, name: t.name, sub: t.sub, bereich: B, faelle: [] };
      (t.faelle || []).forEach(function (code) {
        var f = fallZuCode(code);
        if (!f || nachCode[code]) return;
        var F = { code: code, nr: T.faelle.length + 1, daten: f, thema: T, lang: istLang(f), muster: !!f.muster };
        T.faelle.push(F); nachCode[code] = F;
      });
      if (T.faelle.length) B.themen.push(T);
    });
    if (B.themen.length) bereiche.push(B);
  });

  /* Demo ohne Code: die ersten 4 Themen sind offen – genau wie in der Recht Quest (app.js). */
  var DEMO_THEMEN = 4, demoThemen = [];
  bereiche.forEach(function (B) { B.themen.forEach(function (T) { if (demoThemen.length < DEMO_THEMEN) demoThemen.push(T); }); });
  function demoAn() { var L = window.RQ_LIZENZ; return !!(L && L.demoAktiv && !L.frei()); }
  function themaZu(T) { return demoAn() && demoThemen.indexOf(T) < 0; }
  function bereichZu(B) { return demoAn() && !B.themen.some(function (T) { return demoThemen.indexOf(T) >= 0; }); }

  /* Paragraphen-Wortlaute zu einem Text bzw. zu einer Quellenangabe */
  var paraGes = null;
  function paraData() { return window.PARAGRAPHEN && window.PARAGRAPHEN.p ? window.PARAGRAPHEN : null; }
  function zitate(text) {
    var D = paraData();
    if (!D || !window.RQParagraphen) return [];
    if (!paraGes) { paraGes = {}; Object.keys(D.formen || {}).forEach(function (k) { paraGes[k] = { formen: D.formen[k] }; }); }
    try { return window.RQParagraphen.parse(String(text || ""), paraGes).filter(function (it) { return it.gesetz && D.p[window.RQParagraphen.key(it)]; }); }
    catch (e) { return []; }
  }
  function wortlaut(it) { var D = paraData(); return D ? D.p[window.RQParagraphen.key(it)] : null; }
  function gesetzName(it) { var D = paraData(); var g = D && (D.gesetze || {})[it.gesetz]; return (g && g.name) || it.gesetz; }
  function zitatText(text, it) { return String(text).slice(it.start, it.end).replace(/\s+/g, " ").trim(); }


  /* Angegebene Absätze eines Zitats (Stefan, 16.12.2026: Gesetzestext auf die angegebenen Absätze kürzen).
     Liefert die Liste der Absatz-Bezeichnungen (z. B. ["1","2"]) oder null, wenn kein Absatz angegeben ist.
     Bereiche wie „Abs 1 bis 3“, „Abs 1–3“ werden aufgefüllt (der Zitat-Parser liefert nur Anfang und Ende). */
  function angegebeneAbsaetze(quelle, it) {
    var abs = (it.abs || []).map(String);
    if (!abs.length) return null;
    var frag = String(quelle).slice(it.start, it.end);
    var out = [], m, re = /(\d+)\s*(?:bis|–|-)\s*(\d+)(?![a-z])/g;
    var bereiche = [];
    while ((m = re.exec(frag)) !== null) bereiche.push([parseInt(m[1], 10), parseInt(m[2], 10)]);
    abs.forEach(function (a) { if (out.indexOf(a) < 0) out.push(a); });
    bereiche.forEach(function (b) {
      if (b[1] > b[0] && b[1] - b[0] < 50 && abs.indexOf(String(b[0])) >= 0 && abs.indexOf(String(b[1])) >= 0) {
        for (var n = b[0] + 1; n < b[1]; n++) if (out.indexOf(String(n)) < 0) out.push(String(n));
      }
    });
    return out;
  }
  /* Welche Absätze eines Gesetzestextes zu einer Quellenangabe gezeigt werden.
     Ergebnis: { abs: [...] | null, gekuerzt: bool }. null = ganzer Paragraph.
     Ganzer Paragraph auch, wenn derselbe Paragraph in der Angabe einmal ohne Absatz vorkommt, wenn die Daten keine
     passenden Absätze haben oder wenn die Auswahl leer wäre. */
  function absatzAuswahl(quelle, key, d) {
    var hits = zitate(quelle).filter(function (h) { return window.RQParagraphen.key(h) === key; });
    if (!hits.length) return { abs: null, gekuerzt: false };
    var liste = [];
    for (var i = 0; i < hits.length; i++) {
      var a = angegebeneAbsaetze(quelle, hits[i]);
      if (!a) return { abs: null, gekuerzt: false };
      a.forEach(function (x) { if (liste.indexOf(x) < 0) liste.push(x); });
    }
    var alle = (d && d.a) || [];
    var treffer = alle.filter(function (x) { return x.n && liste.indexOf(String(x.n)) >= 0; });
    if (!treffer.length || treffer.length >= alle.length) return { abs: null, gekuerzt: false };
    return { abs: liste, gekuerzt: true };
  }

  window.RQ_LEHRER = { bereiche: bereiche, nachCode: nachCode, demoThemen: demoThemen, demoAn: demoAn, themaZu: themaZu, bereichZu: bereichZu,
    zitate: zitate, wortlaut: wortlaut, gesetzName: gesetzName, zitatText: zitatText, paraData: paraData,
    angegebeneAbsaetze: angegebeneAbsaetze, absatzAuswahl: absatzAuswahl };
})();
