#!/usr/bin/env python3
"""Spielt Recht-Quest v11 (mehrstufige Faelle) in quest/kurzfaelle.js ein. Lokal, kein Push.
Aufruf: v11_einspielen.py <v11.json> <repo-oder-worktree> [--kapitel 1,2,3] [--md5 <erwartet>]
- Ohne --kapitel: alle Kapitel. Mit --kapitel: nur diese Kapitel werden auf v11 umgestellt, der Rest bleibt wie in kurzfaelle.js.
- Kapitelbilder (bilder/kapitel_NN.webp), KURZ_THEMEN und vorhandene Fallbilder bleiben unveraendert (nichts wird ueberschrieben).
- Whitelist: lehrer_hinweis, quelle_alt und alle unbekannten Felder werden NICHT uebernommen.
- bild_beschreibung -> bild_alt (Schritt); Schrittbild nur, wenn quest/bilder/faelle/<id>_s<n>.webp existiert.
- Fall-ID, stufe und XP bleiben wie bisher (localStorage-kompatibel)."""
import json, re, sys, os, argparse, hashlib
XP = {1: 10, 2: 15, 3: 20}
ap = argparse.ArgumentParser(); ap.add_argument("json"); ap.add_argument("repo")
ap.add_argument("--kapitel", default=""); ap.add_argument("--md5", default="")
a = ap.parse_args()
if a.md5:
    assert hashlib.md5(open(a.json, "rb").read()).hexdigest() == a.md5, "md5 passt nicht"
quest = os.path.join(a.repo, "quest")
d = json.load(open(a.json, encoding="utf-8"))
kap = {int(x) for x in a.kapitel.split(",") if x.strip()}
path = os.path.join(quest, "kurzfaelle.js")
txt = open(path, encoding="utf-8").read()
i = txt.index("window.KURZFAELLE = ")
head = txt[:i]
alt = json.loads(txt[i + 20:].rstrip().rstrip(";"))
old = {f["id"]: f for f in alt}
fdir = os.path.join(quest, "bilder", "faelle")
out = []; nstep = 0; ncase = 0; fehlt = []
for f in d["faelle"]:
    if kap and f["thema_nr"] not in kap:
        out.append(old[f["id"]]); continue
    o = old.get(f["id"], {})
    q = f["quellen"] if isinstance(f["quellen"], list) else [x.strip() for x in re.split(r";\s*", f["quellen"]) if x.strip()]
    steps = []
    for n, s in enumerate(f["schritte"], 1):
        richtig = [x for x in s["optionen"] if x["richtig"]]
        assert len(s["optionen"]) == 3 and len(richtig) == 1, (f["id"], n)
        st = {"text": s["text"]}
        if s.get("zusatz"): st["zusatz"] = s["zusatz"]
        st["optionen"] = [{"text": x["text"], "richtig": x["richtig"], "feedback": x["feedback"]} for x in s["optionen"]]
        if len(f["schritte"]) > 1:
            if os.path.exists(os.path.join(fdir, "%s_s%d.webp" % (f["id"], n))):
                st["bild"] = "bilder/faelle/%s_s%d.webp" % (f["id"], n)
                if s.get("bild_beschreibung"): st["bild_alt"] = s["bild_beschreibung"].strip()
            else:
                fehlt.append("%s_s%d" % (f["id"], n))
        steps.append(st)
    last = [x for x in f["schritte"][-1]["optionen"] if x["richtig"]][0]
    rec = {"id": f["id"], "typ": "kurzfall", "fach": "Recht", "klasse": f["thema"], "thema_nr": f["thema_nr"],
           "kennung": f["kennung"], "stufe": f["stufe"], "titel": f["titel"], "einleitung": f["einleitung"],
           "figur": {"name": "Justizia", "rolle": "Rechtsberatung", "emoji": "⚖️", "farbe": "#2f4f7f"},
           "quellen": q, "schritte": steps, "belohnung": {"xp": XP[f["stufe"]]}, "abschluss": last["feedback"]}
    if o.get("bild"):   # altes Fallbild bleibt als Fallback (Schritt -> Fall -> altes Bild -> Kapitel)
        rec["bild"] = o["bild"]
        if o.get("bild_alt"): rec["bild_alt"] = o["bild_alt"]
    elif len(f["schritte"]) == 1 and os.path.exists(os.path.join(fdir, "%s.webp" % f["id"])):   # Zusatzbild fuer unveraenderte Kurzfaelle
        rec["bild"] = "bilder/faelle/%s.webp" % f["id"]
        _alt = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "zusatzbilder_alt.json")))
        rec["bild_alt"] = (f["schritte"][0].get("bild_beschreibung") or _alt.get(f["id"], "")).strip()
        if not rec["bild_alt"]: del rec["bild_alt"]
    if rec.get("bild") and not rec.get("bild_alt"):
        _a = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "zusatzbilder_alt.json"))).get(f["id"])
        if _a: rec["bild_alt"] = _a
    assert rec["belohnung"]["xp"] == o.get("belohnung", {}).get("xp", rec["belohnung"]["xp"]), f["id"]
    out.append(rec); ncase += 1; nstep += len(steps)
js = head + "window.KURZFAELLE = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
for k in ("lehrer_hinweis", "quelle_alt", "nicht belegt"):
    assert k not in js, k
open(path, "w", encoding="utf-8").write(js)
print("OK: %d Faelle gesamt, %d umgestellt (%d Schritte), Schrittbilder fehlen: %d" % (len(out), ncase, nstep, len(fehlt)))
open("/tmp/v11_fehlt.txt", "w").write("\n".join(fehlt))
