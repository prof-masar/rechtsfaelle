/* Schul-Übersicht der Recht Quest für die Administration einer Schule (Vorschau 16.12.2026),
   nach dem Muster der Schul-Übersicht des Buchungstrainers.
   Anmelden mit dem Admin-Code der Schule (AD-…). Zeigt ohne Namen: belegte und freie Schülerplätze der Recht Quest, je Lehrkraft-Zugang und gesamt, Klassen, Zugänge.
   Beim Paket (Buchungstrainer + Recht Quest) stehen die Plätze je App getrennt, weil sie je App getrennt zählen.
   Zugänge sperren und freigeben, Plätze eines Zugangs freigeben (nur in der jeweiligen App), Lehrkraft-Geräte abmelden, neue Zugänge erlauben oder sperren.
   Der Admin-Code bleibt nur in diesem Browser-Tab. Keine Namen, kein Tracking. */
(function () {
  "use strict";
  var K = window.RQ_KONFIG || {};
  var K_ADMIN = "rechtsquest:schule:admin";
  var app = document.getElementById("app");
  var ss = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } },
    del: function (k) { try { sessionStorage.removeItem(k); } catch (e) { } }
  };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function datumAT(ymd) { var t = String(ymd || "").split("-"); return t.length === 3 ? t[2] + "." + t[1] + "." + t[0] : ""; }
  var ZEICHEN = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  var daten = null;       // { rq: Antwort, bt: Antwort oder null }
  var meldung = null, laeuft = false;

  async function post(d) {
    if (!K.lizenzServer) return { ok: false, fehler: "nicht_verfuegbar" };
    var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 10000);
    try {
      var r = await fetch(K.lizenzServer.replace(/\/$/, "") + "/api/schule.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d),
        mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal: ac.signal });
      var j = null; try { j = await r.json(); } catch (e) { }
      return j && typeof j === "object" ? j : { ok: false, fehler: "nicht_verfuegbar" };
    } catch (e) { return { ok: false, fehler: "nicht_verfuegbar" }; } finally { clearTimeout(to); }
  }
  var TEXTE = {
    format: "Der Admin-Code sieht so aus: AD-XXXX-XXXX-XXXX-XXXX.",
    admin_unbekannt: "Diesen Admin-Code gibt es nicht. Bitte prüfe die Schreibweise. Den Admin-Code hat die Schule mit der Lizenz bekommen.",
    falsche_app: "Dieser Admin-Code gehört zu einer Buchungstrainer-Lizenz. Bitte die Schul-Übersicht des Buchungstrainers öffnen.",
    inaktiv: "Diese Lizenz ist gesperrt.",
    zu_viele_versuche: "Zu viele Versuche. Bitte warte 15 Minuten.",
    zugang_unbekannt: "Diesen Zugang gibt es nicht mehr.",
    nicht_verfuegbar: "Keine Verbindung zum Lizenzserver. Bitte versuche es gleich noch einmal.",
    fehler: "Das hat nicht geklappt. Bitte versuche es noch einmal."
  };
  function text(f) { return TEXTE[f] || TEXTE.fehler; }
  var STATUS = { aktiv: "gültig", abgelaufen: "abgelaufen", noch_nicht_gueltig: "gilt noch nicht", inaktiv: "gesperrt" };
  function norm(e) {
    var s = String(e || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (s.length === 18 && s.indexOf("AD") === 0) s = s.slice(2);
    if (s.length !== 16) return null;
    for (var i = 0; i < s.length; i++) if (ZEICHEN.indexOf(s[i]) < 0) return null;
    return "AD-" + s.match(/.{4}/g).join("-");
  }

  /** Übersicht laden: Recht Quest, beim Paket zusätzlich Buchungstrainer. */
  async function laden(aktion, x, appWunsch) {
    var a = appWunsch || "rq";
    var j = await post(Object.assign({ aktion: aktion || "admin_uebersicht", admin: ss.get(K_ADMIN), app: a }, x || {}));
    if (!j.ok) {
      if (["admin_unbekannt", "inaktiv", "falsche_app"].indexOf(j.fehler) >= 0) { ss.del(K_ADMIN); daten = null; }
      meldung = { art: "err", text: text(j.fehler) };
      return null;
    }
    if (!daten) daten = { rq: null, bt: null };
    daten[a] = j;
    if (a === "rq") {
      if (j.schule.produkt === "paket") {
        var b = await post({ aktion: "admin_uebersicht", admin: ss.get(K_ADMIN), app: "bt" });
        daten.bt = b.ok ? b : null;
      } else daten.bt = null;
    }
    return j;
  }

  function plaetzeBlock(A, name, kennung) {
    var S = A.schule, app = null;
    (S.apps || []).forEach(function (x) { if (x.app === kennung) app = x; });
    var belegt = app ? app.belegt : S.belegt, plaetze = S.plaetze, frei = Math.max(0, plaetze - belegt);
    var voll = belegt >= plaetze, pz = Math.min(100, Math.round(belegt / Math.max(1, plaetze) * 100));
    var Z = A.zugaenge || [];
    var zeilen = Z.map(function (z) {
      return '<tr><th scope="row">Zugang ' + z.nr + '</th><td>…-' + esc(z.hinweis) + '</td><td class="' + (z.status === "gesperrt" ? "su-gesperrt" : "su-aktiv") + '">' + (z.status === "gesperrt" ? "gesperrt" : "aktiv") + "</td>"
        + '<td class="z">' + z.klassen + '</td><td class="z">' + z.belegt + '</td><td class="z">' + z.geraete + "</td>"
        + '<td class="su-aktionen"><div class="knoepfe">'
        + (z.status === "gesperrt" ? '<button type="button" class="su-link" data-a="freigeben" data-id="' + z.id + '">Freigeben</button>' : '<button type="button" class="su-link rot" data-a="sperren" data-id="' + z.id + '">Sperren</button>')
        + (z.belegt ? '<button type="button" class="su-link" data-a="plaetze" data-id="' + z.id + '" data-app="' + kennung + '">Plätze freigeben</button>' : "")
        + (z.geraete ? '<button type="button" class="su-link" data-a="geraete" data-id="' + z.id + '" data-app="' + kennung + '">Lehrkraft-Geräte abmelden</button>' : "")
        + "</div></td></tr>";
    }).join("");
    return '<section class="lz-karte su-app" aria-label="Plätze ' + esc(name) + '"><h2>' + esc(name) + "</h2>"
      + '<div class="su-plaetze"><span class="zahl" data-belegt="' + kennung + '">' + belegt + " von " + plaetze + '</span><span>Schülerplätzen belegt · <b data-frei="' + kennung + '">' + frei + " frei</b></span></div>"
      + '<div class="su-balken' + (voll ? " voll" : "") + '" role="img" aria-label="' + belegt + " von " + plaetze + " Plätzen belegt" + (voll ? ", voll" : "") + '"><i style="width:' + pz + '%"></i></div>'
      + '<p class="lz-muted">' + (app ? app.klassen : S.klassen) + " von " + S.max_klassen + " Klassen angelegt.</p>"
      + (voll ? '<p class="su-voll"><strong>Voll:</strong> Alle Plätze sind belegt. Neue Schülergeräte bekommen die Meldung „voll“.</p>' : "")
      + (Z.length ? '<div class="su-tabwrap"><table class="su-tab su-zug"><caption class="lz-muted" style="text-align:left">Je Lehrkraft-Zugang (ohne Namen)</caption><thead><tr><th scope="col">Zugang</th><th scope="col">Code-Ende</th><th scope="col">Status</th><th scope="col" class="z">Klassen</th><th scope="col" class="z">Plätze belegt</th><th scope="col" class="z">Lehrkraft-Geräte</th><th scope="col">Ändern</th></tr></thead><tbody>' + zeilen + "</tbody></table></div>"
        : '<p class="lz-muted">Noch hat keine Lehrkraft einen Zugang angelegt.</p>')
      + "</section>";
  }

  function zeichnen() {
    var m = meldung ? '<p class="lz-meldung ' + meldung.art + '" role="status">' + esc(meldung.text) + "</p>" : "";
    var fuss = '<p class="lz-fuss"><a href="lehrkraft.html">Seite für Lehrkräfte</a> · <a href="index.html">Zur Recht Quest</a> · Keine Namen, kein Tracking.</p>';
    if (!daten || !daten.rq) {
      app.innerHTML = '<section class="lz-karte"><h1>Mit dem Admin-Code öffnen</h1>'
        + "<p>Hier sieht die Administration der Schule, wie viele Schülerplätze der Recht Quest belegt und frei sind, je Lehrkraft-Zugang und gesamt. Es gibt keine Namen: Zugänge haben nur eine Nummer.</p>"
        + m + '<form id="anmform" novalidate><label class="lz-feld" for="admincode">Admin-Code</label>'
        + '<input class="lz-eingabe" id="admincode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30" placeholder="AD-XXXX-XXXX-XXXX-XXXX">'
        + '<button class="lz-btn voll" type="submit">Übersicht öffnen</button></form>'
        + '<p class="lz-muted">Den Admin-Code hat die Schule mit der Lizenz bekommen (E-Mail zur Lieferung). Er bleibt nur in diesem Browser-Tab. Lehrkräfte brauchen ihn nicht.</p></section>' + fuss;
      document.getElementById("anmform").onsubmit = async function (ev) {
        ev.preventDefault(); if (laeuft) return;
        var c = norm(document.getElementById("admincode").value);
        if (!c) { meldung = { art: "err", text: TEXTE.format }; zeichnen(); return; }
        laeuft = true; ss.set(K_ADMIN, c); meldung = null;
        try { await laden(); } finally { laeuft = false; }
        zeichnen();
      };
      return;
    }
    var S = daten.rq.schule, paket = S.produkt === "paket";
    var h = m;
    h += '<section class="lz-karte"><h1>' + esc(S.name || "Schule") + "</h1><dl class=\"su-fakten\">"
      + "<dt>Lizenz</dt><dd>" + (paket ? "Paket: Buchungstrainer + Recht Quest" : "Recht Quest") + "</dd>"
      + "<dt>Status</dt><dd>" + esc(STATUS[S.status] || S.status) + "</dd>"
      + "<dt>Gültig</dt><dd>" + esc(datumAT(S.gueltig_von)) + " bis " + esc(datumAT(S.gueltig_bis)) + "</dd>"
      + "<dt>Lehrkraft-Zugänge</dt><dd>" + S.zugaenge + " von " + S.max_zugaenge + (S.zugang_offen ? "" : " · neue Zugänge gesperrt") + "</dd></dl>"
      + '<div class="knoepfe"><button type="button" class="lz-btn hell klein" id="neuladen">Neu laden</button> '
      + '<button type="button" class="lz-btn hell klein" id="offenwechsel">' + (S.zugang_offen ? "Neue Zugänge sperren" : "Neue Zugänge wieder erlauben") + "</button> "
      + '<button type="button" class="lz-btn hell klein" id="schliessen">Schließen</button></div>'
      + (paket ? '<p class="lz-muted">Beim Paket zählen die Plätze in jeder App eigens: ' + S.plaetze + " Plätze im Buchungstrainer und " + S.plaetze + " Plätze in der Recht Quest.</p>" : "")
      + "</section>";
    h += plaetzeBlock(daten.rq, paket ? "Recht Quest" : "Schülerplätze der Recht Quest", "rq");
    if (paket && daten.bt) h += plaetzeBlock(daten.bt, "Buchungstrainer", "bt");
    app.innerHTML = h + fuss;
    binden();
  }

  function zugang(A, id) { var z = null; ((A && A.zugaenge) || []).forEach(function (x) { if (x.id === id) z = x; }); return z; }

  function binden() {
    document.getElementById("schliessen").onclick = function () { ss.del(K_ADMIN); daten = null; meldung = { art: "ok", text: "Geschlossen. Der Admin-Code ist aus diesem Tab entfernt." }; zeichnen(); };
    document.getElementById("neuladen").onclick = async function () { if (laeuft) return; laeuft = true; meldung = null; try { if (await laden()) meldung = { art: "ok", text: "Übersicht neu geladen." }; } finally { laeuft = false; } zeichnen(); };
    document.getElementById("offenwechsel").onclick = async function () {
      if (laeuft) return;
      var offen = !daten.rq.schule.zugang_offen;
      if (!offen && !confirm("Neue Zugänge sperren?\n\nMit dem Schulschlüssel kann dann keine weitere Lehrkraft einen Zugang anlegen. Bestehende Zugänge arbeiten weiter.")) return;
      laeuft = true;
      try { if (await laden("admin_neue_zugaenge", { offen: offen })) meldung = { art: "ok", text: offen ? "Neue Zugänge sind wieder erlaubt." : "Neue Zugänge sind gesperrt." }; } finally { laeuft = false; }
      zeichnen();
    };
    Array.prototype.forEach.call(app.querySelectorAll("[data-a]"), function (b) {
      b.onclick = async function () {
        if (laeuft) return;
        var id = +b.getAttribute("data-id"), a = b.getAttribute("data-a"), kennung = b.getAttribute("data-app") || "rq";
        var z = zugang(daten[kennung], id) || zugang(daten.rq, id);
        var appName = kennung === "bt" ? "Buchungstrainer" : "Recht Quest";
        var frage = { sperren: "Zugang " + z.nr + " sperren?\n\nDie Lehrkraft kann ihre Klassen dann nicht mehr verwalten. Du kannst den Zugang jederzeit wieder freigeben.",
          plaetze: "Alle " + z.belegt + " Plätze von Zugang " + z.nr + " in der App „" + appName + "“ freigeben?\n\nDie Schülergeräte müssen den Klassencode danach neu eingeben.",
          geraete: "Alle " + z.geraete + " Lehrkraft-Geräte von Zugang " + z.nr + " in der App „" + appName + "“ abmelden?" }[a];
        if (frage && !confirm(frage)) return;
        laeuft = true;
        try {
          var j;
          if (a === "sperren" || a === "freigeben") j = await laden("admin_zugang", { id: id, status: a === "sperren" ? "gesperrt" : "aktiv" }, "rq");
          else j = await laden(a === "plaetze" ? "admin_plaetze_frei" : "admin_geraete_ab", { id: id }, kennung);
          if (j && a !== "sperren" && a !== "freigeben" && kennung === "bt" && daten.rq.schule.produkt === "paket") { /* BT-Zahlen stehen in j */ daten.bt = j; await laden(); }
          else if (j && kennung === "rq") { /* neu geladen */ }
          if (j && daten.rq.schule.produkt === "paket" && kennung !== "bt") await laden();
          if (j) meldung = { art: "ok", text: a === "sperren" ? "Zugang " + z.nr + " ist gesperrt." : a === "freigeben" ? "Zugang " + z.nr + " ist wieder freigegeben."
            : a === "plaetze" ? "Plätze von Zugang " + z.nr + " in der App „" + appName + "“ freigegeben." : "Lehrkraft-Geräte von Zugang " + z.nr + " abgemeldet." };
        } finally { laeuft = false; }
        zeichnen();
      };
    });
  }

  (async function () {
    if (ss.get(K_ADMIN)) await laden();
    zeichnen();
  })();
})();
