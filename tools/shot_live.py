import sys,json
from playwright.sync_api import sync_playwright
URL=sys.argv[1]; fid=sys.argv[2]; out=sys.argv[3]; stepn=int(sys.argv[4]) if len(sys.argv)>4 else 2
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    pg=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,device_scale_factor=1).new_page()
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(700)
    f=pg.evaluate("id=>window.KURZFAELLE.find(f=>f.id===id)",fid)
    pg.locator("button.card[aria-label^='Kapitel %d:']"%f["thema_nr"]).click()
    pg.locator("button.card").filter(has_text=f["titel"]).first.click(); pg.wait_for_timeout(300)
    for i in range(stepn-1):
        st=f["schritte"][i]; t=[o["text"] for o in st["optionen"] if o["richtig"]][0]
        idx=pg.evaluate("t=>[...document.querySelectorAll('button.opt:not([disabled])')].findIndex(x=>x.textContent.trim()===t.trim())",t)
        pg.locator("button.opt:not([disabled])").nth(idx).click(); pg.wait_for_timeout(200)
        pg.locator("button:visible").filter(has_text="Weiter →").first.click(); pg.wait_for_timeout(500)
    img=pg.locator("#app img.quest-img-step")
    for _ in range(30):
        if img.evaluate("e=>e.complete&&e.naturalWidth>0"): break
        pg.wait_for_timeout(100)
    print("img",img.get_attribute("src"),"ok",img.evaluate("e=>e.naturalWidth>0"),"errs",errs)
    pg.screenshot(path=out); b.close()
