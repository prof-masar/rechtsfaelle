/* Recht Quest – Lernweg für die Klasse. Lokal, ohne Tracking. */
(function () {
  "use strict";
  var STORE = "rq_lernweg_v1";
  var bereiche = (window.RQ_GLIEDERUNG && window.RQ_GLIEDERUNG.bereiche) || [];
  var N = bereiche.length || 7;

  function standard() {
    var order = [];
    for (var i = 0; i < N; i++) order.push(i);
    return { order: order, hidden: [], titel: "" };
  }
  function clone(s) { return { order: s.order.slice(), hidden: s.hidden.slice(), titel: s.titel || "" }; }
  function gueltig(s) {
    if (!s || !Array.isArray(s.order) || s.order.length !== N) return false;
    var seen = {};
    for (var i = 0; i < N; i++) {
      var v = s.order[i];
      if (typeof v !== "number" || v < 0 || v >= N || seen[v]) return false;
      seen[v] = true;
    }
    return true;
  }
  function aktivVon(s) {
    return s.order.filter(function (i) { return s.hidden.indexOf(i) < 0; });
  }
  function istStandard(s) {
    if (s.titel) return false;
    if (s.hidden.length) return false;
    for (var i = 0; i < N; i++) if (s.order[i] !== i) return false;
    return true;
  }

  function ausUrl() {
    var p = new URLSearchParams(location.search);
    var lw = p.get("lw");
    if (!lw && !p.get("lt")) return null;
    var s = standard();
    if (lw === "reset") {
      var ltReset = p.get("lt");
      if (ltReset) s.titel = String(ltReset).slice(0, 60);
      return s;
    }
    if (lw) {
      var ids = lw.split("").map(function (c) { return parseInt(c, 10) - 1; }).filter(function (n) { return n >= 0 && n < N; });
      var seen = {};
      var order = [];
      ids.forEach(function (n) { if (!seen[n]) { seen[n] = true; order.push(n); } });
      if (!order.length) return null;
      for (var i = 0; i < N; i++) if (!seen[i]) order.push(i);
      s.order = order;
      s.hidden = [];
      for (var k = 0; k < N; k++) if (!seen[k]) s.hidden.push(k);
    }
    var lt = p.get("lt");
    if (lt) s.titel = String(lt).slice(0, 60);
    return s;
  }
  function speichern(s) {
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {}
  }
  function laden() {
    var u = ausUrl();
    if (u) { speichern(u); return u; }
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) {
        var s = JSON.parse(raw);
        if (gueltig(s)) {
          s.hidden = Array.isArray(s.hidden) ? s.hidden.filter(function (n) { return n >= 0 && n < N; }) : [];
          s.titel = typeof s.titel === "string" ? s.titel.slice(0, 60) : "";
          if (aktivVon(s).length < 1) s.hidden = [];
          return s;
        }
      }
    } catch (e) {}
    return standard();
  }
  function urlFuer(s) {
    var base = location.origin + location.pathname;
    if (istStandard(s)) return base;
    var aktiv = aktivVon(s);
    var q = [];
    var stdAktiv = aktiv.length === N && aktiv.every(function (v, i) { return v === i; });
    if (!stdAktiv) q.push("lw=" + aktiv.map(function (i) { return String(i + 1); }).join(""));
    if (s.titel) q.push("lt=" + encodeURIComponent(s.titel));
    return q.length ? base + "?" + q.join("&") : base;
  }
  function schreibeUrl(s) {
    var ziel = urlFuer(s);
    var jetzt = location.origin + location.pathname + location.search;
    if (ziel !== jetzt) history.replaceState(null, "", ziel.replace(location.origin, ""));
  }

  var hatUrlLw = false;
  try { hatUrlLw = new URLSearchParams(location.search).has("lw"); } catch (e) {}
  var zustand = laden();

  function ausServerWert(lw, titel) {
    var s = standard();
    if (typeof lw === "string" && lw) {
      var seen = {}, order = [];
      lw.split("").forEach(function (c) {
        var n = parseInt(c, 10) - 1;
        if (n >= 0 && n < N && !seen[n]) { seen[n] = true; order.push(n); }
      });
      if (order.length) {
        for (var i = 0; i < N; i++) if (!seen[i]) { order.push(i); s.hidden.push(i); }
        s.order = order;
      }
    }
    if (typeof titel === "string" && titel) s.titel = titel.slice(0, 60);
    return s;
  }
  function zustandGleich(a, b) {
    if (!a || !b) return false;
    if ((a.titel || "") !== (b.titel || "")) return false;
    if (a.order.length !== b.order.length || a.hidden.length !== b.hidden.length) return false;
    for (var i = 0; i < a.order.length; i++) if (a.order[i] !== b.order[i]) return false;
    for (var j = 0; j < a.hidden.length; j++) if (a.hidden[j] !== b.hidden[j]) return false;
    return true;
  }
  function syncVonServer() {
    if (hatUrlLw) return;
    var L = window.RQ_LIZENZ;
    if (!L || typeof L.lernwegLaden !== "function") return;
    L.lernwegLaden().then(function (res) {
      if (!res || !res.ok) return;
      var neu = ausServerWert(res.lernweg, res.klasse || zustand.titel || "");
      var anders = !zustandGleich(zustand, neu);
      zustand = neu;
      speichern(neu);
      if (anders && !document.querySelector(".lw-raum") && !document.querySelector(".lw-innen-view")) {
        var alt = document.querySelector(".lw-block");
        if (alt) { alt.remove(); baueLernweg(); }
      }
    }).catch(function () {});
  }

  function fortschritt(idx) {
    var cards = document.querySelectorAll(".g-grid > .kz-dez-wrap .g-card, .g-grid > .g-card");
    var card = cards[idx];
    if (!card) return { d: 0, n: 1 };
    var t = (card.querySelector(".g-count") || card).textContent || "";
    var m = /(\d+)\s+von\s+(\d+)/.exec(t);
    return m ? { d: parseInt(m[1], 10), n: parseInt(m[2], 10) } : { d: 0, n: 1 };
  }
  function oeffneKapitel(idx) {
    var cards = document.querySelectorAll(".g-grid > .kz-dez-wrap .g-card, .g-grid > .g-card");
    if (cards[idx]) cards[idx].click();
  }

  function svgEl(name, attrs) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }

  function zeichnePfad(wrap) {
    var svg = wrap.querySelector(".lw-svg");
    var stations = wrap.querySelectorAll(".lw-knoten");
    if (!svg || !stations.length) return;
    var box = wrap.getBoundingClientRect();
    var w = Math.max(1, Math.round(box.width));
    var h = Math.max(1, Math.round(box.height));
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("width", String(w));
    svg.setAttribute("height", String(h));
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var pts = [];
    Array.prototype.forEach.call(stations, function (st) {
      var r = st.getBoundingClientRect();
      pts.push({ x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 });
    });
    if (!pts.length) return;
    var d = "M " + pts[0].x.toFixed(1) + " " + Math.max(0, pts[0].y - 36).toFixed(1);
    d += " L " + pts[0].x.toFixed(1) + " " + pts[0].y.toFixed(1);
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      var my = (a.y + b.y) / 2;
      var bend = (i % 2 ? 1 : -1) * Math.min(70, w * 0.18);
      d += " C " + (a.x + bend).toFixed(1) + " " + my.toFixed(1) + ", " + (b.x - bend).toFixed(1) + " " + my.toFixed(1) + ", " + b.x.toFixed(1) + " " + b.y.toFixed(1);
    }
    svg.appendChild(svgEl("path", { d: d, class: "lw-pfad-rand" }));
    svg.appendChild(svgEl("path", { d: d, class: "lw-pfad" }));
    svg.appendChild(svgEl("path", { d: d, class: "lw-pfad-mitte" }));
  }


  function demoAn() {
    var L = window.RQ_LIZENZ;
    return !!(L && L.demoAktiv && !L.frei());
  }
  function bereichInDemoZu(idx) {
    if (!demoAn()) return false;
    if (window.RQQuest && typeof RQQuest.bereichGesperrt === "function") return !!RQQuest.bereichGesperrt(idx);
    return idx > 0;
  }
  function zurCodeEingabe(name) {
    try { sessionStorage.setItem("rq_demo_hinweis", name || "Das"); } catch (e) {}
    location.href = "freischalten.html";
  }

  function statusText(aktiv, pos, aktuell) {
    var f = fortschritt(aktiv);
    if (f.n > 0 && f.d >= f.n) return "Erledigt";
    if (pos === aktuell) return "Aktuell dran";
    return "Offen";
  }

  var BILDER = ["staat", "familie", "laden", "gericht", "arbeit", "straf", "internet"];
  var GEGNER = ["Fristen-Fuchs", "Justitia-Sphinx", "Kleingedruckt-Kobold", "Vertrags-Vampir", "Ausreden-Anwalt", "Paragrafen-Drache", "Klick-Krake"];

  function avatarMarkup() {
    var svg = document.querySelector(".kz-avatar-knopf .kz-avatar");
    if (svg) return svg.outerHTML;
    return '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e8e3fb"/><ellipse cx="32" cy="36" rx="18" ry="19" fill="#7d5fc4"/></svg>';
  }

  function oeffneVerhandlung(idx) {
    var btns = document.querySelectorAll(".kz-dez-duell");
    if (btns[idx]) btns[idx].click();
  }

  function schliesseSheet() {
    var sh = document.querySelector(".lw-sheet-hg");
    if (sh) sh.remove();
  }

  function oeffneSheet(idx, pos, status) {
    schliesseSheet();
    var B = bereiche[idx] || { name: "Kapitel", zeile: "" };
    var f = fortschritt(idx);
    var hg = document.createElement("div");
    hg.className = "lw-sheet-hg";
    var sheet = document.createElement("div");
    sheet.className = "lw-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "lw-sheet-h");
    var zu = document.createElement("button");
    zu.type = "button";
    zu.className = "lw-sheet-zu";
    zu.setAttribute("aria-label", "Schließen");
    zu.textContent = "✕";
    zu.addEventListener("click", schliesseSheet);
    var h = document.createElement("h2");
    h.id = "lw-sheet-h";
    h.textContent = B.name;
    var meta = document.createElement("p");
    meta.className = "lw-sheet-meta";
    meta.textContent = "Etappe " + (pos + 1) + " · " + status + " · " + f.d + " von " + f.n + " Fällen geschafft";
    var geg = document.createElement("p");
    geg.className = "lw-sheet-gegner";
    geg.textContent = "Gegenseite: " + (GEGNER[idx] || "");
    var akt = document.createElement("div");
    akt.className = "lw-sheet-akt";
    var faelle = document.createElement("button");
    faelle.type = "button";
    faelle.className = "lw-sheet-primary";
    faelle.textContent = "Fälle spielen";
    faelle.addEventListener("click", function () { schliesseSheet(); oeffneKapitel(idx); });
    var duel = document.createElement("button");
    duel.type = "button";
    duel.className = "lw-sheet-sek";
    duel.textContent = "Gerichtsverhandlung";
    duel.addEventListener("click", function () { schliesseSheet(); oeffneVerhandlung(idx); });
    akt.appendChild(faelle);
    akt.appendChild(duel);
    sheet.appendChild(zu);
    sheet.appendChild(h);
    sheet.appendChild(meta);
    sheet.appendChild(geg);
    sheet.appendChild(akt);
    hg.appendChild(sheet);
    hg.addEventListener("click", function (ev) { if (ev.target === hg) schliesseSheet(); });
    hg.addEventListener("keydown", function (ev) { if (ev.key === "Escape") { ev.preventDefault(); schliesseSheet(); } });
    document.body.appendChild(hg);
    faelle.focus();
  }

  function ring(anteil, fertig) {
    var svg = svgEl("svg", { class: "lw-ring", viewBox: "0 0 64 64", "aria-hidden": "true" });
    svg.appendChild(svgEl("circle", { cx: "32", cy: "32", r: "27", class: "lw-ring-bg" }));
    var c = svgEl("circle", { cx: "32", cy: "32", r: "27", class: "lw-ring-fg" });
    var umfang = 2 * Math.PI * 27;
    c.setAttribute("stroke-dasharray", umfang.toFixed(2));
    c.setAttribute("stroke-dashoffset", (umfang * (1 - anteil)).toFixed(2));
    svg.appendChild(c);
    return svg;
  }

  function versteckeDezernate() {
    var intro = document.querySelector(".g-intro");
    var grid = document.querySelector(".g-grid");
    if (intro) intro.classList.add("lw-versteckt");
    if (grid) grid.classList.add("lw-versteckt");
  }


  var seitenAktiv = [];
  var seitenAktuell = 0;

  function xpText() {
    var chip = document.querySelector(".progress-chip");
    if (chip) return chip.textContent.replace(/\s+/g, " ").trim();
    var xp = 0;
    try { if (window.RQQuest && RQQuest.gesamtXp) xp = RQQuest.gesamtXp(); } catch (e) {}
    return xp + " XP gesamt";
  }

  function rangText() {
    var el = document.querySelector(".kz-rang-xp");
    if (el) return el.textContent.trim();
    var name = document.querySelector(".kz-stufe-badge");
    return name ? name.textContent.trim() : "";
  }

  function zeigeEtappe(idx, pos) {
    var panel = document.getElementById("lw-seite");
    if (!panel) return;
    var B = bereiche[idx] || { name: "Kapitel" };
    var zu = bereichInDemoZu(idx);
    var f = fortschrittGebaeude(idx);
    var img = panel.querySelector(".lw-seite-bild");
    if (img) img.src = "bilder/lernweg/" + (BILDER[idx] || "staat") + ".webp";
    var et = panel.querySelector(".lw-seite-etappe");
    if (et) et.textContent = "Etappe " + (pos + 1);
    var h = panel.querySelector(".lw-seite-name");
    if (h) h.textContent = B.name;
    var pt = panel.querySelector(".lw-seite-prog");
    if (pt) pt.textContent = f.d + " von " + f.n + " Aufgaben erledigt";
    var bar = panel.querySelector(".lw-seite-bar");
    if (bar) {
      bar.setAttribute("aria-valuemax", String(f.n));
      bar.setAttribute("aria-valuenow", String(f.d));
      bar.setAttribute("aria-label", f.d + " von " + f.n + " Aufgaben erledigt");
      var fill = bar.querySelector("span");
      if (fill) fill.style.width = (f.n ? Math.round(100 * f.d / f.n) : 0) + "%";
    }
    var ul = panel.querySelector(".lw-seite-themen");
    if (ul) {
      while (ul.firstChild) ul.removeChild(ul.firstChild);
      kapitelFaelle(idx).forEach(function (T) {
        var li = document.createElement("li");
        li.textContent = T.name;
        ul.appendChild(li);
      });
    }
    var hinweis = panel.querySelector(".lw-seite-zu");
    var btn = panel.querySelector(".lw-seite-btn");
    if (hinweis) hinweis.hidden = !zu;
    if (btn) {
      btn.textContent = zu ? "Klassencode eingeben" : "Gebäude betreten";
      btn.onclick = function () {
        if (zu) { zurCodeEingabe(B.name); return; }
        betreteGebaeude(idx);
      };
    }
  }

  function baueSeitenpanel(aktiv, aktuell) {
    seitenAktiv = aktiv.slice();
    seitenAktuell = aktuell;
    var aside = document.createElement("aside");
    aside.className = "lw-seite";
    aside.id = "lw-seite";
    aside.setAttribute("aria-label", "Etappe und Fortschritt");

    var karte = document.createElement("div");
    karte.className = "lw-seite-karte";
    var img = document.createElement("img");
    img.className = "lw-seite-bild";
    img.alt = "";
    var et = document.createElement("p");
    et.className = "lw-seite-etappe";
    var h = document.createElement("h2");
    h.className = "lw-seite-name";
    var pt = document.createElement("p");
    pt.className = "lw-seite-prog";
    var bar = document.createElement("div");
    bar.className = "lw-seite-bar lw-innen-bar";
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    var fill = document.createElement("span");
    bar.appendChild(fill);
    var ul = document.createElement("ul");
    ul.className = "lw-seite-themen";
    var zu = document.createElement("p");
    zu.className = "lw-seite-zu";
    zu.textContent = "In der Demo gesperrt. Mit dem Klassencode deiner Lehrkraft ist dieses Gebäude offen.";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lw-seite-btn";
    karte.appendChild(img);
    karte.appendChild(et);
    karte.appendChild(h);
    karte.appendChild(pt);
    karte.appendChild(bar);
    karte.appendChild(ul);
    karte.appendChild(zu);
    karte.appendChild(btn);
    aside.appendChild(karte);

    var stand = document.createElement("div");
    stand.className = "lw-seite-stand";
    var sh = document.createElement("h3");
    sh.textContent = "Dein Lernstand";
    var xp = document.createElement("p");
    xp.className = "lw-seite-xp";
    xp.textContent = xpText();
    var rg = document.createElement("p");
    rg.className = "lw-seite-rang";
    rg.textContent = rangText();
    stand.appendChild(sh);
    stand.appendChild(xp);
    if (rg.textContent) stand.appendChild(rg);
    aside.appendChild(stand);

    if (demoAn()) {
      var demo = document.createElement("div");
      demo.className = "lw-seite-demo";
      var dh = document.createElement("h3");
      dh.textContent = "Demo · Bereich 1 frei";
      var dp = document.createElement("p");
      dp.textContent = "Bereich 1 „Recht und Staat“ ist sofort offen. Die Bereiche 2–7 schaltest du mit dem Klassencode deiner Lehrkraft frei.";
      var da = document.createElement("a");
      da.className = "rq-demo-btn";
      da.href = "freischalten.html";
      da.textContent = "Klassencode eingeben";
      demo.appendChild(dh);
      demo.appendChild(dp);
      demo.appendChild(da);
      aside.appendChild(demo);
    }

    var startIdx = 0;
    var startPos = 0;
    if (aktuell >= 0 && aktiv[aktuell] != null) { startIdx = aktiv[aktuell]; startPos = aktuell; }
    else if (aktiv.length) { startIdx = aktiv[0]; startPos = 0; }
    window.setTimeout(function () { zeigeEtappe(startIdx, startPos); }, 0);
    return aside;
  }

  function baueLernweg() {
    var intro = document.querySelector(".g-intro");
    if (!intro || document.querySelector(".lw-block")) return;
    versteckeDezernate();
    var s = zustand;
    var aktiv = aktivVon(s);
    var aktuell = 0;
    for (var i = 0; i < aktiv.length; i++) {
      if (bereichInDemoZu(aktiv[i])) continue;
      var f0 = fortschritt(aktiv[i]);
      if (!(f0.n > 0 && f0.d >= f0.n)) { aktuell = i; break; }
      if (i === aktiv.length - 1) aktuell = -1;
    }
    if (aktuell >= 0 && aktiv.length && bereichInDemoZu(aktiv[aktuell])) aktuell = -1;

    var block = document.createElement("section");
    block.className = "lw-block";
    block.setAttribute("aria-labelledby", "lw-h");

    var kopf = document.createElement("div");
    kopf.className = "lw-kopf";
    var h = document.createElement("h2");
    h.id = "lw-h";
    h.textContent = "Stadt des Rechts";
    kopf.appendChild(h);

    block.appendChild(kopf);

    if (s.titel) {
      var titel = document.createElement("p");
      titel.className = "lw-klasse";
      titel.textContent = s.titel;
      block.appendChild(titel);
    }


    var wrap = document.createElement("div");
    wrap.className = "lw-pfad-wrap lw-karte-land";
    var deko = document.createElement("div");
    deko.className = "lw-deko";
    deko.setAttribute("aria-hidden", "true");
    deko.innerHTML = '<span class="lw-huegel h1"></span><span class="lw-huegel h2"></span><span class="lw-baum b1"></span><span class="lw-baum b2"></span><span class="lw-baum b3"></span><span class="lw-busch u1"></span><span class="lw-busch u2"></span>';
    wrap.appendChild(deko);
    var svg = svgEl("svg", { class: "lw-svg", "aria-hidden": "true", focusable: "false" });
    wrap.appendChild(svg);
    var liste = document.createElement("ol");
    liste.className = "lw-liste";
    aktiv.forEach(function (idx, pos) {
      var B = bereiche[idx] || { name: "Kapitel " + (idx + 1), zeile: "" };
      var zu = bereichInDemoZu(idx);
      var status = zu ? "🔒 Gesperrt" : statusText(idx, pos, aktuell);
      var f = fortschritt(idx);
      var anteil = f.n ? Math.min(1, f.d / f.n) : 0;
      var li = document.createElement("li");
      li.className = "lw-station " + (pos % 2 ? "rechts" : "links") + " lw-" + (zu ? "zu" : status === "Erledigt" ? "fertig" : status === "Aktuell dran" ? "dran" : "offen") + (zu ? " lw-station-zu" : "");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lw-ort" + (zu ? " lw-ort-zu" : "");
      btn.setAttribute("aria-label", zu
        ? ("Etappe " + (pos + 1) + ": " + B.name + ", gesperrt in der Demo – Klassencode eingeben")
        : ("Etappe " + (pos + 1) + ": " + B.name + ", " + status + ". Auswahl öffnen."));
      var img = document.createElement("img");
      img.className = "lw-haus";
      img.src = "bilder/lernweg/" + (BILDER[idx] || "staat") + ".webp";
      img.alt = "";
      img.width = 140;
      img.height = 140;
      var knoten = document.createElement("span");
      knoten.className = "lw-knoten";
      knoten.appendChild(ring(status === "Erledigt" ? 1 : anteil, status === "Erledigt"));
      var nr = document.createElement("span");
      nr.className = "lw-nr";
      nr.textContent = status === "Erledigt" ? "✓" : String(pos + 1);
      knoten.appendChild(nr);
      var schild = document.createElement("span");
      schild.className = "lw-schild";
      var name = document.createElement("span");
      name.className = "lw-name";
      name.textContent = B.name;
      var sub = document.createElement("span");
      sub.className = "lw-status";
      sub.textContent = status;
      schild.appendChild(name);
      schild.appendChild(sub);
      btn.appendChild(img);
      btn.appendChild(knoten);
      btn.appendChild(schild);
      if (pos === aktuell) {
        var pin = document.createElement("span");
        pin.className = "lw-avatar-pin";
        pin.setAttribute("aria-hidden", "true");
        pin.innerHTML = avatarMarkup();
        btn.appendChild(pin);
      }
      btn.addEventListener("click", function () {
        if (bereichInDemoZu(idx)) { zurCodeEingabe(B.name); return; }
        betreteGebaeude(idx);
      });
      btn.addEventListener("mouseenter", function () { zeigeEtappe(idx, pos); });
      btn.addEventListener("focus", function () { zeigeEtappe(idx, pos); });
      li.appendChild(btn);
      liste.appendChild(li);
    });
    wrap.appendChild(liste);

    block.appendChild(wrap);
    block.appendChild(baueSeitenpanel(aktiv, aktuell));

    intro.parentNode.insertBefore(block, intro);
    requestAnimationFrame(function () { zeichnePfad(wrap); });
  }

  var dialog = null;
  function schliesseDialog() {
    if (!dialog) return;
    dialog.remove();
    dialog = null;
    var b = document.querySelector(".lw-anpassen");
    if (b) b.focus();
  }

  function oeffneDialog() {
    if (dialog) return;
    var entwurf = clone(zustand);
    dialog = document.createElement("div");
    dialog.className = "lw-dialog-hg";
    var panel = document.createElement("div");
    panel.className = "lw-dialog";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "lw-dialog-h");
    dialog.appendChild(panel);

    function render() {
      while (panel.firstChild) panel.removeChild(panel.firstChild);
      var top = document.createElement("div");
      top.className = "lw-dialog-top";
      var h = document.createElement("h2");
      h.id = "lw-dialog-h";
      h.textContent = "Lernweg anpassen";
      var zu = document.createElement("button");
      zu.type = "button";
      zu.className = "lw-zu";
      zu.setAttribute("aria-label", "Schließen");
      zu.textContent = "✕";
      zu.addEventListener("click", schliesseDialog);
      top.appendChild(h);
      top.appendChild(zu);
      panel.appendChild(top);

      var lab = document.createElement("label");
      lab.className = "lw-feld";
      lab.textContent = "Startkapitel";
      var sel = document.createElement("select");
      sel.id = "lw-start";
      entwurf.order.forEach(function (idx) {
        var o = document.createElement("option");
        o.value = String(idx);
        o.textContent = (idx + 1) + " · " + ((bereiche[idx] && bereiche[idx].name) || "");
        sel.appendChild(o);
      });
      sel.value = String(entwurf.order[0]);
      sel.addEventListener("change", function () {
        var id = parseInt(sel.value, 10);
        entwurf.order = [id].concat(entwurf.order.filter(function (x) { return x !== id; }));
        uebernehmen();
        render();
      });
      lab.appendChild(sel);
      panel.appendChild(lab);

      var ol = document.createElement("ol");
      ol.className = "lw-edit";
      entwurf.order.forEach(function (idx, pos) {
        var li = document.createElement("li");
        var sichtbar = entwurf.hidden.indexOf(idx) < 0;
        li.className = "lw-edit-zeile" + (sichtbar ? "" : " aus");
        var name = document.createElement("span");
        name.className = "lw-edit-name";
        name.textContent = (pos + 1) + ". " + ((bereiche[idx] && bereiche[idx].name) || "");
        li.appendChild(name);
        var akt = document.createElement("div");
        akt.className = "lw-edit-akt";
        var hoch = document.createElement("button");
        hoch.type = "button";
        hoch.textContent = "Hoch";
        hoch.setAttribute("aria-label", ((bereiche[idx] && bereiche[idx].name) || "") + " nach oben");
        hoch.disabled = pos === 0;
        hoch.addEventListener("click", function () {
          var t = entwurf.order[pos - 1];
          entwurf.order[pos - 1] = entwurf.order[pos];
          entwurf.order[pos] = t;
          uebernehmen();
          render();
        });
        var runter = document.createElement("button");
        runter.type = "button";
        runter.textContent = "Runter";
        runter.setAttribute("aria-label", ((bereiche[idx] && bereiche[idx].name) || "") + " nach unten");
        runter.disabled = pos === entwurf.order.length - 1;
        runter.addEventListener("click", function () {
          var t = entwurf.order[pos + 1];
          entwurf.order[pos + 1] = entwurf.order[pos];
          entwurf.order[pos] = t;
          uebernehmen();
          render();
        });
        var sicht = document.createElement("button");
        sicht.type = "button";
        sicht.textContent = sichtbar ? "Ausblenden" : "Einblenden";
        sicht.setAttribute("aria-pressed", sichtbar ? "true" : "false");
        sicht.addEventListener("click", function () {
          if (sichtbar) {
            if (aktivVon(entwurf).length <= 1) return;
            entwurf.hidden.push(idx);
          } else {
            entwurf.hidden = entwurf.hidden.filter(function (x) { return x !== idx; });
          }
          uebernehmen();
          render();
        });
        akt.appendChild(hoch);
        akt.appendChild(runter);
        akt.appendChild(sicht);
        li.appendChild(akt);
        ol.appendChild(li);
      });
      panel.appendChild(ol);

      var tl = document.createElement("label");
      tl.className = "lw-feld";
      tl.textContent = "Klassentitel (optional)";
      var inp = document.createElement("input");
      inp.type = "text";
      inp.maxLength = 60;
      inp.placeholder = "z. B. 3FWA – Start: Arbeitsrecht";
      inp.value = entwurf.titel;
      inp.addEventListener("input", function () {
        entwurf.titel = inp.value.trim().slice(0, 60);
        uebernehmen(true);
        aktualisiereLink();
      });
      tl.appendChild(inp);
      panel.appendChild(tl);

      var linkBox = document.createElement("div");
      linkBox.className = "lw-linkbox";
      var linkLab = document.createElement("p");
      linkLab.className = "lw-link-label";
      linkLab.textContent = "Klassen-Link";
      var link = document.createElement("input");
      link.type = "text";
      link.readOnly = true;
      link.id = "lw-link";
      link.setAttribute("aria-label", "Klassen-Link");
      linkBox.appendChild(linkLab);
      linkBox.appendChild(link);
      var kop = document.createElement("button");
      kop.type = "button";
      kop.className = "lw-kopieren";
      kop.textContent = "Link kopieren";
      var ok = document.createElement("p");
      ok.className = "lw-kopiert";
      ok.id = "lw-kopiert";
      ok.setAttribute("role", "status");
      kop.addEventListener("click", function () {
        var wert = link.value;
        function fertig() { ok.textContent = "Link kopiert."; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(wert).then(fertig, function () { link.select(); document.execCommand("copy"); fertig(); });
        } else {
          link.select();
          try { document.execCommand("copy"); } catch (e) {}
          fertig();
        }
      });
      linkBox.appendChild(kop);
      linkBox.appendChild(ok);
      panel.appendChild(linkBox);

      var qrBox = document.createElement("div");
      qrBox.className = "lw-qr";
      qrBox.id = "lw-qr";
      panel.appendChild(qrBox);

      var qrAkt = document.createElement("div");
      qrAkt.className = "lw-qr-akt";
      var beamer = document.createElement("button");
      beamer.type = "button";
      beamer.textContent = "Beamer-Großansicht";
      beamer.addEventListener("click", function () { oeffneBeamer(urlFuer(entwurf), entwurf.titel); });
      var down = document.createElement("button");
      down.type = "button";
      down.textContent = "QR-Code herunterladen";
      down.addEventListener("click", function () {
        var svg = qrBox.querySelector("svg");
        if (!svg) return;
        var blob = new Blob([svg.outerHTML], { type: "image/svg+xml" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "lernweg-qr.svg";
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      });
      qrAkt.appendChild(beamer);
      qrAkt.appendChild(down);
      panel.appendChild(qrAkt);
      aktualisiereLink();
      zu.focus();
    }

    function aktualisiereLink() {
      var link = panel.querySelector("#lw-link");
      var qrBox = panel.querySelector("#lw-qr");
      if (!link || !qrBox) return;
      var url = urlFuer(entwurf);
      link.value = url;
      while (qrBox.firstChild) qrBox.removeChild(qrBox.firstChild);
      if (window.BT_QR && window.BT_QR.svg) {
        qrBox.innerHTML = window.BT_QR.svg(url, { quiet: 4, label: "QR-Code zum Klassen-Lernweg" });
      }
    }
    function uebernehmen(nurTitel) {
      zustand = clone(entwurf);
      speichern(zustand);
      schreibeUrl(zustand);
      var alt = document.querySelector(".lw-block");
      if (alt) alt.remove();
      baueLernweg();
    }
    render();
    document.body.appendChild(dialog);
    dialog.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { ev.preventDefault(); schliesseDialog(); }
    });
  }

  function oeffneBeamer(url, titel) {
    var hg = document.createElement("div");
    hg.className = "lw-beamer";
    hg.setAttribute("role", "dialog");
    hg.setAttribute("aria-modal", "true");
    hg.setAttribute("aria-label", "QR-Code für den Beamer");
    if (titel) {
      var t = document.createElement("p");
      t.className = "lw-beamer-titel";
      t.textContent = titel;
      hg.appendChild(t);
    }
    var qr = document.createElement("div");
    qr.className = "lw-beamer-qr";
    if (window.BT_QR) qr.innerHTML = window.BT_QR.svg(url, { quiet: 4, label: "QR-Code zum Klassen-Lernweg" });
    hg.appendChild(qr);
    var kurz = document.createElement("p");
    kurz.className = "lw-beamer-link";
    kurz.textContent = url.replace(/^https?:\/\//, "");
    hg.appendChild(kurz);
    var zu = document.createElement("button");
    zu.type = "button";
    zu.textContent = "Schließen";
    zu.addEventListener("click", function () { hg.remove(); });
    hg.appendChild(zu);
    document.body.appendChild(hg);
    zu.focus();
    hg.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { ev.preventDefault(); hg.remove(); }
    });
  }

  function aktualisiereAvatar() {
    var pin = document.querySelector(".lw-avatar-pin");
    var av = document.querySelector(".kz-avatar-knopf .kz-avatar");
    if (!pin || !av) return;
    var html = av.outerHTML;
    if (pin.getAttribute("data-av") !== html) {
      pin.innerHTML = html;
      pin.setAttribute("data-av", html);
    }
  }


  var MUSTER = {
    2: ["escooter", "kaution"],
    4: ["praktikum"]
  };
  var EINSPRUCH = {
    2: ["agb", "chat", "abo"],
    3: ["mahnung"],
    4: ["arbeit", "bescheid"]
  };
  var BLITZ_KAP = {
    1: [1, 9],
    2: [0, 2, 5, 6, 7, 11, 13],
    3: [10],
    4: [3, 4, 8, 12]
  };
  var gebaeudeIdx = null;

  function etappeVon(idx) {
    var aktiv = aktivVon(zustand);
    var pos = aktiv.indexOf(idx);
    return pos < 0 ? idx + 1 : pos + 1;
  }

  function merkeGebaeude(idx) {
    gebaeudeIdx = idx;
    window.RQ_GEBAEUDE = idx;
    try { sessionStorage.setItem("rq_gebaeude", String(idx)); } catch (e) {}
  }
  function loescheGebaeude() {
    gebaeudeIdx = null;
    window.RQ_GEBAEUDE = null;
    try { sessionStorage.removeItem("rq_gebaeude"); } catch (e) {}
  }

  function kapitelFaelle(idx) {
    if (!window.RQQuest) return [];
    var B = window.RQQuest.bereiche()[idx];
    if (!B) return [];
    return B.themen.map(function (T) { return { name: T.name, faelle: T.alle, thema: T }; });
  }

  function fortschrittGebaeude(idx) {
    var d = 0, n = 0;
    kapitelFaelle(idx).forEach(function (T) {
      T.faelle.forEach(function (f) {
        n++;
        if (window.RQQuest.erledigt(f)) d++;
      });
    });
    (EINSPRUCH[idx] || []).forEach(function (id) {
      n++;
      var info = window.RQKanzlei && RQKanzlei.einspruchInfo(id);
      if (info && info.erledigt) d++;
    });
    if (BLITZ_KAP[idx]) {
      n++;
      if (window.RQKanzlei && RQKanzlei.blitzKapitelErledigt(idx)) d++;
    }
    n++;
    var g = window.RQKanzlei && RQKanzlei.gegnerVonBereich(idx);
    if (g && g.siege) d++;
    return { d: d, n: n };
  }

  function zurStadt() {
    schliesseRaumSheet();
    loescheGebaeude();
    if (typeof window.RQZurStartseite === "function") window.RQZurStartseite();
  }

  function betreteGebaeude(idx) {
    merkeGebaeude(idx);
    zeichneGebaeude(idx);
    window.scrollTo(0, 0);
  }

  window.RQLernwegGebaeudeZurueck = function () {
    if (window.RQ_GEBAEUDE === "zentrale") {
      zurStadt();
      return true;
    }
    if (window.RQ_GEBAEUDE == null) return false;
    zeichneGebaeude(window.RQ_GEBAEUDE);
    window.scrollTo(0, 0);
    return true;
  };

  var RAEUME = ["staat", "familie", "eigentum", "verfahren", "arbeit", "straf", "internet"];
  var raumSheet = null;
  var raumFokus = null;

  function schliesseRaumSheet() {
    if (!raumSheet) return;
    raumSheet.remove();
    raumSheet = null;
    if (raumFokus && raumFokus.focus) try { raumFokus.focus(); } catch (e) {}
  }

  function oeffneRaumSheet(titel, fuellen) {
    schliesseRaumSheet();
    raumFokus = document.activeElement;
    var hg = document.createElement("div");
    hg.className = "lw-raum-sheet-hg";
    var sheet = document.createElement("div");
    sheet.className = "lw-raum-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "lw-raum-sheet-h");
    var zu = document.createElement("button");
    zu.type = "button";
    zu.className = "lw-raum-sheet-zu";
    zu.setAttribute("aria-label", "Schließen");
    zu.textContent = "✕";
    zu.addEventListener("click", schliesseRaumSheet);
    var h = document.createElement("h2");
    h.id = "lw-raum-sheet-h";
    h.textContent = titel;
    sheet.appendChild(zu);
    sheet.appendChild(h);
    fuellen(sheet);
    hg.appendChild(sheet);
    hg.addEventListener("click", function (ev) { if (ev.target === hg) schliesseRaumSheet(); });
    hg.addEventListener("keydown", function (ev) { if (ev.key === "Escape") { ev.preventDefault(); schliesseRaumSheet(); } });
    document.body.appendChild(hg);
    raumSheet = hg;
    zu.focus();
  }

  /* Szenen-Stationen: echte Symbole, Nummer, Status (✓ / Schloss), Start-/Weiter-Hinweis. */
  var PIN_ICON = {
    faelle: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3.5h8.2L19 8.3V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" fill="#fffdf6" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M14 3.8V8.5h4.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.2 12h7.6M8.2 15.2h7.6M8.2 18h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    gross: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5V18A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18Z" fill="#fff6df" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 9.6v6.2M8.6 11h6.8M8.6 11l-1.5 2.8a1.8 1.8 0 0 0 3 0L8.6 11Zm6.8 0-1.5 2.8a1.8 1.8 0 0 0 3 0L15.4 11ZM10 15.8h4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sonder: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13.2 2.8 5.6 13.2h5.3l-1.1 8 7.8-10.8h-5.4l1-7.6Z" fill="#fff3c4" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
    duell: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m12.9 4.2 4.6 4.6-2 2-4.6-4.6 2-2Z" fill="#f3dcc0" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m10.2 7.2 4.4 4.4-6.9 6.9a1.5 1.5 0 0 1-2.1-2.1l6.9-6.9" fill="#c8956a" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.5 19.8h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  var PIN_HAKEN = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3.4 8.4 3 3 6.2-6.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var PIN_SCHLOSS = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="#fff" stroke-width="1.8"/><rect x="3.2" y="7" width="9.6" height="6.6" rx="1.4" fill="#fff"/></svg>';

  /* Bildpunkte je Szene in Prozent (Mitte des runden Symbols), Reihenfolge = Stationsnummer. */
  var PIN_POS = {
    staat:     { faelle: [20, 84], gross: [83, 66], duell: [33, 41] },
    familie:   { faelle: [30, 86], gross: [84, 50], sonder: [60, 64], duell: [30, 46] },
    eigentum:  { faelle: [22, 60], gross: [50, 84], sonder: [70, 24], duell: [66, 50] },
    verfahren: { faelle: [30, 86], gross: [80, 84], sonder: [74, 50], duell: [33, 41] },
    arbeit:    { faelle: [20, 84], gross: [23, 52], sonder: [80, 40], duell: [66, 76] },
    straf:     { faelle: [22, 84], gross: [84, 72], duell: [30, 41] },
    internet:  { faelle: [64, 86], gross: [80, 62], duell: [27, 52] }
  };

  function raumPin(art, label, sub, aria, fn, meta) {
    meta = meta || {};
    var b = document.createElement("button");
    b.type = "button";
    b.className = "lw-raum-pin lw-raum-" + art + (meta.done ? " lw-pin-fertig" : "") + (meta.zu ? " lw-pin-zu" : "");
    b.setAttribute("data-art", art);
    b.setAttribute("aria-label", aria + (meta.done ? ", abgeschlossen" : "") + (meta.zu ? ", gesperrt" : ""));
    var med = document.createElement("span");
    med.className = "lw-raum-med";
    med.setAttribute("aria-hidden", "true");
    med.innerHTML = PIN_ICON[art] || PIN_ICON.faelle;
    var nr = document.createElement("span");
    nr.className = "lw-pin-nr";
    nr.setAttribute("aria-hidden", "true");
    med.appendChild(nr);
    if (meta.done || meta.zu) {
      var badge = document.createElement("span");
      badge.className = "lw-pin-status " + (meta.done ? "ok" : "zu");
      badge.setAttribute("aria-hidden", "true");
      badge.innerHTML = meta.done ? PIN_HAKEN : PIN_SCHLOSS;
      med.appendChild(badge);
    }
    var pill = document.createElement("span");
    pill.className = "lw-raum-pill";
    var st = document.createElement("strong");
    st.textContent = label;
    var su = document.createElement("span");
    su.textContent = meta.done ? "✓ " + sub : sub;
    pill.appendChild(st);
    pill.appendChild(su);
    b.appendChild(med);
    b.appendChild(pill);
    b.addEventListener("click", fn);
    return b;
  }

  function stationenOrdnen(raum, idx) {
    var szene = RAEUME[idx] || "staat";
    var pos = PIN_POS[szene] || {};
    var pins = Array.prototype.slice.call(raum.querySelectorAll(".lw-raum-pin"));
    var pts = [];
    pins.forEach(function (pin, i) {
      var art = pin.getAttribute("data-art");
      var xy = pos[art];
      if (xy) { pin.style.left = xy[0] + "%"; pin.style.top = xy[1] + "%"; }
      var nrEl = pin.querySelector(".lw-pin-nr");
      if (nrEl) nrEl.textContent = String(i + 1);
      pin.setAttribute("aria-label", "Station " + (i + 1) + ": " + pin.getAttribute("aria-label"));
      pts.push(xy || [parseFloat(pin.style.left) || 50, parseFloat(pin.style.top) || 50]);
    });
    if (pts.length > 1) {
      var NS = "http://www.w3.org/2000/svg";
      var svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "lw-pfad-szene");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      var d = "M" + pts[0][0] + " " + pts[0][1];
      for (var k = 1; k < pts.length; k++) {
        var a = pts[k - 1], c = pts[k];
        var mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
        var dx = c[0] - a[0], dy = c[1] - a[1];
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var biege = Math.min(6, len * 0.18) * (k % 2 ? 1 : -1);
        var cx = mx - dy / len * biege, cy = my + dx / len * biege;
        d += " Q" + cx.toFixed(2) + " " + cy.toFixed(2) + " " + c[0] + " " + c[1];
      }
      ["lw-pfad-kontur", "lw-pfad-linie"].forEach(function (cls) {
        var path = document.createElementNS(NS, "path");
        path.setAttribute("d", d);
        path.setAttribute("class", cls);
        path.setAttribute("vector-effect", "non-scaling-stroke");
        svg.appendChild(path);
      });
      raum.insertBefore(svg, pins[0]);
    }
    var naechste = null;
    for (var j = 0; j < pins.length; j++) {
      if (!pins[j].classList.contains("lw-pin-fertig") && !pins[j].classList.contains("lw-pin-zu")) { naechste = pins[j]; break; }
    }
    if (naechste) {
      naechste.classList.add("lw-pin-dran");
      var chip = document.createElement("span");
      chip.className = "lw-pin-impuls";
      chip.setAttribute("aria-hidden", "true");
      var irgend = pins.some(function (x) { return x.classList.contains("lw-pin-fertig"); });
      chip.textContent = irgend ? "Weiter" : "Start";
      naechste.appendChild(chip);
      naechste.setAttribute("aria-label", naechste.getAttribute("aria-label") + (irgend ? ", hier weitermachen" : ", hier starten"));
    }
  }

  function kennungVon(fall) {
    if (fall.kennung) return fall.kennung;
    var mF = /^recht-fall(\d+)-/.exec(fall.id || "");
    return mF ? "F" + mF[1] : (fall.muster ? "M" : "Fall");
  }

  /* Alle 7 Bereiche: freundliche Schüler-Nummern (Kurzfall 1–X, Großer Fall 1–Y, Musterfall). Interne Kennungen bleiben unverändert. */
  function istMuster(fall) { return !!(fall && fall.muster); }
  function istGross(fall) { return !!fall && !istMuster(fall) && !(window.RQQuest && RQQuest.kurz && RQQuest.kurz(fall)); }
  function bereichNummern(idx) {
    var kurz = [], gross = [], muster = [];
    kapitelFaelle(idx).forEach(function (T) {
      T.faelle.forEach(function (f) {
        if (istMuster(f)) muster.push(f);
        else if (istGross(f)) gross.push(f);
        else kurz.push(f);
      });
    });
    return { kurz: kurz, gross: gross, muster: muster };
  }
  function schuelerNr(fall, idx) {
    if (typeof idx !== "number" || !fall) return null;
    var N = bereichNummern(idx);
    var i = N.kurz.indexOf(fall);
    if (i >= 0) return { art: "kurz", gross: false, muster: false, nr: i + 1, badge: String(i + 1), name: "Kurzfall " + (i + 1) };
    var j = N.gross.indexOf(fall);
    if (j >= 0) return { art: "gross", gross: true, muster: false, nr: j + 1, badge: "G" + (j + 1), name: "Großer Fall " + (j + 1) };
    var m = N.muster.indexOf(fall);
    if (m >= 0) return { art: "muster", gross: false, muster: true, nr: m + 1, badge: "★", name: N.muster.length > 1 ? "Musterfall " + (m + 1) : "Musterfall" };
    return null;
  }
  window.RQSchuelerName = function (fall) {
    try {
      if (!fall || !window.RQQuest) return "";
      var bs = RQQuest.bereiche();
      for (var bi = 0; bi < bs.length; bi++) {
        if (bs[bi] && bs[bi].alle && bs[bi].alle.indexOf(fall) >= 0) {
          var s = schuelerNr(fall, bi);
          return s ? s.name : "";
        }
      }
      return "";
    } catch (e) { return ""; }
  };

  function aktenKnopf(fall, idx, zusatz) {
    var done = window.RQQuest && RQQuest.erledigt(fall);
    var zu = !!(window.RQQuest && RQQuest.gesperrt && RQQuest.gesperrt(fall));
    var b = document.createElement("button");
    b.type = "button";
    b.className = "lw-akte" + (done ? " erledigt" : "") + (zu ? " lw-akte-zu" : "") + (zusatz ? " " + zusatz : "");
    var sn = schuelerNr(fall, idx);
    var kenn = sn ? sn.badge : kennungVon(fall);
    var vor = sn ? sn.name : kenn;
    var stand = done ? "Erledigt" : (zu ? "Gesperrt" : "Offen");
    b.setAttribute("aria-label", vor + " " + fall.titel + ", " + stand);
    var k = document.createElement("span");
    k.className = "lw-akte-k" + (sn && sn.gross ? " lw-akte-k-gross" : "");
    k.textContent = kenn;
    var t = document.createElement("span");
    t.className = "lw-akte-t";
    t.textContent = fall.titel;
    var st = document.createElement("span");
    st.className = "lw-akte-s";
    st.textContent = zu && !done ? "🔒 Gesperrt" : stand;
    b.appendChild(k); b.appendChild(t); b.appendChild(st);
    b.addEventListener("click", function () {
      schliesseRaumSheet();
      merkeGebaeude(idx);
      if (window.RQQuest) RQQuest.openFall(fall);
    });
    return b;
  }

  /* Schrumpfender Aktenstapel je Themengruppe: nur die oberste offene Akte liegt oben. */
  function baueStapel(sheet, idx, T, liste, opt) {
    opt = opt || {};
    var themaZu = !!(window.RQQuest && RQQuest.themaGesperrt && T.thema && RQQuest.themaGesperrt(T.thema));
    if (!themaZu && window.RQQuest && RQQuest.gesperrt && liste.length) {
      themaZu = liste.every(function (f) { return RQQuest.gesperrt(f); });
    }
    var stapel = document.createElement("section");
    stapel.className = "lw-stapel" + (themaZu ? " lw-thema-zu" : "") + (opt.gross ? " lw-stapel-gross" : "");
    var kopf = document.createElement("h3");
    kopf.className = "lw-stapel-thema";
    kopf.textContent = T.name || "";
    if (themaZu) {
      var zm = document.createElement("span");
      zm.className = "lw-thema-zu-marke";
      zm.textContent = "🔒 Gesperrt";
      kopf.appendChild(zm);
    }
    if (T.name) stapel.appendChild(kopf);

    var offen = liste.filter(function (f) { return !(window.RQQuest && RQQuest.erledigt(f)); });
    var n = offen.length, gesamt = liste.length;
    var koerper = document.createElement("div");
    var kanten = n >= 3 ? 2 : (n === 2 ? 1 : 0);
    koerper.className = "lw-stapel-koerper kanten-" + kanten;
    if (n > 0) {
      var oben = offen[0];
      var snO = schuelerNr(oben, idx);
      var karte = document.createElement("div");
      karte.className = "lw-stapel-oben";
      var kz = document.createElement("span");
      kz.className = "lw-akte-k" + (opt.gross ? " lw-akte-k-gross" : "");
      kz.textContent = snO ? snO.badge : kennungVon(oben);
      var tx = document.createElement("span");
      tx.className = "lw-stapel-titel";
      var kt = document.createElement("span");
      kt.className = "lw-stapel-kicker";
      kt.textContent = snO
        ? snO.name + (opt.gross && oben.schritte ? " · " + oben.schritte.length + " Schritte" : "")
        : "Akte " + kennungVon(oben);
      var tt = document.createElement("span");
      tt.className = "lw-akte-t";
      tt.textContent = oben.titel;
      tx.appendChild(kt); tx.appendChild(tt);
      var oeffnen = document.createElement("button");
      oeffnen.type = "button";
      oeffnen.className = "lw-stapel-oeffnen";
      oeffnen.textContent = "Öffnen →";
      var zu = !!(window.RQQuest && RQQuest.gesperrt && RQQuest.gesperrt(oben));
      oeffnen.setAttribute("aria-label", (snO ? snO.name : "Akte " + kennungVon(oben)) + " " + oben.titel + " öffnen" + (zu ? " (gesperrt)" : ""));
      oeffnen.addEventListener("click", function () {
        schliesseRaumSheet();
        merkeGebaeude(idx);
        if (window.RQQuest) RQQuest.openFall(oben);
      });
      karte.appendChild(kz); karte.appendChild(tx); karte.appendChild(oeffnen);
      var zahl = document.createElement("span");
      zahl.className = "lw-stapel-zahl";
      zahl.textContent = opt.gross
        ? (n === 1 ? "Noch 1 großer Fall" : "Noch " + n + " große Fälle")
        : (n === 1 ? "Noch 1 Akte" : "Noch " + n + " Akten");
      karte.appendChild(zahl);
      koerper.appendChild(karte);
    } else {
      koerper.classList.add("fertig");
      var fertig = document.createElement("p");
      fertig.className = "lw-stapel-fertig";
      fertig.textContent = opt.gross
        ? (gesamt === 1 ? "Der große Fall ist erledigt ✓" : "Alle " + gesamt + " großen Fälle erledigt ✓")
        : "Alle " + gesamt + (gesamt === 1 ? " Akte" : " Akten") + " erledigt ✓";
      koerper.appendChild(fertig);
    }
    stapel.appendChild(koerper);

    var alle = document.createElement("details");
    alle.className = "lw-stapel-alle";
    var sum = document.createElement("summary");
    sum.textContent = opt.gross
      ? (gesamt === 1 ? "Den großen Fall anzeigen" : "Alle " + gesamt + " großen Fälle anzeigen")
      : "Alle " + gesamt + (gesamt === 1 ? " Akte" : " Akten") + " anzeigen";
    alle.appendChild(sum);
    liste.forEach(function (fall) { alle.appendChild(aktenKnopf(fall, idx)); });
    stapel.appendChild(alle);
    sheet.appendChild(stapel);
  }

  function abschnittKopf(sheet, text, id, zusatz) {
    var h = document.createElement("h3");
    h.className = "lw-abschnitt" + (zusatz ? " " + zusatz : "");
    if (id) h.id = id;
    h.tabIndex = -1;
    h.textContent = text;
    sheet.appendChild(h);
    return h;
  }

  function baueMusterBlock(sheet, idx, gliedMuster) {
    var musterIds = MUSTER[idx] || [];
    var gesamt = (gliedMuster ? gliedMuster.length : 0) + musterIds.length;
    if (!gesamt) return;
    var box = document.createElement("section");
    box.className = "lw-muster-block";
    var mh = document.createElement("h3");
    mh.className = "lw-muster-h";
    mh.textContent = gesamt === 1 ? "Musterfall" : "Musterfälle";
    box.appendChild(mh);
    (gliedMuster || []).forEach(function (fall) {
      box.appendChild(aktenKnopf(fall, idx, "muster"));
    });
    musterIds.forEach(function (id) {
      var info = window.RQKanzlei && RQKanzlei.musterInfo ? RQKanzlei.musterInfo(id) : null;
      if (!info) return;
      var zu = bereichInDemoZu(idx);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "lw-akte muster" + (info.erledigt ? " erledigt" : "") + (zu ? " lw-akte-zu" : "");
      var stand = info.erledigt ? "Erledigt" : (zu ? "Gesperrt" : "Offen");
      b.setAttribute("aria-label", "Musterfall: " + info.titel + ", " + info.kurz + ", " + (zu && !info.erledigt ? "gesperrt in der Demo – Klassencode eingeben" : stand));
      var k = document.createElement("span");
      k.className = "lw-akte-k";
      k.textContent = "★";
      var tx = document.createElement("span");
      tx.className = "lw-akte-t";
      tx.textContent = info.titel;
      var sub = document.createElement("span");
      sub.className = "lw-akte-u";
      sub.textContent = info.kurz;
      tx.appendChild(sub);
      var st = document.createElement("span");
      st.className = "lw-akte-s";
      st.textContent = zu && !info.erledigt ? "🔒 Gesperrt" : stand;
      b.appendChild(k); b.appendChild(tx); b.appendChild(st);
      b.addEventListener("click", function () {
        if (bereichInDemoZu(idx)) { zurCodeEingabe((bereiche[idx] && bereiche[idx].name) || "Das"); return; }
        schliesseRaumSheet();
        merkeGebaeude(idx);
        if (window.RQKanzlei && RQKanzlei.musterStartId) RQKanzlei.musterStartId(id);
      });
      box.appendChild(b);
    });
    sheet.appendChild(box);
  }

  function fuelleFaelle(sheet, idx, startTab) {
    var N = bereichNummern(idx);
    var kD = N.kurz.filter(function (f) { return window.RQQuest && RQQuest.erledigt(f); }).length;
    var gD = N.gross.filter(function (f) { return window.RQQuest && RQQuest.erledigt(f); }).length;

    if (N.gross.length > 0) {
      var uid = "lw-tab-" + idx + "-" + Math.floor(Math.random() * 1e6);
      var reiter = document.createElement("div");
      reiter.className = "lw-reiter";
      reiter.setAttribute("role", "tablist");
      reiter.setAttribute("aria-label", "Fallart wählen");

      var btnKurz = document.createElement("button");
      btnKurz.type = "button";
      btnKurz.className = "lw-reiter-btn";
      btnKurz.id = uid + "-kurz-btn";
      btnKurz.setAttribute("role", "tab");
      btnKurz.setAttribute("data-tab", "kurz");
      btnKurz.setAttribute("aria-controls", uid + "-kurz-panel");
      btnKurz.textContent = "Kurzfälle (" + N.kurz.length + ")";

      var btnGross = document.createElement("button");
      btnGross.type = "button";
      btnGross.className = "lw-reiter-btn lw-reiter-btn-gross";
      btnGross.id = uid + "-gross-btn";
      btnGross.setAttribute("role", "tab");
      btnGross.setAttribute("data-tab", "gross");
      btnGross.setAttribute("aria-controls", uid + "-gross-panel");
      btnGross.textContent = "Große Fälle (" + N.gross.length + ")";

      reiter.appendChild(btnKurz);
      reiter.appendChild(btnGross);
      sheet.appendChild(reiter);

      var pKurz = document.createElement("div");
      pKurz.className = "lw-reiter-panel";
      pKurz.id = uid + "-kurz-panel";
      pKurz.setAttribute("role", "tabpanel");
      pKurz.setAttribute("data-panel", "kurz");
      pKurz.setAttribute("aria-labelledby", btnKurz.id);
      kapitelFaelle(idx).forEach(function (T) {
        var liste = T.faelle.filter(function (f) { return !istGross(f) && !istMuster(f); });
        if (liste.length) baueStapel(pKurz, idx, T, liste, {});
      });
      baueMusterBlock(pKurz, idx, N.muster);
      sheet.appendChild(pKurz);

      var pGross = document.createElement("div");
      pGross.className = "lw-reiter-panel lw-reiter-panel-gross";
      pGross.id = uid + "-gross-panel";
      pGross.setAttribute("role", "tabpanel");
      pGross.setAttribute("data-panel", "gross");
      pGross.setAttribute("aria-labelledby", btnGross.id);
      var gInfo = document.createElement("p");
      gInfo.className = "lw-gross-intro";
      gInfo.textContent = gD + " von " + N.gross.length + " großen Fällen gemeistert";
      pGross.appendChild(gInfo);
      baueStapel(pGross, idx, { name: "", thema: null }, N.gross, { gross: true });
      sheet.appendChild(pGross);

      function waehleTab(tab, mitFokus) {
        var istG = tab === "gross";
        btnKurz.setAttribute("aria-selected", istG ? "false" : "true");
        btnGross.setAttribute("aria-selected", istG ? "true" : "false");
        btnKurz.classList.toggle("aktiv", !istG);
        btnGross.classList.toggle("aktiv", istG);
        pKurz.hidden = istG;
        pGross.hidden = !istG;
        if (mitFokus) {
          var aktivBtn = istG ? btnGross : btnKurz;
          try { aktivBtn.focus({ preventScroll: true }); } catch (e) {}
        }
      }
      btnKurz.addEventListener("click", function () { waehleTab("kurz", false); });
      btnGross.addEventListener("click", function () { waehleTab("gross", false); });
      reiter.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
          ev.preventDefault();
          var naechst = btnKurz.getAttribute("aria-selected") === "true" ? "gross" : "kurz";
          waehleTab(naechst, true);
        }
      });
      sheet._waehleTab = waehleTab;
      waehleTab(startTab === "gross" ? "gross" : "kurz", false);
    } else {
      abschnittKopf(sheet, "Kurzfälle · " + kD + " von " + N.kurz.length, "lw-abschnitt-kurz");
      kapitelFaelle(idx).forEach(function (T) {
        var liste = T.faelle.filter(function (f) { return !istGross(f) && !istMuster(f); });
        if (liste.length) baueStapel(sheet, idx, T, liste, {});
      });
      baueMusterBlock(sheet, idx, N.muster);
    }
  }

  function fuelleSonder(sheet, idx) {
    (EINSPRUCH[idx] || []).forEach(function (id) {
      var info = window.RQKanzlei && RQKanzlei.einspruchInfo(id);
      if (!info) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "lw-akte sonder" + (info.erledigt ? " erledigt" : "");
      b.setAttribute("aria-label", "Einspruch: " + info.titel + ", " + (info.erledigt ? "Erledigt" : "Offen"));
      var k = document.createElement("span");
      k.className = "lw-akte-k";
      k.textContent = "✋";
      var t = document.createElement("span");
      t.className = "lw-akte-t";
      t.textContent = "Einspruch! · " + info.titel;
      var st = document.createElement("span");
      st.className = "lw-akte-s";
      st.textContent = info.erledigt ? "Erledigt" : "Offen";
      b.appendChild(k); b.appendChild(t); b.appendChild(st);
      b.addEventListener("click", function () {
        schliesseRaumSheet();
        merkeGebaeude(idx);
        RQKanzlei.einspruchStartId(id);
      });
      sheet.appendChild(b);
    });
    if (BLITZ_KAP[idx]) {
      var bd = window.RQKanzlei && RQKanzlei.blitzKapitelErledigt(idx);
      var bb = document.createElement("button");
      bb.type = "button";
      bb.className = "lw-akte sonder" + (bd ? " erledigt" : "");
      var anz = BLITZ_KAP[idx].length;
      bb.setAttribute("aria-label", "Blitz-Check, " + anz + " Fragen, " + (bd ? "Erledigt" : "Offen"));
      var bk = document.createElement("span");
      bk.className = "lw-akte-k";
      bk.textContent = "⚡";
      var bt = document.createElement("span");
      bt.className = "lw-akte-t";
      bt.textContent = "Blitz-Check · " + anz + (anz === 1 ? " Frage" : " Fragen");
      var bs = document.createElement("span");
      bs.className = "lw-akte-s";
      bs.textContent = bd ? "Erledigt" : "Offen";
      bb.appendChild(bk); bb.appendChild(bt); bb.appendChild(bs);
      bb.addEventListener("click", function () {
        schliesseRaumSheet();
        merkeGebaeude(idx);
        RQKanzlei.blitzKapitel(BLITZ_KAP[idx], idx);
      });
      sheet.appendChild(bb);
    }
  }

  function fuelleDuell(sheet, idx) {
    var g = window.RQKanzlei && RQKanzlei.gegnerVonBereich(idx);
    var karte = document.createElement("div");
    karte.className = "lw-finale-karte";
    if (g) {
      var port = document.createElement("div");
      port.className = "lw-finale-bild";
      port.innerHTML = g.svg;
      var info = document.createElement("div");
      var nm = document.createElement("p");
      nm.className = "lw-finale-name";
      nm.textContent = g.name;
      var gs = document.createElement("p");
      gs.className = "lw-finale-status";
      gs.textContent = g.siege ? "Gewonnen" : "Noch offen";
      info.appendChild(nm);
      info.appendChild(gs);
      karte.appendChild(port);
      karte.appendChild(info);
    }
    var start = document.createElement("button");
    start.type = "button";
    start.className = "lw-finale-start";
    start.textContent = "Verhandlung starten";
    start.addEventListener("click", function () {
      schliesseRaumSheet();
      merkeGebaeude(idx);
      if (window.RQKanzlei) RQKanzlei.duellStartBereich(idx);
    });
    karte.appendChild(start);
    sheet.appendChild(karte);
  }


  function desktop960() {
    try { return window.matchMedia("(min-width: 960px)").matches; } catch (e) { return false; }
  }

  var GEBIET_ALT = [
    "Rechtsgebiet Recht und Staat: Parlamentsgebäude, europäische und internationale Institutionen, Justitia-Säule und Gericht",
    "Rechtsgebiet Person, Familie, Erbe: Wiener Altbau-Wohnviertel mit Standesamt, sonnigem Innenhof, Parkweg und Familienhaus",
    "Rechtsgebiet Eigentum und Verträge: sonnige Wiener Einkaufs- und Handwerksgasse mit Eckgeschäft, Marktstand und Kanzlei",
    "Rechtsgebiet Verfahren und Schulden: ruhiger österreichischer Bezirksgerichts- und Rathausplatz mit Steintreppen und Brunnen",
    "Rechtsgebiet Arbeit und Soziales: freundliches Wiener Arbeits- und Dienstleistungsviertel mit Werkstatt, begrüntem Bürogebäude und Café-Terrasse",
    "Rechtsgebiet Strafrecht: heller österreichischer Justizplatz mit Landesgericht, Kastanienbäumen, Justitia-Waage und freundlichem Wachzimmer",
    "Rechtsgebiet Recht im Internet: modernes Wiener Campus- und Medienviertel mit Glas-Pavillon, begrünter Dachterrasse und Fußgängerbrücke"
  ];

  function siegelSvg(done) {
    if (done) {
      return '<svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="rqsg" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#fff0a6"/><stop offset="50%" stop-color="#e3b13c"/><stop offset="100%" stop-color="#a87414"/>' +
        '</linearGradient></defs>' +
        '<circle cx="18" cy="18" r="16" fill="url(#rqsg)" stroke="#7a4f06" stroke-width="1.6"/>' +
        '<circle cx="18" cy="18" r="12.5" fill="none" stroke="#fff7cf" stroke-width="1.1" stroke-dasharray="2 1.5"/>' +
        '<path d="M18 9.5v13.5M12.5 13h11M12.5 13l-2.6 5.2a3.1 3.1 0 0 0 5.2 0L12.5 13Zm11 0-2.6 5.2a3.1 3.1 0 0 0 5.2 0L23.5 13ZM14.5 23h7" fill="none" stroke="#5c3600" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true" focusable="false">' +
      '<circle cx="18" cy="18" r="15" fill="rgba(255,250,238,.65)" stroke="#b8a582" stroke-width="1.5" stroke-dasharray="3 2.5"/>' +
      '<path d="M18 10.5v12M13 13.5h10M13 13.5l-2.2 4.4a2.6 2.6 0 0 0 4.4 0L13 13.5Zm10 0-2.2 4.4a2.6 2.6 0 0 0 4.4 0L23 13.5ZM15 22.5h6" fill="none" stroke="#a69577" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
  }

  function baueSiegelLeiste(idx, grossListe) {
    if (!grossListe || !grossListe.length) return null;
    var doneN = grossListe.filter(function (f) { return window.RQQuest && RQQuest.erledigt(f); }).length;
    var wrap = document.createElement("div");
    wrap.className = "lw-siegel-leiste";
    wrap.setAttribute("aria-label", "Siegel der Großen Fälle: " + doneN + " von " + grossListe.length + " gemeistert");

    var lbl = document.createElement("span");
    lbl.className = "lw-siegel-lbl";
    lbl.textContent = "Siegel der Großen Fälle";
    var cnt = document.createElement("span");
    cnt.className = "lw-siegel-cnt";
    cnt.textContent = doneN + "/" + grossListe.length;

    var kopf = document.createElement("div");
    kopf.className = "lw-siegel-kopf";
    kopf.appendChild(lbl);
    kopf.appendChild(cnt);
    wrap.appendChild(kopf);

    var reihe = document.createElement("div");
    reihe.className = "lw-siegel-reihe";
    grossListe.forEach(function (f, j) {
      var done = !!(window.RQQuest && RQQuest.erledigt(f));
      var tip = "Großer Fall " + (j + 1) + ": " + f.titel + (done ? " – gemeistert" : " – noch offen");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lw-siegel" + (done ? " aktiv" : "");
      btn.title = tip;
      btn.setAttribute("aria-label", tip);
      btn.innerHTML = siegelSvg(done);
      btn.addEventListener("click", function () {
        if (desktop960() && fokusZimmerMenu("gross")) return;
        oeffneRaumSheet("Große Fälle", function (sheet) { fuelleFaelle(sheet, idx, "gross"); });
      });
      reihe.appendChild(btn);
    });
    wrap.appendChild(reihe);
    return wrap;
  }

  function fokusZimmerMenu(art) {
    var menu = document.getElementById("lw-zimmer-menu");
    if (!menu) return false;
    var ziel = menu;
    if (art === "kurz" || art === "gross") {
      if (typeof menu._waehleTab === "function") {
        menu._waehleTab(art, false);
        ziel = menu.querySelector('.lw-reiter-btn[data-tab="' + art + '"]') || menu;
        var panel = menu.querySelector('.lw-reiter-panel[data-panel="' + art + '"]');
        if (panel) {
          panel.classList.remove("lw-hervor");
          void panel.offsetWidth;
          panel.classList.add("lw-hervor");
          window.setTimeout(function () { panel.classList.remove("lw-hervor"); }, 1800);
        }
      } else {
        ziel = menu.querySelector(".lw-abschnitt") || menu;
        ziel.classList.add("lw-hervor");
        window.setTimeout(function () { ziel.classList.remove("lw-hervor"); }, 1800);
      }
    } else if (art === "faelle") {
      if (typeof menu._waehleTab === "function") menu._waehleTab("kurz", false);
      ziel = menu.querySelector(".lw-reiter") || menu.querySelector(".lw-abschnitt") || menu;
    } else if (art === "modi") {
      ziel = menu.querySelector(".lw-zimmer-modi") || menu;
    } else if (art === "duell") {
      ziel = menu.querySelector(".lw-zimmer-duell") || menu.querySelector(".lw-zimmer-modi") || menu;
    }
    menu.classList.add("lw-zimmer-menu-fokus");
    try { ziel.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {
      try { ziel.scrollIntoView({ block: "nearest" }); } catch (e2) {}
    }
    if (ziel.focus) try { ziel.focus({ preventScroll: true }); } catch (e3) {}
    window.setTimeout(function () { menu.classList.remove("lw-zimmer-menu-fokus"); }, 1400);
    return true;
  }

  function baueZimmerMenu(idx) {
    var menu = document.createElement("section");
    menu.className = "lw-zimmer-menu";
    menu.id = "lw-zimmer-menu";
    menu.setAttribute("aria-label", "Fälle und Übungen in diesem Rechtsgebiet");
    fuelleFaelle(menu, idx, "kurz");

    var modi = document.createElement("div");
    modi.className = "lw-zimmer-modi";
    modi.tabIndex = -1;
    var sonder = (EINSPRUCH[idx] || []).slice();
    var hatBlitz = !!BLITZ_KAP[idx];
    if (sonder.length || hatBlitz) {
      var sh = document.createElement("h3");
      sh.textContent = sonder.length && hatBlitz ? "Einspruch! & Blitz-Check" : (sonder.length ? "Einspruch!" : "Blitz-Check");
      modi.appendChild(sh);
      fuelleSonder(modi, idx);
    }
    var geg = window.RQKanzlei && RQKanzlei.gegnerVonBereich(idx);
    var dh = document.createElement("h3");
    dh.textContent = "Gerichtsverhandlung";
    modi.appendChild(dh);
    var db = document.createElement("button");
    db.type = "button";
    db.className = "lw-akte sonder lw-zimmer-duell";
    var dstand = geg && geg.siege ? "Gewonnen" : "Noch offen";
    db.setAttribute("aria-label", "Gerichtsverhandlung" + (geg ? " gegen " + geg.name : "") + ", " + dstand);
    var dk = document.createElement("span");
    dk.className = "lw-akte-k";
    dk.textContent = "⚖️";
    var dt = document.createElement("span");
    dt.className = "lw-akte-t";
    dt.textContent = geg ? "Gegen " + geg.name : "Verhandlung starten";
    var ds = document.createElement("span");
    ds.className = "lw-akte-s";
    ds.textContent = dstand;
    db.appendChild(dk); db.appendChild(dt); db.appendChild(ds);
    db.addEventListener("click", function () {
      merkeGebaeude(idx);
      if (window.RQKanzlei) RQKanzlei.duellStartBereich(idx);
    });
    modi.appendChild(db);
    menu.appendChild(modi);
    return menu;
  }

  function zeichneGebaeude(idx) {
    var app = document.getElementById("app");
    if (!app) return;
    merkeGebaeude(idx);
    var B = bereiche[idx] || { name: "Kapitel" };
    var etappe = etappeVon(idx);
    var N = bereichNummern(idx);
    app.className = "app view-wide lw-innen-view";
    while (app.firstChild) app.removeChild(app.firstChild);

    var zurueck = document.createElement("button");
    zurueck.type = "button";
    zurueck.className = "lw-innen-zurueck";
    zurueck.textContent = "← Zurück zur Stadt";
    zurueck.addEventListener("click", zurStadt);
    app.appendChild(zurueck);

    var kopf = document.createElement("header");
    kopf.className = "lw-innen-kopf";
    var img = document.createElement("img");
    img.src = "bilder/lernweg/" + (BILDER[idx] || "staat") + ".webp";
    img.alt = "";
    img.className = "lw-innen-haus";
    var txt = document.createElement("div");
    txt.className = "lw-innen-titel";
    var et = document.createElement("p");
    et.className = "lw-innen-etappe";
    et.textContent = "Etappe " + etappe;
    var h = document.createElement("h1");
    h.textContent = B.name;
    var f = fortschrittGebaeude(idx);
    var prog = document.createElement("p");
    prog.className = "lw-innen-progtext";
    prog.textContent = f.d + " von " + f.n + " Aufgaben erledigt";
    var bar = document.createElement("div");
    bar.className = "lw-innen-bar";
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", String(f.n));
    bar.setAttribute("aria-valuenow", String(f.d));
    bar.setAttribute("aria-label", f.d + " von " + f.n + " Aufgaben erledigt");
    var fill = document.createElement("span");
    fill.style.width = (f.n ? Math.round(100 * f.d / f.n) : 0) + "%";
    bar.appendChild(fill);
    txt.appendChild(et);
    txt.appendChild(h);
    txt.appendChild(prog);
    txt.appendChild(bar);
    kopf.appendChild(img);
    kopf.appendChild(txt);
    var siegel = baueSiegelLeiste(idx, N.gross);
    if (siegel) kopf.appendChild(siegel);
    app.appendChild(kopf);

    var raum = document.createElement("div");
    raum.className = "lw-raum lw-szene-" + (RAEUME[idx] || "staat");
    var szene = document.createElement("img");
    szene.className = "lw-raum-bild";
    szene.src = "bilder/raeume/" + (RAEUME[idx] || "staat") + "_gebiet.webp";
    szene.alt = GEBIET_ALT[idx] || ("Rechtsgebiet " + B.name);
    raum.appendChild(szene);

    var kD = N.kurz.filter(function (x) { return window.RQQuest && RQQuest.erledigt(x); }).length;
    var gD = N.gross.filter(function (x) { return window.RQQuest && RQQuest.erledigt(x); }).length;
    var kurzFertig = N.kurz.length > 0 && kD >= N.kurz.length;
    var grossFertig = N.gross.length > 0 && gD >= N.gross.length;
    raum.appendChild(raumPin("faelle", "Kurzfälle", kD + " von " + N.kurz.length, "Kurzfälle, " + kD + " von " + N.kurz.length + " erledigt", function () {
      if (desktop960() && fokusZimmerMenu("kurz")) return;
      oeffneRaumSheet("Fälle", function (sheet) { fuelleFaelle(sheet, idx, "kurz"); });
    } , { done: kurzFertig }));
    if (N.gross.length > 0) {
      raum.appendChild(raumPin("gross", "Große Fälle", gD + " von " + N.gross.length, "Große Fälle, " + gD + " von " + N.gross.length + " erledigt", function () {
        if (desktop960() && fokusZimmerMenu("gross")) return;
        oeffneRaumSheet("Fälle", function (sheet) { fuelleFaelle(sheet, idx, "gross"); });
      } , { done: grossFertig }));
    }

    var sonder = (EINSPRUCH[idx] || []).slice();
    var hatBlitz = !!BLITZ_KAP[idx];
    if (sonder.length || hatBlitz) {
      var sonderLabel = sonder.length ? "Einspruch! & Blitz-Check" : "Blitz-Check";
      var sonderSub = sonder.length
        ? sonder.length + (sonder.length === 1 ? " Akte" : " Akten") + " · " + BLITZ_KAP[idx].length + (BLITZ_KAP[idx].length === 1 ? " Frage" : " Fragen")
        : BLITZ_KAP[idx].length + (BLITZ_KAP[idx].length === 1 ? " Frage" : " Fragen");
      var sonderFertig = sonder.every(function (id) { var inf = window.RQKanzlei && RQKanzlei.einspruchInfo(id); return !!(inf && inf.erledigt); }) && (!hatBlitz || !!(window.RQKanzlei && RQKanzlei.blitzKapitelErledigt(idx)));
      raum.appendChild(raumPin("sonder", sonderLabel, sonderSub, sonderLabel + ", " + sonderSub, function () {
        if (desktop960() && fokusZimmerMenu("modi")) return;
        oeffneRaumSheet(sonderLabel, function (sheet) { fuelleSonder(sheet, idx); });
      } , { done: sonderFertig }));
    }
    var geg = window.RQKanzlei && RQKanzlei.gegnerVonBereich(idx);
    raum.appendChild(raumPin("duell", "Gerichtsverhandlung", geg ? geg.name : "", "Gerichtsverhandlung" + (geg ? " gegen " + geg.name : ""), function () {
      if (desktop960() && fokusZimmerMenu("duell")) return;
      oeffneRaumSheet("Gerichtsverhandlung", function (sheet) { fuelleDuell(sheet, idx); });
    } , { done: !!(geg && geg.siege) }));
    stationenOrdnen(raum, idx);
    app.appendChild(baueZimmerMenu(idx));
    app.appendChild(raum);

    var fuss = document.createElement("button");
    fuss.type = "button";
    fuss.className = "lw-innen-zurueck unten";
    fuss.textContent = "← Zurück zur Stadt";
    fuss.addEventListener("click", zurStadt);
    app.appendChild(fuss);
    try { zurueck.focus({ preventScroll: true }); } catch (e) {}
  }


  function startBeobachten() {
    baueLernweg();
    syncVonServer();
    var app = document.getElementById("app");
    if (!app || !window.MutationObserver) return;
    var mo = new MutationObserver(function () {
      if (document.querySelector(".kz-start") && !document.querySelector(".lw-block")) baueLernweg();
      aktualisiereAvatar();
    });
    mo.observe(app, { childList: true, subtree: true });
    window.addEventListener("rq-sprache-geaendert", function () {
      /* Nur das Zimmer neu zeichnen. Ein geoeffneter Fall traegt ebenfalls lw-innen-view. */
      if (!document.querySelector(".lw-raum")) return;
      if (typeof window.RQ_GEBAEUDE === "number") zeichneGebaeude(window.RQ_GEBAEUDE);
    });
    window.addEventListener("rq-lizenz-geaendert", function () {
      var alt = document.querySelector(".lw-block");
      if (alt && !document.querySelector(".lw-raum")) {
        alt.remove();
        baueLernweg();
      }
      syncVonServer();
    });
    window.addEventListener("resize", function () {
      var wrap = document.querySelector(".lw-pfad-wrap");
      if (wrap) zeichnePfad(wrap);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startBeobachten);
  else startBeobachten();
})();
