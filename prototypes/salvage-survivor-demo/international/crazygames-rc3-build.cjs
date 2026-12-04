/* Layer RC3 over the immutable movie edition of RC2. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { swap } = require("./crazygames-round3-rules.cjs");

const repo = path.resolve(__dirname,"../../..");
const design = path.join(repo,"design/star-salvage/v070/crazygames");
const art = path.join(design,"quality-rc3-ui/art");
const parentSha256 = "e6fd97fbc69d449acf3b5e498b01e4635e1cb54ea587631f0bae6a307f7c13de";
const variants = {
  "visual-a":{skin:"a",discovery:false},
  "visual-b":{skin:"b",discovery:false},
  "discovery":{skin:"control",discovery:true},
  "combined":{skin:"a",discovery:true},
};
const sha = data => createHash("sha256").update(data).digest("hex");

function section(source,start,stop,replacement) {
  const a=source.indexOf(start), b=source.indexOf(stop,a+start.length);
  assert(a>=0 && b>a && source.lastIndexOf(start)===a, "RC3 section anchor: "+start);
  return source.slice(0,a)+replacement+source.slice(b);
}

function applyDiscovery(source) {
  const replacements = [
    ['        r5Contact: "T1",','        r5Contact: "T1",\n        rc3Draft: 1,'],
    ['    const version=phase==="endless" && rules.r5Contact==="T1" ? "r5.2" : "r5.1";',
     '    const version=rules.rc3Draft===1 ? "r5.3" : phase==="endless" && rules.r5Contact==="T1" ? "r5.2" : "r5.1";'],
    ['    const focus = game.round2Focus || game.buildFocus;\n    return FUSION.find',
     `    if (runRules(game).rc3Draft===1) {
      const score = weapon => {
        const [,part]=EVO.find(([id])=>weapon===id);
        const rank=game.active[weapon] || 0;
        return game.evolved[weapon] ? 15 : rank ? rank + (game.passive[part] || 0) : 0;
      };
      const routes=FUSION.filter(([a,b,id])=>!game.fused[id] && score(a)+score(b)>0);
      return routes.sort(([a,b],[c,d])=>score(c)+score(d)-score(a)-score(b))[0];
    }
    const focus = game.round2Focus || game.buildFocus;
    return FUSION.find`],
    ['  function round2Recipe(ordinary, candidates, game = g) {',
     `  function rc3NaturalOffer(candidates, game) {
    const matching = EVO.filter(([weapon])=>game.active[weapon]>=2 && !game.evolved[weapon]);
    // A single normal offer can complete an established branch's available equipment pool.
    const missing=FUSION.flatMap(([a,b,id])=>game.fused[id] ? [] :
      game.evolved[a] && !game.active[b] ? [b] : game.evolved[b] && !game.active[a] ? [a] : []);
    if (game.level%3===0) {
      const complement=candidates.find(option=>option.kind==="active" && missing.includes(option.id));
      if (complement) return complement;
    }
    let best=null, points=0;
    for (const [weapon,part] of matching) {
      const level=game.active[weapon], support=game.passive[part] || 0;
      for (const option of candidates) {
        const score=option.id===weapon ? 2+level+support
          : option.id===part && (support || level>=3) ? level+support+(support<level ? 2 : 0) : 0;
        if (score>points) { best=option; points=score; }
      }
    }
    return best;
  }
  function round2Recipe(ordinary, candidates, game = g) {
    if (runRules(game).rc3Draft===1) return rc3NaturalOffer(candidates,game);`],
    ['    return (runRules().round2Growth === "P4" || round3("target")) && g.mode === "upgrade" &&',
     '    return runRules().rc3Draft!==1 && (runRules().round2Growth === "P4" || round3("target")) && g.mode === "upgrade" &&'],
    ['        const weights = candidates.map((option) =>\n          option.id === focus || option.id === pair?.[1]',
     `        const weights = candidates.map((option) =>
          runRules().rc3Draft===1 ? rc3DraftWeight(option,g) : option.id === focus || option.id === pair?.[1]`],
    ['  function round2RouteCanSelect(id) {',
     `  function rc3DraftWeight(option,game) {
    if (option.kind==="active") return game.active[option.id] ? 1.6 : 1;
    const recipe=EVO.find(([,part])=>part===option.id);
    return game.passive[option.id] || recipe && game.active[recipe[0]]>=2 && !game.evolved[recipe[0]] ? 1.6 : 1;
  }
  function round2RouteCanSelect(id) {`],
    ['    if (option.kind === "active" &&\n        ((!runRules().round2Growth',
     '    if (runRules().rc3Draft!==1 && option.kind === "active" &&\n        ((!runRules().round2Growth'],
    ['    if (option.kind === "passive") {\n      const pair = EVO.find(([, passive]) => passive === option.id);',
     '    if (runRules().rc3Draft!==1 && option.kind === "passive") {\n      const pair = EVO.find(([, passive]) => passive === option.id);'],
    ['      (rules.r5Contact !== undefined &&',
     '      (rules.rc3Draft !== undefined && (rules.rc3Draft!==1 || rules.r5Contact!=="T1" || game.round2Focus!==undefined)) ||\n      (rules.r5Contact !== undefined &&'],
  ];
  for (const [before,after] of replacements) source=swap(source,before,after);
  return source;
}

function applyVisual(source) {
  const changes = [
    ['  function pixelIcon(id, size = 32) {',
     '  function pixelIcon(id, size = 32) {\n    const illustration=window.SurvivorRC3?.icon(id,size);\n    if (illustration) return illustration;'],
    ['  const hideAll = () =>\n', '  const hideAll = () => {\n    window.SurvivorRC3?.stopPreviews();\n'],
    ['    );\n  const cgDesktop =', '    );\n  };\n  const cgDesktop ='],
    ['    if (["upgrade", "pause", "results", "r5Gate"].includes(mode)) $(mode).hidden = false;',
     `    if (["upgrade", "pause", "results", "r5Gate"].includes(mode)) $(mode).hidden = false;
    if (mode==="pause") {
      const best=g.r5 && r5Board.entries(profile,g.r5.phase==="endless"?"endless":"standard",
        r5RuleKey(g.rules,g.r5.phase),g.r5.conditions.bracket)[0];
      window.SurvivorRC3?.pause({...rc3Data(),best});
    }`],
    ['    $("pauseBtn").hidden=true;\n  }\n  async function r5Continue',
     '    $("pauseBtn").hidden=true;\n    window.SurvivorRC3?.gate(rc3Data());\n  }\n  async function r5Continue'],
    ['    const [zh,en,label,desc,factor,icon]=r5Spec(option.id);',
     '    const [zh,en,label,desc,factor]=r5Spec(option.id);\n    const delta=Math.round((r5Amount(option.level,factor)-r5Amount(option.level-1,factor))*1000)/10;'],
    ["pixelIcon(icon,40)+\n      '</span><div><h3>'",
     "pixelIcon(option.id,64)+\n      '</span><div><span class=\"type-label\">'+round2Label(\"无尽强化\",\"Endless upgrade\")+'</span><h3>'"],
    ["round2Label(label+'累计 +'+to+'%',desc+' total +'+to+'%')",
     "round2Label(label+' +'+delta+'% · 累计 +'+to+'%',desc+' +'+delta+'% · total +'+to+'%')"],
    ['    r5BoardBack=from || r5BoardBack;',
     '    r5BoardBack=from || r5BoardBack;\n    window.SurvivorRC3?.routeChoices(rc3Data(null));'],
    ['    for (const result of rows) {\n      const row=',
     '    for (const [index,result] of rows.entries()) {\n      const row='],
    ['      for (const text of [fmt(result.time), result.kills, result.level, result.bosses, result.threat,labels.join(" + ") || "—",detail.join(" · ")]) {',
     '      for (const text of [(index+1)+" · "+fmt(result.time), result.kills, result.level, result.bosses, result.threat,labels.join(" + ") || "—",detail.join(" · ")]) {'],
    ['      const receipt=document.createElement("td");\n      const state=',
     `      const fusionCell=row.children[5], loadoutCell=row.children[6];
      if (fusionCell && result.fusions.length) fusionCell.innerHTML=result.fusions.map(id=>pixelIcon(id,24)).join("")+
        '<span class="rc3-sr">'+labels.join(" + ")+'</span>';
      if (loadoutCell && detail.length) loadoutCell.innerHTML='<details><summary>'+round2Label("查看武装","Loadout")+
        '</summary>'+detail.join(" · ")+'</details>';
      const receipt=document.createElement("td");
      const state=`],
    ['    if (id === "cooler") {',
     `    const supportRank=kind==="passive" ? cardPower("passive",level) : 0;
    const percent=(value)=>String(Math.round(value*1000)/10);
    if (id==="lens") return round2Label("武器伤害 +" + percent(supportRank*.13) + "%",
      "+" + percent(supportRank*.13) + "% weapon damage");
    if (id==="lock") return round2Label("无人机伤害 +" + percent(supportRank*.08) + "%",
      "+" + percent(supportRank*.08) + "% drone damage");
    if (id==="refraction") return round2Label("折跃棱镜伤害 +" + percent(supportRank*.10) + "%",
      "+" + percent(supportRank*.10) + "% prism damage");
    if (id==="singularity") return round2Label("牵引 +" + Math.round(supportRank*200)/1000 + "秒",
      "+" + Math.round(supportRank*200)/1000 + "s pull");
    if (id==="drone") return round2Label("出动 "+Math.ceil(activeRank)+" 架副机",Math.ceil(activeRank)+" drones");
    if (id==="blade") return round2Label("环绕 "+Math.ceil(activeRank+1)+" 片旋刃",Math.ceil(activeRank+1)+" orbiting blades");
    if (id==="shield") return round2Label("基础恢复 "+(12-activeRank*1.5).toFixed(1)+" 秒",
      (12-activeRank*1.5).toFixed(1)+"s base recharge");
    if (id === "cooler") {`],
    ['      if (card.dataset.recommended) {\n        const recommended = document.createElement("span");',
     '      if (!window.SurvivorRC3 && card.dataset.recommended) {\n        const recommended = document.createElement("span");'],
    ['      const route = isFusion ? id : r3PreviewRoutes[id];\n      if (!route) continue;',
     '      const route = id;'],
    ['        video.src = "./assets/r3-preview/" + route + "-" + kind + ".mp4";',
     '        video.src = isFusion ? "./assets/r3-preview/"+route+"-fusion.mp4" : "./assets/rc3/preview/"+id+".mp4";'],
    ['          : round2Label("同路线双进化实战 · 静音", "Both evolutions in combat · muted");',
     '          : round2Label("进化实战 · 静音", "Actual evolution combat · muted");'],
    ['    if (runRules().round2Growth === "P4" || round3("target")) {\n      const routes',
     '    if (!window.SurvivorBuild?.rc3Discovery && (runRules().round2Growth === "P4" || round3("target"))) {\n      const routes'],
    ['    round2DecorateCards();\n    r3CardPreviews();',
     '    round2DecorateCards();\n    window.SurvivorRC3?.cards($("upgradeList"),rc3Data());\n    r3CardPreviews();'],
    ['    const repaired = option.id === "repair" ? upgradeRepairAmount() : 0;',
     '    const rc3First=window.SurvivorRC3 && g.persisted && ["evo","fusion"].includes(option.kind) && !discoveredWeapons()[option.id];\n    const rc3Run=runId;\n    const repaired = option.id === "repair" ? upgradeRepairAmount() : 0;'],
    ['    updateHud(true);\n    void saveCheckpoint();\n    return true;\n  }\n  function awardXP',
     `    updateHud(true);
    void saveCheckpoint().then(saved=>{
      if (saved && rc3First && runId===rc3Run && g.mode==="play" && discoveredWeapons()[option.id])
        window.SurvivorRC3.discovery(option.id,rc3Data());
    });
    return true;
  }
  function awardXP`],
    ['  function showArchive(from) {',
     `  function rc3Data(game=g) {
    return {game,evo:EVO,fusion:FUSION,names:NAMES,descriptions:DESCS,known:discoveredWeapons(),
      maxActive:game ? activeMaximum(game) : B.activeMaxLevel,maxPassive:game ? passiveMaximum(game) : B.passiveMaxLevel,
      activeIds:ACTIVE,passiveIds:PASSIVE,upgrades:r5Options,fmt,runId,records:profile.voyages?.entries || []};
  }
  function showArchive(from) {`],
    ['      : showDock(dockReturn);\n    for (const [container, list]',
     '      : from==="start" ? showStart() : showDock(dockReturn);\n    if (window.SurvivorRC3) {\n      window.SurvivorRC3.archive(rc3Data(null));\n      $("r3ArchiveClose").focus();\n      return;\n    }\n    for (const [container, list]'],
    ['      ["thrusters", "推进器", "player",', '      ["thrusters", "推进器", "thrusters",'],
    ['        "装甲衬层",\n        "armor",','        "装甲衬层",\n        "plating",'],
    ['          pixelIcon(id, 48) +\n          "<strong>" +',
     '          pixelIcon(id, 64) +\n          "<strong>" +'],
    ['          descriptions[id] +\n          "</span></button>",',
     '          descriptions[id] +\n          "</span><small>"+round2Label("预约价格","Reservation")+" "+B.engineering.launchCost+"</small></button>",'],
    ['    $("launchWeapon").value = selectedLaunch;',
     '    if ($("rc3LaunchDefault")) $("rc3LaunchDefault").innerHTML=pixelIcon("cannon",48)+round2Label("脉冲主炮 · 默认免费","Pulse Cannon · Free default");\n    $("launchWeapon").value = selectedLaunch;'],
    ['    $("launchPortrait").innerHTML =\n      pixelIcon(bodies[selectedLaunch], 84) +',
     '    $("launchPortrait").innerHTML =\n      pixelIcon(selectedLaunch, 64) +'],
    ['  $("pauseBtn").onclick = pause;',
     '  $("pauseBtn").onclick = pause;\n  if ($("rc3HomeArchive")) $("rc3HomeArchive").onclick=()=>showArchive("start");'],
  ];
  for (const [before,after] of changes) source=swap(source,before,after);
  source=section(source,'  const r3PreviewRoutes = ','  function r3CardPreviews', '');
  source=section(source,'        const pair = EVO.find(\n          ([id, passive]) => id === option.id || passive === option.id,',
    '        return (\n          \'<button class="skill \'',`        const hint = option.id === "repair" && g.rules.repairScalingVersion === 1
          ? "消耗本次升级 · 随战斗时间与船体上限增加" : "";
        const icon=option.id;
`);
  source=section(source,'    const cgRoute=cgDesktop()?routeProgress(', '    if (cgDesktop()) for (const button', '');
  source=section(source,'    $("upgradeHint").textContent = newProgression()', '  function canReroll()', `    $("upgradeHint").innerHTML=lottery
      ? round2Label("选择强化或补给","Choose equipment upgrades or supplies")
      : round2Label("选一项，继续出击","Choose one upgrade");
  }
`);
  source=section(source,'    const evo = EVO.find(([weapon]) => weapon === selectedLaunch);','    $("launchSummary").innerHTML',`
    const launchData=rc3Data(null);
    $("launchRoute").innerHTML=(window.SurvivorRC3?.recipe(selectedLaunch,launchData) || "")+
      (window.SurvivorRC3?.starterPreview(selectedLaunch,launchData) || "");
    if ($("rc3LaunchDefault")) $("rc3LaunchDefault").insertAdjacentHTML("beforeend",
      window.SurvivorRC3?.starterPreview("cannon",launchData) || "");
`);
  source=section(source,'    const archive = discoveredWeapons();\n    const remaining = FUSION.filter', '    $("r3ResultArchive").disabled',
    `    const voyageMode=summary.voyage?.endless ? "endless" : "standard";
    const conditions=summary.voyage?.conditions;
    const rule=conditions?.rule;
    const best=conditions && r5Board.entries(profile,voyageMode,rule,conditions.bracket)[0];
    window.SurvivorRC3?.result(summary,rc3Data(null),best);
`);
  return source;
}

function htmlVisual(html,variant) {
  const {skin,discovery}=variants[variant];
  html=swap(html,' r2-cinematic">',' r2-cinematic rc3-ui rc3-'+skin+'">');
  html=swap(html,'</head>','<link rel="stylesheet" href="./src/rc3-layout.css">'+
    (skin==="control" ? '' : '<link rel="stylesheet" href="./src/rc3-skin.css">')+'</head>');
  html=swap(html,'<button id="dockBtn" class="secondary">飞船整备</button>',
    '<button id="dockBtn" class="secondary">飞船整备</button><button id="rc3HomeArchive" class="darkbtn">'+
      label('武装图鉴','Weapon archive')+'</button>');
  if (discovery) html=section(html,'        <div class="cg-fusion-preview">','      </div>\n      <div class="r2-home-footer">','');
  html=swap(html,'        <p class="small" id="fusionGuide"></p><div id="cgRouteGuide" class="cg-route-guide" hidden><div id="cgRouteBasic"></div><div id="cgRouteUltimate"></div></div>','');
  html=section(html,'        <div class="subtitle">失物号待命</div>',
    '        <div class="audio-settings"',`
        <header class="rc3-pause-head"><span id="rc3PausePhase"></span><h2>${label('战术暂停','Tactical pause')}</h2></header>
        <div class="rc3-pause-grid">
        <div class="rc3-pause-data">
          <section class="rc3-pane"><h3>${label('当前航行','Voyage status')}</h3><dl id="rc3PauseStats"></dl></section>
          <section class="rc3-pane rc3-pause-kit"><h3>${label('在役武装','Installed equipment')}</h3>
            <div id="rc3PauseActive" class="rc3-kit" aria-label="Active weapons"></div>
            <div id="rc3PausePassive" class="rc3-kit" aria-label="Support modules"></div>
            <div id="rc3PauseUpgrades" class="rc3-kit" aria-label="Endless upgrades"></div>
            <strong id="rc3PauseName"></strong><div id="rc3PauseDetail"></div>
          </section>
        </div><section class="rc3-pause-actions rc3-pane">
        <button class="primary" id="resumeBtn">继续战斗</button>
`);
  html=swap(html,`        <button class="primary" id="resumeBtn">继续战斗</button>
        <button class="secondary" id="leaveBtn">结束本局并结算</button>
        <p class="small">切换应用或锁屏时自动暂停。</p>`,`
        <label class="rc3-motion"><input type="checkbox" id="rc3Motion"> ${label('减少动态效果','Reduce motion')}</label>
        <p class="small">${label('WASD / 方向键移动 · P 暂停 · 武器自动攻击','WASD / arrows to move · P to pause · Auto-fire')}</p>
        <button class="secondary" id="leaveBtn">结束本局并结算</button>
        </section></div>`);
  html=section(html,'        <h3><span data-i18n-skip><span class="r2-zh" lang="zh-CN">进化</span>',
    '        <button id="r3ArchiveClose"',`
        <nav id="rc3ArchiveTabs" aria-label="Weapon categories">
          ${[['rc3ArchiveArms','基础武装','Armaments'],['rc3ArchiveParts','配件','Support'],['r3Evolutions','进化','Evolutions'],['r3Fusions','融合','Fusions'],['rc3ArchiveEndless','无尽强化','Endless']].map(([id,zh,en],i)=>
            '<button type="button" class="secondary" data-pane="'+id+'" aria-controls="'+id+'" aria-pressed="'+(i===2)+'">'+label(zh,en)+'</button>').join('')}
        </nav>
        <ul id="rc3ArchiveArms" hidden></ul><ul id="rc3ArchiveParts" hidden></ul>
        <ul id="r3Evolutions"></ul><ul id="r3Fusions" hidden></ul><ul id="rc3ArchiveEndless" hidden></ul>
`);
  html=swap(html,'        <div class="dock-base">','        <div class="rc3-dock-grid"><figure class="rc3-dock-ship" aria-hidden="true"><img src="./assets/a01/hangar@2x.png" alt=""></figure><div><div class="dock-base">');
  html=swap(html,'        <div class="launch-prep">','        </div></div><div class="launch-prep">');
  html=swap(html,'        <div class="launch-portrait" id="launchPortrait"></div>',
    '        <div id="rc3LaunchDefault"></div><div class="launch-portrait" id="launchPortrait"></div>');
  html=swap(html,'        <p class="small"><span data-i18n-skip><span class="r2-zh" lang="zh-CN">航时 · 击落 · 零件</span><span class="r2-en" lang="en">Time · Kills · Scrap</span></span></p>','');
  html=swap(html,'          <h2 id="r5GateTitle">','          <span class="rc3-gate-stripes" aria-hidden="true"></span><h2 id="r5GateTitle">');
  html=swap(html,'<p id="r5GateBuild" class="r5-build"></p>',
    '<div id="r5GateBuild" class="r5-build"></div><p id="rc3GateHull"></p><div id="rc3GateDiscoveries"></div>');
  html=section(html,'<option value="thunderhive"','</select></label>\n        </div>','');
  html=swap(html,'        <p id="rcScoreHint" class="small">','        <p id="rcScoreHint" class="small" hidden>');
  html=swap(html,'    <script src="./src/game.js"></script>',
    '    <div id="rc3Discovery" role="status" hidden></div>\n    <script src="./src/rc3-icons.js"></script>\n'+
    '    <script src="./src/rc3-ui.js"></script>\n    <script src="./src/game.js"></script>');
  return html;
}

function label(zh,en) {
  return '<span data-i18n-skip><span class="r2-zh" lang="zh-CN">'+zh+'</span><span class="r2-en" lang="en">'+en+'</span></span>';
}

function build(out,variant) {
  const settings=variants[variant];
  assert(out && settings,"Usage: <new output directory> visual-a|visual-b|discovery|combined");
  const archive=path.join(design,"quality-rc2/packages/lostship-v070-rc2.zip");
  assert.equal(sha(fs.readFileSync(archive)),parentSha256);
  fs.mkdirSync(out);
  execFileSync("unzip",["-q",archive,"-d",out]);
  const read=file=>fs.readFileSync(path.join(out,file));
  const write=(file,data)=>fs.writeFileSync(path.join(out,file),data);
  const previous=JSON.parse(read("round5-manifest.json"));
  const {files,...inherited}=previous;
  const git=(...args)=>execFileSync("git",["-C",repo,...args],{encoding:"utf8"}).trim();
  const meta={...inherited,version:variant==="combined"?"0.7.0-rc3":"0.7.0-rc3-"+variant,
    review:"RC3",baseline:"fc6e9d7",rc3Skin:settings.skin,rc3Discovery:settings.discovery,
    parentSha256,commit:git("rev-parse","HEAD"),
    dirty:!!git("status","--porcelain","--",__filename,path.join(__dirname,"rc3"),art)};
  const runtime=applyVisual(read("src/game.js").toString());
  write("src/game.js",settings.discovery ? applyDiscovery(runtime) : runtime);
  write("index.html",htmlVisual(read("index.html").toString(),variant).replace(/window\.SurvivorBuild = \{[^\n]*\};/,
    "window.SurvivorBuild = "+JSON.stringify(meta)+";"));
  const assets=path.join(out,"assets/rc3");
  fs.cpSync(path.join(art,"generated"),assets,{recursive:true});
  fs.cpSync(path.join(art,"fonts"),path.join(assets,"fonts"),{recursive:true});
  fs.cpSync(path.join(art,"preview"),path.join(assets,"preview"),{recursive:true});
  const ids=JSON.parse(read("assets/rc3/index.json")).icons.map(icon=>icon.id);
  write("src/rc3-icons.js","globalThis.SurvivorRC3Icons = new Set("+JSON.stringify(ids)+");\n");
  for (const [file,output] of [["ui.js","rc3-ui.js"],["layout.css","rc3-layout.css"],["skin.css","rc3-skin.css"]])
    fs.copyFileSync(path.join(__dirname,"rc3",file),path.join(out,"src",output));
  const checked=[...Object.keys(files),"src/rc3-icons.js","src/rc3-ui.js","src/rc3-layout.css","src/rc3-skin.css","assets/rc3/index.json"];
  write("round5-manifest.json",JSON.stringify({...meta,
    files:Object.fromEntries(checked.map(file=>[file,sha(read(file))]))},null,2)+"\n");
}

if(require.main===module) build(process.argv[2],process.argv[3]||"combined");
module.exports={applyDiscovery,applyVisual,htmlVisual};
