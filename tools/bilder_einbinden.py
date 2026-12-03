import json,os,glob,shutil,sys
Q=sys.argv[1].rstrip("/")+"/quest/"
M=json.load(open("/workspace/recht_quest/bilder_audit/_manifest.json"))
SRC="/workspace/recht_quest/bilder_neu/faelle/"
have={os.path.basename(p)[:-5] for p in glob.glob(SRC+"*.webp")}
D={x["name"]:x["desc"] for x in M}
kap=set(sys.argv[2].split(","))
K={x["id"] for x in M if x["typ"]=="kurzfall" and x["kap"] in kap}
lines=open(Q+"kurzfaelle.js",encoding="utf-8").read().split("\n")
i=[k for k,l in enumerate(lines) if l.startswith("window.KURZFAELLE")][0]
pre,arr=lines[i].split(" = ",1)
data=json.loads(arr.rstrip(";"))
n=0
for c in data:
    if c["id"] in K and c["id"] in have:
        shutil.copy(SRC+c["id"]+".webp",Q+"bilder/faelle/"+c["id"]+".webp")
        c["bild"]="bilder/faelle/%s.webp"%c["id"]; c["bild_alt"]=D[c["id"]]; n+=1
lines[i]=pre+" = "+json.dumps(data,ensure_ascii=False,separators=(",",":"))+";"
open(Q+"kurzfaelle.js","w",encoding="utf-8").write("\n".join(lines))
print("wired",n,"of",len(K))
