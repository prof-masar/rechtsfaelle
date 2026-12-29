/* =====================================================================
   Barrierefreiheit für die Recht Quest (Kanzlei-Vorschau) – nach dem Muster des Buchungstrainers.
   Eingebunden von index.html, lehrerversion.html, beamer.html, loesungen.html und barrierefreiheit.html.
   - immer an: Sprunglink, sichtbarer Fokus, Fokus bleibt nach dem Neuzeichnen erhalten,
     Fokusfalle in Fenstern, Escape schließt Fenster mit Fokus-Rückkehr, Rückmeldungen über aria-live
   - Schalter „Barrierefreiheit“ (standardmäßig aus, nur lokal gespeichert unter „rq-barrierefreiheit“):
     größere Schrift, hoher Kontrast, weniger Bewegung
   Keine Cookies, kein Tracking. Alle Pfade relativ.
   ===================================================================== */
(function () {
  "use strict";
  var KEY = "rq-barrierefreiheit";
  var TEILE = [
    ["schrift", "Größere Schrift", "Texte und Knöpfe werden etwa ein Fünftel größer."],
    ["kontrast", "Hoher Kontrast", "Schwarze Schrift, kräftige Rahmen, unterstrichene Links."],
    ["bewegung", "Weniger Bewegung", "Keine Animationen, kein Konfetti, kein weiches Scrollen."]
  ];
  var root = document.documentElement;
  var ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="6.6" r="1.6" fill="currentColor"/><path d="M6.8 9.4c1.7.5 3.4.8 5.2.8s3.5-.3 5.2-.8M12 10.2v3.6M12 13.8l-2.4 4.6M12 13.8l2.4 4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function laden() {
    var s = { an: false, schrift: true, kontrast: true, bewegung: true };
    try { var x = JSON.parse(localStorage.getItem(KEY) || "null"); if (x && typeof x === "object") for (var k in s) if (typeof x[k] === "boolean") s[k] = x[k]; } catch (e) { }
    return s;
  }
  var E = laden();
  function speichern() { try { localStorage.setItem(KEY, JSON.stringify(E)); } catch (e) { } }
  function aktiv(teil) { return !!(E.an && E[teil]); }
  function anwenden() {
    root.classList.toggle("bf-an", !!E.an);
    root.classList.toggle("bf-gross", aktiv("schrift"));
    root.classList.toggle("bf-kontrast", aktiv("kontrast"));
    root.classList.toggle("bf-ruhig", aktiv("bewegung"));
    document.querySelectorAll(".bf-knopf").forEach(function (b) {
      b.setAttribute("aria-label", "Barrierefreiheit");
    b.setAttribute("title", "Barrierefreiheit");
      b.classList.toggle("an", !!E.an);
    });
  }
  anwenden();

  /* ---------- weniger Bewegung: auch Animationen und weiches Scrollen in JavaScript ---------- */
  var mmOrig = window.matchMedia ? window.matchMedia.bind(window) : null;
  if (mmOrig) {
    window.matchMedia = function (q) {
      if (aktiv("bewegung") && /prefers-reduced-motion\s*:\s*reduce/.test(String(q))) {
        var echt = mmOrig(q);
        return { matches: true, media: String(q), onchange: null, addListener: function () { }, removeListener: function () { }, addEventListener: function () { }, removeEventListener: function () { }, dispatchEvent: function () { return false; }, _echt: echt };
      }
      return mmOrig(q);
    };
  }
  function ruhig() { return aktiv("bewegung") || (mmOrig && mmOrig("(prefers-reduced-motion: reduce)").matches); }
  var sivOrig = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (o) {
    if (o && typeof o === "object" && ruhig()) { var n = {}; for (var k in o) n[k] = o[k]; n.behavior = "auto"; return sivOrig.call(this, n); }
    return sivOrig.apply(this, arguments);
  };
  var stOrig = window.scrollTo;
  window.scrollTo = function (a) {
    if (a && typeof a === "object" && ruhig()) { var n = {}; for (var k in a) n[k] = a[k]; n.behavior = "auto"; return stOrig.call(window, n); }
    return stOrig.apply(window, arguments);
  };

  /* ---------- Live-Regionen ---------- */
  var live = document.createElement("div");
  live.id = "bf-live"; live.className = "bf-sr"; live.setAttribute("aria-live", "polite"); live.setAttribute("aria-atomic", "true");
  document.body.appendChild(live);
  var sagTimer = 0, zuletzt = "";
  function sagen(text) {
    text = String(text || "").replace(/\s+/g, " ").trim();
    if (!text) return;
    if (text.length > 420) text = text.slice(0, 417).replace(/\s+\S*$/, "") + " …";
    live.textContent = "";
    clearTimeout(sagTimer);
    sagTimer = setTimeout(function () { live.textContent = text; }, 60);
  }

  function sichtbar(el) {
    if (!el || !el.isConnected) return false;
    var cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    return el.getClientRects().length > 0;
  }
  var FOKUSIERBAR = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  function fokusListe(c) {
    return Array.prototype.filter.call(c.querySelectorAll(FOKUSIERBAR), function (el) { return sichtbar(el) && el.getAttribute("aria-hidden") !== "true"; });
  }
  function fokusSetzen(el) { try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { } } }
  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, "\\$&"); }
  function haupt() { return document.getElementById("app") || document.getElementById("lv") || document.querySelector("main"); }
  function inhaltsAnfang() {
    var app = haupt();
    if (!app) return null;
    var h = app.querySelector("h1, h2, h3");
    var ziel = h && sichtbar(h) ? h : app;
    if (!ziel.hasAttribute("tabindex")) ziel.setAttribute("tabindex", "-1");
    return ziel;
  }

  /* ---------- Fokus nach dem Neuzeichnen erhalten ---------- */
  var letzteKennung = null, letztesEl = null, letzteAktion = 0, letzteArt = "";
  function kennung(el) {
    if (!el || el === document.body || !el.closest) return null;
    if (el.closest("#bf-dlg")) return null;
    if (el.id && !/^bf-/.test(el.id)) return { sel: "#" + cssEsc(el.id), text: null };
    var teile = [];
    Array.prototype.forEach.call(el.attributes, function (a) { if (/^data-/.test(a.name)) teile.push("[" + a.name + '="' + cssEsc(a.value) + '"]'); });
    if (teile.length) return { sel: el.tagName.toLowerCase() + teile.join(""), text: null };
    var cls = (el.className && typeof el.className === "string") ? el.className.trim().split(/\s+/).filter(function (c) { return !/^(an|aktiv|right|wrong|cur|sel|on|ok|nok)$/.test(c); }).slice(0, 2) : [];
    return { sel: el.tagName.toLowerCase() + cls.map(function (c) { return "." + cssEsc(c); }).join(""), text: (el.textContent || "").trim().slice(0, 60) };
  }
  function finde(k) {
    if (!k) return null;
    var kand;
    try { kand = Array.prototype.filter.call(document.querySelectorAll(k.sel), function (e) { return sichtbar(e) && !e.disabled; }); } catch (e) { return null; }
    if (k.text != null) kand = kand.filter(function (e) { return (e.textContent || "").trim().slice(0, 60) === k.text; });
    return kand[0] || null;
  }
  function offenerDialog() {
    var bf = document.getElementById("bf-dlg"); if (bf && !bf.hidden) return bf.querySelector(".bf-dlg-box");
    var alle = document.querySelectorAll('[aria-modal="true"], [role="dialog"], [role="alertdialog"]');
    for (var i = alle.length - 1; i >= 0; i--) { if (sichtbar(alle[i]) && alle[i].id !== "kz-tour-overlay") return alle[i]; }
    return null;
  }
  function fokusRetten() {
    var a = document.activeElement;
    if (a && a !== document.body && a.isConnected && sichtbar(a)) return;
    if (letztesEl && letztesEl.isConnected && sichtbar(letztesEl)) return;
    if (Date.now() - letzteAktion > 2500) return;
    if (letzteArt !== "keydown") return;
    var dlg = offenerDialog();
    if (dlg) { var f = fokusListe(dlg)[0]; if (f) fokusSetzen(f); return; }
    var ziel = finde(letzteKennung) || inhaltsAnfang();
    if (ziel) fokusSetzen(ziel);
  }
  document.addEventListener("focusin", function (ev) { letztesEl = ev.target; var k = kennung(ev.target); if (k) letzteKennung = k; }, true);
  ["keydown", "pointerdown"].forEach(function (t) { document.addEventListener(t, function (ev) { if (t === "keydown" && /^(Shift|Control|Alt|Meta)$/.test(ev.key)) return; letzteAktion = Date.now(); letzteArt = t; }, true); });
  document.addEventListener("click", function (ev) { letzteAktion = Date.now(); if (ev.detail === 0) letzteArt = "keydown"; }, true);

  /* ---------- Fokusfalle ---------- */
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Tab") return;
    var d = offenerDialog(); if (!d) return;
    var l = fokusListe(d); if (!l.length) { ev.preventDefault(); return; }
    var i = l.indexOf(document.activeElement);
    if (ev.shiftKey && i <= 0) { ev.preventDefault(); fokusSetzen(l[l.length - 1]); }
    else if (!ev.shiftKey && (i === -1 || i === l.length - 1)) { ev.preventDefault(); fokusSetzen(l[0]); }
  }, true);

  /* ---------- Escape: Tour und eigene Fenster schließen, Fokus zurück ---------- */
  var tourVon = null;
  document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest(".kz-tour-pille") : null;
    if (t) tourVon = t;
  }, true);
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") return;
    var d = document.getElementById("bf-dlg");
    if (d && !d.hidden) { ev.preventDefault(); ev.stopPropagation(); dialogSchliessen(); return; }
    var tour = document.getElementById("kz-tour-overlay");
    if (tour) {
      ev.preventDefault();
      var zu = Array.prototype.filter.call(tour.querySelectorAll("button"), function (b) { return /Beenden/.test(b.textContent); })[0];
      if (zu) zu.click(); else tour.remove();
      Array.prototype.forEach.call(document.querySelectorAll(".kz-tour-ziel"), function (n) { n.classList.remove("kz-tour-ziel"); });
      var z = tourVon && tourVon.isConnected ? tourVon : document.querySelector(".kz-tour-pille");
      if (z) fokusSetzen(z);
    }
  });

  /* ---------- Knopf, Fußzeile, Sprunglink ---------- */
  function knopf() {
    var b = document.createElement("button");
    b.type = "button"; b.className = "bf-knopf bf-im-kopf" + (E.an ? " an" : "");
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", "Barrierefreiheit");
    b.setAttribute("title", "Barrierefreiheit");
    b.innerHTML = ICON + '<span class="bf-knopf-txt">Barrierefreiheit</span>';
    b.onclick = function () { dialogOeffnen(b); };
    return b;
  }
  function sprunglink() {
    var vorhanden = document.querySelector(".bf-skip");
    if (vorhanden) {
      if (document.body.firstElementChild !== vorhanden) document.body.insertBefore(vorhanden, document.body.firstChild);
      return;
    }
    var m = haupt(); if (!m) return;
    if (!m.id) m.id = "bf-inhalt";
    var a = document.createElement("a");
    a.className = "bf-skip"; a.href = "#" + m.id; a.textContent = "Zum Inhalt springen";
    a.addEventListener("click", function (ev) { ev.preventDefault(); if (!m.hasAttribute("tabindex")) m.setAttribute("tabindex", "-1"); fokusSetzen(m); m.scrollIntoView(); });
    document.body.insertBefore(a, document.body.firstChild);
  }
  function fussLinks() {
    if (document.body.classList.contains("bf-erklaerung")) return;
    var f = document.querySelector("footer.bf-fuss");
    if (!f) {
      f = document.createElement("footer"); f.className = "bf-fuss";
      document.body.appendChild(f);
    }
    if (f.querySelector(".bf-rlinks")) return;
    var n = document.createElement("nav"); n.className = "bf-rlinks"; n.setAttribute("aria-label", "Barrierefreiheit und Rechtliches");
    var a1 = document.createElement("a"); a1.href = "barrierefreiheit.html"; a1.textContent = "Barrierefreiheit";
    var a2 = document.createElement("a"); a2.href = "mailto:kontakt@profmasar.at?subject=" + encodeURIComponent("Barrierefreiheit Recht Quest"); a2.textContent = "Barriere melden: kontakt@profmasar.at";
    n.appendChild(a1); n.appendChild(document.createTextNode(" · ")); n.appendChild(a2);
    var a3 = document.createElement("a"); a3.href = "datenschutz.html"; a3.textContent = "Datenschutz";
    var a4 = document.createElement("a"); a4.href = "impressum.html"; a4.textContent = "Impressum";
    n.appendChild(document.createTextNode(" · ")); n.appendChild(a3);
    n.appendChild(document.createTextNode(" · ")); n.appendChild(a4);
    f.appendChild(n);
  }
  function verbessern() {
    var app = haupt();
    if (app && !app.hasAttribute("tabindex")) app.setAttribute("tabindex", "-1");
    sprunglink();
    /* Knopf rechts in die Kopfzeile, nicht in eine eigene Zeile */
    var ziel = document.querySelector("header.lv-kopf .lv-kopf-in")
      || document.querySelector("header.lk-kopf .lk-kopf-in")
      || document.querySelector("header.bm-kopf")
      || document.querySelector("header.top")
      || document.querySelector(".kz-kopf")
      || document.querySelector("header.lz-kopf")
      || document.querySelector(".lw-innen-kopf");
    if (ziel) {
      var vorhanden = document.querySelector(".bf-knopf");
      if (!vorhanden) ziel.appendChild(knopf());
      else if (vorhanden.parentElement !== ziel) ziel.appendChild(vorhanden);
    }
    /* Alte „Aa · Ansicht“-Knöpfe aus der Kanzlei-Vorschau gibt es nicht mehr; falls doch, entfernen */
    document.querySelectorAll(".kz-bf-pille, .kz-bf-mini").forEach(function (b) { b.remove(); });
    /* Duell-Leiste als Status */
    document.querySelectorAll(".kz-duell:not([role])").forEach(function (d) { d.setAttribute("role", "status"); d.setAttribute("aria-live", "polite"); });
    fussLinks();
  }

  /* ---------- Dialog ---------- */
  var dlgVon = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function dialogHtml() {
    var teile = TEILE.map(function (t) {
      return '<label class="bf-teil"><input type="checkbox" data-bf-teil="' + t[0] + '"' + (E[t[0]] ? " checked" : "") + '><span><b>' + t[1] + '</b><span class="bf-hilfe">' + t[2] + '</span></span></label>';
    }).join("");
    return '<div class="bf-dlg-box" role="dialog" aria-modal="true" aria-labelledby="bf-dlg-titel" aria-describedby="bf-dlg-text">' +
      '<div class="bf-dlg-kopf"><h2 id="bf-dlg-titel">Barrierefreiheit</h2><button type="button" class="bf-zu" id="bf-zu" aria-label="Fenster schließen">Schließen ✕</button></div>' +
      '<p id="bf-dlg-text" class="bf-hilfe">Tastatur, Screenreader, starke Kontraste und Zoom bis 200 % funktionieren immer. Mit dem Schalter kommen dazu:</p>' +
      '<button type="button" class="bf-schalter" id="bf-schalter" role="switch" aria-checked="' + (E.an ? "true" : "false") + '"><span class="bf-schalter-txt">Barrierefreiheit</span><span class="bf-bahn" aria-hidden="true"><span class="bf-punkt"></span></span><span class="bf-zustand" aria-hidden="true">' + (E.an ? "an" : "aus") + '</span></button>' +
      '<fieldset class="bf-teile" id="bf-teile"' + (E.an ? "" : " hidden") + '><legend>Das ist eingeschaltet</legend>' + teile + '</fieldset>' +
      '<p class="bf-hilfe">Die Einstellung bleibt nur auf diesem Gerät gespeichert. Es wird nichts übertragen.</p>' +
      '<details class="bf-tasten"><summary>Bedienung mit der Tastatur</summary><ul>' +
      '<li><kbd>Tab</kbd> und <kbd>Umschalt</kbd> + <kbd>Tab</kbd>: zum nächsten bzw. vorigen Element</li>' +
      '<li><kbd>Enter</kbd> oder <kbd>Leertaste</kbd>: Knopf, Karte oder Stelle im Dokument auslösen</li>' +
      '<li><kbd>Esc</kbd>: Fenster, Glossar, Paragraph oder Tour schließen</li>' +
      '<li>Zoomen mit <kbd>Strg</kbd> + <kbd>+</kbd> bis 200 %, am Handy mit zwei Fingern</li></ul></details>' +
      '<nav class="bf-dlg-links" aria-label="Barrierefreiheit und Rechtliches">' +
      '<a href="barrierefreiheit.html">Erklärung zur Barrierefreiheit</a>' +
      '<a href="mailto:kontakt@profmasar.at?subject=' + encodeURIComponent("Barrierefreiheit Recht Quest") + '">Barriere melden: kontakt@profmasar.at</a></nav>' +
      '<div class="bf-dlg-fuss"><button type="button" class="btn primary bf-fertig" id="bf-fertig">Fertig</button></div></div>';
  }
  function dialogOeffnen(von) {
    var d = document.getElementById("bf-dlg");
    if (!d) { d = document.createElement("div"); d.id = "bf-dlg"; d.className = "bf-dlg"; document.body.appendChild(d); }
    dlgVon = von && von.nodeType === 1 ? kennung(von) : letzteKennung;
    if (von && von.nodeType === 1 && von.classList.contains("bf-knopf") && !von.id) { von.id = "bf-knopf-" + Math.random().toString(36).slice(2, 7); dlgVon = { sel: "#" + von.id, text: null }; }
    d.innerHTML = dialogHtml(); d.hidden = false;
    document.body.classList.add("bf-dlg-offen");
    d.onclick = function (ev) { if (ev.target === d) dialogSchliessen(); };
    d.querySelector("#bf-zu").onclick = dialogSchliessen;
    d.querySelector("#bf-fertig").onclick = dialogSchliessen;
    var sw = d.querySelector("#bf-schalter");
    sw.onclick = function () {
      E.an = !E.an; speichern(); anwenden();
      sw.setAttribute("aria-checked", E.an ? "true" : "false");
      sw.querySelector(".bf-zustand").textContent = E.an ? "an" : "aus";
      d.querySelector("#bf-teile").hidden = !E.an;
      sagen("Barrierefreiheit " + (E.an ? "eingeschaltet" : "ausgeschaltet") + ".");
    };
    d.querySelectorAll("[data-bf-teil]").forEach(function (c) {
      c.onchange = function () { E[c.dataset.bfTeil] = c.checked; speichern(); anwenden(); sagen(c.parentNode.querySelector("b").textContent + (c.checked ? " eingeschaltet." : " ausgeschaltet.")); };
    });
    fokusSetzen(sw);
  }
  function dialogSchliessen() {
    var d = document.getElementById("bf-dlg"); if (!d || d.hidden) return;
    d.hidden = true; d.innerHTML = ""; document.body.classList.remove("bf-dlg-offen");
    var z = finde(dlgVon);
    if (!z) { var ks = Array.prototype.filter.call(document.querySelectorAll(".bf-knopf"), sichtbar); z = ks[0]; }
    if (z && sichtbar(z)) fokusSetzen(z); else { var a = inhaltsAnfang(); if (a) fokusSetzen(a); }
  }
  window.BF = { oeffnen: dialogOeffnen, schliessen: dialogSchliessen, einstellungen: function () { return JSON.parse(JSON.stringify(E)); }, sagen: sagen };

  /* ---------- Beobachter ---------- */
  var rafGeplant = false;
  function planen() { if (rafGeplant) return; rafGeplant = true; requestAnimationFrame(function () { rafGeplant = false; verbessern(); }); }
  new MutationObserver(function (muts) {
    var knoten = [];
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.target && m.target.closest && m.target.closest("#bf-live")) continue;
      knoten.push(m.target);
      for (var j = 0; j < m.addedNodes.length; j++) knoten.push(m.addedNodes[j]);
    }
    if (!knoten.length) return;
    fokusRetten();
    planen();
  }).observe(document.body, { childList: true, subtree: true });
  verbessern();
})();
