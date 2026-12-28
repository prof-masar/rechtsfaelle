/* Lizenz der Recht Quest (Vorschau 16.12.2026) – nach dem Muster des Buchungstrainers.
   - Ohne Freischaltung bleibt die Recht Quest frei nutzbar. Die Lizenz verbindet ein Gerät mit einer Klasse (Klassencode der Lehrkraft)
     oder schaltet es mit einem gemeinsamen Klassen-Schlüssel frei (generischer Code, für alle Schülerinnen und Schüler gleich, ohne Namen).
   - Jede Anfrage trägt die App-Kennung "rq": Buchungstrainer-Schlüssel und Buchungstrainer-Klassencodes werden vom Server abgelehnt.
   - Gespeichert wird nur auf diesem Gerät: eine zufällige Geräte-Kennung, das signierte Token, der Klassen-Summenschlüssel und der zuletzt gemeldete Stand.
   - Der Lernfortschritt bleibt im Browser (rechtsquest_v1). An den Server geht für die Lehrkraft nur die DIFFERENZ von vier Zahlen zur Klassensumme,
     ohne Token, ohne Geräte-Kennung, ohne Platznummer (wie im Buchungstrainer). Kein Tracking, keine Namen. */
(function () {
  "use strict";
  var K = window.RQ_KONFIG || {};
  var APP = "rq";
  var P_ = "rechtsquest:lizenz:", K_GER = P_ + "geraet", K_TOK = P_ + "token", K_CHK = P_ + "checkin", K_KS = P_ + "ks", K_FORT = P_ + "fort", K_KL = P_ + "klasse";
  var L_ = "rechtsquest:lehrkraft:", K_LGER = L_ + "geraet", K_LTOK = L_ + "token", K_LCHK = L_ + "checkin";
  var ZEICHEN = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  var ls = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  function geraet() {
    var g = ls.get(K_GER);
    if (!g || !/^[A-Za-z0-9-]{16,64}$/.test(g)) {
      g = crypto.randomUUID ? crypto.randomUUID() : Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      ls.set(K_GER, g);
    }
    return g;
  }
  async function post(pfad, daten) {
    if (!K.lizenzServer) return { ok: false, fehler: "nicht_verfuegbar" };
    var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 10000);
    try {
      var body = Object.assign({ app: APP }, daten);
      var r = await fetch(K.lizenzServer.replace(/\/$/, "") + pfad, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal: ac.signal });
      var j = null; try { j = await r.json(); } catch (e) { }
      return j && typeof j === "object" ? j : { ok: false, fehler: "nicht_verfuegbar" };
    } catch (e) { return { ok: false, fehler: "nicht_verfuegbar" }; } finally { clearTimeout(to); }
  }

  const b64u = s => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  /* --- Ed25519-Prüfung: zuerst WebCrypto, sonst kleine BigInt-Implementierung (RFC 8032) --- */
  const P = 2n ** 255n - 19n, L = 2n ** 252n + 27742317777372353535851937790883648493n;
  const md = (a, m = P) => { const r = a % m; return r >= 0n ? r : r + m; };
  const pw = (b, e) => { let r = 1n; b = md(b); while (e > 0n) { if (e & 1n) r = r * b % P; b = b * b % P; e >>= 1n; } return r; };
  const inv = a => pw(a, P - 2n);
  const D = md(-121665n * inv(121666n)), D2 = md(2n * D), SQ = pw(2n, (P - 1n) / 4n);
  const leInt = u => { let n = 0n; for (let i = u.length - 1; i >= 0; i--) n = (n << 8n) | BigInt(u[i]); return n; };
  function add(p, q) {
    const [X1, Y1, Z1, T1] = p, [X2, Y2, Z2, T2] = q;
    const A = md((Y1 - X1) * (Y2 - X2)), B = md((Y1 + X1) * (Y2 + X2)), Cc = md(T1 * D2 * T2), Dd = md(2n * Z1 * Z2);
    const E = B - A, F = Dd - Cc, G = Dd + Cc, H = B + A;
    return [md(E * F), md(G * H), md(F * G), md(E * H)];
  }
  function mul(p, n) { let r = [0n, 1n, 1n, 0n]; while (n > 0n) { if (n & 1n) r = add(r, p); p = add(p, p); n >>= 1n; } return r; }
  function enc(p) { const zi = inv(p[2]), x = md(p[0] * zi), y = md(p[1] * zi); let n = y | ((x & 1n) << 255n); const o = new Uint8Array(32); for (let i = 0; i < 32; i++) { o[i] = Number(n & 255n); n >>= 8n; } return o; }
  function dec(u) {
    let y = leInt(u); const sign = y >> 255n; y &= (1n << 255n) - 1n; if (y >= P) return null;
    const y2 = y * y % P, uu = md(y2 - 1n), v = md(D * y2 + 1n);
    let x = md(uu * pw(v, 3n) % P * pw(uu * pw(v, 7n) % P, (P - 5n) / 8n));
    const vx2 = md(v * x * x);
    if (vx2 !== uu) { if (vx2 === md(-uu)) x = md(x * SQ); else return null; }
    if (x === 0n && sign) return null;
    if ((x & 1n) !== sign) x = md(-x);
    return [x, y, 1n, md(x * y)];
  }
  const BX = 15112221349535400772501151409588531511454012693041857206046113283949847762202n, BY = 46316835694926478169428394003475163141307993866256225615783033603165251855960n;
  const BASIS = [BX, BY, 1n, md(BX * BY)];
  async function verifyJS(pk, msg, sig) {
    if (sig.length !== 64 || pk.length !== 32) return false;
    const A = dec(pk), R = dec(sig.slice(0, 32)); if (!A || !R) return false;
    const S = leInt(sig.slice(32)); if (S >= L) return false;
    const hb = new Uint8Array(await crypto.subtle.digest("SHA-512", new Uint8Array([...sig.slice(0, 32), ...pk, ...msg])));
    const h = md(leInt(hb), L);
    const l = enc(mul(BASIS, S)), r = enc(add(R, mul(A, h)));
    return l.every((b, i) => b === r[i]);
  }
  async function verify(pk, msg, sig) {
    try {
      const key = await crypto.subtle.importKey("raw", pk, { name: "Ed25519" }, false, ["verify"]);
      return await crypto.subtle.verify({ name: "Ed25519" }, key, sig, msg);
    } catch (e) { return verifyJS(pk, msg, sig); }   // Browser ohne Ed25519 in WebCrypto
  }

  async function tokenLesen(t) {
    try {
      var teile = String(t).split("."); if (teile.length !== 2) return null;
      var msg = b64u(teile[0]), sig = b64u(teile[1]);
      if (!K.lizenzSchluessel || !(await verify(b64(K.lizenzSchluessel), msg, sig))) return null;
      var p = JSON.parse(new TextDecoder().decode(msg));
      if (!p || p.v !== 2 || !Number.isInteger(p.cid)) return null;
      if ((p.app || "bt") !== APP) return null;   // Token einer anderen App gilt hier nicht
      return p;
    } catch (e) { return null; }
  }

  var zustand = null;   // { cid, bis, exp, rol, kl, test, klasse }
  function ausToken(p) {
    var kl = null; try { kl = JSON.parse(ls.get(K_KL) || "null"); } catch (e) { }
    return { cid: p.cid, bis: p.cb, exp: p.exp, rol: p.rol === "lehrer" ? "lehrer" : "schueler", kl: Number.isInteger(p.kl) ? p.kl : 0, test: !!p.test,
      klasse: kl && kl.kl === p.kl ? kl : null };
  }
  function lernwegLokalSetzen(lw, titel) {
    var N = 7, order = [0, 1, 2, 3, 4, 5, 6], hidden = [];
    if (typeof lw === "string" && lw) {
      var seen = {}, neu = [];
      lw.split("").forEach(function (c) {
        var n = parseInt(c, 10) - 1;
        if (n >= 0 && n < N && !seen[n]) { seen[n] = true; neu.push(n); }
      });
      if (neu.length) {
        for (var i = 0; i < N; i++) if (!seen[i]) { neu.push(i); hidden.push(i); }
        order = neu;
      }
    }
    var altTitel = "";
    try { var raw = JSON.parse(ls.get("rq_lernweg_v1") || "null"); if (raw && typeof raw.titel === "string") altTitel = raw.titel; } catch (e) { }
    var neuTitel = typeof titel === "string" && titel ? titel.slice(0, 60) : altTitel;
    ls.set("rq_lernweg_v1", JSON.stringify({ order: order, hidden: hidden, titel: neuTitel }));
  }
  async function annehmen(token, klasse) {
    var p = await tokenLesen(token);
    if (!p) return false;
    ls.set(K_TOK, token); ls.set(K_CHK, String(Date.now()));
    if (klasse && Number.isInteger(p.kl)) {
      var lwVal = typeof klasse.lernweg === "string" && klasse.lernweg ? klasse.lernweg : null;
      ls.set(K_KL, JSON.stringify({ kl: p.kl, name: klasse.name || "", platz: klasse.platz || 0, lernweg: lwVal }));
      if (typeof klasse.ks === "string") ls.set(K_KS, JSON.stringify({ kl: p.kl, ks: klasse.ks }));
      var hatUrlLw = false;
      try { hatUrlLw = new URLSearchParams(location.search).has("lw"); } catch (e) { }
      if (!hatUrlLw && Object.prototype.hasOwnProperty.call(klasse, "lernweg")) {
        lernwegLokalSetzen(lwVal, klasse.name || "");
      }
    }
    zustand = ausToken(p);
    return true;
  }
  function vergessen() { [K_TOK, K_CHK, K_KS, K_FORT, K_KL, P_ + "klassencode"].forEach(ls.del); zustand = null; }
  async function laden() {
    var lt = ls.get(K_LTOK), lehrerAbg = null;
    if (lt) {
      var lp = await tokenLesen(lt);
      if (lp && lp.rol === "lehrer") {
        var lzZ = ausToken(lp);
        lzZ.quelle = "lehrkraft";
        if (Date.now() / 1000 > lp.exp) { lzZ.abgelaufen = true; lehrerAbg = lzZ; }
        else { zustand = lzZ; return zustand; }
      }
    }
    var t = ls.get(K_TOK);
    if (t) {
      var p = await tokenLesen(t);
      if (p) {
        zustand = ausToken(p);
        zustand.quelle = "lizenz";
        if (Date.now() / 1000 > p.exp) zustand.abgelaufen = true;
        return zustand;
      }
    }
    zustand = lehrerAbg;
    return zustand;
  }
  function norm(eingabe) {
    var s = String(eingabe || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (s.length === 18 && /^(RQ|PK|BT)/.test(s)) s = s.slice(2);
    if (s.length !== 8 && s.length !== 16) return null;
    for (var i = 0; i < s.length; i++) if (ZEICHEN.indexOf(s[i]) < 0) return null;
    return s;
  }

  /* ---------- Fortschritt als Klassensumme (nur Differenzen, wie im Buchungstrainer) ---------- */
  // Vier Zahlen aus dem lokalen Fortschritt: s = Stufe, b = abgeschlossene Fälle, n = begonnene Fälle, r = abgeschlossene Fälle (r <= n). Nichts davon verlässt das Gerät einzeln.
  function kennzahlen() {
    var st = null; try { st = JSON.parse(ls.get("rechtsquest_v1") || "null"); } catch (e) { }
    var items = st && st.items && typeof st.items === "object" ? st.items : {};
    var xp = 0, begonnen = 0, fertig = 0;
    Object.keys(items).forEach(function (id) {
      var it = items[id] || {}, x = Math.max(Number(it.bestXp) || 0, Number(it.teilXp) || 0);
      xp += x; if (x > 0 || it.done) begonnen++; if (it.done) fertig++;
    });
    var stufe = xp > 0 ? Math.min(500, Math.floor(xp / 100) + 1) : 0;
    return { s: stufe, b: Math.min(5000, fertig), n: Math.min(100000, begonnen), r: Math.min(100000, fertig) };
  }
  var uebt = function (f) { return (f.n > 0 || f.b > 0 || f.s > 0) ? 1 : 0; };
  function ksLesen(kl) { try { var o = JSON.parse(ls.get(K_KS) || "null"); return o && o.kl === kl ? o.ks : null; } catch (e) { return null; } }
  function basis(kl) { try { var o = JSON.parse(ls.get(K_FORT) || "null"); return o && o.kl === kl ? o : null; } catch (e) { return null; } }
  var sendet = false, timer = 0;
  async function fortSenden() {
    if (sendet || !zustand || !zustand.kl || zustand.rol === "lehrer") return;
    var kl = zustand.kl, ks = ksLesen(kl); if (!ks) return;
    var f = kennzahlen(), b = basis(kl) || { s: 0, b: 0, n: 0, r: 0 };
    var d = { ds: f.s - b.s, db: f.b - b.b, dn: f.n - b.n, dr: f.r - b.r, du: uebt(f) - uebt(b) };
    if (!(d.ds || d.db || d.dn || d.dr || d.du)) return;
    sendet = true;
    try {
      var j = await post("/api/fortschritt.php", { ks: ks, fort: d });   // kein Token, keine Geräte-Kennung
      if (j && j.ok) ls.set(K_FORT, JSON.stringify({ kl: kl, s: f.s, b: f.b, n: f.n, r: f.r }));
      else if (j && j.fehler === "klasse_unbekannt") ls.del(K_KS);
    } finally { sendet = false; }
  }
  async function fortRueckzug() {
    if (!zustand || !zustand.kl) return;
    var kl = zustand.kl, ks = ksLesen(kl), b = basis(kl);
    if (ks && b) { try { await post("/api/fortschritt.php", { ks: ks, fort: { ds: -b.s, db: -b.b, dn: -b.n, dr: -b.r, du: -uebt(b) } }); } catch (e) { } }
    ls.del(K_FORT);
  }
  function fortschrittGeaendert(sofort) {
    if (!zustand || !zustand.kl) return;
    if (sofort) { clearTimeout(timer); timer = 0; return fortSenden(); }
    if (timer) return;
    timer = setTimeout(function () { timer = 0; fortSenden(); }, 20000);   // höchstens ein Aufruf je 20 Sekunden
  }

  /* ---------- Freischalten, Klasse, Check-in, Abmelden ---------- */
  var FEHLER = {
    ungueltig: "Diesen Code gibt es nicht. Bitte prüfe die Schreibweise.",
    klasse_unbekannt: "Diesen Klassencode gibt es nicht. Bitte prüfe die Schreibweise oder frag deine Lehrkraft.",
    falsche_app: "Dieser Schlüssel gilt für eine andere App (zum Beispiel den Buchungstrainer), nicht für die Recht Quest.",
    voll: "Alle Plätze sind belegt. Bitte sag deiner Lehrkraft Bescheid.",
    geraetegrenze: "Mit diesem Schlüssel sind schon zu viele Geräte angemeldet.",
    inaktiv: "Dieser Zugang ist gesperrt.", abgelaufen: "Diese Lizenz ist abgelaufen.", noch_nicht_gueltig: "Diese Lizenz gilt noch nicht.",
    schulschluessel: "Das ist ein Schulschlüssel für Lehrkräfte. Bitte auf der Seite für Lehrkräfte eingeben.",
    zu_viele_versuche: "Zu viele Versuche. Bitte warte 15 Minuten.",
    nicht_verfuegbar: demoAktiv ? "Der Lizenzserver ist gerade nicht erreichbar. Ohne Verbindung bleibt nur die Demo offen. Bitte später noch einmal versuchen." : "Der Lizenzserver ist gerade nicht erreichbar. Die Recht Quest funktioniert trotzdem, nur ohne Klasse."
  };
  function fehlerText(f) { return FEHLER[f] || (["anfrage", "methode", "herkunft", "https_noetig", "nicht_eingerichtet"].indexOf(f) >= 0 ? FEHLER.nicht_verfuegbar : "Das hat nicht geklappt. Bitte später noch einmal versuchen."); }
  /** Klassencode (8 Zeichen) oder Schlüssel (16 Zeichen) einlösen. Antwort { ok, text }. */
  async function einloesen(eingabe) {
    var s = norm(eingabe);
    var warKlasse = s.length === 8;
    if (!s) return { ok: false, text: "Bitte den Klassencode (8 Zeichen) oder den Schlüssel (16 Zeichen) eingeben." };
    var altTok = ls.get(K_TOK), alt = zustand;
    if (alt && alt.kl) await fortRueckzug();
    var j;
    if (s.length === 8) j = await post("/api/klasse.php", { aktion: "beitreten", code: s, geraet: geraet() });
    else j = await post("/api/activate.php", { schluessel: s, geraet: geraet() });
    if (j.ok && j.rolle === "lehrer" && !j.klasse) {   // Lehrkraft-Schlüssel gehört auf die Lehrkraft-Seite: Platz gleich wieder freigeben
      await post("/api/release.php", { token: j.token, geraet: geraet() });
      return { ok: false, text: "Das ist ein Schlüssel für Lehrkräfte. Bitte auf der Seite für Lehrkräfte eingeben." };
    }
    if (j.ok && await annehmen(j.token, j.klasse || null)) {
      if (!j.klasse) { ls.del(K_KL); ls.del(K_KS); zustand.klasse = null; }
      if (j.klasse && warKlasse) ls.set(P_ + "klassencode", s); else if (!j.klasse) ls.del(P_ + "klassencode");   // nur lokal, für die Live-Abstimmung am Beamer
      if (altTok && alt && alt.cid !== zustand.cid) post("/api/release.php", { token: altTok, geraet: geraet() });
      fortschrittGeaendert(true);
      return { ok: true, text: j.klasse ? "Verbunden mit der Klasse „" + (j.klasse.name || "") + "“." : "Die Recht Quest ist auf diesem Gerät freigeschaltet." };
    }
    if (j.ok) return { ok: false, text: FEHLER.nicht_verfuegbar };
    return { ok: false, text: fehlerText(j.fehler), fehler: j.fehler };
  }
  async function checkin(erzwingen) {
    if (zustand && zustand.quelle === "lehrkraft") {
      var lt = ls.get(K_LTOK), lg = ls.get(K_LGER);
      if (!lt || !lg) return null;
      if (!erzwingen && Date.now() - (+ls.get(K_LCHK) || 0) < 6 * 3600 * 1000) return true;
      var lj = await post("/api/refresh.php", { token: lt, geraet: lg });
      if (lj.ok && lj.token) {
        var lp = await tokenLesen(lj.token);
        if (lp && lp.rol === "lehrer") {
          ls.set(K_LTOK, lj.token); ls.set(K_LCHK, String(Date.now()));
          zustand = ausToken(lp); zustand.quelle = "lehrkraft";
          return true;
        }
      }
      if (["freigegeben", "inaktiv", "abgelaufen", "token_ungueltig", "ungueltig", "falsche_app"].indexOf(lj.fehler) >= 0) {
        ls.del(K_LTOK); ls.del(K_LCHK);
        await laden();
        return false;
      }
      return null;
    }
    var t = ls.get(K_TOK); if (!t) return null;
    if (!erzwingen && Date.now() - (+ls.get(K_CHK) || 0) < 6 * 3600 * 1000) return true;
    var j = await post("/api/refresh.php", { token: t, geraet: geraet() });
    if (j.ok) {
      var kl = j.klasse ? { name: j.klasse.name, platz: j.klasse.platz, ks: j.klasse.ks } : null;
      return await annehmen(j.token, kl);
    }
    if (["freigegeben", "inaktiv", "abgelaufen", "token_ungueltig", "ungueltig", "falsche_app"].indexOf(j.fehler) >= 0) { vergessen(); return false; }
    return null;   // offline: Token gilt bis zu seiner Frist weiter
  }
  async function abmelden() {
    await fortRueckzug();
    var t = ls.get(K_TOK);
    var j = t ? await post("/api/release.php", { token: t, geraet: geraet() }) : { ok: true };
    if (j.ok || ["freigegeben", "token_ungueltig", "ungueltig"].indexOf(j.fehler) >= 0) { vergessen(); return { ok: true, text: "Abgemeldet. Der Platz ist wieder frei. Dein Fortschritt bleibt auf diesem Gerät." }; }
    return { ok: false, text: fehlerText(j.fehler) };
  }

  /* ---------- kleine Leiste auf der Quest-Startseite ---------- */
  function leiste() {
    if (!document.body || document.body.getAttribute("data-rq-seite") || document.body.getAttribute("data-lv-seite")) return;   // nicht auf Lizenz- oder Lehrerseiten
    var el = document.getElementById("rq-lz-leiste");
    if (!el) { el = document.createElement("div"); el.id = "rq-lz-leiste"; el.className = "rq-lz-leiste"; document.body.insertBefore(el, document.body.firstChild); }
    el.textContent = "";
    var txt = document.createElement("span"), a = document.createElement("a");
    a.href = "freischalten.html";
    if (zustand && !zustand.abgelaufen && zustand.rol === "lehrer") {
      txt.textContent = "Lehrkraft angemeldet · alle Bereiche offen";
      a.href = "lehrkraft.html";
      a.textContent = "Lehrkraft-Seite";
    }
    else if (zustand && !zustand.abgelaufen && zustand.klasse) { txt.textContent = "Klasse „" + zustand.klasse.name + "“ verbunden"; a.textContent = "ändern"; }
    else if (zustand && !zustand.abgelaufen) { txt.textContent = "Freigeschaltet"; a.textContent = "Details"; }
    else if (zustand && zustand.abgelaufen) { txt.textContent = "Deine Freischaltung ist abgelaufen"; a.textContent = "Code eingeben"; }
    else if (demoAktiv) { txt.textContent = "Demo · Bereich 1 (Recht und Staat) frei"; a.textContent = "Klassencode eingeben"; }
    else { txt.textContent = "Von deiner Lehrkraft?"; a.textContent = "Klassencode eingeben"; }
    el.appendChild(txt); el.appendChild(a);
  }

  /* Demo-Schalter: Erst wenn in konfig.js Server UND öffentlicher Prüfschlüssel eingetragen sind, gibt es die Demo (ohne Code nur die ersten 4 Themen).
     Solange der Prüfschlüssel leer ist, bleibt alles offen wie bisher. */
  var demoAktiv = !!(K.lizenzServer && K.lizenzSchluessel);
  function frei() {   // gültige Freischaltung für die Recht Quest? Offline abgelaufene Frist zählt wie im Buchungstrainer nicht mehr.
    if (!zustand || zustand.abgelaufen) return false;
    return !(zustand.exp && Date.now() / 1000 >= zustand.exp);
  }
  var gemeldet = null;
  function melden() {
    var f = frei();
    if (gemeldet !== null && gemeldet !== f) { try { window.dispatchEvent(new Event("rq-lizenz-geaendert")); } catch (e) { } }
    gemeldet = f;
  }

  async function lernwegLaden() {
    if (!K.lizenzServer) return null;
    if (!zustand) await laden();
    if (!zustand || zustand.quelle === "lehrkraft" || zustand.rol === "lehrer" || !zustand.kl || !frei()) return null;
    var t = ls.get(K_TOK);
    if (!t) return null;
    var j = await post("/api/klasse.php", { aktion: "lernweg", token: t, geraet: geraet() });
    if (!j || !j.ok) return null;
    var lwVal = typeof j.lernweg === "string" && j.lernweg ? j.lernweg : null;
    try {
      var kl = JSON.parse(ls.get(K_KL) || "null") || { kl: zustand.kl, name: j.klasse || "", platz: 0 };
      if (kl.kl === zustand.kl) {
        kl.lernweg = lwVal;
        if (j.klasse) kl.name = j.klasse;
        ls.set(K_KL, JSON.stringify(kl));
        zustand.klasse = kl;
      }
    } catch (e) { }
    return { ok: true, lernweg: lwVal, klasse: j.klasse || "", stand: j.stand || 0 };
  }

  function istLehrkraft() { return !!(frei() && zustand && zustand.rol === "lehrer"); }
  window.RQ_LIZENZ = { frei: frei, istLehrkraft: istLehrkraft, demoAktiv: demoAktiv, geraet: geraet, post: post, tokenLesen: tokenLesen, laden: laden, lernwegLaden: lernwegLaden, status: function () { return zustand; }, einloesen: einloesen, checkin: checkin,
    abmelden: abmelden, kennzahlen: kennzahlen, fortschrittGeaendert: fortschrittGeaendert, fehlerText: fehlerText, norm: norm, aktiv: !!(K.lizenzServer && K.lizenzSchluessel) };

  // Start: Token lokal prüfen, Leiste zeigen, ab und zu Check-in, Fortschritt melden (nur mit Klasse)
  function starten() {
    laden().then(function () {
      leiste(); melden();
      return checkin(false);
    }).then(function () { leiste(); melden(); fortschrittGeaendert(true); });
    window.addEventListener("rq-fortschritt", function () { fortschrittGeaendert(false); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) fortschrittGeaendert(true); });
  }
  // lizenz.js steht jetzt im Kopf der Seite, damit die Freischaltung vor dem ersten Zeichnen der Quest gelesen ist.
  if (window.RQ_LIZENZ.aktiv) {
    if (document.body) starten(); else document.addEventListener("DOMContentLoaded", starten);
  }
})();
