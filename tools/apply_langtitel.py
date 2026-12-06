#!/usr/bin/env python3
"""apply_langtitel.py <quest-dir>: ergaenzt volle Gesetzesnamen in kurzfaelle.js, muster.js, fall*.js, baustein_21.js, recht_fall*.json, glossar.js.
Zaehlt geaenderte Texte. Idempotent."""
import json, re, sys, glob, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from langtitel import expand, expand_list, RX, LANG
Q = sys.argv[1].rstrip("/") + "/"
stat = {}
def cnt(k, n=1): stat[k] = stat.get(k, 0) + n
LOG = []
def ex(t, k):
    new = expand(t, LOG)
    if new != t: cnt(k)
    return new
def exl(lst, k):
    new = expand_list(lst)
    if new != lst: cnt(k, sum(1 for a, b in zip(lst, new) if a != b))
    return new
def kurz(f, k):
    f["einleitung"] = ex(f["einleitung"], k)
    f["abschluss"] = ex(f["abschluss"], k)
    for s in f["schritte"]:
        s["text"] = ex(s["text"], k)
        if s.get("zusatz"): s["zusatz"] = ex(s["zusatz"], k)
        for o in s["optionen"]: o["feedback"] = ex(o["feedback"], k)
    if isinstance(f.get("quellen"), list): f["quellen"] = exl(f["quellen"], k + "_quellen")
def split_js(path, marker):
    t = open(path, encoding="utf-8").read(); i = t.index(marker) + len(marker)
    return t[:i], json.loads(t[i:].rstrip().rstrip(";")), t
for fn, mk, k in (("kurzfaelle.js", "window.KURZFAELLE = ", "kurzfaelle"), ("muster.js", "window.MUSTERFAELLE = ", "muster")):
    head, data, old = split_js(Q + fn, mk)
    for f in data: kurz(f, k)
    out = head + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    if fn == "muster.js": assert old.rstrip().endswith(";")
    open(Q + fn, "w", encoding="utf-8").write(out)
# Altfaelle
SKIP = ("optionen[]/text", "id", "klasse", "titel", "fach", "bild", "bild_beschreibung", "bild_alt", "typ", "kennung", "bezug_fall")
LISTS = ("quellen", "hauptnormen")
def walk(o, path, k):
    if isinstance(o, dict):
        for key in list(o):
            p = path + "/" + key if path else key
            v = o[key]
            if any(p.endswith(s) for s in SKIP) and not isinstance(v, (dict, list)): continue
            if key in LISTS and isinstance(v, list): o[key] = exl(v, k + "_liste")
            elif isinstance(v, str): o[key] = ex(v, k)
            else: walk(v, p, k)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            if isinstance(v, str): o[i] = ex(v, k)
            else: walk(v, path + "[]", k)
for p in sorted(glob.glob(Q + "fall*.js")) + [Q + "baustein_21.js"]:
    t = open(p, encoding="utf-8").read(); a = t.index("= {") + 2; b = t.index("\n};", a) + 2
    o = json.loads(t[a:b]); walk(o, "", "alt")
    ind = len(re.match(r"\{\n( +)", t[a:]).group(1))
    t2 = t[:a] + json.dumps(o, ensure_ascii=False, indent=ind) + t[b:]
    open(p, "w", encoding="utf-8").write(t2)
for p in sorted(glob.glob(Q + "recht_fall*.json")) + [Q + "baustein_21.json"]:
    raw = open(p, encoding="utf-8").read(); ind = len(re.match(r"\{\n( +)", raw).group(1))
    o = json.loads(raw); walk(o, "", "altjson")
    open(p, "w", encoding="utf-8").write(json.dumps(o, ensure_ascii=False, indent=ind) + ("\n" if raw.endswith("\n") else ""))
# Glossar
t = open(Q + "glossar.js", encoding="utf-8").read(); i = t.index("[")
G = json.loads(t[i:t.rindex("]") + 1])
FIX = {  # Eintraege, in denen die Abkuerzung im Text nicht steht
 "AngG": ("Das Angestelltengesetz gilt", "Das Angestelltengesetz (AngG) gilt"),
 "EheG": ("Das Ehegesetz regelt", "Das Ehegesetz (EheG) regelt"),
 "ÄrzteG": ("Das Ärztegesetz enthält", "Das Ärztegesetz (ÄrzteG) enthält"),
 "PersFrG": ("Dieses Verfassungsgesetz schützt", "Das Bundesverfassungsgesetz über den Schutz der persönlichen Freiheit (PersFrG) schützt"),
 "DSG": ("Das Datenschutzgesetz (DSG) ist das österreichische Datenschutzgesetz. Es ergänzt", "Das österreichische Datenschutzgesetz (DSG) ergänzt"),
}
for e in G:
    e["erklaerung"] = ex(e["erklaerung"], "glossar")
    if e["begriff"] in FIX and FIX[e["begriff"]][0] in e["erklaerung"]:
        e["erklaerung"] = e["erklaerung"].replace(*FIX[e["begriff"]]); cnt("glossar_manuell")
    elif e["begriff"] == "DSG" and "Datenschutzgesetz (DSG) ist das österreichische" in e["erklaerung"]:
        pass
open(Q + "glossar.js", "w", encoding="utf-8").write(t[:i] + json.dumps(G, ensure_ascii=False, indent=1) + ";\n" if t.rstrip().endswith(";") else t[:i] + json.dumps(G, ensure_ascii=False, indent=1) + "\n")
print(stat)
json.dump(LOG, open("/tmp/langtitel_log.json", "w"), ensure_ascii=False)
