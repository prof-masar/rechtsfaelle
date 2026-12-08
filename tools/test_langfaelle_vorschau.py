import json, os, subprocess, time
from playwright.sync_api import sync_playwright
import sys, os as _os
sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from rq_nav import oeffne_fall

Q = os.environ.get("QUEST_DIR", "/workspace/rechtsfaelle_repo/quest")
S = os.environ.get("QUEST_SCREEN_DIR", "/workspace/recht_quest/screens_vorschau_glossar/")
os.makedirs(S, exist_ok=True)
PORT = os.environ.get("QUEST_PORT", "8771")
EXPECT_FALLBILD = os.environ.get("QUEST_EXPECT_FALLBILD") == "1" or os.path.exists(os.path.join(Q, "bilder/faelle/recht-fall1-getraenk.webp"))
srv = subprocess.Popen(["python3", "-m", "http.server", PORT, "-d", Q],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = "http://localhost:%s/index.html" % PORT
errs, bad = [], []
HINWEIS = "Fiktiver Lernfall. Personen und Geschehen sind erfunden. Es gilt österreichisches Recht."

def newpage(b, w=390, h=844):
    ctx = b.new_context(viewport={"width": w, "height": h}, has_touch=True, is_mobile=w < 700, device_scale_factor=2)
    pg = ctx.new_page()
    pg.add_init_script("setInterval(function(){var b=document.querySelector('.lv-weiter'); if(b) b.click();}, 40)")   # Stufen-Overlay beim Durchspielen wegklicken
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in str(m.location.get("url")) else None)
    pg.on("response", lambda r: bad.append(r.url) if r.status >= 400 and "favicon" not in r.url else None)
    pg.goto(URL)
    pg.wait_for_timeout(400)
    return ctx, pg

def body(pg):
    return pg.locator("#app").inner_text()

def open_from_fortschritt(pg, title):
    if pg.locator("h1", has_text="Mein Fortschritt").count() == 0:
        pg.locator(".progress-chip").click()
        pg.wait_for_timeout(250)
    pg.locator(".fortschritt-card", has_text=title).click()
    pg.wait_for_timeout(250)

def click_next(pg):
    for sel in (
        "button.btn:has-text('Zum Abschluss')",
        "button.btn:has-text('Zum Urteil')",
        "button.btn:has-text('Zum Ergebnis')",
        "button.next-float:visible",
        "button.btn:has-text('Weiter zum Abschluss')",
        "button.btn:has-text('Weiter')",
    ):
        loc = pg.locator(sel)
        if loc.count() and loc.first.is_visible() and not loc.first.get_attribute("hidden"):
            loc.first.click()
            pg.wait_for_timeout(200)
            return True
    return False

def solve_step(pg):
    # Wiederholung oder Hauptfrage
    for _ in range(8):
        if pg.locator("button.opt.right").count() and not pg.locator("button.opt:not([disabled])").count():
            break
        avail = pg.locator("button.opt:not([disabled])")
        if not avail.count():
            break
        avail.nth(0).click()
        pg.wait_for_timeout(120)

def play_to_geschafft(pg):
    for _ in range(30):
        if pg.locator("#fin-h").count():
            return
        if pg.get_by_text("Weiter zum Abschluss").count():
            pg.get_by_text("Weiter zum Abschluss").click()
            pg.wait_for_timeout(200)
            continue
        if pg.locator("button.opt:not([disabled])").count():
            solve_step(pg)
        if not click_next(pg):
            # maybe already on urteil without the exact string
            time.sleep(0.1)
    raise SystemExit("nicht bis Fall geschafft: " + body(pg)[:400])

