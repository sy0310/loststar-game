"""Compile the RC3.6.1 candidate from the immutable RC3.6.0 ZIP."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE=Path(__file__).resolve().parent
PARENT=HERE.parent/"quality-rc360-global/packages/lostship-v070-rc3.6.0.zip"
PARENT_SHA="3691e7409759b25e34fe1eb494c7b5e02af65c6c1518d3a88551aeca18fd3913"
BASE="c6670cbc598086909389477d7deba589dd725625"
VERSION="0.7.0-rc3.6.1"


def sha(b):
    return sha256(b).hexdigest()


def swap(text,old,new):
    assert text.count(old)==1,old[:90]
    return text.replace(old,new)


def build(parent):
    patches={}
    js=parent["src/game.js"].decode()
    js=swap(js,"  const difficultyMode = game => game?.rules?.rc360Version === difficulty.version &&",
        """  const versionedDifficulty = rules => (rules?.rc360Version === difficulty.version ||
    Object.hasOwn(difficulty.legacyRewards,rules?.rc360Version)) &&
    Object.hasOwn(currentModes,rules?.rc360Difficulty);
  const difficultyMode = game => versionedDifficulty(game?.rules) &&""")
    js=swap(js,"rules.rc360Version === difficulty.version && Object.hasOwn(currentModes,rules.rc360Difficulty)\n      ?",
        "versionedDifficulty(rules)\n      ?")
    js=swap(js,'''      if (difficultyMode(g)?.wallet===false) summary.rewardCredits=0;
      else {
        profile.best = Math.max(profile.best, g.kills);
        profile.credits += g.credits;
      }''','''      const reward = window.SurvivorPersistence.rewardFor?.(g.rules,g.credits);
      if (reward) {
        summary.rewardCredits=reward.credits;
        summary.rewardPercent=reward.percent;
      }
      if (g.rules.rc360Difficulty!=="easy") profile.best=Math.max(profile.best,g.kills);
      profile.credits += reward?.credits ?? g.credits;''')
    js=swap(js,'''    tag.textContent = difficultyLabel(key) + (summary.rewardCredits===0
      ? r5Text(" · 图鉴保留，整备零件 +0"," · Discoveries kept, +0 refit parts") : "");
    if (summary.rewardCredits===0)
      $("resultDesc").innerHTML=round2Label("场内零件仅计入本局成绩。新的图鉴发现会保留。",
        "Collected parts count toward this voyage only. New archive discoveries are kept.");''','''    const paid=summary.rewardCredits;
    const percent=summary.rewardPercent ?? (paid===0 ? 0 : 100);
    tag.textContent=difficultyLabel(key)+(committed && Number.isInteger(paid)
      ? r5Text(" · 整备入账 +"+paid+"（"+percent+"%）"," · Banked +"+paid+" parts ("+percent+"%)") : "");
    if (committed && Number.isInteger(paid) && percent!==100)
      $("resultDesc").innerHTML=round2Label("图鉴三档共享，整备按本局倍率结算。",
        "Archive discoveries are shared. Refit parts use this voyage’s reward rate.");''')
    js=swap(js,'''        art.draw(ctx, "missile_body", point.x, point.y, {
          angle: Math.atan2(shot.vy, shot.vx) + Math.PI / 2,
          scale: 1.15,''','''        art.draw(ctx, "r61_siege_torpedo", point.x, point.y, {
          angle: Math.atan2(shot.vy, shot.vx) + Math.PI / 2,
          scale: 1.15,''')
    patches["src/game.js"]=js.encode()
    p=parent["src/persistence.js"].decode()
    p=swap(p,"  const B = root.SurvivorBalance;",'''  const B = root.SurvivorBalance;
  function rewardFor(rules, credits) {
    const config=root.SurvivorBuild?.difficultyConfig;
    const version=rules?.rc360Version;
    const key=rules?.rc360Difficulty;
    const percent=config && (version===config.version ? config.modes[key]?.rewardPercent :
      config.legacyRewards?.[version]?.[key]);
    return Number.isInteger(percent) ? {percent,credits:Math.floor(credits*percent/100)} : null;
  }''')
    p=swap(p,'''          const mode = root.SurvivorBuild?.difficultyConfig?.modes[rules?.rc360Difficulty];
          if (mode?.wallet===false) receipt.rewardCredits=0;
          else {
            record.profile.credits += receipt.credits;
            record.profile.best = Math.max(record.profile.best, receipt.kills);
          }''','''          const reward=rewardFor(rules,receipt.credits);
          if (reward) {
            receipt.rewardCredits=reward.credits;
            receipt.rewardPercent=reward.percent;
          }
          record.profile.credits += reward?.credits ?? receipt.credits;
          if (rules?.rc360Difficulty!=="easy")
            record.profile.best=Math.max(record.profile.best,receipt.kills);''')
    patches["src/persistence.js"]=swap(p,"{ create, validateProfile, validateRecord }",
        "{ create, validateProfile, validateRecord, rewardFor }").encode()
    patches["src/rc360.css"]=swap(parent["src/rc360.css"].decode(),
        "../assets/rc360/r2_scene_deep_far@2x.png","../assets/rc361/r2_scene_deep_far@2x.png").encode()
    catalog=parent["src/art-catalog.js"].decode()
    artmap=json.loads((HERE/"art-map.json").read_text())
    files={}
    for id,row in artmap.items():
        name="assets/rc361/"+row["file"]
        image=(HERE/"art"/row["file"]).read_bytes()
        assert image.startswith(b"\x89PNG\r\n\x1a\n"),id
        files[name]=image
        ref=f"./{name}"
        if row["native"] is None:
            catalog+=f"\nwindow.SurvivorArtCatalog[{json.dumps(id)}].src = {json.dumps(ref)};"
        else:
            w,h=row["native"]
            item={"src":ref,"kind":"effect","nativeSize":[w,h],"center":[w//2,h//2],
                  "frames":[{"x":0,"y":0,"width":w,"height":h,"anchor":[w//2,h//2],"durationMs":100}]}
            catalog+=f"\nwindow.SurvivorArtCatalog[{json.dumps(id)}] = {json.dumps(item)};"
    patches["src/art-catalog.js"]=(catalog+"\n").encode()
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=VERSION,review="RC3.6.1 finishing",researchBase=BASE,parentSha256=PARENT_SHA,
        difficultyConfig=json.loads((HERE/"difficulty.json").read_text()),ruleSource=sha(patches["src/game.js"]),
        artCount=manifest["artCount"]+1)
    display={k:v for k,v in manifest.items() if k!="files"}
    html,n=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _:"window.SurvivorBuild = "+json.dumps(display,separators=(",",":"))+";",parent["index.html"].decode())
    assert n==1
    patches["index.html"]=html.encode()
    patches.update(files)
    manifest["files"].update({p:sha(b) for p,b in patches.items()})
    patches["round5-manifest.json"]=(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n").encode()
    assert not set(parent) & set(files)
    return {**parent,**patches}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("target",type=Path)
    modes=cli.add_mutually_exclusive_group()
    modes.add_argument("--check",action="store_true")
    modes.add_argument("--stage",action="store_true")
    args=cli.parse_args()
    assert sha(PARENT.read_bytes())==PARENT_SHA
    with ZipFile(PARENT) as ref:
        parent={file:ref.read(file) for file in ref.namelist()}
    payload=build(parent)
    allowed={"src/game.js","src/art-catalog.js","src/persistence.js","src/rc360.css","index.html","round5-manifest.json"}
    assert {k for k in parent if payload[k]!=parent[k]}==allowed
    if args.stage:
        for name,data in payload.items():
            p=args.target/name
            p.parent.mkdir(parents=True,exist_ok=True)
            p.write_bytes(data)
        return
    if not args.check:
        with ZipFile(args.target,"w",ZIP_DEFLATED) as out:
            for name,data in sorted(payload.items()):
                info=ZipInfo(name,(2026,12,9,0,0,0))
                info.create_system=3
                info.external_attr=0o100644<<16
                out.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(args.target) as ref:
        assert ref.testzip() is None and len(ref.namelist())==len(payload)
        assert {file:ref.read(file) for file in ref.namelist()}==payload
    print(sha(args.target.read_bytes()),args.target.name)

if __name__=="__main__":
    main()
