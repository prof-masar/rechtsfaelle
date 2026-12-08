"""XP über alle Fälle, Persistenz, Migration, Erfolgs-Animationen, reduced-motion. Aufruf: QUEST_DIR=<quest> python3 test_erfolge.py"""
import json, os, re, subprocess, time
from playwright.sync_api import sync_playwright
import sys as _sys
_sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rq_nav import oeffne_fall, zur_startseite

Q = os.environ.get("QUEST_DIR", "/workspace/recht_quest/wt_xp/quest")
S = os.environ.get("QUEST_SCREEN_DIR_XP", "/workspace/recht_quest/screens_xp/")
PORT = os.environ.get("QUEST_PORT", "8931")
LIVE = os.environ.get("QUEST_URL")
os.makedirs(S, exist_ok=True)
srv = None if LIVE else subprocess.Popen(["python3", "-m", "http.server", PORT, "-d", Q], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = LIVE or ("http://localhost:%s/index.html" % PORT)
KEY = "rechtsquest_v1"
errs = []
WEITER = re.compile(r"Zum Abschluss|Weiter →")

def newpage(b, reduced=False):
    ctx = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=2,
                        reduced_motion="reduce" if reduced else "no-preference")
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in (m.location.get("url") or "") else None)
    return ctx, pg

def data(pg):
    return pg.evaluate("({k: window.KURZFAELLE, m: window.MUSTERFAELLE})")

def store(pg):
    return json.loads(pg.evaluate("k => localStorage.getItem(k)", KEY) or "null")

def seed(pg, obj):
    pg.evaluate("a => localStorage.setItem(a[0], a[1])", [KEY, json.dumps(obj)])
    pg.reload()
    pg.wait_for_timeout(400)

def open_kurz(pg, f):
    if not zur_startseite(pg):
        pg.goto(URL)
    pg.wait_for_timeout(200)
    oeffne_fall(pg, f["id"])

def answer(pg, step, richtig=True):
    texts = [o["text"] for o in step["optionen"] if bool(o.get("richtig")) == richtig]
    idx = pg.evaluate("""t => { const b=[...document.querySelectorAll('button.opt:not([disabled])')];
        return b.findIndex(x => t.some(s => x.textContent.trim() === s.trim())); }""", texts)
    assert idx >= 0, texts
    pg.locator("button.opt:not([disabled])").nth(idx).click()
    pg.wait_for_timeout(120)

def play(pg, f, wrong_first=False, shot=None):
    """Spielt einen Fall durch bis zum Abschluss, optional erst falsch."""
    open_kurz(pg, f) if not f.get("muster") else None
    for i, st in enumerate(f["schritte"]):
        if wrong_first and i == 0:
            answer(pg, st, False)
        answer(pg, st, True)
        pg.locator("button:visible").filter(has_text=WEITER).first.click()
        pg.wait_for_timeout(120)
        if shot and i == len(f["schritte"]) - 1:
            pg.wait_for_timeout(shot[1]); pg.screenshot(path=S + shot[0])

def wait_until(pg, fn, timeout=5000):
    t = time.time()
    while time.time() - t < timeout / 1000:
        if fn(): return
        pg.wait_for_timeout(50)
    raise AssertionError("Timeout")

def toast(pg):
    return pg.locator(".erfolg")

def header_xp(pg):
    return int(re.search(r"(\d+) XP", pg.locator("#xpcount").inner_text()).group(1))

