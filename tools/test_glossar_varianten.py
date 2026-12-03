"""Glossar-Varianten: keine Doppelbelegung, keine Fehltreffer (z. B. 'nicht nur geringfügig'), Ausschluss je Rechtsgebiet."""
import json, os, re, subprocess, time
from playwright.sync_api import sync_playwright
Q = os.environ.get("QUEST_DIR", "/workspace/recht_quest/wt_deploy/quest")
PORT = os.environ.get("QUEST_PORT", "8991")
# --- Daten ---
s = open(os.path.join(Q, "glossar.js"), encoding="utf-8").read()
G = json.loads(re.search(r"window\.GLOSSAR\s*=\s*(\[.*\]);", s, re.S).group(1))
seen = {}
for e in G:
    forms = [e["begriff"]] + e.get("varianten", [])
    local = set()
    for f in forms:
        k = f.strip().lower()
        assert k not in local, ("Variante doppelt im selben Begriff", f, e["begriff"])
        local.add(k)
        assert k not in seen or seen[k] == e["begriff"], ("Variante in zwei Begriffen", f, seen.get(k), e["begriff"])
        seen[k] = e["begriff"]
    for kl in e.get("ausser_klassen", []):
        assert isinstance(kl, str) and kl
for bad in ("geringfügig", "geringfügigem", "geringfügiges", "nur geringfügig"):
    assert bad not in seen, ("zu mehrdeutige Variante", bad)
assert seen.get("nicht nur geringfügig") == "geringfügiger Mangel"
print("Glossar-Daten ok:", len(G), "Begriffe,", len(seen), "Formen")

srv = subprocess.Popen(["python3", "-m", "http.server", PORT, "-d", Q], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = "http://localhost:%s/index.html" % PORT
errs = []
def glosses(pg):
    return pg.evaluate("[...document.querySelectorAll('#app .gloss')].map(b=>b.textContent.trim())")
def play(pg, visit):
    for _ in range(40):
        visit()
        if pg.locator("#fin-h").count(): return
        for i in range(pg.locator("button.opt").count()):
            if pg.locator("button.opt:not([disabled])").count() == 0: break
            pg.locator("button.opt:not([disabled])").first.click(); pg.wait_for_timeout(80)
            if pg.locator("button.opt.right").count(): break
        visit()
        nxt = pg.locator("button.btn:visible:has-text('Weiter'), button.btn:visible:has-text('Zum Abschluss'), button:visible:has-text('Weiter zum Abschluss')")
        if nxt.count() == 0: return
        nxt.first.click(); pg.wait_for_timeout(120)
def open_case(pg, kap, title):
    pg.goto(URL); pg.wait_for_timeout(300)
    if kap == "M":
        pg.locator("button.card:has-text(%s)" % json.dumps(title, ensure_ascii=False)).first.click()
    else:
        pg.locator("button.card[aria-label^='Kapitel %s:']" % kap).click(); pg.wait_for_timeout(150)
        pg.locator("button.card:has-text(%s)" % json.dumps(title, ensure_ascii=False)).first.click()
    pg.wait_for_timeout(200)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_context(viewport={"width": 390, "height": 844}).new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(300)
        titles = pg.evaluate("Object.fromEntries(window.KURZFAELLE.map(f=>[f.id,[f.thema_nr,f.titel]]))")
        # 1. M2: 'nicht nur geringfügig' öffnet den Mangel, nie die Geringfügigkeitsgrenze
        open_case(pg, "M", "Der schwarze Bildschirm" if False else pg.evaluate("window.MUSTERFAELLE.find(f=>f.id==='rq-M2').titel"))
        found = {"mangel": False}
        def visit_m2():
            for i, t in enumerate(glosses(pg)):
                tl = t.lower()
                assert tl not in ("geringfügig", "geringfügigem", "geringfügiges"), t
                if tl == "nicht nur geringfügig":
                    pg.locator("#app .gloss").nth(i).click(); pg.wait_for_timeout(150)
                    assert pg.locator(".gloss-sheet h2").inner_text().strip() == "geringfügiger Mangel", pg.locator(".gloss-sheet h2").inner_text()
                    found["mangel"] = True
                    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        play(pg, visit_m2)
        assert found["mangel"], "'nicht nur geringfügig' wurde nicht markiert"
        print("M2: nicht nur geringfügig -> geringfügiger Mangel")
        # 2. Geringfügigkeitsgrenze bleibt eindeutig (rq-12.8)
        kap, t = titles["rq-12.8"]
        open_case(pg, kap, t); hit = {"g": False}
        def visit_g():
            for i, tx in enumerate(glosses(pg)):
                if tx.lower() == "geringfügigkeitsgrenze":
                    pg.locator("#app .gloss").nth(i).click(); pg.wait_for_timeout(150)
                    assert pg.locator(".gloss-sheet h2").inner_text().strip() == "Geringfügigkeitsgrenze"
                    hit["g"] = True; pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        play(pg, visit_g); assert hit["g"]
        print("rq-12.8: Geringfügigkeitsgrenze ok")
        # 3. Ausschluss je Rechtsgebiet
        for cid, word in (("rq-14.1", "einwilligung"), ("rq-13.3", "auskunft"), ("rq-14.3", "entgelt"), ("rq-14.3", "angemessenes entgelt")):
            kap, t = titles[cid]; open_case(pg, kap, t); seenw = []
            def vis():
                seenw.extend(x.lower() for x in glosses(pg))
            play(pg, vis)
            assert word not in seenw, (cid, word, seenw)
        print("Ausschluss je Rechtsgebiet ok")
        b.close()
finally:
    srv.kill()
assert not errs, errs
print("GLOSSAR-VARIANTEN OK")
