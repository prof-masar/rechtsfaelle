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

  window.RQErfolge = {
    XP_SCHWELLEN: XP_SCHWELLEN,
    /* cfg: { load: function, save: function, total: function } */
    init: function (c) {
      cfg = c;
      try {
        var s = cfg.load();
        if (!s.erfolge || typeof s.erfolge.xp !== "number") {
          /* Migration: schon erreichte Schwellen still als gesehen markieren */
          var h = hoechsteSchwelle(cfg.total());
          if (h > 0) { s.erfolge = { xp: h }; cfg.save(s); }
        }
      } catch (e) {}
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && toast) schliessen(); }, true);
      document.addEventListener("pointerdown", function () { if (toast) schliessen(); }, true);
    },
    /* Antwort im Schritt: richtig=true/false, erst=true wenn beim ersten Versuch richtig */
    antwort: function (richtig, erst) {
      if (!cfg) return;
      if (!richtig || !erst) { serie = 0; return; }   /* Serie endet still */
      serie++;
      var total = 0, s, h;
      try { total = cfg.total(); s = cfg.load(); } catch (e) { s = null; }
      h = hoechsteSchwelle(total);
      if (s && h > gefeiert(s)) {
        s.erfolge = { xp: h };
        try { cfg.save(s); } catch (e2) {}
        zeige("xp", "⭐", zahl(h) + " XP erreicht!", TEXTE_XP[h]);
        return;
      }
      if (SERIEN.indexOf(serie) >= 0 || (serie > 10 && serie % 10 === 0)) {
        zeige("serie", "🔥", serie + " richtig in Folge!", TEXTE_SERIE[serie] || "Das sitzt.");
      }
    },
    kapitel: function (name) {
      zeige("kapitel", "🏆", "Kapitel geschafft!", "Du hast alle Fälle in „" + name + "“ gelöst.");
    },
    muster: function () {
      zeige("muster", "⚖️", "Musterfall geschafft!", "Du hast alle Schritte durchgespielt.");
    },
    schliessen: schliessen
  };
})();