try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx, pg = newpage(b)
        pg.goto(URL); pg.wait_for_timeout(400)
        D = data(pg)
        K1 = [f for f in D["k"] if f["thema_nr"] == 1]                                   # ganzes Kapitel 1 (auch mehrstufig)
        KS = [f for f in D["k"] if f["thema_nr"] in (1, 2) and len(f["schritte"]) == 1]  # einstufige Fälle fuer die Serien-Tests
        K2 = [f for f in D["k"] if f["thema_nr"] == 2 and len(f["schritte"]) == 1]
        M = D["m"]

        # --- 1. XP bleiben über neue Fälle, Neuladen ---
        open_kurz(pg, K2[0])
        assert header_xp(pg) == 0
        answer(pg, K2[0]["schritte"][0], True)
        x1 = header_xp(pg)
        assert x1 > 0, x1
        pg.locator("button:visible").filter(has_text=WEITER).first.click()
        pg.wait_for_timeout(150)
        pg.get_by_text("Zum Thema", exact=True).click(); pg.wait_for_timeout(150)
        assert pg.locator("[data-fall='%s'].is-done" % K2[0]["id"]).count() == 1, "geschaffter Fall in der Themenliste markiert"
        ids = pg.eval_on_selector_all("button.g-row[data-fall]:not(.is-done)", "els => els.map(e => e.dataset.fall)")
        K2b = next(f for f in D["k"] if f["id"] in ids and len(f["schritte"]) == 1)
        pg.locator("[data-fall='%s']" % K2b["id"]).click()
        pg.wait_for_timeout(200)
        assert header_xp(pg) == x1, ("Neuer Fall startet nicht bei 0", header_xp(pg), x1)
        assert "XP gesamt" in pg.locator("#xpcount").inner_text()
        answer(pg, K2b["schritte"][0], True)
        x2 = header_xp(pg)
        assert x2 > x1
        pg.reload(); pg.wait_for_timeout(400)           # Neuladen mitten im Fall
        assert "%d XP gesamt" % x2 in pg.locator(".progress-chip").inner_text(), pg.locator(".progress-chip").inner_text()
        st = store(pg)
        assert st["v"] == 1 and st["items"][K2[0]["id"]]["done"] is True
        assert st["items"][K2b["id"]].get("done") is not True, "Teil-XP darf den Fall nicht als geschafft markieren"
        print("XP bleiben:", x1, x2)
        # Zurücksetzen
        pg.locator(".progress-chip").click()
        pg.get_by_text("Fortschritt zurücksetzen").click()
        pg.get_by_text("Ja, löschen").click()
        pg.wait_for_timeout(200)
        pg.locator("button:visible:has-text('Übersicht')").first.click(); pg.wait_for_timeout(150)
        zur_startseite(pg)
        assert "0 XP gesamt" in pg.locator(".progress-chip").inner_text()
        assert pg.evaluate("k => localStorage.getItem(k)", KEY) is None
        ctx.close()

        # --- 2. Migration: alter Fortschritt bleibt, keine Rückwirkend-Meldung ---
        ctx, pg = newpage(b)
        pg.goto(URL); pg.wait_for_timeout(300)
        alt = {"v": 1, "items": {"rq-unbekannt-alt": {"done": True, "bestXp": 140, "lastXp": 140}, K1[0]["id"]: {"done": True, "bestXp": 10, "lastXp": 10}}}
        seed(pg, alt)
        assert toast(pg).count() == 0
        st = store(pg)
        assert st["items"] == alt["items"], "alte Einträge unverändert"
        assert st["erfolge"]["xp"] == 100 and st["erfolge"]["stufe"] == 2, st
        assert pg.locator(".lv-back").count() == 0, "Stufe 2 darf nicht nachträglich gefeiert werden"
        assert "150 XP gesamt" in pg.locator(".progress-chip").inner_text()
        open_kurz(pg, KS[1])
        answer(pg, KS[1]["schritte"][0], True)
        assert toast(pg).count() == 0, "100 XP darf nicht nachträglich gefeiert werden"
        print("Migration ok")
        ctx.close()

        # --- 3. Serie (3 richtig in Folge, stille Rücksetzung, Esc, Tippen, Auto-Schließen, aria-live) ---
        ctx, pg = newpage(b)
        pg.goto(URL); pg.wait_for_timeout(300)
        play(pg, KS[0], wrong_first=True)              # falscher Versuch: Serie 0
        play(pg, KS[1]); play(pg, KS[2])               # Serie 2
        assert toast(pg).count() == 0
        open_kurz(pg, KS[3])
        answer(pg, KS[3]["schritte"][0], True)         # Serie 3 -> Meldung
        pg.wait_for_timeout(700)
        assert toast(pg).count() == 1 and "3 richtig in Folge" in toast(pg).inner_text()
        assert toast(pg).get_attribute("aria-hidden") == "true"
        wait_until(pg, lambda: "3 richtig in Folge" in pg.locator("#erfolg-live").text_content())
        assert pg.locator("#erfolg-live").get_attribute("aria-live") == "polite"
        assert pg.locator(".ef-punkt").count() == 3
        pg.screenshot(path=S + "m390_serie.png")
        assert pg.evaluate("!document.activeElement || !document.activeElement.closest('.erfolg')")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        assert toast(pg).count() == 0, "Esc schließt"
        # Auto-Schließen nach ca. 2,5 s und Tippen schließt
        pg.locator("button:visible").filter(has_text=WEITER).first.click(); pg.wait_for_timeout(100)
        open_kurz(pg, KS[4])
        answer(pg, KS[4]["schritte"][0], True)         # Serie 4: keine Meldung
        assert toast(pg).count() == 0
        pg.locator("button:visible").filter(has_text=WEITER).first.click(); pg.wait_for_timeout(100)
        open_kurz(pg, KS[5])
        answer(pg, KS[5]["schritte"][0], True)         # Serie 5
        pg.wait_for_timeout(500)
        assert "5 richtig in Folge" in toast(pg).inner_text()
        t0 = time.time()
        wait_until(pg, lambda: toast(pg).count() == 0)
        dt = time.time() - t0 + 0.5
        assert 1.8 < dt < 3.4, dt
        print("Serie ok, Auto-Schließen nach ~%.1f s" % dt)
        ctx.close()

        # --- 4. Stufenaufstieg (100 XP = Stufe 2): Overlay mit Weiter, ersetzt die kleine XP-Meldung ---
        ctx, pg = newpage(b)
        pg.goto(URL); pg.wait_for_timeout(300)
        seed(pg, {"v": 1, "items": {"rq-unbekannt-alt": {"done": True, "bestXp": 95, "lastXp": 95}}})
        assert store(pg)["erfolge"]["stufe"] == 1
        open_kurz(pg, K2[0])
        answer(pg, K2[0]["schritte"][0], True)
        assert pg.locator(".lv-back").count() == 0, "Overlay erst nach kurzer Pause"
        wait_until(pg, lambda: pg.locator(".lv-back").count() == 1, 2000)
        pg.wait_for_timeout(1000)
        lv = pg.locator(".lv-back")
        assert lv.get_attribute("role") == "dialog" and lv.get_attribute("aria-modal") == "true"
        assert "Stufe 2 erreicht!" in pg.locator("#lv-titel").inner_text()
        assert "Spürnase" in pg.locator("#lv-text").inner_text() and "XP gesammelt" in pg.locator("#lv-text").inner_text()
        assert "Noch 100 XP bis Stufe 3" in lv.inner_text()
        assert pg.locator(".lv-konfetti").count() == 36
        assert toast(pg).count() == 0, "keine zweite Meldung zugleich"
        assert pg.evaluate("document.activeElement.classList.contains('lv-weiter')"), "Fokus auf Weiter"
        names = pg.evaluate("[...document.querySelectorAll('.lv-card, .lv-badge, .lv-konfetti')].map(e => getComputedStyle(e).animationName)")
        assert all(n != "none" for n in names), names
        pg.screenshot(path=S + "m390_levelup.png")
        stx = store(pg)["erfolge"]; assert stx["stufe"] == 2 and stx["xp"] == 100, stx
        pg.keyboard.press("Tab"); assert pg.evaluate("document.activeElement.classList.contains('lv-weiter')"), "Fokus bleibt im Dialog"
        pg.locator(".lv-weiter").click(); pg.wait_for_timeout(100)
        assert pg.locator(".lv-back").count() == 0, "Weiter schließt"
        pg.locator("button:visible").filter(has_text=WEITER).first.click(); pg.wait_for_timeout(150)   # Fall läuft normal weiter
        pg.reload(); pg.wait_for_timeout(1200)
        assert pg.locator(".lv-back").count() == 0 and toast(pg).count() == 0
        # Esc schließt ebenfalls; kein Overlay innerhalb derselben Stufe
        open_kurz(pg, K2[1]); answer(pg, K2[1]["schritte"][0], True); pg.wait_for_timeout(1200)
        assert pg.locator(".lv-back").count() == 0, "gleiche Stufe: kein Overlay"
        seed(pg, {"v": 1, "items": {"rq-unbekannt-alt": {"done": True, "bestXp": 195, "lastXp": 195}}, "erfolge": {"xp": 100, "stufe": 2}})
        open_kurz(pg, K2[2]); answer(pg, K2[2]["schritte"][0], True)
        wait_until(pg, lambda: pg.locator(".lv-back").count() == 1, 2000)
        assert "Stufe 3 erreicht!" in pg.locator("#lv-titel").inner_text() and "Detektiv:in" in pg.locator("#lv-text").inner_text()
        pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        assert pg.locator(".lv-back").count() == 0, "Esc schließt"
        ctx.close()

        # --- 4b. XP-Schwelle 250 (ohne neue Stufe): kleine Meldung wie bisher ---
        ctx, pg = newpage(b)
        pg.goto(URL); pg.wait_for_timeout(300)
        seed(pg, {"v": 1, "items": {"rq-unbekannt-alt": {"done": True, "bestXp": 245, "lastXp": 245}}, "erfolge": {"xp": 100, "stufe": 3}})
        open_kurz(pg, K2[0])
        answer(pg, K2[0]["schritte"][0], True)
        pg.wait_for_timeout(700)
        assert "250 XP erreicht" in toast(pg).inner_text(), toast(pg).inner_text() if toast(pg).count() else "keine Meldung"
        assert pg.locator(".lv-back").count() == 0
        assert store(pg)["erfolge"]["xp"] == 250 and store(pg)["erfolge"]["stufe"] == 3
        pg.reload(); pg.wait_for_timeout(300)
        assert toast(pg).count() == 0
        ctx.close()

        # --- 5. Thema abgeschlossen ---
        ctx, pg = newpage(b)
        pg.goto(URL); pg.wait_for_timeout(300)
        TH = pg.evaluate("window.RQ_GLIEDERUNG.bereiche[0].themen[0]")
        TF = [next(f for f in D["k"] if f["kennung"] == c) for c in TH["faelle"]]
        assert len(TF) >= 3
        items = {f["id"]: {"done": True, "bestXp": 1, "lastXp": 1} for f in TF[:-1]}
        seed(pg, {"v": 1, "items": items})
        open_kurz(pg, TF[-1])
        play(pg, TF[-1], shot=("m390_kapitel.png", 600))
        assert "Thema geschafft" in toast(pg).inner_text() and TH["name"] in toast(pg).inner_text()
        ctx.close()
        # ohne alle Fälle des Themas: keine Thema-Meldung
        ctx, pg = newpage(b)
        pg.goto(URL); pg.wait_for_timeout(300)
        seed(pg, {"v": 1, "items": {f["id"]: {"done": True, "bestXp": 1, "lastXp": 1} for f in TF[:-2]}})
        play(pg, TF[-1]); pg.wait_for_timeout(600)
        assert toast(pg).count() == 0 or "Thema geschafft" not in toast(pg).inner_text()
        ctx.close()

        # --- 6. Musterfall fertig, XP bleiben bei Neuladen mitten im Musterfall ---
        ctx, pg = newpage(b)
        pg.goto(URL); pg.wait_for_timeout(300)
        oeffne_fall(pg, M[0]["id"])
        m = M[0]
        answer(pg, m["schritte"][0], True)
        xm = header_xp(pg); assert xm > 0
        pg.reload(); pg.wait_for_timeout(400)
        assert "%d XP gesamt" % xm in pg.locator(".progress-chip").inner_text()
        oeffne_fall(pg, M[0]["id"])
        for i, st in enumerate(m["schritte"]):
            answer(pg, st, True)
            if i == len(m["schritte"]) - 1:
                pg.locator("button:visible").filter(has_text=WEITER).first.click()
                pg.wait_for_timeout(700)
                pg.screenshot(path=S + "m390_musterfall.png")
                assert "Musterfall geschafft" in toast(pg).inner_text()
            else:
                pg.locator("button:visible").filter(has_text=WEITER).first.click(); pg.wait_for_timeout(150)
        ctx.close()

        # --- 7. reduced-motion: Stufen-Overlay ruhig (kein Konfetti, keine Bewegung), kleine Meldung statisch ---
        ctx, pg = newpage(b, reduced=True)
        pg.goto(URL); pg.wait_for_timeout(300)
        seed(pg, {"v": 1, "items": {"rq-unbekannt-alt": {"done": True, "bestXp": 95, "lastXp": 95}}})
        open_kurz(pg, K2[0])
        answer(pg, K2[0]["schritte"][0], True)
        wait_until(pg, lambda: pg.locator(".lv-back").count() == 1, 2000)
        assert "Stufe 2 erreicht!" in pg.locator("#lv-titel").inner_text()
        assert pg.locator(".lv-fx").count() == 0 and pg.locator(".lv-konfetti").count() == 0, "kein Konfetti bei reduced-motion"
        names = pg.evaluate("[...document.querySelectorAll('.lv-back, .lv-back *')].map(e => getComputedStyle(e).animationName)")
        assert all(n == "none" for n in names), names
        pg.screenshot(path=S + "m390_levelup_reduced.png")
        pg.locator(".lv-weiter").click(); pg.wait_for_timeout(100)
        assert pg.locator(".lv-back").count() == 0
        seed(pg, {"v": 1, "items": {"rq-unbekannt-alt": {"done": True, "bestXp": 245, "lastXp": 245}}, "erfolge": {"xp": 100, "stufe": 3}})
        open_kurz(pg, K2[1])
        answer(pg, K2[1]["schritte"][0], True)
        pg.wait_for_timeout(300)
        assert "250 XP erreicht" in toast(pg).inner_text()
        assert pg.locator(".ef-fx *").count() == 0, "keine Partikel bei reduced-motion"
        names = pg.evaluate("[...document.querySelectorAll('.erfolg, .erfolg *')].map(e => getComputedStyle(e).animationName)")
        assert all(n == "none" for n in names), names
        assert pg.evaluate("getComputedStyle(document.querySelector('.ef-fx')).display") == "none"
        pg.screenshot(path=S + "m390_reduced_motion.png")
        pg.wait_for_timeout(2800)
        assert toast(pg).count() == 1, "ohne Bewegung länger sichtbar"
        wait_until(pg, lambda: toast(pg).count() == 0, 3000)
        ctx.close()

        # --- 8. Kein Überlauf, kein Netzwerk nach außen ---
        ctx, pg = newpage(b)
        ext = []
        pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith(URL.rsplit("/", 1)[0]) and not r.url.startswith("data:") else None)
        pg.goto(URL); pg.wait_for_timeout(400)
        assert pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth") == 0
        assert not ext, ext
        ctx.close()
        b.close()
finally:
    if srv: srv.kill()
assert not errs, errs
print("TEST OK")
