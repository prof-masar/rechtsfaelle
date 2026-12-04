"""Glossar-Varianten: keine Doppelbelegung (außer disjunkte Gebiete), keine Fehltreffer, nur_klassen/ausser_klassen."""
import json, os, re, subprocess, time
from playwright.sync_api import sync_playwright
Q = os.environ.get("QUEST_DIR", "/workspace/recht_quest/wt_deploy/quest")
PORT = os.environ.get("QUEST_PORT", "8991")

s = open(os.path.join(Q, "glossar.js"), encoding="utf-8").read()
G = json.loads(re.search(r"window\.GLOSSAR\s*=\s*(\[.*\]);", s, re.S).group(1))
kurz = json.loads(re.search(r"window\.KURZFAELLE\s*=\s*(\[.*\]);", open(os.path.join(Q, "kurzfaelle.js"), encoding="utf-8").read(), re.S).group(1))
cases = list(kurz)
for fn in ("muster.js", "musterfaelle.js"):
    p = os.path.join(Q, fn)
    if os.path.exists(p):
        t = open(p, encoding="utf-8").read()
        m = re.search(r"window\.\w+\s*=\s*(\[.*\]);", t, re.S)
        if m:
            try:
                arr = json.loads(m.group(1))
                if arr and isinstance(arr[0], dict) and "id" in arr[0]:
                    cases.extend(arr)
            except Exception:
                pass

def allowed(e, c):
    kl = c.get("klasse") or ""
    cid = c.get("id")
    if kl in (e.get("ausser_klassen") or []):
        return False
    nur = e.get("nur_klassen") or []
    if nur and kl not in nur:
        return False
    nf = e.get("nur_faelle") or []
    if nf and cid not in nf:
        return False
    return True

from collections import defaultdict
form_ents = defaultdict(list)
for e in G:
    forms = [e["begriff"]] + e.get("varianten", [])
    local = set()
    for f in forms:
        k = f.strip().lower()
        assert k not in local, ("Variante doppelt im selben Begriff", f, e["begriff"])
        local.add(k)
        form_ents[k].append(e)
    for kl in (e.get("ausser_klassen") or []) + (e.get("nur_klassen") or []):
        assert isinstance(kl, str) and kl
    for fid in (e.get("nur_faelle") or []):
        assert isinstance(fid, str) and fid

# Doppelte Varianten nur, wenn sich die Gebiete (bzw. Fälle) ausschließen
for form, ents in form_ents.items():
    if len(ents) < 2:
        continue
    for c in cases:
        hit = [e["begriff"] for e in ents if allowed(e, c)]
        assert len(hit) <= 1, ("Variante in zwei Begriffen im selben Fall", form, c.get("id"), hit)

for bad in ("geringfügig", "geringfügigem", "geringfügiges", "nur geringfügig"):
    assert bad not in form_ents, ("zu mehrdeutige Variante", bad)
assert "nicht nur geringfügig" in form_ents
assert any(e["begriff"] == "geringfügiger Mangel" for e in form_ents["nicht nur geringfügig"])
assert any(e["begriff"] == "Einwilligung (Datenschutz)" for e in form_ents["einwilligung"])
assert any(e["begriff"] == "Einwilligung" for e in form_ents["einwilligung"])
assert any(e["begriff"] == "Auskunftsrecht (Datenschutz)" for e in form_ents["auskunftsrecht"])
assert any(e["begriff"] == "Auskunftsrecht (Datenschutz)" for e in form_ents["auskunft"])
assert any(e["begriff"] == "Auskunftsrecht (Datenschutz)" for e in form_ents["recht auf auskunft"])
assert all(e["begriff"] == "Auskunftsrecht (Datenschutz)" for e in form_ents["auskunft"])
assert all(e["begriff"] == "Auskunftsrecht (Datenschutz)" for e in form_ents["recht auf auskunft"])
assert not any(e["begriff"] == "Auskunft" for e in G)
assert len(G) == 286
print("Glossar-Daten ok:", len(G), "Begriffe,", len(form_ents), "Formen")

