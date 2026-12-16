/* Seite für Lehrkräfte der Recht Quest (Vorschau) – nach dem Muster von lehrkraft.js im Buchungstrainer.
   Anmelden mit dem Lehrkraft-Schlüssel (Recht Quest oder Paket) oder mit dem persönlichen Code einer Schullizenz; mit dem Schulschlüssel legt man einmal
   den eigenen Zugang an. Klassen anlegen, Klassencode zeigen und neu erzeugen, Plätze freigeben, Klasse löschen.
   Fortschritt der Klasse NUR als Summen und erst ab 5 übenden Geräten. Keine Ergebnisse je Gerät, keine Namen, keine Spitznamen.
   Alle Anfragen tragen die App-Kennung "rq": Klassen des Buchungstrainers erscheinen hier nicht, Plätze zählen getrennt.
   Im Browser gespeichert (nur auf diesem Gerät): Geräte-Kennung, Token dieser Seite, die eigenen Klassencodes. */
(function () {
  "use strict";
  var L = window.RQ_LIZENZ, app = document.getElementById("lz");
  var P_ = "rechtsquest:lehrkraft:", K_GER = P_ + "geraet", K_TOK = P_ + "token", K_CODES = P_ + "codes";
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } }, del: function (k) { try { localStorage.removeItem(k); } catch (e) { } } };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function datum(ymd) { var t = String(ymd || "").split("-"); return t.length === 3 ? t[2] + "." + t[1] + "." + t[0] : ""; }
  var daten = null, meldung = null, laeuft = false, schulSchluessel = null, neuerCode = null, fort = {}, geladen = false;
  function geraet() {
    var g = ls.get(K_GER);
    if (!g || !/^[A-Za-z0-9-]{16,64}$/.test(g)) { g = crypto.randomUUID(); ls.set(K_GER, g); }
    return g;
  }
  function codes() { try { var c = JSON.parse(ls.get(K_CODES) || "{}"); return c && typeof c === "object" ? c : {}; } catch (e) { return {}; } }
  function codeMerken(id, code) { var c = codes(); if (code) c[id] = code; else delete c[id]; ls.set(K_CODES, JSON.stringify(c)); }
  function codeVon(k) {
    if (k.code && (!k.hinweis || k.code.slice(-4) === k.hinweis)) return k.code;
    var c = codes()[k.id];
    return c && (!k.hinweis || c.slice(-4) === k.hinweis) ? c : "";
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
  function post(pfad, d) { return L.post(pfad, d); }   // trägt immer app:"rq"
  function abmeldenLokal(f) { ls.del(K_TOK); daten = null; neuerCode = null; fort = {}; meldung = f ? { art: "err", text: f === "freigegeben" || f === "token_ungueltig" ? "Bitte melde dich neu an." : text(f) } : null; }
  async function lehrer(aktion, x) {
    var j = await post("/api/lehrer.php", Object.assign({ token: ls.get(K_TOK), geraet: geraet(), aktion: aktion, codes: codes() }, x || {}));
    if (j.ok) {
      if (j.neu && j.neu.code) codeMerken(j.neu.id, j.neu.code);
      (j.klassen || []).forEach(function (k) { if (k.code) codeMerken(k.id, k.code); });
      if (j.lizenz) daten = j;
      return j;
    }
    if (["freigegeben", "token_ungueltig", "abgelaufen", "inaktiv", "keine_lehrkraft", "anfrage", "zugang_gesperrt", "falsche_app"].indexOf(j.fehler) >= 0) abmeldenLokal(j.grund === "zugang_gesperrt" ? "zugang_gesperrt" : j.fehler);
    else meldung = { art: "err", text: text(j.fehler) };
    return null;
  }
  async function fortschrittAlle() {
    fort = {};
    var ks = daten ? daten.klassen || [] : [];
    for (var i = 0; i < ks.length; i++) { var j = await post("/api/lehrer.php", { token: ls.get(K_TOK), geraet: geraet(), aktion: "fortschritt", id: ks[i].id }); if (j.ok) fort[ks[i].id] = j; }
  }
  async function laden() {
    if (ls.get(K_TOK)) {
      var r = await post("/api/refresh.php", { token: ls.get(K_TOK), geraet: geraet() });
      if (r.ok) { ls.set(K_TOK, r.token); if (await lehrer("uebersicht")) await fortschrittAlle(); }
      else if (r.fehler !== "nicht_verfuegbar") abmeldenLokal(r.fehler);
      else meldung = { art: "err", text: TEXTE.nicht_verfuegbar };
    }
    geladen = true; zeichnen();
  }
  async function anmelden(eingabe) {
    var s = L.norm(eingabe);
    if (!s || s.length !== 16) { meldung = { art: "err", text: TEXTE.format }; return zeichnen(); }
    var j = await post("/api/activate.php", { schluessel: s, geraet: geraet() });
    if (!j.ok && j.fehler === "schulschluessel") { schulSchluessel = { code: s, offen: j.zugang_offen !== false }; meldung = null; return zeichnen(); }
    if (!j.ok) { meldung = { art: "err", text: text(j.fehler) }; return zeichnen(); }
    if (j.rolle !== "lehrer") { await post("/api/release.php", { token: j.token, geraet: geraet() }); meldung = { art: "err", text: TEXTE.keine_lehrkraft }; return zeichnen(); }
    ls.set(K_TOK, j.token); meldung = null; schulSchluessel = null;
    if (await lehrer("uebersicht")) await fortschrittAlle();
    zeichnen();
  }
  async function zugangAnlegen() {
    var j = await post("/api/schule.php", { aktion: "zugang_neu", schluessel: schulSchluessel.code, geraet: geraet() });
    if (!j.ok) { meldung = { art: "err", text: text(j.fehler) }; return zeichnen(); }
    ls.set(K_TOK, j.token); schulSchluessel = null; neuerCode = j.zugang.code; meldung = null;
    await lehrer("uebersicht"); zeichnen();
  }
  async function abmelden() {
    if (!confirm("Auf diesem Gerät abmelden? Deine Klassen bleiben bestehen.")) return;
    await post("/api/release.php", { token: ls.get(K_TOK), geraet: geraet() });
    abmeldenLokal(null); meldung = { art: "ok", text: "Abgemeldet. Deine Klassen bleiben bestehen." }; zeichnen();
  }
  function fortHtml(k) {
    var f = fort[k.id];
    if (!f) return "";
    var s = f.summe || {};
    if (s.zu_wenige) return '<div class="lz-summen"><p class="lz-muted">Fortschritt der Klasse: Summen erscheinen ab ' + (f.min | 0) + ' übenden Geräten. Einzelne Ergebnisse werden nie angezeigt.</p></div>';
    return '<div class="lz-summen" aria-label="Fortschritt der Klasse als Summe"><h3>Fortschritt der Klasse (nur Summen)</h3><dl>'
      + "<div><dt>Übende Geräte</dt><dd>" + (s.uebend | 0) + (s.prozent_uebend != null ? " (" + s.prozent_uebend + " %)" : "") + "</dd></div>"
      + "<div><dt>Ø Stufe</dt><dd>" + esc(String(s.sterne_schnitt).replace(".", ",")) + "</dd></div>"
      + "<div><dt>Ø abgeschlossene Fälle</dt><dd>" + esc(String(s.belege_schnitt).replace(".", ",")) + "</dd></div>"
      + "<div><dt>Begonnene Fälle abgeschlossen</dt><dd>" + (s.prozent_richtig != null ? s.prozent_richtig + " %" : "–") + "</dd></div>"
      + "</dl></div>";
  }
  function klasseHtml(k) {
    var code = codeVon(k);
    return '<section class="lz-karte lz-klasse" data-id="' + k.id + '"><h2>' + esc(k.name) + ' <small>' + k.belegt + (k.belegt === 1 ? " Gerät" : " Geräte") + "</small></h2>"
      + '<div class="lz-muted">Klassencode für die Schülerinnen und Schüler</div>'
      + (code ? '<div class="lz-code">' + esc(code) + "</div>" : '<p class="lz-muted">Der Klassencode ist nicht auf diesem Gerät gespeichert. „Code neu erzeugen“ zeigt einen neuen; Geräte in der Klasse bleiben drin.</p>')
      + '<p class="lz-muted">So geht es: Recht Quest öffnen, oben „Klassencode eingeben“ tippen, Code eintippen. Keine Namen nötig.</p>'
      + fortHtml(k)
      + '<div class="lz-knoepfe">'
      + (code ? '<button type="button" class="lz-btn hell klein" data-a="kopieren">Code kopieren</button>' : "")
      + '<button type="button" class="lz-btn hell klein" data-a="code_neu">Code neu erzeugen</button>'
      + (k.belegt ? '<button type="button" class="lz-btn hell klein" data-a="plaetze_frei">Plätze freigeben</button>' : "")
      + '<button type="button" class="lz-btn rot klein" data-a="klasse_loeschen">Klasse löschen</button></div></section>';
  }
  function zeichnen() {
    var h = meldung ? '<p class="lz-meldung ' + meldung.art + '" role="status">' + esc(meldung.text) + "</p>" : "";
    if (!geladen) { app.innerHTML = '<section class="lz-karte"><p role="status">Wird geladen …</p></section>'; return; }
    if (!daten) {
      if (schulSchluessel) {
        h += '<section class="lz-karte"><h1>Schullizenz</h1><p>Das ist der Schulschlüssel deiner Schule. Damit legst du einmal deinen eigenen Zugang an und bekommst einen persönlichen Code. Du siehst nur deine eigenen Klassen.</p>'
          + (schulSchluessel.offen ? '<button type="button" class="lz-btn voll" id="lz-zugang">Eigenen Zugang anlegen</button>' : '<p class="lz-meldung info">Neue Zugänge sind an deiner Schule gerade gesperrt.</p>')
          + '<button type="button" class="lz-btn hell voll" id="lz-zurueck">Anderen Schlüssel eingeben</button></section>';
      } else {
        h += '<section class="lz-karte"><h1>Anmelden</h1><p>Mit deinem Lehrkraft-Schlüssel für die Recht Quest (oder das Paket), mit dem Schulschlüssel oder mit deinem persönlichen Code.</p>'
          + '<form id="lz-form" novalidate><label class="lz-feld" for="lz-code">Schlüssel oder persönlicher Code</label>'
          + '<input class="lz-eingabe" id="lz-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30" placeholder="RQ-XXXX-XXXX-XXXX-XXXX">'
          + '<button class="lz-btn voll" type="submit">Anmelden</button></form></section>'
          + '<section class="lz-karte"><h2>Was sehe ich hier?</h2><ul class="lz-liste"><li>Klassen anlegen und den Klassencode zeigen.</li><li>Belegte Plätze sehen und freigeben.</li><li>Fortschritt nur als Summe der ganzen Klasse, erst ab 5 Geräten.</li><li>Keine Namen, keine Ergebnisse einzelner Geräte.</li></ul></section>';
      }
    } else {
      var l = daten.lizenz;
      if (neuerCode) h += '<section class="lz-karte"><h2>Dein persönlicher Code</h2><div class="lz-code">' + esc(neuerCode) + '</div><p>Schreib dir diesen Code auf. Er wird nur jetzt angezeigt. Mit ihm meldest du dich auf einem neuen Gerät an.</p><button type="button" class="lz-btn hell klein" id="lz-notiert">Ich habe den Code notiert</button></section>';
      h += '<section class="lz-karte"><div class="lz-status"><span class="lz-punkt" aria-hidden="true"></span><h1>' + esc(l.schule || "Deine Lizenz") + "</h1></div>"
        + "<p>Recht Quest" + (l.produkt === "paket" ? " (im Paket mit dem Buchungstrainer)" : "") + " · gültig bis " + esc(datum(l.gueltig_bis)) + "</p>"
        + '<div class="lz-balken" role="img" aria-label="' + l.belegt + " von " + l.plaetze + ' Plätzen belegt" data-w="' + Math.min(100, Math.round(100 * l.belegt / Math.max(1, l.plaetze))) + '"><i></i></div>'
        + '<p class="lz-muted">' + l.belegt + " von " + l.plaetze + " Plätzen der Recht Quest belegt" + (l.produkt === "paket" ? ". Der Buchungstrainer hat eigene Plätze." : ".") + "</p></section>";
      (daten.klassen || []).forEach(function (k) { h += klasseHtml(k); });
      h += '<section class="lz-karte"><h2>Neue Klasse</h2><form id="lz-neu" novalidate><label class="lz-feld" for="lz-name">Name der Klasse</label>'
        + '<input class="lz-eingabe normal" id="lz-name" maxlength="40" autocomplete="off" placeholder="zum Beispiel 3A"><button class="lz-btn voll" type="submit">Klasse anlegen</button></form></section>'
        + '<p class="lz-fuss"><button type="button" class="lz-btn hell klein" id="lz-ab">Auf diesem Gerät abmelden</button></p>';
    }
    h += '<p class="lz-fuss"><a href="index.html">Zur Recht Quest</a> · Kein Tracking. Gespeichert wird nur auf diesem Gerät.</p>';
    app.innerHTML = h;
    binden();
  }
  async function aktion(fn) { if (laeuft) return; laeuft = true; try { await fn(); } finally { laeuft = false; } zeichnen(); }
  function binden() {
    app.querySelectorAll(".lz-balken[data-w]").forEach(function (b) { b.firstChild.style.width = b.getAttribute("data-w") + "%"; });   // ohne Inline-Stil (CSP)
    var f = document.getElementById("lz-form"); if (f) f.onsubmit = function (e) { e.preventDefault(); var v = document.getElementById("lz-code").value; aktion(function () { return anmelden(v); }); };
    var z = document.getElementById("lz-zugang"); if (z) z.onclick = function () { aktion(zugangAnlegen); };
    var zr = document.getElementById("lz-zurueck"); if (zr) zr.onclick = function () { schulSchluessel = null; zeichnen(); };
    var no = document.getElementById("lz-notiert"); if (no) no.onclick = function () { neuerCode = null; zeichnen(); };
    var ab = document.getElementById("lz-ab"); if (ab) ab.onclick = function () { abmelden(); };
    var n = document.getElementById("lz-neu"); if (n) n.onsubmit = function (e) {
      e.preventDefault(); var name = document.getElementById("lz-name").value.trim();
      aktion(async function () { var j = await lehrer("klasse_neu", { name: name }); if (j) { meldung = { art: "ok", text: "Klasse „" + name + "“ angelegt. Zeig den Klassencode deiner Klasse." }; await fortschrittAlle(); } });
    };
    app.querySelectorAll(".lz-klasse").forEach(function (sec) {
      var id = +sec.getAttribute("data-id"), k = (daten.klassen || []).filter(function (x) { return x.id === id; })[0];
      sec.querySelectorAll("button[data-a]").forEach(function (b) {
        b.onclick = function () {
          var a = b.getAttribute("data-a");
          if (a === "kopieren") { try { navigator.clipboard.writeText(codeVon(k)); meldung = { art: "ok", text: "Klassencode kopiert." }; } catch (e) { } return zeichnen(); }
          var frage = { code_neu: "Neuen Klassencode erzeugen? Der alte gilt dann nicht mehr. Geräte in der Klasse bleiben drin.", plaetze_frei: "Alle Geräte dieser Klasse abmelden? Die Plätze werden frei, die Klassensumme wird gelöscht.", klasse_loeschen: "Klasse „" + k.name + "“ löschen? Alle Plätze der Klasse werden frei." }[a];
          if (!confirm(frage)) return;
          aktion(async function () {
            var j = await lehrer(a, { id: id });
            if (j) { meldung = { art: "ok", text: a === "code_neu" ? "Neuer Klassencode erzeugt." : a === "plaetze_frei" ? "Plätze freigegeben." : "Klasse gelöscht." }; if (a === "klasse_loeschen") codeMerken(id, null); await fortschrittAlle(); }
          });
        };
      });
    });
  }
  zeichnen(); laden();
})();
