#!/usr/bin/env python3
"""Paragraphen-Popup: Wortlaut aller in der Quest zitierten Paragraphen einmalig holen und lokal speichern.

Aufruf: python3 tools/paragraphen_holen.py <quest-dir> [--cache DIR] [--frisch]
- Zitate: tools/paragraphen_zitate.js (derselbe Parser wie in der App, quest/paragraphen.js).
- Österreich: RIS-OGD-Schnittstelle (data.bka.gv.at, Bundesrecht konsolidiert, Fassung vom Abruftag), Volltext als RIS-XML.
- EU (DSGVO, AEUV, EUV): EUR-Lex, deutsche HTML-Fassung.
- Ergebnis: <quest-dir>/paragraphen_daten.js (window.PARAGRAPHEN, nur Daten), Fehlerliste als Markdown (--fehler PFAD).
Wiederholbar; Antworten werden im Cache-Ordner abgelegt (--frisch holt neu). Keine Laufzeit-Abrufe in der App."""
import argparse, datetime, hashlib, json, os, re, subprocess, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paragraphen_gesetze import gesetze, GESNR, EU

ap = argparse.ArgumentParser()
ap.add_argument("quest"); ap.add_argument("--cache", default="/workspace/recht_quest/work/ris_cache")
ap.add_argument("--frisch", action="store_true"); ap.add_argument("--fehler", default="/workspace/recht_quest/vorschau/paragraphen_fehler.md")
ap.add_argument("--datum", default=datetime.date.today().isoformat())
A = ap.parse_args()
Q = os.path.abspath(A.quest); T = os.path.dirname(os.path.abspath(__file__))
os.makedirs(A.cache, exist_ok=True)
UA = {"User-Agent": "RechtsQuest-Paragraphen/1.0 (Unterrichts-App, einmaliger Abruf)"}

def get(url):
    fn = os.path.join(A.cache, hashlib.sha1(url.encode()).hexdigest())
    if os.path.exists(fn) and not A.frisch: return open(fn, "rb").read()
    for i in range(8):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=15).read()
            open(fn, "wb").write(b); time.sleep(0.2); return b
        except Exception as e:
            time.sleep(2 * (i + 1)); err = e
    raise RuntimeError("Abruf fehlgeschlagen: %s (%s)" % (url, err))

G = gesetze()
gfile = "/tmp/paragraphen_gesetze_%d.json" % os.getpid()
json.dump(G, open(gfile, "w"), ensure_ascii=False)
Z = json.loads(subprocess.check_output(["node", os.path.join(T, "paragraphen_zitate.js"), Q, gfile]))
keys = sorted({z["key"] for z in Z if z["key"]})
if os.environ.get("PARA_DEBUG"): keys = [k for k in keys if k in os.environ["PARA_DEBUG"].split(",")]
print("Zitate:", len(Z), "mit Gesetz:", sum(1 for z in Z if z["key"]), "Paragraphen:", len(keys), flush=True)

def clean(s):
    s = re.sub(r"[ \t\r\n\u00a0]+", " ", s or "").strip()
    return s

# ---------- RIS ----------
def ris_text_nodes(xml):
    root = ET.fromstring(xml)
    for x in root.iter():
        if isinstance(x.tag, str) and "}" in x.tag: x.tag = x.tag.split("}", 1)[1]
    nd = root.find(".//nutzdaten/abschnitt")
    kids = list(nd); out = []; on = False; titel = ""
    for k in kids:
        if k.tag == "ueberschrift" and k.get("typ") == "titel":
            on = clean("".join(k.itertext())) == "Text"; continue
        if on: out.append(k)
    return out

def islist(tag): return tag == "aufzaehlung" or tag.endswith("liste")
def isskip(tag): return tag in ("gldsym", "symbol", "schlussteil", "schluss") or islist(tag)

def txt(e):
    parts = [e.text or ""]
    for c in e:
        if not isskip(c.tag): parts.append(txt(c))
        parts.append(c.tail or "")
    return "".join(parts)

def plain(e):
    """gesamter Text eines Elements (für die Vollständigkeitsprüfung)"""
    return clean("".join(x for x in e.itertext()))

def ebn(v, d):
    try: return max(0, int(round(float(v))))
    except (TypeError, ValueError): return d

