import json, re, sys
sys.path.insert(0, '.')
from langtitel import expand, expand_list
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src, encoding="utf-8")); n = 0
for f in d["faelle"]:
    f["einleitung"] = expand(f["einleitung"])
    for s in f["schritte"]:
        s["text"] = expand(s["text"])
        if s.get("zusatz"): s["zusatz"] = expand(s["zusatz"])
        for o in s["optionen"]: o["feedback"] = expand(o["feedback"])
    if isinstance(f["quellen"], str):
        f["quellen"] = "; ".join(expand_list([x for x in re.split(r";\s*", f["quellen"]) if x.strip()]))
    else: f["quellen"] = expand_list(f["quellen"])
open(dst, "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
