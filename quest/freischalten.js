/* Seite „Freischalten“ für Schülerinnen und Schüler: Klassencode der Lehrkraft oder gemeinsamen Klassen-Schlüssel eingeben.
   Keine Namen, keine E-Mail. Der Fortschritt bleibt auf diesem Gerät. */
(function () {
  "use strict";
  var L = window.RQ_LIZENZ, app = document.getElementById("lz"), meldung = null, laeuft = false;
  // Kommt jemand über ein Schloss in der Demo hierher, steht oben, was gesperrt ist.
  var hinweisGesperrt = "";
  var questZiel = "index.html";
  try {
    var usp = new URLSearchParams(location.search);
    var qParts = [];
    if (usp.get("lw")) qParts.push("lw=" + encodeURIComponent(usp.get("lw")));
    if (usp.get("lt")) qParts.push("lt=" + encodeURIComponent(usp.get("lt")));
    if (qParts.length) questZiel = "index.html?" + qParts.join("&");
    lernwegMerken(usp.get("lw"), usp.get("lt"));
  } catch (e) { }
  function lernwegMerken(lw, lt) {
    if (!lw && !lt) return;
    var N = 7;
    var order = [0, 1, 2, 3, 4, 5, 6];
    var hidden = [];
    var titel = "";
    if (lw && lw !== "reset") {
      var ids = String(lw).split("").map(function (c) { return parseInt(c, 10) - 1; }).filter(function (n) { return n >= 0 && n < N; });
      var seen = {};
      var neu = [];
      ids.forEach(function (n) { if (!seen[n]) { seen[n] = true; neu.push(n); } });
      if (neu.length) {
        for (var i = 0; i < N; i++) if (!seen[i]) neu.push(i);
        order = neu;
        for (var k = 0; k < N; k++) if (!seen[k]) hidden.push(k);
      } else if (!lt) {
        return;
      }
    }
    if (lt) titel = String(lt).slice(0, 60);
    try { localStorage.setItem("rq_lernweg_v1", JSON.stringify({ order: order, hidden: hidden, titel: titel })); } catch (e) { }
  }
  try { var hg = sessionStorage.getItem("rq_demo_hinweis"); if (hg) { sessionStorage.removeItem("rq_demo_hinweis"); hinweisGesperrt = hg + " ist gesperrt. "; } } catch (e) { }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function datum(ymd) { var t = String(ymd || "").split("-"); return t.length === 3 ? t[2] + "." + t[1] + "." + t[0] : ""; }
  function zeichnen() {
    var z = L.status(), h = "";
    if (meldung) h += '<p class="lz-meldung ' + meldung.art + '" role="status">' + esc(meldung.text) + "</p>";
    if (!L.aktiv) h += '<p class="lz-meldung info">Die Verbindung zur Klasse ist in dieser Fassung noch nicht eingerichtet. Die Recht Quest funktioniert trotzdem.</p>';
    if (z && !(L.demoAktiv && !L.frei())) {
      h += '<section class="lz-karte"><div class="lz-status"><span class="lz-punkt" aria-hidden="true"></span><h1>' + (z.klasse ? "Verbunden mit „" + esc(z.klasse.name) + "“" : "Freigeschaltet") + "</h1></div>"
        + "<p>Gültig bis " + esc(datum(z.bis)) + "." + (z.klasse && z.klasse.platz ? " Dein Gerät hat Platz " + (z.klasse.platz | 0) + "." : "") + "</p>"
        + '<p class="lz-muted">Deine Lehrkraft sieht nur Summen der ganzen Klasse, und erst ab 5 Geräten. Deine eigenen Ergebnisse bleiben auf diesem Gerät.</p>'
        + '<a class="lz-btn voll" href="' + esc(questZiel) + '">Zur Recht Quest</a>'
        + '<button type="button" class="lz-btn hell voll" id="lz-ab">Abmelden und Platz freigeben</button></section>'
        + '<section class="lz-karte"><h2>Anderen Code eingeben</h2>' + formular("Neuer Klassencode") + "</section>";
    } else {
      if (z && L.demoAktiv) h += '<p class="lz-meldung info">Deine Freischaltung ist abgelaufen. Ohne gültigen Code ist nur die Demo offen.</p>';
      h += '<section class="lz-karte"><h1>Klassencode eingeben</h1><p>Den Code bekommst du von deiner Lehrkraft. Er hat 8 Zeichen (Buchstaben und Ziffern).</p>'
        + formular("Klassencode oder Schlüssel") + "</section>"
        + '<section class="lz-karte"><h2>Ohne Code?</h2>' + (L.demoAktiv
          ? '<p>' + hinweisGesperrt + 'Ohne Code kannst du die Demo spielen: Bereich 1 „Recht und Staat“ (4 Themen) ist sofort offen. Mit dem Klassencode sind alle 7 Bereiche offen.</p><a class="lz-btn hell voll" href="' + esc(questZiel) + '">Demo spielen</a>'
          : '<p>Die Recht Quest kannst du auch ohne Code spielen. Mit Code ist dein Gerät mit deiner Klasse verbunden.</p><a class="lz-btn hell voll" href="' + esc(questZiel) + '">Ohne Code weiterspielen</a>') + "</section>";
    }
    h += '<p class="lz-fuss">Gespeichert wird nur auf diesem Gerät: eine zufällige Geräte-Kennung und die Freischaltung. Keine Namen, kein Tracking. <a href="lehrkraft.html">Seite für Lehrkräfte</a></p>';
    app.innerHTML = h;
    var f = document.getElementById("lz-form");
    if (f) f.addEventListener("submit", function (e) { e.preventDefault(); senden(document.getElementById("lz-code").value); });
    var ab = document.getElementById("lz-ab");
    if (ab) ab.addEventListener("click", async function () {
      if (!confirm("Abmelden? Dein Platz wird frei. Dein Fortschritt bleibt auf diesem Gerät.")) return;
      var r = await L.abmelden(); meldung = { art: r.ok ? "ok" : "err", text: r.text }; zeichnen();
    });
  }
  function formular(label) {
    return '<form id="lz-form" novalidate><label class="lz-feld" for="lz-code">' + esc(label) + '</label>'
      + '<input class="lz-eingabe" id="lz-code" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" maxlength="30" placeholder="ABCD-EFGH">'
      + '<button class="lz-btn voll" type="submit"' + (laeuft ? " disabled" : "") + ">Verbinden</button></form>";
  }
  async function senden(wert) {
    if (laeuft) return; laeuft = true;
    var r = await L.einloesen(wert);
    laeuft = false; meldung = { art: r.ok ? "ok" : "err", text: r.text }; zeichnen();
  }
  // Link mit ?code=… (z. B. aus einem QR-Code der Lehrkraft) füllt das Feld vor, schickt aber nichts ab
  L.laden().then(function () { zeichnen(); return L.checkin(false); }).then(function () {
    zeichnen();
    var m = /[?&]code=([A-Za-z0-9-]{8,9})/.exec(location.search), feld = document.getElementById("lz-code");
    if (m && feld) feld.value = m[1].toUpperCase();
  });
})();
