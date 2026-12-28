/* Recht Quest – Beamer-Live-Abstimmung (VORSCHAU rq-beamer-live-2026-12-27).
   Nur lokal im Browser: kein Server, kein Tracking, keine Namen, keine Schülerdaten.
   beamer.html: Live-Abstimmung mit Klassen-Gegner, Waage der Justitia oder Balken.
   index.html?abstimmen=demo: Schüler-Handy-Ansicht zum Abstimmen. */
(function () {
  "use strict";
  var d = document;
  var seite = d.body.getAttribute("data-lv-seite");
  var GESAMT = 20;

  function el(tag, attrs, kinder) {
    var n = d.createElement(tag), k;
    for (k in (attrs || {})) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "text") n.textContent = v;
      else if (k === "class") n.className = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    (kinder || []).forEach(function (c) { if (c == null) return; n.appendChild(typeof c === "string" ? d.createTextNode(c) : c); });
    return n;
  }
  function svgAus(markup, cls) {
    var w = el("span", { class: cls, "aria-hidden": "true" });
    w.innerHTML = markup;
    return w;
  }
  function params() {
    var o = {}, s = location.search.replace(/^\?/, "");
    if (!s) return o;
    s.split("&").forEach(function (p) { var i = p.indexOf("="), k = i < 0 ? p : p.slice(0, i), v = i < 0 ? "" : p.slice(i + 1); try { o[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) { o[k] = v; } });
    return o;
  }
  function ruhig() { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }

  /* Die 7 Gegenseiten – unverändert aus der Gerichtsverhandlung (kanzlei.js) */
  var GEGNER = [
    { id: "fuchs", bereichIdx: 0, name: "Fristen-Fuchs", fallbackBereich: "Recht und Staat",
      spruch: "Frist verpasst? Gesetz nicht gelesen? Das zählt nicht!",
      svg: '<svg viewBox="0 0 64 64"><path d="M10 12l14 10H10zM54 12 40 22h14z" fill="#b8561a"/><path d="M10 20c0-4 8-6 22-6s22 2 22 6c0 14-8 30-22 34C18 50 10 34 10 20z" fill="#e0762b"/><path d="M16 34c4 8 10 14 16 16 6-2 12-8 16-16-4 4-10 6-16 6s-12-2-16-6z" fill="#fff4ea"/><circle cx="23" cy="29" r="2.8" fill="#1f2430"/><circle cx="41" cy="29" r="2.8" fill="#1f2430"/><ellipse cx="32" cy="40" rx="3" ry="2.2" fill="#1f2430"/><circle cx="49" cy="48" r="11" fill="#fff" stroke="#3b5bb5" stroke-width="2.5"/><path d="M49 42v6l4 3" stroke="#3b5bb5" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>' },
    { id: "sphinx", bereichIdx: 1, name: "Justitia-Sphinx", fallbackBereich: "Person, Familie, Erbe",
      spruch: "Geschäftsfähig, verheiratet oder erbberechtigt? Beweis es mir!",
      svg: '<svg viewBox="0 0 64 64"><path d="M14 54 18 22h28l4 32z" fill="#c58a12"/><path d="M18 22h28l2 8H16zM15 36h34l1 6H14z" fill="#2f4f7f"/><circle cx="32" cy="28" r="13" fill="#f3d6a4"/><path d="M24 14h16l-8-8z" fill="#c58a12"/><circle cx="27" cy="27" r="2.2" fill="#1f2430"/><circle cx="37" cy="27" r="2.2" fill="#1f2430"/><path d="M28 34c2.5 1.5 5.5 1.5 8 0" stroke="#1f2430" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>' },
    { id: "kobold", bereichIdx: 2, name: "Kleingedruckt-Kobold", fallbackBereich: "Eigentum und Verträge",
      spruch: "Steht alles im Kleingedruckten – unterschrieben ist unterschrieben!",
      svg: '<svg viewBox="0 0 64 64"><path d="M10 26 4 14l16 6zM54 26l6-12-16 6z" fill="#5a3fa0"/><circle cx="32" cy="34" r="20" fill="#7d5fc4"/><path d="M20 12l6-8 4 8zM44 12l-6-8-4 8z" fill="#5a3fa0"/><circle cx="25" cy="32" r="5" fill="#fff"/><circle cx="39" cy="32" r="5" fill="#fff"/><circle cx="26" cy="32" r="2.4" fill="#1f2430"/><circle cx="38" cy="32" r="2.4" fill="#1f2430"/><path d="M24 43c5 3 11 3 16 0" stroke="#1f2430" stroke-width="2.2" fill="none" stroke-linecap="round"/><rect x="40" y="44" width="18" height="14" rx="2" fill="#fff" stroke="#c9c2b4"/><path d="M43 48h12M43 51h12M43 54h8" stroke="#8a8f99" stroke-width="1.2"/></svg>' },
    { id: "vampir", bereichIdx: 3, name: "Vertrags-Vampir", fallbackBereich: "Verfahren und Schulden",
      spruch: "Schulden sind Schulden – ich pfände sofort, ohne Umweg!",
      svg: '<svg viewBox="0 0 64 64"><path d="M8 58 14 26l18 12 18-12 6 32z" fill="#2b2038"/><path d="M14 26l8 16h20l8-16-18 10z" fill="#8b2036"/><circle cx="32" cy="29" r="15" fill="#efe9f4"/><path d="M17 25c2-11 10-15 15-15s13 4 15 15l-8-4-7 6-7-6z" fill="#20192b"/><circle cx="26" cy="28" r="2.6" fill="#1f2430"/><circle cx="38" cy="28" r="2.6" fill="#1f2430"/><path d="M26 36h12" stroke="#1f2430" stroke-width="2"/><path d="M28 36l2 5 2-5M34 36l2 5 2-5" fill="#fff"/></svg>' },
    { id: "anwalt", bereichIdx: 4, name: "Ausreden-Anwalt", fallbackBereich: "Arbeit und Soziales",
      spruch: "Überstunden im Ferialjob? Das machen bei uns alle freiwillig.",
      svg: '<svg viewBox="0 0 64 64"><path d="M14 60c0-12 8-18 18-18s18 6 18 18z" fill="#2f3a4a"/><path d="M28 44h8l-4 14z" fill="#d23b3b"/><circle cx="32" cy="28" r="15" fill="#f1c9a5"/><path d="M17 26c0-12 7-16 15-16s15 4 15 16c-4-4-9-6-15-6s-11 2-15 6z" fill="#4a3a2a"/><circle cx="26" cy="28" r="2.4" fill="#1f2430"/><circle cx="38" cy="28" r="2.4" fill="#1f2430"/><path d="M27 36c3-2 7-2 10 0" stroke="#1f2430" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="20" y="24" width="10" height="7" rx="2" fill="none" stroke="#1f2430" stroke-width="1.6"/><rect x="34" y="24" width="10" height="7" rx="2" fill="none" stroke="#1f2430" stroke-width="1.6"/><path d="M30 27h4" stroke="#1f2430" stroke-width="1.6"/></svg>' },
    { id: "drache", bereichIdx: 5, name: "Paragrafen-Drache", fallbackBereich: "Strafrecht",
      spruch: "Das war doch nur ein Spaß – dafür gibt es keine Strafe!",
      svg: '<svg viewBox="0 0 64 64"><path d="M16 14 10 4l12 6zM48 14l6-10-12 6z" fill="#c58a12"/><circle cx="32" cy="34" r="20" fill="#2d7a57"/><ellipse cx="32" cy="40" rx="13" ry="10" fill="#a8dec0"/><circle cx="24" cy="29" r="4.5" fill="#fff3c4"/><circle cx="40" cy="29" r="4.5" fill="#fff3c4"/><ellipse cx="24" cy="29" rx="1.6" ry="3.4" fill="#1f2430"/><ellipse cx="40" cy="29" rx="1.6" ry="3.4" fill="#1f2430"/><circle cx="28" cy="38" r="1.8" fill="#1f4d37"/><circle cx="36" cy="38" r="1.8" fill="#1f4d37"/><path d="M23 44c5 3 13 3 18 0" stroke="#1f4d37" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' },
    { id: "krake", bereichIdx: 6, name: "Klick-Krake", fallbackBereich: "Recht im Internet",
      spruch: "Im Internet gefunden, also darf ich es einfach posten!",
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="26" r="18" fill="#3a6ea5"/><path d="M14 38c-4 8-2 16 4 18M22 41c-2 9 0 16 4 18M32 42v17M42 41c2 9 0 16-4 18M50 38c4 8 2 16-4 18" stroke="#3a6ea5" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="25" cy="26" r="5" fill="#fff"/><circle cx="39" cy="26" r="5" fill="#fff"/><circle cx="26" cy="26" r="2.4" fill="#1f2430"/><circle cx="38" cy="26" r="2.4" fill="#1f2430"/><path d="M27 34c3 2 7 2 10 0" stroke="#1f2430" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' }
  ];

  function gegnerFuerBereich(bi) {
    for (var i = 0; i < GEGNER.length; i++) if (GEGNER[i].bereichIdx === bi) return GEGNER[i];
    return GEGNER[0];
  }

  /* ================= Beamer ================= */
  if (seite === "beamer") {
    var L = window.RQ_LEHRER;
    var S = {
      live: params().live !== "0",
      demo: params().demo === "1",
      echt: null,        // echte Runde: { runde_id, raum_code, host_token, key, status }
      echtGesamt: 0,
      echtStand: {},     // key -> { A, B, C, D, gesamt }
      echtWartet: false,
      modus: ["gegner", "waage", "balken"].indexOf(params().modus) >= 0 ? params().modus : "gegner",
      runden: {},        // Schlüssel -> { stimmen:[..], abgegeben:n, fertig:bool }
      energie: {},       // Gegner-id -> verbleibende §
      verbucht: {},      // Schlüssel -> true, wenn Treffer schon abgezogen
      animieren: null,   // Schlüssel, der gerade aufgelöst wurde
      timer: []
    };
    var MAXE = 5;

    function aktuell() {
      var q = params(), F = L && L.nachCode[q.fall || ""];
      if (!F) F = L.bereiche[0].themen[0].faelle[0];
      var s = Math.max(0, Math.min(F.daten.schritte.length - 1, parseInt(q.s, 10) || 0));
      return { F: F, s: s, key: F.code + "#" + s };
    }
    var API = "https://api.profmasar.at/lizenz/api/abstimmung.php";
    function apiPost(daten) {
      return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten), cache: "no-store", referrerPolicy: "no-referrer" }).then(function (r) { return r.json(); });
    }
    function apiGet(q) {
      return fetch(API + "?" + q, { method: "GET", cache: "no-store", referrerPolicy: "no-referrer" }).then(function (r) { return r.json(); });
    }
    function klasseCodeLokal() {
      try { var c = localStorage.getItem("rechtsquest:lizenz:klassencode") || ""; c = c.toUpperCase().replace(/[^A-Z0-9]/g, ""); return c.length === 8 ? c : null; } catch (e) { return null; }
    }
    function echtSpeichern() { try { sessionStorage.setItem("rq_abstimmung_host", JSON.stringify(S.echt)); } catch (e) { } }
    function echtLaden() { try { return JSON.parse(sessionStorage.getItem("rq_abstimmung_host") || "null"); } catch (e) { return null; } }

    function echtStarten(neu) {
      if (S.demo || !S.live) return;
      var a = aktuell();
      if (!neu && S.echt && S.echt.runde_id) {
        if (S.echt.key === a.key) { echtPollen(); return; }
        // neuer Schritt/Fall: gleiche Runde, gleicher Raum-Code, Stimmen zurücksetzen
        apiPost({ aktion: "status", runde_id: S.echt.runde_id, host_token: S.echt.host_token, fall_id: a.F.code, schritt: a.s }).then(function (j) {
          if (j && j.ok) { S.echt.key = a.key; S.echt.status = "offen"; S.echtGesamt = 0; delete S.echtStand[a.key]; echtSpeichern(); echtAnzeigen(); echtPollen(); }
          else { S.echt = null; echtStarten(true); }
        }).catch(function () { echtFehler(); });
        return;
      }
      var body = { aktion: "starten", fall_id: a.F.code, schritt: a.s };
      var kc = klasseCodeLokal(); if (kc) body.klasse_code = kc;
      apiPost(body).then(function (j) {
        if (!j || !j.ok) { echtFehler(); return; }
        S.echt = { runde_id: j.runde_id, raum_code: j.raum_code, host_token: j.host_token, key: a.key, status: "offen", klasse: j.klasse_code || null };
        S.echtGesamt = 0; echtSpeichern(); baue(); echtPollen();
      }).catch(function () { echtFehler(); });
    }
    function echtFehler() {
      var z = d.getElementById("bl-zaehler");
      if (z) z.textContent = "Keine Verbindung zum Abstimmungsserver";
    }
    var pollT = null;
    function echtPollen() {
      clearTimeout(pollT);
      if (S.demo || !S.live || !S.echt) return;
      pollT = setTimeout(function () {
        if (d.visibilityState !== "visible" || !S.echt || !S.live) { echtPollen(); return; }
        apiGet("aktion=stand&runde_id=" + S.echt.runde_id + "&host_token=" + encodeURIComponent(S.echt.host_token)).then(function (j) {
          if (j && j.ok && S.echt) {
            if (j.gesamt !== S.echtGesamt) { S.echtGesamt = j.gesamt; echtAnzeigen(); }
          }
        }).catch(function () { }).then(echtPollen);
      }, 2000);
    }
    function echtAnzeigen() {
      var z = d.getElementById("bl-zaehler");
      if (z) z.textContent = S.echtGesamt + " abgestimmt";
      var g = d.getElementById("bl-gross");
      if (g) g.textContent = String(S.echtGesamt);
      var rc = d.getElementById("bl-raum");
      if (rc && S.echt) rc.textContent = S.echt.raum_code;
    }
    function echtAufloesen(key, fertig) {
      if (!S.echt) { fertig(); return; }
      apiPost({ aktion: "status", runde_id: S.echt.runde_id, host_token: S.echt.host_token, status: "aufgeloest" }).then(function (j) {
        if (j && j.ok) {
          var a = aktuell(), opt = a.F.daten.schritte[a.s].optionen;
          var st = opt.map(function (o, i) { return j["ABCD"[i]] || 0; });
          S.echtStand[key] = { stimmen: st, abgegeben: j.gesamt || 0, fertig: true };
          S.runden[key] = S.echtStand[key];
          S.echt.status = "aufgeloest";
        }
        fertig();
      }).catch(function () { fertig(); });
    }
    function echtBeenden() {
      clearTimeout(pollT);
      if (S.echt) {
        apiPost({ aktion: "status", runde_id: S.echt.runde_id, host_token: S.echt.host_token, status: "beendet" }).catch(function () { });
        S.echt = null; echtSpeichern();
      }
    }
    function qrOeffnen() {
      if (!S.echt || d.querySelector(".bl-qr-root")) return;
      var basis = location.href.replace(/beamer\.html.*$/, "");
      var url = basis + "index.html?abstimmen=" + encodeURIComponent(S.echt.raum_code);
      var root = el("div", { class: "bl-qr-root" });
      var zu = function () { root.remove(); d.removeEventListener("keydown", onKey, true); };
      function onKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); zu(); } }
      d.addEventListener("keydown", onKey, true);
      var box = el("div", { class: "bl-qr", role: "dialog", "aria-modal": "true", "aria-label": "QR-Code zum Abstimmen" });
      box.appendChild(el("button", { type: "button", class: "bl-handy-zu", "aria-label": "Schließen", text: "×", onclick: zu }));
      box.appendChild(el("p", { class: "bl-qr-titel", text: "Mit dem Handy scannen und abstimmen" }));
      var bild = el("div", { class: "bl-qr-bild" });
      if (window.BT_QR && BT_QR.svg) bild.innerHTML = BT_QR.svg(url, { quiet: 3, label: "QR-Code zur Abstimmung" });
      box.appendChild(bild);
      box.appendChild(el("p", { class: "bl-qr-code" }, ["Raum-Code: ", el("strong", { text: S.echt.raum_code })]));
      box.appendChild(el("p", { class: "bl-qr-url", text: url.replace(/^https?:\/\//, "") }));
      root.appendChild(el("div", { class: "bl-handy-hg", onclick: zu }));
      root.appendChild(box);
      d.body.appendChild(root);
      box.querySelector(".bl-handy-zu").focus();
    }

    function runde(key, n) {
      if (!S.runden[key]) S.runden[key] = { stimmen: new Array(n).fill(0), abgegeben: 0, fertig: false };
      return S.runden[key];
    }
    function gegnerJetzt() {
      var a = aktuell();
      var B = a.F.thema.bereich;
      var bi = L.bereiche.indexOf(B);
      return gegnerFuerBereich(bi < 0 ? 0 : bi);
    }
    function energieVon(g) { if (S.energie[g.id] == null) S.energie[g.id] = MAXE; return S.energie[g.id]; }

    function stopTimer() { S.timer.forEach(clearTimeout); S.timer = []; }

    function simuliere(anteil) {
      var a = aktuell(), F = a.F, opt = F.daten.schritte[a.s].optionen;
      var r = runde(a.key, opt.length);
      var ri = 0; opt.forEach(function (o, i) { if (o.richtig) ri = i; });
      var richtig = Math.round(GESAMT * anteil);
      var rest = GESAMT - richtig;
      var falsch = []; opt.forEach(function (o, i) { if (i !== ri) falsch.push(i); });
      var ziel = opt.map(function () { return 0; });
      ziel[ri] = richtig;
      if (falsch.length === 1) ziel[falsch[0]] = rest;
      else { var erste = Math.ceil(rest * 0.6); ziel[falsch[0]] = erste; ziel[falsch[1]] = rest - erste; }
      stopTimer();
      // Stimmen trudeln realistisch ein
      var reihen = [];
      ziel.forEach(function (z, i) { for (var k = 0; k < z; k++) reihen.push(i); });
      for (var m = reihen.length - 1; m > 0; m--) { var j = Math.floor(Math.random() * (m + 1)); var t = reihen[m]; reihen[m] = reihen[j]; reihen[j] = t; }
      r.stimmen = opt.map(function () { return 0; }); r.abgegeben = 0; r.fertig = false;
      delete S.verbucht[a.key];
      var geloest = !!d.querySelector(".bm-loesung");
      if (geloest) { // schon aufgelöst: neu zeichnen ohne Lösung, dann auflösen
      }
      var schritt = ruhig() ? reihen.length : 1;
      var takt = ruhig() ? 0 : 70;
      function zeige() { aktualisiereZaehler(); }
      if (geloest) {
        // Lösung ausblenden, damit die Klasse wieder abstimmt
        var zu = d.getElementById("bm-loesung-zu"); if (zu) zu.click();
      }
      if (ruhig()) {
        r.stimmen = ziel.slice(); r.abgegeben = reihen.length; r.fertig = true; aktualisiereZaehler();
        return;
      }
      aktualisiereZaehler();
      var idx = 0;
      function tick() {
        if (idx >= reihen.length) { r.fertig = true; aktualisiereZaehler(); return; }
        r.stimmen[reihen[idx]]++; r.abgegeben++; idx++;
        aktualisiereZaehler();
        S.timer.push(setTimeout(tick, takt + Math.random() * 50));
      }
      S.timer.push(setTimeout(tick, 150));
    }

    function aktualisiereZaehler() {
      var a = aktuell();
      var r = S.runden[a.key];
      var z = d.getElementById("bl-zaehler");
      if (!z) return;
      var n = r ? r.abgegeben : 0;
      z.textContent = n + " / " + GESAMT + " abgestimmt";
      z.classList.toggle("voll", !!r && r.fertig);
      var b = d.querySelector(".bl-fortschritt-fuell");
      if (b) b.style.width = Math.round(n / GESAMT * 100) + "%";
      var h = d.getElementById("bl-bereit");
      if (h) h.hidden = !(r && r.fertig && !d.querySelector(".bm-loesung"));
    }

    function knopfGruppe(label, werte, aktiv, setzen) {
      var g = el("div", { class: "bl-gruppe", role: "group", "aria-label": label });
      werte.forEach(function (w) {
        g.appendChild(el("button", { type: "button", class: "bl-seg" + (aktiv === w.id ? " aktiv" : ""), "aria-pressed": aktiv === w.id ? "true" : "false", text: w.t, onclick: function () { setzen(w.id); } }));
      });
      return g;
    }

    function neuZeichnen() {
      // lehrerversion.js zeichnet bei Größenänderung neu? Nein – wir bauen nur unsere Teile um.
      baue();
    }

    function setzeLive(an) {
      S.live = an; stopTimer();
      if (!S.demo) { if (an) { baue(); echtStarten(false); return; } echtBeenden(); }
      baue();
    }

    function kopfWerkzeuge() {
      var kopf = d.querySelector("header.bm-kopf");
      if (!kopf) return;
      var alt = kopf.querySelector(".bl-kopf"); if (alt) alt.remove();
      var box = el("div", { class: "bl-kopf" });
      box.appendChild(knopfGruppe("Abstimmungsart", [{ id: "live", t: "Live-Abstimmung" }, { id: "hand", t: "Handzeichen" }], S.live ? "live" : "hand", function (id) { setzeLive(id === "live"); }));
      if (S.live) {
        box.appendChild(knopfGruppe("Darstellung der Live-Abstimmung", [{ id: "gegner", t: "Klassen-Gegner" }, { id: "waage", t: "Waage der Justitia" }, { id: "balken", t: "Balken" }], S.modus, function (id) { S.modus = id; baue(); }));
      }
      var rechts = kopf.querySelector(".bm-kopf-rechts");
      var voll = kopf.querySelector(".rq-vollbild");
      var vor = rechts || voll || kopf.querySelector(".bf-knopf") || kopf.querySelector(".bm-klapp");
      if (vor) kopf.insertBefore(box, vor); else kopf.appendChild(box);
    }

    function energieLeiste(g, wert, vorher) {
      var box = el("div", { class: "bl-energie", role: "img", "aria-label": g.name + ": " + wert + " von " + MAXE + " Energiepunkten" });
      var pkt = el("span", { class: "bl-para-reihe", "aria-hidden": "true" });
      for (var i = 0; i < MAXE; i++) pkt.appendChild(el("span", { class: "bl-para-pkt" + (i < wert ? "" : " leer") + (vorher != null && i >= wert && i < vorher ? " weg" : ""), text: "§" }));
      var balken = el("span", { class: "bl-energie-balken", "aria-hidden": "true" }, [el("span", { class: "bl-energie-fuell" })]);
      balken.firstChild.style.width = Math.round(wert / MAXE * 100) + "%";
      box.appendChild(pkt); box.appendChild(balken);
      return box;
    }

    function buehneGegner(a, geloest, erg) {
      var g = gegnerJetzt();
      var wert = energieVon(g);
      var vorher = null;
      var mehrheit = erg && erg.quote > 0.5;
      if (geloest && erg && erg.gesamt > 0 && mehrheit && !S.verbucht[a.key]) {
        var schaden = Math.max(1, Math.round(erg.quote * 3));
        vorher = wert;
        wert = Math.max(0, wert - schaden);
        S.energie[g.id] = wert;
        S.verbucht[a.key] = schaden;
      } else if (geloest && S.verbucht[a.key]) {
        vorher = Math.min(MAXE, wert + S.verbucht[a.key]);
      }
      var spruch = "„" + g.spruch + "“";
      var zustand = "";
      if (geloest && erg && erg.gesamt > 0) {
        if (mehrheit) { spruch = "„Autsch – euer Einspruch sitzt!“"; zustand = " getroffen"; }
        else { spruch = "„Abgewiesen! Der Paragraf sagt etwas anderes.“"; zustand = " abgewehrt"; }
      } else if (geloest) {
        spruch = "Noch keine Stimmen.";
      }
      var b = el("section", { class: "bl-buehne bl-gegner" + zustand, "aria-label": "Klassen-Gegner " + g.name });
      var fig = el("div", { class: "bl-figur" }, [svgAus(g.svg, "bl-figur-bild")]);
      if (zustand === " abgewehrt") fig.appendChild(el("span", { class: "bl-schild", "aria-hidden": "true", text: "🛡" }));
      b.appendChild(fig);
      var info = el("div", { class: "bl-gegner-info" }, [
        el("p", { class: "bl-buehne-kicker", text: "Klassen-Gegner" }),
        el("p", { class: "bl-gegner-name", text: g.name }),
        energieLeiste(g, wert, vorher),
        el("p", { class: "bl-spruch", text: spruch })
      ]);
      b.appendChild(info);
      b.appendChild(el("button", { type: "button", class: "bl-mini", text: "Neue Runde", title: "Setzt die Energie des Gegners wieder auf voll", onclick: function () { S.energie[g.id] = MAXE; S.verbucht = {}; baue(); } }));
      if (geloest && erg && erg.gesamt > 0) {
        b.appendChild(el("p", { class: "bl-quote" + (mehrheit ? " gut" : " schwach"), text: Math.round(erg.quote * 100) + " % richtig" + (mehrheit ? " · " + S.verbucht[a.key] + " §-Treffer" : " · Einspruch abgewehrt") }));
      }
      b._treffer = (geloest && mehrheit && erg && erg.gesamt > 0) ? S.verbucht[a.key] : 0;
      return b;
    }

    function waageSvg() {
      return '<svg viewBox="0 0 320 210" class="bl-waage-svg" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="blGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc8a"/><stop offset=".5" stop-color="#d4a52a"/><stop offset="1" stop-color="#a8791a"/></linearGradient>' +
        '<linearGradient id="blGold2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8861f"/><stop offset=".5" stop-color="#f3d67c"/><stop offset="1" stop-color="#b8861f"/></linearGradient></defs>' +
        '<ellipse cx="160" cy="200" rx="70" ry="7" fill="#e9dcc0"/>' +
        '<path d="M118 196h84l-8-12h-68z" fill="url(#blGold)" stroke="#8a6414" stroke-width="1.5"/>' +
        '<rect x="154" y="40" width="12" height="146" rx="5" fill="url(#blGold2)" stroke="#8a6414" stroke-width="1.2"/>' +
        '<circle cx="160" cy="30" r="11" fill="url(#blGold)" stroke="#8a6414" stroke-width="1.5"/>' +
        '<circle cx="160" cy="30" r="4" fill="#fff6d6"/>' +
        '<g class="bl-balken-g">' +
          '<rect x="36" y="44" width="248" height="8" rx="4" fill="url(#blGold2)" stroke="#8a6414" stroke-width="1.2"/>' +
          '<circle cx="160" cy="48" r="7" fill="url(#blGold)" stroke="#8a6414" stroke-width="1.2"/>' +
          '<g class="bl-schale bl-schale-l"><line x1="52" y1="50" x2="24" y2="118" stroke="#a8791a" stroke-width="2"/><line x1="52" y1="50" x2="80" y2="118" stroke="#a8791a" stroke-width="2"/><path d="M16 118h72c0 18-16 28-36 28s-36-10-36-28z" fill="url(#blGold)" stroke="#8a6414" stroke-width="1.5"/><ellipse cx="52" cy="118" rx="36" ry="5" fill="#f8e6a6" stroke="#8a6414" stroke-width="1"/></g>' +
          '<g class="bl-schale bl-schale-r"><line x1="268" y1="50" x2="240" y2="118" stroke="#a8791a" stroke-width="2"/><line x1="268" y1="50" x2="296" y2="118" stroke="#a8791a" stroke-width="2"/><path d="M232 118h72c0 18-16 28-36 28s-36-10-36-28z" fill="url(#blGold)" stroke="#8a6414" stroke-width="1.5"/><ellipse cx="268" cy="118" rx="36" ry="5" fill="#f8e6a6" stroke="#8a6414" stroke-width="1"/></g>' +
        '</g></svg>';
    }

    function buehneWaage(geloest, erg) {
      var b = el("section", { class: "bl-buehne bl-waage", "aria-label": "Waage der Justitia" });
      var winkel = 0, seiteK = "";
      if (geloest && erg && erg.gesamt > 0) {
        winkel = -(erg.quote - 0.5) * 2 * 17; // positiv = nach rechts (Gegenseite)
        seiteK = erg.quote > 0.5 ? " zur-klasse" : (erg.quote < 0.5 ? " zur-gegenseite" : "");
      }
      b.classList.add(seiteK.trim() || "gleich");
      var oben = el("div", { class: "bl-waage-koepfe" }, [
        el("span", { class: "bl-seite klasse", text: "Klasse" }),
        el("span", { class: "bl-seite gegen", text: "Gegenseite" })
      ]);
      b.appendChild(oben);
      var svg = svgAus(waageSvg(), "bl-waage-bild");
      b.appendChild(svg);
      var g = svg.querySelector(".bl-balken-g");
      var sl = svg.querySelector(".bl-schale-l"), sr = svg.querySelector(".bl-schale-r");
      var start = S.waageWinkel || 0;
      g.style.transform = "rotate(" + start + "deg)";
      sl.style.transform = "rotate(" + (-start) + "deg)";
      sr.style.transform = "rotate(" + (-start) + "deg)";
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        g.style.transform = "rotate(" + winkel.toFixed(2) + "deg)";
        sl.style.transform = "rotate(" + (-winkel).toFixed(2) + "deg)";
        sr.style.transform = "rotate(" + (-winkel).toFixed(2) + "deg)";
      }); });
      S.waageWinkel = winkel;
      var txt;
      if (geloest && erg && erg.gesamt > 0) txt = Math.round(erg.quote * 100) + " % richtig · " + Math.round((1 - erg.quote) * 100) + " % falsch";
      else if (geloest) txt = "Noch keine Stimmen.";
      else txt = "Die Waage steht im Gleichgewicht.";
      b.appendChild(el("p", { class: "bl-quote" + seiteK.replace(" zur-klasse", " gut").replace(" zur-gegenseite", " schwach"), text: txt }));
      return b;
    }

    function buehneBalken(a, geloest, erg) {
      var b = el("section", { class: "bl-buehne bl-balkenmodus", "aria-label": "Abstimmungsergebnis" });
      b.appendChild(el("p", { class: "bl-buehne-kicker", text: "Live-Abstimmung" }));
      if (!geloest) {
        var r = S.runden[a.key];
        b.appendChild(el("p", { class: "bl-gross-zahl", id: "bl-gross", text: S.demo ? ((r ? r.abgegeben : 0) + " / " + GESAMT) : String(S.echtGesamt) }));
        b.appendChild(el("p", { class: "bl-spruch", text: "haben abgestimmt. Die Ergebnisse erscheinen erst beim Auflösen." }));
      } else if (erg && erg.gesamt > 0) {
        b.appendChild(el("p", { class: "bl-gross-zahl" + (erg.quote > 0.5 ? " gut" : " schwach"), text: Math.round(erg.quote * 100) + " %" }));
        b.appendChild(el("p", { class: "bl-spruch", text: "der Klasse haben richtig abgestimmt (" + erg.richtig + " von " + erg.gesamt + " Stimmen)." }));
      } else {
        b.appendChild(el("p", { class: "bl-spruch", text: "Noch keine Stimmen." }));
      }
      return b;
    }

    function ergebnis(a, opt) {
      var r = S.runden[a.key];
      if (!r || !r.abgegeben) return { gesamt: 0, stimmen: opt.map(function () { return 0; }), richtig: 0, quote: 0 };
      var ri = 0; opt.forEach(function (o, i) { if (o.richtig) ri = i; });
      return { gesamt: r.abgegeben, stimmen: r.stimmen.slice(), richtig: r.stimmen[ri], quote: r.stimmen[ri] / r.abgegeben };
    }

    function baue() {
      var art = d.querySelector("article.bm-fall");
      if (!art || !L) return;
      var a = aktuell();
      var opt = a.F.daten.schritte[a.s].optionen;
      var geloest = !!art.querySelector(".bm-loesung");
      d.body.classList.toggle("bl-live", S.live);
      d.body.classList.toggle("bl-hand", !S.live);
      d.body.classList.toggle("bl-geloest", geloest);
      kopfWerkzeuge();
      art.querySelectorAll(".bl-buehne, .bl-status").forEach(function (n) { n.remove(); });
      var liste = art.querySelector(".bm-optionen");
      if (!liste) return;
      var lis = liste.querySelectorAll("li.bm-opt");
      lis.forEach(function (li) { var x = li.querySelector(".bl-erg"); if (x) x.remove(); li.classList.remove("bl-mit-erg"); });

      if (!S.live) { testleiste(); return; }

      if (!geloest) {
        var r = S.runden[a.key];
        var st = el("div", { class: "bl-status", role: "status", "aria-live": "polite" }, [
          el("span", { class: "bl-status-punkt", "aria-hidden": "true" }),
          el("span", { text: "Live-Abstimmung läuft · " }),
          el("strong", { id: "bl-zaehler", text: S.demo ? ((r ? r.abgegeben : 0) + " / " + GESAMT + " abgestimmt") : (S.echt ? S.echtGesamt + " abgestimmt" : "Runde wird gestartet …") })
        ]);
        if (S.demo) {
          st.appendChild(el("span", { class: "bl-fortschritt", "aria-hidden": "true" }, [el("span", { class: "bl-fortschritt-fuell" })]));
          st.appendChild(el("span", { class: "bl-bereit", id: "bl-bereit", text: "Alle Stimmen da – bereit zum Auflösen (Leertaste)", hidden: !(r && r.fertig) }));
          st.querySelector(".bl-fortschritt-fuell").style.width = Math.round((r ? r.abgegeben : 0) / GESAMT * 100) + "%";
        } else if (S.echt) {
          st.appendChild(el("span", { class: "bl-raum" }, ["Raum-Code: ", el("strong", { id: "bl-raum", text: S.echt.raum_code })]));
          st.appendChild(el("button", { type: "button", class: "bl-qr-knopf", text: "QR-Code", onclick: qrOeffnen }));
          if (S.echt.klasse) st.appendChild(el("span", { class: "bl-klasse-hinweis", text: "Die Klasse sieht die Frage automatisch." }));
        }
        art.querySelector(".bm-titel").after(st);
      }

      var erg = geloest ? ergebnis(a, opt) : null;
      var buehne;
      if (S.modus === "gegner") buehne = buehneGegner(a, geloest, erg);
      else if (S.modus === "waage") buehne = buehneWaage(geloest, erg);
      else buehne = buehneBalken(a, geloest, erg);
      liste.after(buehne);

      if (geloest) {
        lis.forEach(function (li, i) {
          var n = erg.stimmen[i] || 0;
          var p = erg.gesamt ? Math.round(n / erg.gesamt * 100) : 0;
          var e = el("span", { class: "bl-erg", "aria-label": n + " Stimmen, " + p + " Prozent" }, [
            el("span", { class: "bl-erg-spur", "aria-hidden": "true" }, [el("span", { class: "bl-erg-fuell" })]),
            el("span", { class: "bl-erg-zahl", text: n + " · " + p + " %" })
          ]);
          var fuell = e.querySelector(".bl-erg-fuell");
          var anim = S.animieren === a.key && !ruhig();
          fuell.style.width = anim ? "0%" : p + "%";
          li.appendChild(e);
          li.classList.add("bl-mit-erg");
          if (anim) requestAnimationFrame(function () { requestAnimationFrame(function () { fuell.style.width = p + "%"; }); });
        });
        if (S.animieren === a.key && buehne._treffer && !ruhig()) salve(buehne, buehne._treffer);
      }
      S.animieren = null;
      testleiste();
    }

    function salve(buehne, treffer) {
      var fig = buehne.querySelector(".bl-figur");
      if (!fig) return;
      var n = Math.max(3, treffer * 2);
      for (var i = 0; i < n; i++) {
        (function (i) {
          var s = el("span", { class: "bl-schuss", "aria-hidden": "true", text: "§" });
          s.style.top = (20 + Math.random() * 60) + "%";
          s.style.animationDelay = (i * 110) + "ms";
          buehne.appendChild(s);
          S.timer.push(setTimeout(function () { s.remove(); }, 1100 + i * 110));
        })(i);
      }
      S.timer.push(setTimeout(function () { fig.classList.add("zuck"); }, 650));
      S.timer.push(setTimeout(function () { fig.classList.remove("zuck"); }, 1500));
    }

    function testleiste() {
      var alt = d.querySelector(".bl-test"); if (alt) alt.remove();
      if (!S.live || !S.demo) return;
      var t = el("aside", { class: "bl-test", "aria-label": "Vorschau-Testleiste" }, [
        el("span", { class: "bl-test-label", text: "Nur Vorschau:" }),
        el("button", { type: "button", class: "bl-test-btn", text: "Simulieren: 80 % richtig", onclick: function () { simuliere(0.8); } }),
        el("button", { type: "button", class: "bl-test-btn", text: "Simulieren: 35 % richtig", onclick: function () { simuliere(0.35); } }),
        el("button", { type: "button", class: "bl-test-btn", text: "Handy-Ansicht testen", onclick: handyOeffnen })
      ]);
      d.body.appendChild(t);
    }

    function handyOeffnen() {
      if (d.querySelector(".bl-handy-root")) return;
      var a = aktuell();
      var root = el("div", { class: "bl-handy-root" });
      var zu = function () { root.remove(); d.removeEventListener("keydown", onKey, true); var b = d.querySelector(".bl-test-btn:last-child"); if (b) b.focus(); };
      function onKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); zu(); } }
      d.addEventListener("keydown", onKey, true);
      var rahmen = el("div", { class: "bl-handy", role: "dialog", "aria-modal": "true", "aria-label": "Handy-Ansicht der Schülerinnen und Schüler" });
      rahmen.appendChild(el("div", { class: "bl-handy-kopf" }, [
        el("strong", { text: "Handy-Ansicht der Klasse" }),
        el("button", { type: "button", class: "bl-handy-zu", "aria-label": "Schließen", text: "×", onclick: zu })
      ]));
      var screen = el("div", { class: "bl-handy-schirm" });
      handyAnsicht(screen, a.F.daten, a.s, true);
      rahmen.appendChild(screen);
      rahmen.appendChild(el("p", { class: "bl-handy-fuss" }, ["Am eigenen Handy testen: ", el("a", { href: "index.html?abstimmen=demo&fall=" + encodeURIComponent(a.F.code) + (a.s ? "&s=" + a.s : ""), target: "_blank", rel: "noopener", text: "Schüler-Abstimmung öffnen" })]));
      root.appendChild(el("div", { class: "bl-handy-hg", onclick: zu }));
      root.appendChild(rahmen);
      d.body.appendChild(root);
      rahmen.querySelector(".bl-handy-zu").focus();
    }

    var letzterGeloest = null, letzterKey = null;
    function pruefen() {
      var art = d.querySelector("article.bm-fall");
      if (!art) return;
      var a = aktuell();
      var geloest = !!art.querySelector(".bm-loesung");
      if (letzterKey === a.key && letzterGeloest === false && geloest === true) S.animieren = a.key;
      if (letzterKey !== a.key) { stopTimer(); S.animieren = null; if (!S.demo && S.live && S.echt) setTimeout(function () { echtStarten(false); }, 0); }
      if (!S.demo && letzterKey === a.key && letzterGeloest === false && geloest === true && S.live && S.echt && !S.echtStand[a.key]) {
        // Erst die echten Summen holen, dann Lösung samt Animation zeigen
        var zu = d.getElementById("bm-loesung-zu");
        if (zu && !S.echtWartet) {
          S.echtWartet = true;
          zu.click();
          echtAufloesen(a.key, function () {
            S.echtWartet = false;
            var btn = d.getElementById("bm-loesung-btn");
            if (btn) btn.click();
          });
          return;
        }
      }
      if (!S.demo && letzterGeloest === true && geloest === false && S.echt && S.echt.status === "aufgeloest") {
        // Lösung wieder ausgeblendet: gleiche Frage neu öffnen
        delete S.echtStand[a.key]; delete S.runden[a.key]; delete S.verbucht[a.key];
        apiPost({ aktion: "status", runde_id: S.echt.runde_id, host_token: S.echt.host_token, status: "offen" }).then(function () { S.echt.status = "offen"; echtSpeichern(); }).catch(function () { });
      }
      letzterKey = a.key; letzterGeloest = geloest;
      var kopf = d.querySelector("header.bm-kopf");
      var fehlt = S.live ? !art.querySelector(".bl-buehne") : !d.body.classList.contains("bl-hand");
      if (kopf && !kopf.querySelector(".bl-kopf")) fehlt = true;
      if (fehlt) baue();
    }
    var app = d.getElementById("lv");
    var geplant = false;
    new MutationObserver(function () {
      if (geplant) return; geplant = true;
      setTimeout(function () { geplant = false; pruefen(); }, 0);
    }).observe(app, { childList: true, subtree: true });
    // Kopfzeile: Vollbild/Barrierefreiheit werden nachträglich eingefügt
    setTimeout(pruefen, 0);
    setTimeout(pruefen, 300);
    if (!S.demo && S.live) {
      var gem = echtLaden();
      setTimeout(function () {
        if (gem && gem.runde_id && gem.key === aktuell().key) {
          apiGet("aktion=stand&runde_id=" + gem.runde_id + "&host_token=" + encodeURIComponent(gem.host_token)).then(function (j) {
            if (j && j.ok && j.runde.status !== "beendet") { S.echt = gem; S.echt.status = j.runde.status; S.echtGesamt = j.gesamt; baue(); echtPollen(); }
            else echtStarten(true);
          }).catch(function () { echtStarten(true); });
        } else echtStarten(true);
      }, 350);
      window.addEventListener("pagehide", function () { /* Runde bleibt bis zum Ablauf (4 h) gültig */ });
    }
  }

  /* ================= Schüler-Handy-Ansicht ================= */
  function fallDaten(code) {
    var alle = [].concat(window.KURZFAELLE || [], window.MUSTERFAELLE || []);
    for (var i = 0; i < alle.length; i++) if (alle[i].kennung === code) return alle[i];
    var m = /^F(\d+)$/.exec(code || "");
    if (m && window.FAELLE) for (var j = 0; j < window.FAELLE.length; j++) if (window.FAELLE[j].id.indexOf("recht-fall" + m[1] + "-") === 0) return window.FAELLE[j];
    return (window.KURZFAELLE || [])[0];
  }
  function txt(f, s, feld, orig, oi) {
    var SP = window.RQ_SPRACHE;
    return SP && SP.fallText ? SP.fallText(f.kennung || "", s, feld, orig, oi) : (orig || "");
  }

  function handyAnsicht(ziel, f, s, imRahmen, senden) {
    ziel.textContent = "";
    var S = f.schritte[s] || f.schritte[0];
    var wrap = el("div", { class: "ha-wrap" + (imRahmen ? " im-rahmen" : "") });
    wrap.appendChild(el("p", { class: "ha-kicker", text: "Live-Abstimmung · Fall " + (f.kennung || "") + (f.schritte.length > 1 ? " · Schritt " + (s + 1) + " von " + f.schritte.length : "") }));
    wrap.appendChild(el("h1", { class: "ha-titel", text: f.titel }));
    if (s === 0 && f.einleitung) wrap.appendChild(el("p", { class: "ha-text", text: txt(f, 0, "einleitung", f.einleitung) }));
    if (S.zusatz) wrap.appendChild(el("p", { class: "ha-text", text: txt(f, s, "zusatz", S.zusatz) }));
    wrap.appendChild(el("p", { class: "ha-frage", text: txt(f, s, "text", S.text) }));
    var gewaehlt = -1;
    var meld = el("p", { class: "ha-meldung", role: "status", "aria-live": "polite", text: "Tippe auf deine Antwort. Deine Stimme ist anonym." });
    var liste = el("div", { class: "ha-optionen", role: "group", "aria-label": "Antwortmöglichkeiten" });
    var knoepfe = [];
    S.optionen.forEach(function (o, i) {
      var b = el("button", { type: "button", class: "ha-opt", "aria-pressed": "false" }, [
        el("span", { class: "ha-buchstabe", "aria-hidden": "true", text: String.fromCharCode(65 + i) }),
        el("span", { class: "ha-opt-text", text: txt(f, s, "opt_text", o.text, i) })
      ]);
      b.addEventListener("click", function () {
        gewaehlt = i;
        knoepfe.forEach(function (k, j) { k.classList.toggle("gewaehlt", j === i); k.setAttribute("aria-pressed", j === i ? "true" : "false"); });
        meld.classList.remove("fehler");
        if (!senden) {
          meld.textContent = "Stimme anonym gezählt – du kannst sie bis zur Auflösung ändern.";
          meld.classList.add("ok");
          return;
        }
        meld.textContent = "Stimme wird gesendet …";
        senden(String.fromCharCode(65 + i)).then(function (j) {
          if (j && j.ok) { meld.textContent = "Stimme anonym abgegeben – du kannst sie bis zur Auflösung ändern."; meld.classList.add("ok"); }
          else if (j && j.fehler === "nicht_offen") { meld.textContent = "Die Abstimmung ist schon aufgelöst. Deine Stimme zählt nicht mehr."; meld.classList.add("fehler"); }
          else { meld.textContent = "Das hat nicht geklappt. Bitte tippe noch einmal."; meld.classList.add("fehler"); }
        }).catch(function () { meld.textContent = "Keine Verbindung. Bitte tippe noch einmal."; meld.classList.add("fehler"); });
      });
      knoepfe.push(b);
      liste.appendChild(b);
    });
    wrap.appendChild(liste);
    wrap.appendChild(meld);
    wrap.appendChild(el("p", { class: "ha-fuss", text: "Kein Login, keine Namen. Gezählt wird nur, wie viele Stimmen jede Antwort bekommt." }));
    ziel.appendChild(wrap);
  }

  /* Echte Abstimmung am Schülergerät */
  var API_S = "https://api.profmasar.at/lizenz/api/abstimmung.php";
  function sPost(daten) { return fetch(API_S, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten), cache: "no-store", referrerPolicy: "no-referrer" }).then(function (r) { return r.json(); }); }
  function sGet(q) { return fetch(API_S + "?" + q, { method: "GET", cache: "no-store", referrerPolicy: "no-referrer" }).then(function (r) { return r.json(); }); }
  function voterId() {
    var v = null;
    try { v = sessionStorage.getItem("rq_abstimmung_voter"); } catch (e) { }
    if (!v || !/^[A-Za-z0-9_-]{16,128}$/.test(v)) {
      var b = new Uint8Array(18); crypto.getRandomValues(b);
      v = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      try { sessionStorage.setItem("rq_abstimmung_voter", v); } catch (e) { }
    }
    return v;
  }
  function fallNachKennung(code) {
    var alle = [].concat(window.KURZFAELLE || [], window.MUSTERFAELLE || []);
    for (var i = 0; i < alle.length; i++) if (alle[i].kennung === code) return alle[i];
    var m = /^F(\d+)$/.exec(code || "");
    if (m && window.FAELLE) for (var j = 0; j < window.FAELLE.length; j++) if (window.FAELLE[j].id.indexOf("recht-fall" + m[1] + "-") === 0) return window.FAELLE[j];
    return null;
  }
  function sender(rundeId) {
    return function (wahl) { return sPost({ aktion: "stimme", runde_id: rundeId, voter_id: voterId(), wahl: wahl }); };
  }

  if (seite !== "beamer") {
    var qp = params();
    var raum = typeof qp.abstimmen === "string" && qp.abstimmen !== "demo" ? qp.abstimmen.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
    if (raum.length === 4) {
      var zeigen = function () {
        d.body.classList.add("ha-seite");
        var app = d.getElementById("app");
        var lade = function () {
          sGet("aktion=aktiv&raum_code=" + encodeURIComponent(raum)).then(function (j) {
            app.textContent = "";
            if (!j || !j.ok) {
              app.appendChild(el("div", { class: "ha-wrap" }, [el("h1", { class: "ha-titel", text: "Keine Abstimmung offen" }), el("p", { class: "ha-text", text: "Für den Raum-Code " + raum + " läuft gerade keine Abstimmung. Bitte schau auf den Beamer." }), el("button", { type: "button", class: "ha-opt", text: "Nochmal nachsehen", onclick: lade })]));
              return;
            }
            var rd = j.runde, f = fallNachKennung(rd.fall_id);
            if (!f) { app.appendChild(el("p", { class: "ha-wrap", text: "Diesen Fall gibt es nicht." })); return; }
            var s = Math.max(0, Math.min(f.schritte.length - 1, rd.schritt | 0));
            handyAnsicht(app, f, s, false, sender(rd.runde_id));
            if (rd.status !== "offen") { var mm = app.querySelector(".ha-meldung"); if (mm) mm.textContent = "Die Abstimmung ist schon aufgelöst."; }
            d.title = "Abstimmen: " + f.titel + " – Recht Quest";
            var merk = rd.runde_id + "#" + rd.fall_id + "#" + rd.schritt;
            var t = setInterval(function () {
              if (d.visibilityState !== "visible") return;
              sGet("aktion=aktiv&raum_code=" + encodeURIComponent(raum)).then(function (k) {
                if (k && k.ok && (k.runde.runde_id + "#" + k.runde.fall_id + "#" + k.runde.schritt !== merk)) { clearInterval(t); lade(); }
              }).catch(function () { });
            }, 5000);
          }).catch(function () {
            app.textContent = "";
            app.appendChild(el("div", { class: "ha-wrap" }, [el("p", { class: "ha-text", text: "Keine Verbindung. Bitte versuch es gleich noch einmal." }), el("button", { type: "button", class: "ha-opt", text: "Nochmal nachsehen", onclick: lade })]));
          });
        };
        lade();
        var n = 0; var iv = setInterval(function () { n++; if (!app.querySelector(".ha-wrap")) lade(); if (n > 8) clearInterval(iv); }, 300);
      };
      if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", zeigen); else zeigen();
    } else if (qp.abstimmen !== "demo") {
      var banner = null, bekannt = null, weggeklickt = null;
      var klasseCode = function () { try { var c = localStorage.getItem("rechtsquest:lizenz:klassencode") || ""; c = c.toUpperCase().replace(/[^A-Z0-9]/g, ""); return c.length === 8 ? c : null; } catch (e) { return null; } };
      var bannerWeg = function () { if (banner) { banner.remove(); banner = null; } };
      var overlay = function (rd) {
        if (d.querySelector(".ha-overlay-root")) return;
        var f = fallNachKennung(rd.fall_id); if (!f) return;
        var s = Math.max(0, Math.min(f.schritte.length - 1, rd.schritt | 0));
        var root = el("div", { class: "ha-overlay-root" });
        var zu = function () { root.remove(); };
        root.appendChild(el("div", { class: "bl-handy-hg", onclick: zu }));
        var box = el("div", { class: "ha-overlay", role: "dialog", "aria-modal": "true", "aria-label": "Frage am Beamer – jetzt abstimmen" });
        box.appendChild(el("button", { type: "button", class: "bl-handy-zu ha-overlay-zu", "aria-label": "Schließen", text: "×", onclick: zu }));
        var inhalt = el("div", { class: "ha-overlay-inhalt" });
        handyAnsicht(inhalt, f, s, false, sender(rd.runde_id));
        box.appendChild(inhalt);
        root.appendChild(box);
        d.body.appendChild(root);
      };
      var pruefeKlasse = function () {
        var kc = klasseCode();
        if (!kc || d.visibilityState !== "visible" || d.body.classList.contains("ha-seite")) { if (!kc) bannerWeg(); return; }
        sGet("aktion=aktiv&klasse_code=" + encodeURIComponent(kc)).then(function (j) {
          if (!j || !j.ok || j.runde.status !== "offen") { bannerWeg(); bekannt = null; return; }
          bekannt = j.runde;
          var key = j.runde.runde_id + "#" + j.runde.fall_id + "#" + j.runde.schritt;
          if (weggeklickt === key) return;
          if (banner && banner.getAttribute("data-key") === key) return;
          bannerWeg();
          banner = el("div", { class: "ha-banner", role: "status" }, [
            el("button", { type: "button", class: "ha-banner-btn", onclick: function () { overlay(bekannt); } }, [el("span", { class: "ha-banner-punkt", "aria-hidden": "true" }), "Frage am Beamer – Jetzt abstimmen"]),
            el("button", { type: "button", class: "ha-banner-zu", "aria-label": "Hinweis ausblenden", text: "×", onclick: function () { weggeklickt = key; bannerWeg(); } })
          ]);
          banner.setAttribute("data-key", key);
          d.body.appendChild(banner);
        }).catch(function () { });
      };
      setTimeout(pruefeKlasse, 1500);
      setInterval(pruefeKlasse, 5000);
      d.addEventListener("visibilitychange", function () { if (d.visibilityState === "visible") pruefeKlasse(); });
    }
  }

  if (seite !== "beamer" && params().abstimmen === "demo") {
    var q = params();
    var f = fallDaten(q.fall || "1.1");
    var s = Math.max(0, Math.min(f.schritte.length - 1, parseInt(q.s, 10) || 0));
    var start = function () {
      d.body.classList.add("ha-seite");
      var app = d.getElementById("app");
      handyAnsicht(app, f, s, false);
      d.title = "Abstimmen: " + f.titel + " – Recht Quest";
      // Die App baut beim Start eventuell neu auf – kurz nachhalten.
      var n = 0;
      var iv = setInterval(function () {
        n++;
        if (!app.querySelector(".ha-wrap")) handyAnsicht(app, f, s, false);
        if (n > 12) clearInterval(iv);
      }, 250);
    };
    if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", start); else start();
  }
})();
