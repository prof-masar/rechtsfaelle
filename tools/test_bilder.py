import json,subprocess,time,sys,os
from playwright.sync_api import sync_playwright
Q=os.environ.get("QUEST_DIR","/workspace/recht_quest/wt_deploy/quest"); S="/workspace/recht_quest/screens_live_bilder/"; os.makedirs(S,exist_ok=True)
URL=sys.argv[1] if len(sys.argv)>1 else None; srv=None
if not URL:
    PORT=os.environ.get("QUEST_PORT","8890")
    srv=subprocess.Popen(["python3","-m","http.server",PORT,"-d",Q],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1);URL="http://localhost:%s/index.html"%PORT
pref="live_" if sys.argv[1:] else ""
errs=[];bad=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    pg=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,device_scale_factor=2).new_page()
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.on("console",lambda m:errs.append(m.text) if m.type=="error" and "favicon" not in str(m.location.get("url")) else None)
    pg.on("response",lambda r:bad.append(r.url) if r.status>=400 and "favicon" not in r.url else None)
    pg.goto(URL);pg.wait_for_timeout(600)
    js=pg.evaluate("()=>window.KURZFAELLE.map(f=>[f.id,f.thema_nr,f.schritte[0].bild||f.bild||null,f.schritte.length])")
    withb=[j for j in js if j[2]]
    print("kurzfaelle",len(js),"mit bild",len(withb))
    for fid,kap,bild,ns in withb:
        fp=os.path.join(Q,bild); assert os.path.exists(fp),(fid,bild); assert os.path.getsize(fp)<=120*1024,(fid,os.path.getsize(fp))
    miss=[j[0] for j in js if not j[2]]; print("ohne eigenes Bild:",len(miss))
    # Kapitel -> Fall durch Klick: jede Karte
    done=0
    for fid,kap,bild,ns in withb:
        pg.goto(URL);pg.wait_for_timeout(150)
        pg.locator("button.card:has-text('Kapitel ')").nth(kap-1).click();pg.wait_for_timeout(120)
        card=pg.locator("button.card")
        # Karte finden über Titel
        t=pg.evaluate("id=>window.KURZFAELLE.find(f=>f.id===id).titel",fid)
        pg.locator("button.card:has-text(%s)"%json.dumps(t,ensure_ascii=False)).first.click();pg.wait_for_timeout(150)
        img=pg.locator("#app img.quest-img-step")
        assert img.count()==1,(fid,"kein Bild")
        assert img.get_attribute("src")==bild,(fid,img.get_attribute("src"))
        
        for _ in range(30):
            if img.evaluate("e=>e.complete&&e.naturalWidth>0"):break
            pg.wait_for_timeout(100)
        assert img.evaluate("e=>e.naturalWidth>0"),fid
        done+=1
        if fid in("rq-4.1","rq-4.4","rq-4.23"): pg.screenshot(path=S+pref+fid+".png")
    print("Bilder geprueft",done)
    # Kapitel 7 ohne eigenes Bild: Kapitelbild
    pg.goto(URL);pg.wait_for_timeout(200)
    pg.locator("button.card:has-text('Kapitel ')").nth(6).click();pg.wait_for_timeout(150);pg.locator("button.card").first.click();pg.wait_for_timeout(200)
    print("Kap7:",pg.locator("#app img").first.get_attribute("src"))
    # M1 Schritt 2
    pg.goto(URL);pg.wait_for_timeout(200)
    pg.locator("button.card:has-text('Muster M1')").click();pg.wait_for_timeout(200)
    pg.locator("button.opt:not([disabled])").nth(0).click()
    for _ in range(3):
        if pg.locator("button.opt.right").count():break
        pg.locator("button.opt:not([disabled])").nth(0).click();pg.wait_for_timeout(100)
    pg.locator("button.btn:visible:has-text('Weiter')").first.click();pg.wait_for_timeout(300)
    assert pg.locator(".notice.zusatz").count()==0
    assert "Neu im Fall" not in pg.inner_text("#app")
    assert pg.locator(".falltext").count()==1
    assert pg.locator(".zusatz-block").count()==0
    assert pg.locator("details.sachverhalt").count()==0
    assert pg.locator(".btn-back").count()==1
    pg.screenshot(path=S+pref+"M1_schritt2.png")
    b.close()
finally:
    if srv:srv.kill()
print("Fehler",errs,bad);assert not errs and not bad
