/* Erfolge: kleine Animationen und Meldungen (Serie, XP-Schwellen, Kapitel, Musterfall).
   Reines JS und CSS aus dem eigenen Ordner, kein Ton, kein Tracking, keine Zufallsbelohnung.
   Speichert nur eine Zahl im bestehenden Schlüssel "rechtsquest_v1" (Feld "erfolge"). */
(function () {
  "use strict";
  var XP_SCHWELLEN = [100, 250, 500, 1000, 2000];
  var SERIEN = [3, 5, 10];
  var DAUER = 2500;        /* ms sichtbar, mit Bewegung */
  var DAUER_STILL = 4000;  /* ms sichtbar, ohne Bewegung (mehr Lesezeit) */
  var cfg = null, serie = 0, toast = null, timer = null, live = null;

  function reduziert() {
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch (e) { return false; }
  }
  function zahl(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }

  function liveRegion() {
    if (live) return live;
    live = document.createElement("div");
    live.className = "sr-only";
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    live.setAttribute("aria-atomic", "true");
    live.id = "erfolg-live";
    document.body.appendChild(live);
    return live;
  }

  function schliessen() {
    if (timer) { clearTimeout(timer); timer = null; }
    var t = toast;
    if (!t) return;
    toast = null;
    if (t.parentNode) t.parentNode.removeChild(t);
  }

  function teilchen(art, box) {
    var i, n, p;
    if (art === "xp") {
      for (i = 0; i < 8; i++) {
        p = document.createElement("span");
        p.className = "ef-funke";
        p.textContent = "✦";
        p.style.setProperty("--w", (i * 45) + "deg");
        box.appendChild(p);
      }
    } else if (art === "kapitel") {
      var farben = ["#f2b705", "#3b5bb5", "#1d7a46", "#c0392b", "#8e44ad"];
      for (i = 0; i < 20; i++) {
        p = document.createElement("span");
        p.className = "ef-konfetti";
        p.style.left = (3 + i * 4.8) + "%";
        p.style.background = farben[i % farben.length];
        p.style.animationDelay = ((i % 5) * 0.16) + "s";
        p.style.setProperty("--dx", ((i % 2 ? 1 : -1) * (6 + (i % 4) * 5)) + "px");
        box.appendChild(p);
      }
    } else if (art === "muster") {
      for (i = 0; i < 6; i++) {
        p = document.createElement("span");
        p.className = "ef-stern";
        p.textContent = "✦";
        p.style.left = (12 + i * 15) + "%";
        p.style.animationDelay = ((i % 3) * 0.2) + "s";
        box.appendChild(p);
      }
    } else if (art === "serie") {
      n = Math.min(serie, 10);
      for (i = 0; i < n; i++) {
        p = document.createElement("span");
        p.className = "ef-punkt";
        p.style.animationDelay = (0.25 + i * 0.12) + "s";
        box.appendChild(p);
      }
    }
  }

  function zeige(art, emoji, titel, text) {
    var still = reduziert();
    schliessen();
    var fx = document.createElement("div");
    fx.className = "ef-fx";
    if (!still) teilchen(art, fx);
    var ico = document.createElement("span");
    ico.className = "ef-ico";
    ico.textContent = emoji;
    var t1 = document.createElement("strong");
    t1.textContent = titel;
    var t2 = document.createElement("span");
    t2.className = "ef-text";
    t2.textContent = text;
    var txt = document.createElement("div");
    txt.className = "ef-txt";
    txt.appendChild(t1);
    txt.appendChild(t2);
    var card = document.createElement("div");
    card.className = "ef-card";
    card.appendChild(ico);
    card.appendChild(txt);
    var box = document.createElement("div");
    box.className = "erfolg ef-" + art + (still ? " ef-still" : "");
    box.setAttribute("aria-hidden", "true");
    box.appendChild(card);
    if (art === "serie") box.appendChild(fx); else card.appendChild(fx);
    document.body.appendChild(box);
    toast = box;
    var lr = liveRegion();
    lr.textContent = "";
    setTimeout(function () { lr.textContent = titel + " " + text; }, 50);
    timer = setTimeout(schliessen, still ? DAUER_STILL : DAUER);
  }

  function hoechsteSchwelle(total) {
    var h = 0;
    XP_SCHWELLEN.forEach(function (s) { if (total >= s) h = s; });
    return h;
  }
  function gefeiert(s) {
    return s && s.erfolge && typeof s.erfolge.xp === "number" ? s.erfolge.xp : 0;
  }

  var TEXTE_XP = {
    100: "Guter Start! Du hast 100 XP gesammelt.",
    250: "Du bist richtig im Thema.",
    500: "Das ist schon richtig viel Wissen.",
    1000: "Du kennst dich aus.",
    2000: "Respekt für dein Durchhalten."
  };
  var TEXTE_SERIE = { 3: "Weiter so!", 5: "Du bist im Flow.", 10: "Das sitzt." };

  /* ---------- Stufenaufstieg: Overlay mit Konfetti, schließbar mit Weiter oder Esc ---------- */
  var lvOffen = null, lvTimer = null;
  function stufeSchliessen() {
    if (lvTimer) { clearTimeout(lvTimer); lvTimer = null; }
    var o = lvOffen;
    if (!o) return;
    lvOffen = null;
    document.removeEventListener("keydown", o.onKey, true);
    if (o.root.parentNode) o.root.parentNode.removeChild(o.root);
    try { if (o.opener && o.opener.isConnected && !o.opener.disabled) o.opener.focus({ preventScroll: true }); } catch (e) {}
  }
  function stufeZeigen(info) {
    if (lvTimer) { clearTimeout(lvTimer); lvTimer = null; }
    var still = reduziert();
    /* kurz warten, damit die richtige Antwort und die Erklärung zuerst gesehen werden */
    lvTimer = setTimeout(function () { lvTimer = null; stufeAufbauen(info, still); }, still ? 300 : 700);
  }
  function stufeAufbauen(info, still) {
    stufeSchliessen();
    schliessen();
    var opener = document.activeElement;
    var root = document.createElement("div");
    root.className = "lv-back" + (still ? " lv-still" : "");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "lv-titel");
    root.setAttribute("aria-describedby", "lv-text");
    if (!still) {
      var fx = document.createElement("div");
      fx.className = "lv-fx";
      fx.setAttribute("aria-hidden", "true");
      var farben = ["#f2b705", "#3b5bb5", "#1d7a46", "#c0392b", "#8e44ad", "#e67e22"];
      for (var i = 0; i < 36; i++) {
        var p = document.createElement("span");
        p.className = "lv-konfetti";
        p.style.left = (2 + i * 2.7) + "%";
        p.style.background = farben[i % farben.length];
        p.style.animationDelay = ((i % 9) * 0.11) + "s";
        p.style.animationDuration = (1.9 + (i % 5) * 0.25) + "s";
        p.style.setProperty("--dx", ((i % 2 ? 1 : -1) * (14 + (i % 6) * 9)) + "px");
        p.style.setProperty("--rot", ((i % 2 ? 1 : -1) * (200 + (i % 4) * 90)) + "deg");
        if (i % 3 === 0) p.classList.add("lv-rund");
        fx.appendChild(p);
      }
      root.appendChild(fx);
    }
    var card = document.createElement("div");
    card.className = "lv-card";
    var badge = document.createElement("div");
    badge.className = "lv-badge";
    badge.setAttribute("aria-hidden", "true");
    var stern = document.createElement("span");
    stern.className = "lv-stern";
    stern.textContent = "⭐";
    var nr = document.createElement("strong");
    nr.className = "lv-nr";
    nr.textContent = String(info.level);
    badge.appendChild(stern);
    badge.appendChild(nr);
    var h2 = document.createElement("h2");
    h2.id = "lv-titel";
    h2.className = "lv-titel";
    h2.textContent = "Stufe " + info.level + " erreicht!";
    var tx = document.createElement("p");
    tx.id = "lv-text";
    tx.className = "lv-text";
    tx.textContent = "Du bist jetzt " + info.title + ". Du hast " + zahl(info.xp) + " XP gesammelt.";
    var nx = document.createElement("p");
    nx.className = "lv-next";
    nx.textContent = "Noch 100 XP bis Stufe " + (info.level + 1) + ".";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn lv-weiter";
    btn.textContent = "Weiter";
    btn.addEventListener("click", stufeSchliessen);
    card.appendChild(badge);
    card.appendChild(h2);
    card.appendChild(tx);
    card.appendChild(nx);
    card.appendChild(btn);
    root.appendChild(card);
    var onKey = function (e) {
      if (e.key === "Escape") { e.preventDefault(); stufeSchliessen(); }
      else if (e.key === "Tab") { e.preventDefault(); btn.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(root);
    lvOffen = { root: root, onKey: onKey, opener: opener };
    try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); }
  }

  window.RQErfolge = {
    XP_SCHWELLEN: XP_SCHWELLEN,
    /* cfg: { load: function, save: function, total: function } */
    init: function (c) {
      cfg = c;
      try {
        var s = cfg.load(), geaendert = false, e = Object.assign({}, s.erfolge || {});
        if (typeof e.xp !== "number") {
          /* Migration: schon erreichte Schwellen still als gesehen markieren */
          var h = hoechsteSchwelle(cfg.total());
          if (h > 0) { e.xp = h; geaendert = true; }
        }
        if (typeof e.stufe !== "number" && cfg.level) {
          /* Migration: schon erreichte Stufe still als gesehen markieren */
          e.stufe = cfg.level(cfg.total()).level; geaendert = true;
        }
        if (geaendert) { s.erfolge = e; cfg.save(s); }
      } catch (e) {}
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && toast) schliessen(); }, true);
      document.addEventListener("pointerdown", function () { if (toast) schliessen(); }, true);
    },
    /* Antwort im Schritt: richtig=true/false, erst=true wenn beim ersten Versuch richtig */
    antwort: function (richtig, erst) {
      if (!cfg) return;
      if (!richtig) { serie = 0; return; }
      if (erst) serie++; else serie = 0;
      var total = 0, s, h;
      try { total = cfg.total(); s = cfg.load(); } catch (e) { s = null; }
      h = hoechsteSchwelle(total);
      /* Neue Stufe: großes Overlay mit Weiter. Es ersetzt die kleine XP-Meldung, die gleichzeitig fällig wäre. */
      if (s && cfg.level) {
        var info = cfg.level(total), gesehen = s.erfolge && typeof s.erfolge.stufe === "number" ? s.erfolge.stufe : 1;
        if (info.level > gesehen) {
          s.erfolge = Object.assign({}, s.erfolge, { stufe: info.level, xp: Math.max(gefeiert(s), h) });
          try { cfg.save(s); } catch (e3) {}
          stufeZeigen(info);
          return;
        }
      }
      if (!erst) return;
      if (s && h > gefeiert(s)) {
        s.erfolge = Object.assign({}, s.erfolge, { xp: h });
        try { cfg.save(s); } catch (e2) {}
        zeige("xp", "⭐", zahl(h) + " XP erreicht!", TEXTE_XP[h]);
        return;
      }
      if (SERIEN.indexOf(serie) >= 0 || (serie > 10 && serie % 10 === 0)) {
        zeige("serie", "🔥", serie + " richtig in Folge!", TEXTE_SERIE[serie] || "Das sitzt.");
      }
    },
    stufe: function (info) { stufeZeigen(info); },
    kapitel: function (name) {
      zeige("kapitel", "🏆", "Kapitel geschafft!", "Du hast alle Fälle in „" + name + "“ gelöst.");
    },
    muster: function () {
      zeige("muster", "⚖️", "Musterfall geschafft!", "Du hast alle Schritte durchgespielt.");
    },
    schliessen: function () { schliessen(); stufeSchliessen(); }
  };
})();
