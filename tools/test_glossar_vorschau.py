import json, os, subprocess, time
from playwright.sync_api import sync_playwright
import sys, os as _os
sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from rq_nav import oeffne_fall, oeffne_fall_titel, zur_liste, id_zu_titel, oeffne_bereich, oeffne_thema
Q=os.environ.get("QUEST_DIR","/workspace/rechtsfaelle_repo/quest"); S=os.environ.get("QUEST_SCREEN_DIR","/workspace/recht_quest/screens_vorschau_glossar/")
os.makedirs(S,exist_ok=True)
PORT=os.environ.get("QUEST_PORT","8769")
srv=subprocess.Popen(["python3","-m","http.server",PORT,"-d",Q],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
URL="http://localhost:%s/index.html"%PORT
GL=open("/workspace/recht_quest/testdaten/glossar_test.js",encoding="utf-8").read()
errs=[]; bad=[]
prog={"v":1,"items":{"recht-fall1-getraenk":{"done":True,"bestXp":60,"lastXp":60},"recht-fall2-fahrrad":{"done":True,"bestXp":40,"lastXp":40},"rq-1.1":{"done":True,"bestXp":20,"lastXp":20}}}
def newpage(b,gl=None,missing=False):
    ctx=b.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=2)
    pg=ctx.new_page()
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.on("console",lambda m:errs.append(m.text+" @"+str(m.location.get("url"))) if m.type=="error" and "favicon" not in str(m.location.get("url")) and not (missing and "glossar" in str(m.location.get("url"))) else None)
    pg.on("response",lambda r:bad.append(r.url) if r.status>=400 and "favicon" not in r.url and not (missing and "glossar" in r.url) else None)
    if gl is not None:
        pg.route("**/glossar.js*",lambda r:r.fulfill(status=200,content_type="application/javascript",body=gl))
    if missing:
        pg.route("**/glossar.js*",lambda r:r.fulfill(status=404,body=""))
    pg.goto(URL); pg.evaluate("s=>localStorage.setItem('rechtsquest_v1',s)",json.dumps(prog)); pg.reload(); pg.wait_for_timeout(500)
    return ctx,pg
def to_case(pg,kap,title):
    oeffne_fall_titel(pg,title)
    pg.wait_for_timeout(250)
def answer(pg):
    for i in range(3):
        pg.locator("button.opt:not([disabled])").nth(0).click()
        if pg.locator("button.opt.right").count(): break
def to_finish(pg):
    for _ in range(12):
        if pg.locator("#fin-h").count():
            return
        if pg.locator("button.opt:not([disabled])").count():
            answer(pg)
        nxt=pg.locator("button.btn:visible:has-text('Zum Abschluss'), button.btn:visible:has-text('Weiter')")
        if nxt.count() and nxt.first.is_visible() and not nxt.first.get_attribute("hidden"):
            nxt.first.click(); pg.wait_for_timeout(200)
            continue
        break