def ris_parse(xml):
    """-> (titel, absaetze) ; absatz = {"n": "1"|"", "b": [[text] | [symbol, text, ebene]]}"""
    absaetze = []; titel = ""
    def cur():
        if not absaetze: absaetze.append({"n": "", "b": []})
        return absaetze[-1]
    def liste(e, ebene):
        for c in e:
            if islist(c.tag): liste(c, ebn(c.get("ebene"), ebene))
            elif c.tag == "listelem":
                sym = c.find("symbol"); s = clean("".join(sym.itertext()) if sym is not None else ""); t = clean(txt(c))
                m = re.match(r"^\((\d+[a-z]?)\)\s*(.*)$", s)
                if m:   # Absatzbeginn steckt im Listensymbol, z. B. "(3) a)"
                    absaetze.append({"n": m.group(1), "b": []}); s = m.group(2)
                cur()["b"].append([s, t, max(1, ebene)])
                for k in c:
                    if islist(k.tag): liste(k, ebn(k.get("ebene"), ebene + 1))
                    elif k.tag in ("schlussteil", "schluss"):
                        tt = clean(txt(k))
                        if tt: cur()["b"].append(["", tt, max(1, ebene)])
            elif c.tag in ("schlussteil", "schluss"):
                tt = clean(txt(c)); lv = ebn(c.get("ebene"), 0)
                if tt: cur()["b"].append(["", tt, lv] if lv > 0 else [tt])
            else:
                tt = plain(c)
                if tt: cur()["b"].append([tt])
    for e in ris_text_nodes(xml):
        if e.tag == "ueberschrift":
            if e.get("typ") == "para": titel = clean("".join(e.itertext())).rstrip(".")
            continue
        if e.tag == "absatz":
            t = clean(txt(e))
            if not t: continue
            m = re.match(r"^\((\d+[a-z]?)\)\s*(.*)$", t)
            if m and e.get("typ") in ("abs", "satz", None) or (m and not absaetze):
                absaetze.append({"n": m.group(1), "b": [[m.group(2)]] if m.group(2) else []})
            else: cur()["b"].append([t])
        elif islist(e.tag): liste(e, ebn(e.get("ebene"), 1))
        elif e.tag == "table":
            for tr in e.iter("tr"):
                cells = [clean("".join(td.itertext())) for td in tr if td.tag in ("td", "th")]
                if any(cells): cur()["b"].append([" | ".join(x for x in cells if x)])
        else:
            t = clean("".join(e.itertext()))
            if t: cur()["b"].append([t])
    # Paragraphzeichen am Anfang entfernen ("§ 879." steckt in gldsym, sonst evtl. im Text)
    for a in absaetze:
        if a["b"] and len(a["b"][0]) == 1:
            a["b"][0][0] = re.sub(r"^(§|Art\.?|Artikel)\s*\d+[a-z]?\.\s*", "", a["b"][0][0])
            m = re.match(r"^\((\d+[a-z]?)\)\s*(.*)$", a["b"][0][0])
            if m and not a["n"]: a["n"] = m.group(1); a["b"][0][0] = m.group(2)
        a["b"] = [b for b in a["b"] if any(x for x in b[:2] if x)]
    return titel, absaetze

def ris_holen(key):
    g, rest = key.split("|"); typ = "Paragraph" if rest.startswith("§") else "Artikel"
    nr = rest.lstrip("§").replace("Art", ""); m = re.match(r"(\d+)([a-z]?)$", nr); num, bu = m.group(1), m.group(2)
    gnr = GESNR.get(g)
    if not gnr: return None, "Gesetz nicht im RIS-Verzeichnis (%s)" % g
    params = {"Applikation": "BrKons", "Gesetzesnummer": gnr, "Abschnitt.Von": num, "Abschnitt.Bis": num, "Abschnitt.Typ": typ,
              "Fassung.FassungVom": A.datum, "DokumenteProSeite": "OneHundred"}
    d = json.loads(get("https://data.bka.gv.at/ris/api/v2.6/Bundesrecht?" + urllib.parse.urlencode(params)))
    refs = d["OgdSearchResult"]["OgdDocumentResults"].get("OgdDocumentReference", [])
    refs = refs if isinstance(refs, list) else [refs]
    hit = None
    for r in refs:
        md = r["Data"]["Metadaten"]; k = md["Bundesrecht"]["BrKons"]
        if k.get("Paragraphnummer", k.get("Artikelnummer")) == num or re.sub(r"[^\da-z]", "", k.get("ArtikelParagraphAnlage", "").split(" ")[-1]) == nr:
            if (k.get("Paragraphbuchstabe") or k.get("Artikelbuchstabe") or "") == bu or k.get("ArtikelParagraphAnlage", "").replace(" ", "").endswith(nr):
                if k.get("Dokumenttyp") in (typ, "Artikel", "Paragraph"): hit = r; break
    if not hit: return None, "im RIS (Fassung vom %s) nicht gefunden: aufgehoben oder umnummeriert?" % A.datum
    md = hit["Data"]["Metadaten"]; k = md["Bundesrecht"]["BrKons"]; doc = md["Technisch"]["ID"]
    urls = hit["Data"]["Dokumentliste"]["ContentReference"]["Urls"]["ContentUrl"]
    xurl = [u["Url"] for u in urls if u["DataType"] == "Xml"][0]
    xml = get(xurl)
    titel, ab = ris_parse(xml)
    soll = len(re.sub(r"\s", "", "".join(plain(e) for e in ris_text_nodes(xml) if not (e.tag == "ueberschrift"))))
    ist = len(re.sub(r"\s", "", "".join("".join(x for x in bl if isinstance(x, str)) for a in ab for bl in a["b"]) + "".join("(%s)" % a["n"] for a in ab if a["n"])))
    if soll and ist < soll - 15 and ist < 0.97 * soll: VOLL.append((key, ist, soll))
    if k.get("Ausserkrafttretensdatum") and k["Ausserkrafttretensdatum"] <= A.datum:
        return None, "außer Kraft seit %s" % k["Ausserkrafttretensdatum"]
    alltext = " ".join(" ".join(x for x in b if isinstance(x, str)) for a in ab for b in a["b"])
    if not alltext.strip(): return None, "kein Text im RIS-Dokument %s" % doc
    if re.match(r"^\(?Anm\.?:? ?(Aufgehoben|aufgehoben)|^(entfällt|Entfällt|aufgehoben)", alltext.strip()) and len(alltext) < 200:
        return None, "aufgehoben: " + alltext.strip()[:120]
    return {"t": titel, "a": ab, "l": "https://www.ris.bka.gv.at/Dokumente/Bundesnormen/%s/%s.html" % (doc, doc),
            "q": "RIS", "f": k.get("Inkrafttretensdatum", "")}, None

