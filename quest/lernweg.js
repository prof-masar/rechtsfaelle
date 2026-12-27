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
      li.appendChild(btn);
      liste.appendChild(li);
    });
    wrap.appendChild(liste);

    var zp = document.createElement("div");
    zp.className = "lw-zentrale-platz";
    var zb = document.createElement("button");
    zb.type = "button";
    zb.className = "lw-ort lw-zentrale";
    zb.setAttribute("aria-label", "Kanzlei-Zentrale: Alle Sonder-Modi (Story-Musterfälle, Blitz-Runde, Einspruch!, Gerichtsverhandlung). Öffnen.");
    var zImg = document.createElement("img");
    zImg.className = "lw-haus";
    zImg.src = "bilder/lernweg/zentrale.webp";
    zImg.alt = "";
    zImg.width = 148;
    zImg.height = 148;
    var zBadge = document.createElement("span");
    zBadge.className = "lw-zentrale-badge";
    zBadge.setAttribute("aria-hidden", "true");
    zBadge.textContent = "★";
    var zSchild = document.createElement("span");
    zSchild.className = "lw-schild";
    var zName = document.createElement("span");
    zName.className = "lw-name";
    zName.textContent = "Kanzlei-Zentrale";
    var zSub = document.createElement("span");
    zSub.className = "lw-status";
    zSub.textContent = "Alle Sonder-Modi";
    zSchild.appendChild(zName);
    zSchild.appendChild(zSub);
    zb.appendChild(zImg);
    zb.appendChild(zBadge);
    zb.appendChild(zSchild);
    zb.addEventListener("click", function () { betreteZentrale(); });
    zp.appendChild(zb);
    wrap.appendChild(zp);

    block.appendChild(wrap);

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

  function betreteZentrale() {
    zeichneZentrale();
    window.scrollTo(0, 0);
  }

  window.RQLernwegGebaeudeZurueck = function () {
    if (window.RQ_GEBAEUDE === "zentrale") {
      zeichneZentrale();
      window.scrollTo(0, 0);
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

  function raumPin(art, label, sub, aria, fn) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "lw-raum-pin lw-raum-" + art;
    b.setAttribute("aria-label", aria);
    var med = document.createElement("span");
    med.className = "lw-raum-med";
    med.setAttribute("aria-hidden", "true");
    var pill = document.createElement("span");
    pill.className = "lw-raum-pill";
    var st = document.createElement("strong");
    st.textContent = label;
    var su = document.createElement("span");
    su.textContent = sub;
    pill.appendChild(st);
    pill.appendChild(su);
    b.appendChild(med);
    b.appendChild(pill);
    b.addEventListener("click", fn);
    return b;
  }

  function kennungVon(fall) {
    if (fall.kennung) return fall.kennung;
    var mF = /^recht-fall(\d+)-/.exec(fall.id || "");
    return mF ? "F" + mF[1] : (fall.muster ? "M" : "Fall");
  }

  function fuelleFaelle(sheet, idx) {
    kapitelFaelle(idx).forEach(function (T) {
      var det = document.createElement("details");
      det.className = "lw-raum-thema";
      var themaZu = !!(window.RQQuest && RQQuest.themaGesperrt && T.thema && RQQuest.themaGesperrt(T.thema));
      if (!themaZu && window.RQQuest && RQQuest.gesperrt && T.faelle.length) {
        themaZu = T.faelle.every(function (f) { return RQQuest.gesperrt(f); });
      }
      if (themaZu) det.classList.add("lw-thema-zu");
      var sum = document.createElement("summary");
      sum.textContent = T.name + " · " + T.faelle.length + " Fälle";
      if (themaZu) {
        var zm = document.createElement("span");
        zm.className = "lw-thema-zu-marke";
        zm.textContent = "🔒 Gesperrt";
        sum.appendChild(zm);
      }
      det.appendChild(sum);
      T.faelle.forEach(function (fall) {
        var done = window.RQQuest && RQQuest.erledigt(fall);
        var zu = !!(window.RQQuest && RQQuest.gesperrt && RQQuest.gesperrt(fall));
        var b = document.createElement("button");
        b.type = "button";
        b.className = "lw-akte" + (done ? " erledigt" : "") + (zu ? " lw-akte-zu" : "");
        var kenn = kennungVon(fall);
        var stand = done ? "Erledigt" : (zu ? "Gesperrt" : "Offen");
        b.setAttribute("aria-label", kenn + " " + fall.titel + ", " + stand);
        var k = document.createElement("span");
        k.className = "lw-akte-k";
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
        det.appendChild(b);
      });
      sheet.appendChild(det);
    });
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

  function zeichneGebaeude(idx) {
    var app = document.getElementById("app");
    if (!app) return;
    merkeGebaeude(idx);
    var B = bereiche[idx] || { name: "Kapitel" };
    var etappe = etappeVon(idx);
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
    app.appendChild(kopf);

    var raum = document.createElement("div");
    raum.className = "lw-raum lw-szene-" + (RAEUME[idx] || "staat");
    var szene = document.createElement("img");
    szene.className = "lw-raum-bild";
    szene.src = "bilder/raeume/" + (RAEUME[idx] || "staat") + ".webp";
    szene.alt = "Innenraum: " + B.name;
    raum.appendChild(szene);

    var fallN = 0, fallD = 0;
    kapitelFaelle(idx).forEach(function (T) {
      T.faelle.forEach(function (f) { fallN++; if (window.RQQuest && RQQuest.erledigt(f)) fallD++; });
    });
    raum.appendChild(raumPin("faelle", "Fälle", fallD + " von " + fallN, "Fälle, " + fallD + " von " + fallN + " erledigt", function () {
      oeffneRaumSheet("Fälle", function (sheet) { fuelleFaelle(sheet, idx); });
    }));

    var sonder = (EINSPRUCH[idx] || []).slice();
    var hatBlitz = !!BLITZ_KAP[idx];
    if (sonder.length || hatBlitz) {
      var sonderLabel = sonder.length ? "Einspruch! & Blitz-Check" : "Blitz-Check";
      var sonderSub = sonder.length
        ? sonder.length + (sonder.length === 1 ? " Akte" : " Akten") + " · " + BLITZ_KAP[idx].length + (BLITZ_KAP[idx].length === 1 ? " Frage" : " Fragen")
        : BLITZ_KAP[idx].length + (BLITZ_KAP[idx].length === 1 ? " Frage" : " Fragen");
      raum.appendChild(raumPin("sonder", sonderLabel, sonderSub, sonderLabel + ", " + sonderSub, function () {
        oeffneRaumSheet(sonderLabel, function (sheet) { fuelleSonder(sheet, idx); });
      }));
    }
    var geg = window.RQKanzlei && RQKanzlei.gegnerVonBereich(idx);
    raum.appendChild(raumPin("duell", "Gerichtsverhandlung", geg ? geg.name : "", "Gerichtsverhandlung" + (geg ? " gegen " + geg.name : ""), function () {
      oeffneRaumSheet("Gerichtsverhandlung", function (sheet) { fuelleDuell(sheet, idx); });
    }));
    app.appendChild(raum);

    var fuss = document.createElement("button");
    fuss.type = "button";
    fuss.className = "lw-innen-zurueck unten";
    fuss.textContent = "← Zurück zur Stadt";
    fuss.addEventListener("click", zurStadt);
    app.appendChild(fuss);
    try { zurueck.focus({ preventScroll: true }); } catch (e) {}
  }


  function zeichneZentrale() {
    var app = document.getElementById("app");
    if (!app) return;
    merkeGebaeude("zentrale");
    app.className = "app view-wide lw-innen-view";
    while (app.firstChild) app.removeChild(app.firstChild);

    var zurueck = document.createElement("button");
    zurueck.type = "button";
    zurueck.className = "lw-innen-zurueck";
    zurueck.textContent = "← Zurück zur Stadt";
    zurueck.addEventListener("click", zurStadt);
    app.appendChild(zurueck);

    var st = (window.RQKanzlei && RQKanzlei.zentraleStand) ? RQKanzlei.zentraleStand() : {
      musterDone: 0, musterTotal: 3, blitzBest: 0, blitzTotal: 14, einspruchDone: 0, einspruchTotal: 6, siege: 0, gegnerTotal: 7
    };
    var gesD = st.musterDone + st.einspruchDone + (st.blitzBest > 0 ? 1 : 0);
    var gesN = st.musterTotal + st.einspruchTotal + 1;

    var kopf = document.createElement("header");
    kopf.className = "lw-innen-kopf";
    var img = document.createElement("img");
    img.src = "bilder/lernweg/zentrale.webp";
    img.alt = "";
    img.className = "lw-innen-haus";
    var txt = document.createElement("div");
    txt.className = "lw-innen-titel";
    var et = document.createElement("p");
    et.className = "lw-innen-etappe";
    et.textContent = "Alle Sonder-Modi";
    var h = document.createElement("h1");
    h.textContent = "Kanzlei-Zentrale";
    var prog = document.createElement("p");
    prog.className = "lw-innen-progtext";
    prog.textContent = st.musterDone + " Musterfälle · " + st.einspruchDone + " Akten · " + (st.siege ? (st.siege === 1 ? "1 Sieg" : st.siege + " Siege") : st.gegnerTotal + " Gegner");
    var bar = document.createElement("div");
    bar.className = "lw-innen-bar";
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", String(gesN));
    bar.setAttribute("aria-valuenow", String(gesD));
    bar.setAttribute("aria-label", gesD + " von " + gesN + " Sonder-Aufgaben erledigt");
    var fill = document.createElement("span");
    fill.style.width = (gesN ? Math.round(100 * gesD / gesN) : 0) + "%";
    bar.appendChild(fill);
    txt.appendChild(et);
    txt.appendChild(h);
    txt.appendChild(prog);
    txt.appendChild(bar);
    kopf.appendChild(img);
    kopf.appendChild(txt);
    app.appendChild(kopf);

    var raum = document.createElement("div");
    raum.className = "lw-raum lw-szene-zentrale";
    var szene = document.createElement("img");
    szene.className = "lw-raum-bild";
    szene.src = "bilder/raeume/zentrale.webp";
    szene.alt = "Innenraum: Kanzlei-Zentrale";
    raum.appendChild(szene);

    var musterSub = st.musterDone + " von " + st.musterTotal + " gelöst";
    raum.appendChild(raumPin("muster", "Story-Musterfälle", musterSub, "Story-Musterfälle, " + musterSub, function () {
      merkeGebaeude("zentrale");
      if (window.RQKanzlei) RQKanzlei.musterWahl();
    }));

    var blitzSub = st.blitzBest ? "Bestwert: " + st.blitzBest + "/" + st.blitzTotal + " · Mix" : st.blitzTotal + " Fälle · Mix";
    raum.appendChild(raumPin("blitz", "Blitz-Runde", blitzSub, "Blitz-Runde, " + blitzSub, function () {
      merkeGebaeude("zentrale");
      if (window.RQKanzlei) RQKanzlei.blitzMixStart();
    }));

    var einspruchSub = st.einspruchDone + " von " + st.einspruchTotal + " gelöst";
    raum.appendChild(raumPin("einspruch", "Einspruch!", einspruchSub, "Einspruch!, " + einspruchSub, function () {
      merkeGebaeude("zentrale");
      if (window.RQKanzlei) RQKanzlei.einspruchWahl();
    }));

    var duellSub = st.siege ? (st.siege === 1 ? "1 Sieg" : st.siege + " Siege") : st.gegnerTotal + " Gegner";
    raum.appendChild(raumPin("duell", "Gerichtsverhandlung", duellSub, "Gerichtsverhandlung, " + duellSub, function () {
      merkeGebaeude("zentrale");
      if (window.RQKanzlei) RQKanzlei.duellWahl();
    }));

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
      if (window.RQ_GEBAEUDE === "zentrale") zeichneZentrale();
      else if (window.RQ_GEBAEUDE != null) zeichneGebaeude(window.RQ_GEBAEUDE);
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
