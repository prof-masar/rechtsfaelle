"""Test Paragraphen-Popup (Vorschau): Zitat antippen -> Popup mit Wortlaut, zitierter Absatz zuerst, Rest aufklappbar,
Stand + RIS-Link, scrollbar; Antwortknoepfe ohne Links; Glossar funktioniert weiter. Optional Screenshots (QUEST_PARA_SHOTS)."""
import json, os, re, subprocess, time
from playwright.sync_api import sync_playwright
Q = os.environ.get("QUEST_DIR", "/workspace/recht_quest/wt_gesamt/quest")
SHOTS = os.environ.get("QUEST_PARA_SHOTS", "")
PORT = os.environ.get("QUEST_PORT", "8781")
srv = subprocess.Popen(["python3", "-m", "http.server", PORT, "-d", Q], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = "http://localhost:%s/index.html" % PORT
errs, bad, ext = [], [], []
D = json.loads(re.search(r"window\.PARAGRAPHEN = (\{.*\});", open(os.path.join(Q, "paragraphen_daten.js"), encoding="utf-8").read(), re.S).group(1))
assert len(D["p"]) > 300, len(D["p"])
assert re.match(r"^\d\d\.\d\d\.\d{4}$", D["stand"])
assert "ABGB|§879" in D["p"] and D["p"]["ABGB|§879"]["l"].startswith("https://www.ris.bka.gv.at/")

def newpage(b, w, h):
    ctx = b.new_context(viewport={"width": w, "height": h}, has_touch=w < 700, is_mobile=w < 700, device_scale_factor=1)
    pg = ctx.new_page()
    pg.add_init_script("setInterval(function(){var b=document.querySelector('.lv-weiter'); if(b) b.click();}, 40)")
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in str(m.location.get("url")) else None)
    pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith("http://localhost:%s/" % PORT) and not r.url.startswith("data:") else None)
    pg.on("response", lambda r: bad.append(r.url) if r.status >= 400 and "favicon" not in r.url else None)
    pg.goto(URL); pg.wait_for_timeout(400)
    return ctx, pg

def click_next(pg):
    for sel in ("button.btn:has-text('Zum Abschluss')", "button.btn:has-text('Zum Urteil')", "button.btn:has-text('Zum Ergebnis')",
                "button.next-float:visible", "button.btn:has-text('Weiter zum Abschluss')", "button.btn:has-text('Weiter')"):
        loc = pg.locator(sel)
        if loc.count() and loc.first.is_visible() and not loc.first.get_attribute("hidden"):
            loc.first.click(); pg.wait_for_timeout(200); return True
    return False

def solve(pg):
    for _ in range(8):
        if pg.locator("button.opt.right").count() and not pg.locator("button.opt:not([disabled])").count(): break
        av = pg.locator("button.opt:not([disabled])")
        if not av.count(): break
        av.nth(0).click(); pg.wait_for_timeout(120)

def open_langfall(pg, titel):
    pg.locator(".progress-chip").click(); pg.wait_for_timeout(250)
    pg.locator(".fortschritt-card", has_text=titel).click(); pg.wait_for_timeout(300)

def find_para(pg, label):
    for _ in range(40):
        loc = pg.locator("span.para", has_text=label)
        if loc.count() and loc.first.is_visible(): return loc.first
        if pg.locator("#fin-h").count(): break
        if pg.locator("button.opt:not([disabled])").count(): solve(pg); continue
        if not click_next(pg): time.sleep(0.1)
    raise SystemExit("Zitat nicht gefunden: " + label)

