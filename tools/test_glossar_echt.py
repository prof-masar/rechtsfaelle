import json, os, subprocess, time
from playwright.sync_api import sync_playwright
import sys, os as _os
sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from rq_nav import oeffne_fall, oeffne_fall_titel, zur_liste, id_zu_titel, oeffne_bereich, oeffne_thema

Q = os.environ.get("QUEST_DIR", "/workspace/recht_quest/wt_deploy/quest")
S = os.environ.get("QUEST_SCREEN_DIR", "/workspace/recht_quest/screens_vorschau_glossar/")
os.makedirs(S, exist_ok=True)
PORT = os.environ.get("QUEST_PORT", "8774")
srv = subprocess.Popen(["python3", "-m", "http.server", PORT, "-d", Q],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = "http://localhost:%s/index.html" % PORT
errs, bad = [], []

MATCH_JS = r"""
(texts) => {
  const G = Array.isArray(window.GLOSSAR) ? window.GLOSSAR : [];
  const entries = [], map = {}, forms = [];
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  G.forEach(e => {
    if (!e || typeof e.begriff !== "string" || !e.begriff.trim() || typeof e.erklaerung !== "string" || !e.erklaerung.trim()) return;
    const idx = entries.length;
    entries.push(e);
    [e.begriff].concat(Array.isArray(e.varianten) ? e.varianten : []).forEach(v => {
      if (typeof v !== "string" || !v.trim()) return;
      const k = v.trim().toLowerCase();
      if (map[k] === undefined) { map[k] = idx; forms.push(v.trim()); }
    });
  });
  forms.sort((a,b) => b.length - a.length);
  const re = new RegExp("(^|[^\\p{L}\\p{N}])(" + forms.map(f => /-$/.test(f) ? esc(f) : (esc(f) + "(?![\\p{L}\\p{N}])")).join("|") + ")", "giu");
  function marks(text) {
    const used = {}, out = [];
    re.lastIndex = 0;
    let m;
    const t = String(text || "");
    while ((m = re.exec(t)) !== null) {
      const idx = map[m[2].toLowerCase()];
      if (idx === undefined || used[idx]) continue;
      used[idx] = true;
      out.push(m[2] + "=>" + entries[idx].begriff);
    }
    return out;
  }
  const res = {};
  for (const [k, t] of Object.entries(texts)) res[k] = marks(t);
  return { n: G.length, res };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in str(m.location.get("url")) else None)
    pg.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 and "favicon" not in r.url else None)
    pg.goto(URL, wait_until="networkidle")
    pg.wait_for_timeout(400)
    n = pg.evaluate("Array.isArray(window.GLOSSAR) ? window.GLOSSAR.length : -1")
    print("GLOSSAR geladen:", n)
    assert n == 286, n

    samples = {
        "eu": "Die EU-Verordnung gilt unmittelbar.",
        "vo": "Eine Verordnung darf dem Gesetz nicht widersprechen.",
        "beide": "Die Verordnung und die EU-Verordnung gelten anders.",
        "bvg": "Das steht in Art 18 B-VG.",
        "charta": "Laut UN-Charta darf die Generalversammlung empfehlen.",
        "bio": "Bio-Produkte sind hier gemeint.",
        "eo": "Die EO gilt in der Exekution.",
        "akkord_oder": "Jugendliche unter 16 dürfen nicht zu Akkord- oder Prämienarbeit herangezogen werden.",
        "akkordarbeit": "Akkordarbeit ist nach Menge bezahlt.",
        "akkord_compound": "Bei Akkord-Lohn zählt die Menge.",
    }
    got = pg.evaluate(MATCH_JS, samples)
    print("Matcher:", json.dumps(got["res"], ensure_ascii=False))
    assert got["n"] == 286
    assert got["res"]["eu"] == ["EU-Verordnung=>EU-Verordnung"]
    assert got["res"]["vo"] == ["Verordnung=>Verordnung"]
    assert got["res"]["beide"] == ["Verordnung=>Verordnung", "EU-Verordnung=>EU-Verordnung"]
    assert got["res"]["bvg"] == ["B-VG=>B-VG"]
    assert "UN-Charta=>UN-Charta" in got["res"]["charta"]
    assert got["res"]["bio"] == []  # IO darf in Bio nicht treffen
    assert "EO=>EO" in got["res"]["eo"]
    assert "Akkord-=>Akkordarbeit" in got["res"]["akkord_oder"] and "Prämienarbeit=>Prämienarbeit" in got["res"]["akkord_oder"], got["res"]["akkord_oder"]
    assert got["res"]["akkordarbeit"] == ["Akkordarbeit=>Akkordarbeit"], got["res"]["akkordarbeit"]
    assert got["res"]["akkord_compound"] == ["Akkord-=>Akkordarbeit"], got["res"]["akkord_compound"]

    # Fall rq-1.1: Markierungen im Feedback, keine in Optionen
    oeffne_fall_titel(pg, "Zigarette")
    pg.wait_for_timeout(250)
    assert pg.locator("button.opt .gloss, button.opt .gloss").count() == 0
    # falsche Option zuerst, dann richtige – Feedback mit mehreren Begriffen
    pg.locator("button.opt:has-text('nichts unternehmen')").click()
    pg.wait_for_timeout(200)
    assert pg.locator("button.opt .gloss").count() == 0
    pg.locator("button.opt:has-text('wehren')").click()
    pg.wait_for_timeout(300)
    assert pg.locator("button.opt .gloss").count() == 0
    marks = pg.locator(".feedback .gloss").all_inner_texts()
    print("Feedback-Marken rq-1.1:", marks)
    assert "Verordnung" in marks
    # längste zuerst: wenn EU-Verordnung im Text stünde, wäre sie nicht als Verordnung markiert
    # hier nur Verordnung
    first = pg.locator(".feedback .gloss", has_text="Verordnung").first
    first.evaluate("e => e.scrollIntoView({block:'center'})")
    pg.wait_for_timeout(200)
    box = first.bounding_box()
    print("Marken-Box", box)
    assert box and box["width"] > 8 and box["height"] > 8
    first.evaluate('e => e.click()')
    pg.wait_for_timeout(250)
    assert pg.locator(".gloss-sheet").count() == 1
    title = pg.locator("#gloss-t").inner_text()
    expl = pg.locator(".gloss-text").inner_text()
    print("Sheet:", title, "|", expl[:80], "len", len(expl))
    assert title == "Verordnung"
    assert expl.strip()
    assert len(expl) <= 170
    # lesbar bei 390: Sheet im Viewport, Text nicht leer, X 44px
    sb = pg.locator(".gloss-sheet").bounding_box()
    cb = pg.locator(".gloss-close").bounding_box()
    assert sb and sb["y"] >= 0 and sb["y"] + sb["height"] <= 844 + 1
    assert cb and cb["width"] >= 44 and cb["height"] >= 44
    # Sheet über der evtl. Schritt-Leiste
    zsheet = pg.evaluate("Number(getComputedStyle(document.querySelector('.gloss-root')).zIndex)")
    assert zsheet >= 1000
    pg.screenshot(path=S + "10_glossar_echt.png")
    print("screenshot 10")
    pg.keyboard.press("Escape")
    assert pg.locator(".gloss-sheet").count() == 0

    # Tap-Mitten: keine Überlappung, Mitte jeder Marke öffnet genau diese
    marks = pg.locator(".feedback .gloss")
    n = marks.count()
    boxes = [marks.nth(i).bounding_box() for i in range(n)]
    for i in range(n):
        for j in range(i + 1, n):
            a, b_ = boxes[i], boxes[j]
            overlap = not (
                a["x"] + a["width"] <= b_["x"] + 0.5
                or b_["x"] + b_["width"] <= a["x"] + 0.5
                or a["y"] + a["height"] <= b_["y"] + 0.5
                or b_["y"] + b_["height"] <= a["y"] + 0.5
            )
            assert not overlap, (marks.nth(i).inner_text(), marks.nth(j).inner_text(), a, b_)
    for i in range(n):
        label = marks.nth(i).inner_text()
        marks.nth(i).evaluate("e => e.scrollIntoView({block:'center'})")
        pg.wait_for_timeout(80)
        box = marks.nth(i).bounding_box()
        pg.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        pg.wait_for_timeout(200)
        assert pg.locator(".gloss-sheet").count() == 1, label
        # Sheet-Titel ist der Begriff, nicht zwingend der getroffene Wortlaut (Variante)
        title = pg.locator("#gloss-t").inner_text()
        aria = marks.nth(i).get_attribute("aria-label")
        print("Mitte von", label, "->", title)
        assert title, label
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(150)
        assert pg.locator(".gloss-sheet").count() == 0

    # rq-12.13 Akkord- / Prämienarbeit
    pg.goto(URL)
    pg.wait_for_timeout(300)
    oeffne_fall_titel(pg, "Prämie für jedes Paket")
    pg.wait_for_timeout(250)
    pg.locator("button.opt:has-text('Prämien fürs Tempo verboten')").click()
    pg.wait_for_timeout(300)
    names = pg.locator(".feedback .gloss").all_inner_texts()
    print("rq-12.13 Marken:", names)
    assert "Akkord-" in names and "Prämienarbeit" in names, names
    assert pg.locator("button.opt .gloss").count() == 0
    # Akkord- öffnet Akkordarbeit
    def tap_named(word):
        el = pg.locator(".feedback .gloss", has_text=word, has_not_text="x")
        # exact text
        loc = pg.locator(".feedback .gloss").filter(has_text=word)
        # filter exact
        for i in range(pg.locator(".feedback .gloss").count()):
            if pg.locator(".feedback .gloss").nth(i).inner_text() == word:
                el = pg.locator(".feedback .gloss").nth(i)
                el.evaluate("e => e.scrollIntoView({block:'center'})")
                pg.wait_for_timeout(80)
                box = el.bounding_box()
                pg.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                return
        raise SystemExit("mark not found: " + word)
    tap_named("Akkord-")
    pg.wait_for_timeout(250)
    assert pg.locator("#gloss-t").inner_text() == "Akkordarbeit", pg.locator("#gloss-t").inner_text()
    pg.screenshot(path=S + "11_glossar_akkord.png")
    print("screenshot 11")
    pg.keyboard.press("Escape")
    tap_named("Prämienarbeit")
    pg.wait_for_timeout(250)
    assert pg.locator("#gloss-t").inner_text() == "Prämienarbeit"
    pg.keyboard.press("Escape")
    ctx.close()
    b.close()

srv.kill()
print("Konsolenfehler:", errs)
print("HTTP>=400:", bad)
assert not errs and not bad
print("GLOSSAR-ECHT OK")
