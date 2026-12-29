/* Lehrerversion, Beamer & Lösungen der Recht Quest (Vorschau 27.12.2026)
   - Angemeldete Lehrkraft (RQ_LIZENZ.frei() === true) sieht alle 7 Rechtsgebiete ohne Demo-Hinweis und ohne Sperre.
   - Beamer mit großer Typografie, Tastatursteuerung (Leertaste/L = Lösung, ←/→ = Blättern, Esc = Zurück)
     und Live-Sprachumschaltung (Einfache Sprache | Fachsprache).
   - Ab Schritt 2 nur die Fortsetzung (ohne Wiederholung von Schritt 1), nur die eigentliche Frage fett. */
(function () {
  "use strict";
  var D = window.RQ_LEHRER, L = window.RQ_LIZENZ, SP = window.RQSprache;
  var seite = document.body.getAttribute("data-lv-seite");
  var app = document.getElementById("lv");
  var BILDER = [
    "bilder/lernweg/staat.webp",
    "bilder/lernweg/familie.webp",
    "bilder/lernweg/laden.webp",
    "bilder/lernweg/gericht.webp",
    "bilder/lernweg/arbeit.webp",
    "bilder/lernweg/straf.webp",
    "bilder/lernweg/internet.webp"
  ];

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
    (kinder || []).forEach(function (c) {
      if (c == null) return;
      n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }
  function leeren(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function spText(kennung, sIdx, feld, orig, optIdx) {
    return SP && SP.fallText ? SP.fallText(kennung, sIdx, feld, orig, optIdx) : (orig || "");
  }

  var SCHLOSS = "M5 7V5a3 3 0 0 1 6 0v2h.5A1.5 1.5 0 0 1 13 8.5v5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 13.5v-5A1.5 1.5 0 0 1 4.5 7H5Zm1.5 0h3V5a1.5 1.5 0 0 0-3 0v2Z";
  function schloss(cls) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 16 16"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    s.setAttribute("class", "rq-schloss" + (cls ? " " + cls : ""));
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("fill", "currentColor"); p.setAttribute("d", SCHLOSS);
    s.appendChild(p); return s;
  }
  function schlossZeile() { return el("span", { class: "rq-zu" }, [schloss(), el("span", { text: "Gesperrt · mit Lizenz" })]); }
  function codeUrl(was) { try { sessionStorage.setItem("rq_demo_hinweis", was || "Das"); } catch (e) { } return "lehrkraft.html"; }

  function params() {
    var q = {}, s = location.search.replace(/^\?/, "");
    s.split("&").forEach(function (t) {
      if (!t) return;
      var p = t.split("=");
      q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || "").replace(/\+/g, " "));
    });
    return q;
  }

  function spracheInKopf() {
    var slot = document.getElementById("lv-sprache-slot");
    if (!slot || !SP || !SP.umschalter) return;
    leeren(slot);
    slot.appendChild(SP.umschalter());
  }


  var bmParaOffen = null;
  function bmQuelleFuer(f, it) {
    var key = window.RQParagraphen.key(it);
    var qs = (f && f.quellen) || [];
    for (var i = 0; i < qs.length; i++) {
      var hits = D.zitate(qs[i]);
      for (var j = 0; j < hits.length; j++) if (window.RQParagraphen.key(hits[j]) === key) return qs[i];
    }
    return null;
  }
  function bmParaKnopf(label, quelle, it) {
    var b = el("button", { type: "button", class: "bm-para", text: label });
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", label + ", Gesetzestext öffnen");
    b.addEventListener("click", function (ev) { ev.stopPropagation(); oeffneBmPara(quelle, it, b); });
    return b;
  }
  function bmRich(text, f) {
    var p = el("p", { class: "bm-begruendung" });
    text = String(text == null ? "" : text);
    var hits = D.zitate(text);
    var last = 0;
    hits.forEach(function (it) {
      if (it.start < last) return;
      if (it.start > last) p.appendChild(document.createTextNode(text.slice(last, it.start)));
      var quelle = bmQuelleFuer(f, it) || text;
      var lab = text.slice(it.start, it.end);
      if (!/^\s*(§|Art)/.test(lab)) lab = (it.typ === "§" ? "§ " : "Art ") + lab;
      p.appendChild(bmParaKnopf(lab, quelle, it));
      last = it.end;
    });
    if (last < text.length) p.appendChild(document.createTextNode(text.slice(last)));
    return p;
  }
  function bmParagrafenZeile(f) {
    var zeile = el("p", { class: "bm-para-zeile" });
    zeile.appendChild(document.createTextNode("Paragrafen: "));
    var gesehen = {}, first = true;
    (f.quellen || []).forEach(function (q) {
      D.zitate(q).forEach(function (it) {
        var key = window.RQParagraphen.key(it);
        if (gesehen[key]) return;
        gesehen[key] = true;
        if (!D.wortlaut(it)) return;
        if (!first) zeile.appendChild(document.createTextNode(" · "));
        first = false;
        var lab = D.zitatText(q, it);
        if (lab.indexOf(it.gesetz) < 0) lab += " " + it.gesetz;
        zeile.appendChild(bmParaKnopf(lab, q, it));
      });
    });
    return zeile;
  }
  function schliesseBmPara() {
    if (!bmParaOffen) return;
    var o = bmParaOffen; bmParaOffen = null;
    document.removeEventListener("keydown", o.onKey, true);
    if (o.root.parentNode) o.root.parentNode.removeChild(o.root);
    if (o.opener && document.body.contains(o.opener)) try { o.opener.focus({ preventScroll: true }); } catch (e) {}
  }
  function oeffneBmPara(quelle, it, opener) {
    schliesseBmPara();
    var d = D.wortlaut(it);
    if (!d) return;
    var auswahl = D.absatzAuswahl(quelle, window.RQParagraphen.key(it), d);
    var close = el("button", { type: "button", class: "bm-para-zu", "aria-label": "Schließen", text: "×", onclick: schliesseBmPara });
    var sheet = el("div", { class: "bm-para-sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "bm-para-t" });
    var titel = (it.typ === "§" ? "§ " : "Art. ") + it.nr + " " + it.gesetz;
    var head = el("div", { class: "bm-para-kopf" }, [
      el("h2", { id: "bm-para-t", text: titel }),
      close
    ]);
    sheet.appendChild(head);
    sheet.appendChild(el("p", { class: "lv-para-name", text: D.gesetzName(it) }));
    var inhalt = el("div", { class: "lv-para-inhalt" });
    (d.a || []).forEach(function (a) {
      if (auswahl.abs && !(a.n && auswahl.abs.indexOf(String(a.n)) >= 0)) return;
      inhalt.appendChild(absatzInline(a));
    });
    var P = D.paraData();
    if (d.l) {
      inhalt.appendChild(el("p", { class: "lv-para-stand" }, [
        "Stand: " + P.stand + " · ",
        el("a", { href: d.l, target: "_blank", rel: "noopener noreferrer", text: d.q !== "EUR-Lex" ? "Im RIS ansehen" : "In EUR-Lex ansehen" })
      ]));
    }
    sheet.appendChild(inhalt);
    var root = el("div", { class: "bm-para-root" }, [
      el("div", { class: "bm-para-hg", onclick: schliesseBmPara }),
      sheet
    ]);
    function onKey(ev) {
      if (ev.key === "Escape" || ev.key === "Esc") { ev.preventDefault(); ev.stopPropagation(); schliesseBmPara(); }
      else if (ev.key === "Tab") {
        var fcs = Array.prototype.slice.call(sheet.querySelectorAll("button, a[href], summary"));
        if (!fcs.length) return;
        var i = fcs.indexOf(document.activeElement);
        ev.preventDefault();
        fcs[(i + (ev.shiftKey ? fcs.length - 1 : 1)) % fcs.length].focus();
      }
    }
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(root);
    bmParaOffen = { root: root, onKey: onKey, opener: opener };
    try { close.focus({ preventScroll: true }); } catch (e) { close.focus(); }
  }

  /* ---------- Gesetzestexte ---------- */

  function absatzInline(a) {
    var box = el("div", { class: "lv-para-abs" });
    var bloecke = a.b || [];
    if (!bloecke.length && a.n) {
      box.appendChild(el("p", { class: "lv-para-p", text: "(" + a.n + ")" }));
      return box;
    }
    bloecke.forEach(function (bl, i) {
      var pre = i === 0 && a.n && !a.u ? "(" + a.n + ") " : "";
      if (bl.length < 2) {
        box.appendChild(el("p", { class: "lv-para-p", text: pre + bl[0] }));
        return;
      }
      var lvl = Math.min(Number(bl[2]) || 1, 4);
      if (pre) box.appendChild(el("p", { class: "lv-para-p", text: pre.trim() }));
      box.appendChild(el("p", { class: "lv-para-li lv-lvl" + lvl }, [bl[0] ? el("span", { class: "lv-para-sym", text: bl[0] + " " }) : null, bl[1]]));
    });
    return box;
  }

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
        if (auswahl.abs && !(a.n && auswahl.abs.indexOf(String(a.n)) >= 0)) return;
        inhalt.appendChild(absatzKnoten(a));
      });
      var P = D.paraData();
      if (d.l) {
        inhalt.appendChild(el("p", { class: "lv-para-stand" }, [
          "Stand: " + P.stand + " · ",
          el("a", { href: d.l, target: "_blank", rel: "noopener noreferrer", text: d.q !== "EUR-Lex" ? "Im RIS ansehen" : "In EUR-Lex ansehen" })
        ]));
      }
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
      el("p", { text: (was || "Das") + " ist in der Demo gesperrt. Melde dich als Lehrkraft an, dann sind alle 7 Rechtsgebiete offen." }),
      el("a", { class: "lv-btn", href: codeUrl(was), text: "Als Lehrkraft anmelden" }),
      el("p", {}, [el("a", { href: zurueck || "lehrerversion.html", text: "Zurück zur Themenauswahl" })])
    ]));
  }

  function artText(F) { return F.lang ? "Langer Fall" : F.muster ? "Musterfall" : "Kurzfall " + F.code; }

  /* ================= Themenauswahl (lehrerversion.html) ================= */
  function themenAuswahl() {
    leeren(app);
    spracheInKopf();
    var demo = D.demoAn();
    var istLk = !!(L && L.istLehrkraft && L.istLehrkraft());

    var titelZeile = el("div", { class: "lv-titel-zeile" }, [
      el("div", {}, [
        el("h1", { text: "Lehrerversion · Beamer & Lösungen" }),
        el("p", { class: "lv-muted", text: "Wähle ein Rechtsgebiet oder Unterthema für die Beamer-Ansicht im Unterricht oder zum Nachlesen der Lösungen." })
      ]),
      !demo ? el("span", { class: "lv-frei-badge" }, [
        el("span", { class: "lv-frei-punkt", "aria-hidden": "true" }),
        el("span", { text: istLk ? "Lehrkraft angemeldet · alle 7 Rechtsgebiete offen" : "Freigeschaltet · alle 7 Rechtsgebiete offen" })
      ]) : null
    ]);
    app.appendChild(titelZeile);

    if (demo) {
      app.appendChild(el("section", { class: "rq-demo-box" }, [
        el("h2", { text: "Demo-Modus" }),
        el("p", { text: "Ohne Anmeldung sind die ersten 4 Themen offen: " + D.demoThemen.map(function (T) { return T.name; }).join(", ") + ". Mit deinem Lehrkraft-Schlüssel sind sofort alle 7 Rechtsgebiete, Beamer und Lösungen offen." }),
        el("div", { class: "rq-demo-knoepfe" }, [
          el("a", { class: "lv-btn", href: "lehrkraft.html", text: "Als Lehrkraft anmelden" }),
          el("a", { class: "lv-btn hell", href: "freischalten.html", text: "Klassencode eingeben" })
        ])
      ]));
    }

    var sprung = el("nav", { class: "lv-sprung", "aria-label": "Rechtsgebiete direkt anspringen" });
    D.bereiche.forEach(function (B, bi) {
      sprung.appendChild(el("a", { href: "#lv-b" + B.nr }, [
        BILDER[bi] ? el("img", { src: BILDER[bi], alt: "", width: "20", height: "20" }) : null,
        el("span", { text: B.nr + ". " + B.name })
      ]));
    });
    app.appendChild(sprung);

    D.bereiche.forEach(function (B, bi) {
      var bZu = D.bereichZu(B);
      var gesamtFaelle = B.themen.reduce(function (sum, T) { return sum + T.faelle.length; }, 0);
      var sec = el("section", { class: "lv-bereich" + (bZu ? " rq-gesperrt" : ""), id: "lv-b" + B.nr, "aria-labelledby": "lv-bh" + B.nr });
      sec.appendChild(el("div", { class: "lv-bereich-kopf" }, [
        BILDER[bi] ? el("img", { class: "lv-bereich-thumb", src: BILDER[bi], alt: "", width: "56", height: "56", loading: "lazy" }) : null,
        el("div", { class: "lv-bereich-meta" }, [
          el("div", { class: "lv-etappe", text: "Etappe " + B.nr }),
          el("h2", { id: "lv-bh" + B.nr }, [B.name, bZu ? schlossZeile() : null]),
          B.zeile ? el("p", { class: "lv-muted", text: B.zeile }) : null
        ]),
        el("span", { class: "lv-bereich-zahl", text: gesamtFaelle + " Fälle" })
      ]));

      var grid = el("div", { class: "lv-themen-grid" });
      B.themen.forEach(function (T) {
        var zu = D.themaZu(T);
        var karte = el("div", { class: "lv-thema" + (zu ? " rq-gesperrt" : "") });
        karte.appendChild(el("div", { class: "lv-thema-oben" }, [
          el("h3", { text: T.name }),
          el("span", { class: "lv-anzahl", text: T.faelle.length + (T.faelle.length === 1 ? " Fall" : " Fälle") })
        ]));
        if (T.sub) karte.appendChild(el("p", { class: "lv-muted", text: T.sub }));
        if (zu) {
          karte.appendChild(el("a", { class: "lv-thema-zu", href: codeUrl("Dieses Thema"), "aria-label": T.name + ", gesperrt, führt zur Anmeldung" }, [schlossZeile()]));
        } else {
          var c = encodeURIComponent(T.faelle[0].code);
          karte.appendChild(el("div", { class: "lv-knoepfe" }, [
            el("a", { class: "lv-btn", href: "beamer.html?fall=" + c, text: "Beamer starten" }),
            el("a", { class: "lv-btn hell", href: "loesungen.html?fall=" + c, text: "Lösungen" })
          ]));
          var det = el("details", { class: "lv-faelle-det" });
          det.appendChild(el("summary", { text: "Einzelfall direkt wählen (" + T.faelle.length + ")" }));
          var liste = el("div", { class: "lv-faelle-liste" });
          T.faelle.forEach(function (F) {
            liste.appendChild(el("a", { class: "lv-fall-link", href: "beamer.html?fall=" + encodeURIComponent(F.code) }, [
              el("span", { class: "lv-fall-code", text: F.code }),
              (F.daten.rechtsstand ? el("span", {}, [F.daten.titel, el("small", { class: "lv-rechtsstand", text: "Rechtsstand: " + F.daten.rechtsstand })]) : el("span", { text: F.daten.titel }))
            ]));
          });
          det.appendChild(liste);
          karte.appendChild(det);
        }
        grid.appendChild(karte);
      });
      sec.appendChild(grid);
      app.appendChild(sec);
    });

    app.appendChild(el("p", { class: "lv-fuss" }, [
      el("a", { href: "lehrkraft.html", text: "Klassen & Codes" }), " · ",
      el("a", { href: "index.html", text: "Schüler-App" }), " · Kein Tracking. Es werden keine Schülerdaten erfasst."
    ]));
  }

  /* ================= Beamer (beamer.html) ================= */
  var bm = { F: null, s: 0, geloest: false, z: {} };
  function bmLaden() {
    var q = params(), F = D.nachCode[q.fall || ""];
    if (!F) F = D.bereiche[0].themen[0].faelle[0];
    if (D.themaZu(F.thema)) { gesperrtSeite("Dieses Thema"); return; }
    bm.F = F;
    bm.s = Math.max(0, Math.min(F.daten.schritte.length - 1, parseInt(q.s, 10) || 0));
    bm.geloest = false;
    bmZeichnen();
  }
  function bmUrl(F, s) { return "beamer.html?fall=" + encodeURIComponent(F.code) + (s ? "&s=" + s : ""); }
  function bmGehen(F, s) {
    history.replaceState(null, "", bmUrl(F, s));
    bm.F = F; bm.s = s || 0; bm.geloest = false;
    bmZeichnen();
    window.scrollTo(0, 0);
  }
  function zaehlerKey() { return bm.F.code + "#" + bm.s; }
  function bmPrev() {
    var F = bm.F, T = F.thema;
    if (bm.s > 0) return { t: "← Voriger Schritt", f: F, s: bm.s - 1 };
    if (F.nr > 1) return { t: "← Voriger Fall", f: T.faelle[F.nr - 2], s: 0 };
    return null;
  }
  function bmNext() {
    var F = bm.F, T = F.thema, n = F.daten.schritte.length;
    if (bm.s < n - 1) return { t: "Nächster Schritt →", f: F, s: bm.s + 1 };
    if (F.nr < T.faelle.length) return { t: "Nächster Fall →", f: T.faelle[F.nr], s: 0 };
    return null;
  }

  function bmZeichnen() {
    leeren(app);
    var F = bm.F, f = F.daten, T = F.thema, S = f.schritte[bm.s], n = f.schritte.length;
    var kopfRechts = el("div", { class: "bm-kopf-rechts" });
    var klapp = el("button", { type: "button", class: "bm-klapp", "aria-label": "Leiste ausblenden", "aria-expanded": "true", text: "▲" });
    klapp.addEventListener("click", function () { bm.leisteZu = true; bmZeichnen(); });
    kopfRechts.appendChild(klapp);

    var pos = F.code + " · Fall " + F.nr + "/" + T.faelle.length + (n > 1 ? " · Schritt " + (bm.s + 1) + "/" + n : "");
    var kopf = el("header", { class: "bm-kopf bm-kopf-flach" }, [
      el("img", { class: "kopf-logo", src: "profmasar_logo.svg", alt: "profmasar.at", width: "104", height: "26" }),
      el("a", { class: "lv-kopf-link", href: "lehrerversion.html", text: "← Themen" }),
      el("span", { class: "bm-pos", text: pos }),
      kopfRechts
    ]);
    if (bm.leisteZu) {
      kopf.hidden = true;
      var reiter = el("button", { type: "button", class: "bm-reiter", "aria-label": "Leiste einblenden", "aria-expanded": "false", text: "▼" });
      reiter.addEventListener("click", function () { bm.leisteZu = false; bmZeichnen(); });
      app.appendChild(reiter);
    }
    app.appendChild(kopf);
    function klappAnsEnde() {
      var k = kopf.querySelector(".bm-klapp");
      if (k && kopf.lastElementChild !== k) kopf.appendChild(k);
    }
    requestAnimationFrame(klappAnsEnde);
    setTimeout(klappAnsEnde, 60);
    setTimeout(klappAnsEnde, 250);
    if (window.MutationObserver) new MutationObserver(klappAnsEnde).observe(kopf, { childList: true });

    var art = el("article", { class: "bm-fall" });
    art.appendChild(el("h1", { class: "bm-titel", text: f.titel }));

    var bild = bm.s === 0 ? f.bild : (S.bild || "");
    var inhalt = el("div", { class: "bm-inhalt" + (bild ? " mit-bild" : "") });
    var texte = el("div", { class: "bm-texte" });
    // Ab Schritt 2 nur neuer Sachverhalt (ohne Wiederholung von Schritt 1); nur eigentliche Frage fett
    if (bm.s === 0 && f.einleitung) {
      texte.appendChild(el("p", { class: "bm-sachverhalt", text: spText(F.code, 0, "einleitung", f.einleitung) }));
    }
    if (S.zusatz) {
      texte.appendChild(el("p", { class: "bm-sachverhalt bm-zusatz", text: spText(F.code, bm.s, "zusatz", S.zusatz) }));
    }
    if (S.abschnitt && F.lang) {
      texte.appendChild(el("p", { class: "bm-abschnitt", text: S.abschnitt }));
    }
    texte.appendChild(el("p", { class: "bm-frage", text: spText(F.code, bm.s, "text", S.text) }));
    inhalt.appendChild(texte);
    if (bild) inhalt.appendChild(el("img", { class: "bm-bild", src: bild, alt: (bm.s === 0 ? f.bild_alt : S.bild_alt) || "" }));
    art.appendChild(inhalt);

    var richtigIdx = -1;
    S.optionen.forEach(function (o, i) { if (o.richtig) richtigIdx = i; });
    var zk = zaehlerKey();
    bm.z[zk] = bm.z[zk] || S.optionen.map(function () { return 0; });

    var liste = el("ol", { class: "bm-optionen" + (bm.geloest ? " geloest" : "") });
    S.optionen.forEach(function (o, i) {
      var optText = spText(F.code, bm.s, "opt_text", o.text, i);
      var li = el("li", { class: "bm-opt" + (bm.geloest ? (o.richtig ? " richtig" : " falsch") : "") });
      li.appendChild(el("span", { class: "bm-buchstabe", text: String.fromCharCode(65 + i), "aria-hidden": "true" }));
      var textSpan = el("span", { class: "bm-opt-text" }, [
        optText,
        bm.geloest && o.richtig ? el("span", { class: "bm-marke", text: "✓ Richtig" }) : null
      ]);
      li.appendChild(textSpan);
      var z = el("span", { class: "bm-zaehler" });
      var zahl = el("output", { class: "bm-zahl", "aria-label": "Stimmen für " + String.fromCharCode(65 + i), text: String(bm.z[zk][i]) });
      z.appendChild(el("button", { type: "button", class: "bm-pm", "aria-label": "Eine Stimme weniger für " + String.fromCharCode(65 + i), text: "−", onclick: function () { if (bm.z[zk][i] > 0) bm.z[zk][i]--; zahl.textContent = String(bm.z[zk][i]); } }));
      z.appendChild(zahl);
      z.appendChild(el("button", { type: "button", class: "bm-pm", "aria-label": "Eine Stimme mehr für " + String.fromCharCode(65 + i), text: "+", onclick: function () { bm.z[zk][i]++; zahl.textContent = String(bm.z[zk][i]); } }));
      li.appendChild(z);
      liste.appendChild(li);
    });
    art.appendChild(liste);

    if (!bm.geloest) {
      art.appendChild(el("div", { class: "bm-aktion" }, [
        el("button", { type: "button", class: "lv-btn gross", id: "bm-loesung-btn", text: "Lösung & Paragrafen zeigen (Leertaste / L)", onclick: function () { bm.geloest = true; bmZeichnen(); } })
      ]));
    } else {
      var lsg = el("section", { class: "bm-loesung", id: "bm-lsg", tabindex: "-1", "aria-labelledby": "bm-lsg-h" });
      lsg.appendChild(el("div", { class: "bm-aktion" }, [
        el("h2", { id: "bm-lsg-h", text: "Lösung & Paragrafen" }),
        el("button", { type: "button", class: "lv-btn hell", id: "bm-loesung-zu", text: "Lösung ausblenden (Leertaste / L)", onclick: function () { bm.geloest = false; bmZeichnen(); } })
      ]));
      if (richtigIdx >= 0) {
        var r = S.optionen[richtigIdx];
        var rText = spText(F.code, bm.s, "opt_text", r.text, richtigIdx);
        var rFb = spText(F.code, bm.s, "opt_feedback", r.feedback, richtigIdx);
        lsg.appendChild(el("p", { class: "bm-richtig", text: String.fromCharCode(65 + richtigIdx) + ": " + rText }));
        if (rFb) lsg.appendChild(bmRich(rFb, f));
      }
      if (S.theorie) {
        lsg.appendChild(el("h3", { text: "Erklärung" }));
        lsg.appendChild(bmRich(S.theorie, f));
      }
      if (f.quellen && f.quellen.length) {
        lsg.appendChild(bmParagrafenZeile(f));
      }
      if (bm.s === n - 1) bmAbschluss(lsg, f);
      art.appendChild(lsg);
    }
    app.appendChild(art);

    var prev = bmPrev(), next = bmNext();
    var nav = el("nav", { class: "bm-nav", "aria-label": "Fall-Navigation" });
    nav.appendChild(prev ? el("button", { type: "button", class: "lv-btn hell", text: prev.t, onclick: function () { bmGehen(prev.f, prev.s); } }) : el("span"));
    nav.appendChild(el("a", { class: "lv-btn hell", href: "lehrerversion.html", text: "Themenauswahl" }));
    nav.appendChild(next ? el("button", { type: "button", class: "lv-btn", text: next.t, onclick: function () { bmGehen(next.f, next.s); } }) : el("span"));
    app.appendChild(nav);
    app.appendChild(el("p", { class: "bm-tasten", text: "Tastatur: Leertaste oder L = Lösung ein/aus · ← / → = voriger / nächster Schritt oder Fall · Esc = Themenauswahl" }));
    document.title = "Beamer: " + f.titel + " – Recht Quest";
  }

  function bmAbschluss(box, f) {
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
    if (f.rechtsstand) {
      box.appendChild(el("p", { class: "lv-rechtsstand", text: "Rechtsstand: " + f.rechtsstand }));
    }
  }

  /* Tastatursteuerung im Beamer */
  if (seite === "beamer") {
    document.addEventListener("keydown", function (e) {
      if (!bm.F) return;
      var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        var bfd = document.getElementById("bf-dlg");
        if (bfd && !bfd.hidden) return;
        if (document.querySelector(".bm-para-root")) return;
        location.href = "lehrerversion.html";
      } else if (e.key === "l" || e.key === "L" || (e.code === "Space" && tag !== "BUTTON" && tag !== "A" && tag !== "SUMMARY")) {
        e.preventDefault();
        bm.geloest = !bm.geloest;
        bmZeichnen();
      } else if (e.key === "ArrowRight") {
        var nx = bmNext();
        if (nx) { e.preventDefault(); bmGehen(nx.f, nx.s); }
      } else if (e.key === "ArrowLeft") {
        var pr = bmPrev();
        if (pr) { e.preventDefault(); bmGehen(pr.f, pr.s); }
      }
    });
  }

  /* ================= Lösungsansicht (loesungen.html) ================= */
  function lsLaden() {
    var q = params(), F = D.nachCode[q.fall || ""];
    if (!F) F = D.bereiche[0].themen[0].faelle[0];
    var T = F.thema;
    if (D.themaZu(T)) { gesperrtSeite("Dieses Thema"); return; }
    leeren(app);
    spracheInKopf();
    app.appendChild(el("div", { class: "lv-titel-zeile" }, [
      el("div", {}, [
        el("p", { class: "lv-muted", text: T.bereich.name }),
        el("h1", { text: T.name }),
        T.sub ? el("p", { class: "lv-muted", text: T.sub }) : null
      ]),
      el("a", { class: "lv-btn", href: "beamer.html?fall=" + encodeURIComponent(T.faelle[0].code), text: "Beamer starten" })
    ]));
    T.faelle.forEach(function (item) {
      var f = item.daten;
      var sec = el("section", { class: "ls-fall" });
      sec.appendChild(el("div", { class: "lv-thema-oben" }, [
        el("h2", { text: item.code + " · " + f.titel }),
        el("a", { class: "lv-btn hell", href: "beamer.html?fall=" + encodeURIComponent(item.code), text: "Am Beamer" })
      ]));
      if (f.einleitung) sec.appendChild(el("p", { class: "ls-text", text: spText(item.code, 0, "einleitung", f.einleitung) }));
      f.schritte.forEach(function (S, si) {
        var st = el("div", { class: "ls-schritt" });
        if (S.zusatz) st.appendChild(el("p", { class: "ls-text", text: spText(item.code, si, "zusatz", S.zusatz) }));
        st.appendChild(el("p", { class: "ls-text" }, [el("strong", { text: spText(item.code, si, "text", S.text) })]));
        S.optionen.forEach(function (o, oi) {
          if (o.richtig) {
            st.appendChild(el("p", { class: "ls-richtig", text: "✓ " + spText(item.code, si, "opt_text", o.text, oi) }));
            if (o.feedback) st.appendChild(el("p", { class: "ls-text", text: spText(item.code, si, "opt_feedback", o.feedback, oi) }));
          }
        });
        if (S.theorie) st.appendChild(el("p", { class: "ls-text", text: S.theorie }));
        sec.appendChild(st);
      });
      if (f.quellen && f.quellen.length) sec.appendChild(bmParagrafenZeile(f));
      bmAbschluss(sec, f);
      app.appendChild(sec);
    });
  }

  function start() {
    if (seite === "beamer") bmLaden();
    else if (seite === "loesungen") lsLaden();
    else themenAuswahl();
  }
  function bereit() {
    if (L && L.demoAktiv && L.laden) L.laden().then(start, start);
    else start();
  }
  window.addEventListener("rq-lizenz-geaendert", start);
  window.addEventListener("rq-sprache-geaendert", function () {
    if (seite === "beamer" && bm.F) bmZeichnen();
    else if (seite === "loesungen") lsLaden();
    else themenAuswahl();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bereit);
  else bereit();
})();