# ---------- EUR-Lex ----------
from bs4 import BeautifulSoup
EU_SOUP = {}
def eu_holen(key):
    g, rest = key.split("|"); nr = rest.replace("Art", "")
    celex = EU[g]; url = "https://eur-lex.europa.eu/legal-content/DE/TXT/HTML/?uri=CELEX:" + celex
    if g not in EU_SOUP: EU_SOUP[g] = BeautifulSoup(get(url), "html.parser")
    s = EU_SOUP[g]; art = None
    for p in s.find_all("p", class_=re.compile(r"(oj-)?ti-art$")):
        if clean(p.get_text()) == "Artikel " + nr:
            par = p.parent
            if (par.get("id") or "").replace("art_", "").lstrip("0") == nr: art = par; break
    if art is None: return None, "in EUR-Lex (%s) nicht gefunden" % celex
    sti = art.find("p", class_=re.compile(r"(oj-)?sti-art$")); titel = clean(sti.get_text()) if sti else ""
    if titel.startswith("(ex-"): titel = ""
    ab = []
    def add_block(container, a):
        for el in container.children:
            if getattr(el, "name", None) == "p" and re.search(r"normal", " ".join(el.get("class", []))):
                t = clean(el.get_text())
                m = re.match(r"^\((\d+)\)\s*(.*)$", t) or re.match(r"^(\d+)\.\s+(.*)$", t)
                if m and not a["b"] and not a["n"]: a["n"] = m.group(1); t = m.group(2)
                if t: a["b"].append([t])
            elif getattr(el, "name", None) == "table":
                for tr in el.find_all("tr"):
                    tds = tr.find_all("td", recursive=False)
                    if len(tds) >= 2: a["b"].append([clean(tds[0].get_text()), clean(" ".join(td.get_text(" ") for td in tds[1:])), 1])
            elif getattr(el, "name", None) == "div" and not re.search(r"title", " ".join(el.get("class", []))):
                add_block(el, a)
    divs = [d for d in art.find_all("div", recursive=False) if re.match(r"^\d{3}\.\d{3}$|^\d+\.\d{3}$", d.get("id", ""))]
    if divs:
        for d in divs:
            a = {"n": "", "b": []}; add_block(d, a); ab.append(a)
    else:
        a = {"n": "", "b": []}; add_block(art, a)
        if a["n"]: ab.append(a)
        else:   # nicht nummerierte Unterabsätze: in österreichischen Zitaten als "Abs 1", "Abs 2" … gezählt
            for bl in a["b"]:
                if len(bl) == 1 or not ab: ab.append({"n": str(len(ab) + 1), "u": 1, "b": []})
                ab[-1]["b"].append(bl)
            if len(ab) == 1: ab[0]["n"] = ""; ab[0].pop("u", None)
    link = "https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX:" + celex + ("#art_" + nr if celex.startswith("3") else "")
    return {"t": titel, "a": ab, "l": link, "q": "EUR-Lex", "f": ""}, None

def holen(key):
    try:
        return key, (eu_holen(key) if key.split("|")[0] in EU else ris_holen(key))
    except Exception as e:
        if os.environ.get("PARA_DEBUG"): import traceback; traceback.print_exc()
        return key, (None, "Abruf fehlgeschlagen: %s" % e)