def check_popup(pg, titel):
    sh = pg.locator(".para-sheet")
    assert sh.count() == 1, "kein Popup"
    assert sh.locator("h2").inner_text().strip() == titel, sh.locator("h2").inner_text()
    assert "Stand: " + D["stand"] in sh.inner_text()
    a = sh.locator(".para-stand a")
    assert a.count() == 1 and a.get_attribute("target") == "_blank" and "noopener" in a.get_attribute("rel")
    assert a.inner_text() in ("Im RIS ansehen", "In EUR-Lex ansehen")
    ov = sh.evaluate("e=>getComputedStyle(e).overflowY")
    assert ov in ("auto", "scroll"), ov
    r = sh.evaluate("e=>{var b=e.getBoundingClientRect();return [b.top,b.bottom,innerHeight]}")
    assert r[0] >= 0 and r[1] <= r[2] + 1, r   # passt in den Bildschirm, Inhalt scrollt im Popup

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for w, h, tag in ((390, 844, "390"), (1280, 800, "1280x800")):
        ctx, pg = newpage(b, w, h)
        open_langfall(pg, "Herr G. und die Kaution")
        z = find_para(pg, "§ 879")
        assert z.evaluate("e=>!e.closest('button')"), "Zitat in Button"
        z.scroll_into_view_if_needed(); z.click(); pg.wait_for_timeout(300)
        check_popup(pg, "§ 879 ABGB")
        txt = pg.locator(".para-sheet").inner_text()
        assert "Ein Vertrag, der gegen ein gesetzliches Verbot" in txt, txt[:300]
        assert "Allgemeines bürgerliches Gesetzbuch" in txt
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, "paragraph_879abgb_%s.png" % tag))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
        assert pg.locator(".para-sheet").count() == 0, "Escape schließt nicht"
        # Antwortknoepfe nie mit Links
        assert pg.locator("button.opt span.para, button.opt span.gloss").count() == 0
        ctx.close()
    # Zitierter Absatz zuerst und hervorgehoben, Rest aufklappbar (Fall 8: § 879 Abs 3 ABGB)
    ctx, pg = newpage(b, 390, 844)
    open_langfall(pg, "Der Lautsprecher, der schweigt")
    z = find_para(pg, "§ 879 Abs 3")
    z.scroll_into_view_if_needed(); z.click(); pg.wait_for_timeout(300)
    check_popup(pg, "§ 879 ABGB")
    hi = pg.locator(".para-sheet .para-body > .para-hi")
    assert hi.count() == 1 and hi.inner_text().startswith("(3)"), hi.inner_text()[:80]
    first = pg.locator(".para-sheet .para-body > *").first
    assert "para-hi" in first.get_attribute("class")
    det = pg.locator(".para-sheet details.para-rest")
    assert det.count() == 1 and not det.evaluate("e=>e.open")
    assert not pg.locator(".para-sheet details.para-rest .para-abs").first.is_visible()
    det.locator("summary").click(); pg.wait_for_timeout(150)
    assert det.evaluate("e=>e.open") and pg.locator(".para-sheet details.para-rest").inner_text().find("(1)") >= 0
    # Scrollbar: Inhalt hoeher als Popup -> scrollTop aendert sich
    sh = pg.locator(".para-sheet")
    sc = sh.evaluate("e=>{e.scrollTop=9999;return [e.scrollHeight>e.clientHeight, e.scrollTop>0]}")
    assert sc[0] == sc[1], sc
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    # Glossar funktioniert weiter (gleicher Fall)
    g = pg.locator("span.gloss:visible")
    if g.count():
        g.first.click(); pg.wait_for_timeout(200)
        assert pg.locator(".gloss-sheet .gloss-text").count() == 1 and pg.locator(".para-sheet").count() == 0
        pg.keyboard.press("Escape")
    ctx.close()
    # Langer Paragraph: § 37 Abs 1 Z 8b MRG (Fall 9) – Absatz 1 zuerst, Z 8b markiert, Rest aufgeklappt
    ctx, pg = newpage(b, 390, 844)
    open_langfall(pg, "Herr G. und die Kaution")
    z = find_para(pg, "§ 37 Abs 1 Z 8b")
    z.scroll_into_view_if_needed(); z.click(); pg.wait_for_timeout(300)
    check_popup(pg, "§ 37 MRG")
    assert pg.locator(".para-sheet .para-body > .para-hi").inner_text().startswith("(1)")
    li = pg.locator(".para-sheet .para-hi .para-li-hi")
    assert li.count() >= 1 and li.first.inner_text().startswith("8b"), li.count()
    det = pg.locator(".para-sheet details.para-rest")
    det.locator("summary").click(); pg.wait_for_timeout(200)
    sh = pg.locator(".para-sheet")
    assert sh.evaluate("e=>e.scrollHeight>e.clientHeight"), "langer Paragraph sollte im Popup scrollen"
    if SHOTS:
        sh.evaluate("e=>{var s=e.querySelector('details.para-rest');e.scrollTop=s.offsetTop-e.offsetTop-120}")
        pg.wait_for_timeout(150)
        pg.screenshot(path=os.path.join(SHOTS, "paragraph_lang_aufgeklappt_390.png"))
    ctx.close()
    b.close()
srv.terminate()
assert not errs, errs
assert not bad, bad
assert not ext, ext[:5]
print("TEST OK")
