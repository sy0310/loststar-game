#!/usr/bin/env python3
"""Read-only cross-generation audit of the exact archived game packages."""
import argparse, hashlib, json, re, zipfile, difflib
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
CG=ROOT/"crazygames"
HANDOFF=HERE.parent/"handoff"
PACKS={
"signed346":(CG/"quality-rc346-fu04/packages/lostship-v070-rc3.4.6-b.zip","7e2832d0df44b537e6741ac89714118044d53f4b17373a8e6970128785db14b7"),
"candidate348":(CG/"quality-rc348-global/packages/lostship-v070-rc3.4.8.zip","8319ce6af3c368cbbe383f4ffd63c1226b3863bc91502be82fde172bfac345c4"),
"candidate349":(CG/"quality-rc349-finish/packages/lostship-v070-rc3.4.9.zip","ab31cbc5ce239b4647cad03601f99054f86eb828bf35f935ebf90997951c2993"),
"rc361":(CG/"quality-rc361-finish/packages/lostship-v070-rc3.6.1.zip","a204c05bd189ce4268c42c8394339aaa8abed1a7ec2892268477debff74a6e6c"),
"rc362":(CG/"quality-rc362-launch/packages/lostship-v070-rc3.6.2.zip","338847dfbc319e1c09aa194fe2c74fd1c450db507ac164a19425c26728a8e5f3"),
"r52-cn":(HANDOFF/"packages/lostship-taptap-r5.2-cn.zip","3c9f861ed6f56ace1f5a17902cddb806421aca585cbbd9a28e84ba0f3893957b"),
"r52-en":(HANDOFF/"packages/lostship-taptap-r5.2-en.zip","d40c62766ebdb1b3a50d0c8e186a50ad6c211f27adab4be3a2a2995d5fab153e")}
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p,expected):
 data=p.read_bytes()
 assert sha(data)==expected,(str(p),sha(data),expected)
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  names=[n for n in z.namelist() if not n.endswith("/")]
  assert len(names)==len(set(names))
  roots=[n[:-len("index.html")] for n in names if n.endswith("index.html") and n[:-len("index.html")]+"src/game.js" in names]
  assert len(roots)==1,roots
  prefix=roots[0]
  return {n[len(prefix):]:z.read(n) for n in names if n.startswith(prefix)}
def config(f):
 return json.loads(re.search(r"window\.SurvivorBuild\s*=\s*(\{.+?\});",f["index.html"].decode()).group(1))
def main():
 ap=argparse.ArgumentParser();ap.add_argument("--out",type=Path,required=True);ap.add_argument("--site",type=Path);a=ap.parse_args()
 a.out.mkdir(parents=True,exist_ok=True)
 reg=json.loads((CG/"quality-rc349-finish/asset-registry.json").read_text())
 packs={k:load(*v) for k,v in PACKS.items()}
 configs={k:config(v) for k,v in packs.items()}
 expected={**reg["immediateBase"]["files"],**{n:v["after"] for n,v in reg["rc349Candidate"]["changes"].items()}}
 results={"releaseStatus":"BLOCKED_PENDING_CREATOR_VFX_REVIEW","packs":{k:{"sha256":PACKS[k][1],"count":len(v),"version":configs[k]["version"]} for k,v in packs.items()},"weapons":[],"transitions":[]}
 for w in reg["weapons"]:
  row={k:w.get(k) for k in ("id","weaponNumber","name","runVersion","signoffCommit","signedDirection")}
  row["files"]={}
  for kind in ("icons","battleArt","visualModules","preview"):
   entries=w.get(kind,[])
   if isinstance(entries,dict):entries=[entries]
   row["files"][kind]=[{"path":x["path"],"catalogId":x.get("catalogId"),"signed":reg["parentFiles"].get(x["path"]),"rc349":expected.get(x["path"]),"actual":{k:sha(f[x["path"]]) if x["path"] in f else None for k,f in packs.items()}} for x in entries if x.get("path")]
  results["weapons"].append(row)
 def diff(a,b):
  keys=sorted(set(a)|set(b))
  return {"added":[k for k in keys if k not in a],"removed":[k for k in keys if k not in b],"changed":[k for k in keys if k in a and k in b and a[k]!=b[k]]}
 for left,right in zip(packs,list(packs)[1:]):
  fa,fb=packs[left],packs[right];d=diff(fa,fb)
  d.update({"from":left,"to":right,"buildFlagsChanged":{k:[configs[left].get(k),configs[right].get(k)] for k in sorted(set(configs[left])|set(configs[right])) if configs[left].get(k)!=configs[right].get(k)}})
  results["transitions"].append(d)
  lines=[]
  for n in sorted(set(d["changed"])&{x for x in fa if x.startswith("src/") and x.endswith(".js")}):
   try:
    lines.extend(difflib.unified_diff(fa[n].decode().splitlines(True),fb[n].decode().splitlines(True),fromfile=left+"/"+n,tofile=right+"/"+n,n=4))
   except UnicodeError:pass
  (a.out/(left+"--"+right+".diff")).write_text("".join(lines))
 for k,f in packs.items():
  s=f["src/game.js"].decode().splitlines()
  results["packs"][k]["renderGates"]=[{"line":i+1,"text":l.strip()} for i,l in enumerate(s) if re.search(r"const cgDesktop|function cgDrawFeedback|cgArrivalWorld!==g|if \(!cgDesktop\(\)|const desktopLayout|VH = desktopLayout|VW = desktopLayout",l)]
  if a.site:
   folder=a.site/k;folder.mkdir(parents=True,exist_ok=True)
   for n,b in f.items():
    p=Path(n);assert not p.is_absolute() and ".." not in p.parts
    dest=folder/p;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
 (a.out/"audit.json").write_text(json.dumps(results,ensure_ascii=False,indent=2)+"\n")
 for channel in ("r52-cn","r52-en"):
  summary={}
  for group in ("icons","battleArt","visualModules","preview"):
   files={x["path"]:x for w in results["weapons"] for x in w["files"][group]}
   summary[group]={"total":len(files),"same":sum(x["actual"][channel]==x["rc349"] and x["rc349"] is not None for x in files.values()),"missing":[p for p,x in files.items() if x["actual"][channel] is None],"changed":[p for p,x in files.items() if x["actual"][channel] is not None and x["actual"][channel]!=x["rc349"]]}
  print(channel,json.dumps(summary,ensure_ascii=False))
 print("Static audit complete; visual gate is NOT passed.")
if __name__=="__main__":main()
