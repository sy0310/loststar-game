#!/usr/bin/env python3
"""R5 two fixed-locale review packages. No changes to the released packages."""
import argparse, colorsys, hashlib, io, json, re, subprocess, sys, tempfile, zipfile
from pathlib import Path
from PIL import Image
HERE=Path(__file__).resolve().parent
BASE="0.7.0-rc3.6.2-taptap.4-portrait-r4.1-review"
HERO_SHA="61ddc43d90402c5556778aa5813efb664a8e6dc3a6bb5a736128871b57abddc6"
PAINTS={"violet":(0,"星海原型","Star prototype"),"blue":(-.18,"深空巡行","Deep-space patrol"),"red":(.22,"危域警戒","Hazard watch"),"teal":(-.34,"先驱遗装","Pioneer")}
LAYERS={"player":"assets/a01/v03-hull@2x.png","r2_hull_armor":"assets/round2-combat/r2_hull_armor@2x.png"}
ICONS={
 "dock":'<path d="M12 2 4 17l5-2 3 6 3-6 5 2L12 2Z"/><path d="M12 5v7"/>',
 "paint":'<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1.2-3.6 1.4 1.4 0 0 1 .8-2.5h2A3 3 0 0 0 21 12a9 9 0 0 0-9-9Z"/><circle cx="7.5" cy="11" r=".8"/><circle cx="11" cy="7" r=".8"/><circle cx="16" cy="8" r=".8"/>',
 "archive":'<path d="M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3V4Z"/><path d="M12 6v15M6 9h3m-3 4h3m6-4h3m-3 4h3"/>',
 "records":'<path d="M3 20h18M6 17V9h3v8m3 0V4h3v13m3 0v-5h3v5"/>'}
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  names=[n for n in z.namelist() if not n.endswith("/")]
  assert len(names)==len(set(names))
  return {n:z.read(n) for n in names}
def digest(v):return v.get("sha256") if isinstance(v,dict) else v if isinstance(v,str) and re.fullmatch("[0-9a-f]{64}",v) else None
def once(s,a,b):
 assert s.count(a)==1,repr(a)
 return s.replace(a,b,1)
def recolor(b,shift,fmt):
 im=Image.open(io.BytesIO(b)).convert("RGBA")
 out=[]
 for r,g,bl,a in im.getdata():
  h,l,s=colorsys.rgb_to_hls(r/255,g/255,bl/255)
  # Only purple painted panels. Preserve alpha, neutral plates, cyan lights and amber lamps.
  if a and .67<=h<=.89 and s>=.20:
   r,g,bl=(round(v*255) for v in colorsys.hls_to_rgb((h+shift)%1,l,s))
  out.append((r,g,bl,a))
 im.putdata(out);buf=io.BytesIO()
 im.save(buf,fmt,**({"quality":88,"method":6} if fmt=="WEBP" else {}))
 return buf.getvalue()
def svg(kind):
 return '<svg class="r5-nav-icon" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="round" aria-hidden="true">'+ICONS[kind]+'</svg>'
