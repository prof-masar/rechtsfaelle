/* Seite für Lehrkräfte der Recht Quest (Vorschau 27.12.2026)
   Anmeldung per Lehrkraft-Schlüssel oder Schulschlüssel. Klassenkarte mit Klassencode, lokalem QR-Code,
   Beamer-Großansicht, Lernweg-Konfigurator und direktem Einstieg in die Lehrerversion.
   Alle API-Aufrufe tragen app:"rq". Kein Tracking, keine Schülernamen. */
(function () {
  "use strict";
  var L = window.RQ_LIZENZ, app = document.getElementById("lz");
  var P_ = "rechtsquest:lehrkraft:", K_GER = P_ + "geraet", K_TOK = P_ + "token", K_CODES = P_ + "codes", K_LW = P_ + "lw";
  var GEBIETE = [
    "Recht und Staat",
    "Person, Familie, Erbe",
    "Eigentum und Verträge",
    "Verfahren und Schulden",
    "Arbeit und Soziales",
    "Strafrecht",
    "Recht im Internet"
  ];
  var GEBIET_BILD = [
    "bilder/lernweg/staat.webp",
    "bilder/lernweg/familie.webp",
    "bilder/lernweg/laden.webp",
    "bilder/lernweg/gericht.webp",
    "bilder/lernweg/arbeit.webp",
    "bilder/lernweg/straf.webp",
    "bilder/lernweg/internet.webp"
  ];
  var N = GEBIETE.length;

  var ls = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function datum(ymd) {
    var t = String(ymd || "").split("-");
    return t.length === 3 ? t[2] + "." + t[1] + "." + t[0] : "";
  }
  function formatCode(c) {
    var s = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    return s.length === 8 ? s.slice(0, 4) + "-" + s.slice(4) : String(c || "");
  }

  var daten = null, meldung = null, laeuft = false, schulSchluessel = null, neuerCode = null, fort = {}, geladen = false;
  var kopiertMap = {};
  var lwOffen = {};
  var lwStatus = {};
  var lwSeq = {};
  var beamerKlasseId = null;

  function geraet() {
    var g = ls.get(K_GER);
    if (!g || !/^[A-Za-z0-9-]{16,64}$/.test(g)) {
      g = crypto.randomUUID ? crypto.randomUUID() : Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      ls.set(K_GER, g);
    }
    return g;
  }
  function codes() {
    try { var c = JSON.parse(ls.get(K_CODES) || "{}"); return c && typeof c === "object" ? c : {}; }
    catch (e) { return {}; }
  }
  function codeMerken(id, code) {
    var c = codes();
    if (code) c[id] = code; else delete c[id];
    ls.set(K_CODES, JSON.stringify(c));
  }
  function codeVon(k) {
    if (k.code && (!k.hinweis || k.code.slice(-4) === k.hinweis)) return k.code;
    var c = codes()[k.id];
    return c && (!k.hinweis || c.slice(-4) === k.hinweis) ? c : "";
  }

  /* ---------- Lernweg je Klasse ---------- */
  function lwStandard() { return { order: [0, 1, 2, 3, 4, 5, 6], hidden: [] }; }
  function lwAlle() {
    try { var o = JSON.parse(ls.get(K_LW) || "{}"); return o && typeof o === "object" ? o : {}; }
    catch (e) { return {}; }
  }
  function lwFuer(id) {
    var s = lwAlle()[String(id)];
    if (!s || !Array.isArray(s.order) || s.order.length !== N) return lwStandard();
    var hidden = Array.isArray(s.hidden) ? s.hidden.filter(function (x) { return x >= 0 && x < N; }) : [];
    return { order: s.order.slice(), hidden: hidden };
  }
  function lwSpeichern(id, s) {
    var alle = lwAlle();
    alle[String(id)] = s;
    ls.set(K_LW, JSON.stringify(alle));
  }
  function lwAktiv(s) {
    return s.order.filter(function (i) { return s.hidden.indexOf(i) < 0; });
  }
  function lwIstStandard(s) {
    var a = lwAktiv(s);
    return a.length === N && a.every(function (v, i) { return v === i; });
  }
  function lwAusString(str) {
    if (typeof str !== "string" || !str) return lwStandard();
    var seen = {}, order = [], hidden = [];
    str.split("").forEach(function (c) {
      var n = parseInt(c, 10) - 1;
      if (n >= 0 && n < N && !seen[n]) { seen[n] = true; order.push(n); }
    });
    if (!order.length) return lwStandard();
    for (var i = 0; i < N; i++) if (!seen[i]) { order.push(i); hidden.push(i); }
    return { order: order, hidden: hidden };
  }
  function lwZuString(s) {
    if (lwIstStandard(s)) return null;
    return lwAktiv(s).map(function (i) { return String(i + 1); }).join("");
  }
  function lwAusServerUebernehmen(klassen) {
    if (!Array.isArray(klassen)) return;
    klassen.forEach(function (k) {
      if (k && k.id != null && lwStatus[k.id] !== "speichert" && Object.prototype.hasOwnProperty.call(k, "lernweg")) {
        lwSpeichern(k.id, lwAusString(k.lernweg));
      }
    });
  }
  function schuelerTestLink(k) {
    var base = location.href.replace(/[^/]*([?#].*)?$/, "");
    var lw = lwFuer(k.id);
    var q = ["lw=" + lwAktiv(lw).map(function (i) { return String(i + 1); }).join("")];
    if (k.name) q.push("lt=" + encodeURIComponent(String(k.name).slice(0, 60)));
    return base + "index.html?" + q.join("&");
  }

  function klassenLink(k) {
    var base = location.href.replace(/[^/]*([?#].*)?$/, "");
    var code = codeVon(k);
    var lw = lwFuer(k.id);
    var q = [];
    if (code) q.push("code=" + encodeURIComponent(formatCode(code)));
    if (!lwIstStandard(lw)) {
      q.push("lw=" + lwAktiv(lw).map(function (i) { return String(i + 1); }).join(""));
    } else {
      q.push("lw=reset");
    }
    if (k.name) q.push("lt=" + encodeURIComponent(String(k.name).slice(0, 60)));
    return base + (code ? "freischalten.html" : "index.html") + (q.length ? "?" + q.join("&") : "");
  }

  var TEXTE = {
    ungueltig: "Diesen Schlüssel gibt es nicht. Bitte prüfe die Schreibweise.",
    format: "Der Schlüssel hat 16 Zeichen, zum Beispiel RQ-XXXX-XXXX-XXXX-XXXX.",
    falsche_app: "Dieser Schlüssel gilt für eine andere App (zum Beispiel den Buchungstrainer), nicht für die Recht Quest.",
    keine_lehrkraft: "Das ist kein Schlüssel für Lehrkräfte. Schülerinnen und Schüler brauchen nur den Klassencode.",
    abgelaufen: "Diese Lizenz ist abgelaufen.", noch_nicht_gueltig: "Diese Lizenz gilt noch nicht.", inaktiv: "Diese Lizenz ist gesperrt.",
    voll: "Mit diesem Schlüssel sind schon zu viele Lehrkraft-Geräte angemeldet. Melde ein anderes Gerät ab.",
    zugang_gesperrt: "Dein Zugang ist von deiner Schule gesperrt.", zugang_zu: "Deine Schule hat neue Zugänge gerade gesperrt.",
    zu_viele_zugaenge: "Für diese Schule gibt es schon die höchste Zahl an Lehrkraft-Zugängen.",
    zu_viele_versuche: "Zu viele Versuche. Bitte warte 15 Minuten.", zu_viele_klassen: "Die höchste Zahl an Klassen ist erreicht. Lösche zuerst eine Klasse.",
    name: "Bitte einen Namen für die Klasse eingeben (höchstens 40 Zeichen).", klasse_unbekannt: "Diese Klasse gibt es nicht mehr.",
    nicht_verfuegbar: "Keine Verbindung zum Lizenzserver. Bitte versuche es gleich noch einmal.", fehler: "Das hat nicht geklappt. Bitte versuche es noch einmal."
  };
  function text(f) { return TEXTE[f] || TEXTE.fehler; }
  function post(pfad, d) { return L.post(pfad, d); }

  function abmeldenLokal(m) {
    ls.del(K_TOK);
    daten = null; fort = {}; schulSchluessel = null; neuerCode = null; beamerKlasseId = null;
    meldung = m;
    if (L && L.laden) L.laden();
  }
  async function lehrer(aktion, extra) {
    var t = ls.get(K_TOK); if (!t) return null;
    var j = await post("/api/lehrer.php", Object.assign({ aktion: aktion, token: t, geraet: geraet() }, extra || {}));
    if (j.ok) {
      if (j.token) ls.set(K_TOK, j.token);
      if (j.klasse && j.klasse.code) codeMerken(j.klasse.id, j.klasse.code);
      if (j.lizenz) { daten = j; lwAusServerUebernehmen(j.klassen); if (L && L.laden) await L.laden(); }
      return j;
    }
    if (["token_ungueltig", "abgelaufen", "inaktiv", "freigegeben", "zugang_gesperrt", "falsche_app"].indexOf(j.fehler) >= 0) {
      abmeldenLokal({ art: "err", text: text(j.fehler) });
    } else {
      meldung = { art: "err", text: text(j.fehler) };
    }
    return null;
  }
  async function fortschrittAlle() {
    var t = ls.get(K_TOK); if (!t || !daten || !daten.klassen) return;
    await Promise.all(daten.klassen.map(async function (k) {
      var j = await post("/api/fortschritt_klasse.php", { token: t, geraet: geraet(), id: k.id });
      if (j && j.ok) fort[k.id] = j;
    }));
  }
  async function laden() {
    if (!ls.get(K_TOK)) { geladen = true; zeichnen(); return; }
    await lehrer("uebersicht");
    await fortschrittAlle();
    geladen = true;
    zeichnen();
  }
  async function anmelden(eingabe) {
    var s = L.norm(eingabe);
    if (!s || s.length !== 16) { meldung = { art: "err", text: TEXTE.format }; return zeichnen(); }
    var j = await post("/api/activate.php", { schluessel: s, geraet: geraet() });
    if (j.ok && j.rolle === "lehrer") {
      ls.set(K_TOK, j.token);
      if (L && L.laden) await L.laden();
      meldung = { art: "ok", text: "Angemeldet. Alle 7 Rechtsgebiete, Beamer und Lösungen sind jetzt freigeschaltet." };
      await laden();
      return;
    }
    if (j.ok) {
      await post("/api/release.php", { token: j.token, geraet: geraet() });
      meldung = { art: "err", text: TEXTE.keine_lehrkraft };
      return zeichnen();
    }
    if (j.fehler === "schulschluessel") {
      schulSchluessel = s;
      meldung = { art: "info", text: "Das ist der Schulschlüssel deiner Schule. Lege damit einmal deinen persönlichen Lehrkraft-Zugang an." };
      return zeichnen();
    }
    meldung = { art: "err", text: text(j.fehler) };
    zeichnen();
  }
  async function zugangAnlegen(name) {
    var j = await post("/api/schul_zugang.php", { schulschluessel: schulSchluessel, name: name });
    if (!j.ok) { meldung = { art: "err", text: text(j.fehler) }; return zeichnen(); }
    neuerCode = j.code; schulSchluessel = null;
    var a = await post("/api/activate.php", { schluessel: L.norm(j.code), geraet: geraet() });
    if (a.ok && a.rolle === "lehrer") {
      ls.set(K_TOK, a.token);
      if (L && L.laden) await L.laden();
      await laden();
    } else {
      meldung = { art: "ok", text: "Zugang angelegt. Bitte notiere dir deinen persönlichen Code und melde dich damit an." };
      zeichnen();
    }
  }
  async function abmelden() {
    if (!confirm("Auf diesem Gerät abmelden? Deine Klassen und Codes bleiben bestehen.")) return;
    await post("/api/release.php", { token: ls.get(K_TOK), geraet: geraet() });
    abmeldenLokal({ art: "ok", text: "Abgemeldet. Deine Klassen bleiben bestehen." });
    zeichnen();
  }

  function kopierenMitFeedback(key, wert) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        Promise.resolve(navigator.clipboard.writeText(wert)).catch(function () {});
      }
    } catch (e) { }
    kopiertMap[key] = true;
    zeichnen();
    setTimeout(function () {
      if (kopiertMap[key]) { delete kopiertMap[key]; zeichnen(); }
    }, 2000);
  }

  function qrSvg(url, label) {
    if (window.BT_QR && window.BT_QR.svg) {
      return window.BT_QR.svg(url, { quiet: 4, label: label || "QR-Code für die Klasse" });
    }
    return "";
  }

  function fortHtml(k) {
    var f = fort[k.id];
    if (!f) return "";
    var s = f.summe || {};
    if (s.zu_wenige) {
      return '<div class="lk-summen"><p class="lk-muted">Fortschritt der Klasse: Summen erscheinen ab ' + (f.min | 0) + ' übenden Geräten. Einzelne Ergebnisse werden nie angezeigt.</p></div>';
    }
    return '<div class="lk-summen" aria-label="Fortschritt der Klasse als Summe"><h3>Fortschritt der Klasse (nur Summen)</h3><dl>'
      + "<div><dt>Übende Geräte</dt><dd>" + (s.uebend | 0) + (s.prozent_uebend != null ? " (" + s.prozent_uebend + " %)" : "") + "</dd></div>"
      + "<div><dt>Ø Stufe</dt><dd>" + esc(String(s.sterne_schnitt).replace(".", ",")) + "</dd></div>"
      + "<div><dt>Ø fertige Fälle</dt><dd>" + esc(String(s.belege_schnitt).replace(".", ",")) + "</dd></div>"
      + "<div><dt>Abschlussquote</dt><dd>" + (s.prozent_richtig != null ? s.prozent_richtig + " %" : "–") + "</dd></div>"
      + "</dl></div>";
  }

  function lernwegHtml(k) {
    var s = lwFuer(k.id);
    var aktiv = lwAktiv(s);
    var std = lwIstStandard(s);
    var offen = !!lwOffen[k.id];
    var zeilen = "";
    var aktivPos = 0;
    s.order.forEach(function (gIdx, pos) {
      var istAus = s.hidden.indexOf(gIdx) >= 0;
      if (!istAus) aktivPos++;
      var istStart = !istAus && aktivPos === 1;
      var letzterAktiv = !istAus && aktiv.length <= 1;
      zeilen += '<div class="lk-lw-zeile' + (istAus ? " aus" : "") + '" draggable="true" data-lw-row="' + pos + '">'
        + '<div class="lk-lw-links">'
        + '<span class="lk-lw-griff" aria-hidden="true" title="Ziehen zum Sortieren">⋮⋮</span>'
        + '<img class="lk-lw-thumb" src="' + GEBIET_BILD[gIdx] + '" alt="" width="30" height="30" loading="lazy">'
        + '<span class="lk-lw-nr">' + (istAus ? "–" : aktivPos) + "</span>"
        + '<span class="lk-lw-name">' + esc(GEBIETE[gIdx]) + "</span>"
        + (istStart ? '<span class="lk-lw-start">Start</span>' : "")
        + "</div>"
        + '<div class="lk-lw-rechts">'
        + '<button type="button" class="lk-icon-btn" data-lw="hoch" data-pos="' + pos + '" aria-label="' + esc(GEBIETE[gIdx]) + ' nach oben"' + (pos === 0 ? " disabled" : "") + '>↑</button>'
        + '<button type="button" class="lk-icon-btn" data-lw="runter" data-pos="' + pos + '" aria-label="' + esc(GEBIETE[gIdx]) + ' nach unten"' + (pos === s.order.length - 1 ? " disabled" : "") + '>↓</button>'
        + '<button type="button" class="lk-switch" role="switch" aria-checked="' + (istAus ? "false" : "true") + '" aria-label="' + esc(GEBIETE[gIdx]) + (istAus ? " einblenden" : " ausblenden") + '" data-lw="toggle" data-g="' + gIdx + '"' + (letzterAktiv ? " disabled" : "") + '></button>'
        + "</div></div>";
    });
    return '<details class="lk-lw-box"' + (offen ? " open" : "") + ' data-lw-det="' + k.id + '">'
      + '<summary><span>Lernweg für diese Klasse einstellen</span><span class="lk-lw-status"><span class="lk-lw-tag">' + (std ? "Standard (1–7)" : "Start: " + esc(GEBIETE[aktiv[0]]) + " · " + aktiv.length + "/7") + '</span><span class="lk-lw-gespeichert' + (lwStatus[k.id] === "err" ? " err" : "") + '" aria-live="polite">' + (lwStatus[k.id] === "ok" ? "✓ Gespeichert · Für die Klasse aktiv" : lwStatus[k.id] === "speichert" ? "Speichert …" : lwStatus[k.id] === "err" ? "⚠ Nicht gespeichert – bitte erneut versuchen" : "") + "</span></span></summary>"
      + '<div class="lk-lw-inhalt">'
      + '<p class="lk-muted">Reihenfolge mit ↑/↓ oder Ziehen ändern, Kapitel mit dem Schalter ein- oder ausblenden. Änderungen gelten automatisch für alle verbundenen Schüler-Geräte; Link und QR-Code aktualisieren sich ebenfalls.</p>'
      + '<div class="lk-lw-liste">' + zeilen + "</div>"
      + '<div class="lk-lw-fuss">'
      + (!std ? '<button type="button" class="lk-btn hell klein" data-lw="reset">Standard-Lernweg wiederherstellen</button>' : "")
      + '<a class="lk-btn hell klein" href="' + esc(schuelerTestLink(k)) + '" target="_blank" rel="noopener">Als Schüler testen</a>'
      + "</div>"
      + "</div></details>";
  }

  function klasseHtml(k) {
    var code = codeVon(k);
    var codeAnzeige = code ? formatCode(code) : "";
    var url = klassenLink(k);
    var kopCode = !!kopiertMap["code-" + k.id];
    var kopLink = !!kopiertMap["link-" + k.id];
    var lw = lwFuer(k.id);
    var lwHinweis = lwIstStandard(lw) ? "Direktlink zur Freischaltung dieser Klasse" : "Kombinierter Link: Freischaltung + angepasster Lernweg";
    return '<section class="lk-karte lk-klasse" data-id="' + k.id + '">'
      + '<div class="lk-klasse-kopf">'
      + '<div class="lk-klasse-titel"><h2>' + esc(k.name) + '</h2><span class="lk-badge">' + (k.belegt | 0) + (k.belegt === 1 ? " Gerät belegt" : " Geräte belegt") + "</span></div>"
      + '<a class="lk-btn klein" href="lehrerversion.html">Beamer &amp; Lösungen →</a>'
      + "</div>"
      + '<div class="lk-klasse-grid">'
      + '<div>'
      + '<div class="lk-code-box">'
      + '<div class="lk-code-label">Klassencode für die Schülerinnen und Schüler</div>'
      + (codeAnzeige
        ? '<div class="lk-code-zeile"><span class="lk-code">' + esc(codeAnzeige) + '</span><button type="button" class="lk-btn klein" data-a="kopieren">' + (kopCode ? "Kopiert!" : "Code kopieren") + "</button></div>"
        : '<p class="lk-muted">Der Klassencode ist auf diesem Gerät nicht gespeichert. Über „Klassenverwaltung → Neuen Code erzeugen“ bekommst du sofort einen neuen; Geräte in der Klasse bleiben drin.</p>')
      + "</div>"
      + '<div class="lk-link-box">'
      + '<label class="lk-feld" for="lk-url-' + k.id + '">' + esc(lwHinweis) + "</label>"
      + '<div class="lk-link-zeile">'
      + '<input class="lk-link-input" id="lk-url-' + k.id + '" type="text" readonly value="' + esc(url) + '">'
      + '<button type="button" class="lk-btn hell klein" data-a="link-kopieren">' + (kopLink ? "Kopiert!" : "Link kopieren") + "</button>"
      + "</div></div>"
      + '<div class="lk-aktionen">'
      + '<button type="button" class="lk-btn gold" data-a="qr-beamer">QR &amp; Code groß für Beamer</button>'
      + '<button type="button" class="lk-btn hell" data-a="qr-download">QR-Code herunterladen</button>'
      + "</div>"
      + "</div>"
      + '<div class="lk-qr-spalte">'
      + '<div class="lk-qr-box" aria-label="QR-Code für Klasse ' + esc(k.name) + '">' + qrSvg(url, "QR-Code für Klasse " + k.name) + "</div>"
      + '<p class="lk-qr-hinweis">Scannen → Code ist vorausgefüllt</p>'
      + "</div>"
      + "</div>"
      + lernwegHtml(k)
      + fortHtml(k)
      + '<details class="lk-mehr"><summary>Klassenverwaltung (Code erneuern, Plätze freigeben, löschen)</summary>'
      + '<div class="lk-mehr-reihe">'
      + '<button type="button" class="lk-btn hell klein" data-a="code_neu">Neuen Code erzeugen</button>'
      + '<button type="button" class="lk-btn hell klein" data-a="plaetze_frei">Alle Plätze freigeben</button>'
      + '<button type="button" class="lk-btn gefahr klein" data-a="klasse_loeschen">Klasse löschen</button>'
      + "</div></details>"
      + "</section>";
  }

  function beamerModalHtml() {
    if (beamerKlasseId == null || !daten || !daten.klassen) return "";
    var k = daten.klassen.filter(function (x) { return x.id === beamerKlasseId; })[0];
    if (!k) return "";
    var code = formatCode(codeVon(k));
    var url = klassenLink(k);
    return '<div class="lk-beamer-hg" id="lk-beamer-hg" role="dialog" aria-modal="true" aria-label="QR-Code und Klassencode für den Beamer">'
      + '<div class="lk-beamer-karte">'
      + '<button type="button" class="lk-beamer-zu" id="lk-beamer-zu" aria-label="Schließen">✕</button>'
      + '<h2 class="lk-beamer-klasse">Recht Quest · ' + esc(k.name) + "</h2>"
      + '<div class="lk-beamer-qr">' + qrSvg(url, "QR-Code für Klasse " + k.name) + "</div>"
      + (code ? '<div class="lk-beamer-code">' + esc(code) + "</div>" : "")
      + '<p class="lk-beamer-text">QR-Code mit dem Handy scannen oder auf <strong>profmasar.at</strong> die Recht Quest öffnen und den Klassencode eingeben. Keine Namen nötig.</p>'
      + "</div></div>";
  }

  function zeichnen() {
    var h = "";
    if (meldung) h += '<p class="lk-meldung ' + meldung.art + '" role="status">' + esc(meldung.text) + "</p>";
    if (!L.aktiv) h += '<p class="lk-meldung info">Der Lizenzserver ist in dieser Fassung noch nicht eingetragen.</p>';
    if (neuerCode) {
      h += '<section class="lk-karte"><h2>Dein persönlicher Lehrkraft-Code</h2>'
        + '<p class="lk-muted">Bitte einmal notieren – du meldest dich damit künftig auf allen deinen Geräten an.</p>'
        + '<div class="lk-code-box"><div class="lk-code">' + esc(neuerCode) + "</div></div>"
        + '<div class="lk-aktionen"><button type="button" class="lk-btn" id="lk-notiert">Notiert</button></div></section>';
    }

    if (!geladen && ls.get(K_TOK)) {
      h += '<section class="lk-karte"><h1>Wird geladen …</h1><p class="lk-muted">Lizenz und Klassen werden abgerufen.</p></section>';
    } else if (schulSchluessel) {
      h += '<section class="lk-karte"><h1>Persönlichen Lehrkraft-Zugang anlegen</h1>'
        + '<p class="lk-muted">Gib deinen Namen oder dein Kürzel ein. Du bekommst sofort deinen persönlichen Zugangscode.</p>'
        + '<form id="lk-schul" novalidate>'
        + '<label class="lk-feld" for="lk-sname">Dein Name oder Kürzel</label>'
        + '<input class="lk-eingabe" id="lk-sname" maxlength="60" required placeholder="z. B. M. Weber">'
        + '<div class="lk-aktionen"><button class="lk-btn" type="submit"' + (laeuft ? " disabled" : "") + '>Zugang anlegen</button>'
        + '<button class="lk-btn hell" type="button" id="lk-sabbr">Abbrechen</button></div></form></section>';
    } else if (!daten) {
      h += '<div class="lk-login-grid">'
        + '<section class="lk-karte"><h1>Lehrkraft-Anmeldung</h1>'
        + '<p class="lk-muted">Mit deinem Recht-Quest-Schlüssel schaltest du sofort alle 7 Rechtsgebiete, die Beamer-Ansicht, die Lösungen und deine Klassen frei.</p>'
        + '<form id="lk-login" novalidate>'
        + '<label class="lk-feld" for="lk-key">Lehrkraft- oder Schulschlüssel (16 Zeichen)</label>'
        + '<input class="lk-eingabe code-in" id="lk-key" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30" placeholder="RQ-XXXX-XXXX-XXXX-XXXX">'
        + '<div class="lk-aktionen"><button class="lk-btn voll" type="submit"' + (laeuft ? " disabled" : "") + '>Anmelden</button></div>'
        + "</form></section>"
        + '<section class="lk-karte"><h2>In 3 Schritten im Unterricht</h2>'
        + '<ol class="lk-schritte">'
        + '<li><b>1</b><span>Mit deinem Lehrkraft-Schlüssel anmelden.</span></li>'
        + '<li><b>2</b><span>Klasse anlegen und QR-Code oder Klassencode groß am Beamer zeigen.</span></li>'
        + '<li><b>3</b><span>Alle 7 Rechtsgebiete, Beamer-Ansicht und Lösungen ohne Sperre nutzen.</span></li>'
        + "</ol></section></div>";
    } else {
      var liz = daten.lizenz || {};
      var belegt = liz.belegt | 0, maxP = liz.plaetze | 0;
      var pct = maxP > 0 ? Math.min(100, Math.round(100 * belegt / maxP)) : 0;
      var klZahl = (daten.klassen || []).length;
      h += '<section class="lk-karte lk-status-karte">'
        + '<div>'
        + '<div class="lk-status-zeile"><span class="lk-punkt" aria-hidden="true"></span><h1>Lizenz aktiv' + (liz.name ? " · " + esc(liz.name) : "") + '</h1><span class="lk-badge">Alle 7 Rechtsgebiete offen</span></div>'
        + '<p class="lk-muted">Gültig bis ' + esc(datum(liz.gueltig_bis)) + ' · ' + klZahl + (klZahl === 1 ? " Klasse" : " Klassen") + (liz.max_klassen ? " (max. " + (liz.max_klassen | 0) + ")" : "") + "</p>"
        + '<div class="lk-plaetze"><div class="lk-plaetze-text"><span>Belegte Schüler-Plätze</span><span>' + belegt + " von " + maxP + "</span></div>"
        + '<progress class="lk-balken" max="100" value="' + pct + '" aria-hidden="true"></progress></div>'
        + "</div>"
        + '<div class="lk-schnell">'
        + '<a class="lk-btn voll" href="lehrerversion.html">Lehrerversion öffnen (Beamer &amp; Lösungen)</a>'
        + '<a class="lk-btn hell voll" href="index.html">Schüler-App öffnen</a>'
        + "</div></section>";

      if (klZahl === 0) {
        h += '<section class="lk-karte"><h2>Erste Klasse anlegen</h2>'
          + '<p class="lk-muted">Lege deine erste Klasse an, um sofort einen Klassencode und QR-Code für die Schülerinnen und Schüler zu erhalten.</p>'
          + '<form id="lk-neu" class="lk-neu-form" novalidate>'
          + '<input class="lk-eingabe" id="lk-name" maxlength="40" required placeholder="z. B. 2A oder 4B HLW" aria-label="Name der Klasse">'
          + '<button class="lk-btn" type="submit"' + (laeuft ? " disabled" : "") + '>Klasse anlegen</button>'
          + "</form></section>";
      } else {
        (daten.klassen || []).forEach(function (k) { h += klasseHtml(k); });
        h += '<section class="lk-karte lk-unten-grid">'
          + '<div><h2>Weitere Klasse anlegen</h2>'
          + '<form id="lk-neu" class="lk-neu-form" novalidate>'
          + '<input class="lk-eingabe" id="lk-name" maxlength="40" required placeholder="z. B. 3A oder 4C" aria-label="Name der neuen Klasse">'
          + '<button class="lk-btn hell" type="submit"' + (laeuft ? " disabled" : "") + '>Klasse anlegen</button>'
          + "</form></div>"
          + '<div><button type="button" class="lk-btn hell" id="lk-ab">Von diesem Gerät abmelden</button></div>'
          + "</section>";
      }
      if (klZahl === 0) {
        h += '<div class="lk-aktionen"><button type="button" class="lk-btn hell" id="lk-ab">Von diesem Gerät abmelden</button></div>';
      }
    }

    h += '<p class="lk-fuss">Kein Tracking, keine Schülernamen. Klassensummen erscheinen erst ab 5 übenden Geräten. · <a href="lehrerversion.html">Lehrerversion</a> · <a href="index.html">Schüler-App</a></p>';
    h += beamerModalHtml();
    app.innerHTML = h;
    binden();
  }

  async function aktion(fn) {
    if (laeuft) return;
    laeuft = true; zeichnen();
    try { await fn(); } finally { laeuft = false; zeichnen(); }
  }

  async function lwAufServerSpeichern(id, s) {
    lwSpeichern(id, s);
    lwOffen[id] = true;
    lwStatus[id] = "speichert";
    var seq = (lwSeq[id] || 0) + 1;
    lwSeq[id] = seq;
    zeichnen();
    var j = await lehrer("klasse_lernweg", { id: id, lernweg: lwZuString(s) });
    if (lwSeq[id] !== seq) return;
    lwStatus[id] = j ? "ok" : "err";
    if (j && j.klassen) lwAusServerUebernehmen(j.klassen);
    zeichnen();
  }

  function binden() {
    var lf = document.getElementById("lk-login");
    if (lf) lf.onsubmit = function (e) { e.preventDefault(); var wert = document.getElementById("lk-key").value; aktion(function () { return anmelden(wert); }); };
    var sf = document.getElementById("lk-schul");
    if (sf) sf.onsubmit = function (e) { e.preventDefault(); var sname = document.getElementById("lk-sname").value.trim(); aktion(function () { return zugangAnlegen(sname); }); };
    var sa = document.getElementById("lk-sabbr");
    if (sa) sa.onclick = function () { schulSchluessel = null; meldung = null; zeichnen(); };
    var no = document.getElementById("lk-notiert");
    if (no) no.onclick = function () { neuerCode = null; zeichnen(); };
    var ab = document.getElementById("lk-ab");
    if (ab) ab.onclick = function () { abmelden(); };
    var n = document.getElementById("lk-neu");
    if (n) n.onsubmit = function (e) {
      e.preventDefault();
      var name = document.getElementById("lk-name").value.trim();
      if (!name) { meldung = { art: "err", text: TEXTE.name }; return zeichnen(); }
      aktion(async function () {
        var j = await lehrer("klasse_neu", { name: name });
        if (j) { meldung = { art: "ok", text: "Klasse „" + name + "“ angelegt. QR-Code und Klassencode sind bereit." }; await fortschrittAlle(); }
      });
    };

    var bmHg = document.getElementById("lk-beamer-hg");
    var bmZu = document.getElementById("lk-beamer-zu");
    if (bmZu) bmZu.onclick = function () { beamerKlasseId = null; zeichnen(); };
    if (bmHg) bmHg.onclick = function (e) { if (e.target === bmHg) { beamerKlasseId = null; zeichnen(); } };

    app.querySelectorAll(".lk-klasse").forEach(function (sec) {
      var id = +sec.getAttribute("data-id");
      var k = (daten.klassen || []).filter(function (x) { return x.id === id; })[0];
      if (!k) return;

      var det = sec.querySelector("details[data-lw-det]");
      if (det) det.addEventListener("toggle", function () { lwOffen[id] = det.open; });

      var dragVon = null;
      sec.querySelectorAll(".lk-lw-zeile[data-lw-row]").forEach(function (row) {
        row.addEventListener("dragstart", function (e) {
          dragVon = +row.getAttribute("data-lw-row");
          if (e.dataTransfer) { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(dragVon)); }
        });
        row.addEventListener("dragover", function (e) {
          e.preventDefault();
          row.classList.add("drag-ueber");
        });
        row.addEventListener("dragleave", function () { row.classList.remove("drag-ueber"); });
        row.addEventListener("drop", function (e) {
          e.preventDefault();
          row.classList.remove("drag-ueber");
          var ziel = +row.getAttribute("data-lw-row");
          if (dragVon == null || dragVon === ziel) return;
          var s = lwFuer(id);
          var bewegt = s.order.splice(dragVon, 1)[0];
          s.order.splice(ziel, 0, bewegt);
          dragVon = null;
          lwAufServerSpeichern(id, s);
        });
      });

      sec.querySelectorAll("button[data-lw]").forEach(function (b) {
        b.onclick = function () {
          var act = b.getAttribute("data-lw");
          var s = lwFuer(id);
          if (act === "reset") {
            s = lwStandard();
          } else if (act === "hoch" || act === "runter") {
            var pos = +b.getAttribute("data-pos");
            var ziel = act === "hoch" ? pos - 1 : pos + 1;
            if (ziel < 0 || ziel >= s.order.length) return;
            var tmp = s.order[pos]; s.order[pos] = s.order[ziel]; s.order[ziel] = tmp;
          } else if (act === "toggle") {
            var g = +b.getAttribute("data-g");
            var ix = s.hidden.indexOf(g);
            if (ix >= 0) s.hidden.splice(ix, 1);
            else if (lwAktiv(s).length > 1) s.hidden.push(g);
            else return;
          }
          lwAufServerSpeichern(id, s);
        };
      });

      sec.querySelectorAll("button[data-a]").forEach(function (b) {
        b.onclick = function () {
          var a = b.getAttribute("data-a");
          if (a === "kopieren") return kopierenMitFeedback("code-" + id, formatCode(codeVon(k)));
          if (a === "link-kopieren") return kopierenMitFeedback("link-" + id, klassenLink(k));
          if (a === "qr-beamer") { beamerKlasseId = id; zeichnen(); return; }
          if (a === "qr-download") {
            var svg = sec.querySelector(".lk-qr-box svg");
            if (!svg) return;
            var blob = new Blob([svg.outerHTML], { type: "image/svg+xml;charset=utf-8" });
            var u = URL.createObjectURL(blob);
            var dl = document.createElement("a");
            dl.href = u;
            dl.download = "recht-quest-qr-" + String(k.name || "klasse").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".svg";
            document.body.appendChild(dl); dl.click(); dl.remove();
            setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
            return;
          }
          var frage = {
            code_neu: "Neuen Klassencode erzeugen? Der alte gilt dann nicht mehr. Geräte in der Klasse bleiben drin.",
            plaetze_frei: "Alle Geräte dieser Klasse abmelden? Die Plätze werden frei, die Klassensumme wird gelöscht.",
            klasse_loeschen: "Klasse „" + k.name + "“ löschen? Alle Plätze der Klasse werden frei."
          }[a];
          if (!frage || !confirm(frage)) return;
          aktion(async function () {
            var j = await lehrer(a, { id: id });
            if (j) {
              meldung = { art: "ok", text: a === "code_neu" ? "Neuer Klassencode erzeugt." : a === "plaetze_frei" ? "Plätze freigegeben." : "Klasse gelöscht." };
              if (a === "klasse_loeschen") codeMerken(id, null);
              await fortschrittAlle();
            }
          });
        };
      });
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && beamerKlasseId != null) {
      beamerKlasseId = null;
      zeichnen();
    }
  });

  zeichnen();
  laden();
})();
