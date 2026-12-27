/* Vollbild rechts oben, wie im Buchungstrainer.
   Nur wenn der Browser Vollbild kann und nicht am Handy. Sonst kein Knopf. */
(function () {
  "use strict";
  var d = document, root = d.documentElement;
  function moeglich() {
    var an = d.fullscreenEnabled;
    if (an === undefined) an = d.webkitFullscreenEnabled;
    var req = root.requestFullscreen || root.webkitRequestFullscreen;
    var handy = false;
    try { handy = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600; } catch (e) { }
    return an === true && typeof req === "function" && !handy;
  }
  if (!moeglich()) return;

  var EIN = '<svg class="vb-ein" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var AUS = '<svg class="vb-aus" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function imVollbild() { return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function umschalten() {
    try {
      if (imVollbild()) {
        var ex = d.exitFullscreen || d.webkitExitFullscreen;
        if (ex) { var p = ex.call(d); if (p && p.catch) p.catch(function () { }); }
      } else {
        var rq = root.requestFullscreen || root.webkitRequestFullscreen;
        if (rq) { var q = rq.call(root); if (q && q.catch) q.catch(function () { }); }
      }
    } catch (e) { }
  }
  function knopf() {
    var b = d.createElement("button");
    b.type = "button";
    b.className = "rq-vollbild";
    b.id = "rq-vollbild";
    b.innerHTML = EIN + AUS + '<span class="rq-vollbild-txt">Vollbild</span>';
    b.addEventListener("click", umschalten);
    return b;
  }
  function ziel() {
    return d.querySelector("header.top")
      || d.querySelector(".lw-innen-kopf")
      || d.querySelector(".kz-kopf")
      || d.querySelector("header.bm-kopf")
      || d.querySelector(".playhead");
  }
  function stand(b) {
    var an = imVollbild();
    var t = an ? "Vollbild beenden" : "Vollbild";
    b.classList.toggle("vb-an", an);
    b.setAttribute("aria-pressed", an ? "true" : "false");
    b.setAttribute("aria-label", t);
    b.title = t;
    var tx = b.querySelector(".rq-vollbild-txt");
    if (tx && tx.textContent !== t) tx.textContent = t;
  }
  function einbauen() {
    var z = ziel();
    var b = d.getElementById("rq-vollbild");
    if (!z) { if (b) b.remove(); return; }
    if (!b) b = knopf();
    var bf = z.querySelector(":scope > .bf-knopf");
    if (bf) {
      if (b.parentNode !== z || b.nextElementSibling !== bf) z.insertBefore(b, bf);
    } else if (z.classList.contains("playhead")) {
      var hr = z.querySelector(":scope > .headright");
      if (hr) {
        if (b.parentNode !== hr || hr.lastElementChild !== b) hr.appendChild(b);
      } else if (b.parentNode !== z || z.lastElementChild !== b) z.appendChild(b);
    } else if (b.parentNode !== z || z.lastElementChild !== b) {
      z.appendChild(b);
    }
    if (z.classList.contains("lw-innen-kopf")) {
      var bf2 = z.querySelector(":scope > .bf-knopf");
      if (bf2) b.style.right = Math.round(bf2.getBoundingClientRect().width + 16) + "px";
    } else {
      b.style.right = "";
    }
    stand(b);
  }
  var geplant = false;
  function planen() {
    if (geplant) return;
    geplant = true;
    requestAnimationFrame(function () { geplant = false; einbauen(); });
  }
  function start() {
    new MutationObserver(planen).observe(d.body, { childList: true, subtree: true });
    d.addEventListener("fullscreenchange", planen);
    d.addEventListener("webkitfullscreenchange", planen);
    window.addEventListener("resize", planen);
    einbauen();
  }
  if (d.body) start(); else d.addEventListener("DOMContentLoaded", start);
})();