def main():
 p=argparse.ArgumentParser();p.add_argument("--r41",type=Path);p.add_argument("--locale",choices=["zh-CN","en"],required=True);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
 lang=a.locale;en=lang=="en";version=BASE.replace("r4.1-review","r5.2-review-"+("en" if en else "cn"))
 with tempfile.TemporaryDirectory() as t:
  r=a.r41 or Path(t)/"r41.zip"
  if not a.r41:subprocess.run([sys.executable,str(HERE.parent/"portrait-r4/build.py"),"--out",str(r)],check=True)
  base=read(r);baseline_sha=sha(r.read_bytes())
 m=json.loads(base["round5-manifest.json"]);assert m["version"]==BASE
 for n,v in m["files"].items():
  expected=digest(v)
  if expected and n!="round5-manifest.json":assert n in base and sha(base[n])==expected,n
 hero=(HERE/"hero.webp").read_bytes();assert sha(hero)==HERO_SHA
 f=dict(base);f["assets/r5-ui/hero-violet.webp"]=hero
 for name,(shift,zh,eng) in PAINTS.items():
  if not shift:continue
  f["assets/r5-ui/hero-"+name+".webp"]=recolor(hero,shift,"WEBP")
  for id,n in LAYERS.items():f["assets/r5-ui/"+id+"-"+name+".png"]=recolor(base[n],shift,"PNG")
 h=f["index.html"].decode()
 def tr(zh,eng):return eng if en else zh
 # Existing IDs are preserved; only four homepage shortcuts replace three text links.
 old=re.search(r'<nav class="tap-home-nav"[^>]*>.*?</nav>',h,re.S);assert old
 links=[("dockBtn","dock","飞船整备","Hangar"),("r5PaintBtn","paint","涂装","Paint"),("rc3HomeArchive","archive","图鉴","Codex"),("r5Records","records","航行记录","Records")]
 nav='<nav class="tap-home-nav" aria-label="'+tr("飞船服务","Ship services")+'">'+''.join('<button id="'+id+'" class="darkbtn" data-i18n-skip>'+svg(icon)+'<span>'+tr(zh,eng)+'</span></button>' for id,icon,zh,eng in links)+'</nav>'
 h=once(h,old.group(0),nav)
 h=once(h,'<div class="r4-home-art" aria-hidden="true"><img src="./assets/a01/hangar@2x.png" alt=""></div>','<div class="r4-home-art" aria-hidden="true"><img data-r5-hero src="./assets/r5-ui/hero-violet.webp" alt=""></div>')
 # Share the same detailed model in the hangar, and in the paint preview.
 h=once(h,'<figure class="rc3-dock-ship" aria-hidden="true"><img src="./assets/a01/hangar@2x.png" alt=""></figure>','<figure class="rc3-dock-ship" aria-hidden="true"><img data-r5-hero src="./assets/r5-ui/hero-violet.webp" alt=""></figure>')
 paint='<section id="r5PaintScreen" class="overlay" hidden aria-label="'+tr("涂装","Paint")+'" data-i18n-skip><header><p class="subtitle">'+tr("舰体外观","SHIP APPEARANCE")+'</p><h2>'+tr("涂装","Paint")+'</h2><p>'+tr("只改变舰体颜色，不影响战斗属性。","Cosmetic only. No changes to combat stats.")+'</p></header><div class="r5-paint-preview"><img id="r5PaintPreview" data-r5-hero src="./assets/r5-ui/hero-violet.webp" alt=""></div><p id="r5PaintSelected" role="status"></p><div class="r5-paint-options">'+''.join('<button type="button" data-paint="'+name+'" aria-pressed="false"><img src="./assets/r5-ui/hero-'+name+'.webp" alt=""><span>'+tr(zh,eng)+'</span></button>' for name,(_,zh,eng) in PAINTS.items())+'</div><footer><button id="r5PaintBack" type="button" class="primary">'+tr("主页","Home")+'</button></footer></section>'
 h=once(h,'<section class="overlay" id="upgrade"',paint+'<section class="overlay" id="upgrade"')
 h=once(h,"</head>",'  <link rel="stylesheet" href="./src/taptap-portrait-r5.css">\n  </head>')
 h=once(h,'<script src="./src/art.js"></script>','<script src="./src/r5-paint-catalog.js"></script>\n    <script src="./src/art.js"></script>\n    <script src="./src/r5-paint-ui.js"></script>')
 match=re.search(r"window.SurvivorBuild = (\{.+?\});",h);assert match
 conf=json.loads(match.group(1));conf.update(version=version,defaultLocale=lang,fixedLocale=lang,artCount=conf["artCount"]+6)
 h=once(h,match.group(0),"window.SurvivorBuild = "+json.dumps(conf,ensure_ascii=False,separators=(",",":"))+";")
 h=once(h,'<html lang="zh-CN">','<html lang="'+lang+'">') if en else h
 # R5.1: make refit content a true scroll region, with no sticky cover.
 h=once(h,'<div class="subtitle">零件换来真实成长</div>','<header class="r5-dock-heading"><div class="subtitle">零件换来真实成长</div>')
 h=once(h,'<p class="small" id="dockPerkHint"></p>','<p class="small" id="dockPerkHint"></p></header><div id="r5DockScroll" class="rc31-scroll r5-dock-body" tabindex="0" role="region" aria-label="'+tr("整备内容","Refit content")+'">')
 h=once(h,'<div class="r3-action-row">\n          <button id="r3DockArchive"','</div><div class="r3-action-row">\n          <button id="r3DockArchive"')
 h=once(h,'<img src="./assets/a01/hangar@2x.png" alt="" width="96" height="96"></header>','<img data-r5-hero src="./assets/r5-ui/hero-violet.webp" alt="" width="96" height="96"></header>')
 h=once(h,'<span class="r2-en" lang="en">Armaments</span>','<span class="r2-en" lang="en">Arms</span>')
 h=once(h,'<span class="r2-en" lang="en">Evolutions</span>','<span class="r2-en" lang="en">Evolve</span>')
 # Language locking is actual behavior, not merely hidden controls. No saved or query override.
 loc=f["src/international-i18n.js"].decode()
 loc=once(loc,'let locale = window.SurvivorBuild?.defaultLocale ?? "en";','const fixedLocale = window.SurvivorBuild?.fixedLocale;\n  let locale = fixedLocale || (window.SurvivorBuild?.defaultLocale ?? "en");')
 loc=once(loc,'if (["zh-CN","en"].includes(choice)) locale = choice;','if (!fixedLocale && ["zh-CN","en"].includes(choice)) locale = choice;')
 loc=once(loc,'function setLocale(value) {','function setLocale(value) {\n    if (fixedLocale) return;')
 loc=once(loc,'for (const id of ["start", "pause"]) {','for (const id of (fixedLocale ? [] : ["start", "pause"])) {')
 # The archive reads canonical upgrade labels from the core, including in English.
 # Use the English names already defined for the corresponding in-game cards.
 loc=once(loc,'    const complete = {','''    const complete = {
      "输出校准": "Weapon tuning",
      "矢量推进": "Vector drive",
      "修复增压": "Repair tuning",
'''.rstrip())
 f["src/international-i18n.js"]=loc.encode()
 f["index.html"]=h.encode()
 f["src/taptap-portrait-r5.css"]=(HERE/"taptap-portrait-r5.css").read_bytes()
 f["src/r5-paint-ui.js"]=(HERE/"r5-paint-ui.js").read_bytes()
 f["src/r5-paint-catalog.js"]=(HERE/"r5-paint-catalog.js").read_bytes()
 m.update(version=version,defaultLocale=lang,fixedLocale=lang,artCount=conf["artCount"])
 m["portraitReview"]={"baseline":BASE,"baselineSha256":baseline_sha,"heroSha256":HERO_SHA,"official":False,"scope":"fixed language and cosmetic presentation"}
 changed=sorted(n for n in f if f[n]!=base.get(n));assert set(n for n in changed if n in base)=={"index.html","src/international-i18n.js"}
 for n in changed:
  v=m["files"].get(n)
  if isinstance(v,dict):
   m["files"][n]={**v,"sha256":sha(f[n])}
   if "size" in v:m["files"][n]["size"]=len(f[n])
  else:m["files"][n]=sha(f[n])
 f["round5-manifest.json"]=(json.dumps(m,ensure_ascii=False,indent=2)+"\n").encode()
 for n,v in m["files"].items():
  expected=digest(v)
  if expected and n!="round5-manifest.json":assert sha(f[n])==expected,n
 original_assets=[n for n in base if n.startswith("assets/")]
 assert all(base[n]==f[n] for n in original_assets)
 assert all(base[n]==f[n] for n in base if n.startswith("src/") and n!="src/international-i18n.js")
 a.out.parent.mkdir(parents=True,exist_ok=True)
 with zipfile.ZipFile(a.out,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for n,v in sorted(f.items()):
   info=zipfile.ZipInfo(n,date_time=(2026,12,10,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16;z.writestr(info,v)
 assert read(a.out)==f
 report={"version":version,"locale":lang,"baselineSha256":baseline_sha,"packageSha256":sha(a.out.read_bytes()),"heroSha256":HERO_SHA,"originalAssetsUnchanged":len(original_assets),"weaponIconScope":conf["iconScope"],"existingSrcChanges":["src/international-i18n.js"],"changedOrAdded":changed+["round5-manifest.json"],"officialRelease":False}
 a.out.with_suffix(".json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n");print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
