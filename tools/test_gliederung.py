"""Gliederung: Startseite (7 Bereiche) -> Themen -> Fälle. Alle 236 Fälle genau einmal erreichbar, 4.1 und 12.1 entfallen,
Musterfälle und große Fälle startbar, Recht im Internet direkt als Bildkarten, alter Fortschritt (auch 4.1/12.1) bleibt.
Aufruf: QUEST_DIR=<quest> QUEST_PORT=<port> python3 test_gliederung.py"""
import json, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rq_nav import oeffne_bereich, oeffne_thema

Q = os.environ.get("QUEST_DIR", "/workspace/recht_quest/wt_gliederung/quest")
PORT = os.environ.get("QUEST_PORT", "8961")
LIVE = os.environ.get("QUEST_URL")
srv = None if LIVE else subprocess.Popen(["python3", "-m", "http.server", PORT, "-d", Q], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = LIVE or "http://localhost:%s/index.html" % PORT
errs, bad = [], []
SOLL = {"Recht und Staat": 27, "Person, Familie, Erbe": 50, "Eigentum und Verträge": 52, "Verfahren und Schulden": 24,
        "Arbeit und Soziales": 53, "Strafrecht": 21, "Recht im Internet": 9}

def n_aus_label(lbl):
    return int(re.search(r"(\d+) Fälle", lbl).group(1))

def bilder_ok(pg, sel):
    pg.evaluate("s => [...document.querySelectorAll(s)].forEach(i => i.loading = 'eager')", sel)
    pg.wait_for_function("s => [...document.querySelectorAll(s)].every(i => i.complete && i.naturalWidth > 0)", arg=sel, timeout=8000)

try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for w, h in ((390, 844), (1280, 900)):
            ctx = b.new_context(viewport={"width": w, "height": h}, has_touch=w < 700, is_mobile=w < 700)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in str(m.location.get("url")) else None)
            pg.on("response", lambda r: bad.append(r.url) if r.status >= 400 and "favicon" not in r.url else None)
            pg.goto(URL); pg.wait_for_timeout(400)
            D = pg.evaluate("""() => { const E = window.RQ_GLIEDERUNG.entfallen;
                return {k: window.KURZFAELLE.filter(f => !E.includes(f.kennung)).map(f => f.id),
                        e: window.KURZFAELLE.filter(f => E.includes(f.kennung)).map(f => f.id),
                        m: window.MUSTERFAELLE.map(f => f.id), f: window.FAELLE.map(f => f.id)}; }""")
            assert sorted(D["e"]) == ["rq-12.1", "rq-4.1"], D["e"]
            soll = set(D["k"]) | set(D["m"]) | set(D["f"])
            assert len(D["k"]) == 219 and len(D["m"]) == 3 and len(D["f"]) == 14 and len(soll) == 236, (len(D["k"]), len(soll))
            karten = pg.locator("button.g-card[aria-label^='Bereich ']")
            assert karten.count() == 7
            assert pg.locator("[data-fall]").count() == 0
            bilder_ok(pg, "button.g-card img")
            gesehen, wo = [], {}
            for bi in range(1, 8):
                pg.goto(URL); pg.wait_for_timeout(150)
                lbl = karten.nth(bi - 1).get_attribute("aria-label")
                name = re.match(r"Bereich \d+: (.+?), \d+ Fälle", lbl).group(1)
                assert n_aus_label(lbl) == SOLL[name], (lbl, SOLL[name])
                oeffne_bereich(pg, bi)
                assert pg.locator("h1", has_text=name).count() == 1
                assert pg.get_by_text("← Alle Bereiche", exact=True).count() == 1
                themen = pg.locator("button.g-card[aria-label^='Thema: ']")
                nb = 0
                if themen.count() == 0:
                    # ein Thema: Fälle direkt als Bildkarten
                    ids = pg.eval_on_selector_all("button.g-fcard[data-fall]", "e => e.map(x => x.dataset.fall)")
                    assert pg.locator("[data-fall]").count() == len(ids)
                    bilder_ok(pg, "button.g-fcard img")
                    gesehen += ids; nb = len(ids)
                    for i in ids: wo[i] = name
                    if name == "Recht im Internet":
                        assert sorted(ids) == sorted("rq-14.%d" % i for i in range(1, 10)), ids
                        srcs = pg.eval_on_selector_all("button.g-fcard img", "e => e.map(x => x.getAttribute('src'))")
                        assert len(srcs) == 9 and all(re.search(r"bilder/faelle/rq-14\.\d(_s1)?\.webp", s) for s in srcs), srcs
                else:
                    tl = [themen.nth(i).get_attribute("aria-label") for i in range(themen.count())]
                    bilder_ok(pg, "button.g-card img")
                    for t in tl:
                        tname = re.match(r"Thema: (.+?), \d+ Fälle", t).group(1)
                        oeffne_thema(pg, tname)
                        assert pg.locator("h1", has_text=tname).count() == 1
                        feat = pg.eval_on_selector_all(".g-feat [data-fall]", "e => e.map(x => x.dataset.fall)")
                        rows = pg.eval_on_selector_all("ul.g-rows [data-fall]", "e => e.map(x => x.dataset.fall)")
                        assert pg.locator("[data-fall]").count() == len(feat) + len(rows)
                        assert all(i in D["m"] or i in D["f"] for i in feat), (tname, feat)
                        assert all(i in D["k"] for i in rows), (tname, rows)
                        assert n_aus_label(t) == len(feat) + len(rows), (t, feat, rows)
                        assert pg.locator("ul.g-rows .g-rk").count() == len(rows)
                        if feat: bilder_ok(pg, ".g-feat img")
                        gesehen += feat + rows; nb += len(feat) + len(rows)
                        for i in feat + rows: wo[i] = name + " › " + tname
                        pg.get_by_text("← " + name, exact=True).click(); pg.wait_for_timeout(120)
                assert nb == SOLL[name], (name, nb)
            dup = [i for i in set(gesehen) if gesehen.count(i) > 1]
            assert not dup, dup
            assert set(gesehen) == soll, (soll - set(gesehen), set(gesehen) - soll)
            assert "rq-4.1" not in gesehen and "rq-12.1" not in gesehen
            print(w, "px: alle", len(gesehen), "Fälle genau einmal erreichbar, 4.1/12.1 entfallen")
            ctx.close()

        # Muster- und große Fälle starten, zurück zum Thema
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        from rq_nav import oeffne_fall, pfad
        for fid in D["m"] + D["f"]:
            pg.goto(URL); pg.wait_for_timeout(150)
            bnr, tname, nth = oeffne_fall(pg, fid)
            assert pg.locator("button.opt").count() >= 2, fid
            back = "← Thema" if nth > 1 else "← Bereich"
            pg.get_by_text(back, exact=True).first.click(); pg.wait_for_timeout(150)
            assert pg.locator("[data-fall='%s']" % fid).count() == 1, (fid, back)
        print("Muster- und große Fälle startbar, Zurück zum Thema")

        # alter Fortschritt inkl. entfallener Dubletten bleibt, XP zählen, keine Fehler
        pg.goto(URL); pg.wait_for_timeout(200)
        alt = {"v": 1, "items": {"rq-4.1": {"done": True, "bestXp": 30, "lastXp": 30}, "rq-12.1": {"done": True, "bestXp": 20, "lastXp": 20},
                                 "rq-M1": {"done": True, "bestXp": 40, "lastXp": 40}}}
        pg.evaluate("a => localStorage.setItem('rechtsquest_v1', a)", json.dumps(alt))
        pg.reload(); pg.wait_for_timeout(400)
        assert "90 XP gesamt" in pg.locator(".progress-chip").inner_text(), pg.locator(".progress-chip").inner_text()
        st = json.loads(pg.evaluate("localStorage.getItem('rechtsquest_v1')"))
        assert st["items"]["rq-4.1"]["done"] and st["items"]["rq-12.1"]["done"]
        pg.locator(".progress-chip").click(); pg.wait_for_timeout(200)
        assert pg.locator("h1", has_text="Mein Fortschritt").count() == 1
        ctx.close()
        b.close()
finally:
    if srv: srv.kill()
print("Fehler", errs, bad)
assert not errs and not bad
print("GLIEDERUNG-TEST OK")