def assert_new_view(pg, at, step=1):
    txt = body(pg)
    assert HINWEIS not in txt, f"{at}: gelber Hinweis"
    assert pg.locator(".notice").count() == 0, f"{at}: .notice"
    assert pg.locator(".figure, .step-who, .figname, .figrolle, .avatar").count() == 0, f"{at}: Justizia-Kopf noch da"
    assert pg.locator(".falltext").count() == 1, f"{at}: Falltext fehlt"
    assert pg.locator("details.sachverhalt, summary").count() == 0, f"{at}: kein Fallschilderung-Toggle"
    assert "Neu im Fall" not in txt, f"{at}: Label Neu im Fall"
    assert pg.locator(".zusatz-block").count() == 0, f"{at}: blauer Strich"
    assert pg.locator(".figure .bubble, .falltext .bubble, .step-ask .bubble").count() == 0, f"{at}: Falltext/Frage ohne Sprechblase"
    assert pg.locator(".step-frage strong").count() == 1, f"{at}: Frage fehlt"
    if EXPECT_FALLBILD:
        assert pg.locator("#app img.quest-img-step").count() == 1, f"{at}: Schrittbild fehlt"
        assert pg.evaluate("(() => { const i=document.querySelector('#app img.quest-img-step'); const r=i.getBoundingClientRect(); return Math.abs(r.width/r.height-16/9)<0.05; })()"), f"{at}: kein 16:9"
    if step <= 1:
        assert pg.locator(".btn-back").count() == 0, f"{at}: kein Zurück in Schritt 1"
    else:
        assert pg.locator(".btn-back").count() == 1, f"{at}: Zurück-Button fehlt"
        assert pg.locator(".btn-back").get_attribute("aria-label") == "Zurück zum vorigen Schritt"
        box = pg.locator(".btn-back").bounding_box()
        assert box and box["width"] >= 44 and box["height"] >= 44, box

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx, pg = newpage(b)
    # --- aus Fortschritt: Startansicht ---
    open_from_fortschritt(pg, "Dreimal das falsche Getränk")
    assert "Dreimal das falsche Getränk" in body(pg)
    assert "Los geht" not in body(pg)
    assert pg.locator("button.opt").count() >= 2
    assert_new_view(pg, "start-fortschritt")
    assert "Herr Kasimir R." in body(pg)
    pg.screenshot(path=S + "02_fall_nach_tipp.png")
    print("02 ersetzt (Langfall Start)")
    # ← Übersicht geht zurück zur Liste
    pg.get_by_text("← Übersicht").click()
    pg.wait_for_timeout(200)
    assert pg.locator("h1", has_text="Mein Fortschritt").count() == 1, body(pg)[:200]
    print("Zurück aus Fortschritt: Fortschrittsliste")

    # --- auch über die Startübersicht erreichbar ---
    pg.get_by_text("← Übersicht").click()
    pg.wait_for_timeout(200)
    oeffne_fall(pg, "recht-fall1-getraenk")
    assert_new_view(pg, "start-uebersicht")
    pg.get_by_text("← Thema", exact=True).click()
    pg.wait_for_timeout(200)
    assert pg.locator("h1", has_text="Straftaten gegen Person").count() == 1, body(pg)[:200]
    assert pg.locator("[data-fall='recht-fall1-getraenk']").count() == 1
    pg.get_by_text("← Strafrecht", exact=True).click(); pg.wait_for_timeout(150)
    pg.get_by_text("← Alle Bereiche", exact=True).click(); pg.wait_for_timeout(150)
    assert pg.locator("h1", has_text="Rechts-Quest").count() == 1 and "Wähle einen Bereich" in body(pg)
    print("Langfall auch über Bereich/Thema, zurück zum Thema")

    # --- Schritt 2 + geschafft, von Fortschritt ---
    open_from_fortschritt(pg, "Dreimal das falsche Getränk")
    assert_new_view(pg, "schritt1")
    assert pg.locator(".step-frage").count() == 1
    solve_step(pg)
    assert click_next(pg)
    assert "Schritt 2 von" in body(pg)
    assert_new_view(pg, "schritt2", step=2)
    xp_before = pg.locator("#xpcount").inner_text()
    pg.locator(".btn-back").click()
    pg.wait_for_timeout(200)
    assert "Schritt 1 von" in body(pg)
    assert pg.locator(".btn-back").count() == 0
    assert pg.locator("button.opt.right").count() == 1
    assert pg.locator("button.opt:not([disabled])").count() == 0, "Zurück darf Antworten nicht zurücksetzen"
    assert pg.locator("#xpcount").inner_text() == xp_before
    assert click_next(pg)
    assert "Schritt 2 von" in body(pg)
    assert_new_view(pg, "schritt2-nach-zurueck", step=2)
    assert pg.locator("button.opt.right").count() == 0, "aktueller Schritt bleibt ungelöst"
    assert pg.locator("#xpcount").inner_text() == xp_before
    pg.locator(".btn-back").focus()
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(200)
    assert "Schritt 1 von" in body(pg)
    assert click_next(pg)
    assert "Schritt 2 von" in body(pg)
    pg.screenshot(path=S + "06_langfall_schritt2.png")
    print("Schritt 2 ok")
    # rest bis geschafft
    # already on step 2, continue
    for _ in range(25):
        if pg.locator("#fin-h").count():
            break
        if pg.get_by_text("Weiter zum Abschluss").count():
            pg.get_by_text("Weiter zum Abschluss").click()
            pg.wait_for_timeout(200)
            continue
        if pg.locator("button.opt:not([disabled])").count():
            solve_step(pg)
        if not click_next(pg) and not pg.locator("#fin-h").count():
            pg.wait_for_timeout(100)
    assert pg.locator("#fin-h").count() == 1
    assert HINWEIS not in body(pg)
    assert EXPECT_FALLBILD or pg.locator("img.quest-img").count() == 0
    btns = pg.locator(".finish-nav button").all_inner_texts()
    print("Fall-1 Buttons", btns)
    assert btns[0] == "← Übersicht"
    assert "Nächster Fall →" in btns
    # Reihenfolge: Übersicht links, Nächster Fall rechts
    boxes = [pg.locator(".finish-nav button").nth(i).bounding_box() for i in range(len(btns))]
    assert boxes[0]["x"] < boxes[-1]["x"]
    pg.screenshot(path=S + "07_langfall_geschafft.png")
    # fixe Leiste
    nav = pg.locator(".finish-nav")
    assert pg.evaluate("getComputedStyle(document.querySelector('.finish-nav')).position") == "fixed"
    pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(150)
    nb = nav.bounding_box(); assert nb and nb["y"] >= 0 and nb["y"]+nb["height"] <= 844+1, nb
    assert nb["height"] >= 48
    pg.screenshot(path=S + "08_langfall_geschafft_fix.png")
    pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
    pg.wait_for_timeout(200)
    rb = pg.locator(".finish-refl").bounding_box(); nb = nav.bounding_box()
    assert rb and nb, (rb, nb)
    assert rb["y"] >= 0 and rb["y"]+rb["height"] <= nb["y"] + 1, (rb, nb)
    assert nb["y"]+nb["height"] <= 844+1
    pg.screenshot(path=S + "09_langfall_geschafft_unten.png")
    # Glossar-Sheet liegt über der Leiste
    pg.evaluate("""() => {
      const r=document.createElement('div'); r.className='gloss-root'; r.style.cssText='position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.2)';
      r.innerHTML='<div class="gloss-sheet" style="position:absolute;left:0;right:0;bottom:0;height:200px;background:#fff"></div>';
      document.body.appendChild(r);
    }""")
    zbar=pg.evaluate("Number(getComputedStyle(document.querySelector('.finish-nav')).zIndex)")
    zsheet=pg.evaluate("Number(getComputedStyle(document.querySelector('.gloss-root')).zIndex)")
    assert zsheet > zbar, (zsheet, zbar)
    # zurück zur Fortschrittsliste
    pg.evaluate("document.querySelector('.gloss-root').remove()")
    pg.locator(".finish-nav button", has_text="← Übersicht").click()
    pg.wait_for_timeout(200)
    assert pg.locator("h1", has_text="Mein Fortschritt").count() == 1
    print("Fall geschafft + zurück zur Liste")
    ctx.close()

    # --- alle 14 Langfälle + Ergänzung bis Fall geschafft ---
    ctx, pg = newpage(b)
    titles = []
    # collect from fortschritt (empty progress = all 15)
    pg.locator(".progress-chip").click()
    pg.wait_for_timeout(250)
    n = pg.locator(".fortschritt-card").count()
    assert n == 15, n
    titles = [pg.locator(".fortschritt-card .cardtitle").nth(i).inner_text() for i in range(n)]
    print("zu spielen:", titles)
    ctx.close()

    played = []
    ctx, pg = newpage(b)
    for title in titles:
        pg.goto(URL)
        pg.wait_for_timeout(200)
        open_from_fortschritt(pg, title)
        assert_new_view(pg, "start " + title)
        play_to_geschafft(pg)
        assert pg.locator("#fin-h").count() == 1, title
        assert HINWEIS not in body(pg)
        assert pg.locator(".bubble, .avatar").count() == 0, title
        btns = pg.locator(".finish-nav button").all_inner_texts()
        assert btns[0] == "← Übersicht", (title, btns)
        # Nächster Fall until last unfinished – after playing in order, later ones still have next except last
        print("  ok", title, "buttons", btns)
        played.append(title)
    assert len(played) == 15
    print("alle 15 Langfälle/Ergänzung bis Fall geschafft")
    ctx.close()
    b.close()

srv.kill()
print("Konsolenfehler:", errs)
print("HTTP>=400:", bad)
assert not errs and not bad
print("LANGFALL-TEST OK")
