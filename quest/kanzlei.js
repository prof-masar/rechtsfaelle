/* Recht Quest – Kanzlei-Vorschau (26.12.2026)
   Kanzlei-Lernweg, 7 Gerichtsverhandlungen, 6 „Einspruch!“-Akten, 14 Blitz-Fälle, 3 Story-Musterfälle,
   Barrierefreiheit (Schrift, Kontrast, Ruhig-Modus) und kurze „So geht’s“-Tour.
   Kein Tracking, kein externes Netz, Speicherung nur lokal im Browser (localStorage). */
(function () {
  "use strict";
  var app = document.getElementById("app");
  if (!app) return;

  var KEY = "rq_kanzlei_v1";
  var BF_KEY = "rq_kanzlei_bf_v1";

  /* ---------------- Barrierefreiheit ---------------- */
  function ladeBf() {
    var d = { schrift: "normal", kontrast: "normal", ruhig: false };
    try {
      var r = JSON.parse(localStorage.getItem(BF_KEY) || "null");
      if (r && typeof r === "object") {
        if (r.schrift === "gross" || r.schrift === "sehrgross") d.schrift = r.schrift;
        if (r.kontrast === "hoch") d.kontrast = "hoch";
        if (r.ruhig === true) d.ruhig = true;
      }
    } catch (e) { }
    return d;
  }
  function wendeBfAn(bf) {
    var h = document.documentElement;
    h.classList.toggle("kz-schrift-gross", bf.schrift === "gross");
    h.classList.toggle("kz-schrift-sehrgross", bf.schrift === "sehrgross");
    h.classList.toggle("kz-kontrast-hoch", bf.kontrast === "hoch");
    h.classList.toggle("kz-ruhig", !!bf.ruhig);
  }
  function speichereBf(bf) {
    try { localStorage.setItem(BF_KEY, JSON.stringify(bf)); } catch (e) { }
    wendeBfAn(bf);
  }
  wendeBfAn(ladeBf());

  /* ---------------- Speicher & Karriereweg ---------------- */
  var STUFEN = [
    { ab: 0, name: "Praktikant:in" },
    { ab: 80, name: "Rechtsassistent:in" },
    { ab: 180, name: "Junior-Jurist:in" },
    { ab: 320, name: "Partner:in" }
  ];
  function stufeFuer(xp) {
    var idx = 0;
    for (var i = 0; i < STUFEN.length; i++) if (xp >= STUFEN[i].ab) idx = i;
    return { nr: idx + 1, name: STUFEN[idx].name, ab: STUFEN[idx].ab, next: STUFEN[idx + 1] || null };
  }
  function laden() {
    var s = { avatar: "eule", xp: 0, siege: {}, einspruch: {}, muster: {}, blitzBest: 0, letzteStufe: 1 };
    try {
      var r = JSON.parse(localStorage.getItem(KEY) || "null");
      if (r && typeof r === "object") {
        if (AVATARE.some(function (a) { return a.id === r.avatar; })) s.avatar = r.avatar;
        if (typeof r.xp === "number" && r.xp >= 0) s.xp = Math.floor(r.xp);
        if (r.siege && typeof r.siege === "object") s.siege = r.siege;
        if (r.einspruch && typeof r.einspruch === "object") s.einspruch = r.einspruch;
        if (r.muster && typeof r.muster === "object") s.muster = r.muster;
        if (typeof r.blitzBest === "number" && r.blitzBest >= 0) s.blitzBest = Math.floor(r.blitzBest);
        if (typeof r.letzteStufe === "number" && r.letzteStufe >= 1) s.letzteStufe = r.letzteStufe;
      }
    } catch (e) { }
    return s;
  }
  function speichern(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } }

  function faelleXp() {
    try {
      var r = JSON.parse(localStorage.getItem("rechtsquest_v1") || "null");
      if (!r || !r.items) return 0;
      var sum = 0;
      Object.keys(r.items).forEach(function (id) {
        var it = r.items[id] || {};
        sum += Math.max(Number(it.bestXp) || 0, Number(it.teilXp) || 0);
      });
      return sum;
    } catch (e) { return 0; }
  }
  function gesamtXp(s) {
    if (window.RQQuest && typeof window.RQQuest.gesamtXp === "function") return window.RQQuest.gesamtXp();
    var k = s ? s.xp : laden().xp;
    return faelleXp() + (typeof k === "number" && k > 0 ? Math.floor(k) : 0);
  }
  var aufstiegHinweis = null;
  function plusXp(n, extraFn) {
    var s = laden();
    var vorher = stufeFuer(gesamtXp(s)).nr;
    s.xp += n;
    if (extraFn) extraFn(s);
    speichern(s);
    var nachher = stufeFuer(gesamtXp(s));
    if (nachher.nr > vorher) {
      s.letzteStufe = nachher.nr;
      aufstiegHinweis = "Aufstieg in der Kanzlei! Du bist jetzt " + nachher.name + ".";
      speichern(s);
    }
    try { window.dispatchEvent(new Event("rq-xp-geaendert")); } catch (e) { }
    return s;
  }
  function gesamtSiege(s) {
    var k, c = 0;
    for (k in (s.siege || {})) if (s.siege[k]) c += s.siege[k];
    return c;
  }

  /* ---------------- DOM-Helfer ---------------- */
  function el(tag, attrs, kinder) {
    var n = document.createElement(tag), k;
    if (attrs) for (k in attrs) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "html") n.innerHTML = attrs[k];
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    }
    (kinder || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function sp(v) {
    return (window.RQSprache && typeof window.RQSprache.waehle === "function") ? window.RQSprache.waehle(v) : (v && typeof v === "object" ? (v.einfach || v.fach || "") : String(v == null ? "" : v));
  }
  function spFall(kennung, nr, feld, orig, optIdx) {
    return (window.RQSprache && typeof window.RQSprache.fallText === "function") ? window.RQSprache.fallText(kennung, (nr || 1) - 1, feld, orig, optIdx) : orig;
  }
  function rich(node, text, opts) {
    var s = sp(text);
    if (window.RQRich && typeof window.RQRich.set === "function") {
      return window.RQRich.set(node, s, Object.assign({ frei: true }, opts || {}));
    }
    node.textContent = s;
    return node;
  }
  function svgAus(markup, cls) {
    var w = document.createElement("div");
    w.innerHTML = markup;
    var s = w.firstChild;
    if (cls) s.setAttribute("class", cls);
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    return s;
  }
  function oben() { try { app.focus({ preventScroll: true }); } catch (e) { } window.scrollTo(0, 0); }
  function istKapitelGebaeude() { return typeof window.RQ_GEBAEUDE === "number"; }
  function istZentrale() { return window.RQ_GEBAEUDE === "zentrale"; }
  function siegeText(n) { return n === 1 ? "1 Sieg" : n + " Siege"; }
  function gebaeudeZurueck() {
    return typeof window.RQLernwegGebaeudeZurueck === "function" && window.RQLernwegGebaeudeZurueck();
  }
  function zurStart() {
    if (gebaeudeZurueck()) return;
    if (typeof window.RQZurStartseite === "function") window.RQZurStartseite();
    else location.reload();
  }
  function ansichtStarten(cls) {
    while (app.firstChild) app.removeChild(app.firstChild);
    app.className = "app view-wide kz-view" + (cls ? " " + cls : "");
  }
  function kopf(titel, zurueckFn, zurueckText) {
    var defText = "← Startseite";
    return el("header", { class: "kz-kopf" }, [
      el("button", { class: "btn ghost kz-zurueck", type: "button", text: zurueckText || defText, onclick: zurueckFn || zurStart }),
      el("h1", { class: "kz-titel", text: titel }),
    ]);
  }
  function fuss() {
    return el("p", { class: "fussnote", role: "note", text: "Fiktiver Lernfall. Personen und Geschehen sind erfunden. Es gilt österreichisches Recht." });
  }
  function mischen(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  var LOB = ["Volltreffer!", "Treffer!", "Stark!", "Richtig erkannt!", "Gut argumentiert!"];
  function lob() { return LOB[Math.floor(Math.random() * LOB.length)]; }

  /* ---------------- Inline-SVGs: Avatare & 7 Rechts-Gegner ---------------- */
  var AVATARE = [
    { id: "eule", name: "Schlaue Eule", svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e8e3fb"/><path d="M16 22 20 10l8 7h8l8-7 4 12z" fill="#6b4fb3"/><ellipse cx="32" cy="36" rx="18" ry="19" fill="#7d5fc4"/><ellipse cx="32" cy="41" rx="11" ry="12" fill="#efe9ff"/><circle cx="25" cy="31" r="7" fill="#fff"/><circle cx="39" cy="31" r="7" fill="#fff"/><circle cx="26" cy="31" r="3.2" fill="#1f2430"/><circle cx="38" cy="31" r="3.2" fill="#1f2430"/><path d="M29 38h6l-3 4z" fill="#f0a830"/></svg>' },
    { id: "fuchs", name: "Flinker Fuchs", svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ffe9d6"/><path d="M12 14l14 10H12zM52 14 38 24h14z" fill="#e0762b"/><path d="M12 22c0-4 8-6 20-6s20 2 20 6c0 14-8 30-20 34C20 52 12 36 12 22z" fill="#ef8a3c"/><path d="M18 36c4 8 9 14 14 16 5-2 10-8 14-16-4 4-9 6-14 6s-10-2-14-6z" fill="#fff4ea"/><circle cx="24" cy="31" r="2.8" fill="#1f2430"/><circle cx="40" cy="31" r="2.8" fill="#1f2430"/><ellipse cx="32" cy="42" rx="3" ry="2.2" fill="#1f2430"/></svg>' },
    { id: "dachs", name: "Wacher Dachs", svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e6e9ee"/><circle cx="17" cy="18" r="6" fill="#4a4f5a"/><circle cx="47" cy="18" r="6" fill="#4a4f5a"/><ellipse cx="32" cy="36" rx="19" ry="18" fill="#5a606c"/><path d="M32 14c-5 0-7 8-7 20s2 20 7 22c5-2 7-10 7-22s-2-20-7-20z" fill="#f4f5f7"/><path d="M22 20c-3 4-4 10-3 16 3-1 5-6 6-12zM42 20c3 4 4 10 3 16-3-1-5-6-6-12z" fill="#2b2f38"/><circle cx="24" cy="33" r="2.6" fill="#1f2430"/><circle cx="40" cy="33" r="2.6" fill="#1f2430"/><ellipse cx="32" cy="46" rx="3.4" ry="2.6" fill="#1f2430"/></svg>' },
    { id: "specht", name: "Klarer Specht", svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e1f1fb"/><path d="M22 14c2-6 18-6 20 0l-2 4H24z" fill="#d23b3b"/><ellipse cx="31" cy="36" rx="17" ry="19" fill="#2f3a4a"/><ellipse cx="31" cy="41" rx="11" ry="12" fill="#f7f3ea"/><path d="M46 34l14 3-14 4z" fill="#8a8f99"/><circle cx="34" cy="31" r="5.5" fill="#fff"/><circle cx="35" cy="31" r="2.6" fill="#1f2430"/><path d="M18 50l-6 8 10-4z" fill="#2f3a4a"/></svg>' }
  ];
  function avatarVon(id) { for (var i = 0; i < AVATARE.length; i++) if (AVATARE[i].id === id) return AVATARE[i]; return AVATARE[0]; }

  /* 7 Gegenseiten – strikt 1:1 den 7 Bereichen aus gliederung.js zugeordnet */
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
  function bereichVonGegner(g) {
    var gl = window.RQ_GLIEDERUNG && Array.isArray(window.RQ_GLIEDERUNG.bereiche) ? window.RQ_GLIEDERUNG.bereiche : [];
    var b = gl[g.bereichIdx];
    if (!b) return { name: g.fallbackBereich || "", zeile: "", faelle: {} };
    var set = {};
    (b.themen || []).forEach(function (th) {
      (th.faelle || []).forEach(function (k) { set[String(k)] = true; });
    });
    return { name: b.name, zeile: b.zeile || "", faelle: set };
  }
  function gegnerVon(id) { for (var i = 0; i < GEGNER.length; i++) if (GEGNER[i].id === id) return GEGNER[i]; return GEGNER[0]; }
  var DEZERNAT_GEGNER = ["fuchs", "sphinx", "kobold", "vampir", "anwalt", "drache", "krake"];

  function herzen(n, max, cls) {
    var verloren = D && D.treffer && ((cls === "spieler" && D.treffer === "spieler") || (cls === "gegner" && D.treffer === "gegner"));
    var box = el("span", { class: "kz-herzen " + (cls || ""), role: "img", "aria-label": n + " von " + max + " Herzen" });
    for (var i = 0; i < max; i++) {
      var weg = verloren && i === n;
      box.appendChild(el("span", { class: "kz-herz" + (i < n ? "" : " leer") + (weg ? " kz-herz-weg" : ""), "aria-hidden": "true", text: i < n ? "♥" : "♡" }));
    }
    return box;
  }

  function energie(n, max, cls) {
    var verloren = D && D.treffer && cls === "gegner" && D.treffer === "gegner";
    var box = el("span", { class: "kz-energie " + (cls || ""), role: "img", "aria-label": n + " von " + max + " Energiepunkten" });
    for (var i = 0; i < max; i++) {
      var weg = verloren && i === n;
      box.appendChild(el("span", { class: "kz-para-pkt" + (i < n ? "" : " leer") + (weg ? " kz-para-weg" : ""), "aria-hidden": "true", text: "§" }));
    }
    return box;
  }

  /* ---------------- Barrierefreiheit-Dialog ---------------- */
  function oeffneBfDialog() {
    var alt = document.getElementById("kz-bf-overlay");
    if (alt) alt.remove();
    var bf = ladeBf();
    function schließen() { ov.remove(); }
    var ov = el("div", { class: "kz-overlay", id: "kz-bf-overlay", role: "dialog", "aria-modal": "true", "aria-labelledby": "kz-bf-h",
      onclick: function (e) { if (e.target === ov) schließen(); } });
    var dlg = el("div", { class: "kz-dialog" });
    dlg.appendChild(el("div", { class: "kz-dlg-kopf" }, [
      el("h2", { id: "kz-bf-h", text: "Ansicht & Barrierefreiheit" }),
      el("button", { class: "btn ghost", type: "button", text: "✕ Schließen", onclick: schließen })
    ]));

    function gruppe(titel, key, opten) {
      var g = el("div", { class: "kz-bf-gruppe" });
      g.appendChild(el("p", { class: "kz-bf-label", text: titel }));
      var row = el("div", { class: "kz-bf-row", role: "group", "aria-label": titel });
      opten.forEach(function (o) {
        var b = el("button", { type: "button", class: "kz-bf-opt" + (bf[key] === o[0] ? " aktiv" : ""), "data-bf": key + "-" + o[0], "aria-pressed": bf[key] === o[0] ? "true" : "false", text: o[1],
          onclick: function () {
            bf[key] = o[0];
            speichereBf(bf);
            Array.prototype.forEach.call(row.children, function (c) {
              var on = c === b;
              c.classList.toggle("aktiv", on);
              c.setAttribute("aria-pressed", on ? "true" : "false");
            });
          } });
        row.appendChild(b);
      });
      g.appendChild(row);
      return g;
    }

    dlg.appendChild(gruppe("Schriftgröße", "schrift", [["normal", "Normal"], ["gross", "Groß"], ["sehrgross", "Sehr groß"]]));
    dlg.appendChild(gruppe("Kontrast", "kontrast", [["normal", "Normal"], ["hoch", "Hoher Kontrast"]]));
    dlg.appendChild(gruppe("Bewegung & Effekte", "ruhig", [[false, "Standard"], [true, "Ruhig-Modus (ohne Animationen)"]]));
    dlg.appendChild(el("p", { class: "muted small", text: "Deine Einstellungen werden nur auf diesem Gerät gespeichert." }));
    ov.appendChild(dlg);
    document.body.appendChild(ov);
    var first = dlg.querySelector("button");
    if (first) first.focus();
  }

  /* ---------------- „So geht’s“-Tour ---------------- */
  var TOUR_SCHRITTE = [
    { sel: ".lw-kopf", titel: "1 · Stadt des Rechts", text: "Wähle eines der 7 Rechtsgebiete-Gebäude aus – oder starte mit den Kapiteln, die deine Lehrkraft freigegeben hat." },
    { sel: ".lw-station", titel: "2 · Im Gebäude: 3 Wege", text: "In jedem Gebäude warten Fälle, Einspruch! & Blitz-Check sowie die Gerichtsverhandlung im Duell." },
    { sel: ".kz-rang", titel: "3 · XP, Ränge & Orden", text: "Mit jedem gelösten Fall, Check und Duell sammelst du XP für deinen Avatar, steigst im Rang auf und schaltest Orden frei." }
  ];
  function starteTour() {
    var i = 0;
    var alt = document.getElementById("kz-tour-overlay");
    if (alt) alt.remove();
    var aktuellZiel = null;
    function markeWeg() {
      Array.prototype.forEach.call(document.querySelectorAll(".kz-tour-ziel"), function (n) { n.classList.remove("kz-tour-ziel"); });
      aktuellZiel = null;
    }
    var ov = el("div", { class: "kz-tour-wrap", id: "kz-tour-overlay", role: "dialog", "aria-modal": "true", "aria-labelledby": "kz-tour-h" });
    var box = el("div", { class: "kz-tour-box" });
    ov.appendChild(box);
    document.body.appendChild(ov);

    function positioniere() {
      if (!box.isConnected) return;
      var pad = 12, gap = 12;
      var vw = window.innerWidth, vh = window.innerHeight;
      var bw = Math.min(440, vw - pad * 2);
      box.style.width = bw + "px";
      var bh = box.offsetHeight || 180;
      if (!aktuellZiel || !aktuellZiel.isConnected) {
        box.style.left = Math.max(pad, Math.round((vw - bw) / 2)) + "px";
        box.style.top = Math.max(pad, Math.min(vh - bh - pad, Math.round((vh - bh) / 2))) + "px";
        return;
      }
      var r = aktuellZiel.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var left = Math.round(cx - bw / 2);
      left = Math.max(pad, Math.min(vw - bw - pad, left));
      var topBelow = Math.round(r.bottom + gap);
      var topAbove = Math.round(r.top - bh - gap);
      var top;
      if (topBelow + bh <= vh - pad) top = topBelow;
      else if (topAbove >= pad) top = topAbove;
      else top = Math.max(pad, Math.min(vh - bh - pad, vh - bh - pad));
      box.style.left = left + "px";
      box.style.top = top + "px";
    }
    function onKey(e) { if (e.key === "Escape") beenden(); }
    window.addEventListener("resize", positioniere);
    window.addEventListener("scroll", positioniere, true);
    document.addEventListener("keydown", onKey);

    function zeichne() {
      markeWeg();
      var st = TOUR_SCHRITTE[i];
      var ziel = document.querySelector(st.sel);
      if (ziel) {
        aktuellZiel = ziel;
        ziel.classList.add("kz-tour-ziel");
        var ruhig = ladeBf().ruhig || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        try { ziel.scrollIntoView({ behavior: ruhig ? "auto" : "smooth", block: "center" }); } catch (e) { }
      }
      while (box.firstChild) box.removeChild(box.firstChild);
      box.appendChild(el("div", { class: "kz-tour-top" }, [
        el("span", { class: "kz-tour-nr", text: "Schritt " + (i + 1) + " von " + TOUR_SCHRITTE.length }),
        el("button", { class: "btn ghost", type: "button", text: "✕ Beenden", onclick: beenden })
      ]));
      box.appendChild(el("h2", { id: "kz-tour-h", text: st.titel }));
      box.appendChild(el("p", { text: st.text }));
      box.appendChild(el("div", { class: "kz-tour-knoepfe" }, [
        i > 0 ? el("button", { class: "btn ghost", type: "button", text: "← Zurück", onclick: function () { i--; zeichne(); } }) : null,
        i < TOUR_SCHRITTE.length - 1
          ? el("button", { class: "btn primary", type: "button", text: "Weiter →", onclick: function () { i++; zeichne(); } })
          : el("button", { class: "btn primary", type: "button", text: "Verstanden!", onclick: beenden })
      ]));
      positioniere();
      setTimeout(positioniere, 120);
      setTimeout(positioniere, 360);
    }
    function beenden() {
      markeWeg();
      window.removeEventListener("resize", positioniere);
      window.removeEventListener("scroll", positioniere, true);
      document.removeEventListener("keydown", onKey);
      ov.remove();
    }
    zeichne();
  }

  /* ---------------- Startseite: Kanzlei-Lernweg + 4 Modi + Dezernate ---------------- */
  var wahlOffen = false;
  function nachStart() {
    if (app.querySelector(".kz-start")) return;
    var s = laden(), xp = gesamtXp(s), av = avatarVon(s.avatar), st = stufeFuer(xp);

    /* Kopfzeile erweitern: So geht's, Barrierefreiheit, Lehrkraft/Beamer */
    var top = app.querySelector("header.top");
    if (top && !top.querySelector(".kz-kopf-werkzeuge")) {
      var tools = el("div", { class: "kz-kopf-werkzeuge" }, [
        el("button", { class: "kz-tour-pille", type: "button", text: "So geht’s", onclick: starteTour }),
        el("a", { class: "kz-lehrer-link", href: "lehrerversion.html", text: "Lehrkraft / Beamer" })
      ]);
      top.appendChild(tools);
    }

    var box = el("section", { class: "kz-start", "aria-label": "Kanzlei-Karriere" });

    /* Stufenaufstieg-Banner falls gerade erreicht */
    if (aufstiegHinweis) {
      var msg = aufstiegHinweis;
      aufstiegHinweis = null;
      box.appendChild(el("div", { class: "kz-aufstieg", role: "status", "aria-live": "polite" }, [
        el("span", { text: "🎉 " + msg })
      ]));
    }

    /* Kanzlei-Karriere-Karte */
    var anteil = st.next ? Math.min(100, Math.round(100 * (xp - st.ab) / (st.next.ab - st.ab))) : 100;
    var siege = gesamtSiege(s);
    var karte = el("div", { class: "kz-rang" }, [
      el("button", { class: "kz-avatar-knopf", type: "button", "aria-expanded": wahlOffen ? "true" : "false", "aria-controls": "kz-avatarwahl",
        "aria-label": "Dein Avatar: " + av.name + ". Antippen zum Wechseln.", onclick: function () { wahlOffen = !wahlOffen; zurStart(); } },
        [svgAus(av.svg, "kz-avatar"), el("span", { class: "kz-avatar-hint", text: "wechseln" })]),
      el("div", { class: "kz-rang-text" }, [
        el("p", { class: "kz-rang-name" }, [el("b", { text: av.name }), el("span", { class: "kz-stufe-badge", text: st.name })]),
        el("div", { class: "kz-rang-bar", "aria-hidden": "true" }, [el("span", { style: "width:" + anteil + "%" })]),
        el("p", { class: "kz-rang-xp", text: xp + " XP" + (st.next ? " · noch " + (st.next.ab - xp) + " bis " + st.next.name : " · Höchster Rang erreicht") })
      ])
    ]);
    box.appendChild(karte);

    if (wahlOffen) {
      var wahl = el("div", { class: "kz-avatarwahl", id: "kz-avatarwahl", role: "group", "aria-label": "Avatar wählen" });
      AVATARE.forEach(function (a) {
        wahl.appendChild(el("button", { class: "kz-avatarwahl-k" + (a.id === s.avatar ? " aktiv" : ""), type: "button", "aria-pressed": a.id === s.avatar ? "true" : "false",
          onclick: function () { var t = laden(); t.avatar = a.id; speichern(t); wahlOffen = false; zurStart(); } },
          [svgAus(a.svg, "kz-avatar klein"), el("span", { text: a.name })]));
      });
      box.appendChild(wahl);
    }

    /* Die 4 Sonder-Modi leben jetzt im Gebäude „Kanzlei-Zentrale“ auf der Stadt-Karte. */

    if (top && top.nextSibling) app.insertBefore(box, top.nextSibling);
    else app.insertBefore(box, app.firstChild);

    /* 7 bestehende Bereiche als Kanzlei-Dezernate aufwerten (1–3 Sterne + direkter Verhandlungs-Einstieg) */
    var introH = app.querySelector(".g-intro h2");
    if (introH) introH.textContent = "Deine 7 Kanzlei-Dezernate";
    var karten = app.querySelectorAll(".g-grid > .g-card");
    Array.prototype.forEach.call(karten, function (card, idx) {
      var gid = DEZERNAT_GEGNER[idx] || "sphinx";
      var g = gegnerVon(gid);
      var countTxt = (card.querySelector(".g-count b") || {}).textContent || "0 von 1";
      var m = /(d+)s+vons+(d+)/.exec(countTxt);
      var erledigt = m ? parseInt(m[1], 10) : 0, ges = m ? parseInt(m[2], 10) : 1;
      var q = ges ? erledigt / ges : 0;
      var hatSieg = !!(s.siege && s.siege[gid]);
      var sterne = (q >= 0.66 || (hatSieg && q >= 0.3)) ? 3 : (q >= 0.33 || hatSieg) ? 2 : erledigt > 0 ? 1 : 0;

      var meta = card.querySelector(".g-meta");
      if (meta && !card.querySelector(".kz-dez-sterne")) {
        var stBox = el("span", { class: "kz-dez-sterne", "aria-label": sterne + " von 3 Sternen in diesem Dezernat" });
        for (var k = 0; k < 3; k++) stBox.appendChild(el("span", { class: k < sterne ? "voll" : "", "aria-hidden": "true", text: "★" }));
        meta.insertBefore(stBox, meta.firstChild);
      }
      /* Valider Wrapper ohne verschachtelten Button */
      var wrap = el("div", { class: "kz-dez-wrap" + (card.classList.contains("wide") ? " wide" : "") });
      card.parentNode.insertBefore(wrap, card);
      wrap.appendChild(card);
      wrap.appendChild(el("button", { class: "kz-dez-duell", type: "button", "data-dez-gegner": gid,
        text: "⚖️ Verhandlung: " + g.name,
        onclick: function () { duellStart(gid); oben(); } }));
    });
  }

  function modusKarte(id, icon, titel, text, badge, fn) {
    return el("button", { class: "kz-modus kz-modus-" + id, type: "button", "data-kz": id, onclick: function () { fn(); oben(); } }, [
      el("span", { class: "kz-modus-icon", "aria-hidden": "true", text: icon }),
      el("span", { class: "kz-modus-text" }, [
        el("span", { class: "kz-modus-kopf" }, [el("span", { class: "kz-modus-titel", text: titel }), el("span", { class: "kz-modus-badge", text: badge })]),
        el("span", { class: "kz-modus-sub", text: text })
      ])
    ]);
  }

  /* ---------------- A. Gerichtsverhandlung (7 Gegner, 1:1 pro Bereich) ---------------- */
  function fragenPool(g) {
    var alle = Array.isArray(window.KURZFAELLE) ? window.KURZFAELLE : [];
    var bi = bereichVonGegner(g);
    var res = [];
    alle.forEach(function (f) {
      if (!f || f.typ !== "kurzfall" || !Array.isArray(f.schritte)) return;
      if (!bi.faelle[String(f.kennung)]) return;
      f.schritte.forEach(function (st, i) {
        if (!st || !Array.isArray(st.optionen) || !st.optionen.some(function (o) { return o.richtig; })) return;
        res.push({
          titel: f.titel, kennung: f.kennung, bereich: bi.name, nr: i + 1, gesamt: f.schritte.length,
          lage: i === 0 ? (f.einleitung || "") : (st.zusatz || ""),
          frage: st.text || "",
          optionen: st.optionen.map(function (o, oi) { return { text: o.text, richtig: !!o.richtig, feedback: o.feedback || "", origIdx: oi }; })
        });
      });
    });
    return res;
  }

  function renderDuellWahl() {
    ansichtStarten();
    aktivModus = "duell-wahl";
    var s = laden(), av = avatarVon(s.avatar);
    app.appendChild(kopf("Gerichtsverhandlung"));
    app.appendChild(el("p", { class: "kz-lead", text: "Jede der 7 Gegenseiten vertritt genau einen Rechtsbereich. Du hast 4 Herzen, die Gegenseite hat 5 Energiepunkte. Das Duell läuft bis zur Entscheidung." }));
    var grid = el("div", { class: "kz-gegner-grid" });
    GEGNER.forEach(function (g) {
      var gew = (s.siege && s.siege[g.id]) || 0;
      var bi = bereichVonGegner(g);
      grid.appendChild(el("button", { class: "kz-gegner", type: "button", "data-gegner": g.id, "data-bereich": bi.name, onclick: function () { duellStart(g.id); oben(); } }, [
        svgAus(g.svg, "kz-gegner-bild"),
        el("span", { class: "kz-gegner-name", text: g.name }),
        el("span", { class: "kz-gegner-bereich", text: bi.name + (bi.zeile ? " · " + bi.zeile : "") }),
        el("span", { class: "kz-gegner-spruch", text: "„" + g.spruch + "“" }),
        el("span", { class: "kz-gegner-los", text: gew ? "✓ " + gew + "× besiegt · Nochmal" : "Verhandlung beginnen" })
      ]));
    });
    app.appendChild(grid);
    app.appendChild(el("p", { class: "muted small", text: "Du trittst an als " + av.name + ". Alle Fragen stammen ausschließlich aus dem jeweiligen Rechtsbereich." }));
    app.appendChild(fuss());
  }

  var D = null;
  function duellStart(gid) {
    var g = gegnerVon(gid);
    var bi = bereichVonGegner(g);
    D = { g: g, bereich: bi.name, pool: mischen(fragenPool(g)), pos: 0, spieler: 4, gegner: 5, frageNr: 0, richtig: 0, beantwortet: false, gewaehlt: null, gemischtOpts: null };
    if (!D.pool.length) { renderDuellWahl(); return; }
    D.frageNr = 1;
    D.gemischtOpts = mischen(duellFrage().optionen);
    renderDuell();
  }
  function duellFrage() {
    if (D.pos >= D.pool.length) { D.pool = mischen(D.pool); D.pos = 0; }
    return D.pool[D.pos];
  }
  function duellLeiste() {
    var s = laden(), av = avatarVon(s.avatar), g = D.g;
    return el("div", { class: "kz-duell" + (D.treffer === "gegner" ? " treffer-gegner" : "") + (D.treffer === "spieler" ? " treffer-spieler" : ""), "data-frage": D.frageNr, role: "status", "aria-live": "polite" }, [
      el("div", { class: "kz-duell-seite" }, [
        svgAus(av.svg, "kz-duell-bild"),
        el("div", {}, [el("p", { class: "kz-duell-name", text: av.name }), herzen(D.spieler, 4, "spieler")])
      ]),
      el("span", { class: "kz-vs", "aria-hidden": "true", text: "VS" }),
      el("div", { class: "kz-duell-seite rechts" }, [
        el("div", {}, [el("p", { class: "kz-duell-name", text: g.name }), energie(D.gegner, 5, "gegner")]),
        svgAus(g.svg, "kz-duell-bild")
      ])
    ]);
  }
  function renderDuell() {
    ansichtStarten("kz-duell-view");
    aktivModus = "duell";
    var f = duellFrage();
    if (!D.gemischtOpts) D.gemischtOpts = mischen(f.optionen);
    app.appendChild(kopf(D.g.name + " · " + D.bereich, function () { if (istKapitelGebaeude() && gebaeudeZurueck()) return; renderDuellWahl(); }, istKapitelGebaeude() ? "← Zurück zum Gebäude" : "← Gegenseite wählen"));
    if (!(window.RQSprache && typeof RQSprache.hatZweiFassungen === "function" && RQSprache.hatZweiFassungen(f.kennung))) {
      var sprachGruppe = app.querySelector(".kz-kopf .rq-sprache-gruppe");
      if (sprachGruppe) sprachGruppe.remove();
    }
    app.appendChild(duellLeiste());
    var karte = el("section", { class: "kz-karte" });
    var lageText = spFall(f.kennung, f.nr, f.nr === 1 ? "einleitung" : "zusatz", f.lage);
    if (lageText) karte.appendChild(rich(el("p", { class: "kz-lage" }), lageText));
    var frageP = el("p", { class: "kz-frage" });
    var frageB = el("b");
    rich(frageB, spFall(f.kennung, f.nr, "text", f.frage));
    frageP.appendChild(frageB);
    karte.appendChild(frageP);
    var opts = el("div", { class: "kz-opts", role: "group", "aria-label": "Antworten" });
    D.gemischtOpts.forEach(function (o) {
      var optLabel = spFall(f.kennung, f.nr, "opt_text", o.text, o.origIdx);
      var b = el("button", { class: "opt kz-opt", type: "button", "data-richtig": o.richtig ? "1" : "0", text: optLabel, onclick: function (ev) { duellAntwort(o, ev.currentTarget, opts, f); } });
      if (D.beantwortet) {
        b.disabled = true;
        if (o.richtig) b.classList.add("right");
        if (D.gewaehlt === o && !o.richtig) b.classList.add("wrong");
      }
      opts.appendChild(b);
    });
    karte.appendChild(opts);
    var fb = el("div", { class: "kz-feedback", id: "kz-feedback", "aria-live": "polite" });
    karte.appendChild(fb);
    app.appendChild(karte);
    if (D.beantwortet && D.gewaehlt) duellFeedbackFuellen(fb, D.gewaehlt, f, false);
  }
  function duellFeedbackFuellen(fb, o, f, fokusWeiter) {
    while (fb.firstChild) fb.removeChild(fb.firstChild);
    var richtig = !!o.richtig;
    fb.className = "kz-feedback " + (richtig ? "ok" : "nok");
    fb.appendChild(el("p", { class: "kz-fb-kopf", text: richtig ? lob() : "Leider nicht richtig." }));
    fb.appendChild(el("span", { class: "sr-only", text: richtig ? D.g.name + " verliert 1 Energiepunkt." : "Du verlierst 1 Herz." }));
    fb.appendChild(rich(el("p", { class: "kz-fb-text" }), spFall(f.kennung, f.nr, "opt_feedback", o.feedback || "", o.origIdx)));
    var ende = D.spieler <= 0 || D.gegner <= 0;
    var weiter = el("button", { class: "btn primary kz-weiter", type: "button", text: ende ? "Zum Urteil" : "Nächste Frage", onclick: function () {
      if (ende) { renderDuellEnde(D.gegner <= 0); oben(); }
      else { D.pos++; D.frageNr++; D.beantwortet = false; D.gewaehlt = null; D.gemischtOpts = mischen(duellFrage().optionen); renderDuell(); oben(); }
    } });
    fb.appendChild(weiter);
    if (fokusWeiter) weiter.focus({ preventScroll: true });
  }
  function duellAntwort(o, btn, opts, f) {
    if (D.beantwortet) return;
    D.beantwortet = true;
    D.gewaehlt = o;
    var richtig = !!o.richtig;
    Array.prototype.forEach.call(opts.children, function (b) {
      b.disabled = true;
      if (b.getAttribute("data-richtig") === "1") b.classList.add("right");
    });
    if (!richtig) btn.classList.add("wrong");
    if (richtig) { D.gegner--; D.richtig++; } else { D.spieler--; }
    D.treffer = richtig ? "gegner" : "spieler";
    var leiste = app.querySelector(".kz-duell");
    if (leiste) leiste.parentNode.replaceChild(duellLeiste(), leiste);
    D.treffer = null;
    duellFeedbackFuellen(document.getElementById("kz-feedback"), o, f, true);
  }
  function naechsteUnbesiegteGegenseite(aktuelleId) {
    var s = laden();
    var startIdx = 0;
    for (var i = 0; i < GEGNER.length; i++) if (GEGNER[i].id === aktuelleId) { startIdx = i; break; }
    for (var off = 1; off <= GEGNER.length; off++) {
      var cand = GEGNER[(startIdx + off) % GEGNER.length];
      if (!(s.siege && s.siege[cand.id])) return cand;
    }
    return null;
  }
  function renderDuellEnde(sieg) {
    ansichtStarten();
    aktivModus = "duell-ende";
    var av = avatarVon(laden().avatar);
    var xp = sieg ? 35 : 10;
    plusXp(xp, function (s) { if (sieg) s.siege[D.g.id] = (s.siege[D.g.id] || 0) + 1; });
    app.appendChild(kopf(D.g.name + " · " + D.bereich, function () { if (istKapitelGebaeude() && gebaeudeZurueck()) return; renderDuellWahl(); }, istKapitelGebaeude() ? "← Zurück zum Gebäude" : "← Gegenseite wählen"));

    var sterneZahl = sieg ? (D.spieler >= 4 ? 3 : D.spieler >= 2 ? 2 : 1) : 0;
    var buehne = el("section", { class: "kz-ende " + (sieg ? "sieg" : "niederlage"), "data-ergebnis": sieg ? "sieg" : "niederlage" });

    if (sieg) {
      var funken = el("div", { class: "kz-funken", "aria-hidden": "true" });
      for (var f = 0; f < 10; f++) funken.appendChild(el("span", { class: "kz-funke f" + f }));
      buehne.appendChild(funken);
    }

    var figSpieler = el("div", { class: "kz-ende-figur " + (sieg ? "spieler-sieg" : "spieler-ko") }, [
      sieg ? svgAus('<svg viewBox="0 0 48 26"><path d="M4 22 8 6l10 9 6-11 6 11 10-9 4 16z" fill="#e5a91a" stroke="#9e6d08" stroke-width="2"/></svg>', "kz-krone") : null,
      !sieg ? el("div", { class: "kz-kreis-sterne", "aria-hidden": "true" }, [el("span", { text: "★" }), el("span", { text: "✦" }), el("span", { text: "★" })]) : null,
      svgAus(av.svg, "kz-ende-bild"),
      herzen(D.spieler, 4)
    ]);
    var figGegner = el("div", { class: "kz-ende-figur " + (sieg ? "gegner-ko" : "gegner-sieg") }, [
      svgAus(D.g.svg, "kz-ende-bild"),
      energie(D.gegner, 5, "gegner")
    ]);
    buehne.appendChild(el("div", { class: "kz-ende-bilder" }, [figSpieler, figGegner]));

    if (sieg) {
      var stSvg = el("div", { class: "kz-sieges-sterne", role: "img", "aria-label": sterneZahl + " von 3 Sternen" });
      for (var st = 0; st < 3; st++) {
        stSvg.appendChild(svgAus('<svg viewBox="0 0 36 36"><path d="M18 3l4.6 9.3 10.3 1.5-7.4 7.2 1.8 10.2L18 26.4l-9.3 4.8 1.8-10.2-7.4-7.2 10.3-1.5z" fill="' + (st < sterneZahl ? "#e5a91a" : "#d8d3c8") + '"/></svg>', "kz-s-stern" + (st < sterneZahl ? " voll" : "")));
      }
      buehne.appendChild(stSvg);
    } else {
      buehne.appendChild(el("div", { class: "kz-herz-bruch", "aria-hidden": "true" }, [
        el("span", { class: "kz-hb-links", text: "♥" }),
        el("span", { class: "kz-hb-rechts", text: "♥" }),
        el("span", { class: "kz-hb-splitter s1" }),
        el("span", { class: "kz-hb-splitter s2" }),
        el("span", { class: "kz-hb-splitter s3" })
      ]));
    }

    buehne.appendChild(el("h2", { class: "kz-ende-titel", text: sieg ? "Verhandlung gewonnen!" : "Diesmal hat die Gegenseite gewonnen." }));
    buehne.appendChild(el("p", { text: sieg ? D.g.name + " hat keine Energiepunkte mehr. Deine Kanzlei hat stark argumentiert!" : "Dein letztes Herz ist weg. Lies die Begründungen nach und geh sofort in die nächste Runde." }));
    buehne.appendChild(el("p", { class: "kz-xp-pille", text: D.richtig + " richtige " + (D.richtig === 1 ? "Antwort" : "Antworten") + " in " + D.frageNr + " Fragen · +" + xp + " XP" }));

    var knoepfe;
    if (sieg) {
      var naechste = naechsteUnbesiegteGegenseite(D.g.id);
      knoepfe = [
        naechste
          ? el("button", { class: "btn primary", type: "button", "data-sieg-haupt": "naechste", text: "Nächste Gegenseite", onclick: function () { duellStart(naechste.id); oben(); } })
          : el("button", { class: "btn primary", type: "button", "data-sieg-haupt": "alle", text: "Alle Gegenseiten ansehen", onclick: function () { if (istKapitelGebaeude() && gebaeudeZurueck()) return; renderDuellWahl(); oben(); } }),
        el("button", { class: "btn ghost", type: "button", text: istKapitelGebaeude() ? "Zurück zum Gebäude" : "Gegenseite wählen", onclick: function () { if (istKapitelGebaeude() && gebaeudeZurueck()) return; renderDuellWahl(); oben(); } }),
        el("button", { class: "btn ghost", type: "button", text: istKapitelGebaeude() ? "Zurück zum Gebäude" : "Zur Startseite", onclick: zurStart })
      ];
    } else {
      knoepfe = [
        el("button", { class: "btn primary", type: "button", "data-niederlage-haupt": "nochmal", text: "Nochmal gegen " + D.g.name, onclick: function () { duellStart(D.g.id); oben(); } }),
        el("button", { class: "btn ghost", type: "button", text: istKapitelGebaeude() ? "Zurück zum Gebäude" : "Gegenseite wählen", onclick: function () { if (istKapitelGebaeude() && gebaeudeZurueck()) return; renderDuellWahl(); oben(); } }),
        el("button", { class: "btn ghost", type: "button", text: istKapitelGebaeude() ? "Zurück zum Gebäude" : "Zur Startseite", onclick: zurStart })
      ];
    }
    buehne.appendChild(el("div", { class: "kz-ende-knoepfe" }, knoepfe));
    app.appendChild(buehne);
  }

  /* ---------------- B. „Einspruch!“ – 6 Alltagsdokumente ---------------- */
  var DOKS = [
    {
      "id": "agb",
      "titel": "Online-Shop AGB",
      "kurz": "Elektronik-Shop: Bedingungen im Onlineshop prüfen",
      "auftrag": {
        "einfach": "Du hast im Onlineshop Kopfhörer bestellt. Tippe die problematische Klausel an.",
        "fach": "Du hast als Verbraucher im Fernabsatz Kopfhörer bestellt. Markiere die rechtlich problematische Bestimmung."
      },
      "art": "dok",
      "kopfzeile": "TechnikWelt Online-Shop · Allgemeine Geschäftsbedingungen",
      "teile": [
        {
          "t": {
            "einfach": "1. Geltungsbereich: Diese Bedingungen gelten für alle Bestellungen in unserem Onlineshop.",
            "fach": "1. Geltungsbereich: Diese Allgemeinen Geschäftsbedingungen gelten für sämtliche Vertragsabschlüsse über unseren Onlineshop."
          }
        },
        {
          "t": {
            "einfach": "2. Preise: Alle Preise sind in Euro angegeben und enthalten die gesetzliche Umsatzsteuer.",
            "fach": "2. Preise: Sämtliche Preise verstehen sich in Euro und enthalten die gesetzliche Umsatzsteuer."
          }
        },
        {
          "t": {
            "einfach": "3. Lieferung: Wir liefern innerhalb von 5 Werktagen innerhalb Österreichs.",
            "fach": "3. Lieferung: Die Lieferung erfolgt innerhalb von 5 Werktagen im Inland."
          }
        },
        {
          "t": {
            "einfach": "4. Gewährleistung: Gegenüber Verbraucherinnen und Verbrauchern ist jede Gewährleistung ausgeschlossen.",
            "fach": "4. Gewährleistung: Gegenüber Verbraucherinnen und Verbrauchern sind sämtliche Gewährleistungsansprüche ausgeschlossen."
          },
          "problem": true
        },
        {
          "t": {
            "einfach": "5. Zahlung: Du kannst an der Online-Kassa mit Karte oder per Überweisung zahlen.",
            "fach": "5. Zahlung: Die Zahlung kann an der Online-Kassa mittels Karte oder durch Überweisung erfolgen."
          }
        }
      ],
      "ok": {
        "einfach": "Diese Klausel gilt nicht.",
        "fach": "Diese Gewährleistungsausschluss-Klausel ist unwirksam."
      },
      "erkl": {
        "einfach": "Ein Onlineshop darf deine Gewährleistung nicht einfach streichen (§ 3 VGG). Gehen die Kopfhörer kaputt, hast du Anspruch auf Reparatur oder Austausch (§ 10 VGG).",
        "fach": "Nach § 3 VGG sind die Gewährleistungsrechte von Verbrauchern zwingend und dürfen vor Kenntnis des Mangels weder ausgeschlossen noch eingeschränkt werden. Bei einem Mangel bestehen insbesondere Ansprüche auf Verbesserung oder Austausch (§ 10 VGG)."
      }
    },
    {
      "id": "chat",
      "titel": "WG- & Miet-Chatverlauf",
      "kurz": "Mietrecht: Nachrichten zwischen Mieterin und Vermieter",
      "auftrag": {
        "einfach": "Sara K. mietet ein Zimmer. Tippe die problematische Nachricht an.",
        "fach": "Sara K. ist Mieterin eines Zimmers. Markiere die rechtlich problematische Nachricht."
      },
      "art": "chat",
      "kopfzeile": "Chat · Vermieter Herr G.",
      "teile": [
        {
          "von": "Herr G.",
          "t": {
            "einfach": "Hallo Sara, die Betriebskostenabrechnung schicke ich dir im Jänner.",
            "fach": "Sehr geehrte Frau K., die Betriebskostenabrechnung übermittle ich Ihnen im Jänner."
          }
        },
        {
          "von": "Sara K.",
          "t": {
            "einfach": "Danke! Die Miete für diesen Monat habe ich gestern überwiesen.",
            "fach": "Danke. Den Mietzins für diesen Monat habe ich gestern überwiesen."
          }
        },
        {
          "von": "Herr G.",
          "t": {
            "einfach": "Ist noch nicht am Konto. Wenn das Geld bis morgen früh nicht da ist, tausche ich das Schloss aus und behalte die Kaution.",
            "fach": "Der Betrag ist noch nicht eingelangt. Bei Zahlungsverzug bis morgen früh werde ich das Schloss austauschen und die Kaution einbehalten."
          },
          "problem": true
        },
        {
          "von": "Sara K.",
          "t": {
            "einfach": "Ich schicke dir sofort die Überweisungsbestätigung.",
            "fach": "Ich übermittle Ihnen unverzüglich die Überweisungsbestätigung."
          }
        },
        {
          "von": "Herr G.",
          "t": {
            "einfach": "Die Waschküche wird am Montag kurz gewartet.",
            "fach": "Die Waschküche wird am Montag kurz gewartet."
          }
        }
      ],
      "ok": {
        "einfach": "Der Vermieter darf das Schloss nicht selbst tauschen.",
        "fach": "Ein eigenmächtiger Schlosstausch ist verbotene Eigenmacht."
      },
      "erkl": {
        "einfach": "Auch wenn eine Miete zu spät kommt, darf der Vermieter das Schloss nicht einfach selbst tauschen (§ 339 ABGB). Er muss den Weg über das Gericht gehen. Auch die Kaution darf er nicht einfach als Strafe behalten (§ 16b MRG).",
        "fach": "Eigenmächtiges Auswechseln des Wohnungsschlosses stellt eine unzulässige Besitzstörung dar (§ 339 ABGB). Der Vermieter muss eine Räumung gerichtlich durchsetzen. Zudem ist die Kaution zweckgebunden und darf nicht strafweise verfallen (§ 16b MRG)."
      }
    },
    {
      "id": "arbeit",
      "titel": "Arbeitsvertrag & Kündigung",
      "kurz": "Arbeitsrecht: Dienstvertrag eines Angestellten prüfen",
      "auftrag": {
        "einfach": "Lukas H. beginnt als Angestellter. Tippe die problematische Stelle im Vertrag an.",
        "fach": "Lukas H. tritt ein Angestelltenverhältnis an. Markiere die rechtlich problematische Bestimmung."
      },
      "art": "vertrag",
      "kopfzeile": "Dienstvertrag · Café Sonnenblick GmbH",
      "teile": [
        {
          "t": {
            "einfach": "1. Beginn: Das Dienstverhältnis beginnt am 1. Jänner und gilt auf unbestimmte Zeit.",
            "fach": "1. Beginn: Das Dienstverhältnis beginnt am 1. Jänner und wird auf unbestimmte Zeit abgeschlossen."
          }
        },
        {
          "t": {
            "einfach": "2. Probezeit: Der erste Monat gilt als Probezeit.",
            "fach": "2. Probezeit: Der erste Monat des Dienstverhältnisses gilt als Probezeit."
          }
        },
        {
          "t": {
            "einfach": "3. Urlaub: Im ersten Dienstjahr verzichtet der Dienstnehmer vollständig auf bezahlten Urlaub.",
            "fach": "3. Urlaub: Der Dienstnehmer verzichtet im ersten Dienstjahr zur Gänze auf den bezahlten Erholungsurlaub."
          },
          "problem": true
        },
        {
          "t": {
            "einfach": "4. Gehalt: Das Monatsgehalt richtet sich nach dem geltenden Kollektivvertrag.",
            "fach": "4. Entgelt: Das monatliche Entgelt richtet sich nach dem anzuwendenden Kollektivvertrag."
          }
        },
        {
          "t": {
            "einfach": "5. Arbeitsort: Dienstort ist die Filiale in Wien.",
            "fach": "5. Dienstort: Als Dienstort wird die Filiale in Wien vereinbart."
          }
        }
      ],
      "ok": {
        "einfach": "Auf bezahlten Urlaub kann man im Vertrag nicht verzichten.",
        "fach": "Ein vertraglicher Verzicht auf den gesetzlichen Urlaubsanspruch ist unwirksam."
      },
      "erkl": {
        "einfach": "Alle Arbeitnehmerinnen und Arbeitnehmer haben Anspruch auf fünf Wochen bezahlten Urlaub im Jahr (§ 2 UrlG). Ein Arbeitsvertrag darf dieses Recht nicht streichen.",
        "fach": "Nach § 2 UrlG gebührt Arbeitnehmerinnen und Arbeitnehmern ein zwingender jährlicher Erholungsurlaub von fünf Wochen. Vertragliche Vereinbarungen zu Ungunsten des Arbeitnehmers sind unwirksam."
      }
    },
    {
      "id": "mahnung",
      "titel": "Mahnschreiben",
      "kurz": "Mahnung: Schreiben eines Inkassobüros prüfen",
      "auftrag": {
        "einfach": "Nina F. bekommt eine Mahnung. Tippe die problematische Stelle an.",
        "fach": "Nina F. erhält ein Mahnschreiben. Markiere die rechtlich problematische Stelle."
      },
      "art": "mahnung",
      "kopfzeile": "Letzte Mahnung · SchnellInkasso e.U.",
      "teile": [
        {
          "t": {
            "einfach": "Betreff: Offene Rechnung Nr. 2026-418 über 59,00 €.",
            "fach": "Betreff: Offene Forderung aus Rechnung Nr. 2026-418 über 59,00 €."
          }
        },
        {
          "t": {
            "einfach": "Unsere Buchhaltung hat festgestellt, dass der offene Rechnungsbetrag noch nicht eingelangt ist.",
            "fach": "Unsere Buchhaltung hat festgestellt, dass der offene Rechnungsbetrag bislang nicht eingelangt ist."
          }
        },
        {
          "t": {
            "einfach": "Bitte überweisen Sie den offenen Betrag binnen 10 Tagen auf das unten angeführte Konto.",
            "fach": "Wir fordern Sie auf, den offenen Betrag binnen 10 Tagen auf das unten angeführte Konto zu überweisen."
          }
        },
        {
          "t": {
            "einfach": "Sollten Sie nicht zahlen, pfänden wir am nächsten Werktag sofort Ihr Gehalt und Ihre Wohnung – ganz ohne Gericht.",
            "fach": "Bei Nichtzahlung werden wir am nächsten Werktag im Wege der exekutiven Eintreibung Ihr Gehalt und Ihre Wohnung pfänden, und zwar ohne gerichtlichen Titel."
          },
          "problem": true
        },
        {
          "t": {
            "einfach": "Falls Sie bereits bezahlt haben, betrachten Sie dieses Schreiben bitte als gegenstandslos.",
            "fach": "Sollten Sie die Zahlung bereits geleistet haben, betrachten Sie dieses Schreiben bitte als gegenstandslos."
          }
        }
      ],
      "ok": {
        "einfach": "Ohne Gericht darf niemand pfänden.",
        "fach": "Eine Pfändung ohne gerichtlichen Exekutionstitel ist unzulässig."
      },
      "erkl": {
        "einfach": "Für eine Pfändung braucht man immer zuerst das Gericht – zum Beispiel ein Urteil oder einen Zahlungsbefehl (§ 1 EO). Ein Inkassobüro darf niemals selbst pfänden.",
        "fach": "Nach § 1 EO ist jede Zwangsvollstreckung nur aufgrund eines gerichtlichen Exekutionstitels zulässig. Private Gläubiger oder Inkassobüros dürfen keine eigenmächtige Pfändung vornehmen."
      }
    },
    {
      "id": "abo",
      "titel": "Fitness-Abo-Vertrag",
      "kurz": "Fitnessstudio: Mitgliedschaftsvertrag prüfen",
      "auftrag": {
        "einfach": "Tim B. liest seinen Fitnessstudio-Vertrag. Tippe die problematische Klausel an.",
        "fach": "Tim B. prüft seinen Mitgliedschaftsvertrag. Markiere die rechtlich problematische Bestimmung."
      },
      "art": "vertrag",
      "kopfzeile": "FitPlus Studio · Mitgliedschaftsvertrag",
      "teile": [
        {
          "t": {
            "einfach": "1. Leistung: Die Mitgliedschaft umfasst die Nutzung aller Trainingsgeräte während der Öffnungszeiten.",
            "fach": "1. Leistungsumfang: Die Mitgliedschaft berechtigt zur Nutzung sämtlicher Trainingsgeräte während der Öffnungszeiten."
          }
        },
        {
          "t": {
            "einfach": "2. Monatsbeitrag: Der vereinbarte Beitrag wird jeweils am Monatsersten abgebucht.",
            "fach": "2. Mitgliedsbeitrag: Der vereinbarte Beitrag wird jeweils am Monatsersten eingezogen."
          }
        },
        {
          "t": {
            "einfach": "3. Erstbindung: Die Erstbindung beträgt 12 Monate ab Vertragsbeginn.",
            "fach": "3. Mindestvertragsdauer: Die Erstbindung beträgt 12 Monate ab Vertragsbeginn."
          }
        },
        {
          "t": {
            "einfach": "4. Verlängerung: Kündigt das Mitglied nicht 3 Monate vorher, verlängert sich der Vertrag automatisch um weitere 12 Monate – ohne gesonderten Hinweis des Studios.",
            "fach": "4. Vertragsdauer: Unterbleibt die ordentliche Kündigung durch das Mitglied spätestens 3 Monate vor Ablauf, tritt eine stillschweigende Vertragsverlängerung um weitere 12 Monate ein. Eine Erklärungsfiktion gilt ohne gesonderten Hinweis des Studios."
          },
          "problem": true
        },
        {
          "t": {
            "einfach": "5. Hausordnung: In den Trainingsräumen sind saubere Hallenschuhe zu tragen.",
            "fach": "5. Hausordnung: In den Trainingsräumen ist geeignetes, sauberes Schuhwerk zu tragen."
          }
        }
      ],
      "ok": {
        "einfach": "Eine automatische Verlängerung ohne rechtzeitigen Hinweis gilt nicht.",
        "fach": "Eine stillschweigende Vertragsverlängerung ohne Hinweispflicht im Vertrag ist unwirksam."
      },
      "erkl": {
        "einfach": "Die Hinweispflicht muss schon im Vertrag stehen. Das Studio muss dich zu Beginn der Kündigungsfrist besonders deutlich darauf hinweisen, was passiert, wenn du nicht kündigst, und dir dafür eine angemessene Zeit zum Überlegen lassen (§ 6 Abs. 1 Z 2 KSchG). Das gilt für automatische Verlängerungen mit neuer Bindungsdauer (z. B. weitere 12 Monate) – nicht für unbefristete, monatlich kündbare Abos.",
        "fach": "Nach § 6 Abs. 1 Z 2 KSchG muss die Hinweispflicht bereits im Vertrag verankert sein. Der Unternehmer hat die Verbraucherin oder den Verbraucher zu Beginn der Kündigungsfrist besonders deutlich auf die Folgen des Nicht-Kündigens hinzuweisen, und zwar unter Einräumung einer angemessenen Erklärungsfrist. Dies gilt für automatische Verlängerungen mit neuer Bindungsdauer (z. B. weitere 12 Monate) – nicht für unbefristete, monatlich kündbare Verträge."
      }
    },
    {
      "id": "bescheid",
      "titel": "Behördenbescheid",
      "kurz": "Verwaltungsverfahren: Strafbescheid prüfen",
      "auftrag": {
        "einfach": "Jonas P. bekommt einen Strafbescheid. Tippe die problematische Stelle an.",
        "fach": "Jonas P. erhält einen behördlichen Strafbescheid. Markiere die rechtlich problematische Stelle."
      },
      "art": "bescheid",
      "kopfzeile": "Bezirkshauptmannschaft · Strafbescheid",
      "teile": [
        {
          "t": {
            "einfach": "Spruch: Sie haben am 4. November um 22:40 Uhr ungebührlich störenden Lärm erregt. Geldstrafe: 70 €.",
            "fach": "Spruch: Sie haben am 4. November um 22:40 Uhr ungebührlicherweise störenden Lärm erregt. Es wird eine Geldstrafe von 70 € verhängt."
          }
        },
        {
          "t": {
            "einfach": "Begründung: Der Sachverhalt wurde durch die Anzeige der Polizei festgestellt.",
            "fach": "Begründung: Der maßgebliche Sachverhalt wurde aufgrund der Anzeige der Polizei als erwiesen festgestellt."
          }
        },
        {
          "t": {
            "einfach": "Zahlung: Die Geldstrafe ist binnen zwei Wochen nach Rechtskraft einzuzahlen.",
            "fach": "Zahlung: Die Geldstrafe ist binnen zwei Wochen nach Eintritt der Rechtskraft zu entrichten."
          }
        },
        {
          "t": {
            "einfach": "Rechtsmittelbelehrung: Gegen diesen Bescheid können Sie binnen 3 Tagen Beschwerde an das Landesverwaltungsgericht erheben.",
            "fach": "Rechtsmittelbelehrung: Gegen diesen Bescheid kann binnen einer Frist von 3 Tagen Beschwerde an das Landesverwaltungsgericht erhoben werden."
          },
          "problem": true
        },
        {
          "t": {
            "einfach": "Die Beschwerde ist schriftlich bei der Bezirkshauptmannschaft einzubringen.",
            "fach": "Die Beschwerde ist schriftlich bei der Bezirkshauptmannschaft einzubringen."
          }
        }
      ],
      "ok": {
        "einfach": "Die Frist von 3 Tagen ist viel zu kurz und falsch.",
        "fach": "Die angegebene Rechtsmittelfrist ist gesetzwidrig zu kurz."
      },
      "erkl": {
        "einfach": "Für eine Beschwerde gegen einen Bescheid hast du vier Wochen Zeit, nicht nur 3 Tage (§ 7 VwGVG). Eine falsche, zu kurze Angabe verkürzt deine echte Frist nicht.",
        "fach": "Nach § 7 VwGVG beträgt die Frist zur Erhebung einer Bescheidbeschwerde vier Wochen. Eine unrichtig zu kurz angegebene Rechtsmittelbelehrung verkürzt die gesetzliche Frist nicht."
      }
    }
  ];

  var E = null;
  function renderEinspruchWahl() {
    ansichtStarten();
    aktivModus = "einspruch-wahl";
    var s = laden();
    app.appendChild(kopf("„Einspruch!“ – Akten-Prüfung"));
    app.appendChild(el("p", { class: "kz-lead", text: "Prüfe 6 echte Alltagssituationen: AGB, Chat, Vertrag, Mahnung, Abo und Bescheid. Tippe die rechtswidrige Stelle direkt im Dokument an!" }));
    var liste = el("div", { class: "kz-dok-liste" });
    DOKS.forEach(function (d, i) {
      var done = !!(s.einspruch && s.einspruch[d.id]);
      liste.appendChild(el("button", { class: "kz-dok-wahl" + (done ? " erledigt" : ""), type: "button", "data-dok": d.id, onclick: function () { einspruchStart(i); oben(); } }, [
        el("span", { class: "kz-dok-nr", "aria-hidden": "true", text: done ? "✓" : String(i + 1) }),
        el("span", { class: "kz-dok-info" }, [el("span", { class: "kz-modus-titel", text: d.titel }), el("span", { class: "kz-modus-sub", text: d.kurz })])
      ]));
    });
    app.appendChild(liste);
    app.appendChild(fuss());
  }

  function einspruchStart(idx) {
    E = { idx: idx, d: DOKS[idx], fehler: 0, geloest: false };
    renderEinspruch();
  }
  function renderEinspruch() {
    ansichtStarten("kz-einspruch-view");
    aktivModus = "einspruch";
    var d = E.d;
    app.appendChild(kopf("Einspruch! · " + d.titel, function () { if (istKapitelGebaeude() && gebaeudeZurueck()) return; renderEinspruchWahl(); }, istKapitelGebaeude() ? "← Zurück zum Gebäude" : "← Alle Dokumente"));
    app.appendChild(rich(el("p", { class: "kz-auftrag" }), d.auftrag));
    var wrap = el("div", { class: "kz-einspruch-wrap" });
    var dok = el("section", { class: "kz-dokument " + d.art, "aria-label": d.titel });
    dok.appendChild(el("p", { class: "kz-dok-kopf", text: d.kopfzeile }));
    d.teile.forEach(function (teil, k) {
      var inhalt = [];
      if (teil.von) inhalt.push(el("span", { class: "kz-chat-von", text: teil.von }));
      var teilText = el("span", { class: "kz-teil-text" });
      if (E.geloest) rich(teilText, teil.t); else teilText.textContent = sp(teil.t);
      inhalt.push(teilText);
      var btn = el("button", { class: "kz-teil" + (teil.von === "Sara K." ? " ich" : "") + (E.geloest && teil.problem ? " treffer" : ""), type: "button", "data-teil": k, "data-problem": teil.problem ? "1" : "0",
        onclick: function (ev) { einspruchPruefen(teil, ev.currentTarget); } }, inhalt);
      if (E.geloest) btn.disabled = true;
      dok.appendChild(btn);
    });
    wrap.appendChild(dok);
    var fb = el("div", { class: "kz-feedback kz-einspruch-fb", id: "kz-feedback", "aria-live": "polite" });
    if (E.geloest) {
      einspruchFeedbackFuellen(fb, d, false);
    }
    wrap.appendChild(fb);
    app.appendChild(wrap);
    app.appendChild(fuss());
  }
  function einspruchFeedbackFuellen(fb, d, fokusWeiter) {
    while (fb.firstChild) fb.removeChild(fb.firstChild);
    fb.className = "kz-feedback kz-einspruch-fb ok";
    fb.appendChild(el("div", { class: "kz-stempel", role: "status", text: "EINSPRUCH STATTGEGEBEN!" }));
    fb.appendChild(rich(el("p", { class: "kz-fb-kopf" }), d.ok));
    fb.appendChild(rich(el("p", { class: "kz-fb-text" }), d.erkl));
    var naechstes = E.idx + 1 < DOKS.length;
    var ausGebaeude = istKapitelGebaeude();
    var w = el("button", { class: "btn primary kz-weiter", type: "button", text: ausGebaeude ? "Zurück zum Gebäude" : (naechstes ? "Nächstes Dokument →" : "Zur Dokument-Übersicht"), onclick: function () {
      if (ausGebaeude) { gebaeudeZurueck(); }
      else if (naechstes) einspruchStart(E.idx + 1); else renderEinspruchWahl();
      oben();
    } });
    fb.appendChild(w);
    if (fokusWeiter) w.focus({ preventScroll: true });
  }
  function einspruchPruefen(teil, btn) {
    if (E.geloest) return;
    var fb = document.getElementById("kz-feedback");
    while (fb.firstChild) fb.removeChild(fb.firstChild);
    if (!teil.problem) {
      E.fehler++;
      btn.classList.add("daneben");
      btn.disabled = true;
      fb.className = "kz-feedback kz-einspruch-fb nok";
      fb.appendChild(el("p", { class: "kz-fb-kopf", text: "Diese Stelle ist rechtlich in Ordnung." }));
      fb.appendChild(el("p", { class: "kz-fb-text", text: "Schau dir die übrigen Zeilen im Dokument genau an und tippe die problematische Stelle an." }));
      return;
    }
    E.geloest = true;
    btn.classList.add("treffer");
    Array.prototype.forEach.call(app.querySelectorAll(".kz-teil"), function (b) { b.disabled = true; });
    plusXp(E.fehler === 0 ? 25 : 15, function (s) { s.einspruch[E.d.id] = true; });
    renderEinspruch();
    var neu = document.getElementById("kz-feedback");
    var weiter = neu && neu.querySelector(".kz-weiter");
    if (weiter) weiter.focus({ preventScroll: true });
  }

  /* ---------------- C. Blitz-Runde (14 Mini-Fälle mit Serien-Zähler) ---------------- */
  var BLITZ = [
    { art: "w",
      text: { einfach: "In den AGB eines Onlineshops steht: „Für Verbraucher gibt es keine Gewährleistung.“", fach: "In den AGB eines Elektronik-Shops steht: „Gegenüber Verbraucherinnen und Verbrauchern ist die Gewährleistung ausgeschlossen.“" },
      frage: "Diese AGB-Klausel ist", richtig: "nein",
      erkl: { einfach: "Ein Shop darf deine Gewährleistung nicht einfach streichen (§ 3 VGG).", fach: "Nach § 3 VGG sind Gewährleistungsrechte von Verbraucherinnen und Verbrauchern vor Kenntnis des Mangels zwingend unabdingbar." } },
    { art: "w",
      text: { einfach: "Jonas P. (16, Lehrling) kauft von seinem eigenen Lehrlingsgeld Kopfhörer um 80 €.", fach: "Jonas P., 16 Jahre alt und Lehrling, erwirbt aus seinem eigenen Erwerbseinkommen Kopfhörer um 80 €." },
      frage: "Dieser Kaufvertrag ist", richtig: "ja",
      erkl: { einfach: "Ab 14 Jahren darfst du über dein eigenes verdientes Geld frei verfügen, solange dein Lebensunterhalt nicht gefährdet ist (§ 170 ABGB).", fach: "Nach § 170 ABGB können mündige Minderjährige ab 14 Jahren über eigenes Erwerbseinkommen frei verfügen, sofern die Befriedigung ihrer Lebensbedürfnisse nicht gefährdet ist." } },
    { art: "z",
      text: { einfach: "Der Vermieter schreibt Sara K.: „Wenn die Miete morgen nicht da ist, tausche ich dein Schloss aus.“", fach: "Der Vermieter droht Sara K. an, bei Ausbleiben der Miete am nächsten Tag eigenmächtig das Wohnungsschloss auszutauschen." },
      frage: "Dieses Vorgehen des Vermieters ist", richtig: "nein",
      erkl: { einfach: "Ein Vermieter darf das Schloss niemals selbst austauschen (§ 339 ABGB). Er muss den Weg über das Gericht gehen.", fach: "Nach § 339 ABGB ist jede eigenmächtige Besitzstörung (verbotene Eigenmacht) untersagt. Eine Räumung darf nur gerichtlich durchgesetzt werden." } },
    { art: "w",
      text: { einfach: "Auf einem Bescheid stehen fälschlich nur 10 Tage Beschwerdefrist. Mia R. schickt ihre Beschwerde nach drei Wochen ab.", fach: "Ein behördlicher Bescheid nennt in der Rechtsmittelbelehrung irrtümlich nur 10 Tage Beschwerdefrist. Mia R. bringt die Bescheidbeschwerde nach drei Wochen ein." },
      frage: "Ihre Beschwerde ist", richtig: "ja",
      erkl: { einfach: "Für eine Beschwerde gegen einen Bescheid hast du vier Wochen Zeit (§ 7 VwGVG). Eine falsche Angabe verkürzt die Frist nicht.", fach: "Die gesetzliche Beschwerdefrist beträgt nach § 7 VwGVG vier Wochen; eine unrichtig zu kurze Rechtsmittelbelehrung verkürzt sie nicht." } },
    { art: "w",
      text: { einfach: "Tim B. macht seinen Ferialjob nur mündlich per Handschlag aus. Es gibt keinen schriftlichen Vertrag.", fach: "Tim B. schließt einen Arbeitsvertrag für seinen Ferialjob ausschließlich mündlich ab." },
      frage: "Dieser Arbeitsvertrag ist", richtig: "ja",
      erkl: { einfach: "Verträge gelten grundsätzlich auch mündlich (§ 883 ABGB). Zusätzlich hat Tim B. Anspruch auf einen schriftlichen Dienstzettel (§ 1151 ABGB).", fach: "Im österreichischen Zivilrecht gilt Formfreiheit (§ 883 ABGB): Auch mündliche Arbeitsverträge (§ 1151 ABGB) sind wirksam; daneben besteht Anspruch auf einen Dienstzettel." } },
    { art: "w",
      text: { einfach: "Eine Mietwohnung (MRG) wird schriftlich für genau ein Jahr befristet vermietet.", fach: "Eine Wohnung im Anwendungsbereich des MRG wird schriftlich auf eine befristete Dauer von einem Jahr vermietet." },
      frage: "Diese einjährige Befristung ist", richtig: "nein",
      erkl: { einfach: "Eine befristete Mietwohnung im MRG muss mindestens drei Jahre laufen (§ 29 MRG). Eine kürzere Befristung gilt nicht.", fach: "Nach § 29 MRG beträgt die gesetzliche Mindestbefristungsdauer für Wohnungsmietverträge drei Jahre; eine kürzere Befristung ist unwirksam." } },
    { art: "z",
      text: { einfach: "Nina F. kauft im Geschäft eine Jacke. Nach fünf Tagen gefällt ihr die Farbe nicht mehr. Das Geschäft tauscht die einwandfreie Jacke nicht um.", fach: "Nina F. begehrt fünf Tage nach dem Kauf im stationären Handel den Umtausch einer mangelfreien Jacke wegen Nichtgefallens. Das Geschäft lehnt ab." },
      frage: "Die Ablehnung des Geschäfts ist", richtig: "ja",
      erkl: { einfach: "Beim Kauf direkt im Geschäft gibt es kein allgemeines Rücktrittsrecht ohne Mangel. Das 14-tägige Rücktrittsrecht gilt nur bei Online- oder Haustürgeschäften (§ 11 FAGG).", fach: "Beim stationären Kauf besteht kein gesetzliches Rücktrittsrecht bei mangelfreier Ware. Das 14-tägige Rücktrittsrecht nach § 11 FAGG gilt nur für Fernabsatz- und Auswärtsgeschäfte." } },
    { art: "w",
      text: { einfach: "Vor einer Online-Bestellung muss Tom R. anhaken: „Ich verzichte im Voraus auf mein 14-tägiges Rücktrittsrecht.“", fach: "Ein Onlineshop verlangt vor Vertragsabschluss eine vorformulierte Verzichtserklärung auf das gesetzliche Rücktrittsrecht." },
      frage: "Dieser pauschale Verzicht ist", richtig: "nein",
      erkl: { einfach: "Das 14-tägige Rücktrittsrecht beim Online-Kauf kann man im Voraus nicht pauschal wegstreichen (§ 11 FAGG, § 1 FAGG).", fach: "Die Bestimmungen des FAGG über das Rücktrittsrecht (§ 11 FAGG) sind zugunsten von Verbrauchern zwingend (§ 1 FAGG); ein pauschaler Vorausverzicht ist unwirksam." } },
    { art: "z",
      text: { einfach: "Ein Chef kündigt eine Angestellte ordentlich, während sie im Krankenstand ist.", fach: "Ein Arbeitgeber spricht gegenüber einer Angestellten während ihres Krankenstands eine ordentliche Kündigung aus." },
      frage: "Diese Kündigung im Krankenstand ist grundsätzlich", richtig: "ja",
      erkl: { einfach: "Auch im Krankenstand ist eine ordentliche Kündigung erlaubt, solange Kündigungsfristen und Termine eingehalten werden (§ 20 AngG). Die Entgeltfortzahlung läuft weiter (§ 8 AngG).", fach: "Das Angestelltengesetz verbietet eine Kündigung im Krankenstand nicht; die Fristen und Termine (§ 20 AngG) sowie die Entgeltfortzahlung (§ 8 AngG) bleiben jedoch gewahrt." } },
    { art: "w",
      text: { einfach: "Ein 12-jähriger Schüler kauft ohne seine Eltern ein gebrauchtes E-Bike um 950 € auf Raten.", fach: "Ein unmündiger Minderjähriger (12 Jahre) schließt ohne Zustimmung der gesetzlichen Vertreter einen Ratenkaufvertrag über ein E-Bike um 950 € ab." },
      frage: "Dieser Kaufvertrag ohne Zustimmung der Eltern ist", richtig: "nein",
      erkl: { einfach: "Kinder unter 14 Jahren dürfen allein nur kleine Alltagsgeschäfte machen (§ 170 ABGB). Ein E-Bike um 950 € braucht die Zustimmung der Eltern.", fach: "Die Geschäftsfähigkeit unmündiger Minderjähriger (7 bis 14 Jahre) beschränkt sich nach § 170 ABGB auf altersübliche, geringfügige Geschäfte des täglichen Lebens." } },
    { art: "z",
      text: { einfach: "Ein Inkassobüro schreibt Markus P., es werde nächste Woche ohne Gericht seinen Laptop abholen lassen.", fach: "Ein Inkassobüro kündigt Markus P. die sofortige Sachpfändung seines Laptops ohne gerichtlichen Exekutionstitel an." },
      frage: "Eine solche Pfändung ohne Gericht ist", richtig: "nein",
      erkl: { einfach: "Pfänden darf nur das Gericht bzw. ein Gerichtsvollzieher mit gerichtlichem Titel (§ 1 EO).", fach: "Nach § 1 EO darf eine Zwangsvollstreckung ausschließlich aufgrund eines gerichtlichen Exekutionstitels durchgeführt werden." } },
    { art: "w",
      text: { einfach: "Ein Fitnessstudio verlängert das Jahresabo von Hannah K. automatisch um ein Jahr, ohne sie vorher zu erinnern.", fach: "Ein Fitnessstudio beruft sich auf eine automatische Vertragsverlängerung um ein Jahr, ohne die Verbraucherin zu Beginn der Kündigungsfrist darauf hinzuweisen." },
      frage: "Diese automatische Verlängerung ist", richtig: "nein",
      erkl: { einfach: "Ohne rechtzeitigen Hinweis vor der Kündigungsfrist gilt die automatische Verlängerung nicht (§ 864a ABGB, § 879 ABGB).", fach: "Eine stillschweigende Verlängerung ohne rechtzeitigen Hinweis ist gegenüber Verbrauchern unwirksam; überraschende oder gröblich benachteiligende Klauseln scheitern zudem an § 864a ABGB und § 879 ABGB." } },
    { art: "z",
      text: { einfach: "An der Kassa verlangt eine Verkäuferin von einem 17-Jährigen beim Kauf von Schnaps einen Ausweis und verkauft ihm keinen Alkohol.", fach: "Ein Handelsbetrieb verlangt von einem 17-jährigen Kunden beim Kauf gebrannter alkoholischer Getränke einen Altersnachweis und verweigert die Abgabe." },
      frage: "Die Verweigerung des Verkaufs ist", richtig: "ja",
      erkl: { einfach: "Harter Alkohol darf in Österreich erst ab 18 Jahren verkauft werden. Das Geschäft handelt genau richtig.", fach: "Nach den österreichischen Jugendschutzgesetzen ist die Abgabe gebrannter alkoholischer Getränke an Personen unter 18 Jahren verboten; die Verweigerung ist rechtmäßig und geboten." } },
    { art: "z",
      text: { einfach: "Ein Online-Shop schickt dir ein Paket, das du nie bestellt hast, und legt eine Rechnung über 49 € dazu.", fach: "Ein Unternehmer liefert einem Verbraucher unbestellte Ware samt Zahlungsaufforderung über 49 €." },
      frage: "Eine Zahlungspflicht durch bloßes Schweigen ist", richtig: "nein",
      erkl: { einfach: "Wenn du etwas nicht bestellt hast, musst du nichts zahlen und die Ware auch nicht zurückschicken (§ 861 ABGB).", fach: "Die Zusendung unbestellter Sachen begründet nach § 861 ABGB (und den Verbraucherschutzregeln) weder eine Zahlungs- noch eine Rücksendepflicht." } }
  ];
  var BL = null;
  var BLITZ_ALLE = BLITZ;
  var blitzKapitel = null;
  function blitzStart() {
    BLITZ = BLITZ_ALLE;
    blitzKapitel = null;
    BL = { i: 0, treffer: 0, serie: 0, besteSerie: 0, gewaehlt: null };
    renderBlitz();
  }
  function blitzStartKapitel(indices, bereichIdx) {
    BLITZ = indices.map(function (i) { return BLITZ_ALLE[i]; }).filter(Boolean);
    blitzKapitel = bereichIdx;
    BL = { i: 0, treffer: 0, serie: 0, besteSerie: 0, gewaehlt: null };
    renderBlitz();
  }
  function renderBlitz() {
    ansichtStarten("kz-blitz-view");
    aktivModus = "blitz";
    var f = BLITZ[BL.i];
    var paar = f.art === "w" ? ["Wirksam", "Unwirksam"] : ["Zulässig", "Unzulässig"];
    app.appendChild(kopf(blitzKapitel != null ? "Blitz-Check" : "Blitz-Runde", zurStart, istKapitelGebaeude() ? "← Zurück zum Gebäude" : undefined));
    app.appendChild(el("div", { class: "kz-fortschritt" }, [
      el("span", { class: "kz-fort-text", text: (BL.i + 1) + " von " + BLITZ.length }),
      el("div", { class: "kz-rang-bar", "aria-hidden": "true" }, [el("span", { style: "width:" + Math.round(100 * BL.i / BLITZ.length) + "%" })]),
      el("span", { class: "kz-serie" + (BL.serie >= 2 ? " heiss" : ""), "data-serie": String(BL.serie), text: "🔥 Serie: " + BL.serie })
    ]));
    var karte = el("section", { class: "kz-karte" });
    karte.appendChild(rich(el("p", { class: "kz-lage" }), f.text));
    var fP = el("p", { class: "kz-frage" });
    var fB = el("b");
    rich(fB, f.frage + " … ?");
    fP.appendChild(fB);
    karte.appendChild(fP);
    var zwei = el("div", { class: "kz-zwei" });
    [["ja", paar[0]], ["nein", paar[1]]].forEach(function (p) {
      var b = el("button", { class: "kz-zwei-knopf", type: "button", "data-wert": p[0], text: p[1], onclick: function (ev) { blitzAntwort(p[0], ev.currentTarget, zwei, f); } });
      if (BL.gewaehlt !== null) {
        b.disabled = true;
        if (p[0] === f.richtig) b.classList.add("right");
        if (p[0] === BL.gewaehlt && BL.gewaehlt !== f.richtig) b.classList.add("wrong");
      }
      zwei.appendChild(b);
    });
    karte.appendChild(zwei);
    var fb = el("div", { class: "kz-feedback", id: "kz-feedback", "aria-live": "polite" });
    karte.appendChild(fb);
    app.appendChild(karte);
    if (BL.gewaehlt !== null) blitzFeedbackFuellen(fb, BL.gewaehlt === f.richtig, f, false);
  }
  function blitzFeedbackFuellen(fb, ok, f, fokusWeiter) {
    while (fb.firstChild) fb.removeChild(fb.firstChild);
    fb.className = "kz-feedback " + (ok ? "ok" : "nok");
    fb.appendChild(el("p", { class: "kz-fb-kopf", text: ok ? lob() : "Knapp daneben." }));
    fb.appendChild(rich(el("p", { class: "kz-fb-text" }), f.erkl));
    var letzte = BL.i + 1 >= BLITZ.length;
    var w = el("button", { class: "btn primary kz-weiter", type: "button", text: letzte ? "Ergebnis ansehen" : "Nächster Blitz-Fall →", onclick: function () {
      if (letzte) renderBlitzEnde(); else { BL.i++; BL.gewaehlt = null; renderBlitz(); }
      oben();
    } });
    fb.appendChild(w);
    if (fokusWeiter) w.focus({ preventScroll: true });
  }
  function blitzAntwort(wert, btn, zwei, f) {
    if (BL.gewaehlt !== null) return;
    BL.gewaehlt = wert;
    var ok = wert === f.richtig;
    if (ok) { BL.treffer++; BL.serie++; if (BL.serie > BL.besteSerie) BL.besteSerie = BL.serie; }
    else { BL.serie = 0; }
    var sEl = app.querySelector(".kz-serie");
    if (sEl) { sEl.textContent = "🔥 Serie: " + BL.serie; sEl.setAttribute("data-serie", String(BL.serie)); sEl.classList.toggle("heiss", BL.serie >= 2); }
    Array.prototype.forEach.call(zwei.children, function (b) {
      b.disabled = true;
      if (b.getAttribute("data-wert") === f.richtig) b.classList.add("right");
    });
    if (!ok) btn.classList.add("wrong");
    blitzFeedbackFuellen(document.getElementById("kz-feedback"), ok, f, true);
  }
  function renderBlitzEnde() {
    ansichtStarten();
    aktivModus = "blitz-ende";
    var xp = BL.treffer * 3;
    plusXp(xp, function (s) { if (BL.besteSerie > (s.blitzSerie || 0)) s.blitzSerie = BL.besteSerie; });
    if (blitzKapitel != null) {
      try {
        var merk = JSON.parse(localStorage.getItem("rq_gebaeude_blitz") || "{}") || {};
        merk[String(blitzKapitel)] = true;
        localStorage.setItem("rq_gebaeude_blitz", JSON.stringify(merk));
      } catch (e) {}
    }
    app.appendChild(kopf(blitzKapitel != null ? "Blitz-Check" : "Blitz-Runde", zurStart, istKapitelGebaeude() ? "← Zurück zum Gebäude" : undefined));
    app.appendChild(el("section", { class: "kz-ende sieg" }, [
      el("h2", { class: "kz-ende-titel", text: BL.treffer + " von " + BLITZ.length + " richtig!" }),
      el("p", { text: "Beste Serie: 🔥 " + BL.besteSerie + " Treffer in Folge." }),
      el("p", { class: "kz-xp-pille", text: "+" + xp + " XP" }),
      el("div", { class: "kz-ende-knoepfe" }, [
        el("button", { class: "btn primary", type: "button", text: blitzKapitel != null ? "Nochmal" : "Neue Blitz-Runde", onclick: function () { if (blitzKapitel != null) { BL = { i: 0, treffer: 0, serie: 0, besteSerie: 0, gewaehlt: null }; renderBlitz(); } else blitzStart(); oben(); } }),
        el("button", { class: "btn ghost", type: "button", text: istKapitelGebaeude() ? "Zurück zum Gebäude" : "Zur Startseite", onclick: zurStart })
      ])
    ]));
  }

  /* ---------------- D. 3 Story-Musterfälle mit „Neuer Beweis!“ & Rollen-Badge ---------------- */
  var MUSTER_LISTE = [
    {
      id: "escooter", titel: "Der E-Scooter-Kauf von Daphne M.", kurz: "Privatverkauf, Gewährleistungsverzicht und ein überraschender Chat.",
      schritte: [
        { rolle: "Mandantin beraten",
          text: {
            einfach: "Daphne M. kauft von Tom R. privat einen gebrauchten E-Scooter um 400 €. Über Gewährleistung reden sie nicht. Nach drei Tagen lädt der Akku nicht mehr. Tom R. sagt: „Privatverkauf, keine Gewährleistung.“",
            fach: "Daphne M. erwirbt von Tom R. im Privatverkauf einen gebrauchten E-Scooter um 400 €, ohne dass ein Gewährleistungsausschluss vereinbart wird. Nach drei Tagen versagt der Akku. Tom R. lehnt jede Gewährleistung ab."
          },
          frage: "Kann Daphne M. Gewährleistung verlangen?",
          optionen: [
            { text: "Ja, denn auch beim Privatverkauf gilt Gewährleistung, wenn nichts anderes vereinbart wurde.", richtig: true,
              fb: {
                einfach: "Richtig. Auch beim Privatverkauf gilt Gewährleistung, solange sie nicht ausgeschlossen wurde (§ 861 ABGB, § 883 ABGB). Daphne M. kann Verbesserung oder Austausch verlangen.",
                fach: "Richtig. Auch bei einem formfrei geschlossenen Privatkauf (§ 883 ABGB) gilt das gesetzliche Gewährleistungsrecht, sofern kein wirksamer Ausschluss vereinbart wurde."
              } },
            { text: "Nein, bei einem Privatverkauf gibt es nie Gewährleistung.", richtig: false,
              fb: {
                einfach: "Nein. Auch zwischen Privatpersonen gilt Gewährleistung, wenn nichts anderes ausgemacht wurde (§ 883 ABGB).",
                fach: "Nein. Das ABGB sieht Gewährleistung grundsätzlich auch im Privatverkauf vor, solange sie nicht wirksam abbedungen wurde."
              } },
            { text: "Nein, weil der Kauf nur mündlich abgeschlossen wurde.", richtig: false,
              fb: {
                einfach: "Nein. Kaufverträge gelten auch mündlich (§ 883 ABGB). Das ändert nichts an der Gewährleistung.",
                fach: "Nein. Aufgrund der Formfreiheit (§ 883 ABGB) ist auch ein mündlicher Kaufvertrag samt Gewährleistungsansprüchen wirksam."
              } }
          ] },
        { rolle: "Gegenseite prüfen",
          beweis: {
            einfach: "Tom R. zeigt einen Chat vor dem Kauf. Daphne M. schrieb darin: „Passt, ich nehme den Scooter wie gesehen – ohne Gewährleistung.“",
            fach: "Tom R. legt einen vorvertraglichen Chatverlauf vor, in dem Daphne M. erklärt: „Passt, ich nehme den Scooter wie gesehen – ohne Gewährleistung.“"
          },
          frage: "Ist dieser Gewährleistungsausschluss wirksam?",
          optionen: [
            { text: "Ja, zwischen Privatpersonen darf die Gewährleistung ausgeschlossen werden.", richtig: true,
              fb: {
                einfach: "Richtig. Das strenge Verbot gilt nur für Unternehmer (§ 1 KSchG, § 3 VGG). Zwischen Privatpersonen darf man die Gewährleistung ausschließen.",
                fach: "Richtig. Das zwingende Verbraucherschutzrecht gilt nur im Unternehmer-Verbraucher-Geschäft (§ 1 KSchG, § 3 VGG). Zwischen Privatpersonen ist ein Ausschluss grundsätzlich zulässig."
              } },
            { text: "Nein, Gewährleistung kann rechtlich niemals ausgeschlossen werden.", richtig: false,
              fb: {
                einfach: "Nein. Verboten ist der Ausschluss nur gegenüber Verbrauchern beim Kauf von einem Unternehmen (§ 1 KSchG, § 3 VGG). Privatpersonen dürfen ihn vereinbaren.",
                fach: "Nein. Der zwingende Charakter des § 3 VGG greift nur bei Unternehmergeschäften (§ 1 KSchG); im Privatverkauf ist ein Verzicht zulässig."
              } },
            { text: "Nein, ein Ausschluss gilt nur mit handschriftlicher Unterschrift.", richtig: false,
              fb: {
                einfach: "Nein. Für diese Vereinbarung braucht man keine Unterschrift – eine klare Chat-Nachricht reicht (§ 883 ABGB).",
                fach: "Nein. Mangels gesetzlicher Formvorschrift genügt nach § 883 ABGB auch eine eindeutige Erklärung per Chat."
              } }
          ] },
        { rolle: "Urteil fällen",
          beweis: {
            einfach: "Ein Werkstatt-Check deckt eine ältere Nachricht auf: Tom R. hatte einem Freund geschrieben, dass der Akku seit Wochen beim Laden abbricht – Daphne M. hat er das absichtlich verschwiegen.",
            fach: "Im Beweisverfahren kommt eine frühere Nachricht von Tom R. hervor, wonach der Akkudefekt bereits seit Wochen bekannt war und gegenüber Daphne M. bewusst verschwiegen wurde."
          },
          frage: "Wie entscheidest du den Fall?",
          optionen: [
            { text: "Daphne M. bekommt trotzdem Gewährleistung, weil Tom R. den Mangel arglistig verschwiegen hat.", richtig: true,
              fb: {
                einfach: "Richtig. Wer einen bekannten Mangel arglistig verschweigt, kann sich nicht auf den Gewährleistungsausschluss berufen (§ 870 ABGB, § 879 ABGB).",
                fach: "Richtig. Bei arglistigem Verschweigen eines bekannten Mangels ist eine Berufung auf den Gewährleistungsausschluss sittenwidrig und unwirksam (§ 870 ABGB, § 879 ABGB)."
              } },
            { text: "Daphne M. geht leer aus, weil der Ausschluss im Chat endgültig gilt.", richtig: false,
              fb: {
                einfach: "Nein. Bei arglistigem Verschweigen gilt der Ausschluss nicht (§ 870 ABGB, § 879 ABGB).",
                fach: "Nein. Arglistige Täuschung (§ 870 ABGB) bzw. Sittenwidrigkeit (§ 879 ABGB) durchbrechen einen privaten Gewährleistungsausschluss."
              } },
            { text: "Daphne M. geht leer aus, weil sie den Akku vor dem Kauf testen hätte müssen.", richtig: false,
              fb: {
                einfach: "Nein. Einen versteckten Akkuschaden erkennt man beim kurzen Anschauen nicht – arglistiges Verschweigen wird nicht geschützt (§ 870 ABGB).",
                fach: "Nein. Ein verdeckter Defekt muss bei der Besichtigung nicht erkannt werden; arglistige List (§ 870 ABGB) genießt keinen rechtlichen Schutz."
              } }
          ] }
      ],
      fazit: {
        einfach: "Trotz privatem Gewährleistungsverzicht haftet Tom R., weil er den bekannten Akkuschaden arglistig verschwiegen hat (§ 870 ABGB).",
        fach: "Der private Gewährleistungsausschluss greift wegen arglistigen Verschweigens des Mangels nicht (§ 870 ABGB, § 879 ABGB)."
      }
    },
    {
      id: "kaution", titel: "Die Kaution in der WG von Markus P.", kurz: "Auszug, abgewohnter Parkett und ein vergessenes Übergabeprotokoll.",
      schritte: [
        { rolle: "Mandanten beraten",
          text: {
            einfach: "Markus P. zieht nach vier Jahren aus seiner Mietwohnung aus. Der Vermieter behält die ganze Kaution von 1.500 €, weil der Parkettboden leichte Gebrauchsspuren hat.",
            fach: "Markus P. stellt seine Mietwohnung nach vier Jahren ordnungsgemäß zurück. Der Vermieter behält die gesamte Kaution (1.500 €) unter Hinweis auf leichte Gebrauchsspuren am Parkett ein."
          },
          frage: "Darf der Vermieter die Kaution wegen normaler Abnützung einbehalten?",
          optionen: [
            { text: "Nein, normale Abnützung ist durch die laufende Miete abgegolten.", richtig: true,
              fb: {
                einfach: "Richtig. Für normale Abnützung muss der Mieter beim Auszug nicht zahlen (§ 1109 ABGB). Die Kaution darf nur für echte Schäden oder offene Schulden verwendet werden (§ 16b MRG).",
                fach: "Richtig. Nach § 1109 ABGB haftet der Mieter nicht für gewöhnliche Abnützung. Die Kaution dient nach § 16b MRG ausschließlich zur Sicherung berechtigter Forderungen oder echter Schäden."
              } },
            { text: "Ja, die Wohnung muss beim Auszug wie neu aussehen.", richtig: false,
              fb: {
                einfach: "Nein. Die Wohnung muss beim Auszug nicht wie neu sein; normale Gebrauchsspuren sind erlaubt (§ 1109 ABGB).",
                fach: "Nein. Nach § 1109 ABGB ist die Rückstellung unter Berücksichtigung der gewöhnlichen Abnützung geschuldet."
              } },
            { text: "Ja, weil der Vermieter über die Kaution frei entscheiden darf.", richtig: false,
              fb: {
                einfach: "Nein. Der Vermieter darf die Kaution nicht einfach frei behalten (§ 16b MRG).",
                fach: "Nein. Die Kaution ist zweckgebunden und nach Ende des Mietvertrags samt Zinsen unverzüglich zurückzustellen (§ 16b MRG)."
              } }
          ] },
        { rolle: "Gegenseite prüfen",
          beweis: {
            einfach: "Der Vermieter zeigt Fotos von einem tiefen Brandfleck im Teppich des Vorzimmers und verlangt dafür 400 € aus der Kaution.",
            fach: "Der Vermieter legt Lichtbilder eines tiefen Brandflecks im Vorzimmerteppich vor und begehrt 400 € Schadenersatz aus der Kaution."
          },
          frage: "Darf der Vermieter für einen echten Schaden einen Teil der Kaution einbehalten?",
          optionen: [
            { text: "Ja, wenn Markus P. den Schaden verursacht hat, darf der konkrete Schaden abgezogen werden.", richtig: true,
              fb: {
                einfach: "Richtig. Ein Brandfleck ist keine normale Abnützung. Wenn Markus P. ihn verursacht hat, darf der Vermieter den konkreten Schaden abziehen (§ 1295 ABGB, § 16b MRG).",
                fach: "Richtig. Übermäßige Beschädigungen begründen Schadenersatz (§ 1295 ABGB) und dürfen nach § 16b MRG aus der Kaution gedeckt werden."
              } },
            { text: "Nein, Kaution darf überhaupt nie für Schäden verwendet werden.", richtig: false,
              fb: {
                einfach: "Nein. Genau für echte, vom Mieter verursachte Schäden oder offene Mieten gibt es die Kaution (§ 16b MRG).",
                fach: "Nein. Die Kaution dient nach § 16b MRG gerade zur Sicherung berechtigter Schadenersatz- oder Mietzinsforderungen."
              } },
            { text: "Ja, er darf dann gleich die gesamten 1.500 € als Strafe behalten.", richtig: false,
              fb: {
                einfach: "Nein. Der Vermieter darf nur den echten Schaden abziehen; den Rest der Kaution muss er zurückzahlen (§ 16b MRG).",
                fach: "Nein. Einzubehalten ist nach § 16b MRG lediglich der konkret nachgewiesene Schaden; der Überschuss ist zurückzuerstatten."
              } }
          ] },
        { rolle: "Urteil fällen",
          beweis: {
            einfach: "Markus P. findet das unterschriebene Übergabeprotokoll vom Einzug: Genau dieser Brandfleck im Vorzimmer war schon damals eingetragen.",
            fach: "Markus P. legt das beiderseits unterfertigte Einzugs-Übergabeprotokoll vor, in dem der Brandfleck bereits als Vorschaden dokumentiert ist."
          },
          frage: "Wie entscheidest du über die Kaution?",
          optionen: [
            { text: "Markus P. bekommt die gesamten 1.500 € samt Zinsen zurück, weil der Schaden schon vorher da war.", richtig: true,
              fb: {
                einfach: "Richtig. Für alte Schäden muss Markus P. nicht zahlen. Der Vermieter muss die ganze Kaution samt Zinsen zurückgeben (§ 16b MRG).",
                fach: "Richtig. Da kein vom Mieter zu vertretender Schaden vorliegt, hat der Vermieter die gesamte Kaution samt Zinsen nach § 16b MRG unverzüglich zurückzustellen."
              } },
            { text: "Markus P. muss die 400 € trotzdem zahlen, weil er vier Jahre dort gewohnt hat.", richtig: false,
              fb: {
                einfach: "Nein. Für Schäden, die schon vor dem Einzug da waren, haftet kein Mieter (§ 1295 ABGB).",
                fach: "Nein. Mangels Verursachung besteht keine Schadenersatzpflicht nach § 1295 ABGB."
              } },
            { text: "Beide teilen sich die 400 € automatisch zur Hälfte.", richtig: false,
              fb: {
                einfach: "Nein. Der Schaden war schon beim Einzug da – Markus P. muss gar nichts zahlen (§ 16b MRG).",
                fach: "Nein. Bei nachgewiesenem Vorschaden entfällt jeder Abzug; die volle Kaution ist nach § 16b MRG auszuzahlen."
              } }
          ] }
      ],
      fazit: {
        einfach: "Normale Abnützung zahlt kein Mieter (§ 1109 ABGB), und das Übergabeprotokoll schützt Markus P. – er bekommt die ganze Kaution zurück (§ 16b MRG).",
        fach: "Gewöhnliche Abnützung ist durch den Mietzins abgegolten (§ 1109 ABGB); wegen des dokumentierten Vorschadens besteht voller Rückzahlungsanspruch nach § 16b MRG."
      }
    },
    {
      id: "praktikum", titel: "Das Ferialpraktikum von Hannah K.", kurz: "Unbezahlte Überstunden, Stempelliste und offener Urlaub.",
      schritte: [
        { rolle: "Mandantin beraten",
          text: {
            einfach: "Hannah K. arbeitet im Juli als Ferialangestellte im Büro. Am Monatsende zahlt die Firma nur das Grundgehalt, obwohl Hannah K. jede Woche 4 Überstunden gemacht hat. Der Chef sagt: „Bei Ferialjobs gibt es keine Überstunden.“",
            fach: "Hannah K. ist im Juli im Rahmen eines befristeten Ferialarbeitsverhältnisses als Angestellte tätig und leistet wöchentlich 4 Überstunden. Der Arbeitgeber verweigert die Überstundenvergütung."
          },
          frage: "Hat Hannah K. Anspruch auf Abgeltung ihrer Überstunden?",
          optionen: [
            { text: "Ja, auch für Ferialangestellte gelten die Regeln über Arbeitszeit und Überstunden.", richtig: true,
              fb: {
                einfach: "Richtig. Auch bei Ferialjobs müssen angeordnete Überstunden mit Zuschlag bezahlt oder durch Zeitausgleich abgegolten werden (§ 10 AZG).",
                fach: "Richtig. Auch für befristete Ferialarbeitsverhältnisse gilt das Arbeitszeitgesetz: Geleistete Überstunden sind nach § 10 AZG mit Zuschlag abzugelten."
              } },
            { text: "Nein, Ferialjobs sind immer vom Arbeitsrecht ausgenommen.", richtig: false,
              fb: {
                einfach: "Nein. Wer als Ferialangestellte arbeitet, hat ein echtes Arbeitsverhältnis – inklusive Überstunden-Regeln (§ 10 AZG).",
                fach: "Nein. Ein Ferialarbeitsverhältnis unterliegt voll dem Arbeitsrecht einschließlich § 10 AZG."
              } },
            { text: "Nur wenn sie länger als ein halbes Jahr in der Firma bleibt.", richtig: false,
              fb: {
                einfach: "Nein. Überstunden müssen ab der ersten Stunde abgegolten werden (§ 10 AZG).",
                fach: "Nein. Der Anspruch auf Überstundenentlohnung nach § 10 AZG entsteht ab der ersten geleisteten Überstunde."
              } }
          ] },
        { rolle: "Gegenseite prüfen",
          beweis: {
            einfach: "Die Firma zeigt den Dienstzettel: Dort steht „Keine Überstunden ohne Zustimmung“, und der Chef behauptet, Hannah K. sei freiwillig länger geblieben.",
            fach: "Der Arbeitgeber verweist auf den Vermerk im Dienstzettel „Keine Überstunden ohne Zustimmung“ und wendet ein, Hannah K. habe ohne Anordnung länger gearbeitet."
          },
          frage: "Kommt es darauf an, ob die Überstunden angeordnet oder geduldet wurden?",
          optionen: [
            { text: "Ja, Überstunden sind abzugelten, wenn sie angeordnet wurden oder die Arbeit sonst nicht schaffbar war.", richtig: true,
              fb: {
                einfach: "Richtig. Wenn der Chef die Überstunden anordnet oder die Arbeit sonst nicht schaffbar ist, muss die Firma sie bezahlen (§ 10 AZG, § 1152 ABGB).",
                fach: "Richtig. Angeordnete oder schlüssig geduldete Überstunden sind nach § 10 AZG und § 1152 ABGB abzugelten."
              } },
            { text: "Nein, mit dem Satz im Dienstzettel verfallen Überstunden immer.", richtig: false,
              fb: {
                einfach: "Nein. Ein Satz am Papier hebt das Gesetz nicht auf, wenn der Betrieb die Überstunden tatsächlich verlangt (§ 10 AZG).",
                fach: "Nein. Ein pauschaler Ausschluss im Dienstzettel beseitigt den Anspruch nach § 10 AZG nicht, wenn Mehrarbeit tatsächlich angeordnet wird."
              } },
            { text: "Nein, Überstunden werden nur bei Volljährigen bezahlt.", richtig: false,
              fb: {
                einfach: "Nein. Geleistete Arbeit muss unabhängig vom Alter bezahlt werden (§ 1152 ABGB, § 10 AZG).",
                fach: "Nein. Die Entgeltpflicht (§ 1152 ABGB, § 10 AZG) gilt unabhängig von der Volljährigkeit."
              } }
          ] },
        { rolle: "Urteil fällen",
          beweis: {
            einfach: "Hannah K. zeigt E-Mails ihres Chefs: Mehrmals schrieb er um 16:45 Uhr „Bitte mach das heute noch fertig, bevor du gehst!“ – und ihren anteiligen Urlaub konnte sie bis Monatsende nicht nehmen.",
            fach: "Hannah K. weist durch E-Mails ihres Vorgesetzten (16:45 Uhr: „Bitte mach das heute noch fertig!“) die ausdrückliche Anordnung nach; zudem blieb der anteilige Urlaub unverbraucht."
          },
          frage: "Was steht Hannah K. am Ende des Ferialmonats zu?",
          optionen: [
            { text: "Die Bezahlung der angeordneten Überstunden und die Urlaubsersatzleistung für den nicht verbrauchten Urlaub.", richtig: true,
              fb: {
                einfach: "Richtig. Die E-Mails beweisen die angeordneten Überstunden (§ 10 AZG). Für den offenen anteiligen Urlaub bekommt sie außerdem die Urlaubsersatzleistung ausgezahlt (§ 10 UrlG).",
                fach: "Richtig. Die E-Mails dokumentieren die Überstundenanordnung (§ 10 AZG); für den nicht verbrauchten aliquoten Urlaub gebührt nach § 10 UrlG die Urlaubsersatzleistung."
              } },
            { text: "Nur die Überstunden, denn bei einem Monat gibt es keinen Urlaubsanspruch.", richtig: false,
              fb: {
                einfach: "Nein. Urlaub entsteht ab dem ersten Arbeitstag anteilig und wird am Ende ausbezahlt, wenn er nicht verbraucht wurde (§ 10 UrlG).",
                fach: "Nein. Der Urlaubsanspruch entsteht ab Beginn aliquot und ist bei Beendigung nach § 10 UrlG als Urlaubsersatzleistung abzugelten."
              } },
            { text: "Weder Überstunden noch Urlaub, weil der Ferialjob befristet war.", richtig: false,
              fb: {
                einfach: "Nein. Auch bei einem befristeten Ferialjob gelten § 10 AZG und § 10 UrlG voll.",
                fach: "Nein. Sowohl § 10 AZG als auch § 10 UrlG gelten uneingeschränkt für befristete Dienstverhältnisse."
              } }
          ] }
      ],
      fazit: {
        einfach: "Die E-Mails beweisen die angeordneten Überstunden (§ 10 AZG), und für den offenen Urlaub bekommt Hannah K. zusätzlich die Urlaubsersatzleistung (§ 10 UrlG).",
        fach: "Aufgrund der nachgewiesenen Überstundenanordnung (§ 10 AZG) und des unverbrauchten aliquoten Urlaubs (§ 10 UrlG) stehen Hannah K. beide Ansprüche zu."
      }
    }
  ];
  var MU = null;
  function renderMusterWahl() {
    ansichtStarten();
    aktivModus = "muster-wahl";
    var s = laden();
    app.appendChild(kopf("Story-Musterfälle"));
    app.appendChild(el("p", { class: "kz-lead", text: "3 Fälle in je 3 Schritten: Du wechselst die Rolle von der Beratung bis zum Urteil – und ab Schritt 2 dreht ein „Neuer Beweis!“ den Fall." }));
    var liste = el("div", { class: "kz-dok-liste" });
    MUSTER_LISTE.forEach(function (m, i) {
      var done = !!(s.muster && s.muster[m.id]);
      liste.appendChild(el("button", { class: "kz-dok-wahl" + (done ? " erledigt" : ""), type: "button", "data-muster": m.id, onclick: function () { musterStart(i); oben(); } }, [
        el("span", { class: "kz-dok-nr muster", "aria-hidden": "true", text: done ? "✓" : String(i + 1) }),
        el("span", { class: "kz-dok-info" }, [el("span", { class: "kz-modus-titel", text: m.titel }), el("span", { class: "kz-modus-sub", text: m.kurz })])
      ]));
    });
    app.appendChild(liste);
    app.appendChild(fuss());
  }
  function musterStart(idx) {
    MU = { idx: idx, m: MUSTER_LISTE[idx], i: 0, richtig: 0, beantwortet: false, gewaehlt: null };
    renderMuster();
  }
  function renderMuster() {
    ansichtStarten("kz-muster-view");
    aktivModus = "muster";
    var s = MU.m.schritte[MU.i];
    app.appendChild(kopf(MU.m.titel, function () { if (istKapitelGebaeude() && gebaeudeZurueck()) return; renderMusterWahl(); }, istKapitelGebaeude() ? "← Zurück zum Gebäude" : "← Story-Fälle"));
    app.appendChild(el("div", { class: "kz-muster-meta" }, [
      el("span", { class: "kz-schritt", text: "Schritt " + (MU.i + 1) + " von 3" }),
      el("span", { class: "kz-rolle", "data-rolle": s.rolle, text: "Deine Rolle: " + s.rolle })
    ]));
    var karte = el("section", { class: "kz-karte" });
    if (s.beweis) {
      karte.appendChild(el("div", { class: "kz-beweis", role: "note" }, [
        el("span", { class: "kz-beweis-marke", text: "Neuer Beweis!" }),
        rich(el("span", { class: "kz-beweis-text" }), s.beweis)
      ]));
    } else {
      karte.appendChild(rich(el("p", { class: "kz-lage" }), s.text));
    }
    var mFP = el("p", { class: "kz-frage" });
    var mFB = el("b");
    rich(mFB, s.frage);
    mFP.appendChild(mFB);
    karte.appendChild(mFP);
    var opts = el("div", { class: "kz-opts" });
    s.optionen.forEach(function (o) {
      var b = el("button", { class: "opt kz-opt", type: "button", "data-richtig": o.richtig ? "1" : "0", text: o.text, onclick: function (ev) { musterAntwort(o, ev.currentTarget, opts); } });
      if (MU.beantwortet) {
        b.disabled = true;
        if (o.richtig) b.classList.add("right");
        if (MU.gewaehlt === o && !o.richtig) b.classList.add("wrong");
      }
      opts.appendChild(b);
    });
    karte.appendChild(opts);
    var fb = el("div", { class: "kz-feedback", id: "kz-feedback", "aria-live": "polite" });
    karte.appendChild(fb);
    app.appendChild(karte);
    app.appendChild(fuss());
    if (MU.beantwortet && MU.gewaehlt) musterFeedbackFuellen(fb, MU.gewaehlt, false);
  }
  function musterFeedbackFuellen(fb, o, fokusWeiter) {
    while (fb.firstChild) fb.removeChild(fb.firstChild);
    fb.className = "kz-feedback " + (o.richtig ? "ok" : "nok");
    fb.appendChild(el("p", { class: "kz-fb-kopf", text: o.richtig ? lob() : "Leider nicht richtig." }));
    fb.appendChild(rich(el("p", { class: "kz-fb-text" }), o.fb));
    var letzte = MU.i === 2;
    var w = el("button", { class: "btn primary kz-weiter", type: "button", text: letzte ? "Zum Urteil" : "Weiter", onclick: function () {
      if (letzte) renderMusterEnde(); else { MU.i++; MU.beantwortet = false; MU.gewaehlt = null; renderMuster(); }
      oben();
    } });
    fb.appendChild(w);
    if (fokusWeiter) w.focus({ preventScroll: true });
  }
  function musterAntwort(o, btn, opts) {
    if (MU.beantwortet) return;
    MU.beantwortet = true;
    MU.gewaehlt = o;
    if (o.richtig) MU.richtig++;
    Array.prototype.forEach.call(opts.children, function (b) {
      b.disabled = true;
      if (b.getAttribute("data-richtig") === "1") b.classList.add("right");
    });
    if (!o.richtig) btn.classList.add("wrong");
    musterFeedbackFuellen(document.getElementById("kz-feedback"), o, true);
  }
  function renderMusterEnde() {
    ansichtStarten();
    aktivModus = "muster-ende";
    var xp = MU.richtig * 12;
    plusXp(xp, function (s) { s.muster[MU.m.id] = true; });
    app.appendChild(kopf(MU.m.titel, function () { if (istKapitelGebaeude() && gebaeudeZurueck()) return; renderMusterWahl(); }, istKapitelGebaeude() ? "← Zurück zum Gebäude" : "← Story-Fälle"));
    var naechster = !istKapitelGebaeude() && MU.idx < MUSTER_LISTE.length - 1;
    app.appendChild(el("section", { class: "kz-ende sieg" }, [
      el("h2", { class: "kz-ende-titel", text: "Fall abgeschlossen: " + MU.richtig + " von 3 richtig" }),
      rich(el("p"), MU.m.fazit),
      el("p", { class: "kz-xp-pille", text: "+" + xp + " XP" }),
      el("div", { class: "kz-ende-knoepfe" }, [
        naechster ? el("button", { class: "btn primary", type: "button", text: "Nächster Story-Fall", onclick: function () { musterStart(MU.idx + 1); oben(); } }) : null,
        el("button", { class: "btn ghost", type: "button", text: "Nochmal spielen", onclick: function () { musterStart(MU.idx); oben(); } }),
        el("button", { class: "btn ghost", type: "button", text: istKapitelGebaeude() ? "Zurück zum Gebäude" : "Zur Startseite", onclick: zurStart })
      ])
    ]));
  }

  /* Live-Umschaltung der Sprachstufe mitten im Modus */
  var aktivModus = null;
  window.addEventListener("rq-sprache-geaendert", function () {
    if (!app.classList.contains("kz-view")) return;
    if (aktivModus === "duell" && D) renderDuell();
    else if (aktivModus === "einspruch" && E) renderEinspruch();
    else if (aktivModus === "blitz" && BL) renderBlitz();
    else if (aktivModus === "muster" && MU) renderMuster();
    else if (aktivModus === "muster-ende" && MU) renderMusterEnde();
  });

  window.RQKanzlei = {
    nachStart: nachStart,
    zurStart: zurStart,
    duellWahl: function () { renderDuellWahl(); oben(); },
    einspruchWahl: function () { renderEinspruchWahl(); oben(); },
    blitzMixStart: function () { blitzStart(); oben(); },
    musterWahl: function () { renderMusterWahl(); oben(); },
    siegeText: siegeText,
    zentraleStand: function () {
      var s = laden();
      return {
        musterDone: Object.keys(s.muster || {}).length,
        musterTotal: MUSTER_LISTE.length,
        blitzBest: s.blitzBest || 0,
        blitzTotal: BLITZ_ALLE.length,
        einspruchDone: Object.keys(s.einspruch || {}).length,
        einspruchTotal: DOKS.length,
        siege: gesamtSiege(s),
        gegnerTotal: GEGNER.length
      };
    },
    musterInfo: function (id) {
      var s = laden();
      for (var i = 0; i < MUSTER_LISTE.length; i++) if (MUSTER_LISTE[i].id === id) return { id: id, titel: MUSTER_LISTE[i].titel, kurz: MUSTER_LISTE[i].kurz, erledigt: !!(s.muster && s.muster[id]) };
      return null;
    },
    musterStartId: function (id) {
      for (var i = 0; i < MUSTER_LISTE.length; i++) if (MUSTER_LISTE[i].id === id) { musterStart(i); oben(); return true; }
      return false;
    },
    einspruchStartId: function (id) {
      for (var i = 0; i < DOKS.length; i++) if (DOKS[i].id === id) { einspruchStart(i); oben(); return true; }
      return false;
    },
    einspruchInfo: function (id) {
      var s = laden();
      for (var i = 0; i < DOKS.length; i++) if (DOKS[i].id === id) return { id: id, titel: DOKS[i].titel, kurz: DOKS[i].kurz, erledigt: !!(s.einspruch && s.einspruch[id]) };
      return null;
    },
    blitzKapitel: function (indices, bereichIdx) { blitzStartKapitel(indices, bereichIdx); oben(); },
    blitzKapitelErledigt: function (bereichIdx) {
      try { var merk = JSON.parse(localStorage.getItem("rq_gebaeude_blitz") || "{}") || {}; return !!merk[String(bereichIdx)]; } catch (e) { return false; }
    },
    duellStartBereich: function (bereichIdx) {
      for (var i = 0; i < GEGNER.length; i++) if (GEGNER[i].bereichIdx === bereichIdx) { duellStart(GEGNER[i].id); oben(); return; }
    },
    gegnerVonBereich: function (bereichIdx) {
      var s = laden();
      for (var i = 0; i < GEGNER.length; i++) if (GEGNER[i].bereichIdx === bereichIdx) {
        var g = GEGNER[i];
        return { id: g.id, name: g.name, svg: g.svg, siege: (s.siege && s.siege[g.id]) || 0 };
      }
      return null;
    }
  };
  if (app.querySelector("header.top.g-top") && app.querySelector(".g-grid") && !app.querySelector(".playhead")) nachStart();
})();
