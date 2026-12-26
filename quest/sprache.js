/* Recht Quest – Zwei Sprachstufen: Einfache Sprache vs. Fachsprache.
   Lokal gespeichert unter "rq_sprache" ("einfach" | "fach"). Kein Tracking. */
(function () {
  "use strict";
  var KEY = "rq_sprache";
  var modus = "einfach";
  try {
    var saved = localStorage.getItem(KEY);
    if (saved === "fach" || saved === "einfach") modus = saved;
  } catch (e) {}

  /* Gezielte zweistufige Texte für klassische Fälle & Gerichtsverhandlung.
     Schlüssel: Kennung -> { einleitung, schritte: [ { zusatz, text, optionen: { origText: { text, feedback } } } ], abschluss } */
  var FAELLE = {
    "6.8": {
      einfach: {
        einleitung: "Kemal verkauft dasselbe E-Bike zweimal: zuerst an Xenia, dann an Emre. Emre bekommt das Rad zuerst und fährt damit nach Hause. Xenia hat schon bezahlt und will das Rad.",
        schritte: [
          {
            text: "Wem gehört das E-Bike jetzt?",
            optionen: [
              { text: "Keinem von beiden, Kemal bleibt Eigentümer.", feedback: "Nein. Emre hat das Rad zuerst bekommen und ist damit Eigentümer geworden (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Emre, weil er das Rad zuerst bekommen hat.", feedback: "Richtig. Wenn jemand eine Sache zweimal verkauft, gehört sie dem, der sie zuerst bekommt. Emre hat das Rad zuerst erhalten – darum gehört es ihm (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Xenia, weil sie zuerst gekauft hat.", feedback: "Nein. Nicht der frühere Kaufvertrag entscheidet, sondern wer das Rad zuerst bekommt (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." }
            ]
          },
          {
            zusatz: "Kemal verkauft dasselbe E-Bike zweimal: an Xenia und an Emre. Xenia hat schon bezahlt, aber Emre bekommt das Rad zuerst. Xenia geht leer aus.",
            text: "Von wem kann Xenia jetzt etwas verlangen?",
            optionen: [
              { text: "Von Emre, er muss das Rad herausgeben.", feedback: "Nein. Emre hat das Rad zuerst bekommen – es gehört ihm (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Von niemandem, sie hat einfach Pech.", feedback: "Nein. Kemal hat Xenia geschädigt und muss ihr den Kaufpreis zurückzahlen bzw. haften (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Von Kemal, er muss ihr haften.", feedback: "Richtig. Das Rad gehört Emre, weil er es zuerst bekommen hat. Kemal muss Xenia aber haften (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." }
            ]
          }
        ],
        abschluss: "Wenn eine Sache zweimal verkauft wird, gehört sie dem, der sie zuerst bekommt. Der Verkäufer muss dem anderen Käufer aber haften (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])."
      },
      fach: {
        einleitung: "Doppelverkauf einer beweglichen Sache: Kemal veräußert dasselbe E-Bike zunächst an Xenia und anschließend an Emre. Emre erlangt als Erster die Übergabe und nimmt das E-Bike mit. Xenia hat den Kaufpreis bereits entrichtet und begehrt die Herausgabe.",
        schritte: [
          {
            text: "Wer hat Eigentum am E-Bike erworben?",
            optionen: [
              { text: "Keiner der beiden; Kemal bleibt Eigentümer.", feedback: "Nein. Mit der Übergabe an Emre ist der Eigentumserwerb wirksam vollzogen worden (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Emre aufgrund der früheren Übergabe.", feedback: "Richtig. Beim Doppelverkauf einer beweglichen Sache erwirbt nach § 430 Allgemeines bürgerliches Gesetzbuch [ABGB] jene Person Eigentum, der die Sache zuerst übergeben wurde." },
              { text: "Xenia aufgrund des früheren Kaufvertrags.", feedback: "Nein. Nicht der frühere Titel (Vertrag), sondern die frühere Übergabe (Modus) entscheidet über den Eigentumserwerb (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." }
            ]
          },
          {
            zusatz: "Doppelverkauf: Kemal hat dasselbe E-Bike an Xenia und an Emre veräußert. Emre hat durch die frühere Übergabe Eigentum erworben. Xenia hat den Kaufpreis bereits geleistet, erlangt jedoch kein Eigentum.",
            text: "Gegen wen stehen Xenia Ansprüche wegen der Nichterfüllung zu?",
            optionen: [
              { text: "Gegen Emre auf Herausgabe des E-Bikes.", feedback: "Nein. Emre hat durch die frühere Übergabe wirksam Eigentum erworben (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Gegen niemanden; das Risiko trägt Xenia.", feedback: "Nein. Der Veräußerer haftet dem verletzten Teil für die Nichterfüllung (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Gegen Kemal als Veräußerer (Haftung auf Rückzahlung und Schadenersatz).", feedback: "Richtig. Die Sache gebührt dem Erwerber mit der früheren Übergabe; der Veräußerer haftet jedoch dem verletzten Teil nach § 430 Allgemeines bürgerliches Gesetzbuch [ABGB]." }
            ]
          }
        ],
        abschluss: "Beim Doppelverkauf gebührt die bewegliche Sache dem Erwerber mit der früheren Übergabe; der Veräußerer haftet dem verletzten Teil (§ 430 Allgemeines bürgerliches Gesetzbuch [ABGB])."
      }
    },
    "7.27": {
      einfach: {
        einleitung: "Der vierjährige Anton spielt allein an einer stark befahrenen Straße. Seine Mutter telefoniert im Haus und passt nicht auf ihn auf. Anton wirft einen Stein auf ein parkendes Auto und zerkratzt den Lack.",
        schritte: [
          {
            text: "Wer muss für den Schaden am Auto zahlen?",
            optionen: [
              { text: "Nur das Kind, weil es den Stein geworfen hat.", feedback: "Nein. Ein vierjähriges Kind muss für so einen Schaden grundsätzlich nicht selbst zahlen (§§ 1309, 1310 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Niemand, Kinder unter 14 zahlen nicht.", feedback: "Nein. Wer die Aufsichtspflicht über ein Kind hat und nicht aufpasst, muss für den Schaden haften (§ 1309 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Die Mutter, weil sie nicht auf Anton aufgepasst hat.", feedback: "Richtig. Die Mutter hat ihre Aufsichtspflicht verletzt und muss für den Schaden am Auto zahlen (§ 1309 Allgemeines bürgerliches Gesetzbuch [ABGB])." }
            ]
          }
        ],
        abschluss: "Ein Kleinkind haftet grundsätzlich nicht selbst. Wer seine Aufsichtspflicht vernachlässigt, muss für den Schaden zahlen (§ 1309 Allgemeines bürgerliches Gesetzbuch [ABGB])."
      },
      fach: {
        einleitung: "Der vierjährige, deliktsunfähige Anton spielt unbeaufsichtigt an einer stark befahrenen Straße, während seine obsorge- und aufsichtspflichtige Mutter im Haus telefoniert. Anton beschädigt mit einem Steinwurf den Lack eines parkenden Pkw.",
        schritte: [
          {
            text: "Wer haftet schadenersatzrechtlich für die Sachbeschädigung?",
            optionen: [
              { text: "Ausschließlich das Kind als unmittelbarer Schädiger.", feedback: "Nein. Unmündige unter 14 Jahren sind grundsätzlich deliktsunfähig (§§ 1309, 1310 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Niemand, da Kinder unter 14 Jahren deliktsunfähig sind.", feedback: "Nein. Bei schuldhafter Verletzung der Aufsichtspflicht haftet die aufsichtspflichtige Person (§ 1309 Allgemeines bürgerliches Gesetzbuch [ABGB])." },
              { text: "Die Mutter wegen Verletzung der Aufsichtspflicht.", feedback: "Richtig. Die Mutter haftet auf Schadenersatz, weil sie ihre Aufsichtspflicht gegenüber dem deliktsunfähigen Kind schuldhaft vernachlässigt hat (§ 1309 Allgemeines bürgerliches Gesetzbuch [ABGB])." }
            ]
          }
        ],
        abschluss: "Unmündige unter 14 Jahren sind grundsätzlich deliktsunfähig; wegen Verletzung der Aufsichtspflicht haftet die aufsichtspflichtige Person auf Schadenersatz (§ 1309 Allgemeines bürgerliches Gesetzbuch [ABGB])."
      }
    }
  };

  function get() { return modus; }
  function istFach() { return modus === "fach"; }

  function aktualisiereKnoepfe() {
    document.querySelectorAll("[data-sprache]").forEach(function (b) {
      var aktiv = b.getAttribute("data-sprache") === modus;
      b.setAttribute("aria-pressed", aktiv ? "true" : "false");
      b.classList.toggle("aktiv", aktiv);
    });
    document.documentElement.setAttribute("data-rq-sprache", modus);
  }

  function set(neu) {
    if (neu !== "einfach" && neu !== "fach") return;
    if (neu === modus) return;
    modus = neu;
    try { localStorage.setItem(KEY, modus); } catch (e) {}
    aktualisiereKnoepfe();
    if (window.BF && typeof window.BF.sagen === "function") {
      window.BF.sagen("Sprachstufe: " + (modus === "fach" ? "Fachsprache" : "Einfache Sprache") + ".");
    }
    try {
      window.dispatchEvent(new CustomEvent("rq-sprache-geaendert", { detail: { modus: modus } }));
    } catch (e) {}
  }

  function umschalter() {
    var grp = document.createElement("div");
    grp.className = "rq-sprache-gruppe";
    grp.setAttribute("role", "group");
    grp.setAttribute("aria-label", "Sprachstufe wählen");
    [["einfach", "Einfache Sprache"], ["fach", "Fachsprache"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "rq-sprache-btn" + (modus === pair[0] ? " aktiv" : "");
      b.setAttribute("data-sprache", pair[0]);
      b.setAttribute("aria-pressed", modus === pair[0] ? "true" : "false");
      b.textContent = pair[1];
      b.addEventListener("click", function () { set(pair[0]); });
      grp.appendChild(b);
    });
    return grp;
  }

  /* Allgemeine sanfte Glättung für Fälle ohne eigene Zweistufen-Fassung */
  function allgemein(text) {
    if (!text) return "";
    if (modus === "fach") return text;
    return String(text)
      .replace(/zuerst übergeben bekommen/g, "zuerst bekommen")
      .replace(/hat es zuerst übergeben bekommen/g, "hat es zuerst bekommen")
      .replace(/übergeben bekam/g, "bekommen hat")
      .replace(/gebührt dem, dem sie zuerst übergeben wurde/g, "gehört dem, der sie zuerst bekommen hat")
      .replace(/hat aber dem verletzten Teil zu haften/g, "muss dem anderen Käufer aber haften");
  }

  function fallText(kennung, schrittIdx, feld, orig, optIdx) {
    var eintrag = kennung && FAELLE[String(kennung)] && FAELLE[String(kennung)][modus];
    if (eintrag) {
      if (feld === "einleitung" && eintrag.einleitung) return eintrag.einleitung;
      if (feld === "abschluss" && eintrag.abschluss) return eintrag.abschluss;
      var st = eintrag.schritte && eintrag.schritte[schrittIdx || 0];
      if (st) {
        if (feld === "zusatz" && st.zusatz) return st.zusatz;
        if (feld === "text" && st.text) return st.text;
        if ((feld === "opt_text" || feld === "opt_feedback") && st.optionen && typeof optIdx === "number" && st.optionen[optIdx]) {
          var o = st.optionen[optIdx];
          if (feld === "opt_text" && o.text) return o.text;
          if (feld === "opt_feedback" && o.feedback) return o.feedback;
        }
      }
    }
    return allgemein(orig);
  }

  /* Hilfsfunktion für Objekte mit { einfach, fach } oder String */
  function waehle(v) {
    if (v && typeof v === "object" && ("einfach" in v || "fach" in v)) {
      return modus === "fach" ? (v.fach || v.einfach || "") : (v.einfach || v.fach || "");
    }
    return allgemein(v);
  }

  document.documentElement.setAttribute("data-rq-sprache", modus);
  window.RQSprache = {
    get: get,
    set: set,
    istFach: istFach,
    umschalter: umschalter,
    fallText: fallText,
    waehle: waehle,
    aktualisiereKnoepfe: aktualisiereKnoepfe
  };
})();
