import json, sys, os, subprocess, time
from playwright.sync_api import sync_playwright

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
        nkap = pg.locator("button.card:has-text('Kapitel ')").count()
        assert nkap == 14, nkap
        chip = pg.locator(".progress-chip").inner_text()
        print("v4-localStorage Chip:", chip)
        assert "XP" in chip
        # App bleibt bedienbar
        pg.locator("button.card:has-text('Kapitel ')").first.click()
        pg.locator("button.card").first.click()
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
            cards = pg.locator("button.card:has-text('Kapitel ')")
            assert cards.count() == 14, cards.count()
            # alte Fälle stehen unter den Kapiteln
            order = pg.evaluate(
                """() => {
                  const cards=[...document.querySelectorAll('button.card')];
                  const mus=cards.map((c,i)=>c.textContent.includes('Muster M')?i:-1).filter(i=>i>=0);
                  const kap=cards.map((c,i)=>c.textContent.includes('Kapitel ')?i:-1).filter(i=>i>=0);
                  const alt=cards.map((c,i)=>(c.textContent.includes('Kapitel ')||c.textContent.includes('Muster M'))?-1:i).filter(i=>i>=0);
                  return {nMus:mus.length, lastMus:mus.at(-1), nKap:kap.length, firstKap:kap[0], nAlt:alt.length, lastKap:kap.at(-1), firstAlt:alt[0]};
                }"""
            )
            print(name, "Reihenfolge", order)
            assert order["nKap"] == 14 and order["nAlt"] >= 14 and order["nMus"] == 3
            assert order["lastMus"] < order["firstKap"], order  # Musterfälle stehen oben
            assert order["lastKap"] < order["firstAlt"], order
            pg.evaluate("document.querySelectorAll('img').forEach(i=>i.loading='eager')")
            pg.wait_for_timeout(800)
            ok = pg.evaluate(
                "Array.from(document.querySelectorAll('img.card-img')).filter(i=>i.src.includes('kapitel_')).every(i=>i.complete&&i.naturalWidth>0)"
            )
            print(name, "kapitelbilder geladen", ok, "anzahl 14 erwartet")
            assert ok
            nimg = pg.evaluate("document.querySelectorAll('img.card-img').length")
            assert nimg >= 14
            ov = pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            print(name, "overflowX", ov)
            assert ov == 0, ov
            hinweis = "Fiktiver Lernfall. Personen und Geschehen sind erfunden. Es gilt österreichisches Recht."
            assert hinweis in pg.inner_text("body"), "Hinweis fehlt auf der Übersicht"
            assert pg.evaluate("(()=>{const f=document.querySelector('.fussnote');const a=document.querySelector('.progress-chip');return !!f && f.getBoundingClientRect().top>a.getBoundingClientRect().top+400 && f.nextElementSibling===null})()"), "Hinweis nicht ganz unten"
            pg.screenshot(path=S + name + "_uebersicht.png")
            pg.screenshot(path=S + name + "_uebersicht_voll.png", full_page=True)
            # Kapitel 11, 12, 13 Stichprobe
            for ki, label in ((10, "11"), (11, "12"), (12, "13")):
                pg.locator("button.card:has-text('Kapitel ')").nth(ki).click()
                pg.wait_for_timeout(250)
                pg.screenshot(path=S + name + "_kapitel" + label + ".png")
                pg.get_by_text("← Übersicht").click()
                pg.wait_for_timeout(200)
            cards.nth(6).click()
            pg.wait_for_timeout(250)
            print(name, "Fälle in Kap 7:", pg.locator("button.card").count())
            t7 = pg.evaluate("window.KURZFAELLE.find(f => f.thema_nr === 7 && f.schritte.length === 1).titel")
            pg.locator("button.card").filter(has_text=t7).first.click()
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
            pg.locator("button.card:not(:has-text('Kapitel '))").first.click()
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
            pg.locator("button.card[aria-label^='Kapitel 8:']").click()
            pg.locator("button.card:has-text('Eine Runde auf dem Moped')").click()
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
              return f ? [f.thema_nr, f.titel] : null;
            })()""")
            if nobild:
                pg.locator("button.card[aria-label^='Kapitel %d:']" % nobild[0]).click()
                pg.wait_for_timeout(200)
                pg.locator("button.card:has-text(%s)" % json.dumps(nobild[1], ensure_ascii=False)).first.click()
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
        pg.locator("button.card[aria-label^='Kapitel 11:']").click()
        pg.locator("button.card").filter(has_text=f["titel"]).first.click()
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

        # alle 221 Fälle bei 390 px

        ctx = b.new_context(viewport={"width": 390, "height": 844})
        pg = ctx.new_page()
        pg.add_init_script("setInterval(function(){var b=document.querySelector('.lv-weiter'); if(b) b.click();}, 40)")   # Stufen-Overlay beim Durchspielen wegklicken
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL)
        pg.wait_for_timeout(300)
        tot = 0; totst = 0
        for k in range(14):
            pg.locator("button.card:has-text('Kapitel ')").nth(k).click()
            n = pg.locator("button.card").count()
            for i in range(n):
                pg.locator("button.card").nth(i).click()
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
                pg.get_by_text("Zum Kapitel").click()
                tot += 1
            pg.get_by_text("← Übersicht").click()
        print("Fälle durchgespielt:", tot, "Schritte:", totst)
        assert tot == 221, tot
        assert totst == pg.evaluate("window.KURZFAELLE.reduce((a, f) => a + f.schritte.length, 0)"), totst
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
