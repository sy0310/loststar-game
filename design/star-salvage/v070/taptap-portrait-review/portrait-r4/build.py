#!/usr/bin/env python3
"""Build a separate real-game review package; every original asset and game JS unchanged."""
import argparse, hashlib, json, subprocess, sys, tempfile, zipfile, re
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE="0.7.0-rc3.6.2-taptap.4-portrait-r3.1"
VERSION="0.7.0-rc3.6.2-taptap.4-portrait-r4.1-review"
CSS="src/taptap-portrait-r4.css"
JS="src/taptap-portrait-r4.js"
def sha(x):return hashlib.sha256(x).hexdigest()
def read(p):
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  return {n:z.read(n) for n in z.namelist() if not n.endswith("/")}
def digest(v):return v.get("sha256") if isinstance(v,dict) else v if isinstance(v,str) and re.fullmatch("[0-9a-f]{64}",v) else None
def main():
 p=argparse.ArgumentParser();p.add_argument("--r31",type=Path);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
 with tempfile.TemporaryDirectory() as tmp:
  r=a.r31 or Path(tmp)/"r31.zip"
  if not a.r31: subprocess.run([sys.executable,str(HERE.parent/"portrait-r3/build.py"),"--out",str(r)],check=True)
  base=read(r);base_sha=sha(r.read_bytes())
 m=json.loads(base["round5-manifest.json"]);assert m["version"]==BASE
 for n,v in m["files"].items():
  expected=digest(v)
  if expected and n!="round5-manifest.json":assert n in base and sha(base[n])==expected,n
 f=dict(base);h=f["index.html"].decode()
 assert h.count("</head>")==1 and h.count("</body>")==1
 h=h.replace("</head>",'  <link rel="stylesheet" href="./'+CSS+'">\n  </head>',1)
 needle='<header class="tap-home-heading">'
 assert h.count(needle)==1
 h=h.replace(needle,'<div class="r4-home-art" aria-hidden="true"><img src="./assets/a01/hangar@2x.png" alt=""></div>'+needle,1)
 needle='<section class="rc3-pause-actions rc3-pane">'
 assert h.count(needle)==1
 h=h.replace(needle,'<details class="r4-expander" id="r4Settings" open><summary data-i18n-skip><span class="r2-zh" lang="zh-CN">声音与显示</span><span class="r2-en" lang="en">Audio &amp; display</span></summary>'+needle,1)
 needle='</section></div>\n</div><footer class="rc31-actions"><button class="primary" id="resumeBtn">'
 assert h.count(needle)==1
 h=h.replace(needle,'</section></details></div>\n</div><footer class="rc31-actions"><button class="primary" id="resumeBtn">',1)
 start=h.index('</div><footer class="rc31-actions"><div class="r3-action-row">',h.index('id="results"'))
 end=h.index('</div></footer>',start)+len('</div></footer>')
 new='''</div><footer class="rc31-actions"><div class="actions"><button id="retryBtn" class="primary">再挑战一次</button><button id="menuBtn" class="darkbtn">返回开始页</button></div><details class="r4-expander" id="r4ResultMore" open><summary data-i18n-skip><span class="r2-zh" lang="zh-CN">更多</span><span class="r2-en" lang="en">More</span></summary><div class="r4-result-links"><button id="resultDockBtn" class="secondary">工程与起始武装</button><button id="r3ResultArchive" class="secondary"><span data-i18n-skip><span class="r2-zh" lang="zh-CN">武装图鉴</span><span class="r2-en" lang="en">Weapon archive</span></button><button id="r5ResultRecords" class="secondary"><span data-i18n-skip><span class="r2-zh" lang="zh-CN">航行纪录</span><span class="r2-en" lang="en">Voyage records</span></button></div></details></footer>'''
 h=h[:start]+new+h[end:]
 old_ids=re.findall(r'\bid="([^"]+)"',base["index.html"].decode());new_ids=re.findall(r'\bid="([^"]+)"',h)
 assert set(old_ids).issubset(set(new_ids)) and len(new_ids)==len(set(new_ids))
 h=h.replace(BASE,VERSION).replace("</body>",'<script src="./'+JS+'"></script>\n</body>',1)
 f["index.html"]=h.encode();f[CSS]=(HERE/Path(CSS).name).read_bytes();f[JS]=(HERE/Path(JS).name).read_bytes()
 m["version"]=VERSION;m["portraitReview"]={**m.get("portraitReview",{}),"previous":BASE,"official":False,"scope":"presentation-only CSS and two disclosure groups","r31PackageSha256":base_sha}
 for n in ("index.html",CSS,JS):
  v=m["files"].get(n)
  if isinstance(v,dict):
   m["files"][n]={**v,"sha256":sha(f[n])}
   if "size" in v:m["files"][n]["size"]=len(f[n])
  else:m["files"][n]=sha(f[n])
 f["round5-manifest.json"]=(json.dumps(m,ensure_ascii=False,indent=2)+"\n").encode()
 changed=sorted(n for n in f if f[n]!=base.get(n))
 assert changed==sorted(["index.html","round5-manifest.json",CSS,JS])
 assets=[n for n in base if n.startswith("assets/")]
 assert all(f[n]==base[n] for n in assets)
 assert all(f[n]==base[n] for n in base if n.startswith("src/"))
 a.out.parent.mkdir(parents=True,exist_ok=True)
 with zipfile.ZipFile(a.out,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for n,v in sorted(f.items()):
   info=zipfile.ZipInfo(n,date_time=(2026,12,10,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16;z.writestr(info,v)
 assert read(a.out)==f
 report={"version":VERSION,"parent":BASE,"parentSha256":base_sha,"packageSha256":sha(a.out.read_bytes()),"changed":changed,"unchanged":len(base)-2,"assetCount":len(assets),"assetsByteIdentical":True,"existingSrcByteIdentical":True,"weaponIconScope":json.loads(re.search(r'window.SurvivorBuild = (\{.+?\});',h).group(1))["iconScope"],"officialRelease":False}
 a.out.with_suffix(".json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n");print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
