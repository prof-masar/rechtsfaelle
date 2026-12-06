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
  var kurzfaelle = (Array.isArray(window.KURZFAELLE) ? window.KURZFAELLE : []).filter(function (f) {
    return f && f.id && f.typ === "kurzfall" && Array.isArray(f.schritte) && f.schritte.length;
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
    app.classList.remove("view-urteil", "view-ergebnis", "view-step", "has-step-actions", "view-abschluss");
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
          var k = v.trim().toLowerCase();
          if (glossIndex.map[k] === undefined) { glossIndex.map[k] = []; forms.push(v.trim()); }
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
        var start = m.index + m[1].length;
        if (overlaps(start, start + m[2].length)) continue;
        var idx = undefined;
        for (var ci = 0; ci < cands.length; ci++) {
          var cand = cands[ci];
          if (used[cand]) continue;
          var en = glossIndex.entries[cand];
          /* ausser_klassen: Begriff gilt in diesem Rechtsgebiet nicht. nur_klassen / nur_faelle: nur dort markieren. */
          if (q && q.klasse && en.ausser.indexOf(q.klasse) >= 0) continue;
          if (en.nurKlassen.length && !(q && q.klasse && en.nurKlassen.indexOf(q.klasse) >= 0)) continue;
          if (en.nurFaelle.length && !(q && q.id && en.nurFaelle.indexOf(q.id) >= 0)) continue;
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
      node.appendChild(mk.para ? paraButton(text.slice(mk.start, mk.end), mk.para) : glossButton(mk.word, mk.gloss));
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
    b.addEventListener("click", function () { openPara(it, b); });
    b.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") { ev.preventDefault(); openPara(it, b); }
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
    b.addEventListener("click", function () { openGloss(idx, b); });
    b.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") { ev.preventDefault(); openGloss(idx, b); }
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
  function totalXp() {
    var s = loadProgress(), sum = 0;
    Object.keys(s.items).forEach(function (id) { sum += Math.max(Number(s.items[id].bestXp) || 0, Number(s.items[id].teilXp) || 0); });
    return sum;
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

  /* Übersicht nach Rechtsgebieten. Neue Fälle tragen "gebiet", Fälle 1–5 werden über "klasse" zugeordnet. */
  var GEBIETE = ["Rechtsordnung und Staat", "Privatrecht im Alltag", "Arbeit und Unternehmen", "Familie und Erbe", "Strafrecht"];
  var GEBIET_AUS_KLASSE = { "Strafrecht": "Strafrecht", "Familienrecht": "Familie und Erbe" };
  function gebietVon(fall) {
    return fall.gebiet || GEBIET_AUS_KLASSE[fall.klasse] || fall.klasse || "Weitere Fälle";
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

  function playHeader() {
    var step = run ? run.step : -1;
    var head = el("div", { class: "playhead" }, [
      el("button", { class: "btn ghost", type: "button", text: (isKurzfall(q) && !q.muster) ? "← Kapitel" : "← Übersicht", onclick: function () {
        if (openedFromFortschritt()) { renderFortschritt(); focusTop(); }
        else if (isKurzfall(q) && !q.muster) { renderKapitel(q.thema_nr); focusTop(); }
        else { renderAuswahl(); focusTop(); }
      } }),
      el("span", { class: "headright" }, [
        el("span", { class: "xpcount", id: "xpcount", "aria-label": "XP gesamt", text: headerXpLabel() }),
        el("span", { class: "tag recht", text: q.fach })
      ])
    ]);
    var view = run && run.view;
    var endLabel = isZivilfall(q) ? "Ergebnis" : "Urteil";
    var label = view === "abschluss" || view === "reflexion" ? "Abschluss" : view === "urteil" || view === "ergebnis" || step >= q.schritte.length ? endLabel : step < 0 ? "Start" : "Schritt " + (step + 1) + " von " + q.schritte.length;
    var dots = el("div", { class: "dots", role: "img", "aria-label": label });
    q.schritte.forEach(function (_, i) {
      dots.appendChild(el("span", { class: "dot" + (step > i || step >= q.schritte.length ? " ok" : step === i ? " now" : "") }));
    });
    if (view === "urteil" || view === "ergebnis") return [head];
    if (isSingleStep()) return [head, el("h2", { text: q.titel })];
    return [head, el("h2", { text: q.titel }), dots];
  }

  function isSingleStep() {
    return !!(q && q.schritte && q.schritte.length === 1);
  }

  var HYPOTHESE_ZUSATZ = /^\s*(Angenommen\b|Nur für diese Frage\b|Neue Annahme\b)/;
  function isHypotheseZusatz(z) {
    return !!(z && HYPOTHESE_ZUSATZ.test(z));
  }
  function buildFalltext() {
    var box = el("div", { class: "falltext" });
    var has = false;
    if (q.einleitung) {
      box.appendChild(setRich(el("p", { class: "sach-text", style: "margin:0" }), q.einleitung));
      has = true;
    }
    var i;
    if (q.text_pro_schritt && run.step > 0) {
      /* Ab Schritt 2 zeigt der Kasten nur den eigenen Text des Schritts (Sachverhalt dieser Frage), ohne Wiederholung von Schritt 1.
         Hat der Schritt keinen eigenen Text, bleibt der Kasten weg; die fette Frage steht dann allein. */
      var own = q.schritte[run.step] && q.schritte[run.step].zusatz;
      if (!own) return null;
      return el("div", { class: "falltext" }, [setRich(el("p", { class: "sach-text", style: "margin:0" }), own)]);
    }
    for (i = 0; i <= run.step; i++) {
      var z = q.schritte[i] && q.schritte[i].zusatz;
      if (!z) continue;
      /* Hypothetische Varianten nur im eigenen Schritt, nicht in Folgeschritte kumulieren. */
      if (isHypotheseZusatz(z) && i !== run.step) continue;
      box.appendChild(setRich(el("p", { class: "zusatz-text", style: has ? "margin:1em 0 0" : "margin:0" }), z));
      has = true;
    }
    return has ? box : null;
  }
  function buildFrage() {
    var s = q.schritte[run.step];
    var frage = el("p", { class: "step-frage" });
    var strong = el("strong");
    setRich(strong, s.text);
    frage.appendChild(strong);
    return frage;
  }

  function renderAuswahl() {
    q = null;
    run = null;
    clear(app);
    setAppView();
    app.appendChild(el("header", { class: "top" }, [
      el("h1", {}, [el("span", { class: "logo", "aria-hidden": "true", text: "⚖️ " }), "Rechts-Quest"])
    ]));
    var xpNow = totalXp();
    var ordenItems = allOrdenItems();
    var ordenGot = 0;
    ordenItems.forEach(function (it) { if (itemState(it.id).done && it.belohnung && it.belohnung.abzeichen) ordenGot++; });
    var ordenMax = 0;
    ordenItems.forEach(function (it) { if (it.belohnung && it.belohnung.abzeichen) ordenMax++; });
    app.appendChild(el("button", { class: "progress-chip", type: "button",
      "aria-label": "Mein Fortschritt: " + xpNow + " Erfahrungspunkte, " + ordenGot + " von " + ordenMax + " Orden",
      onclick: function () { renderFortschritt(); focusTop(); } }, [
      el("span", { text: "⭐ " + xpNow + " XP gesamt" }),
      el("span", { class: "chip-dot", "aria-hidden": "true", text: "·" }),
      el("span", { text: "🏅 Orden " + ordenGot + "/" + ordenMax })
    ]));
    app.appendChild(el("p", { class: "muted", text: "Wähle einen Lernfall." }));
    if (!faelle.length) app.appendChild(el("p", { class: "note", text: "Keine Fälle gefunden." }));
    if (musterfaelle.length) {
      var md = 0;
      musterfaelle.forEach(function (f) { if (itemState(f.id).done) md++; });
      var ml = el("div", { class: "list" });
      musterfaelle.forEach(function (f) { ml.appendChild(musterKarte(f)); });
      app.appendChild(el("section", { class: "gebiet", "aria-labelledby": "muster-h" }, [
        el("h2", { class: "gebiet-titel", id: "muster-h", text: "Musterfälle mit mehreren Schritten (" + musterfaelle.length + " Fälle, " + md + " geschafft)" }),
        ml
      ]));
    }
    if (kurzfaelle.length && kurzThemen.length) {
      var kd = 0;
      kurzfaelle.forEach(function (f) { if (itemState(f.id).done) kd++; });
      var kl = el("div", { class: "list" });
      kurzThemen.forEach(function (t) { kl.appendChild(kapitelKarte(t)); });
      app.appendChild(el("section", { class: "gebiet", "aria-labelledby": "kap-h" }, [
        el("h2", { class: "gebiet-titel", id: "kap-h", text: "Kurzfälle nach Kapiteln (" + kurzfaelle.length + " Fälle, " + kd + " geschafft)" }),
        kl
      ]));
    }
    var namen = GEBIETE.slice();
    faelle.forEach(function (f) { var g = gebietVon(f); if (namen.indexOf(g) === -1) namen.push(g); });
    namen.forEach(function (name, gi) {
      var inGebiet = faelle.filter(function (f) { return gebietVon(f) === name; });
      if (!inGebiet.length) return;
      var hid = "gebiet-" + gi;
      var list = el("div", { class: "list" });
      inGebiet.forEach(function (fall) { list.appendChild(fallKarte(fall)); });
      app.appendChild(el("section", { class: "gebiet", "aria-labelledby": hid }, [
        el("h2", { class: "gebiet-titel", id: hid, text: name + " (" + inGebiet.length + (inGebiet.length === 1 ? " Fall)" : " Fälle)") }),
        list
      ]));
    });
    app.appendChild(standardHinweis());
  }

  function musterKarte(f) {
    var st = itemState(f.id), b = stepImageData(f, 0);
    return el("button", { class: "card fade", type: "button", onclick: function () { openFall(f); },
      "aria-label": "Musterfall " + f.kennung + " " + f.titel + ", " + f.schritte.length + " Schritte" + (st.done ? ", geschafft" : "") }, [
      b ? el("img", { class: "card-img", src: b.src, alt: "", "aria-hidden": "true", loading: "lazy", width: "1280", height: "720" }) : null,
      el("div", { class: "cardhead" }, [
        el("span", { class: "tag recht", text: "Muster " + f.kennung }),
        el("span", { class: "muted small", text: f.schritte.length + " Schritte" })
      ]),
      el("div", { class: "cardtitle", text: f.titel }),
      el("div", { class: "cardmeta" }, [
        el("span", { text: f.belohnung.xp + " XP" }),
        el("span", { text: st.done ? "✓ geschafft" : "offen" })
      ])
    ]);
  }

  function kapitelKarte(t) {
    var fs = kurzImKapitel(t.nr), done = 0;
    fs.forEach(function (f) { if (itemState(f.id).done) done++; });
    return el("button", { class: "card fade", type: "button", onclick: function () { renderKapitel(t.nr); focusTop(); },
      "aria-label": "Kapitel " + t.nr + ": " + t.name + ", " + done + " von " + fs.length + " geschafft" }, [
      el("img", { class: "card-img", src: t.bild, alt: "", "aria-hidden": "true", loading: "lazy", width: "1280", height: "720" }),
      el("div", { class: "cardhead" }, [
        el("span", { class: "tag recht", text: "Kapitel " + t.nr })
      ]),
      el("div", { class: "cardtitle", text: t.name }),
      el("div", { class: "cardmeta" }, [el("span", { text: fs.length + " Fälle · " + done + " geschafft" })])
    ]);
  }

  function renderKapitel(nr) {
    var t = kapitelBild(nr);
    if (!t) { renderAuswahl(); return; }
    q = null; run = null;
    clear(app);
    setAppView();
    app.appendChild(el("div", { class: "playhead" }, [
      el("button", { class: "btn ghost", type: "button", text: "← Übersicht", onclick: function () { renderAuswahl(); focusTop(); } })
    ]));
    app.appendChild(el("h1", { text: t.name }));
    app.appendChild(el("img", { class: "quest-img", src: t.bild, alt: t.alt, width: "1280", height: "720" }));
    app.appendChild(el("p", { class: "muted", text: "Stufe 1 bis 3 zeigt, wie anspruchsvoll ein Fall ist." }));
    var list = el("div", { class: "list" });
    kurzImKapitel(nr).forEach(function (f) {
      var st = itemState(f.id);
      list.appendChild(el("button", { class: "card fade", type: "button", onclick: function () { openFall(f); },
        "aria-label": f.kennung + " " + f.titel + ", Stufe " + f.stufe + (st.done ? ", geschafft" : "") }, [
        el("div", { class: "cardhead" }, [
          el("span", { class: "tag recht", text: f.kennung }),
          el("span", { class: "muted small", text: "Stufe " + f.stufe })
        ]),
        el("div", { class: "cardtitle", text: f.titel }),
        el("div", { class: "cardmeta" }, [
          el("span", { text: f.belohnung.xp + " XP" }),
          el("span", { text: st.done ? "✓ geschafft" : "offen" })
        ])
      ]));
    });
    app.appendChild(list);
  }

  function fallKarte(fall) {
    var thumb = (BILDER[fall.id] || {}).start;
    var badge = fall.belohnung && fall.belohnung.abzeichen;
    return el("button", { class: "card fade", type: "button", onclick: function () { openFall(fall); },
      "aria-label": fall.titel + ", " + fall.fach + ", " + fall.klasse }, [
      thumb ? el("img", { class: "card-img", src: thumb.src, alt: "", "aria-hidden": "true", loading: "lazy", width: "1280", height: "720" }) : null,
      el("div", { class: "cardhead" }, [
        el("span", { class: "tag recht", text: fall.fach }),
        el("span", { class: "muted small", text: fall.klasse })
      ]),
      el("div", { class: "cardtitle", text: fall.titel }),
      el("div", { class: "cardmeta" }, [
        el("span", { text: fall.schritte.length + " Schritte · " + ((fall.belohnung && fall.belohnung.xp) || 0) + " XP" }),
        badge ? el("span", { text: badge.emoji + " " + badge.name }) : null
      ])
    ]);
  }

  function renderFortschritt() {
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
      list.appendChild(el("button", { class: "card fortschritt-card", type: "button",
        "aria-label": art + ": " + fall.titel + ", " + (done ? "geschafft" : "offen") + ". Öffnen.",
        onclick: function () { openFall(fall, "fortschritt"); } }, [
        el("div", { class: "cardhead" }, [
          el("span", { class: "tag recht", text: art }),
          el("span", { class: "status " + (done ? "done" : "neu"), text: done ? "✓ geschafft" : "offen" })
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
    if (openedFromFortschritt()) renderFortschritt();
    else renderAuswahl();
    focusTop();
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
      if (cand.id !== q.id && !itemState(cand.id).done) return cand;
    }
    return null;
  }

  function openFall(fall, from) {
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
      if (isKurzfall(q) && !q.muster) {
        app.appendChild(el("p", { class: "muted small", text: q.fach + " · " + q.klasse }));
      }
      if (q.rechtsstand || (Array.isArray(q.hauptnormen) && q.hauptnormen.length)) {
        app.appendChild(el("p", { class: "muted small rechtsstand" }, [
          q.rechtsstand ? "Rechtsstand: " + q.rechtsstand : null,
          q.rechtsstand && q.hauptnormen && q.hauptnormen.length ? " · " : null,
          q.hauptnormen && q.hauptnormen.length ? setRich(el("span"), "Hauptnormen: " + q.hauptnormen.join(", "), { nurParagraphen: true }) : null
        ]));
      }
      if (isKurzfall(q) && q.vorab_hinweis && q.vorab_hinweis !== STANDARD_HINWEIS) {
        app.appendChild(el("div", { class: "notice", role: "note" }, [
          el("p", { style: "margin:0", text: q.vorab_hinweis })
        ]));
      }
    }
    if (!isSingleStep()) {
      var navKids = [];
      if (run.step > 0) {
        navKids.push(el("button", {
          class: "btn-back", type: "button",
          "aria-label": "Zurück zum vorigen Schritt",
          text: "← Zurück",
          onclick: function () { goPrevStep(); }
        }));
      }
      navKids.push(el("p", { class: "muted small step-count", text: "Schritt " + (run.step + 1) + " von " + q.schritte.length }));
      app.appendChild(el("div", { class: "step-nav" }, navKids));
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
    if (run.step === 0 && isKurzfall(q) && !hatEigeneBilder(q)) {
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
    var theoryWrap = el("div", { hidden: true });
    var nextLabel = run.step + 1 < q.schritte.length ? "Weiter →" : ((isBaustein(q) || isKurzfall(q)) ? "Zum Abschluss →" : (isZivilfall(q) ? "Zum Ergebnis →" : "Zum Urteil →"));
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
      else if (isBaustein(q) || isKurzfall(q)) renderAbschluss();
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
    var xpPill = el("span", { class: "xppill", "aria-hidden": "true", hidden: true });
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
      var b = el("button", { class: "opt", type: "button", "data-opt": opt.text }, [opt.text]);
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
          xpPill.textContent = "+" + gained + " XP";
          xpPill.hidden = false;
          var cnt = document.getElementById("xpcount");
          if (cnt) cnt.textContent = headerXpLabel();
          if (window.RQErfolge) RQErfolge.antwort(true, tries === 1);
          setMainDisabled(true);
          feedback.className = "feedback ok";
          setRich(feedback, "✓ " + (opt.feedback || "Richtig!") + " (+" + gained + " XP)");
          if (hintBtn) hintBtn.hidden = true;
          revealNext();
        } else {
          b.classList.add("wrong");
          b.disabled = true;
          if (window.RQErfolge) RQErfolge.antwort(false);
          b.insertBefore(el("span", { class: "mark", "aria-hidden": "true", text: "↺" }), b.firstChild);
          feedback.className = "feedback warn";
          setRich(feedback, "↺ " + (opt.feedback || "Noch nicht ganz.") + " Versuch es nochmal (dann gibt es die halben XP).");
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
        setRich(feedback, "✓ " + ((rightOpt && rightOpt.feedback) || "Richtig!") + (shownGain != null ? " (+" + shownGain + " XP)" : ""));
        if (hintBtn) hintBtn.hidden = true;
        if (shownGain != null) { xpPill.textContent = "+" + shownGain + " XP"; xpPill.hidden = false; }
        revealNext();
      }
    }

    ask.appendChild(options);
    /* Rückmeldung, Theorie und Weiter in eigener Spalte (am Laptop rechts neben den Antworten, am Handy wie bisher darunter). */
    ask.appendChild(el("div", { class: "step-side" }, [hintBox, feedback, theoryWrap, actions]));
    app.appendChild(nextFloat);
  }

  function fitUrteil() {
    var strip = app.querySelector(".quest-img-strip");
    var panel = app.querySelector(".panel.urteil");
    var rv = app.querySelector(".rechtsvergleich");
    var heights = [119, 100, 84, 68, 52];
    var i;
    if (strip) {
      for (i = 0; i < heights.length && overflowPx() > 1; i++) {
        strip.style.maxHeight = heights[i] + "px";
        strip.style.aspectRatio = "3 / 1";
      }
    }
    var fonts = ["0.98rem", "0.95rem", "0.92rem"];
    for (i = 0; i < fonts.length && overflowPx() > 1; i++) {
      if (panel) panel.style.fontSize = fonts[i];
    }
    if (rv && overflowPx() > 1 && rv.tagName !== "DETAILS") {
      var raw = rv.textContent;
      var details = el("details", { class: "rechtsvergleich" }, [
        el("summary", { text: "Hinweis zum Rechtsvergleich" }),
        el("p", { style: "margin:8px 0 0", text: raw })
      ]);
      rv.parentNode.replaceChild(details, rv);
    }
  }

  function renderEndkarte() {
    if (isZivilfall(q)) renderErgebnis();
    else renderUrteil();
  }

  function renderUrteil() {
    var u = q.urteil || {};
    var reasons = el("ul", { class: "begruendung" });
    (u.begruendung || []).forEach(function (t) { reasons.appendChild(el("li", { text: t })); });

    clear(app);
    setAppView("view-urteil");
    run.step = q.schritte.length;
    if (run && q) recordProgress(q, run.xp);
    run.view = "urteil";
    playHeader().forEach(function (n) { app.appendChild(n); });

    var rvBox = null;
    if (q.hinweis_rechtsvergleich && String(q.hinweis_rechtsvergleich).trim()) {
      rvBox = el("div", { class: "rechtsvergleich", role: "note" }, [
        el("p", { style: "margin:0", text: q.hinweis_rechtsvergleich })
      ]);
    }

    app.appendChild(el("section", { class: "fade", "aria-labelledby": "urt-h" }, [
      el("h2", { id: "urt-h", text: "Urteil" }),
      el("div", { class: "panel urteil" }, [
        u.spruch ? el("p", { class: "spruch", text: u.spruch }) : null,
        u.strafe ? el("p", { class: "strafe", text: u.strafe }) : null,
        reasons
      ]),
      rvBox,
      el("div", { class: "actions end-actions" }, (function () {
        var buttons = [];
        var b21 = bausteinForFall(q);
        if (b21) {
          buttons.push(el("button", { class: "btn secondary block", type: "button", text: "Was wäre, wenn …?", onclick: function () { openFall(b21, run.from); } }));
        }
        buttons.push(el("button", { class: "btn block", type: "button", text: "Weiter zum Abschluss →", onclick: function () { renderAbschluss(); focusTop(); } }));
        return buttons;
      })())
    ]));
    fitUrteil();
  }

  function renderErgebnis() {
    var e = q.ergebnis || {};
    var reasons = el("ul", { class: "begruendung" });
    (e.begruendung || []).forEach(function (t) { reasons.appendChild(el("li", { text: t })); });

    clear(app);
    setAppView("view-urteil", "view-ergebnis");
    run.step = q.schritte.length;
    if (run && q) recordProgress(q, run.xp);
    run.view = "ergebnis";
    playHeader().forEach(function (n) { app.appendChild(n); });

    var titel = "Ergebnis" + (e.art ? ": " + e.art : "");
    app.appendChild(el("section", { class: "fade", "aria-labelledby": "erg-h" }, [
      el("h2", { id: "erg-h", class: "ergebnis-titel", text: titel }),
      el("div", { class: "panel urteil" }, [
        e.inhalt ? el("p", { class: "ergebnis-inhalt", text: e.inhalt }) : null,
        reasons
      ]),
      el("div", { class: "actions" }, [
        el("button", { class: "btn block", type: "button", text: "Weiter zum Abschluss →", onclick: function () { renderAbschluss(); focusTop(); } })
      ])
    ]));
    fitUrteil();
  }

  function renderAbschluss() {
    var badge = q.belohnung && q.belohnung.abzeichen;
    var quellen = Array.isArray(q.quellen) && q.quellen.length ? "Quellen: " + q.quellen.join("; ") + "." : "";
    var stand = q.rechtsstand ? " Rechtsstand: " + q.rechtsstand + "." : (q.stand ? " Stand: " + formatDate(q.stand) + "." : "");
    var hasRefl = q.reflexion && q.reflexion.optional;

    if (run && q) recordProgress(q, run.xp);
    var kurz = isKurzfall(q) && !q.muster, nextFall = null;
    if (kurz || q.muster) {
      var imK = q.muster ? musterfaelle : kurzImKapitel(q.thema_nr), pos = imK.indexOf(q);
      for (var ni = 1; ni <= imK.length; ni++) {
        var cand = imK[(pos + ni) % imK.length];
        if (cand !== q && !itemState(cand.id).done) { nextFall = cand; break; }
      }
    } else {
      nextFall = nextLangfall();
    }
    var leftLabel = kurz ? "Zum Kapitel" : "← Übersicht";
    function goLeft() {
      if (kurz) { renderKapitel(q.thema_nr); focusTop(); }
      else goUebersicht();
    }
    clear(app);
    setAppView("view-abschluss");
    run.view = "abschluss";
    playHeader().forEach(function (n) { app.appendChild(n); });

    app.appendChild(el("section", { class: "finish fade", "aria-labelledby": "fin-h" }, [
      el("h2", { id: "fin-h", text: "Fall geschafft" }),
      badge ? el("div", { class: "reveal", "aria-hidden": "true", text: badge.emoji }) : null,
      badge ? el("p", {}, [el("strong", { text: "Abzeichen: " + badge.name })]) : null,
      el("div", { class: "xpgain", text: "+" + run.xp + " XP" }),
      el("div", { class: "panel" }, [
        setRich(el("p"), q.abschluss),
        (quellen || stand) ? setRich(el("p", { class: "sources", style: "margin:0" }), (quellen + stand).trim(), { nurParagraphen: true }) : null
      ]),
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
      else if (kurz) {
        var kap = kurzImKapitel(q.thema_nr), alle = kap.every(function (f) { return itemState(f.id).done; });
        var kb = kapitelBild(q.thema_nr);
        if (alle && kb) RQErfolge.kapitel(kb.name);
      }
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
  renderAuswahl();
})();