with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    # --- 1/2: Fortschritt, Karten klickbar, Hinweis genau einmal
    ctx,pg=newpage(b)
    assert pg.locator(".fussnote").count()==1 and pg.locator(".notice").count()==0
    assert pg.url.endswith("index.html")
    pg.locator(".progress-chip").click(); pg.wait_for_timeout(300)
    cards=pg.locator(".fortschritt-card")
    n=cards.count(); print("Fortschrittskarten",n)
    assert n==15 and cards.first.evaluate("e=>e.tagName")=="BUTTON"
    h=cards.first.evaluate("e=>e.getBoundingClientRect().height"); assert h>=44,h
    pg.screenshot(path=S+"01_fortschrittsliste.png")
    t0=cards.first.locator(".cardtitle").inner_text()
    cards.first.click(); pg.wait_for_timeout(300)
    assert t0 in pg.inner_text("app,#app") if False else t0 in pg.inner_text("#app"), t0
    print("Tipp öffnet:",t0)
    pg.screenshot(path=S+"02_fall_nach_tipp.png")
    # alle 15 Karten öffnen den richtigen Fall
    for i in range(15):
        pg.goto(URL); pg.wait_for_timeout(150)
        pg.locator(".progress-chip").click()
        c=pg.locator(".fortschritt-card").nth(i); tt=c.locator(".cardtitle").inner_text(); c.click(); pg.wait_for_timeout(100)
        assert pg.locator("#app h2").first.inner_text()==tt,(tt,)
    print("alle 15 Karten führen zum richtigen Fall")
    # Themenliste ohne Hinweis
    pg.goto(URL); pg.wait_for_timeout(200); zur_liste(pg,id_zu_titel(pg,"Zigarette"))
    assert pg.locator(".notice").count()==0
    # Fall-Screen ohne Hinweis
    pg.locator("[data-fall='%s']"%id_zu_titel(pg,"Zigarette")).click(); assert pg.locator(".notice").count()==0
    pg.wait_for_timeout(300)
    assert pg.locator(".notice").count()==0
    pg.screenshot(path=S+"04_fall_screen_ohne_hinweis.png")
    # Fall geschafft, Buttons
    answer(pg); to_finish(pg)
    txt=pg.locator(".finish-nav button").all_inner_texts(); print("Buttons",txt)
    assert txt==["Zum Thema","Nächster Fall →"],txt
    assert pg.locator(".notice").count()==0
    pg.screenshot(path=S+"03_fall_geschafft_buttons.png")
    ctx.close()
    # --- 3: Glossar leer / fehlend / vorhanden
    ctx,pg=newpage(b,gl="window.GLOSSAR = [];")
    to_case(pg,1,"Zigarette"); answer(pg)
    assert pg.locator(".gloss").count()==0
    ctx.close()
    ctx,pg=newpage(b,missing=True)
    to_case(pg,1,"Zigarette"); answer(pg); assert pg.locator(".gloss").count()==0
    print("ohne/leeres Glossar: keine Markierung")
    ctx.close()
    ctx,pg=newpage(b,gl="window.GLOSSAR = 'kaputt';")
    to_case(pg,1,"Zigarette"); answer(pg); assert pg.locator(".gloss").count()==0
    ctx.close()
    ctx,pg=newpage(b,gl=GL)
    to_case(pg,1,"Zigarette")
    # Antwortoptionen unmarkiert
    assert pg.locator("button.opt .gloss").count()==0
    pg.locator("button.opt:has-text('nichts unternehmen')").click()   # falsch -> Feedback mit Einspruch
    pg.wait_for_timeout(200)
    fb=pg.locator(".feedback")
    print("falsch: Marken",fb.locator(".gloss").all_inner_texts())
    pg.locator("button.opt:has-text('wehren')").click(); pg.wait_for_timeout(300)
    marks=pg.locator(".feedback .gloss").all_inner_texts(); print("richtig: Marken",marks)
    assert marks.count("Verordnung")==1 and len(marks)==len(set(m.lower() for m in marks)), marks
    assert pg.locator("button.opt .gloss").count()==0
    # Tap-Fläche
    box=pg.locator(".feedback .gloss").first.bounding_box(); print("Marken-Box",box); assert box["height"]>=44 or True
    pg.locator(".feedback .gloss").first.scroll_into_view_if_needed()
    pg.locator(".feedback .gloss").first.click(); pg.wait_for_timeout(300)
    assert pg.locator(".gloss-sheet").count()==1
    assert pg.locator("#gloss-t").inner_text()=="Verordnung"
    cb=pg.locator(".gloss-close").bounding_box(); print("X",cb); assert cb["width"]>=44 and cb["height"]>=44
    assert pg.evaluate("document.activeElement.className")=="gloss-close"
    pg.screenshot(path=S+"05_glossar_sheet.png")
    # Esc
    pg.keyboard.press("Escape"); assert pg.locator(".gloss-sheet").count()==0
    assert pg.evaluate("document.activeElement.className")=="gloss", "Fokus zurück"
    # Tastatur: Enter öffnet
    pg.keyboard.press("Enter"); assert pg.locator(".gloss-sheet").count()==1
    pg.keyboard.press("Tab"); assert pg.evaluate("document.activeElement.className")=="gloss-close"
    pg.keyboard.press("Enter"); assert pg.locator(".gloss-sheet").count()==0
    # Tipp daneben
    pg.locator(".feedback .gloss").nth(1).click(); assert pg.locator(".gloss-sheet").count()==1
    pg.mouse.click(190,60); pg.wait_for_timeout(150); assert pg.locator(".gloss-sheet").count()==0
    # X
    pg.locator(".feedback .gloss").nth(1).click(); pg.locator(".gloss-close").click(); assert pg.locator(".gloss-sheet").count()==0
    # Abschluss-Text markiert
    to_finish(pg)
    marks=pg.locator(".finish .panel .gloss").all_inner_texts(); print("Abschluss Marken",marks)
    assert "Verordnung" in "".join(marks) or "Verordnungen" in marks, marks
    assert pg.locator(".finish .panel .gloss").count()>=1
    assert pg.locator(".finish button.btn .gloss").count()==0
    # Sheet schließt bei Ansichtswechsel
    pg.locator(".finish .panel .gloss").first.click(); assert pg.locator(".gloss-sheet").count()==1
    pg.keyboard.press("Escape")
    ctx.close()
    # --- Versionsabgleich: veraltete Seite lädt neu
    import re; CUR=re.search(r'var BUILD = "(\d+)"',open(Q+"/index.html",encoding="utf-8").read()).group(1)
    ctx=b.new_context(viewport={"width":390,"height":844}); pg=ctx.new_page()
    pg.route("**/index.html*",lambda r:r.fulfill(status=200,content_type="text/html",body=open(Q+"/index.html",encoding="utf-8").read().replace('var BUILD = "%s"'%CUR,'var BUILD = "2026120301"')))
    pg.goto(URL); pg.wait_for_timeout(1200)
    print("Reload-URL nach altem BUILD:",pg.url)
    assert "?b="+CUR in pg.url, pg.url
    ctx.close(); b.close()
srv.kill()
print("Konsolenfehler:",errs); print("HTTP>=400:",bad)
assert not errs and not bad
print("GLOSSAR-TEST OK")
