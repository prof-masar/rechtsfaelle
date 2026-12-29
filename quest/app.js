/* Rechts-Quest – lokale Text-App (Fälle 1–14). Keine Netzwerkzugriffe, kein Tracking. */
(function () {
  "use strict";

  var faelle = (Array.isArray(window.FAELLE) ? window.FAELLE : []).filter(function (f) {
    return f && f.id && Array.isArray(f.schritte) && f.schritte.length && f.typ !== "ergaenzungskarte";
  });
  var bausteine = (Array.isArray(window.BAUSTEINE) ? window.BAUSTEINE : []).filter(function (f) {
    return f && f.id && f.typ === "ergaenzungskarte" && Array.isArray(f.schritte) && f.schritte.length;
  });
  var kurzThemen = Array.isArray(window.KURZ_THEMEN) ? window.KURZ_THEMEN : [];
  /* Gliederung Bereiche → Themen → Fälle (gliederung.js). Entfallene Kurzfälle (Dubletten der Musterfälle) werden nicht angezeigt;
     ihr gespeicherter Fortschritt bleibt in localStorage unverändert und zählt weiter zu den XP. */
  var GLIEDERUNG = window.RQ_GLIEDERUNG && Array.isArray(window.RQ_GLIEDERUNG.bereiche) ? window.RQ_GLIEDERUNG : { entfallen: [], bereiche: [] };
  var ENTFALLEN = Array.isArray(GLIEDERUNG.entfallen) ? GLIEDERUNG.entfallen : [];
  var kurzfaelle = (Array.isArray(window.KURZFAELLE) ? window.KURZFAELLE : []).filter(function (f) {
    return f && f.id && f.typ === "kurzfall" && Array.isArray(f.schritte) && f.schritte.length && ENTFALLEN.indexOf(f.kennung) === -1;
  });
  var musterfaelle = (Array.isArray(window.MUSTERFAELLE) ? window.MUSTERFAELLE : []).filter(function (f) {
    return f && f.id && f.typ === "kurzfall" && Array.isArray(f.schritte) && f.schritte.length;
  });
  var q = null;
  var app = document.getElementById("app");

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k === "style") n.setAttribute("style", v);
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    });
    (children || []).forEach(function (c) {
      if (c === null || c === undefined) return;
      n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function setAppView() {
    stopFloatWatch();
    closeGloss(true);
    app.classList.remove("view-urteil", "view-ergebnis", "view-step", "has-step-actions", "view-abschluss", "view-wide", "view-thema", "lw-innen-view");
    for (var i = 0; i < arguments.length; i++) {
      if (arguments[i]) app.classList.add(arguments[i]);
    }
  }
  var floatCleanup = null;
  function stopFloatWatch() {
    if (floatCleanup) { floatCleanup(); floatCleanup = null; }
  }
  function isPhoneStep() {
    try { return window.matchMedia && window.matchMedia("(max-width: 699px)").matches; } catch (e) { return false; }
  }
  function isAtPageBottom() {
    var root = document.documentElement;
    var viewH = window.innerHeight || root.clientHeight;
    var remaining = root.scrollHeight - (window.pageYOffset || window.scrollY || 0) - viewH;
    return remaining <= 12;
  }
  function watchNextFloat(btn) {
    stopFloatWatch();
    function update() {
      if (!btn) return;
      if (btn.hidden || !isPhoneStep() || !isAtPageBottom()) btn.classList.remove("is-at-bottom");
      else btn.classList.add("is-at-bottom");
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    var vv = window.visualViewport;
    if (vv) {
      vv.addEventListener("resize", update);
      vv.addEventListener("scroll", update);
    }
    update();
    requestAnimationFrame(function () { requestAnimationFrame(update); });
    floatCleanup = function () {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      if (vv) {
        vv.removeEventListener("resize", update);
        vv.removeEventListener("scroll", update);
      }
      if (btn) btn.classList.remove("is-at-bottom");
    };
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function formatDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? (Number(m[3]) + "." + Number(m[2]) + "." + m[1]) : String(iso || "");
  }
  function stepXpList(quest) {
    var total = Math.max(0, Math.round(Number(quest.belohnung && quest.belohnung.xp) || 0));
    var n = quest.schritte.length, base = Math.floor(total / n), rest = total - base * n, out = [];
    for (var i = 0; i < n; i++) out.push(base + (i < rest ? 1 : 0));
    return out;
  }
  function stepGain(stepXp, tries) { return tries <= 1 ? stepXp : Math.floor(stepXp / 2); }
  function focusTop() {
    try { app.focus({ preventScroll: true }); } catch (e) { app.focus(); }
    window.scrollTo(0, 0);
  }
  function overflowPx() {
    return document.documentElement.scrollHeight - document.documentElement.clientHeight;
  }

  /* ---------- Glossar (optional, window.GLOSSAR aus glossar.js) ----------
     Eintrag: { begriff: "Verordnung", varianten: ["Verordnungen"], erklaerung: "…" }
     Markiert wird nur in Feedback-, Erklärungs- und Abschlusstexten, nie in Antwortbuttons.
     Ganze Wörter, ohne Groß-/Kleinschreibung, längste Variante zuerst, je Text nur das erste Vorkommen je Begriff.
     Ohne glossar.js oder bei leerer Liste: kein Effekt. Kein Netzwerk, kein Tracking. */
  var glossIndex = null;
  var glossRe = null;
  function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function buildGlossar() {
    if (glossIndex) return;
    glossIndex = { map: {}, entries: [] };
    try {
      var list = Array.isArray(window.GLOSSAR) ? window.GLOSSAR : [];
      var forms = [];
      list.forEach(function (e, ei) {
        if (!e || typeof e.begriff !== "string" || !e.begriff.trim() || typeof e.erklaerung !== "string" || !e.erklaerung.trim()) return;
        var idx = glossIndex.entries.length;
        glossIndex.entries.push({
          begriff: e.begriff.trim(),
          erklaerung: e.erklaerung.trim(),
          ausser: Array.isArray(e.ausser_klassen) ? e.ausser_klassen : [],
          nurKlassen: Array.isArray(e.nur_klassen) ? e.nur_klassen : [],
          nurFaelle: Array.isArray(e.nur_faelle) ? e.nur_faelle : []
        });
        var vs = [e.begriff].concat(Array.isArray(e.varianten) ? e.varianten : []);
        vs.forEach(function (v) {
          if (typeof v !== "string" || !v.trim()) return;
          var form = v.trim();
          /* Zusammensetzungen mit „UN-“ nicht als ein Wort markieren: UN und der zweite Teil bleiben getrennt anklickbar. */
          if (/^UN-/.test(form)) form = form.slice(3);
          if (!form) return;
          var k = form.toLowerCase();
          if (glossIndex.map[k] === undefined) { glossIndex.map[k] = []; forms.push(form); }
          if (glossIndex.map[k].indexOf(idx) < 0) glossIndex.map[k].push(idx);
        });
      });
      if (forms.length) {
        forms.sort(function (a, b) { return b.length - a.length; });
        /* Varianten, die auf Bindestrich enden (z. B. „Akkord-“): Bindestrich gehört zum Treffer, keine Wortgrenze danach. */
        glossRe = new RegExp("(^|[^\\p{L}\\p{N}])(" + forms.map(function (f) {
          return /-$/.test(f) ? esc(f) : (esc(f) + "(?![\\p{L}\\p{N}])");
        }).join("|") + ")", "giu");
      }
    } catch (err) { glossIndex = { map: {}, entries: [] }; glossRe = null; }
  }
  /* ---------- Paragraphen-Popup (Vorschau) ----------
     Zitate wie „§ 879 Abs 1 ABGB“ werden antippbar, wenn das Gesetz direkt beim Zitat steht und der Wortlaut
     in paragraphen_daten.js liegt (einmalig aus RIS/EUR-Lex geholt, tools/paragraphen_holen.py). Nie in Antwortbuttons.
     Kein Netzwerk zur Laufzeit, kein Tracking. */
  var paraGes = null;
  function paraData() { return window.PARAGRAPHEN && window.PARAGRAPHEN.p ? window.PARAGRAPHEN : null; }
  function paraMarks(text) {
    var D = paraData();
    if (!D || !window.RQParagraphen) return [];
    if (!paraGes) {
      paraGes = {};
      Object.keys(D.formen || {}).forEach(function (k) { paraGes[k] = { formen: D.formen[k] }; });
    }
    try {
      return window.RQParagraphen.parse(text, paraGes).filter(function (it) { return it.gesetz && D.p[window.RQParagraphen.key(it)]; });
    } catch (e) { return []; }
  }
  function setRich(node, text, opts) {
    node.textContent = "";
    text = String(text == null ? "" : text);
    var marks = paraMarks(text).map(function (it) { return { start: it.start, end: it.end, para: it }; });
    function overlaps(a, b) { return marks.some(function (mk) { return a < mk.end && b > mk.start; }); }
    buildGlossar();
    if (glossRe && !(opts && opts.nurParagraphen)) {
      var used = {}, m, gl = [];
      glossRe.lastIndex = 0;
      while ((m = glossRe.exec(text)) !== null) {
        var cands = glossIndex.map[m[2].toLowerCase()];
        if (!cands || !cands.length) continue;
        /* UN und UNO nur in genau dieser Schreibweise, nie in „und“, „uns“ oder „unser“. */
        if (/^(un|uno)$/i.test(m[2]) && m[2] !== "UN" && m[2] !== "UNO") continue;
        var start = m.index + m[1].length;
        if (overlaps(start, start + m[2].length)) continue;
        var idx = undefined;
        for (var ci = 0; ci < cands.length; ci++) {
          var cand = cands[ci];
          if (used[cand]) continue;
          var en = glossIndex.entries[cand];
          /* ausser_klassen: Begriff gilt in diesem Rechtsgebiet nicht. nur_klassen / nur_faelle: nur dort markieren. */
          var ctx = (opts && opts.frei) ? null : q;
          if (ctx && ctx.klasse && en.ausser.indexOf(ctx.klasse) >= 0) continue;
          if (en.nurKlassen.length && !(ctx && ctx.klasse && en.nurKlassen.indexOf(ctx.klasse) >= 0)) continue;
          if (en.nurFaelle.length && !(ctx && ctx.id && en.nurFaelle.indexOf(ctx.id) >= 0)) continue;
          idx = cand;
          break;
        }
        if (idx === undefined) continue;
        used[idx] = true;
        gl.push({ start: start, end: start + m[2].length, gloss: idx, word: m[2] });
      }
      marks = marks.concat(gl);
    }
    marks.sort(function (a, b) { return a.start - b.start; });
    var last = 0;
    marks.forEach(function (mk) {
      if (mk.start < last) return;
      if (mk.start > last) node.appendChild(document.createTextNode(text.slice(last, mk.start)));
      var lab = text.slice(mk.start, mk.end);
      if (mk.para && !/^\s*(§|Art)/.test(lab)) lab = (mk.para.typ === "§" ? "§ " : "Art ") + lab;
      node.appendChild(mk.para ? paraButton(lab, mk.para) : glossButton(mk.word, mk.gloss));
      last = mk.end;
    });
    if (last < text.length) node.appendChild(document.createTextNode(text.slice(last)));
    return node;
  }
  function paraTitel(it) { return (it.typ === "§" ? "§ " : "Art. ") + it.nr + " " + it.gesetz; }
  function paraButton(label, it) {
    var b = document.createElement("span");
    b.className = "para";
    b.textContent = label;
    b.setAttribute("role", "button");
    b.setAttribute("tabindex", "0");
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", paraTitel(it) + ", Wortlaut öffnen");
    b.addEventListener("click", function (ev) { ev.stopPropagation(); openPara(it, b); });
    b.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") { ev.preventDefault(); ev.stopPropagation(); openPara(it, b); }
    });
    return b;
  }
  function paraAbsatz(a, hi) {
    var box = el("div", { class: "para-abs" + (hi ? " para-hi" : "") });
    (a.b || []).forEach(function (bl, i) {
      var pre = i === 0 && a.n && !a.u ? "(" + a.n + ") " : "";
      if (bl.length === 1) {
        var zm = /^(\d+[a-z]?)\.\s/.exec(bl[0]);
        var pHi = hi && hi.z && zm && hi.z.indexOf(zm[1]) >= 0;
        box.appendChild(el("p", { class: "para-p" + (pHi ? " para-li-hi" : ""), text: pre + bl[0] }));
      } else {
        var sym = String(bl[0] || ""), lvl = Math.min(Number(bl[2]) || 1, 4);
        var zHi = hi && hi.z && lvl === 1 && hi.z.indexOf(sym.replace(/[.)]$/, "")) >= 0;
        var litHi = hi && hi.lit && lvl === 2 && hi.lit.indexOf(sym.replace(/[.)]$/, "")) >= 0;
        if (pre) box.appendChild(el("p", { class: "para-p", text: pre.trim() }));
        box.appendChild(el("p", { class: "para-li" + (zHi || litHi ? " para-li-hi" : ""), style: "padding-left:" + (lvl * 1.4) + "em;text-indent:-1.4em" },
          [sym ? el("span", { class: "para-sym", text: sym + " " }) : null, bl[1]]));
      }
    });
    if (!(a.b || []).length && a.n) box.appendChild(el("p", { class: "para-p", text: "(" + a.n + ")" }));
    return box;
  }
  function openPara(it, opener) {
    closeGloss(true);
    var D = paraData(), d = D && D.p[window.RQParagraphen.key(it)];
    if (!d) return;
    var g = (D.gesetze || {})[it.gesetz] || {};
    var close = el("button", { class: "gloss-close", type: "button", "aria-label": "Schließen", text: "✕", onclick: function () { closeGloss(); } });
    var abs = d.a || [];
    var zit = abs.filter(function (a) { return a.n && it.abs.indexOf(a.n) >= 0; });
    /* Absatz nicht gefunden (z. B. „Art 2 Abs 4“ bei Ziffern ohne Absätze): als Ziffer hervorheben */
    var hiInfo = { z: (it.z || []).concat(zit.length ? [] : (it.abs || [])), lit: it.lit || [] };
    var body = [];
    if (zit.length) {
      zit.forEach(function (a) { body.push(paraAbsatz(a, hiInfo)); });
      var rest = abs.filter(function (a) { return zit.indexOf(a) < 0; });
      if (rest.length) {
        var lbl = rest.length === 1 ? "Restlichen Absatz" : "Restliche " + rest.length + " Absätze";
        var sum = el("summary", { text: lbl + " anzeigen" });
        var det = el("details", { class: "para-rest" }, [sum].concat(rest.map(function (a) { return paraAbsatz(a, null); })));
        det.addEventListener("toggle", function () { sum.textContent = lbl + (det.open ? " ausblenden" : " anzeigen"); });
        body.push(det);
      }
    } else {
      abs.forEach(function (a) { body.push(paraAbsatz(a, (hiInfo.z.length || hiInfo.lit.length) ? hiInfo : null)); });
    }
    var quelleRis = d.q !== "EUR-Lex";
    var sheet = el("div", { class: "gloss-sheet para-sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "gloss-t" }, [
      el("div", { class: "gloss-head" }, [el("h2", { id: "gloss-t", text: paraTitel(it) }), close]),
      el("p", { class: "para-name", text: (g.name || it.gesetz) + (d.t ? " – " + d.t : "") }),
      el("div", { class: "para-body" }, body),
      el("p", { class: "para-stand" }, [
        "Stand: " + D.stand + " · ",
        el("a", { href: d.l, target: "_blank", rel: "noopener noreferrer", text: quelleRis ? "Im RIS ansehen" : "In EUR-Lex ansehen" })
      ])
    ]);
    var root = el("div", { class: "gloss-root" }, [
      el("div", { class: "gloss-backdrop", onclick: function () { closeGloss(); } }),
      sheet
    ]);
    function onKey(ev) {
      if (ev.key === "Escape" || ev.key === "Esc") { ev.preventDefault(); ev.stopPropagation(); closeGloss(); }
      else if (ev.key === "Tab") {
        var f = Array.prototype.slice.call(sheet.querySelectorAll("button, a[href], summary"));
        var i = f.indexOf(document.activeElement);
        ev.preventDefault();
        f[(i + (ev.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
    }
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(root);
    glossOpen = { root: root, onKey: onKey, opener: opener };
    try { close.focus({ preventScroll: true }); } catch (err) { close.focus(); }
  }
  function glossButton(word, idx) {
    /* span statt button, damit die Zeilenhöhe gleich bleibt; ohne Extra-Padding, damit Nachbarmarken sich nicht überlappen */
    var b = document.createElement("span");
    b.className = "gloss";
    b.textContent = word;
    b.setAttribute("role", "button");
    b.setAttribute("tabindex", "0");
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", word + ", Erklärung öffnen");
    b.addEventListener("click", function (ev) { ev.stopPropagation(); openGloss(idx, b); });
    b.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") { ev.preventDefault(); ev.stopPropagation(); openGloss(idx, b); }
    });
    return b;
  }
  var glossOpen = null;
  function closeGloss(noFocus) {
    if (!glossOpen) return;
    var g = glossOpen; glossOpen = null;
    document.removeEventListener("keydown", g.onKey, true);
    if (g.root.parentNode) g.root.parentNode.removeChild(g.root);
    if (!noFocus && g.opener && document.body.contains(g.opener)) { try { g.opener.focus({ preventScroll: true }); } catch (e) {} }
  }
  function openGloss(idx, opener) {
    closeGloss(true);
    var e = glossIndex.entries[idx];
    var close = el("button", { class: "gloss-close", type: "button", "aria-label": "Schließen", text: "✕", onclick: function () { closeGloss(); } });
    var sheet = el("div", { class: "gloss-sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "gloss-t" }, [
      el("div", { class: "gloss-head" }, [el("h2", { id: "gloss-t", text: e.begriff }), close]),
      el("p", { class: "gloss-text", text: e.erklaerung })
    ]);
    var root = el("div", { class: "gloss-root" }, [
      el("div", { class: "gloss-backdrop", onclick: function () { closeGloss(); } }),
      sheet
    ]);
    function onKey(ev) {
      if (ev.key === "Escape" || ev.key === "Esc") { ev.preventDefault(); ev.stopPropagation(); closeGloss(); }
      else if (ev.key === "Tab") { ev.preventDefault(); close.focus(); }
    }
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(root);
    glossOpen = { root: root, onKey: onKey, opener: opener };
    try { close.focus({ preventScroll: true }); } catch (err) { close.focus(); }
  }

  var STORE_KEY = "rechtsquest_v1";
  var XP_PER_LEVEL = 100;
  var LEVEL_TITLES = ["Neuling", "Spürnase", "Detektiv:in", "Expert:in", "Profi", "Meister:in", "Legende"];
  var progressMem = null;
  var storageOk = (function () {
    try {
      var k = "__rechtsquest_test__";
      window.localStorage.setItem(k, "1");
      window.localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  })();
  function emptyProgress() { return { v: 1, items: {} }; }
  function loadProgress() {
    if (!storageOk) return progressMem || (progressMem = emptyProgress());
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return emptyProgress();
      var s = JSON.parse(raw);
      if (!s || typeof s !== "object" || !s.items || typeof s.items !== "object") return emptyProgress();
      return s;
    } catch (e) { return emptyProgress(); }
  }
  function saveProgress(s) {
    if (!storageOk) { progressMem = s; return; }
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(s)); }
    catch (e) { storageOk = false; progressMem = s; }
    try { window.dispatchEvent(new Event("rq-fortschritt")); } catch (e) {}   // Lizenz (lizenz.js): nur Klassensumme melden, wenn eine Klasse verbunden ist
  }
  function resetProgress() {
    progressMem = emptyProgress();
    if (storageOk) { try { window.localStorage.removeItem(STORE_KEY); } catch (e) {} }
  }
  function recordProgress(item, xp) {
    var s = loadProgress();
    var prev = s.items[item.id] || {};
    var best = Math.max(Number(prev.bestXp) || 0, xp);
    s.items[item.id] = Object.assign({}, prev, { done: true, bestXp: best, lastXp: xp });
    saveProgress(s);
    return s;
  }
  /* XP schon beim Antworten sichern (teilXp), damit sie über Neuladen und neue Fälle erhalten bleiben. "done" setzt das nicht. */
  function noteXp(item, xp) {
    var s = loadProgress();
    var prev = s.items[item.id] || {};
    if ((Number(prev.teilXp) || 0) >= xp) return;
    s.items[item.id] = Object.assign({}, prev, { teilXp: xp });
    saveProgress(s);
  }
  function itemState(id) { return loadProgress().items[id] || {}; }
  function kanzleiXp() {
    try {
      var r = JSON.parse(localStorage.getItem("rq_kanzlei_v1") || "null");
      return (r && typeof r.xp === "number" && r.xp > 0) ? Math.floor(r.xp) : 0;
    } catch (e) { return 0; }
  }
  function totalXp() {
    var s = loadProgress(), sum = 0;
    Object.keys(s.items).forEach(function (id) { sum += Math.max(Number(s.items[id].bestXp) || 0, Number(s.items[id].teilXp) || 0); });
    return sum + kanzleiXp();
  }
  function levelInfo(xp) {
    var level = Math.floor(xp / XP_PER_LEVEL) + 1;
    var title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
    return { level: level, title: title, inLevel: xp % XP_PER_LEVEL, xp: xp };
  }
  function isKurzfall(fall) {
    fall = fall || q;
    return !!(fall && fall.typ === "kurzfall");
  }
  var STANDARD_HINWEIS = "Fiktiver Lernfall. Personen und Geschehen sind erfunden. Es gilt österreichisches Recht.";
  function standardHinweis() {
    return el("p", { class: "fussnote", role: "note", text: STANDARD_HINWEIS });
  }
  function kurzImKapitel(nr) {
    return kurzfaelle.filter(function (f) { return f.thema_nr === nr; });
  }
  function allOrdenItems() {
    return faelle.concat(bausteine);
  }
  function bausteinForFall(fall) {
    if (!fall) return null;
    var i;
    for (i = 0; i < bausteine.length; i++) {
      var b = bausteine[i];
      var bez = String(b.bezug_fall || "");
      var bezId = bez.replace(/_/g, "-");
      if (bez && (bez === fall.id || bezId === fall.id || fall.id.indexOf(bezId + "-") === 0)) return b;
      if (bez === "recht_fall1" && fall.id === "recht-fall1-getraenk") return b;
    }
    return null;
  }
  function isBaustein(fall) {
    fall = fall || q;
    return !!(fall && fall.typ === "ergaenzungskarte");
  }

  var run = null;

  /* ---------- Demo ohne Code (16.12.2026, nach dem Muster des Buchungstrainers) ----------
     Ohne gültigen Klassencode bzw. gültige Freischaltung sind nur die ersten 4 Themen offen (Bereich „Recht und Staat“).
     Alle übrigen Bereiche, Themen und Fälle bleiben sichtbar, aber mit Schloss gesperrt; ein Klick darauf führt zur Code-Eingabe.
     Wirkt nur, wenn die Lizenz eingerichtet ist (Server und öffentlicher Prüfschlüssel in konfig.js). Sonst bleibt alles offen wie bisher.
     Grenze wie beim Buchungstrainer: Die Sperre läuft nur im Browser (statische Seite); die Fallinhalte selbst sind nicht geheim. */
  var DEMO_THEMEN = 4, demoThemen = [];
  var LZ = window.RQ_LIZENZ;
  var ansicht = { f: null, a: [] }, sperrGrund = "";
  function demoAn() { return !!(LZ && LZ.demoAktiv && !LZ.frei()); }
  function themaZu(T) { return demoAn() && demoThemen.indexOf(T) < 0; }
  function bereichZu(B) { return demoAn() && !B.themen.some(function (T) { return demoThemen.indexOf(T) >= 0; }); }
  function fallZu(f) { if (!demoAn() || !f) return false; var T = ortVon[f.id]; return !T || demoThemen.indexOf(T) < 0; }
  var SCHLOSS_PFAD = "M5 7V5a3 3 0 0 1 6 0v2h.5A1.5 1.5 0 0 1 13 8.5v5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 13.5v-5A1.5 1.5 0 0 1 4.5 7H5Zm1.5 0h3V5a1.5 1.5 0 0 0-3 0v2Z";
  function schlossSymbol(cls) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 16 16"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false"); s.setAttribute("class", cls || "rq-schloss");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("fill", "currentColor"); p.setAttribute("d", SCHLOSS_PFAD);
    s.appendChild(p); return s;
  }
  function schlossZeile(text) { return el("span", { class: "rq-zu" }, [schlossSymbol(), el("span", { text: text || "Gesperrt · mit Klassencode" })]); }
  function zurCodeEingabe(was) {
    try { sessionStorage.setItem("rq_demo_hinweis", was || "Das"); } catch (e) { }
    location.href = "freischalten.html";
  }
  function bildschirm(f, a) { ansicht = { f: f, a: a || [] }; }

  /* Bereiche und Themen aus gliederung.js. ortVon[id] = Thema des Falls (Ergänzungskarten: Thema ihres Bezugsfalls). */
  var bereiche = [], ortVon = {};
  function fallZuCode(code) {
    var i, m = /^F(\d+)$/.exec(code);
    if (m) { for (i = 0; i < faelle.length; i++) if (faelle[i].id.indexOf("recht-fall" + m[1] + "-") === 0) return faelle[i]; return null; }
    var list = /^M\d+$/.test(code) ? musterfaelle : kurzfaelle;
    for (i = 0; i < list.length; i++) if (list[i].kennung === code) return list[i];
    return null;
  }
  function baueGliederung() {
    GLIEDERUNG.bereiche.forEach(function (b, bi) {
      var B = { nr: bi + 1, name: b.name, zeile: b.zeile, bild: b.bild, themen: [] };
      (b.themen || []).forEach(function (t, ti) {
        var T = { nr: ti + 1, name: t.name, sub: t.sub, bild: t.bild, bereich: B, gross: [], kurz: [], alle: [] };
        (t.faelle || []).forEach(function (code) {
          var f = fallZuCode(code);
          if (!f || ortVon[f.id]) return;
          if (isKurzfall(f) && !f.muster) T.kurz.push(f); else T.gross.push(f);
          ortVon[f.id] = T;
        });
        T.alle = T.gross.concat(T.kurz);
        if (T.alle.length) B.themen.push(T);
      });
      B.alle = [];
      B.themen.forEach(function (T) { B.alle = B.alle.concat(T.alle); });
      if (B.themen.length) bereiche.push(B);
    });
    faelle.forEach(function (f) { var b = bausteinForFall(f); if (b && ortVon[f.id] && !ortVon[b.id]) ortVon[b.id] = ortVon[f.id]; });
  }
  function merkeDemoThemen() {
    demoThemen = [];
    bereiche.forEach(function (B) { B.themen.forEach(function (T) { if (demoThemen.length < DEMO_THEMEN) demoThemen.push(T); }); });
  }
  function einThema(T) { return !!(T && T.bereich.themen.length === 1); }
  function zaehle(list) { var d = 0; list.forEach(function (f) { if (itemState(f.id).done) d++; }); return d; }
  function ortZurueckLabel(fall) {
    var T = ortVon[(fall || q).id];
    return T ? (einThema(T) ? "← Bereich" : "← Thema") : "← Übersicht";
  }
  function zurueckZumOrt(fall) {
    if (typeof window.RQLernwegGebaeudeZurueck === "function" && window.RQLernwegGebaeudeZurueck()) return;
    var T = ortVon[(fall || q).id];
    if (!T) renderAuswahl();
    else if (einThema(T)) renderBereich(T.bereich);
    else renderThema(T);
    focusTop();
  }
  function fallBild(f) {
    var b = BILDER[f.id] && BILDER[f.id].start;
    if (b) return { src: b.src, alt: b.alt };
    return stepImageData(f, 0);
  }

  /* Bildzuordnung nur im Prototyp, nicht in den Fall-JSONs. Fälle 6–14: Szenenbilder im Stil der Fälle 1–5. */
  var BILDER = {
    "recht-fall1-getraenk": {
      start: { src: "bilder/fall1_lokal.jpg", alt: "Ein wütender Gast sitzt in einem Wiener Lokal. Vor ihm stehen Saft, Kaffee und Bier. Ein Kellner mit Tablett schaut besorgt." },
      verhandlung: { src: "bilder/fall1_verhandlung.jpg", alt: "Ein Gerichtssaal: Die Richterin sitzt in der Mitte, der Angeklagte steht am Pult, Anklage und Verteidigung sitzen seitlich, Geschworene auf der Bank." },
      urteil: { src: "bilder/fall1_urteil_v2.jpg", alt: "Die Richterin steht hinter der Richterbank und liest das Urteil vor. Links und rechts sitzen Beisitzer, an der Wand ein Kreuz und der österreichische Adler.", cls: "quest-img quest-img-strip" }
    },
    "recht-fall2-fahrrad": {
      start: { src: "bilder/fall2_szene.jpg", alt: "Im Park liegt ein Fahrrad ohne Schloss im Gras. Ein junger Mann steht daneben und schaut auf das Rad." },
      verhandlung: { src: "bilder/fall2_verhandlung.jpg", alt: "Ein Gerichtssaal: Der Richter sitzt in der Mitte, der Angeklagte steht am Pult, eine Zeugin und ein Anwalt sitzen seitlich, im Hintergrund ein Fahrrad." },
      urteil: { src: "bilder/fall2_urteil.jpg", alt: "Der Richter steht hinter der Richterbank und liest das Urteil vor. Links und rechts sitzen Beisitzer, an der Wand ein Kreuz und der österreichische Adler.", cls: "quest-img quest-img-strip" }
    },
    "recht-fall3-onlineshop": {
      start: { src: "bilder/fall3_szene.jpg", alt: "Eine junge Frau sitzt zu Hause am Laptop und wartet auf eine Bestellung. Auf dem Bildschirm sind nur farbige Flächen, kein Text." },
      verhandlung: { src: "bilder/fall3_verhandlung.jpg", alt: "Ein Gerichtssaal: Die Richterin sitzt in der Mitte, der Angeklagte sitzt links mit Unterlagen, rechts sitzen Anwalt und Käuferin, Geschworene auf der Bank." },
      urteil: { src: "bilder/fall3_urteil.jpg", alt: "Die Richterin steht hinter der Richterbank und liest das Urteil vor. Links und rechts sitzen Beisitzer, an der Wand ein Kreuz und der österreichische Adler.", cls: "quest-img quest-img-strip" }
    },
    "recht-fall4-auto": {
      start: { src: "bilder/fall4_szene.jpg", alt: "In einer Tiefgarage steht ein Mann neben einem blauen Auto mit Kratzern. An der Wand hängt eine Überwachungskamera." },
      verhandlung: { src: "bilder/fall4_verhandlung.jpg", alt: "Ein Gerichtssaal: Der Richter sitzt in der Mitte, der Angeklagte steht am Pult, eine Zeugin und ein Anwalt sitzen seitlich, Geschworene auf der Bank." },
      urteil: { src: "bilder/fall4_urteil.jpg", alt: "Der Richter steht hinter der Richterbank und liest das Urteil vor. Links und rechts sitzen Beisitzer, an der Wand ein Kreuz und der österreichische Adler.", cls: "quest-img quest-img-strip" }
    },
    "recht-fall5-kontaktrecht": {
      start: { src: "bilder/fall5_szene.jpg", alt: "Ein Jugendlicher steht friedlich zwischen Mutter und Vater vor einem Haus, ein Fußball liegt am Boden." },
      verhandlung: { src: "bilder/fall5_verfahren.jpg", alt: "Ein kleiner Verhandlungsraum am Bezirksgericht: Die Richterin spricht ruhig mit einem Jugendlichen und seinen Eltern." },
      verfahren: { src: "bilder/fall5_verfahren.jpg", alt: "Ein kleiner Verhandlungsraum am Bezirksgericht: Die Richterin spricht ruhig mit einem Jugendlichen und seinen Eltern." },
      ergebnis: { src: "bilder/fall5_ergebnis.jpg", alt: "Die Richterin steht hinter der Richterbank und liest die Einigung vor. Links und rechts sitzen Beisitzer, an der Wand ein Kreuz und der österreichische Adler.", cls: "quest-img quest-img-strip" }
    },
    "recht-fall6-volljaehrig": {
      start: { src: "bilder/fall6_szene.jpg", alt: "In einer hellen Küche stehen drei Geschwister: Die ältere Schwester lächelt vor einer Geburtstagstorte mit Kerzen, die jüngere hält eine neue Handy-Schachtel, der kleine Bruder isst ein Eis." }
    },
    "recht-fall7-verfassung": {
      start: { src: "bilder/fall7_szene.jpg", alt: "In einem Wahllokal in einem Turnsaal wirft ein Jugendlicher stolz seinen Stimmzettel in die Wahlurne. Daneben stehen eine Wahlkabine und die rot-weiß-rote Fahne, hinten sitzen zwei Wahlbeisitzer." }
    },
    "recht-fall8-onlinekauf": {
      start: { src: "bilder/fall8_szene.jpg", alt: "Ein junger Mann sitzt am Schreibtisch und schaut verärgert auf einen runden Lautsprecher in seiner Hand. Daneben stehen ein offenes Paket und ein Laptop." }
    },
    "recht-fall9-kaution": {
      start: { src: "bilder/fall9_szene.jpg", alt: "In einer Wiener Altbauwohnung steht eine junge Frau mit Kaffeetasse überrascht in der Küche. Hinter ihr kommt der ältere Vermieter mit seinem Schlüssel unangemeldet durch die Wohnungstür." }
    },
    "recht-fall10-arbeit": {
      start: { src: "bilder/fall10_szene.jpg", alt: "Spätabends in einem Wiener Café: Eine junge Kellnerin trägt ein Tablett mit Tassen. Hinter der Theke reicht ihr der Chef ein Kuvert, die Stühle stehen schon auf den Tischen." }
    },
    "recht-fall11-moped": {
      start: { src: "bilder/fall11_szene.jpg", alt: "Auf einer Straße in der Abenddämmerung steht ein Jugendlicher mit Helm in der Hand neben seinem Moped. Erschrocken schaut er auf den gesprungenen Außenspiegel eines geparkten blauen Autos." }
    },
    "recht-fall12-gewerbe": {
      start: { src: "bilder/fall12_szene.jpg", alt: "In einem kleinen Nagelstudio modelliert eine junge Frau einer Kundin Kunstnägel. Im Regal stehen bunte Nagellackflaschen, in der Ecke Pakete für den Online-Versand." }
    },
    "recht-fall13-erbe": {
      start: { src: "bilder/fall13_szene.jpg", alt: "Vor einem Einfamilienhaus im Herbst: Ein Mann mit Rechen zeigt auf das Haus, in der Mitte steht die ältere Witwe, daneben die jugendliche Enkelin mit Rucksack." }
    },
    "recht-fall14-eu": {
      start: { src: "bilder/fall14_szene.jpg", alt: "Ein junger Mann mit Rucksack und Koffer telefoniert lächelnd an einem Hafen in den Niederlanden. Im Hintergrund sind Giebelhäuser, eine Brücke und Kräne, daneben eine Bar und die Europafahne." }
    },
    "recht-fall15-ratenkauf": {
      start: { src: "bilder/fall15_szene.jpg", alt: "Nico sitzt abends am Küchentisch vor einem neuen Handy und einem ungeöffneten Brief ohne Schrift und wirkt besorgt." }
    },
    "recht-fall16-foto": {
      start: { src: "bilder/fall16_szene.jpg", alt: "Mara sitzt allein auf ihrem Bett und schaut betroffen auf ihr Handy; der Bildschirm zeigt nur farbige Flächen." }
    },
    "recht-fall17-vorsorge": {
      start: { src: "bilder/fall17_szene.jpg", alt: "Großvater Josef sitzt im Lehnstuhl, seine Tochter und sein Sohn sitzen bei ihm und schauen gemeinsam in eine Mappe ohne Schrift." }
    },
    "recht-baustein-21-unterbringung": {
      start: { src: "bilder/baustein21_streifen.jpg", alt: "Die Richterin steht hinter der Richterbank. Links und rechts sitzen Beisitzer, an der Wand ein Kreuz und der österreichische Adler.", cls: "quest-img quest-img-strip" }
    }
  };
  function caseImages() { return (q && BILDER[q.id]) || {}; }
  function kapitelBild(nr) {
    for (var i = 0; i < kurzThemen.length; i++) if (kurzThemen[i].nr === nr) return kurzThemen[i];
    return null;
  }
  function sceneImage(key) {
    var b = caseImages()[key];
    if (!b && isKurzfall(q) && key === "start") {
      var k = kapitelBild(q.thema_nr);
      if (k) b = { src: k.bild, alt: k.alt };
    }
    if (!b) return null;
    return el("img", { class: b.cls || "quest-img", src: b.src, alt: b.alt, loading: "lazy", width: "1280", height: b.cls && b.cls.indexOf("strip") >= 0 ? "427" : "720" });
  }
  /* Bild je Schritt: Schritt-bild, dann Fall-bild, dann Kapitelbild (nur Kurzfälle). Feste 16:9-Box, kein Sprung beim Schrittwechsel. */
  /* Eigene Fall-/Schrittbilder (Musterfälle und Kurzfälle mit bild): ein Bild je Schritt statt der alten Szenenbilder. */
  function hatEigeneBilder(fall) {
    if (!fall) return false;
    if (fall.muster || fall.bild) return true;
    /* Mehrstufige Kurzfälle immer über die Schrittbild-Kette (Schritt → Fall → Kapitel), auch ganz ohne eigenes Bild */
    if (fall.typ === "kurzfall" && (fall.schritte || []).length > 1) return true;
    return (fall.schritte || []).some(function (s) { return !!s.bild; });
  }
  function stepImageData(fall, i) {
    var st = fall.schritte[i] || {};
    if (st.bild) return { src: st.bild, alt: st.bild_alt || "" };
    if (fall.bild) return { src: fall.bild, alt: fall.bild_alt || "" };
    if (fall.typ === "kurzfall") {
      var k = kapitelBild(fall.thema_nr);
      if (k) return { src: k.bild, alt: k.alt };
    }
    return null;
  }
  function stepImage(i) {
    var b = stepImageData(q, i);
    if (!b) return null;
    var nx = q.schritte[i + 1] && stepImageData(q, i + 1);
    if (nx) { try { var pre = new Image(); pre.src = nx.src; } catch (e) {} }
    return el("img", { class: "quest-img quest-img-step", src: b.src, alt: b.alt, width: "1280", height: "720" });
  }
  function isZivilfall(fall) {
    fall = fall || q;
    return !!(fall && fall.ergebnis && !fall.urteil);
  }

  function isFirstVerhandlung(i) {
    var s = q.schritte[i];
    if (!s || !s.abschnitt) return false;
    if (s.abschnitt.indexOf("Teil 2") === -1 && s.abschnitt.indexOf("Verhandlung") === -1) return false;
    if (i === 0) return true;
    var prev = q.schritte[i - 1].abschnitt || "";
    return prev.indexOf("Teil 2") === -1 && prev.indexOf("Verhandlung") === -1;
  }

  function headerXpLabel() {
    return "⭐ " + totalXp() + " XP gesamt";
  }

  var letzterFallkopf = null;
  var fallkopfTimer = 0;
  var fallkopfLive = el("div", { id: "fallkopf-live", class: "sr-only", role: "status", "aria-live": "polite", "aria-atomic": "true" });
  document.body.appendChild(fallkopfLive);

  function fallkopfAnsage(text) {
    clearTimeout(fallkopfTimer);
    fallkopfLive.textContent = "";
    fallkopfTimer = setTimeout(function () { fallkopfLive.textContent = text; }, 120);
  }

  function playHeader() {
    var step = run ? run.step : -1;
    var ausGebaeude = window.RQ_GEBAEUDE != null;
    var ausFortschritt = openedFromFortschritt();
    var head = el("div", { class: "playhead fallkopf" }, [
      el("button", { class: "btn ghost", type: "button",
        "aria-label": !ausFortschritt && ausGebaeude ? "Zurück zum Gebäude" : null,
        text: ausFortschritt ? "← Übersicht" : (ausGebaeude ? "← Zurück" : ortZurueckLabel()),
        onclick: function () {
          if (openedFromFortschritt()) { renderFortschritt(); focusTop(); }
          else zurueckZumOrt();
        } }),
      el("span", { class: "headright" }, [
        el("span", { class: "xpcount", id: "xpcount", "aria-label": "XP gesamt", text: headerXpLabel() }),
        el("span", { class: "tag recht", text: q.fach })
      ])
    ]);
    var view = run && run.view;
    var endLabel = isZivilfall(q) ? "Ergebnis" : "Urteil";
    var label = view === "abschluss" ? "Fall geschafft" : view === "reflexion" ? "Reflexion" : view === "urteil" || view === "ergebnis" || step >= q.schritte.length ? endLabel : step < 0 ? "Start" : "Schritt " + (step + 1) + " von " + q.schritte.length;
    var anzahl = q.schritte.length;
    var imSchritt = view === "step" && step >= 0 && step < anzahl;
    var wert = imSchritt ? step + 1 : (view === "step" && step < 0 ? 0 : anzahl);
    var prozent = anzahl ? wert * 100 / anzahl : 0;
    var vorher = letzterFallkopf;
    var gleicherFall = !!(vorher && vorher.run === run);
    var geaendert = !gleicherFall || vorher.step !== step || vorher.view !== view;
    letzterFallkopf = { run: run, step: step, view: view, prozent: prozent };
    if (geaendert) {
      var ansage = label;
      if (imSchritt && q.schritte[step].abschnitt) ansage += ". " + q.schritte[step].abschnitt;
      if (!gleicherFall) ansage = q.titel + ". " + ansage;
      fallkopfAnsage(ansage);
    }

    if (view === "urteil" || view === "ergebnis") return [head];

    var teile = [head];
    if (isSingleStep()) {
      teile.push(el("div", { class: "fallkopf-titel fallkopf-titel-einzeln" }, [el("h2", { text: q.titel })]));
      return teile;
    }

    var fuellung = el("span", { class: "fallkopf-fuellung", style: "width:" + prozent + "%" });
    var leiste = el("div", {
      class: "fallkopf-fortschritt",
      role: "progressbar",
      "aria-label": "Fortschritt im Fall",
      "aria-valuemin": "0",
      "aria-valuemax": String(anzahl),
      "aria-valuenow": String(wert),
      "aria-valuetext": label
    }, [fuellung]);
    teile.push(el("div", { class: "fallkopf-titel" }, [
      el("h2", { text: q.titel }),
      el("span", { class: "fallkopf-zahl", "aria-hidden": "true", text: wert + "/" + anzahl })
    ]));
    teile.push(leiste);

    var ruhig = document.documentElement.classList.contains("bf-ruhig") ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (gleicherFall && vorher.prozent !== prozent && !ruhig) {
      fuellung.style.width = vorher.prozent + "%";
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          fuellung.style.width = prozent + "%";
        });
      });
    }
    return teile;
  }

  function isSingleStep() {
    return !!(q && q.schritte && q.schritte.length === 1);
  }

  var HYPOTHESE_ZUSATZ = /^\s*(Angenommen\b|Nur für diese Frage\b|Neue Annahme\b)/;
  function isHypotheseZusatz(z) {
    return !!(z && HYPOTHESE_ZUSATZ.test(z));
  }
  function spText(feld, orig, stepIdx, optIdx) {
    return (window.RQSprache && q && q.kennung) ? window.RQSprache.fallText(q.kennung, stepIdx, feld, orig, optIdx) : orig;
  }
  function buildFalltext() {
    var box = el("div", { class: "falltext" });
    var has = false;
    if (q.einleitung) {
      box.appendChild(setRich(el("p", { class: "sach-text", style: "margin:0" }), spText("einleitung", q.einleitung, 0)));
      has = true;
    }
    var i;
    if (q.text_pro_schritt && run.step > 0) {
      /* Ab Schritt 2 zeigt der Kasten nur den eigenen Text des Schritts (Sachverhalt dieser Frage), ohne Wiederholung von Schritt 1.
         Hat der Schritt keinen eigenen Text, bleibt der Kasten weg; die fette Frage steht dann allein. */
      var own = q.schritte[run.step] && q.schritte[run.step].zusatz;
      if (!own) return null;
      return el("div", { class: "falltext" }, [setRich(el("p", { class: "sach-text", style: "margin:0" }), spText("zusatz", own, run.step))]);
    }
    for (i = 0; i <= run.step; i++) {
      var z = q.schritte[i] && q.schritte[i].zusatz;
      if (!z) continue;
      /* Hypothetische Varianten nur im eigenen Schritt, nicht in Folgeschritte kumulieren. */
      if (isHypotheseZusatz(z) && i !== run.step) continue;
      box.appendChild(setRich(el("p", { class: "zusatz-text", style: has ? "margin:1em 0 0" : "margin:0" }), spText("zusatz", z, i)));
      has = true;
    }
    return has ? box : null;
  }
  function buildFrage() {
    var s = q.schritte[run.step];
    var frage = el("p", { class: "step-frage" });
    var strong = el("strong");
    setRich(strong, spText("text", s.text, run.step));
    frage.appendChild(strong);
    return frage;
  }

  function gBar(d, n) {
    return el("div", { class: "g-bar" + (n && d === n ? " voll" : ""), "aria-hidden": "true" }, [el("span", { style: "width:" + (n ? Math.round(100 * d / n) : 0) + "%" })]);
  }
  function gCount(d, n, rechts) {
    return el("div", { class: "g-count" }, [el("span", {}, [el("b", { text: d + " von " + n }), " geschafft"]), rechts ? el("span", { text: rechts }) : null]);
  }
  function kopfMitFortschritt() {
    var xpNow = totalXp(), ordenItems = allOrdenItems(), ordenGot = 0, ordenMax = 0;
    ordenItems.forEach(function (it) { if (itemState(it.id).done && it.belohnung && it.belohnung.abzeichen) ordenGot++; });
    ordenItems.forEach(function (it) { if (it.belohnung && it.belohnung.abzeichen) ordenMax++; });
    return el("header", { class: "top g-top" }, [
      el("h1", {}, [el("img", { class: "kopf-logo", src: "profmasar_logo.svg", alt: "profmasar.at", width: "104", height: "26" }), el("span", { class: "logo", "aria-hidden": "true", text: "⚖️ " }), "Rechts-Quest"]),
      el("button", { class: "progress-chip", type: "button",
        "aria-label": "Mein Fortschritt: " + xpNow + " Erfahrungspunkte, " + ordenGot + " von " + ordenMax + " Orden",
        onclick: function () { renderFortschritt(); focusTop(); } }, [
        el("span", { text: "⭐ " + xpNow + " XP gesamt" }),
        el("span", { class: "chip-dot", "aria-hidden": "true", text: "·" }),
        el("span", { text: "🏅 Orden " + ordenGot + "/" + ordenMax })
      ])
    ]);
  }
  /* Karte für Bereich oder Thema (Bild, Name, Untertitel, Fortschritt) */
  function gKarte(opt) {
    var d = zaehle(opt.faelle), n = opt.faelle.length;
    return el("button", { class: "g-card" + (opt.extra || "") + (opt.zu ? " rq-gesperrt" : ""), type: "button", onclick: opt.onclick,
      "aria-label": opt.label + ", " + n + " Fälle, " + (opt.zu ? "gesperrt, führt zur Code-Eingabe" : d + " von " + n + " geschafft") }, [
      el("span", { class: "g-img" }, [
        el("img", { src: opt.bild, alt: "", "aria-hidden": "true", loading: "lazy", width: "1280", height: "720" }),
        opt.nr ? el("span", { class: "g-num", "aria-hidden": "true", text: String(opt.nr) }) : null
      ]),
      el("span", { class: "g-body" }, [
        el("span", { class: "g-name", text: opt.name }),
        el("span", { class: "g-zeile", text: opt.zeile }),
        opt.zu ? schlossZeile() : el("span", { class: "g-meta" }, [gBar(d, n), gCount(d, n, opt.rechts)])
      ]),
      opt.zu ? el("span", { class: "rq-schloss-bild", "aria-hidden": "true" }, [schlossSymbol("rq-schloss gross")]) : null
    ]);
  }
  function gTitel(nr, titel, zeile, list) {
    var d = zaehle(list), n = list.length;
    return el("div", { class: "g-tblock" }, [
      el("div", { class: "g-tbtop" }, [
        nr ? el("span", { class: "g-num gross", "aria-hidden": "true", text: String(nr) }) : null,
        el("div", {}, [el("h1", { text: titel }), zeile ? el("p", { class: "g-tline", text: zeile }) : null])
      ]),
      el("div", { class: "g-tprog" }, [gBar(d, n), gCount(d, n, n + " Fälle")])
    ]);
  }
  function wideKlasse(n, k, cols) {
    var c = "";
    if (n % 2 === 1 && k === n - 1) c += " wide-m";
    if (cols === 3 && n % 3 === 1 && k === n - 1) c += " wide-d";
    return c;
  }

  /* Startseite: 7 Bereichskarten */
  function renderAuswahl() {
    q = null;
    run = null;
    bildschirm(renderAuswahl);
    clear(app);
    setAppView("view-wide");
    app.appendChild(kopfMitFortschritt());
    if (!bereiche.length) { app.appendChild(el("p", { class: "note", text: "Keine Fälle gefunden." })); return; }
    var total = 0;
    bereiche.forEach(function (B) { total += B.alle.length; });
    app.appendChild(el("div", { class: "g-intro" }, [
      el("h2", { text: "Wähle einen Bereich" }),
      el("p", { class: "muted", text: total + " Fälle aus dem Recht-Unterricht, nach Bereichen und Themen geordnet." })
    ]));
    if (demoAn()) app.appendChild(el("section", { class: "rq-demo-box", "aria-labelledby": "rq-demo-h" }, [
      el("h2", { id: "rq-demo-h", text: "Demo · Bereich 1 frei" }),
      el("p", { text: "Bereich 1 „Recht und Staat“ (4 Themen: " + demoThemen.map(function (T) { return T.name; }).join(", ") + ") ist sofort offen. Die Bereiche 2–7 schaltest du mit dem Klassencode deiner Lehrkraft frei." }),
      el("a", { class: "rq-demo-btn", href: "freischalten.html", text: "Klassencode eingeben" })
    ]));
    var grid = el("div", { class: "g-grid" });
    bereiche.forEach(function (B, i) {
      grid.appendChild(gKarte({ nr: B.nr, name: B.name, zeile: B.zeile, bild: B.bild, faelle: B.alle,
        label: "Bereich " + B.nr + ": " + B.name, rechts: B.themen.length === 1 ? null : B.themen.length + " Themen",
        extra: i === bereiche.length - 1 && bereiche.length % 3 === 1 ? " wide" : "", zu: bereichZu(B),
        onclick: function () { renderBereich(B); focusTop(); } }));
    });
    app.appendChild(grid);
    app.appendChild(standardHinweis());
    if (window.RQKanzlei) RQKanzlei.nachStart();
  }

  /* Bereichsseite: Themenkarten; Bereich mit nur einem Thema zeigt die Fälle direkt als Bildkarten */
  function renderBereich(B) {
    q = null; run = null;
    bildschirm(renderBereich, [B]);
    clear(app);
    var eins = B.themen.length === 1;
    setAppView(eins ? "view-thema" : "view-wide");
    app.appendChild(el("div", { class: "playhead" }, [
      el("button", { class: "btn ghost", type: "button", text: "← Alle Bereiche", onclick: function () { renderAuswahl(); focusTop(); } })
    ]));
    app.appendChild(gTitel(B.nr, B.name, B.zeile, B.alle));
    if (eins) {
      var g = el("div", { class: "g-feat g-feat-alle" });
      B.alle.forEach(function (f) { g.appendChild(fallBildKarte(f)); });
      app.appendChild(g);
      if (bereichZu(B)) app.appendChild(codeKnopf());
      app.appendChild(standardHinweis());
      return;
    }
    var n = B.themen.length, cols = (n === 2 || n === 4) ? 2 : 3;
    var grid = el("div", { class: "g-grid g-themen c" + cols });
    B.themen.forEach(function (T, k) {
      grid.appendChild(gKarte({ name: T.name, zeile: T.sub, bild: T.bild, faelle: T.alle,
        label: "Thema: " + T.name, rechts: T.alle.length + " Fälle", extra: wideKlasse(n, k, cols), zu: themaZu(T),
        onclick: themaZu(T) ? function () { zurCodeEingabe("Dieses Thema"); } : function () { renderThema(T); focusTop(); } }));
    });
    app.appendChild(grid);
    if (bereichZu(B)) app.appendChild(codeKnopf());
    app.appendChild(standardHinweis());
  }

  function codeKnopf() {
    return el("p", { class: "rq-code-hinweis" }, [
      el("span", { text: "Diese Fälle sind in der Demo gesperrt. " }),
      el("a", { class: "rq-demo-btn", href: "freischalten.html", text: "Klassencode eingeben" })
    ]);
  }

  /* Bildkarte für Musterfall, großen Fall oder (Bereich mit einem Thema) jeden Fall */
  function fallBildKarte(f) {
    var st = itemState(f.id), b = fallBild(f);
    var art = f.muster ? "Musterfall" : (isKurzfall(f) ? "Fall " + f.kennung : "Großer Fall");
    var badge = f.belohnung && f.belohnung.abzeichen;
    var xp = (f.belohnung && f.belohnung.xp) || 0;
    var meta = isKurzfall(f) && !f.muster ? "Stufe " + f.stufe + " · " + xp + " XP" : f.schritte.length + " Schritte · " + xp + " XP";
    var zu = fallZu(f);
    return el("button", { class: "g-fcard" + (st.done ? " is-done" : "") + (zu ? " rq-gesperrt" : ""), type: "button", "data-fall": f.id,
      onclick: zu ? function () { zurCodeEingabe("Dieser Fall"); } : function () { openFall(f); },
      "aria-label": art + ": " + f.titel + ", " + meta + (st.done ? ", geschafft" : "") + (zu ? ", gesperrt, führt zur Code-Eingabe" : "") }, [
      el("span", { class: "g-fimg" }, [
        b ? el("img", { src: b.src, alt: "", "aria-hidden": "true", loading: "lazy", width: "1280", height: "720" }) : null,
        el("span", { class: "g-ftag " + (f.muster ? "muster" : isKurzfall(f) ? "kurz" : "gross"), text: f.muster ? "Musterfall" : isKurzfall(f) ? f.kennung : "Großer Fall" })
      ]),
      el("span", { class: "g-fbody" }, [
        el("span", { class: "g-ftitle", text: f.titel }),
        el("span", { class: "g-fmeta" }, [
          el("span", { text: meta }),
          zu ? schlossZeile() : st.done ? el("span", { class: "g-ok", text: "✓ geschafft" }) : (badge ? el("span", { text: badge.emoji + " Orden" }) : null)
        ])
      ]),
      zu ? el("span", { class: "rq-schloss-bild", "aria-hidden": "true" }, [schlossSymbol("rq-schloss gross")]) : null
    ]);
  }

  /* Themenseite: Musterfall und großer Fall als Bildkarten, darunter Kurzfälle als ruhige Liste */
  function renderThema(T) {
    if (themaZu(T)) { renderGesperrt("Dieses Thema", T.bereich); return; }
    q = null; run = null;
    bildschirm(renderThema, [T]);
    clear(app);
    setAppView("view-thema");
    var B = T.bereich;
    app.appendChild(el("div", { class: "playhead" }, [
      el("button", { class: "btn ghost", type: "button", text: "← " + B.name, onclick: function () { renderBereich(B); focusTop(); } })
    ]));
    app.appendChild(gTitel(null, T.name, T.sub, T.alle));
    if (T.gross.length) {
      var f = el("div", { class: "g-feat" + (T.gross.length > 1 ? " zwei" : "") });
      T.gross.forEach(function (g) { f.appendChild(fallBildKarte(g)); });
      app.appendChild(f);
    }
    if (T.kurz.length) {
      var rows = el("ul", { class: "g-rows" });
      T.kurz.forEach(function (k) {
        var st = itemState(k.id), xp = (k.belohnung && k.belohnung.xp) || 0;
        var dots = el("span", { class: "g-stufe", "aria-hidden": "true" });
        for (var i = 1; i <= 3; i++) dots.appendChild(el("i", { class: i <= k.stufe ? "on" : "" }));
        var zu = fallZu(k);
        rows.appendChild(el("li", {}, [el("button", { class: "g-row" + (st.done ? " is-done" : "") + (zu ? " rq-gesperrt" : ""), type: "button", "data-fall": k.id,
          onclick: zu ? function () { zurCodeEingabe("Dieser Fall"); } : function () { openFall(k); },
          "aria-label": k.kennung + " " + k.titel + ", Stufe " + k.stufe + ", " + xp + " XP" + (st.done ? ", geschafft" : "") + (zu ? ", gesperrt" : "") }, [
          el("span", { class: "g-rk", text: k.kennung }),
          el("span", { class: "g-rt", text: k.titel }),
          dots,
          zu ? schlossSymbol("rq-schloss zeile") : el("span", { class: "g-chk" + (st.done ? "" : " leer"), "aria-hidden": "true", text: st.done ? "✓" : "" })
        ])]));
      });
      app.appendChild(el("section", { class: "g-kurz", "aria-labelledby": "kurz-h" }, [
        el("div", { class: "g-khead" }, [el("h2", { id: "kurz-h", text: "Kurzfälle" }), el("span", { class: "muted", text: T.kurz.length + " Fälle · Stufe 1 bis 3" })]),
        rows
      ]));
    }
    app.appendChild(standardHinweis());
  }

  function renderGesperrt(was, B) {
    q = null; run = null;
    var ausGebaeude = window.RQ_GEBAEUDE != null && typeof window.RQLernwegGebaeudeZurueck === "function";
    bildschirm(renderAuswahl);
    clear(app);
    setAppView();
    app.appendChild(el("div", { class: "playhead" }, [
      el("button", { class: "btn ghost", type: "button", text: ausGebaeude ? "← Zurück zum Gebäude" : (B ? "← " + B.name : "← Alle Bereiche"), onclick: function () {
        if (ausGebaeude && window.RQLernwegGebaeudeZurueck()) return;
        if (B) renderBereich(B); else renderAuswahl(); focusTop();
      } })
    ]));
    app.appendChild(el("section", { class: "rq-gesperrt-seite fade" }, [
      schlossSymbol("rq-schloss riesig"),
      el("h1", { text: "Gesperrt" }),
      el("p", { text: (was || "Das") + " ist in der Demo gesperrt. Gib den Klassencode deiner Lehrkraft ein, dann sind alle Fälle offen." }),
      el("a", { class: "rq-demo-btn", href: "freischalten.html", text: "Klassencode eingeben" }),
      el("p", {}, [el("button", { class: "btn ghost", type: "button", text: ausGebaeude ? "Zurück zum Gebäude" : "Zurück zur Übersicht", onclick: function () {
        if (ausGebaeude && window.RQLernwegGebaeudeZurueck()) return;
        renderAuswahl(); focusTop();
      } })])
    ]));
  }

  function renderFortschritt() {
    bildschirm(renderFortschritt);
    var xp = totalXp();
    var info = levelInfo(xp);
    var pct = Math.round(info.inLevel / XP_PER_LEVEL * 100);
    var ordenItems = allOrdenItems();
    clear(app);
    setAppView();
    app.appendChild(el("div", { class: "playhead" }, [
      el("button", { class: "btn ghost", type: "button", text: "← Übersicht", onclick: function () { renderAuswahl(); focusTop(); } })
    ]));
    app.appendChild(el("h1", { text: "Mein Fortschritt" }));
    app.appendChild(el("section", { class: "levelbox fade", "aria-label": "Deine Erfahrungspunkte" }, [
      el("div", { class: "levelrow" }, [
        el("span", { class: "leveltitle", text: "Stufe " + info.level + " · " + info.title }),
        el("span", { class: "muted small", text: info.xp + " XP gesamt" })
      ]),
      el("div", { class: "bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(XP_PER_LEVEL),
        "aria-valuenow": String(info.inLevel), "aria-label": "Fortschritt bis zur nächsten Stufe" },
        [el("span", { style: "width:" + pct + "%" })]),
      el("p", { class: "muted small", style: "margin:6px 0 0", text: "Noch " + (XP_PER_LEVEL - info.inLevel) + " XP bis Stufe " + (info.level + 1) + "." })
    ]));
    if (!storageOk) app.appendChild(el("p", { class: "note", text: "Hinweis: Dein Fortschritt kann hier nicht gespeichert werden. Er bleibt nur, solange die Seite offen ist." }));

    app.appendChild(el("h2", { text: "Deine Fälle" }));
    var list = el("div", { class: "list fortschritt-liste" });
    faelle.concat(bausteine).forEach(function (fall) {
      var st = itemState(fall.id);
      var done = !!st.done;
      var art = isBaustein(fall) ? "Ergänzung" : "Fall";
      var zu = fallZu(fall);
      list.appendChild(el("button", { class: "card fortschritt-card" + (zu ? " rq-gesperrt" : ""), type: "button",
        "aria-label": art + ": " + fall.titel + ", " + (done ? "geschafft" : "offen") + (zu ? ", gesperrt, führt zur Code-Eingabe." : ". Öffnen."),
        onclick: zu ? function () { zurCodeEingabe("Dieser Fall"); } : function () { openFall(fall, "fortschritt"); } }, [
        el("div", { class: "cardhead" }, [
          el("span", { class: "tag recht", text: art }),
          zu ? schlossZeile("Gesperrt") : el("span", { class: "status " + (done ? "done" : "neu"), text: done ? "✓ geschafft" : "offen" })
        ]),
        el("div", { class: "cardtitle", text: fall.titel }),
        el("div", { class: "cardmeta" }, [
          el("span", { text: done ? ("Bestes Ergebnis: " + (st.bestXp || 0) + " XP") : "Noch nicht gespielt" })
        ])
      ]));
    });
    app.appendChild(list);

    app.appendChild(el("h2", { text: "Deine Orden" }));
    var shelf = el("div", { class: "shelf", role: "list" });
    allOrdenItems().forEach(function (fall) {
      var b = fall.belohnung && fall.belohnung.abzeichen;
      if (!b) return;
      var got = !!itemState(fall.id).done;
      shelf.appendChild(el("div", { class: "badge" + (got ? "" : " locked"), role: "listitem",
        "aria-label": got ? ("Orden " + b.name + ", erhalten") : ("Orden " + b.name + ", noch nicht erhalten, in: " + fall.titel) }, [
        el("div", { class: "em", "aria-hidden": "true", text: got ? b.emoji : "?" }),
        el("div", { text: b.name }),
        got ? null : el("div", { class: "muted small", text: "In: " + fall.titel })
      ]));
    });
    app.appendChild(shelf);

    var confirmBox = el("div", { class: "panel", hidden: true, role: "alertdialog", "aria-labelledby": "rs-t" }, [
      el("p", { id: "rs-t", text: "Willst du deinen Fortschritt wirklich löschen? Alle XP und Orden sind dann weg." }),
      el("div", { class: "actions" }, [
        el("button", { class: "btn secondary", type: "button", text: "Abbrechen", onclick: function () { confirmBox.hidden = true; resetBtn.hidden = false; resetBtn.focus(); } }),
        el("button", { class: "btn danger", type: "button", text: "Ja, löschen", onclick: function () { resetProgress(); renderFortschritt(); focusTop(); } })
      ])
    ]);
    var resetBtn = el("button", { class: "btn ghost", type: "button", text: "Fortschritt zurücksetzen",
      onclick: function () { resetBtn.hidden = true; confirmBox.hidden = false; confirmBox.querySelector("button").focus(); } });
    app.appendChild(el("footer", {}, [
      resetBtn,
      confirmBox,
      el("p", { class: "muted small", text: "Dein Fortschritt bleibt nur auf diesem Gerät. Es gibt kein Konto und keine Rangliste." })
    ]));
  }

  function openedFromFortschritt() {
    return !!(run && run.from === "fortschritt");
  }
  function goUebersicht() {
    if (openedFromFortschritt()) { renderFortschritt(); focusTop(); }
    else zurueckZumOrt();
  }
  function langListe() {
    return faelle.concat(bausteine);
  }
  function nextLangfall() {
    var list = langListe(), pos = -1, i, ni, cand;
    for (i = 0; i < list.length; i++) if (list[i].id === q.id) { pos = i; break; }
    if (pos < 0) return null;
    for (ni = 1; ni <= list.length; ni++) {
      cand = list[(pos + ni) % list.length];
      if (cand.id !== q.id && !itemState(cand.id).done && !fallZu(cand)) return cand;
    }
    return null;
  }

  function openFall(fall, from) {
    if (fallZu(fall)) { renderGesperrt("Dieser Fall", ortVon[fall.id] ? ortVon[fall.id].bereich : null); focusTop(); return; }
    bildschirm(null);
    q = fall;
    run = { step: 0, xp: 0, stepXp: stepXpList(q), view: "step", from: from || null, vorher: !!itemState(fall.id).done, doneSteps: [] };
    renderStep();
    focusTop();
  }

  function stepState(idx) {
    if (!run.doneSteps) run.doneSteps = [];
    return run.doneSteps[idx] || null;
  }
  function collectOptMeta() {
    var wrongs = [], order = [];
    var root = document.querySelector('#app .options[aria-label="Antworten"]');
    if (!root) return { wrongTexts: wrongs, order: order };
    Array.prototype.forEach.call(root.querySelectorAll("button.opt"), function (x) {
      var t = x.getAttribute("data-opt");
      if (!t) return;
      order.push(t);
      if (x.classList.contains("wrong")) wrongs.push(t);
    });
    return { wrongTexts: wrongs, order: order };
  }
  function saveStepProgress(idx, patch) {
    if (!run.doneSteps) run.doneSteps = [];
    run.doneSteps[idx] = Object.assign({}, run.doneSteps[idx] || {}, patch);
  }

  var xpAnsageLive = el("div", { id: "xp-ansage", class: "sr-only", role: "status", "aria-live": "polite", "aria-atomic": "true" });
  document.body.appendChild(xpAnsageLive);
  var xpAnsageTimer = 0;

  function xpAnsage(pill, gewonnen, ansagen) {
    xpAnsageLive.textContent = "";
    clearTimeout(xpAnsageTimer);
    var text = Number(gewonnen) === 1 ? "1 Erfahrungspunkt erhalten" : gewonnen + " Erfahrungspunkte erhalten";
    pill.textContent = "+" + gewonnen + " XP";
    pill.setAttribute("aria-label", text);
    pill.hidden = false;
    if (ansagen) {
      xpAnsageTimer = setTimeout(function () { xpAnsageLive.textContent = text; }, 150);
    }
  }

  function ohneXpZusatz(text) {
    return String(text).replace(/\s*\(\s*\+\s*\d+\s*XP\s*\)/gi, "").trim();
  }

  function renderStep() {
    var s = q.schritte[run.step];
    var saved = stepState(run.step);
    var tries = (saved && saved.tries) ? saved.tries : 0;
    var solved = !!(saved && saved.solved);
    var reviewDone = !s.wiederholung || solved;
    clear(app);
    setAppView("view-step");
    run.view = "step";
    playHeader().forEach(function (n) { app.appendChild(n); });
    if (s.abschnitt) app.appendChild(el("p", { class: "abschnitt", text: s.abschnitt }));
    if (run.step === 0) {
      if (isKurzfall(q) && q.vorab_hinweis && q.vorab_hinweis !== STANDARD_HINWEIS) {
        app.appendChild(el("div", { class: "notice", role: "note" }, [
          el("p", { style: "margin:0", text: q.vorab_hinweis })
        ]));
      }
    }
    var visual = el("div", { class: "step-visual" });
    if (hatEigeneBilder(q)) {
      var stImg = stepImage(run.step);
      if (stImg) visual.appendChild(stImg);
    }
    if (isKurzfall(q) && !hatEigeneBilder(q) && isFirstVerhandlung(run.step)) {
      var vImg = sceneImage("verfahren") || sceneImage("verhandlung");
      if (vImg) visual.appendChild(vImg);
    }
    if (run.step === 0 && !hatEigeneBilder(q)) {
      var startImg = sceneImage("start");
      if (startImg) visual.appendChild(startImg);
    }
    var fallBox = buildFalltext();
    if (fallBox) {
      var copy = el("div", { class: "step-copy" });
      copy.appendChild(fallBox);
      visual.appendChild(copy);
    }

    var ask = el("div", { class: "step-ask", id: "ausgangsfrage" });
    ask.appendChild(buildFrage());
    app.appendChild(el("div", { class: "step-layout" }, [visual, ask]));

    var feedback = el("div", { class: "feedback", role: "status", "aria-live": "polite" });
    var hintBox = el("div", { class: "hint", hidden: true });
    var options = el("div", { class: "options", role: "group", "aria-label": "Antworten" });
    var theoryWrap = el("div", { class: "theory-wrap", hidden: true });
    var letzterKurz = isKurzfall(q) && !isBaustein(q) && run.step + 1 >= q.schritte.length;
    var nextLabel = run.step + 1 < q.schritte.length ? "Weiter →" : (letzterKurz ? "Nächster Fall →" : "Zum Abschluss →");
    function snapshotOpenStep() {
      if (solved) return;
      saveStepProgress(run.step, Object.assign({ solved: false, tries: tries }, collectOptMeta()));
    }
    function goPrevStep() {
      if (run.step <= 0) return;
      snapshotOpenStep();
      run.step--;
      renderStep();
      focusTop();
    }
    function goNext() {
      run.step++;
      if (run.step < q.schritte.length) renderStep();
      else if (isBaustein(q)) renderAbschluss();
      else if (isKurzfall(q)) { abschlussDirekt(); return; }
      else renderEndkarte();
      focusTop();
    }
    function proceedNext() {
      if (!solved) {
        solved = true;
        setMainDisabled(true);
      }
      goNext();
    }
    var nextBtn = el("button", { class: "btn", type: "button", hidden: true, text: nextLabel, onclick: proceedNext });
    var nextFloat = el("button", { class: "btn next-float", type: "button", hidden: true, text: "Weiter →", "aria-label": nextLabel, onclick: proceedNext });
    var xpPill = el("span", { class: "xppill", role: "img", hidden: true });
    var hintBtn = s.hinweis ? el("button", { class: "btn secondary", type: "button", text: "💡 Hinweis",
      onclick: function () { hintBox.textContent = "💡 " + s.hinweis; hintBox.hidden = false; hintBtn.hidden = true; } }) : null;
    var actions = el("div", { class: "actions step-actions" + (hintBtn ? " is-active" : "") }, [hintBtn || el("span"), el("span", { class: "nextwrap" }, [xpPill, nextBtn])]);
    if (hintBtn) app.classList.add("has-step-actions");
    function revealNext() {
      nextBtn.hidden = false;
      nextFloat.hidden = false;
      actions.classList.add("is-active");
      app.classList.add("has-step-actions");
      watchNextFloat(nextFloat);
      try { nextBtn.focus({ preventScroll: true }); } catch (e) { nextBtn.focus(); }
      /* Laptop: liegt „Weiter“ trotzdem unter dem sichtbaren Bereich (sehr niedriges Fenster), automatisch ins Bild holen. */
      if (window.matchMedia && window.matchMedia("(min-width: 1000px)").matches) {
        setTimeout(function () {
          var r = nextBtn.getBoundingClientRect();
          if (r.bottom > window.innerHeight - 8) {
            try { nextBtn.scrollIntoView({ block: "end", behavior: "smooth" }); } catch (e2) { nextBtn.scrollIntoView(false); }
          }
        }, 60);
      }
    }

    function setMainDisabled(dis) {
      Array.prototype.forEach.call(options.querySelectorAll("button"), function (x) {
        if (x.classList.contains("wrong") || solved) { x.disabled = true; return; }
        x.disabled = dis;
        if (dis) x.setAttribute("aria-disabled", "true");
        else x.removeAttribute("aria-disabled");
      });
    }

    function showTheoryThenReview() {
      if (!s.theorie && !s.wiederholung) return;
      theoryWrap.hidden = false;
      clear(theoryWrap);
      if (s.theorie) {
        theoryWrap.appendChild(el("div", { class: "theorie" }, [
          el("h3", { text: "Theorie" }),
          setRich(el("p", { style: "margin:0" }), s.theorie)
        ]));
      }
      if (s.wiederholung) {
        var w = s.wiederholung;
        var wFb = el("div", { class: "feedback", role: "status", "aria-live": "polite" });
        var wOpts = el("div", { class: "options", role: "group", "aria-label": "Wiederholung" });
        theoryWrap.appendChild(el("div", { class: "wiederholung" }, [
          el("h3", { text: "Wiederholung" }),
          el("p", { text: w.frage }),
          wOpts,
          wFb
        ]));
        shuffle(w.optionen).forEach(function (opt) {
          var b = el("button", { class: "opt", type: "button" }, [opt.text]);
          b.addEventListener("click", function () {
            if (reviewDone) return;
            if (opt.richtig) {
              reviewDone = true;
              b.classList.add("right");
              b.insertBefore(el("span", { class: "mark", "aria-hidden": "true", text: "✓" }), b.firstChild);
              Array.prototype.forEach.call(wOpts.querySelectorAll("button"), function (x) { x.disabled = true; });
              wFb.className = "feedback ok";
              wFb.textContent = "✓ Richtig. Versuch die Ausgangsfrage noch einmal, um Erfahrungspunkte zu sammeln, oder geh gleich weiter.";
              var reviewNav = el("div", { class: "review-actions" }, [
                el("button", { class: "btn secondary", type: "button", text: "Ausgangsfrage nochmal", onclick: function () {
                  var target = document.getElementById("ausgangsfrage");
                  if (!target) return;
                  try { target.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { target.scrollIntoView(); }
                } }),
                el("button", { class: "btn", type: "button", text: "Weiter →", "aria-label": nextLabel, onclick: proceedNext })
              ]);
              wFb.parentNode.appendChild(reviewNav);
              setMainDisabled(false);
              revealNext();
              try { reviewNav.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e3) {}
            } else {
              b.classList.add("wrong");
              b.disabled = true;
              b.insertBefore(el("span", { class: "mark", "aria-hidden": "true", text: "↺" }), b.firstChild);
              wFb.className = "feedback warn";
              wFb.textContent = "↺ Noch nicht. Versuch es nochmal.";
            }
          });
          wOpts.appendChild(b);
        });
        setMainDisabled(true);
      }
      try { theoryWrap.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
    }

    function zeigeKurzAbschluss() {
      if (q.muster && ABSCHLUSS_MERKSAETZE[q.id]) {
        kurzfallAbschliessen();
        run.step = q.schritte.length;
        renderAbschluss();
        focusTop();
        return;
      }
      kurzfallAbschliessen();
      var schon = feedback.textContent || "";
      var qline = quellenNochNichtGezeigt(schon);
      if (qline && !feedback.parentNode.querySelector(".sources.im-feedback")) {
        var sp = setRich(el("p", { class: "sources im-feedback" }), qline, { nurParagraphen: true });
        feedback.parentNode.insertBefore(sp, feedback.nextSibling);
      }
      if (Array.isArray(q.hauptnormen) && q.hauptnormen.length) {
        actions.parentNode.insertBefore(hauptnormenAbschluss("sources abschluss-hauptnormen"), actions);
      }
      if (q.rechtsstand) {
        actions.parentNode.insertBefore(el("p", { class: "abschluss-rechtsstand", text: "Rechtsstand: " + q.rechtsstand }), actions);
      }
      var nextFall = naechsterOffenerFall();
      var leftLabel = openedFromFortschritt() ? "← Übersicht" : (window.RQ_GEBAEUDE != null ? "Zurück zum Gebäude" : (ortVon[q.id] ? (einThema(ortVon[q.id]) ? "Zum Bereich" : "Zum Thema") : "← Übersicht"));
      nextBtn.hidden = true;
      nextFloat.hidden = true;
      var alt = actions.querySelector(".kurz-ende-nav");
      if (alt) alt.remove();
      var nav = el("div", { class: "kurz-ende-nav" }, [
        el("button", { class: nextFall ? "btn secondary" : "btn", type: "button", text: leftLabel, onclick: function () { goUebersicht(); } }),
        nextFall ? el("button", { class: "btn", type: "button", text: "Nächster Fall →", onclick: function () { openFall(nextFall, run.from); focusTop(); } }) : null
      ]);
      actions.appendChild(nav);
      actions.classList.add("is-active", "kurz-ende");
      app.classList.add("has-step-actions");
    }

    var opts = (s.optionen || []).slice();
    if (saved && saved.order && saved.order.length) {
      opts.sort(function (a, b) {
        var ia = saved.order.indexOf(a.text), ib = saved.order.indexOf(b.text);
        if (ia < 0) ia = 99;
        if (ib < 0) ib = 99;
        return ia - ib;
      });
    } else {
      opts = shuffle(opts);
    }
    opts.forEach(function (opt) {
      var origIdx = (s.optionen || []).indexOf(opt);
      var optLabel = spText("opt_text", opt.text, run.step, origIdx);
      var b = el("button", { class: "opt", type: "button", "data-opt": opt.text }, [optLabel]);
      b.addEventListener("click", function () {
        if (solved) return;
        if (s.wiederholung && !reviewDone && tries > 0) return;
        tries++;
        if (opt.richtig) {
          solved = true;
          var gained = stepGain(run.stepXp[run.step], tries);
          run.xp += gained;
          noteXp(q, run.xp);
          saveStepProgress(run.step, Object.assign({ solved: true, tries: tries, gained: gained, rightText: opt.text }, collectOptMeta()));
          b.classList.add("right");
          b.insertBefore(el("span", { class: "mark", "aria-hidden": "true", text: "✓" }), b.firstChild);
          xpAnsage(xpPill, gained, true);
          var cnt = document.getElementById("xpcount");
          if (cnt) cnt.textContent = headerXpLabel();
          if (window.RQErfolge) RQErfolge.antwort(true, tries === 1);
          setMainDisabled(true);
          feedback.className = "feedback ok";
          setRich(feedback, "✓ " + ohneXpZusatz(spText("opt_feedback", opt.feedback || "Richtig!", run.step, origIdx)));
          if (hintBtn) hintBtn.hidden = true;
          if (letzterKurz) zeigeKurzAbschluss();
          else revealNext();
        } else {
          b.classList.add("wrong");
          b.disabled = true;
          if (window.RQErfolge) RQErfolge.antwort(false);
          b.insertBefore(el("span", { class: "mark", "aria-hidden": "true", text: "↺" }), b.firstChild);
          feedback.className = "feedback warn";
          setRich(feedback, "↺ " + ohneXpZusatz(spText("opt_feedback", opt.feedback || "Noch nicht ganz.", run.step, origIdx)) + " Versuch es nochmal (dann gibt es die halben XP).");
          saveStepProgress(run.step, Object.assign({ solved: false, tries: tries }, collectOptMeta()));
          if (!reviewDone || !s.wiederholung) showTheoryThenReview();
        }
      });
      options.appendChild(b);
    });

    if (saved) {
      Array.prototype.forEach.call(options.querySelectorAll("button.opt"), function (x) {
        var t = x.getAttribute("data-opt");
        if (saved.solved && t === saved.rightText) {
          x.classList.add("right");
          if (!x.querySelector(".mark")) x.insertBefore(el("span", { class: "mark", "aria-hidden": "true", text: "✓" }), x.firstChild);
        } else if (saved.wrongTexts && saved.wrongTexts.indexOf(t) >= 0) {
          x.classList.add("wrong");
          x.disabled = true;
          if (!x.querySelector(".mark")) x.insertBefore(el("span", { class: "mark", "aria-hidden": "true", text: "↺" }), x.firstChild);
        }
      });
      if (saved.solved) {
        setMainDisabled(true);
        var rightOpt = null;
        (s.optionen || []).forEach(function (o) { if (o.richtig) rightOpt = o; });
        feedback.className = "feedback ok";
        var shownGain = saved.gained;
        setRich(feedback, "✓ " + ohneXpZusatz((rightOpt && rightOpt.feedback) || "Richtig!"));
        if (hintBtn) hintBtn.hidden = true;
        if (shownGain != null) { xpAnsage(xpPill, shownGain, false); }
        if (letzterKurz) zeigeKurzAbschluss();
        else revealNext();
      }
    }

    ask.appendChild(options);
    /* Rückmeldung, Theorie und Weiter in eigener Spalte (am Laptop rechts neben den Antworten, am Handy wie bisher darunter). */
    ask.appendChild(el("div", { class: "step-side" }, [hintBox, feedback, theoryWrap, actions]));
    if (run.step > 0) {
      app.appendChild(el("div", { class: "fallkopf-voriger" }, [
        el("button", {
          class: "btn-back", type: "button",
          "aria-label": "Zurück zum vorigen Schritt",
          text: "← Voriger Schritt",
          onclick: function () { goPrevStep(); }
        })
      ]));
    }
    app.appendChild(nextFloat);
  }

  var ABSCHLUSS_MERKSAETZE = {
    "recht-fall1-getraenk": [
      "Herr Kasimir R. ist schuldig des Mordes nach § 75 Strafgesetzbuch (StGB). Fiktiv: 15 Jahre Freiheitsstrafe (Strafrahmen: 10 bis 20 Jahre oder lebenslang).",
      "Video und Zeugen zeigen: Er griff gezielt an und wollte töten. Das ist Vorsatz (§ 5 Abs 1 Strafgesetzbuch [StGB]), keine Fahrlässigkeit. Seine heftige Wut war nicht allgemein begreiflich, denn dreimal das falsche Getränk bringt einen rechtstreuen Durchschnittsmenschen nicht in einen solchen Ausnahmezustand.",
      "Deshalb war es kein Totschlag (§ 76 Strafgesetzbuch [StGB]), sondern Mord (§ 75 StGB). In Deutschland wäre das nach § 211 Strafgesetzbuch [StGB] (niedriger Beweggrund) zu prüfen – hier gilt österreichisches Recht."
    ],
    "recht-fall2-fahrrad": [
      "Bastian W. ist schuldig des Diebstahls nach § 127 Strafgesetzbuch (StGB). Fiktiv: Geldstrafe von 60 Tagessätzen (Strafrahmen: bis 6 Monate Freiheitsstrafe oder Geldstrafe bis 360 Tagessätze).",
      "Verloren ist nur, was niemand mehr in seiner Gewalt hat. Frau Ilvy H. hatte das Rad nur kurz abgestellt und damit noch Gewahrsam. Bastian hatte gesehen, wie sie es hinlegte.",
      "Er nahm das Rad weg und behielt es, um sich zu bereichern: Das ist Diebstahl, keine Fundunterschlagung. Der Wert liegt unter 5.000 Euro, daher ist es kein schwerer Diebstahl."
    ],
    "recht-fall3-onlineshop": [
      "Ole B. wird vom Vorwurf des Betrugs freigesprochen und erhält keine Strafe.",
      "Ole hatte die Ware bestellt und bezahlt und wollte liefern. Er täuschte Mira nicht über Tatsachen und hatte nicht den Vorsatz, sich unrechtmäßig zu bereichern.",
      "Nicht jede ausgebliebene Lieferung ist Betrug: Dafür braucht es eine vorsätzliche Täuschung. Die verspätete Lieferung betrifft den Kaufvertrag und damit das Zivilrecht."
    ],
    "recht-fall4-auto": [
      "Cornelius P. ist schuldig der schweren Sachbeschädigung nach § 126 Abs 1 Z 7 Strafgesetzbuch (StGB). Fiktiv: 4 Monate Freiheitsstrafe, bedingt nachgesehen mit 3 Jahren Probezeit (§ 43 Strafgesetzbuch [StGB]; Strafrahmen bis 2 Jahre).",
      "Er hat das Auto der Nachbarin vorsätzlich zerkratzt. Der Schaden beträgt 6.300 Euro: Über 5.000 Euro ist es schwere Sachbeschädigung (§ 126 Abs 1 Z 7 Strafgesetzbuch [StGB]).",
      "Rache ist nie eine Rechtfertigung."
    ],
    "recht-fall5-kontaktrecht": [
      "Einigung, vom Gericht als Niederschrift aufgenommen (§ 109 Abs 1 Außerstreitgesetz [AußStrG]): Joris ist jeden zweiten Sonntag ganztags und jeden Mittwoch nach der Schule beim Vater.",
      "Joris und beide Eltern haben ein Recht auf regelmäßige Kontakte (§ 187 Abs 1 Allgemeines bürgerliches Gesetzbuch [ABGB]). Leitend ist das Kindeswohl (§ 138 Allgemeines bürgerliches Gesetzbuch [ABGB]); die Wünsche des 14-jährigen Joris sind besonders zu berücksichtigen.",
      "Beide Eltern müssen alles unterlassen, was das Verhältnis von Joris zum anderen Elternteil beeinträchtigt (§ 159 Allgemeines bürgerliches Gesetzbuch [ABGB])."
    ],
    "recht-fall6-volljaehrig": [
      "Jeder Mensch ist ab der Geburt rechtsfähig, ab 18 voll geschäftsfähig (§ 16, § 21 Abs 2 Allgemeines bürgerliches Gesetzbuch [ABGB]). Smilla kann daher ab 18 Verträge allein schließen.",
      "Ohne Zustimmung der Eltern ist Mias Ratenkauf schwebend unwirksam (§ 170 Abs 1, § 865 Abs 4 Allgemeines bürgerliches Gesetzbuch [ABGB]). Bens Eis ist gültig gekauft, denn kleine Alltagsgeschäfte werden mit dem Bezahlen wirksam (§ 170 Abs 3 Allgemeines bürgerliches Gesetzbuch [ABGB]).",
      "In der Rechtsordnung geht die höhere Stufe vor."
    ],
    "recht-fall7-verfassung": [
      "Österreich ist eine demokratische Republik, das Recht geht vom Volk aus (Art 1 Bundes-Verfassungsgesetz [B-VG]). Das Volk wählt den Nationalrat; der Nationalrat beschließt mit dem Bundesrat die Gesetze.",
      "Ein Gesetz gilt erst nach der Beurkundung durch den Bundespräsidenten und der Kundmachung im Bundesgesetzblatt (Art 47 bis 49 Bundes-Verfassungsgesetz [B-VG]).",
      "Der Verfassungsgerichtshof wacht über die Verfassung und kann verfassungswidrige Gesetze aufheben (Art 140 Bundes-Verfassungsgesetz [B-VG])."
    ],
    "recht-fall8-onlinekauf": [
      "Der Kaufvertrag kam mit dem Klick und der Annahme zustande (§ 861 Allgemeines bürgerliches Gesetzbuch [ABGB]). Nach dem Verbrauchergewährleistungsgesetz (VGG) muss der Shop Max den Lautsprecher reparieren oder austauschen.",
      "Der Mangel zeigt sich im ersten Jahr, daher wird vermutet, dass er schon bei der Übergabe da war (§ 11 Verbrauchergewährleistungsgesetz [VGG]). Es gibt 14 Tage Rücktritt ohne Grund und zwei Jahre Gewährleistung bei Mängeln.",
      "Gewährleistung leistet der Verkäufer; gegenüber Verbrauchern ist sie zwingend (§ 3, § 12 Verbrauchergewährleistungsgesetz [VGG]). Der Ausschluss in den AGB gilt daher nicht."
    ],
    "recht-fall9-kaution": [
      "Herr G. ist Eigentümer, Leyla war berechtigte Mieterin (§ 354, § 1090 Allgemeines bürgerliches Gesetzbuch [ABGB]). Die Wohnung ist ein geschützter Bereich: Ohne wichtigen Grund durfte er sie nicht betreten, und er hätte seinen Besuch grundsätzlich ankündigen müssen (§ 8 Abs 2 Mietrechtsgesetz [MRG]).",
      "Herr G. muss Leyla die Kaution von drei Monatsmieten unverzüglich samt Zinsen zurückzahlen (§ 16b Abs 2 Mietrechtsgesetz [MRG]).",
      "Für normale Abnützung haftet Leyla nicht, daher darf er dafür nichts abziehen (§ 1111 Allgemeines bürgerliches Gesetzbuch [ABGB])."
    ],
    "recht-fall10-arbeit": [
      "Samira hat einen gültigen Arbeitsvertrag: Er ist formfrei, ein fehlender Dienstzettel ändert daran nichts (§ 1151 Allgemeines bürgerliches Gesetzbuch [ABGB], § 2 Abs 1 Arbeitsvertragsrechts-Anpassungsgesetz [AVRAG]). Ihr stehen Anmeldung, Überstundenzuschläge, Entgeltfortzahlung und Kündigungsentschädigung zu; das sind Rechte, keine Geschenke.",
      "Überstunden über 40 Wochenstunden sind mit 50 Prozent Zuschlag abzugelten (§ 3, § 10 Arbeitszeitgesetz [AZG]). Der Urlaub beträgt fünf Wochen pro Jahr (§ 2 Urlaubsgesetz [UrlG]).",
      "Eine Entlassung ohne wichtigen Grund führt zu einer Kündigungsentschädigung (§ 1162b Allgemeines bürgerliches Gesetzbuch [ABGB]; für Angestellte § 29 Angestelltengesetz [AngG])."
    ],
    "recht-fall11-moped": [
      "Zivilrecht: Felix hat den Schaden fahrlässig verursacht und muss ihn ersetzen; zuerst zahlt seine Haftpflichtversicherung (§ 1295 Allgemeines bürgerliches Gesetzbuch [ABGB], § 26 KHVG).",
      "Strafrecht: Felix ist nicht strafbar, denn fahrlässige Sachbeschädigung ist nicht strafbar (§ 7 Abs 1, § 125 Strafgesetzbuch [StGB]). Ein kleiner Unfall kann strafrechtlich relevant sein, wenn er vorsätzlich verursacht wurde oder jemand verletzt ist.",
      "Verwaltungsrecht (Straßenverkehrsordnung [StVO], Führerschein): Für das Fahren mit 0,3 Promille bekommt Felix eine Verwaltungsstrafe, weil er die Grenze von 0,1 Promille überschritten hat (§ 18 Abs 5, § 37 Abs 1 FSG). Da er angehalten und die Polizei verständigt hat, gibt es keine Strafe wegen Fahrerflucht."
    ],
    "recht-fall12-gewerbe": [
      "Mirella startet als Einzelunternehmerin und meldet Nagelstudio und Handel an; dafür reicht die Anmeldung freier Gewerbe (§ 5, § 339 GewO). Später prüft sie eine KG oder GmbH.",
      "Eine GmbH scheitert am Start am Mindeststammkapital von 10.000 Euro (§ 6 Gesetz über Gesellschaften mit beschränkter Haftung [GmbHG]). Kläre zuerst das Gewerbe und wähle dann die Rechtsform: Klein anfangen ist kein Makel, aber du musst die Haftung kennen.",
      "Im Online-Shop gelten die Impressumspflicht und die Verbraucherrechte (§ 5 E-Commerce-Gesetz [ECG], § 11 Fern- und Auswärtsgeschäfte-Gesetz [FAGG])."
    ],
    "recht-fall13-erbe": [
      "Das getippte Testament ohne Zeugen ist ungültig. Ohne gültiges Testament gilt die gesetzliche Erbfolge: Ehepartnerin und Kinder erben, für Petra tritt Sophie ein (§§ 732, 733, 744 Abs 1 Allgemeines bürgerliches Gesetzbuch [ABGB]). Ehepartner und Kinder sind durch Erbquote und Pflichtteil geschützt.",
      "Hilde, Werner und Sophie erben je ein Drittel; Hilde darf im Haus wohnen bleiben. Gartenarbeit begründet weder ein Erbrecht noch ein Pflegevermächtnis (§ 677 Allgemeines bürgerliches Gesetzbuch [ABGB]).",
      "Die minderjährige Sophie wird von der Person mit der Obsorge vertreten; wichtige Schritte brauchen die Genehmigung des Gerichts (§ 158 Abs 1, § 167 Abs 3 Allgemeines bürgerliches Gesetzbuch [ABGB])."
    ],
    "recht-fall14-eu": [
      "Als Unionsbürger hat Jonas Arbeitnehmerfreizügigkeit: Er darf ohne Visum und ohne Arbeitserlaubnis in den Niederlanden arbeiten (Art 45 Vertrag über die Arbeitsweise der Europäischen Union [AEUV]).",
      "Arbeitet er in den Niederlanden, ist er in der Regel dort sozialversichert (VO (EG) 883/2004).",
      "EU-Recht und österreichisches Recht greifen ineinander. Die EU handelt nur in übertragenen Bereichen, dort hat ihr Recht aber Vorrang (Art 5 EUV, Costa/ENEL)."
    ],
    "recht-fall15-ratenkauf": [
      "Eine Mahnung ist kein Exekutionstitel und erlaubt allein keine Pfändung (§ 1 Exekutionsordnung [EO]). Gegen den Zahlungsbefehl kann binnen vier Wochen Einspruch erhoben werden (§ 248 Abs 2 Zivilprozessordnung [ZPO]); nach Einspruch und Urteil hat der Händler einen Exekutionstitel.",
      "Bei der Gehaltspfändung bleibt Nico das Existenzminimum (§ 291a Exekutionsordnung [EO]).",
      "Ist Nico zahlungsunfähig, kann er beim Bezirksgericht ein Schuldenregulierungsverfahren beantragen, weil er kein Unternehmen betreibt (§ 182 Abs 1 Insolvenzordnung [IO])."
    ],
    "recht-fall16-foto": [
      "Mara kann verlangen, dass das peinliche Foto nicht weiter verbreitet wird, und die Löschung verlangen: Ein Bildnis darf nicht öffentlich zugänglich gemacht werden, wenn berechtigte Interessen verletzt werden (§ 78 Abs 1 Urheberrechtsgesetz [UrhG]).",
      "Die wochenlange Belästigung über Telekommunikation oder ein Computersystem kann strafbares Cybermobbing sein (§ 107c Abs 1 Strafgesetzbuch [StGB]).",
      "Mara hat ein Auskunftsrecht über ihre gespeicherten Daten (Art 15 Datenschutz-Grundverordnung [DSGVO])."
    ],
    "recht-fall17-vorsorge": [
      "Zuerst gilt eine wirksame Vorsorgevollmacht; sie ist wirksam, wenn der Vorsorgefall eingetragen ist (§ 245 Abs 1, § 260 Allgemeines bürgerliches Gesetzbuch [ABGB]).",
      "Danach kommt die gewählte Erwachsenenvertretung infrage, wenn die Person die Bedeutung der Vertretung noch in Grundzügen versteht (§ 264 Allgemeines bürgerliches Gesetzbuch [ABGB]). Sonst können nächste Angehörige gesetzlich vertreten (§ 268 Allgemeines bürgerliches Gesetzbuch [ABGB]); erst wenn das nicht geht, bestellt das Gericht (§ 271 ABGB).",
      "Die Patientenverfügung regelt, welche medizinischen Behandlungen abgelehnt werden, nicht die Vertretung (§ 2 Abs 1 Patientenverfügungs-Gesetz [PatVG])."
    ],
    "rq-M1": [
      "Sich anders zu entscheiden ist kein wichtiger Grund für den Rücktritt. Marko trifft kein Verschulden.",
      "Nach § 46 Allgemeines bürgerliches Gesetzbuch (ABGB) hat nur der nicht schuldige Teil Anspruch auf Ersatz des wirklichen Schadens, nicht Sandra."
    ],
    "rq-M2": [
      "Tritt ein Mangel wieder auf, obwohl der Unternehmer versucht hat, ihn zu beheben, kann der Verbraucher den Preis mindern oder den Vertrag auflösen (§ 12 Abs 4 Z 5 Verbrauchergewährleistungsgesetz [VGG]).",
      "Der Bildschirmausfall ist nicht nur geringfügig (§ 12 Abs 5 VGG)."
    ],
    "rq-M3": [
      "Das Zeugnis bestätigt Dauer und Art der Tätigkeit (§ 1163 Abs 1 Allgemeines bürgerliches Gesetzbuch [ABGB]).",
      "Anmerkungen, die die neue Stellensuche erschweren, sind im Zeugnis unzulässig (§ 1163 Abs 1 Allgemeines bürgerliches Gesetzbuch [ABGB])."
    ]
  };

  function renderEndkarte() {
    run.step = q.schritte.length;
    renderAbschluss();
  }

  function merksatzKnoten(text) {
    var node = setRich(el("li", {}), text);
    if (q.id === "recht-fall17-vorsorge") direkteNormlinks(node);
    return node;
  }

  function kurzfallAbschliessen() {
    if (!run || !q) return;
    recordProgress(q, run.xp);
    var ort = ortVon[q.id];
    if (window.RQErfolge && !run.vorher && !run.gefeiert) {
      run.gefeiert = true;
      if (q.muster) RQErfolge.muster();
      else if (ort && ort.alle.indexOf(q) >= 0 && ort.alle.every(function (f) { return itemState(f.id).done; })) RQErfolge.kapitel(ort.name);
    }
  }
  function naechsterOffenerFall() {
    var ort = ortVon[q.id], nextFall = null;
    if (openedFromFortschritt() || !ort) {
      nextFall = nextLangfall();
    } else {
      var tl = ort.alle, p = tl.indexOf(q);
      for (var ni = 1; ni <= tl.length; ni++) {
        var cand = tl[(p + ni) % tl.length];
        if (cand !== q && !itemState(cand.id).done && !fallZu(cand)) { nextFall = cand; break; }
      }
      if (!nextFall) {
        var reihe = ort.bereich.alle;
        for (var nj = reihe.indexOf(tl[tl.length - 1]) + 1; nj > 0 && nj < reihe.length; nj++) {
          if (reihe[nj] !== q && !itemState(reihe[nj].id).done && !fallZu(reihe[nj])) { nextFall = reihe[nj]; break; }
        }
      }
    }
    return nextFall;
  }
  function abschlussDirekt() {
    kurzfallAbschliessen();
    var nextFall = naechsterOffenerFall();
    if (nextFall) openFall(nextFall, run.from);
    else goUebersicht();
  }
  function quellenNochNichtGezeigt(feedbackText) {
    var quellen = Array.isArray(q.quellen) ? q.quellen : [];
    if (!quellen.length) return "";
    var hay = String(feedbackText || "").toLowerCase();
    var fehlend = quellen.filter(function (src) {
      var marks = String(src).match(/(?:§+|Art\.?)\s*\d+[a-z]?/gi) || [];
      if (!marks.length) return hay.indexOf(String(src).toLowerCase()) < 0;
      return marks.every(function (m) {
        var n = m.toLowerCase().replace(/\s+/g, " ");
        return hay.indexOf(n) < 0 && hay.indexOf(n.replace("art.", "art")) < 0;
      });
    });
    if (!fehlend.length) return "";
    return "Quellen: " + fehlend.join("; ") + ".";
  }

  /* Für Hauptnormen ohne hinterlegten Wortlaut direkt auf den RIS verweisen. */
  function direkteNormlinks(node) {
    if (q.id !== "recht-fall17-vorsorge") return node;
    var ris = "https://www.ris.bka.gv.at/";
    var links = [
      { re: /§[\s\u00a0]*260(?=[\s\u00a0]*Allgemeines)/, url: ris + "NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001622&Paragraf=260" },
      { re: /§[\s\u00a0]*264(?=[\s\u00a0]*ABGB)/, url: ris + "NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001622&Paragraf=264" },
      { re: /§[\s\u00a0]*271(?=[\s\u00a0]*ABGB)/, url: ris + "NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001622&Paragraf=271" },
      { re: /§[\s\u00a0]*2[\s\u00a0]*Abs[\s\u00a0]*1(?=[\s\u00a0]*Patienten)/, url: ris + "Dokument.wxe?Abfrage=Bundesnormen&Dokumentnummer=NOR40211860" }
    ];
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType !== 3) return;
      var text = n.nodeValue, frag = document.createDocumentFragment(), pos = 0;
      links.forEach(function (l) {
        var m = l.re.exec(text);
        if (!m || m.index < pos) return;
        frag.appendChild(document.createTextNode(text.slice(pos, m.index)));
        frag.appendChild(el("a", { class: "norm-direkt", href: l.url, target: "_blank", rel: "noopener noreferrer", "aria-label": m[0] + ", im RIS ansehen", text: m[0] }));
        pos = m.index + m[0].length;
      });
      if (pos) {
        frag.appendChild(document.createTextNode(text.slice(pos)));
        node.replaceChild(frag, n);
      }
    });
    return node;
  }

  function hauptnormenAbschluss(klasse) {
    return direkteNormlinks(setRich(el("p", { class: klasse }), "Hauptnormen: " + q.hauptnormen.join(", "), { nurParagraphen: true }));
  }

  function quellenKnoten(text) {
    return direkteNormlinks(setRich(el("p", { class: "sources", style: "margin:0" }), text, { nurParagraphen: true }));
  }

  function renderAbschluss() {
    var badge = q.belohnung && q.belohnung.abzeichen;
    var quellen = Array.isArray(q.quellen) && q.quellen.length ? "Quellen: " + q.quellen.join("; ") + "." : "";
    var stand = q.rechtsstand ? "Rechtsstand: " + q.rechtsstand : (q.stand ? " Stand: " + formatDate(q.stand) + "." : "");
    var hasRefl = q.reflexion && q.reflexion.optional;

    if (run && q) recordProgress(q, run.xp);
    var ort = ortVon[q.id], nextFall = null;
    if (openedFromFortschritt() || !ort) {
      nextFall = nextLangfall();
    } else {
      /* Nächster offener Fall im selben Thema, danach in den folgenden Themen des Bereichs */
      var tl = ort.alle, p = tl.indexOf(q);
      for (var ni = 1; ni <= tl.length; ni++) {
        var cand = tl[(p + ni) % tl.length];
        if (cand !== q && !itemState(cand.id).done && !fallZu(cand)) { nextFall = cand; break; }
      }
      if (!nextFall) {
        var reihe = ort.bereich.alle;
        for (var nj = reihe.indexOf(tl[tl.length - 1]) + 1; nj > 0 && nj < reihe.length; nj++) {
          if (reihe[nj] !== q && !itemState(reihe[nj].id).done && !fallZu(reihe[nj])) { nextFall = reihe[nj]; break; }
        }
      }
    }
    var leftLabel = openedFromFortschritt() ? "← Übersicht" : (window.RQ_GEBAEUDE != null ? "Zurück zum Gebäude" : (ort ? (einThema(ort) ? "Zum Bereich" : "Zum Thema") : "← Übersicht"));
    function goLeft() { goUebersicht(); }
    var zusammengefasst = Object.prototype.hasOwnProperty.call(ABSCHLUSS_MERKSAETZE, q.id);
    var alleQuellen = [];
    if (Array.isArray(q.hauptnormen) && q.hauptnormen.length) alleQuellen.push(hauptnormenAbschluss("sources abschluss-hauptnormen"));
    if (q.rechtsstand) {
      if (quellen) alleQuellen.push(quellenKnoten(quellen));
      alleQuellen.push(el("p", { class: "abschluss-rechtsstand", text: stand }));
    } else if (quellen || stand) {
      alleQuellen.push(quellenKnoten((quellen + stand).trim()));
    }
    var ergaenzung = !isBaustein(q) && !isKurzfall(q) ? bausteinForFall(q) : null;

    clear(app);
    setAppView("view-abschluss");
    run.view = "abschluss";
    playHeader().forEach(function (n) { app.appendChild(n); });

    app.appendChild(el("section", { class: "finish fade", "aria-labelledby": "fin-h" }, [
      el("h2", { id: "fin-h", text: "Fall geschafft" }),
      badge ? el("div", { class: "reveal", "aria-hidden": "true", text: badge.emoji }) : null,
      badge ? el("p", {}, [el("strong", { text: "Abzeichen: " + badge.name })]) : null,
      el("div", { class: "xpgain", text: "+" + run.xp + " XP" }),
      zusammengefasst ? el("div", { class: "panel abschluss-ergebnis" }, [
        el("ul", { class: "abschluss-merksaetze" }, ABSCHLUSS_MERKSAETZE[q.id].map(merksatzKnoten))
      ]) : el("div", { class: "panel" }, [
        setRich(el("p"), spText("abschluss", q.abschluss, 0))
      ]),
      alleQuellen.length ? el("details", { class: "abschluss-quellen" }, [
        el("summary", { text: "Quellen" }),
        el("div", { class: "abschluss-quellen-inhalt" }, alleQuellen)
      ]) : null,
      ergaenzung ? el("div", { class: "actions abschluss-ergaenzung" }, [
        el("button", { class: "btn secondary block", type: "button", text: "Was wäre, wenn …?", onclick: function () { openFall(ergaenzung, run.from); } })
      ]) : null,
      hasRefl ? el("p", { class: "finish-refl" }, [
        el("button", { class: "btn ghost", type: "button", text: "Zur Reflexion", onclick: function () { renderReflexion(); focusTop(); } })
      ]) : null
    ]));
    /* Leiste außerhalb von .fade, sonst erzeugt die Animation einen Containing Block und position:fixed greift nicht */
    app.appendChild(el("div", { class: "actions finish-nav" }, [
      el("button", { class: nextFall ? "btn secondary" : "btn", type: "button", text: leftLabel, onclick: goLeft }),
      nextFall ? el("button", { class: "btn", type: "button", text: "Nächster Fall →", onclick: function () { openFall(nextFall, run.from); } }) : null
    ]));
    /* Erfolgsmeldung nur beim ersten Abschluss eines Falls */
    if (window.RQErfolge && !run.vorher && !run.gefeiert) {
      run.gefeiert = true;
      if (q.muster) RQErfolge.muster();
      else if (ort && ort.alle.indexOf(q) >= 0 && ort.alle.every(function (f) { return itemState(f.id).done; })) RQErfolge.kapitel(ort.name);
    }
  }

  function renderReflexion() {
    var r = q.reflexion || {};
    var list = el("ol", { class: "reflexion-fragen" });
    (r.fragen || []).forEach(function (f) { list.appendChild(el("li", { text: f })); });
    clear(app);
    setAppView();
    run.view = "reflexion";
    playHeader().forEach(function (n) { app.appendChild(n); });
    app.appendChild(el("section", { class: "fade" }, [
      el("h2", { text: r.titel || "Reflexion" }),
      el("p", { class: "muted", text: "Freiwillig, ohne Bewertung und ohne XP. Zum Diskutieren." }),
      list,
      el("div", { class: "actions" }, [
        el("button", { class: "btn secondary", type: "button", text: "Überspringen", onclick: goUebersicht }),
        el("button", { class: "btn", type: "button", text: "Fertig", onclick: goUebersicht })
      ])
    ]));
  }

  if (!faelle.length) {
    app.appendChild(el("p", { class: "note", text: "Fall-Daten fehlen." }));
    return;
  }
  if (window.RQErfolge) RQErfolge.init({ load: loadProgress, save: saveProgress, total: totalXp, level: levelInfo });
  baueGliederung();
  merkeDemoThemen();
  function neuWennAnders() {
    if (q && fallZu(q)) { renderGesperrt("Dieser Fall", ortVon[q.id] ? ortVon[q.id].bereich : null); focusTop(); }
    else if (!q && ansicht.f) { ansicht.f.apply(null, ansicht.a); }
  }
  window.RQZurStartseite = function () { renderAuswahl(); focusTop(); };
  window.RQQuest = {
    bereiche: function () { return bereiche; },
    openFall: function (fall) { openFall(fall); },
    erledigt: function (fall) { return !!(fall && itemState(fall.id).done); },
    gesperrt: function (fall) { return fallZu(fall); },
    themaGesperrt: function (T) { return themaZu(T); },
    bereichGesperrt: function (idx) { return bereichZu(bereiche[idx]); },
    kurz: function (fall) { return isKurzfall(fall) && !fall.muster; },
    gesamtXp: totalXp
  };
  window.addEventListener("rq-xp-geaendert", function () {
    var cnt = document.getElementById("xpcount");
    if (cnt) cnt.textContent = headerXpLabel();
  });
  window.RQRich = { set: setRich, openPara: openPara, openGloss: openGloss };
  window.addEventListener("rq-sprache-geaendert", function () {
    if (q && run) {
      if (run.view === "step") renderStep();
      else if (run.view === "abschluss") renderAbschluss();
    }
  });
  window.addEventListener("rq-lizenz-geaendert", neuWennAnders);
  if (LZ && LZ.demoAktiv) LZ.laden().then(renderAuswahl, renderAuswahl);
  else renderAuswahl();
})();
