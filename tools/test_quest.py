import json, sys, os, subprocess, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rq_nav import oeffne_fall, oeffne_bereich, oeffne_thema

Q = os.environ.get("QUEST_DIR", "/workspace/rechtsfaelle_repo/quest")
S = os.environ.get("QUEST_SCREEN_DIR", "/workspace/recht_quest/screens_v6/")
os.makedirs(S, exist_ok=True)
PORT = os.environ.get("QUEST_PORT", "8767")
srv = subprocess.Popen(
    ["python3", "-m", "http.server", PORT, "-d", Q],
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)
time.sleep(1)
URL = "http://localhost:%s/index.html" % PORT
errs, bad = [], []

def is_noise(s):
    t = (s or "").lower()
    return "favicon" in t

v4 = json.load(open("/workspace/recht_quest/Rechtsfaelle_RechtQuest_v4_App.json"))
v4_items = {f["id"]: {"done": True, "bestXp": 10, "lastXp": 10} for f in v4["faelle"]}
v4_items["rq-unbekannt-alt"] = {"done": True, "bestXp": 15, "lastXp": 15}
v4_progress = {"v": 1, "items": v4_items}

try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])

        # localStorage aus v4 darf die App nicht brechen
        ctx = b.new_context(viewport={"width": 390, "height": 844})
        pg = ctx.new_page()
        pg.add_init_script("setInterval(function(){var b=document.querySelector('.lv-weiter'); if(b) b.click();}, 40)")   # Stufen-Overlay beim Durchspielen wegklicken
        pg.on("pageerror", lambda e: errs.append("v4-ls " + str(e)))
        pg.goto(URL)
        pg.evaluate("s => localStorage.setItem('rechtsquest_v1', s)", json.dumps(v4_progress))
        pg.reload()
        pg.wait_for_timeout(600)
        nber = pg.locator("button.g-card[aria-label^='Bereich ']").count()
        assert nber == 7, nber
        chip = pg.locator(".progress-chip").inner_text()
        print("v4-localStorage Chip:", chip)
        assert "XP" in chip
        # App bleibt bedienbar
        pg.locator("button.g-card[aria-label^='Bereich ']").first.click()
        pg.locator("button.g-card[aria-label^='Thema: ']").first.click()
        pg.locator("[data-fall]").first.click()
        assert "Los geht" not in pg.inner_text("#app")
        assert pg.locator("button.opt").count() == 3
        pg.screenshot(path=S + "m390_mit_v4_fortschritt.png")
        print("v4-localStorage: App bricht nicht")
        ctx.close()

        for name, w, h in (("m390", 390, 844), ("d1280", 1280, 800)):
            ctx = b.new_context(viewport={"width": w, "height": h})
            pg = ctx.new_page()
            pg.add_init_script("setInterval(function(){var b=document.querySelector('.lv-weiter'); if(b) b.click();}, 40)")   # Stufen-Overlay beim Durchspielen wegklicken
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and not is_noise(m.text) else None)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("response", lambda r: bad.append(r.url) if r.status >= 400 and "favicon" not in r.url else None)
            pg.goto(URL)
            pg.wait_for_timeout(500)
            cards = pg.locator("button.g-card[aria-label^='Bereich ']")
            assert cards.count() == 7, cards.count()
            # Startseite zeigt nur die Bereichskarten, keine Fall- oder Kapitelkarten
            assert pg.locator("button.card, [data-fall]").count() == 0
            assert pg.locator("button.g-card").count() == 7
            pg.evaluate("document.querySelectorAll('img').forEach(i=>i.loading='eager')")
            pg.wait_for_timeout(800)
            ok = pg.evaluate(
                "Array.from(document.querySelectorAll('.g-card img')).every(i=>i.src.includes('kapitel_')&&i.complete&&i.naturalWidth>0)"
            )
            print(name, "Bereichsbilder geladen", ok, "anzahl 7 erwartet")
            assert ok
            nimg = pg.evaluate("document.querySelectorAll('.g-card img').length")
            assert nimg == 7
            ov = pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            print(name, "overflowX", ov)
            assert ov == 0, ov
            hinweis = "Fiktiver Lernfall. Personen und Geschehen sind erfunden. Es gilt österreichisches Recht."
            assert hinweis in pg.inner_text("body"), "Hinweis fehlt auf der Übersicht"
            assert pg.evaluate("(()=>{const f=document.querySelector('.fussnote');const a=document.querySelector('.progress-chip');return !!f && f.getBoundingClientRect().top>a.getBoundingClientRect().top+400 && f.nextElementSibling===null})()"), "Hinweis nicht ganz unten"
            pg.screenshot(path=S + name + "_uebersicht.png")
            pg.screenshot(path=S + name + "_uebersicht_voll.png", full_page=True)
            # Bereich 5 (Arbeit und Soziales): Themen-Stichprobe mit Zurück-Wegen
            oeffne_bereich(pg, 5)
            pg.screenshot(path=S + name + "_bereich5.png")
            themen = pg.evaluate("[...document.querySelectorAll('button.g-card')].map(b=>b.getAttribute('aria-label').split(',')[0].replace('Thema: ',''))")
            assert len(themen) == 7, themen
            for tn in themen[:3]:
                oeffne_thema(pg, tn)
                assert pg.locator("[data-fall]").count() >= 5
                pg.screenshot(path=S + name + "_thema_" + str(themen.index(tn)) + ".png")
                pg.get_by_text("← Arbeit und Soziales").click()
                pg.wait_for_timeout(150)
            pg.get_by_text("← Alle Bereiche").click()
            pg.wait_for_timeout(200)
            t7 = pg.evaluate("window.KURZFAELLE.find(f => f.thema_nr === 7 && f.schritte.length === 1).id")
            oeffne_fall(pg, t7)
            pg.wait_for_timeout(250)
            pg.screenshot(path=S + name + "_fall_start.png")
            opts = pg.locator("button.opt")
            assert opts.count() == 3
            assert "Los geht" not in pg.inner_text("#app")
            assert "Schritt 1 von 1" not in pg.inner_text("#app")
            assert pg.locator(".figure, .step-who, .figname, .figrolle, .avatar").count() == 0, "Justizia-Kopf ist entfernt"
            assert "Justizia" not in pg.locator("#app").inner_text() and "Rechtsberatung" not in pg.locator("#app").inner_text()
            assert pg.locator(".falltext .sach-text").count() == 1 and pg.locator(".step-frage strong").count() == 1, "Schilderung und Frage sichtbar"
            assert pg.locator("details.sachverhalt").count() == 0
            assert pg.locator(".figure .bubble").count() == 0, "Falltext ohne Sprechblase"
            step_txt = pg.locator(".app").inner_text()
            assert hinweis not in step_txt, "Standard-Hinweis erscheint noch auf dem Antwort-Screen"
            for i in range(3):
                opts.nth(i).click()
                pg.wait_for_timeout(150)
                if pg.locator("button.opt.right").count():
                    break
                if i == 0:
                    pg.screenshot(path=S + name + "_fall_falsch.png")
            pg.screenshot(path=S + name + "_fall_richtig.png")
            pg.locator("button:has-text('Zum Abschluss')").first.click()
            pg.wait_for_timeout(200)
            pg.screenshot(path=S + name + "_abschluss.png")
            assert "lehrer" not in pg.content().lower()
            pg.goto(URL)
            pg.wait_for_timeout(300)
            oeffne_fall(pg, "recht-fall1-getraenk")
            assert "Los geht" not in pg.inner_text("#app")
            assert pg.locator("button.opt").count() >= 2
            pg.screenshot(path=S + name + "_altfall.png")
            ctx.close()

        # Fallbild-Feld: rq-8.15 hat ein eigenes Bild, ein Fall ohne Feld behält das Kapitelbild
        if os.path.exists(os.path.join(Q, "bilder/faelle/rq-8.15.webp")):
            ctx = b.new_context(viewport={"width": 390, "height": 844})
            pg = ctx.new_page()
            pg.add_init_script("setInterval(function(){var b=document.querySelector('.lv-weiter'); if(b) b.click();}, 40)")   # Stufen-Overlay beim Durchspielen wegklicken
            pg.on("pageerror", lambda e: errs.append("bildtest " + str(e)))
            pg.goto(URL)
            pg.wait_for_timeout(400)
            oeffne_fall(pg, "rq-8.15")
            pg.wait_for_timeout(400)
            img = pg.locator("#app img.quest-img-step")
            assert img.count() == 1, "rq-8.15 ohne Fallbild"
            src = img.first.get_attribute("src") or ""
            assert "bilder/faelle/rq-8.15" in src, src
            box = img.first
            assert pg.evaluate("el => el.complete && el.naturalWidth > 0", img.first.element_handle())
            ratio = pg.evaluate("el => el.getBoundingClientRect().width / el.getBoundingClientRect().height", box.element_handle())
            assert 1.6 < ratio < 1.9, ratio
            pg.screenshot(path=S + "m390_fallbild_rq-8.15.png")
            print("Fallbild rq-8.15 ok", src)
            pg.goto(URL)
            pg.wait_for_timeout(400)
            # Fall ohne eigenes Bild (Kapitel 14 noch nicht bebildert oder Kapitel mit Lücke): Kapitelbild
            nobild = pg.evaluate("""(() => {
              const f = window.KURZFAELLE.find(f => !f.bild && !(f.schritte || []).some(s => s.bild));
              return f ? [f.thema_nr, f.id] : null;
            })()""")
            if nobild:
                oeffne_fall(pg, nobild[1])
                pg.wait_for_timeout(300)
                src1 = pg.locator("#app img").first.get_attribute("src") or ""
                assert "kapitel_%02d" % nobild[0] in src1, src1
                print("Kapitelbild-Fallback ok", src1)
            else:
                print("Kapitelbild-Fallback: alle Kurzfälle haben eigene Bilder")
            ctx.close()

        # Annahme-Zusätze nur im jeweiligen Schritt (rq-11.17)
        ctx = b.new_context(viewport={"width": 390, "height": 844})
        pg = ctx.new_page()
        pg.add_init_script("setInterval(function(){var b=document.querySelector('.lv-weiter'); if(b) b.click();}, 40)")   # Stufen-Overlay beim Durchspielen wegklicken
        pg.on("pageerror", lambda e: errs.append("hyp " + str(e)))
        pg.goto(URL)
        pg.wait_for_timeout(300)
        f = pg.evaluate("() => window.KURZFAELLE.find(x => x.id === 'rq-11.17')")
        assert f and f["titel"] == "Lehrling im dritten Monat", f and f["titel"]
        oeffne_fall(pg, f["id"])
        pg.wait_for_selector("button.opt")
        body = pg.inner_text("#app .falltext")
        assert "Nur für diese Frage" not in body and "Neue Annahme" not in body
        for si in range(2):
            t = [o["text"] for o in f["schritte"][si]["optionen"] if o["richtig"]][0]
            idx = pg.evaluate("t => [...document.querySelectorAll('button.opt:not([disabled])')].findIndex(x => x.textContent.trim()===t.trim())", t)
            pg.locator("button.opt:not([disabled])").nth(idx).click()
            pg.wait_for_timeout(150)
            pg.locator("button:visible").filter(has_text="Weiter →").first.click()
            pg.wait_for_selector("#app .falltext")
            body = pg.inner_text("#app .falltext")
            if si == 0:
                assert "Nur für diese Frage" in body and "Neue Annahme" not in body, body
            else:
                assert "Neue Annahme" in body and "Nur für diese Frage" not in body and "mündlich" not in body, body
        print("Annahme-Zusätze rq-11.17 ok")
        ctx.close()

        # alle Kurzfälle bei 390 px über die Gliederung durchspielen (219 nach Wegfall von 4.1 und 12.1)

        ctx = b.new_context(viewport={"width": 390, "height": 844})
        pg = ctx.new_page()
        pg.add_init_script("setInterval(function(){var b=document.querySelector('.lv-weiter'); if(b) b.click();}, 40)")   # Stufen-Overlay beim Durchspielen wegklicken
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL)
        pg.wait_for_timeout(300)
        tot = 0; totst = 0
        kurz_ids = set(pg.evaluate("window.KURZFAELLE.filter(f => !window.RQ_GLIEDERUNG.entfallen.includes(f.kennung)).map(f => f.id)"))
        G = pg.evaluate("window.RQ_GLIEDERUNG.bereiche.map(b => b.themen.map(t => t.name))")
        for bi, themen in enumerate(G):
            for tn in themen:
                oeffne_bereich(pg, bi + 1)
                if len(themen) > 1:
                    oeffne_thema(pg, tn)
                ids = pg.evaluate("[...document.querySelectorAll('[data-fall]')].map(e => e.dataset.fall)")
                for fid in ids:
                    if fid not in kurz_ids:
                        continue
                    pg.locator("[data-fall='%s']" % fid).click()
                    for stp in range(4):                      # 1 bis 3 Schritte je Fall
                        assert pg.locator("button.opt").count() == 3
                        assert "Los geht" not in pg.inner_text("#app")
                        for j in range(3):
                            pg.locator("button.opt:not([disabled])").nth(0).click()
                            if pg.locator("button.opt.right").count():
                                break
                        assert pg.locator("button.opt.right").count() == 1
                        totst += 1
                        if pg.locator("button:visible:has-text('Zum Abschluss')").count():
                            break
                        pg.locator("button.btn:visible:has-text('Weiter →')").first.click()
                    else:
                        raise AssertionError("mehr als 3 Schritte")
                    pg.locator("button:has-text('Zum Abschluss')").first.click()
                    pg.get_by_text("Zum Bereich" if len(themen) == 1 else "Zum Thema", exact=True).click()
                    assert pg.locator("[data-fall='%s'].is-done" % fid).count() == 1, fid
                    tot += 1
                pg.get_by_text("← Alle Bereiche" if len(themen) == 1 else "← " + pg.evaluate("i => window.RQ_GLIEDERUNG.bereiche[i].name", bi), exact=True).click()
                if len(themen) > 1:
                    pg.get_by_text("← Alle Bereiche", exact=True).click()
        print("Fälle durchgespielt:", tot, "Schritte:", totst)
        assert tot == 219 == len(kurz_ids), tot
        assert totst == pg.evaluate("window.KURZFAELLE.filter(f => !window.RQ_GLIEDERUNG.entfallen.includes(f.kennung)).reduce((a, f) => a + f.schritte.length, 0)"), totst
        pg.screenshot(path=S + "m390_nach_durchlauf.png")
        ctx.close()
        b.close()
finally:
    srv.kill()

js = [e for e in errs if not is_noise(e)]
print("Konsolenfehler:", js)
print("HTTP>=400:", bad)
assert not js, js
assert not bad, bad
print("TEST OK")
