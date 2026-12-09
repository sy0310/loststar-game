#!/usr/bin/env python3
"""Create R3 from the verified R2 game; retain every original media/code byte."""
import argparse, hashlib, json, re, subprocess, sys, tempfile, zipfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE="0.7.0-rc3.6.2-taptap.4-portrait-r2"
VERSION=BASE.removesuffix("-r2")+"-r3.1"
CSS="src/taptap-portrait-r3.css"
PINNED={
 "src/game.js":"0de76e6aa4a306ea4b66293b376bd93d5fe16765e5b7de4b30ae92521c1ab425",
 "src/rc3-ui.js":"ff2788585732350ca4f4eb8489265f941bf24e8668df69e97cb63314e777c01b",
 "src/taptap-mobile.js":"054614662729595a80a9e86f8b817895bc9145fcd4ba933dbf8ca63ea65bdea1"
}
def sha(data): return hashlib.sha256(data).hexdigest()
def digest(v): return v.get("sha256") if isinstance(v,dict) else v if isinstance(v,str) and re.fullmatch("[0-9a-f]{64}",v) else None
def read(path):
 with zipfile.ZipFile(path) as z:
  names=[n for n in z.namelist() if not n.endswith("/")]
  assert len(names)==len(set(names)) and all(not n.startswith("/") and ".." not in Path(n).parts for n in names)
  assert z.testzip() is None
  return {n:z.read(n) for n in names}
def validate(files,manifest):
 for n,v in manifest.get("files",{}).items():
  expected=digest(v)
  if expected and n!="round5-manifest.json":
   assert n in files and sha(files[n])==expected, n
 for n,expected in PINNED.items(): assert sha(files[n])==expected,n
def main():
 p=argparse.ArgumentParser()
 p.add_argument("--r2",type=Path,help="optional R2 package; manifest and protected files verified")
 p.add_argument("--out",type=Path,default=HERE/"lostship-taptap-portrait-r3.zip")
 a=p.parse_args()
 with tempfile.TemporaryDirectory() as tmp:
  r2=a.r2 or Path(tmp)/"r2.zip"
  if not a.r2: subprocess.run([sys.executable,str(HERE.parent/"portrait-r2/build.py"),"--out",str(r2)],check=True)
  original=read(r2)
  baseline_sha=sha(r2.read_bytes())
 files=dict(original)
 m=json.loads(files["round5-manifest.json"])
 assert m["version"]==BASE and "src/taptap-portrait-r2.css" in files and CSS not in files
 validate(files,m)
 html=files["index.html"].decode("utf-8")
 assert html.count("</head>")==1 and BASE in html and 'src/taptap-portrait-r2.css' in html
 files["index.html"]=html.replace(BASE,VERSION).replace("</head>",'  <link rel="stylesheet" href="./'+CSS+'">\n  </head>',1).encode()
 files[CSS]=(HERE/"taptap-portrait-r3.css").read_bytes()
 m["version"]=VERSION
 m["portraitReview"]={**m.get("portraitReview",{}),"previous":BASE,"official":False,"scope":"portrait CSS only","r2PackageSha256":baseline_sha}
 for n in ("index.html",CSS):
  v=m["files"].get(n)
  if isinstance(v,dict):
   m["files"][n]={**v,"sha256":sha(files[n])}
   if "size" in v: m["files"][n]["size"]=len(files[n])
  else: m["files"][n]=sha(files[n])
 validate(files,m)
 files["round5-manifest.json"]=(json.dumps(m,ensure_ascii=False,indent=2)+"\n").encode()
 changed=sorted(n for n in files if original.get(n)!=files[n])
 assert changed==sorted(["index.html","round5-manifest.json",CSS]),changed
 assert all(files[n]==v for n,v in original.items() if n not in changed)
 a.out.parent.mkdir(parents=True,exist_ok=True)
 with zipfile.ZipFile(a.out,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for n,v in sorted(files.items()):
   info=zipfile.ZipInfo(n,date_time=(2026,12,9,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16;z.writestr(info,v)
 assert read(a.out)==files
 report={"version":VERSION,"baselineSha256":baseline_sha,"packageSha256":sha(a.out.read_bytes()),"files":len(files),"changed":changed,"unchanged":len(original)-2,"protected":PINNED,"officialRelease":False,"browserTests":"NOT RUN by build.py"}
 a.out.with_suffix(".json").write_text(json.dumps(report,indent=2)+"\n")
 print(json.dumps(report,indent=2))
if __name__=="__main__": main()