srv = subprocess.Popen(["python3", "-m", "http.server", PORT, "-d", Q], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = "http://localhost:%s/index.html" % PORT
errs = []

def glosses(pg):
    return pg.evaluate("[...document.querySelectorAll('#app .gloss')].map(b=>b.textContent.trim())")

def play(pg, visit):
    for _ in range(40):
        visit()
        if pg.locator("#fin-h").count():
            return
        for i in range(pg.locator("button.opt").count()):
            if pg.locator("button.opt:not([disabled])").count() == 0:
                break
            pg.locator("button.opt:not([disabled])").first.click()
            pg.wait_for_timeout(80)
            visit()
            if pg.locator("button.opt.right").count():
                break
        visit()
        nxt = pg.locator("button.btn:visible:has-text('Weiter'), button.btn:visible:has-text('Zum Abschluss'), button:visible:has-text('Weiter zum Abschluss')")
        if nxt.count() == 0:
            return
        nxt.first.click()
        pg.wait_for_timeout(120)

def open_case(pg, kap, title):
    pg.goto(URL)
    pg.wait_for_timeout(300)
    if kap == "M":
        pg.locator("button.card:has-text(%s)" % json.dumps(title, ensure_ascii=False)).first.click()
    else:
        pg.locator("button.card[aria-label^='Kapitel %s:']" % kap).click()
        pg.wait_for_timeout(150)
        pg.locator("button.card:has-text(%s)" % json.dumps(title, ensure_ascii=False)).first.click()
    pg.wait_for_timeout(200)

def click_gloss(pg, word, expect_title):
    found = False
    for i, t in enumerate(glosses(pg)):
        if t.lower() == word.lower() and pg.locator("#app .gloss").nth(i).is_visible():   # nur sichtbare Wörter (nicht im geschlossenen Schritt-1-Toggle)
            pg.locator("#app .gloss").nth(i).click()
            pg.wait_for_timeout(150)
            got = pg.locator(".gloss-sheet h2").inner_text().strip()
            assert got == expect_title, (word, expect_title, got)
            found = True
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(100)
            break
    return found

try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_context(viewport={"width": 390, "height": 844}).new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL)
        pg.wait_for_timeout(300)
        titles = pg.evaluate("Object.fromEntries(window.KURZFAELLE.map(f=>[f.id,[f.thema_nr,f.titel]]))")

        open_case(pg, "M", pg.evaluate("window.MUSTERFAELLE.find(f=>f.id==='rq-M2').titel"))
        found = {"mangel": False}

        def visit_m2():
            for i, t in enumerate(glosses(pg)):
                tl = t.lower()
                assert tl not in ("geringfügig", "geringfügigem", "geringfügiges"), t
                if tl == "nicht nur geringfügig":
                    pg.locator("#app .gloss").nth(i).click()
                    pg.wait_for_timeout(150)
                    assert pg.locator(".gloss-sheet h2").inner_text().strip() == "geringfügiger Mangel"
                    found["mangel"] = True
                    pg.keyboard.press("Escape")
                    pg.wait_for_timeout(100)
        play(pg, visit_m2)
        assert found["mangel"], "'nicht nur geringfügig' wurde nicht markiert"
        print("M2: nicht nur geringfügig -> geringfügiger Mangel")

        kap, t = titles["rq-12.8"]
        open_case(pg, kap, t)
        hit = {"g": False}

        def visit_g():
            if click_gloss(pg, "Geringfügigkeitsgrenze", "Geringfügigkeitsgrenze"):
                hit["g"] = True
        play(pg, visit_g)
        assert hit["g"]
        print("rq-12.8: Geringfügigkeitsgrenze ok")

        # Datenschutz-Einträge und alte Einträge in den anderen Gebieten
        kap, t = titles["rq-14.1"]
        open_case(pg, kap, t)
        hit = {"e": False}

        def visit_14():
            if click_gloss(pg, "Einwilligung", "Einwilligung (Datenschutz)"):
                hit["e"] = True
        play(pg, visit_14)
        assert hit["e"], "rq-14.1 soll Einwilligung (Datenschutz) öffnen"
        print("rq-14.1: Einwilligung (Datenschutz) ok")

        kap, t = titles["rq-8.5"]
        open_case(pg, kap, t)
        hit = {"e": False}
        # „Einwilligung“ steht in den falschen Feedbacks, nicht in der richtigen Abschlusszeile („einwilligt“).
        # Optionen sind gemischt; vor dem Klick hat noch keine die Klasse .right.
        wr = pg.locator("button.opt:visible:has-text('Bezahlung')")
        assert wr.count(), "rq-8.5: Option zur Bezahlung nicht gefunden"
        wr.first.click()
        pg.wait_for_timeout(200)
        if click_gloss(pg, "Einwilligung", "Einwilligung"):
            hit["e"] = True
        assert hit["e"], "rq-8.5 soll den bisherigen Eintrag Einwilligung öffnen"
        print("rq-8.5: Einwilligung (bisheriger Eintrag) ok")

        kap, t = titles["rq-14.6"]
        open_case(pg, kap, t)
        hit = {"a": False}
        # „Auskunftsrecht“ steht im Feedback der falschen Option zu alten Bestellungen.
        wr = pg.locator("button.opt:visible:has-text('Bestellungen')")
        assert wr.count(), "rq-14.6: Option zu Bestellungen nicht gefunden"
        wr.first.click()
        pg.wait_for_timeout(200)
        if click_gloss(pg, "Auskunftsrecht", "Auskunftsrecht (Datenschutz)"):
            hit["a"] = True
        assert hit["a"], "rq-14.6 soll Auskunftsrecht (Datenschutz) öffnen"
        print("rq-14.6: Auskunftsrecht (Datenschutz) ok")

        # rq-13.3: ärztliche Auskunft, nicht Datenauskunft — bleibt unmarkiert
        kap, t = titles["rq-13.3"]
        open_case(pg, kap, t)
        seenw = []

        def vis13():
            seenw.extend(x.lower() for x in glosses(pg))
        play(pg, vis13)
        assert "auskunft" not in seenw, ("rq-13.3 darf Auskunft nicht markieren", seenw)
        print("rq-13.3: Auskunft unmarkiert ok")

        for cid, word in (("rq-14.3", "entgelt"), ("rq-14.3", "angemessenes entgelt")):
            kap, t = titles[cid]
            open_case(pg, kap, t)
            seenw = []

            def vis():
                seenw.extend(x.lower() for x in glosses(pg))
            play(pg, vis)
            assert word not in seenw, (cid, word, seenw)
        print("Ausschluss Entgelt ok")
        b.close()
finally:
    srv.kill()
assert not errs, errs
print("GLOSSAR-VARIANTEN OK")
