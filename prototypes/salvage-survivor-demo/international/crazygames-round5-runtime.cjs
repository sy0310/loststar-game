const assert=require("node:assert/strict");
const {swap}=require("./crazygames-round3-rules.cjs");
const {ruleset}=require("./crazygames-round5-board.cjs");

const curves=["standard","E1","E2","E3"];
const growths=["EG0","EG1","EG2","EG1B","EG2B"];
const runtime=`
  const r5Curves = ${JSON.stringify(curves)};
  const r5Growths = ${JSON.stringify(growths)};
  const r5Board= (RECORDS)();
  const r5Stages = [
    ["深空追击","Deep-space pursuit",1200],
    ["精英围攻","Elite siege",1500],
    ["舰队封锁","Fleet blockade",1800],
    ["极限战场","Extreme front",2400],
    ["深空战线","Deep-space front",2700],
  ];
  const r5Options = {
    r5Power:["输出校准","Weapon tuning","伤害","damage",.05,"cannon"],
    r5Drive:["矢量推进","Vector drive","移动速度","movement speed",.025,"shield"],
    r5Repair:["修复增压","Repair tuning","修理舱效率","repair-pod efficiency",.05,"repairpod"],
  };
  let r5Busy=false;
  const r5Open = (game=g) => game?.r5?.phase==="endless";
  const r5Text=(zh,en)=>document.documentElement?.lang==="en" ? en : zh;
  let r5BestBoard, r5BestGroup, r5BestRow;
  function r5PersonalBest() {
    const board=profile.voyages, conditions=g.r5.conditions;
    const group=conditions.rule+":"+conditions.bracket;
    if (board!==r5BestBoard || group!==r5BestGroup) {
      r5BestBoard=board;
      r5BestGroup=group;
      r5BestRow=r5Board.entries(profile,"endless",conditions.rule,conditions.bracket)[0];
    }
    return r5BestRow;
  }
  function r5RuleKey(rules) {
    return ["r5.1",rules.r5Balance,rules.r5Endless,rules.r5Growth].join("/");
  }
  function r5Reset() {
    const refitted=Boolean(profile.hull || profile.gun || g.engineering.thrusters ||
      g.engineering.salvage || g.engineering.plating);
    const reserved=g.launchWeapon!=="cannon";
    g.r5={phase:"standard",standard:null,tier:0,surge:false,nextSpecial:975,specialIndex:0,
      upgrades:{},recordAnnounced:false,conditions:{rule:r5RuleKey(g.rules),
        bracket:refitted?(reserved?"refitted-reserved":"refitted"):(reserved?"reserved":"zero"),
        starter:g.launchWeapon,date:Date.now()}};
  }
  function r5Validate(game) {
    if (!game) return false;
    const rules=runRules(game), state=game.r5;
    if (rules.r5Endless===undefined) return state===undefined && rules.r5Growth===undefined;
    if (!r5Curves.includes(rules.r5Endless) || !r5Growths.includes(rules.r5Growth) ||
        !r5Balance(game) || !state || !["standard","gate","endless"].includes(state.phase) ||
        state.conditions?.rule!==r5RuleKey(rules) || state.conditions?.starter!==game.launchWeapon ||
        !["zero","reserved","refitted","refitted-reserved"].includes(state.conditions?.bracket) ||
        !Number.isFinite(state.conditions.date) || state.conditions.date<0 ||
        !Number.isFinite(state.nextSpecial) || state.nextSpecial<900 ||
        !Number.isSafeInteger(state.specialIndex) || state.specialIndex<0 ||
        !Number.isInteger(state.tier) || state.tier<0 || state.tier>12 ||
        typeof state.surge!=="boolean" || typeof state.recordAnnounced!=="boolean" ||
        !state.upgrades || Array.isArray(state.upgrades) ||
        Object.entries(state.upgrades).some(([id,rank]) => !r5Spec(id,game) ||
          !Number.isInteger(rank) || rank<1 || rank>5)) return false;
    if (state.phase==="standard") return !state.standard && game.mode!=="r5Gate";
    if (!state.standard || state.standard.time!==900 || !state.standard.complete ||
        !r5Board.valid(r5Board.normalize("snapshot","standard",state.standard,state.conditions))) return false;
    if (state.phase==="gate") return game.mode==="r5Gate" && game.time===900;
    return rules.r5Endless!=="standard" && game.mode!=="r5Gate" && game.time>=900;
  }
  function r5Stats(game, complete, reason) {
    return {time:game.time,kills:game.kills,level:game.level,credits:game.credits,
      complete,bosses:game.metrics.killed.boss || 0,threat:game.r5.tier,reason,date:Date.now(),
      active:{...game.active},passive:{...game.passive},evolved:{...game.evolved},
      fused:{...game.fused},upgrades:{...game.r5.upgrades}};
  }
  function r5Voyage(game, reason) {
    if (!game.r5) return undefined;
    return {
      conditions:game.r5.conditions, standard:game.r5.standard || r5Stats(game,false,reason),
      endless:r5Open(game) ? r5Stats(game,true,reason) : null,
    };
  }
  async function r5ReachGate() {
    if (!g.r5) return finish(true);
    if (g.mode!=="play" || g.r5.phase!=="standard" || g.p.hp<=0) return;
    g.r5.standard=r5Stats(g,true,"complete");
    if (runRules().r5Endless==="standard") return finish(true);
    g.r5.phase="gate";
    setMode("r5Gate");
    r5ShowGate();
    playSound("victory");
    void saveCheckpoint();
  }
  function r5ShowGate() {
    const stat=g.r5.standard;
    $("r5GateNumbers").textContent=[fmt(stat.time),stat.kills,stat.credits].join(" · ");
    $("r5GateBuild").textContent=[...Object.values(stat.evolved),...Object.keys(stat.fused)]
      .map(id=>NAMES[id] || id).join(" · ");
    const best=r5PersonalBest();
    $("r5GateBest").innerHTML=round2Label("最长航行 ","Best voyage ")+fmt(best?.time || 0);
    $("pauseBtn").hidden=true;
  }
  async function r5Continue() {
    if (r5Busy || actionBusy || runDetached || g?.mode!=="r5Gate") return false;
    r5Busy=true;
    actionBusy=true;
    const world=g;
    $("r5Continue").disabled=$("r5Return").disabled=true;
    try {
      unlockAudio();
      world.r5.phase="endless";
      world.mode="pause";
      if (world.persisted && !await saveCheckpoint()) {
        world.r5.phase="gate";
        world.mode="r5Gate";
        return false;
      }
      setMode("play");
      updateHud(true);
      playSound("boss",{strength:.38});
      notify(r5Text("无尽航行开始","Endless voyage begins"));
      return true;
    } finally {
      r5Busy=false;
      actionBusy=false;
      $("r5Continue").disabled=$("r5Return").disabled=false;
    }
  }
  function r5Return() {
    if (!r5Busy && !actionBusy && g?.mode==="r5Gate") void finish(true,true);
  }
  function r5StageIndex(seconds) {
    return seconds>=2400 ? 4 : seconds>=1800 ? 3 : seconds>=1500 ? 2 : seconds>=1200 ? 1 : 0;
  }
  function r5NextTier(seconds) {
    return r5StageIndex(seconds)<4 ? r5Stages[r5StageIndex(seconds)][2]
      : 2400+(Math.floor((seconds-2400)/300)+1)*300;
  }
  function r5Threat() {
    if (!r5Open()) return;
    const elapsed=g.time-900, phase=r5StageIndex(g.time);
    const curve=g.rules.r5Endless;
    const surge=curve==="E3" && elapsed%210>=90 && elapsed%210<160;
    const tier=Math.min(12,phase+1+Math.max(0,Math.floor((g.time-2400)/300)));
    if (tier!==g.r5.tier || surge!==g.r5.surge) {
      g.r5.tier=tier;
      g.r5.surge=surge;
      if (tier>1) playSound("boss",{strength:.25});
      g.metrics.events.push({kind:"r5Threat",time:g.time,tier,surge});
    }
    if (g.time >= g.r5.nextSpecial && g.enemy.length<B.maxEnemies-1) {
      const boss=phase>=2 && g.r5.specialIndex%3===1 && !g.enemy.some(enemy=>enemy.t==="boss" && enemy.hp>0);
      const elite=["hunter","raider","warden","reaver","hive"];
      const fleet=["weaver","ark","judicator","core"];
      const serial=g.r5.specialIndex;
      const visitor=spawnEnemy(boss?"boss":"elite",Math.min(4,2+phase),
        elite[(serial+phase)%elite.length],fleet[(serial+phase)%fleet.length]);
      if (visitor) {
        g.r5.specialIndex++;
        g.r5.nextSpecial=g.time+Math.max(62,118-phase*10-(surge?12:0));
        g.metrics.events.push({kind:boss?"boss":"elite",time:g.time,identity:visitor.bossProfile || visitor.eliteProfile});
        playSound("boss",{strength:.42});
      }
    }
    if (g.metrics.events.length>280) {
      const discoveries=g.metrics.events.filter(event=>event.kind==="evo" || event.kind==="fusion");
      g.metrics.events=[...new Map([...discoveries,...g.metrics.events.slice(-195)]
        .map(event=>[event.kind+":"+event.id+":"+event.time,event])).values()];
    }
    const prior=r5PersonalBest();
    if (!g.r5.recordAnnounced && prior?.time && g.time>=prior.time+1) {
      g.r5.recordAnnounced=true;
      notify(r5Text("新的航行纪录！","New voyage record!"));
      playSound("upgrade");
    }
  }
  function r5CurveScale() {
    if (!r5Open()) return 0;
    const elapsed=Math.max(0,g.time-900), stage=r5StageIndex(g.time);
    if (g.rules.r5Endless==="E1") return Math.min(1.25,elapsed/2100);
    if (g.rules.r5Endless==="E2") return Math.min(1.42,stage*.18+elapsed/3900+(elapsed%160>105?.15:0));
    return Math.min(1.65,stage*.19+elapsed/3450+(g.r5.surge?.32:0));
  }
  function r5Spec(id,game=g) {
    if (Object.hasOwn(r5Options,id)) return r5Options[id];
    const fusion=id.startsWith("r5Tune-") ? id.slice(7) : "";
    return game.fused[fusion] ? [NAMES[fusion]+"校准","Fusion tuning","专属命中伤害","fusion hit damage",.075,fusion] : null;
  }
  function r5Amount(rank,base) {
    return base * (1-Math.pow(.78,rank))/.22;
  }
  function r5GrowthOptions(game) {
    if (!r5Open(game) || game.rules.r5Growth==="EG0" || game.upgradeSource ||
        !(game.level>=23 && (Object.keys(game.fused).length || Object.values(game.active).filter(rank=>rank===5).length>=2))) return [];
    const options=Object.keys(r5Options);
    if (!game.active.repairpod) options.splice(options.indexOf("r5Repair"),1);
    if (["EG2","EG2B"].includes(game.rules.r5Growth))
      Object.keys(game.fused).forEach(id=>options.unshift("r5Tune-"+id));
    return options.filter(id=>(game.r5.upgrades[id] || 0)<5)
      .map(id=>({kind:"r5Growth",id,level:(game.r5.upgrades[id] || 0)+1}));
  }
  function r5ScheduledGrowth(options,slot) {
    if (slot!==2 || g.level%3!==0 || !["EG1B","EG2B"].includes(g.rules.r5Growth)) return null;
    const cards=options.filter(option=>option.kind==="r5Growth");
    const preferSpecialty=g.level%6===0;
    const preferred=cards.filter(card=>card.id.startsWith("r5Tune-")===preferSpecialty);
    const choices=preferred.length ? preferred : cards;
    return choices.length ? choices[Math.floor(g.level/3)%choices.length] : null;
  }
  function r5Card(option,index) {
    const [zh,en,label,desc,factor,icon]=r5Spec(option.id);
    const to=Math.round(r5Amount(option.level,factor)*1000)/10;
    return '<button class="skill r5-growth" data-pick="'+index+'"><span class="ico">'+pixelIcon(icon,40)+
      '</span><div><h3>'+round2Label(zh,en)+'</h3><p>'+round2Label(label+'累计 +'+to+'%',desc+' total +'+to+'%')+
      '</p></div><span class="rank">'+option.level+'/5</span></button>';
  }
  function r5EnhanceDamage(source,amount) {
    if (!r5Open()) return amount;
    const id=source==="hive" ? "thunderhive" : source;
    const common=r5Amount(g.r5.upgrades.r5Power || 0,.05);
    const focus=r5Amount(g.r5.upgrades["r5Tune-"+id] || 0,.075);
    return amount*(1+common+focus);
  }
  function r5ShowBoard(from) {
    r5BoardBack=from || r5BoardBack;
    const mode=$("r5BoardMode").value, bracket=$("r5BoardBracket").value, route=$("r5BoardRoute").value;
    for (const option of $("r5BoardScreen").querySelectorAll("option[data-zh]"))
      option.textContent=r5Text(option.dataset.zh,option.dataset.en);
    const options=$("r5BoardRule");
    const current=options.value;
    const rules=[...new Set((profile.voyages?.entries || []).map(row=>row.rule))].sort().reverse();
    if (!rules.length) rules.push(r5RuleKey({r5Balance:"ARM",r5Endless:"CURVE",r5Growth:"GROWTH"}));
    options.replaceChildren(...rules.map(value=>{
      const option=document.createElement("option");
      option.value=value; option.textContent=value; return option;
    }));
    options.value=rules.includes(current)?current:rules[0];
    const rows=r5Board.entries(profile,mode,options.value,bracket,route), table=$("r5Scores");
    table.replaceChildren();
    for (const result of rows) {
      const row=document.createElement("tr");
      const latest=storeView?.lastResult?.id===result.id;
      if (latest) row.dataset.latest="true";
      const labels=result.fusions.map(key=>NAMES[key]);
      const detail=Object.entries(result.active || {}).map(([id,n])=>(NAMES[id] || id)+" "+n)
        .concat(Object.entries(result.passive || {}).map(([id,n])=>(NAMES[id] || id)+" "+n),
          result.evolutions.map(id=>NAMES[id] || id), labels,
          Object.entries(result.upgrades || {}).map(([id,n])=>{
            const generic=r5Options[id];
            const fusion=id.slice(7);
            const name=generic ? r5Text(generic[0],generic[1]) : (NAMES[fusion] || fusion)+r5Text("校准"," tuning");
            return name+" "+n;
          }));
      for (const text of [fmt(result.time), result.kills, result.level, result.bosses, result.threat,labels.join(" + ") || "—",detail.join(" · ")]) {
        const cell=document.createElement("td");
        cell.textContent=text; row.append(cell);
      }
      const receipt=document.createElement("td");
      const state=result.mode==="standard" && result.complete ? r5Text("标准达成","Standard cleared")
        : result.reason==="returned" ? r5Text("主动返航","Returned") : r5Text("船体失守","Ship lost");
      const date=result.date ? new Date(result.date).toLocaleDateString(document.documentElement.lang) : "—";
      const starter=result.starter==="unknown" ? "—" : (NAMES[result.starter] || result.starter);
      receipt.textContent=[state,date,starter,...(latest?[r5Text("最近一局","Latest voyage")]:[])].join(" · ");
      row.append(receipt);
      table.append(row);
    }
    $("r5Best").textContent=rows.length ? fmt(rows[0].time) : "—";
    $("r5NoRecord").hidden=rows.length>0;
    hideAll();
    $("r5BoardScreen").hidden=false;
  }
  let r5BoardBack="start";
  function r5Hud() {
    const panel=$("r5Threat");
    panel.hidden=!r5Open();
    if (!r5Open()) return;
    const [zh,en]=r5Stages[r5StageIndex(g.time)];
    const best=r5PersonalBest();
    const key=[g.r5.tier,zh,g.r5.surge,r5NextTier(g.time),best?.time].join("/");
    if (panel.dataset.key===key) return;
    panel.dataset.key=key;
    panel.innerHTML=round2Label("无尽 · "+zh+" · 威胁 "+g.r5.tier+" · 下阶段 "+fmt(r5NextTier(g.time)),
      "Endless · "+en+" · Threat "+g.r5.tier+" · Next "+fmt(r5NextTier(g.time)))+
      (best ? " · "+round2Label("最佳 ","Best ")+fmt(best.time) : "");
  }
`;