VOLL = []
res = {}
with ThreadPoolExecutor(3) as ex:
    for i, (k, r) in enumerate(ex.map(holen, [k for k in keys if k.split("|")[0] not in EU])):
        res[k] = r
        if i % 50 == 0: print(i, k, flush=True)
for k in keys:
    if k.split("|")[0] in EU: res[k] = holen(k)[1]

# ---------- Prüfen und schreiben ----------
fehler = []
P = {}
for k in keys:
    d, err = res[k]
    if err: fehler.append((k, err)); continue
    P[k] = d
def zitat_fehler(z):
    d = P.get(z["key"])
    if not d: return None
    ns = [a["n"] for a in d["a"]]
    miss = [x for x in z["abs"] if x not in ns]
    return ("Abs %s nicht vorhanden (vorhanden: %s)" % (", ".join(miss), ", ".join(n for n in ns if n) or "keine Absätze")) if miss else None
stand = datetime.date.fromisoformat(A.datum).strftime("%d.%m.%Y")
gout = {}
for ab in sorted({k.split("|")[0] for k in P}):
    gout[ab] = {"name": G[ab]["name"], "quelle": "EUR-Lex" if ab in EU else "RIS"}
data = {"stand": stand, "hinweis": "Wortlaut aus RIS (Bundesrecht konsolidiert) bzw. EUR-Lex, abgerufen am " + stand + ". Maßgeblich ist der Text im RIS bzw. EUR-Lex.",
        "gesetze": gout, "formen": {ab: G[ab]["formen"] for ab in G}, "p": P}
js = "/* Paragraphen-Wortlaut fuer das Popup. Erzeugt mit tools/paragraphen_holen.py am " + stand + ". Nur Daten, kein Netzwerk. */\nwindow.PARAGRAPHEN = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(os.path.join(Q, "paragraphen_daten.js"), "w", encoding="utf-8").write(js)
print("paragraphen_daten.js:", len(js.encode()), "Bytes,", len(P), "Paragraphen,", len(fehler), "Fehler", flush=True)

# Fehlerliste
lines = ["# Paragraphen-Popup: Fehlerliste", "", "Stand: %s (Abruf RIS/EUR-Lex, Fassung vom %s). Erzeugt mit tools/paragraphen_holen.py." % (stand, stand), ""]
byk = {}
for z in Z:
    if z["key"]: byk.setdefault(z["key"], []).append(z)
lines += ["## 1. Paragraph nicht abrufbar (aufgehoben, umnummeriert oder Abruf fehlgeschlagen) – kein Link", "", "| Fall-ID | Zitat | Problem |", "|---|---|---|"]
n1 = 0
for k, err in fehler:
    for z in byk[k]:
        n1 += 1; lines.append("| %s | %s | %s: %s |" % (z["fall"], z["zitat"].replace("|", "/") + " " + k.split("|")[0], k.replace("|", " "), err))
lines += ["", "## 2. Zitierter Absatz fehlt im aktuellen Wortlaut (umnummeriert?) – Link bleibt, Paragraph wird ganz gezeigt", "", "| Fall-ID | Zitat | Problem |", "|---|---|---|"]
n2 = 0
for z in Z:
    if z["key"] and (e := zitat_fehler(z)):
        n2 += 1; lines.append("| %s | %s | %s |" % (z["fall"], z["zitat"] + " " + z["gesetz"], e))
lines += ["", "## 3. Gesetz nicht eindeutig (kein Gesetz direkt beim Zitat) – kein Link", "", "| Fall-ID | Zitat | Problem |", "|---|---|---|"]
n3 = 0
for z in Z:
    if not z["key"]:
        n3 += 1; lines.append("| %s | %s | Gesetz nicht direkt genannt: „…%s…“ |" % (z["fall"], z["zitat"], z["kontext"].replace("|", "/")))
lines += ["", "## 4. Technische Prüfung: Wortlaut möglicherweise unvollständig übernommen", "", "| Paragraph | Zeichen übernommen | Zeichen im RIS |", "|---|---|---|"]
lines += ["| %s | %d | %d |" % (k.replace("|", " "), i, s) for k, i, s in VOLL] or ["| – | – | – |"]
lines[3:3] = ["Zusammenfassung: %d Zitate nicht abrufbar, %d Zitate mit fehlendem Absatz, %d Zitate ohne eindeutiges Gesetz." % (n1, n2, n3), ""]
os.makedirs(os.path.dirname(A.fehler), exist_ok=True)
open(A.fehler, "w", encoding="utf-8").write("\n".join(lines) + "\n")
print("Fehlerliste:", A.fehler, n1, n2, n3)
json.dump({"zitate": len(Z), "verlinkt": sum(1 for z in Z if z["key"] in P), "nicht_verlinkt": sum(1 for z in Z if z["key"] not in P)}, sys.stdout); print()
