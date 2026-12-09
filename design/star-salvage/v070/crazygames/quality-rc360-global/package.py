"""Reproduce the single RC3.6.0 build from the immutable C+ review package."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc355-coordination/packages/lostship-rc3.5.5-c-plus.zip"
BASE_SHA = "c4e6618612845bcd5a22bfef28bf2277691100793ab537dc7a01cd00265dad8c"
BASE_REV = "2ca2b02f4e9165290a2952c334fa3553f9579f25"
VERSION = "0.7.0-rc3.6.0"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def change(source, before, after):
    assert source.count(before)==1, before[:120]
    return source.replace(before,after)


def rules(source):
    source=change(source,'  function stepRules(game = g) {', '''  const difficulty = window.SurvivorBuild.difficultyConfig;
  const currentModes = difficulty.modes;
  const configuredSteps = Object.fromEntries(Object.entries(currentModes).map(([key,mode]) =>
    [key, Object.freeze({...RC353[mode.parent], ...mode.combat})]));
  const difficultyMode = game => game?.rules?.rc360Version === difficulty.version &&
    Object.hasOwn(currentModes,game.rules.rc360Difficulty) ? currentModes[game.rules.rc360Difficulty] : null;
  const difficultyLabel = (key) => currentModes[key]?.label[r5Text(0,1)] || r5Text("历史航行","Legacy voyage");
  function selectedDifficulty() {
    const key = $("rc360Difficulty")?.value;
    return Object.hasOwn(currentModes,key) ? key : difficulty.default;
  }
  function renderDifficulty() {
    const select = $("rc360Difficulty");
    if (!select) return;
    for (const option of select.options || []) option.textContent = difficultyLabel(option.value);
    $("rc360Description").textContent = currentModes[selectedDifficulty()].description[r5Text(0,1)];
  }
  function stepRules(game = g) {
    if (difficultyMode(game)) return configuredSteps[game.rules.rc360Difficulty];''')
    source=change(source,'  function resetWorld(initialSeed) {','''  function resetWorld(initialSeed, selected = selectedDifficulty()) {
    const rule = currentModes[selected];''')
    source=change(source,'''        rc353Trial: window.SurvivorBuild.rc353Trial,
        rc355Tune: window.SurvivorBuild.rc355Tune,''','''        rc353Trial: rule.parent,
        rc355Tune: rule.coordination,
        rc360Difficulty: selected,
        rc360Version: difficulty.version,''')
    source=change(source,'    const identity=rules.rc355Tune===1 ? "r5.3.5-c-plus" :','''    const identity=rules.rc360Version === difficulty.version && Object.hasOwn(currentModes,rules.rc360Difficulty)
      ? "r6.0-v"+rules.rc360Version+"-"+rules.rc360Difficulty : rules.rc355Tune===1 ? "r5.3.5-c-plus" :''')
    source=change(source,'      (rules.rc355Tune !== undefined', '''      ((rules.rc360Difficulty !== undefined || rules.rc360Version !== undefined) &&
        (!difficultyMode(game) || difficultyMode(game).parent !== rules.rc353Trial ||
          difficultyMode(game).coordination !== rules.rc355Tune)) ||
      (rules.rc355Tune !== undefined''')
    source=change(source,'''    $("start").hidden = false;
    $("hud").hidden = true;''', '''    $("start").hidden = false;
    renderDifficulty();
    $("hud").hidden = true;''')
    source=change(source,'  async function reset() {','  async function reset() {\n    const launchDifficulty = selectedDifficulty();')
    source=change(source,'      resetWorld();\n      g.mode = "loading";',
        '      resetWorld(undefined,launchDifficulty);\n      g.mode = "loading";')
    source=change(source,'    $("startBtn").disabled = !ready;', '''    if (active) {
      const savedRules = active.snapshot.game.rules;
      $("continueBtn").textContent += " · " + difficultyLabel(savedRules.rc360Difficulty);
    }
    $("startBtn").disabled = !ready;''')
    source=change(source,'  $("startBtn").onclick = reset;', '''  $("rc360Difficulty").onchange = renderDifficulty;
  new MutationObserver(() => {
    renderDifficulty();
    if (!$("r5BoardScreen").hidden) r5ShowBoard();
  }).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  $("startBtn").onclick = reset;''')
    source=change(source,'  $("retryBtn").onclick = reset;', '''  $("retryBtn").onclick = () => {
    const mode = g?.rules?.rc360Difficulty;
    if (Object.hasOwn(currentModes,mode)) $("rc360Difficulty").value = mode;
    void reset();
  };''')
    source=change(source,'    const rules=[...new Set((profile.voyages?.entries || []).filter(row=>row.mode===mode).map(row=>row.rule))].sort().reverse();', '''    const filter = $("rc360BoardDifficulty").value;
    const prefix = "r6.0-v";
    const matches = rule => filter==="legacy" ? !rule.startsWith(prefix) :
      rule.startsWith(prefix) && rule.split("/")[0].endsWith("-"+filter);
    const rules=[...new Set((profile.voyages?.entries || [])
      .filter(row=>row.mode===mode && matches(row.rule)).map(row=>row.rule))].sort().reverse();''')
    source=change(source,'    if (!rules.length) rules.push(r5RuleKey({r5Balance:"L7C2",r5Endless:"E3",r5Growth:"EG2"}));','''    if (!rules.length && filter!=="legacy") rules.push(r5RuleKey({
      rc360Version:difficulty.version,rc360Difficulty:filter,r5Balance:"L7C2",r5Endless:"E3",r5Growth:"EG2R"
    }));''')
    source=change(source,'    const rows=r5Board.entries(profile,mode,options.value,bracket,route), table=$("r5Scores");','''    const rows=options.value ? r5Board.entries(profile,mode,options.value,bracket,route) : [];
    const table=$("r5Scores");''')
    source=change(source,'["r5BoardMode","r5BoardRule","r5BoardBracket","r5BoardRoute"]','["r5BoardMode","r5BoardRule","r5BoardBracket","r5BoardRoute","rc360BoardDifficulty"]')
    source=change(source,'''      profile.best = Math.max(profile.best, g.kills);
      profile.credits += g.credits;''','''      if (difficultyMode(g)?.wallet===false) summary.rewardCredits=0;
      else {
        profile.best = Math.max(profile.best, g.kills);
        profile.credits += g.credits;
      }''')
    source=change(source,'    $("statScrap").textContent = summary.credits;', '''    $("statScrap").textContent = summary.credits;
    const tag = $("rc360Result");
    const key = summary.voyage?.conditions?.rule?.split("/")[0].match(/^r6\\.0-v\\d+-(easy|standard|hard)$/)?.[1];
    tag.hidden = !key;
    tag.textContent = difficultyLabel(key) + (summary.rewardCredits===0
      ? r5Text(" · 图鉴保留，整备零件 +0"," · Discoveries kept, +0 refit parts") : "");
    if (summary.rewardCredits===0)
      $("resultDesc").innerHTML=round2Label("场内零件仅计入本局成绩。新的图鉴发现会保留。",
        "Collected parts count toward this voyage only. New archive discoveries are kept.");''')
    return source


def evidence(source):
    # Only the visual renderer can call these functions. Combat origins and collisions are upstream.
    start=source.index('      ctx.fillStyle = "#211c2a";',source.index("  function r3BossMechanics("))
    stop=source.index("      ctx.restore();",start)
    source=source[:start]+'''      const charge = enemy.warn > 0 || fireAge < .18;
      const id = "r6_boss_" + spec.kind + (charge ? "_lit" : "");
      window.SurvivorArt.draw(ctx,id,0,0,{scale:length/36});
'''+source[stop:]
    start=source.index('      ctx.fillStyle = "#30232d";',source.index("  function r3BossFragments("))
    stop=source.index("      ctx.restore();",start)
    source=source[:start]+'''      art.draw(ctx,"r6_boss_"+spec.kind,0,0,{scale:.48*scale});
      art.draw(ctx,"r6_wreck_fragment",side*12,5,{scale:.35*scale});
'''+source[stop:]
    source=change(source,'''      ctx.fillStyle = "#d2ae70";
      for (let i = 0; i < g.engineering.plating; i++)
        ctx.fillRect(i % 2 ? 15 : -18, -7 + Math.floor(i / 2) * 6, 3, 3);
      if (g.engineering.salvage) {
        ctx.fillStyle = "#736383";
        ctx.fillRect(17, -11, 3, 9);
        ctx.fillStyle = "#a5edb8";
        ctx.fillRect(16, -14, 5, 3);
      }''','''      for (let i = 0; i < g.engineering.plating; i++)
        boltOn("r6_refit_plate", i % 2 ? 15 : -18, -6 + Math.floor(i / 2) * 6, .24);
      if (g.engineering.salvage) boltOn("r6_refit_salvage", 17, -8, .28);''')
    source=change(source,'''    const layers = ["_hull", "_armor", "_modules"];
    for (const layer of layers) {
      art.draw(ctx, visual + layer, point.x, point.y, {
        angle: heading, scale, flash: layer === "_armor" && pulse > 0, flashAlpha: pulse,
      });
    }''','''    art.draw(ctx,visual+"_hull",point.x,point.y,{
      angle:heading,scale,flash:pulse>0,flashAlpha:pulse,
    });''')
    source=change(source,'''      const id = wreck.id + "_wreck";
      const point = toScreen(wreck.x, wreck.y);
      r3BossFragments(art, wreck, point, age);
      art.draw(ctx, id, point.x, point.y, {
        angle: wreck.angle, scale: 1, frame: worldMotion.matches ? 2 : art.frameAt(id, age * 1000),
        alpha: 1 - age / wreck.duration,
      });''','''      const point = toScreen(wreck.x, wreck.y);
      const decay=age/wreck.duration;
      art.draw(ctx,wreck.id+"_hull",point.x,point.y,{
        angle:wreck.angle,scale:1-decay*.26,alpha:(1-decay)*.82,
      });
      r3BossFragments(art, wreck, point, age);''')
    return source


def build(parent):
    config=json.loads((ROOT/"difficulty.json").read_text())
    game=evidence(rules(parent["src/game.js"].decode()))
    persistence=change(parent["src/persistence.js"].decode(),'''          record.profile.credits += receipt.credits;
          record.profile.best = Math.max(record.profile.best, receipt.kills);''','''          const rules = record.active.snapshot.game.rules;
          const mode = root.SurvivorBuild?.difficultyConfig?.modes[rules?.rc360Difficulty];
          if (mode?.wallet===false) receipt.rewardCredits=0;
          else {
            record.profile.credits += receipt.credits;
            record.profile.best = Math.max(record.profile.best, receipt.kills);
          }''')
    html=parent["index.html"].decode()
    html=change(html,'</head>','    <link rel="stylesheet" href="./src/rc360.css">\n  </head>')
    html=change(html,'          <div class="r2-home-actions">','''          <div id="rc360Launch" data-i18n-skip>
            <label for="rc360Difficulty"><span><span class="r2-zh" lang="zh-CN">航行难度</span><span class="r2-en" lang="en">Difficulty</span></span>
              <select id="rc360Difficulty" aria-describedby="rc360Description"><option value="easy">简单</option><option value="standard" selected>标准</option><option value="hard">困难</option></select>
            </label><span id="rc360Description"></span>
          </div>
          <div class="r2-home-actions">''')
    html=change(html,'          <label><span data-i18n-skip><span class="r2-zh" lang="zh-CN">规则','''          <label><span data-i18n-skip><span class="r2-zh" lang="zh-CN">难度</span><span class="r2-en" lang="en">Difficulty</span></span><select id="rc360BoardDifficulty"><option value="easy" data-zh="简单" data-en="Easy">简单</option><option value="standard" selected data-zh="标准" data-en="Standard">标准</option><option value="hard" data-zh="困难" data-en="Hard">困难</option><option value="legacy" data-zh="历史" data-en="Legacy">历史</option></select></label>
          <label><span data-i18n-skip><span class="r2-zh" lang="zh-CN">规则''')
    html=change(html,'          <h3><span data-i18n-skip><span class="r2-zh" lang="zh-CN">本局武装','''          <p id="rc360Result" data-i18n-skip hidden></p>
          <h3><span data-i18n-skip><span class="r2-zh" lang="zh-CN">本局武装''')
    catalog = bytearray(parent["src/art-catalog.js"])
    registry=json.loads((ROOT/"asset-registry.json").read_text())
    additions={}
    new_entries={}
    for id,item in registry["remapped"].items():
        path=item["newPath"]
        image=(ROOT/"art"/Path(path).name).read_bytes()
        assert sha(image)==item["sha256"], id
        additions[path]=image
        if id in registry["catalog"]:
            catalog.extend(f'\nwindow.SurvivorArtCatalog[{json.dumps(id)}].src = {json.dumps("./"+path)};'.encode())
        else:
            n=item["nativeSize"]
            center=[i//2 for i in n]
            new_entries[id]={"nativeSize":n,"center":center,"kind":"effect","src":"./"+path,
                "frames":[{"x":0,"y":0,"width":n[0],"height":n[1],"anchor":center,"durationMs":100}],
                "durationMs":100}
    catalog.extend(("\nObject.assign(window.SurvivorArtCatalog,"+json.dumps(new_entries)+");\n").encode())
    for item in registry["ui"].values():
        for variant in item["sizes"].values():
            path=variant["path"]
            image=(ROOT/"art"/Path(path).name).read_bytes()
            assert sha(image)==variant["sha256"], path
            additions[path]=image
    ui=change(parent["src/rc3-ui.js"].decode(),
        """    return '<img class="rc3-icon" src="./assets/rc3/'+id+'-'+grid+'.png" alt="" width="'+size+""",
        '''    const folder = window.SurvivorBuild.refittedIcons.includes(id) ? "./assets/rc360/ui-" : "./assets/rc3/";
    return '<img class="rc3-icon" src="'+folder+id+'-'+grid+'.png" alt="" width="'+size+''')
    ui=change(ui,'''    $('rc3PausePhase').innerHTML=game.r5?.phase==="endless" ? bilingual("无尽航行","Endless voyage") : bilingual("标准航行","Standard voyage");''',
        '''    const mode=window.SurvivorBuild.difficultyConfig.modes[game.rules?.rc360Difficulty];
    $('rc3PausePhase').innerHTML=(game.r5?.phase==="endless" ? bilingual("无尽航行","Endless voyage") :
      bilingual("标准航行","Standard voyage"))+(mode ? " · "+bilingual(...mode.label) : "");''')
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=VERSION,review="RC3.6.0 Global",researchBase=BASE_REV,
        parentSha256=BASE_SHA,difficultyConfig=config,artCount=len(registry["catalog"])+len(new_entries),refittedIcons=list(registry["ui"]),ruleSource=sha(game.encode()))
    identity={k:v for k,v in manifest.items() if k!="files"}
    html,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",lambda _:
        "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",html)
    assert count==1
    writes={**additions,"src/game.js":game.encode(),"src/persistence.js":persistence.encode(),
       "index.html":html.encode(),"src/art-catalog.js":bytes(catalog),"src/rc3-ui.js":ui.encode(),
      "src/rc360.css":(ROOT/"src/rc360.css").read_bytes()}
    manifest["files"].update({k:sha(v) for k,v in writes.items()})
    return {**parent,**writes,"round5-manifest.json":(json.dumps(manifest,indent=2)+"\n").encode()}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("target",type=Path)
    mode=cli.add_mutually_exclusive_group()
    mode.add_argument("--check",action="store_true")
    mode.add_argument("--stage",action="store_true")
    args=cli.parse_args()
    assert sha(PARENT.read_bytes())==BASE_SHA
    with ZipFile(PARENT) as archive:
        original={n:archive.read(n) for n in archive.namelist()}
    candidate=build(original)
    assert {key for key in original if original[key]!=candidate[key]}=={
        "src/game.js","src/persistence.js","index.html","src/art-catalog.js","src/rc3-ui.js","round5-manifest.json"}
    if args.stage:
        for key,data in candidate.items():
            target=args.target/key
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes(data)
        return
    if not args.check:
        with ZipFile(args.target,"w",ZIP_DEFLATED) as out:
            for key,data in sorted(candidate.items()):
                entry=ZipInfo(key,(2026,12,9,0,0,0))
                entry.create_system=3
                entry.external_attr=0o100644<<16
                out.writestr(entry,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(args.target) as archive:
        assert archive.testzip() is None and len(archive.namelist())==len(candidate)
        assert {n:archive.read(n) for n in archive.namelist()}==candidate
    print(sha(args.target.read_bytes()),args.target.name)


if __name__=="__main__":
    main()
