/* Lehrerversion der Recht Quest (Vorschau) – Themenauswahl, Beamer-Ansicht, Lösungsansicht.
   Ohne Server, ohne Schülerdaten, ohne Namen, kein Tracking. Freischaltung wie in der Recht Quest: ohne gültigen Code nur die Demo
   (erste 4 Themen offen, alles andere sichtbar, aber gesperrt). Alle Inhalte stammen unverändert aus den Falldaten. */
(function () {
  "use strict";
  var D = window.RQ_LEHRER, L = window.RQ_LIZENZ;
  var seite = document.body.getAttribute("data-lv-seite");
  var app = document.getElementById("lv");

  function el(tag, attrs, kinder) {
    var n = document.createElement(tag), k;
    for (k in (attrs || {})) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "text") n.textContent = v;
      else if (k === "class") n.className = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    (kinder || []).forEach(function (c) { if (c == null) return; n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function leeren(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  var SCHLOSS = "M5 7V5a3 3 0 0 1 6 0v2h.5A1.5 1.5 0 0 1 13 8.5v5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 13.5v-5A1.5 1.5 0 0 1 4.5 7H5Zm1.5 0h3V5a1.5 1.5 0 0 0-3 0v2Z";
  function schloss(cls) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 16 16"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false"); s.setAttribute("class", "rq-schloss" + (cls ? " " + cls : ""));
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("fill", "currentColor"); p.setAttribute("d", SCHLOSS);
    s.appendChild(p); return s;
  }
  function schlossZeile() { return el("span", { class: "rq-zu" }, [schloss(), el("span", { text: "Gesperrt · mit Klassencode" })]); }
  function codeUrl(was) { try { sessionStorage.setItem("rq_demo_hinweis", was || "Das"); } catch (e) { } return "freischalten.html"; }

  function params() {
    var q = {}, s = location.search.replace(/^\?/, "");
    s.split("&").forEach(function (t) { if (!t) return; var p = t.split("="); q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || "").replace(/\+/g, " ")); });
    return q;
  }
  function themaAusCode(code) { var F = D.nachCode[code]; return F ? F.thema : null; }

  /* ---------- Gesetzestexte ---------- */
  function absatzKnoten(a) {
    var box = el("div", { class: "lv-para-abs" });
    if (a.n) box.appendChild(el("p", { class: "lv-para-nr", text: "(" + a.n + ")" }));
    (a.b || []).forEach(function (bl) {
      if (bl.length < 2) { box.appendChild(el("p", { class: "lv-para-p", text: bl[0] })); return; }
      var lvl = Math.min(Number(bl[2]) || 1, 4);
      box.appendChild(el("p", { class: "lv-para-li lv-lvl" + lvl }, [bl[0] ? el("span", { class: "lv-para-sym", text: bl[0] + " " }) : null, bl[1]]));
    });
    return box;
  }
  function gesetzBlock(quelle) {
    /* Eine Quellenangabe des Falls, z. B. „§ 49 Verwaltungsstrafgesetz (VStG)“: Angabe wörtlich, darunter der Wortlaut aus RIS/EUR-Lex. */
    var box = el("div", { class: "lv-gesetz" });
    box.appendChild(el("p", { class: "lv-gesetz-quelle", text: quelle }));
    var hits = D.zitate(quelle), gesehen = {};
    hits.forEach(function (it) {
      var key = window.RQParagraphen.key(it);
      if (gesehen[key]) return; gesehen[key] = true;
      var d = D.wortlaut(it); if (!d) return;
      var auswahl = D.absatzAuswahl(quelle, key, d);
      var det = el("details", { class: "lv-para" });
      det.appendChild(el("summary", { text: "Gesetzestext: " + D.zitatText(quelle, it) + " " + it.gesetz }));
      var inhalt = el("div", { class: "lv-para-inhalt" });
      inhalt.appendChild(el("p", { class: "lv-para-name", text: D.gesetzName(it) + (d.t ? " – " + d.t : "") }));
      (d.a || []).forEach(function (a) {
        if (auswahl.abs && !(a.n && auswahl.abs.indexOf(String(a.n)) >= 0)) return;   // nur die im Zitat angegebenen Absätze
        inhalt.appendChild(absatzKnoten(a));
      });
      if (auswahl.abs) det.setAttribute("data-absaetze", auswahl.abs.join(","));
      else det.setAttribute("data-absaetze", "alle");
      var P = D.paraData();
      if (d.l) inhalt.appendChild(el("p", { class: "lv-para-stand" }, ["Stand: " + P.stand + " · ", el("a", { href: d.l, target: "_blank", rel: "noopener noreferrer", text: d.q !== "EUR-Lex" ? "Im RIS ansehen" : "In EUR-Lex ansehen" })]));
      det.appendChild(inhalt);
      box.appendChild(det);
    });
    return box;
  }
  function gesetzeListe(f) {
    var liste = el("div", { class: "lv-gesetze" });
    (f.quellen || []).forEach(function (q) { liste.appendChild(gesetzBlock(q)); });
    return liste;
  }

  /* ---------- Gesperrt ---------- */
  function gesperrtSeite(was, zurueck) {
    leeren(app);
    app.appendChild(el("section", { class: "lv-gesperrt" }, [
      schloss("riesig"),
      el("h1", { text: "Gesperrt" }),
      el("p", { text: (was || "Das") + " ist in der Demo gesperrt. Mit einem Klassencode oder einer Lizenz für die Recht Quest sind alle Bereiche offen." }),
      el("a", { class: "lv-btn", href: codeUrl(was), text: "Klassencode eingeben" }),
      el("p", {}, [el("a", { href: zurueck || "lehrerversion.html", text: "Zurück zur Themenauswahl" })])
    ]));
  }

  /* ================= Themenauswahl ================= */
  function artText(F) { return F.lang ? "Langer Fall" : F.muster ? "Musterfall" : "Kurzfall " + F.code; }
  function themenAuswahl() {
    leeren(app);
    var demo = D.demoAn();
    app.appendChild(el("div", { class: "lv-titel" }, [
      el("h1", { text: "Lehrerversion" }),
      el("p", { class: "lv-muted", text: "Thema wählen, dann am Beamer zeigen oder die Lösungen nachlesen." })
    ]));
    if (demo) {
      app.appendChild(el("section", { class: "rq-demo-box" }, [
        el("h2", { text: "Demo" }),
        el("p", { text: "Ohne Code sind die ersten 4 Themen offen: " + D.demoThemen.map(function (T) { return T.name; }).join(", ") + ". Mit einem Klassencode oder einer Lizenz für die Recht Quest sind alle Bereiche offen." }),
        el("a", { class: "rq-demo-btn", href: codeUrl("Die Lehrerversion"), text: "Klassencode eingeben" })
      ]));
    } else if (L && L.demoAktiv) {
      app.appendChild(el("p", { class: "lv-frei", text: "Freigeschaltet: alle Bereiche offen." }));
    }
    D.bereiche.forEach(function (B) {
      var bZu = D.bereichZu(B);
      var sec = el("section", { class: "lv-bereich" + (bZu ? " rq-gesperrt" : ""), "aria-labelledby": "lv-b" + B.nr });
      sec.appendChild(el("h2", { id: "lv-b" + B.nr }, [B.name, bZu ? schlossZeile() : null]));
      if (B.zeile) sec.appendChild(el("p", { class: "lv-muted", text: B.zeile }));
      B.themen.forEach(function (T) {
        var zu = D.themaZu(T);
        var karte = el("div", { class: "lv-thema" + (zu ? " rq-gesperrt" : "") });
        karte.appendChild(el("h3", { text: T.name }));
        if (T.sub) karte.appendChild(el("p", { class: "lv-muted", text: T.sub }));
        karte.appendChild(el("p", { class: "lv-anzahl", text: T.faelle.length + (T.faelle.length === 1 ? " Fall" : " Fälle") }));
        if (zu) {
          karte.appendChild(el("a", { class: "lv-thema-zu", href: codeUrl("Dieses Thema"), "aria-label": T.name + ", gesperrt, führt zur Code-Eingabe" }, [schlossZeile()]));
        } else {
          var c = encodeURIComponent(T.faelle[0].code);
          karte.appendChild(el("div", { class: "lv-knoepfe" }, [
            el("a", { class: "lv-btn", href: "beamer.html?fall=" + c, text: "Am Beamer zeigen" }),
            el("a", { class: "lv-btn hell", href: "loesungen.html?fall=" + c, text: "Lösungen für die Lehrkraft" })
          ]));
        }
        sec.appendChild(karte);
      });
      app.appendChild(sec);
    });
    app.appendChild(el("p", { class: "lv-fuss" }, [el("a", { href: "lehrkraft.html", text: "Zur Seite für Lehrkräfte" }), " · ", el("a", { href: "index.html", text: "Zur Recht Quest" }), " · Kein Tracking. Es werden keine Schülerdaten erfasst."]));
  }

  /* ================= Beamer ================= */
  var bm = { F: null, s: 0, geloest: false, z: {} };
  function bmLaden() {
    var q = params(), F = D.nachCode[q.fall || ""];
    if (!F) { var T0 = D.bereiche[0].themen[0]; F = T0.faelle[0]; }
    if (D.themaZu(F.thema)) { gesperrtSeite("Dieses Thema"); return; }
    bm.F = F; bm.s = Math.max(0, Math.min(F.daten.schritte.length - 1, parseInt(q.s, 10) || 0)); bm.geloest = false;
    bmZeichnen();
  }
  function bmUrl(F, s) { return "beamer.html?fall=" + encodeURIComponent(F.code) + (s ? "&s=" + s : ""); }
  function bmGehen(F, s) { history.replaceState(null, "", bmUrl(F, s)); bm.F = F; bm.s = s || 0; bm.geloest = false; bmZeichnen(); window.scrollTo(0, 0); }
  function zaehlerKey() { return bm.F.code + "#" + bm.s; }

  function bmZeichnen() {
    leeren(app);
    var F = bm.F, f = F.daten, T = F.thema, S = f.schritte[bm.s], n = f.schritte.length;
    var kopf = el("header", { class: "bm-kopf" }, [
      el("a", { class: "bm-zurueck", href: "lehrerversion.html", text: "← Themen" }),
      el("div", { class: "bm-ort" }, [el("span", { text: T.bereich.name + " · " + T.name }), el("span", { class: "bm-pos", text: "Fall " + F.nr + " von " + T.faelle.length })]),
      el("a", { class: "bm-zurueck", href: "loesungen.html?fall=" + encodeURIComponent(F.code), text: "Lösungen" })
    ]);
    app.appendChild(kopf);
    var art = el("article", { class: "bm-fall" });
    art.appendChild(el("p", { class: "bm-art", text: artText(F) + (n > 1 ? " · Schritt " + (bm.s + 1) + " von " + n : "") }));
    art.appendChild(el("h1", { class: "bm-titel", text: f.titel }));
    var bild = bm.s === 0 ? f.bild : (S.bild || f.bild);
    var inhalt = el("div", { class: "bm-inhalt" + (bild ? " mit-bild" : "") });
    var texte = el("div", { class: "bm-texte" });
    if (bm.s === 0 || !S.zusatz) texte.appendChild(el("p", { class: "bm-sachverhalt", text: f.einleitung }));
    if (S.zusatz) texte.appendChild(el("p", { class: "bm-sachverhalt bm-zusatz", text: S.zusatz }));
    if (S.abschnitt && F.lang) texte.appendChild(el("p", { class: "bm-abschnitt", text: S.abschnitt }));
    texte.appendChild(el("p", { class: "bm-frage", text: S.text }));
    inhalt.appendChild(texte);
    if (bild) inhalt.appendChild(el("img", { class: "bm-bild", src: bild, alt: (bm.s === 0 ? f.bild_alt : S.bild_alt) || "" }));
    art.appendChild(inhalt);

    var richtigIdx = -1;
    S.optionen.forEach(function (o, i) { if (o.richtig) richtigIdx = i; });
    var zk = zaehlerKey(); bm.z[zk] = bm.z[zk] || S.optionen.map(function () { return 0; });
    var liste = el("ol", { class: "bm-optionen" + (bm.geloest ? " geloest" : "") });
    S.optionen.forEach(function (o, i) {
      var li = el("li", { class: "bm-opt" + (bm.geloest ? (o.richtig ? " richtig" : " falsch") : "") });
      li.appendChild(el("span", { class: "bm-buchstabe", text: String.fromCharCode(65 + i), "aria-hidden": "true" }));
      li.appendChild(el("span", { class: "bm-opt-text", text: o.text }));
      var z = el("span", { class: "bm-zaehler" });
      var zahl = el("output", { class: "bm-zahl", "aria-label": "Stimmen für " + String.fromCharCode(65 + i), text: String(bm.z[zk][i]) });
      z.appendChild(el("button", { type: "button", class: "bm-pm", "aria-label": "Eine Stimme weniger für " + String.fromCharCode(65 + i), text: "−", onclick: function () { if (bm.z[zk][i] > 0) bm.z[zk][i]--; zahl.textContent = String(bm.z[zk][i]); } }));
      z.appendChild(zahl);
      z.appendChild(el("button", { type: "button", class: "bm-pm", "aria-label": "Eine Stimme mehr für " + String.fromCharCode(65 + i), text: "+", onclick: function () { bm.z[zk][i]++; zahl.textContent = String(bm.z[zk][i]); } }));
      li.appendChild(z);
      if (bm.geloest && o.richtig) li.appendChild(el("span", { class: "bm-marke", text: "Richtig" }));
      liste.appendChild(li);
    });
    art.appendChild(liste);

    if (!bm.geloest) {
      art.appendChild(el("p", { class: "bm-hinweis", text: "Die Klasse stimmt per Handzeichen ab. Die Stimmen können mit + und − gezählt werden." }));
      art.appendChild(el("div", { class: "bm-aktion" }, [el("button", { type: "button", class: "lv-btn gross", id: "bm-loesung", text: "Lösung zeigen", onclick: function () { bm.geloest = true; bmZeichnen(); var l = document.getElementById("bm-lsg"); if (l) l.focus(); } })]));
    } else {
      var lsg = el("section", { class: "bm-loesung", id: "bm-lsg", tabindex: "-1", "aria-labelledby": "bm-lsg-h" });
      lsg.appendChild(el("div", { class: "bm-aktion" }, [el("h2", { id: "bm-lsg-h", text: "Lösung" }), el("button", { type: "button", class: "lv-btn hell", id: "bm-loesung-zu", text: "Lösung ausblenden", onclick: function () { bm.geloest = false; bmZeichnen(); } })]));
      var r = S.optionen[richtigIdx];
      lsg.appendChild(el("p", { class: "bm-richtig", text: String.fromCharCode(65 + richtigIdx) + ": " + r.text }));
      if (r.feedback) lsg.appendChild(el("p", { class: "bm-begruendung", text: r.feedback }));
      if (S.theorie) { lsg.appendChild(el("h3", { text: "Erklärung" })); lsg.appendChild(el("p", { class: "bm-begruendung", text: S.theorie })); }
      lsg.appendChild(el("h3", { text: "Paragraphen" }));
      lsg.appendChild(gesetzeListe(f));
      if (bm.s === n - 1) bmAbschluss(lsg, f, F);
      art.appendChild(lsg);
    }
    app.appendChild(art);

    /* Navigation */
    var nav = el("nav", { class: "bm-nav", "aria-label": "Navigation" });
    var prev = null, next = null;
    if (bm.s > 0) prev = { t: "← Voriger Schritt", f: F, s: bm.s - 1 };
    else if (F.nr > 1) { var PF = T.faelle[F.nr - 2]; prev = { t: "← Voriger Fall", f: PF, s: 0 }; }
    if (bm.geloest && bm.s < n - 1) next = { t: "Nächster Schritt →", f: F, s: bm.s + 1 };
    else if (F.nr < T.faelle.length) { var NF = T.faelle[F.nr]; next = { t: "Nächster Fall →", f: NF, s: 0 }; }
    if (prev) nav.appendChild(el("button", { type: "button", class: "lv-btn hell", text: prev.t, onclick: (function (p) { return function () { bmGehen(p.f, p.s); }; })(prev) }));
    else nav.appendChild(el("span"));
    nav.appendChild(el("a", { class: "lv-btn hell", href: "lehrerversion.html", text: "Themenauswahl" }));
    if (next) nav.appendChild(el("button", { type: "button", class: "lv-btn", text: next.t, onclick: (function (p) { return function () { bmGehen(p.f, p.s); }; })(next) }));
    else if (!bm.geloest && bm.s < n - 1) nav.appendChild(el("span"));
    else nav.appendChild(el("span"));
    app.appendChild(nav);
    document.title = "Beamer: " + f.titel + " – Recht Quest Lehrerversion";
  }
  function bmAbschluss(box, f, F) {
    if (f.urteil) {
      box.appendChild(el("h3", { text: "Urteil" }));
      if (f.urteil.spruch) box.appendChild(el("p", { class: "bm-begruendung", text: f.urteil.spruch }));
      if (f.urteil.strafe) box.appendChild(el("p", { class: "bm-begruendung", text: f.urteil.strafe }));
      (f.urteil.begruendung || []).forEach(function (b) { box.appendChild(el("p", { class: "bm-begruendung", text: b })); });
    }
    if (f.ergebnis) {
      box.appendChild(el("h3", { text: "Ergebnis" }));
      if (f.ergebnis.art) box.appendChild(el("p", { class: "bm-richtig", text: f.ergebnis.art }));
      if (f.ergebnis.inhalt) box.appendChild(el("p", { class: "bm-begruendung", text: f.ergebnis.inhalt }));
      (f.ergebnis.begruendung || []).forEach(function (b) { box.appendChild(el("p", { class: "bm-begruendung", text: b })); });
    }
  }

  /* ================= Lösungsansicht ================= */
  function lsLaden() {
    var q = params(), F = D.nachCode[q.fall || ""];
    if (!F) F = D.bereiche[0].themen[0].faelle[0];
    var T = F.thema;
    if (D.themaZu(T)) { gesperrtSeite("Dieses Thema"); return; }
    leeren(app);
    app.appendChild(el("p", { class: "lv-zurueck" }, [el("a", { href: "lehrerversion.html", text: "← Themenauswahl" })]));
    app.appendChild(el("div", { class: "lv-titel" }, [
      el("p", { class: "lv-muted", text: T.bereich.name }),
      el("h1", { text: T.name }),
      T.sub ? el("p", { class: "lv-muted", text: T.sub }) : null,
      el("p", { class: "lv-muted", text: "Lösungen für die Lehrkraft · " + T.faelle.length + (T.faelle.length === 1 ? " Fall" : " Fälle") })
    ]));
    app.appendChild(el("p", {}, [el("a", { class: "lv-btn", href: "beamer.html?fall=" + encodeURIComponent(T.faelle[0].code), text: "Dieses Thema am Beamer zeigen" })]));
    /* Sprungliste */
    var sprung = el("nav", { class: "ls-sprung", "aria-label": "Fälle in diesem Thema" });
    T.faelle.forEach(function (X) { sprung.appendChild(el("a", { href: "#fall-" + X.code, text: X.code })); });
    app.appendChild(sprung);
    T.faelle.forEach(function (X) { app.appendChild(lsFall(X)); });
    var nav = el("nav", { class: "bm-nav", "aria-label": "Themen" });
    var alle = []; D.bereiche.forEach(function (B) { B.themen.forEach(function (TT) { if (!D.themaZu(TT)) alle.push(TT); }); });
    var i = alle.indexOf(T);
    nav.appendChild(i > 0 ? el("a", { class: "lv-btn hell", href: "loesungen.html?fall=" + encodeURIComponent(alle[i - 1].faelle[0].code), text: "← " + alle[i - 1].name }) : el("span"));
    nav.appendChild(i < alle.length - 1 ? el("a", { class: "lv-btn hell", href: "loesungen.html?fall=" + encodeURIComponent(alle[i + 1].faelle[0].code), text: alle[i + 1].name + " →" }) : el("span"));
    app.appendChild(nav);
    app.appendChild(el("p", { class: "lv-fuss" }, [el("a", { href: "lehrerversion.html", text: "Zur Themenauswahl" })]));
    document.title = "Lösungen: " + T.name + " – Recht Quest Lehrerversion";
    if (location.hash) { var z = document.getElementById(location.hash.slice(1)); if (z) z.scrollIntoView(); }
    else if (q.fall && F.nr > 1) { var zz = document.getElementById("fall-" + F.code); if (zz) zz.scrollIntoView(); }
  }
  function lsFall(X) {
    var f = X.daten;
    var sec = el("section", { class: "ls-fall", id: "fall-" + X.code });
    sec.appendChild(el("p", { class: "bm-art", text: artText(X) }));
    sec.appendChild(el("h2", { text: f.titel }));
    sec.appendChild(el("h3", { text: "Fall" }));
    sec.appendChild(el("p", { class: "ls-text", text: f.einleitung }));
    f.schritte.forEach(function (S, i) {
      var b = el("div", { class: "ls-schritt" });
      if (f.schritte.length > 1) b.appendChild(el("p", { class: "ls-schritt-nr", text: "Schritt " + (i + 1) + " von " + f.schritte.length + (S.abschnitt ? " · " + S.abschnitt : "") }));
      if (S.zusatz) { b.appendChild(el("h3", { text: "Weiter im Fall" })); b.appendChild(el("p", { class: "ls-text", text: S.zusatz })); }
      b.appendChild(el("h3", { text: "Rechtsfrage" }));
      b.appendChild(el("p", { class: "ls-frage", text: S.text }));
      b.appendChild(el("h3", { text: "Antwortmöglichkeiten" }));
      var ol = el("ol", { class: "ls-optionen" });
      S.optionen.forEach(function (o, j) {
        ol.appendChild(el("li", { class: o.richtig ? "richtig" : "" }, [el("span", { text: String.fromCharCode(65 + j) + ": " + o.text }), o.richtig ? el("span", { class: "ls-marke", text: "richtig" }) : null]));
      });
      b.appendChild(ol);
      var r = S.optionen.filter(function (o) { return o.richtig; })[0];
      b.appendChild(el("h3", { text: "Lösung und Begründung" }));
      if (r) {
        b.appendChild(el("p", { class: "ls-richtig", text: String.fromCharCode(65 + S.optionen.indexOf(r)) + ": " + r.text }));
        if (r.feedback) b.appendChild(el("p", { class: "ls-text", text: r.feedback }));
      }
      if (S.theorie) { b.appendChild(el("h4", { text: "Erklärung" })); b.appendChild(el("p", { class: "ls-text", text: S.theorie })); }
      sec.appendChild(b);
    });
    var ende = el("div", { class: "ls-ende" });
    bmAbschlussTexte(ende, f);
    sec.appendChild(ende);
    sec.appendChild(el("h3", { text: "Gesetzestext und Paragraphen" }));
    sec.appendChild(gesetzeListe(f));
    sec.appendChild(el("p", { class: "ls-beamer" }, [el("a", { href: "beamer.html?fall=" + encodeURIComponent(X.code), text: "Diesen Fall am Beamer zeigen" })]));
    return sec;
  }
  function bmAbschlussTexte(box, f) {
    if (f.urteil) {
      box.appendChild(el("h3", { text: "Urteil" }));
      if (f.urteil.spruch) box.appendChild(el("p", { class: "ls-text", text: f.urteil.spruch }));
      if (f.urteil.strafe) box.appendChild(el("p", { class: "ls-text", text: f.urteil.strafe }));
      (f.urteil.begruendung || []).forEach(function (b) { box.appendChild(el("p", { class: "ls-text", text: b })); });
    }
    if (f.ergebnis) {
      box.appendChild(el("h3", { text: "Ergebnis" }));
      if (f.ergebnis.art) box.appendChild(el("p", { class: "ls-richtig", text: f.ergebnis.art }));
      if (f.ergebnis.inhalt) box.appendChild(el("p", { class: "ls-text", text: f.ergebnis.inhalt }));
      (f.ergebnis.begruendung || []).forEach(function (b) { box.appendChild(el("p", { class: "ls-text", text: b })); });
    }
    if (f.reflexion && f.reflexion.fragen && f.reflexion.fragen.length) {
      box.appendChild(el("h3", { text: f.reflexion.titel || "Reflexion" }));
      var ul = el("ul", { class: "ls-reflexion" });
      f.reflexion.fragen.forEach(function (x) { ul.appendChild(el("li", { text: x })); });
      box.appendChild(ul);
    }
  }

  function start() {
    if (seite === "beamer") bmLaden();
    else if (seite === "loesungen") lsLaden();
    else themenAuswahl();
  }
  function bereit() {
    if (L && L.demoAktiv && L.laden) L.laden().then(start, start); else start();
  }
  window.addEventListener("rq-lizenz-geaendert", start);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bereit); else bereit();
})();
