import os, sys, subprocess, time
from playwright.sync_api import sync_playwright
import sys as _sys
_sys.path.insert(0, "@@TOOLS@@")
from rq_nav import oeffne_fall
Q="/workspace/recht_quest/wt_muster/quest"; S=sys.argv[2] if len(sys.argv)>2 else "/workspace/recht_quest/screens_vorschau_muster/"
os.makedirs(S,exist_ok=True)
LIVE=sys.argv[1] if len(sys.argv)>1 and sys.argv[1]!="local" else None
srv=None
if LIVE: URL=LIVE; pref="live_"
else:
    srv=subprocess.Popen(["python3","-m","http.server","8795","-d",Q],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); URL="http://localhost:8795/index.html"; pref=""
errs=[];bad=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=2)
    pg=ctx.new_page()
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.on("console",lambda m:errs.append(m.text+str(m.location.get("url"))) if m.type=="error" and "favicon" not in str(m.location.get("url")) else None)
    pg.on("response",lambda r:bad.append(r.url) if r.status>=400 else None)
    pg.goto(URL); pg.wait_for_timeout(600)
    assert pg.evaluate("window.MUSTERFAELLE.map(f=>f.kennung).join()")=="M1,M2,M3"
    assert pg.locator("button.g-card[aria-label^='Bereich ']").count()==7
    for k in range(3):
        pg.goto(URL); pg.wait_for_timeout(300)
        oeffne_fall(pg, "rq-M%d"%(k+1)); pg.wait_for_timeout(100)
        name="M%d"%(k+1)
        assert "Los geht" not in pg.inner_text("#app")
        prevbox=None; srcs=[]
        for st in range(3):
            body=pg.inner_text("#app")
            assert "Schritt %d von 3"%(st+1) in body, body[:200]
            assert pg.locator("details.sachverhalt").count()==0
            assert pg.locator(".falltext").count()==1
            assert "Neu im Fall" not in body
            assert pg.locator(".zusatz-block").count()==0
            if st==0:
                assert pg.locator(".btn-back").count()==0
            else:
                assert pg.locator(".btn-back").count()==1
            img=pg.locator("img.quest-img-step"); assert img.count()==1
            pg.wait_for_function("document.querySelector('img.quest-img-step').complete && document.querySelector('img.quest-img-step').naturalWidth>0")
            box=img.bounding_box(); srcs.append(img.get_attribute("src"))
            assert srcs[-1].endswith("_s%d.webp"%(st+1))
            if prevbox: assert abs(box["y"]-prevbox["y"])<1 and abs(box["height"]-prevbox["height"])<1,(box,prevbox)
            prevbox=box
            assert "lehrer" not in pg.content().lower()
            pg.screenshot(path=S+pref+"%s_schritt%d.png"%(name,st+1))
            for _ in range(3):
                pg.locator("button.opt:not([disabled])").nth(0).click(); pg.wait_for_timeout(150)
                if pg.locator("button.opt.right").count(): break
            assert pg.locator("button.opt.right").count()==1
            lab="Zum Abschluss" if st==2 else "Weiter"
            pg.locator("button.btn:visible:has-text('%s')"%lab).first.click(); pg.wait_for_timeout(250)
        assert len(set(srcs))==3
        assert pg.locator("#fin-h").count()==1
        assert pg.locator(".finish-nav button").all_inner_texts()[0]=="Zum Thema"
        print(name,"Fall geschafft",srcs)
    b.close()
finally:
    if srv: srv.kill()
print("Fehler",errs,bad); assert not errs and not bad
print("MUSTER-TEST OK")