function voyage(source, curve, growth) {
  assert(curves.includes(curve)&&growths.includes(growth));
  const arm=source.match(/r5Balance: "([^"]+)"/)?.[1];
  assert(arm,"Select standard rules first");
  const edit=(from,to)=>{source=swap(source,from,to);};
  edit("  const r5StandardArms =",runtime.replace("RECORDS",()=>String(ruleset))
    .replace('"ARM"',JSON.stringify(arm)).replace('"CURVE"',JSON.stringify(curve))
    .replace('"GROWTH"',JSON.stringify(growth))+"\n  const r5StandardArms =");
  edit('        r5Balance: "'+arm+'",','        r5Balance: "'+arm+'",\n        r5Endless: "'+curve+'",\n        r5Growth: "'+growth+'",');
  edit('    g.active = { [g.launchWeapon]: 1 };','    g.active = { [g.launchWeapon]: 1 };\n    r5Reset();');
  edit('"dock", "launchPicker", "r3Archive"','"dock", "launchPicker", "r3Archive", "r5Gate", "r5BoardScreen"');
  edit('if (["upgrade", "pause", "results"].includes(mode))','if (["upgrade", "pause", "results", "r5Gate"].includes(mode))');
  edit('mode === "results" || mode === "settling";','mode === "results" || mode === "settling" || mode === "r5Gate";');
  edit('  const fmt = (s) =>\n    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;',
    `  const fmt = s => {
    const seconds=String(Math.floor(s%60)).padStart(2,"0");
    if (s<3600) return String(Math.floor(s/60)).padStart(2,"0")+":"+seconds;
    return Math.floor(s/3600)+":"+String(Math.floor(s/60)%60).padStart(2,"0")+":"+seconds;
  };`);
  edit('    if (g.time >= runRules().runSeconds) {\n      void finish(true);',
    '    if (!r5Open() && g.time >= runRules().runSeconds) {\n      void r5ReachGate();');
  edit('    dt = Math.min(dt, runRules().runSeconds - g.time);',
    '    if (!r5Open()) dt = Math.min(dt, runRules().runSeconds - g.time);');
  edit('    if (g.time >= runRules().runSeconds) {\n      updateHud(true);',
    '    if (!g.r5 && g.time >= runRules().runSeconds) {\n      updateHud(true);');
  edit('    if (g.mode === "play" && g.time >= runRules().runSeconds) void finish(true);',
    '    if (g.mode === "play" && !r5Open() && g.time >= runRules().runSeconds) void r5ReachGate();');
  edit('      g.p.x += (dx / Math.max(1, magnitude)) * g.p.speed * dt;\n      g.p.y += (dy / Math.max(1, magnitude)) * g.p.speed * dt;',
    `      const speed=g.p.speed*(1+r5Amount(g.r5?.upgrades.r5Drive || 0,.025));
      g.p.x += (dx / Math.max(1, magnitude)) * speed * dt;
      g.p.y += (dy / Math.max(1, magnitude)) * speed * dt;`);
  edit('    wave(dt);','    r5Threat();\n    wave(dt);');
  edit('        g.time /\n          (assaultCombat()', '        (r5Open() ? 900 : g.time) /\n          (assaultCombat()');
  edit('Math.max(0, g.time - B.assault.lateHealthAfter) ** 2',
    'Math.max(0, (r5Open()?900:g.time) - B.assault.lateHealthAfter) ** 2');
  edit('    if (stream?.side !== undefined) {','    const pressure=r5CurveScale();\n    if (pressure) { enemy.hp=enemy.maxhp=Math.round(enemy.maxhp*(1+pressure)); enemy.speed*=1+Math.min(.18,pressure*.13); }\n    if (stream?.side !== undefined) {');
  edit('(lateRule("pace") ? 1 + .15 * r5Pace() * clamp((g.time-480)/225,0,1) : 1);',
    '(lateRule("pace") ? 1 + .15 * r5Pace() * clamp((g.time-480)/225,0,1) : 1) *\n        (1-Math.min(.29,r5CurveScale()*.19));');
  edit('1 + Math.max(0, g.time - 300) / 1800;', '1 + Math.max(0, (r5Open()?900:g.time) - 300) / 1800;\n    if (r5Open()) amount *= 1 + Math.min(.52,r5CurveScale()*.32);');
  edit('dt * (r5Balance()?.pressure && g.time >= 660 &&',
    'dt * (r5Open() && enemy.t !== "boss" ? 1+Math.min(.25,r5CurveScale()*.16) : r5Balance()?.pressure && g.time >= 660 &&');
  edit('B.sustain.repairPerSecond[g.active.repairpod] * dt * r5RepairFactor(),',
    'B.sustain.repairPerSecond[g.active.repairpod] * dt * r5RepairFactor() * (1+r5Amount(g.r5?.upgrades.r5Repair || 0,.05)),');
  edit('let damage = Math.max(1, amount * (1 + 0.13 * passivePower("lens")));',
    'let damage = Math.max(1, r5EnhanceDamage(source,amount) * (1 + 0.13 * passivePower("lens")));');
  edit('    g.bossRewards.ids.push(enemy.id);',
    `    if (r5Open() && g.bossRewards.ids.length >= 32) {
      const index=g.bossRewards.ids.findIndex(id=>id!==g.upgradeSource?.id && !g.bossRewards.pending.some(reward=>reward.id===id));
      if (index>=0) g.bossRewards.ids.splice(index,1);
    }
    g.bossRewards.ids.push(enemy.id);`);
  edit('    return options;\n  }\n  function validEliteLoot','    return options.concat(r5GrowthOptions(game));\n  }\n  function validEliteLoot');
  edit('        const round2Fire = recommendation?.kind',
    `        const scheduled=r5ScheduledGrowth(available,picks.length);
        if (scheduled) { add(scheduled); break; }
        const round2Fire = recommendation?.kind`);
  edit('    for (const id of ["repair", "reserveShield", "salvage"])\n      add({ id, kind: "bonus", level: 0 });',
    '    for (const option of r5GrowthOptions(g)) add(option);\n    for (const id of ["repair", "reserveShield", "salvage"])\n      add({ id, kind: "bonus", level: 0 });');
  edit('      .map((option, index) => {\n        if (option.kind === "cache")',
    '      .map((option, index) => {\n        if (option.kind === "r5Growth") return r5Card(option,index);\n        if (option.kind === "cache")');
  edit('    else if (option.kind === "evo") g.evolved[option.source] = option.id;',
    '    else if (option.kind === "r5Growth") g.r5.upgrades[option.id]=option.level;\n    else if (option.kind === "evo") g.evolved[option.source] = option.id;');
  edit('    } else if (option.id === "repair")\n      notify(', '    } else if (option.kind === "r5Growth")\n      notify(r5Text("无尽强化已装载","Endless upgrade installed"));\n    else if (option.id === "repair")\n      notify(');
  edit('      time: g.time,\n      endTime: runRules().runSeconds,',
    '      time: g.time,\n      voyage:r5Voyage(g,withdrawn?"returned":victory?"complete":"lost"),\n      endTime: runRules().runSeconds,');
  edit('          victory: false,\n          bossKilled: old.bossKilled,',
    '          victory: Boolean(old.r5?.standard),\n          voyage:r5Voyage(old,"returned"),\n          bossKilled: old.bossKilled,');
  edit('game.mode = g.mode === "upgrade" ? "upgrade" : "pause";','game.mode = ["upgrade","r5Gate"].includes(g.mode) ? g.mode : "pause";');
  edit('!["pause", "upgrade"].includes(game.mode) ||','!["pause", "upgrade", "r5Gate"].includes(game.mode) ||');
  edit('      game.time > rules.runSeconds','      !r5Validate(game) ||\n      (!r5Open(game) && game.time > rules.runSeconds)');
  edit('!["play", "pause", "upgrade"].includes(g.mode) ||','!["play", "pause", "upgrade", "r5Gate"].includes(g.mode) ||');
  edit('        setMode("upgrade");\n      } else {','        setMode("upgrade");\n      } else if (g.mode==="r5Gate") {\n        setMode("r5Gate"); r5ShowGate();\n      } else {');
  edit('      $("pauseBtn").hidden = false;\n      lastFrame', '      $("pauseBtn").hidden = g.mode==="r5Gate";\n      lastFrame');
  edit('    $("timeLabel").textContent = fmt(g.time);','    $("timeLabel").textContent = fmt(g.time);\n    r5Hud();');
  edit('    $("resultDesc").textContent = summary.victory','    $("resultDesc").textContent = summary.victory');
  edit('    const encounters = summary.encounters || [];',`    if (summary.voyage?.endless) {
      $("resultTitle").innerHTML=round2Label("无尽星海 · "+fmt(summary.time),"Endless voyage · "+fmt(summary.time));
      $("resultDesc").innerHTML=round2Label("标准航行已完成","Standard voyage completed");
    }
    const encounters = summary.encounters || [];`);
  edit('  $("startBtn").onclick = reset;',`  $("r5Records").onclick=()=>r5ShowBoard("start");
  $("r5ResultRecords").onclick=()=>r5ShowBoard("results");
  $("r5BoardBack").onclick=()=>r5BoardBack==="results"?showResults(storeView?.lastResult):showStart();
  for (const id of ["r5BoardMode","r5BoardRule","r5BoardBracket","r5BoardRoute"])
    $(id).onchange=()=>r5ShowBoard();
  $("r5Continue").onclick=r5Continue;
  $("r5Return").onclick=r5Return;
  $("startBtn").onclick = reset;`);
  edit('      start: reset,','      r5Continue,r5Return,\n      start: reset,');
  edit('    for (let x = xStart; x - size.width / 2 < VW; x += size.width) {',
    `    const parity = (axis,period) => Math.floor((center[axis] - (worldMotion.matches ? 0 : camera[axis]*depth))/period);
    let column = parity("x",size.width) - 1;
    for (let x=xStart; x-size.width/2<VW; x+=size.width,column++) {`);
  edit('      for (let y = yStart; y - size.height / 2 < VH; y += size.height) {',
    `      let row=parity("y",size.height)-1;
      for (let y=yStart; y-size.height/2<VH; y+=size.height,row++) {`);
  edit('        art.draw(ctx, id, x, y, { scale: size.scale, alpha });',
    `        ctx.save();
        ctx.translate(Math.round(x),Math.round(y));
        ctx.scale(Math.abs(column%2) ? -1 : 1,Math.abs(row%2) ? -1 : 1);
        art.draw(ctx,id,0,0,{scale:size.scale,alpha});
        ctx.restore();`);
  edit('    // Tiling uses an integer destination period in both directions so there is no fractional seam.\n    const scale = Math.ceil(Math.max(VW / width, VH / height) * 40) / 40;',
    `    // The 640 × 360 art uses centered anchors. Both scaled dimensions must be even,
    // so rounded centers meet at whole-pixel edges on either side of a mirrored tile.
    const scale = Math.ceil(Math.max(VW / width, VH / height) * 20) / 20;`);
  edit('    const index = Math.min(worldScenes.length - 1, Math.floor(second / 180));',
    `    const index = r5Open() ? (r5StageIndex(second)+4)%worldScenes.length
      : Math.min(worldScenes.length - 1, Math.floor(second / 180));`);
  edit('    const linear = worldMotion.matches || index === 0 ? 1 :','    const linear = r5Open() || worldMotion.matches || index === 0 ? 1 :');
  return source;
}
module.exports={voyage,curves,growths};
