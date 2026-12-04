#!/usr/bin/env node
/* Ordinary, zero-refit fixed-step runs using packaged game modules. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { Worker, isMainThread, parentPort, workerData } = require("node:worker_threads");
const { availableParallelism } = require("node:os");
const { createModel } = require("../tests/model-harness.cjs");
const { steer, inputDirections } = require("../tests/capture-v065.cjs");

const policies = ["random", "first", "firepower", "recipe", "mixed"];
const routes = [
  { id:"thunderhive", actives:["drone","arc"], passives:["lock","capacitor"], evolutions:["hunterswarm","chainstorm"] },
  { id:"blastwheel", actives:["missile","blade"], passives:["cooler","magnet"], evolutions:["meteorbarrage","spiralsaw"] },
  { id:"eventhorizon", actives:["prism","gravity"], passives:["refraction","singularity"], evolutions:["kaleidoscope","collapse"] },
  { id:"ionbastion", actives:["cannon","shield"], passives:["lens","armor"], evolutions:["piercebeam","reactiveaegis"] },
];
const weapons = ["cannon","drone","arc","missile","blade","prism","gravity"];
const affinity = Object.fromEntries(routes.flatMap(({ actives, passives }) => actives.map((active, i)=>[passives[i],active])));
const thresholds = [10,30,60,120,180,240,300,600,900];
const compass = ["d","s","a","w"];
const viewport = {width:907,height:510};

function seedSet(set, count) {
  const seeds = set === "exploration" ? [413,92,38191].slice(0,count) : [];
  const base = {exploration:18000, validation:36000, endurance:72000}[set];
  for (let i = 1; seeds.length < count; i++) {
    const seed = (base + 7919 * i) >>> 0;
    if (!seeds.includes(seed)) seeds.push(seed);
  }
  return seeds;
}

function pickerRng(seed) {
  let state = (seed ^ 0xB17E6E39) >>> 0;
  return () => {
    state = (Math.imul(state,1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function pressure(option, g) {
  if (option.kind === "fusion") return 100;
  if (option.kind === "evo") return 80;
  if (option.kind === "cache") return 20 + option.grants.reduce((sum,item)=>sum + item.level-item.from,0);
  if (option.kind === "active" && weapons.includes(option.id)) {
    const rank = g.active[option.id] || 0;
    if (rank === 0) return 12 + (option.id === "arc" || option.id === "drone" ? 2 : 0);
    return 11 + (rank <= 2 ? 3 : rank < 4 ? 2 : 0);
  }
  if (option.kind === "passive" && affinity[option.id] && g.active[affinity[option.id]]) {
    if (option.id === "armor") return 4 + (g.p.hp < g.p.maxhp * .55 ? 5 : 0);
    if (option.id === "magnet") return 4;
    return 5;
  }
  if (option.id === "repairpod" || option.id === "repair") return g.p.hp < g.p.maxhp * .5 ? 9 : 0;
  if (option.id === "shield" || option.id === "reserveShield") return 4;
  return 0;
}

function routeScore(option, g, route) {
  if (option.id === route.id) return 120;
  if (route.evolutions.includes(option.id)) return 90;
  const grant = option.grants?.filter(({id})=>route.actives.includes(id)||route.passives.includes(id));
  if (grant?.length) return 24 + grant.reduce((sum,item)=>sum+item.level-item.from,0);
  if (route.actives.includes(option.id)) return g.active[option.id] ? 23 : 27;
  if (route.passives.includes(option.id)) {
    const active = route.actives[route.passives.indexOf(option.id)];
    return g.active[active] ? 19 : 6;
  }
  return 0;
}

function choose(g, policy, random, route) {
  const offers = g.presented;
  if (policy === "first") return 0;
  if (policy === "random") return Math.floor(random()*offers.length);
  const repair = offers.findIndex(({id})=>id==="repair");
  if (repair >= 0 && g.p.hp < g.p.maxhp*.32) return repair;
  let best = -Infinity;
  let index = 0;
  for (const [i, option] of offers.entries()) {
    let score = pressure(option,g);
    if (route) score += routeScore(option,g,route);
    if (policy === "recipe") score += option.recipeRecommended ? 20 : 0;
    if (policy === "mixed") {
      score += option.recipeRecommended ? (weapons.filter(id=>g.active[id]).length<2 ? 2 : 8) : 0;
      score += option.firepowerRecommended ? 1 : 0;
      if (option.id === "repair" && g.p.hp < g.p.maxhp*.54) score += 14;
    }
    if (score > best) { best=score; index=i; }
  }
  return index;
}

function measure(g) {
  return { level:g.level,kills:g.kills,hp:g.p.hp,enemies:g.enemy.length,xp:g.xp,
    collectedXp:g.metrics.collectedXP, credits:g.credits,
    attackCount:weapons.filter(id=>g.active[id]).length + Object.keys(g.fused).length };
}

async function run(q, job, cap, hooks = {}) {
  const g = q.startModel(job.seed, job.starter ? { launchPlan:{weapon:job.starter} } : {});
  hooks.prepare?.(q,g);
  const random = pickerRng(job.seed);
  const route = routes.find(({id})=>id===job.route);
  const decisions = [];
  const milestones = {};
  const builds = {};
  const progress = Object.fromEntries(routes.map(x=>[x.id,{ obtained:[null,null], max:[null,null],
    evolved:[null,null], bothEvolved:null, firstOffer:null, fused:null }]));
  let cursor=0, direction=-1, aimAt=0, clock=0;
  let firstFire=null, firstThreat=null, lastKillAt=0, largestKillGap=0;
  let lastHitAt=0, lastDamage=0, largestDamageGap=0;
  let fusionWindow=null;
  let eligibleLoot=0, missedEligibleLoot=0;
  const checkpoints=hooks.checkpoints || thresholds;
  while (g.time < cap-1e-6 && (["play","upgrade"].includes(g.mode) || hooks.gate && g.mode==="r5Gate")) {
    if (g.mode==="r5Gate") {
      await hooks.gate(q,g);
      continue;
    }
    for (const data of routes) {
      const state=progress[data.id];
      data.actives.forEach((id,i)=>{
        if (g.active[id] && state.obtained[i]===null) state.obtained[i]=g.time;
        if (g.active[id]===5 && state.max[i]===null) state.max[i]=g.time;
        if (g.evolved[id] && state.evolved[i]===null) state.evolved[i]=g.time;
      });
      if (state.bothEvolved===null && state.evolved.every(x=>x!==null)) state.bothEvolved=g.time;
      if (g.fused[data.id] && state.fused===null) state.fused=g.time;
    }
    if (g.mode==="upgrade") {
      const options=g.presented;
      if ((job.arm === "P4" || job.allowTarget) && !g.round2Focus && (route || ["recipe", "mixed"].includes(job.policy))) {
        const target = route || routes.filter(({ id }) => !g.fused[id]).sort((a, b) =>
          b.actives.reduce((sum,id)=>sum+(g.active[id]||0),0) - a.actives.reduce((sum,id)=>sum+(g.active[id]||0),0)
        )[0];
        if (target && g.level >= 3) q.setGrowthRoute(target.actives[0]);
      }
      const selection=(hooks.choose || choose)(g,job.policy,random,route);
      for (const data of routes) if (options.some(({id})=>id===data.id)) progress[data.id].firstOffer ??=g.time;
      const ready = routes.flatMap(({actives, passives, evolutions})=>actives.flatMap((id,i)=>
        g.active[id]===5 && g.passive[passives[i]]===5 && !g.evolved[id] ? [evolutions[i]] : []));
      const advanced = options.some(o=>o.kind==="evo"||o.kind==="fusion");
      if (ready.length && g.upgradeSource?.kind==="boss") {
        eligibleLoot++;
        if (!advanced) missedEligibleLoot++;
      }
      const chosen=options[selection];
      assert(chosen,"No legal selection");
      if (chosen.kind === "fusion" && !fusionWindow)
        fusionWindow={ id:chosen.id, started:g.time, kills:g.kills, totalDamage:g.metrics.damage[chosen.id]||0, after:null };
      decisions.push({
        time:g.time,kind:chosen.kind,pick:chosen.id, recommended:chosen.recipeRecommended===true,
        firepower:chosen.firepowerRecommended===true,
        options:options.map(({id,kind,recipeRecommended,firepowerRecommended})=>[id,kind,
          recipeRecommended===true?2:firepowerRecommended===true?1:0]),
        source:g.upgradeSource?.kind ?? "level",ready:g.upgradeSource?.kind==="boss" ? ready : [],
        advanced:g.upgradeSource?.advancedRoll ?? null,pity:g.upgradeSource?.round2Pity ?? false,
        loot:g.upgradeSource?.loot ?? null,
        active:{...g.active},passive:{...g.passive},
      });
      if (!q.select(selection)) throw Error("Legal selection rejected: "+JSON.stringify({job,selection,chosen}));
      continue;
    }
    if (hooks.input) {
      if (g.time >= aimAt) {
        const input=hooks.input(g,direction,{...viewport,hudTop:105});
        direction=input.direction;
        g.keys=input.keys;
        aimAt=g.time+input.interval;
      }
    } else if (job.policy === "first" || job.policy==="random") {
      const d = Math.floor(g.time / 1.3) % compass.length;
      g.keys = {[compass[d]]:true};
    } else if (g.time >= aimAt) {
      direction=(hooks.steer || steer)(g,direction,true,{...viewport,hudTop:105});
      g.keys=Object.fromEntries((inputDirections[direction] || []).map(key=>[key,true]));
      aimAt=g.time+.35;
    }
    q.step(Math.min(.45, cap-g.time));
    hooks.sample?.(g);
    if (firstFire===null && Object.keys(g.metrics.shots).some(id=>id==="pulse"||weapons.includes(id))) firstFire=g.time;
    if (firstThreat===null && g.enemy.some(enemy=>Math.hypot(enemy.x-g.p.x,enemy.y-g.p.y)<230)) firstThreat=g.time;
    if (g.kills>clock) {
      largestKillGap=Math.max(largestKillGap,g.time-lastKillAt);
      clock=g.kills;lastKillAt=g.time;
    }
    const damage=Object.values(g.metrics.damage).reduce((sum,value)=>sum+value,0);
    if (damage>lastDamage) {
      largestDamageGap=Math.max(largestDamageGap,g.time-lastHitAt);
      lastDamage=damage;lastHitAt=g.time;
    }
    if (fusionWindow && !fusionWindow.after && g.time-fusionWindow.started>=10)
      fusionWindow.after={ kills:g.kills-fusionWindow.kills,damage:{...g.metrics.damage},enemies:g.enemy.length };
    while (cursor<checkpoints.length && g.time>=checkpoints[cursor]-1e-6) {
      const t=checkpoints[cursor++];
      milestones[t]=measure(g);
      builds[t]={active:{...g.active},passive:{...g.passive},evolved:{...g.evolved},fused:{...g.fused}};
    }
  }
  if (cap >= g.endTime && g.mode === "play" && g.time >= g.endTime-1e-6) q.step(1e-5);
  const events=g.metrics.events.filter(({kind})=>["evo","fusion","cache","elite","boss","bossDefeated"].includes(kind));
  for (const data of routes) {
    const item=progress[data.id];
    if (item.fused===null) item.fused=events.find(e=>e.kind==="fusion"&&e.id===data.id)?.time ?? null;
    item.bottleneck = item.fused!==null ? null : item.bothEvolved!==null ? item.firstOffer===null ? "no-fusion-offer" : "offer-not-selected"
      : item.evolved.some(x=>x!==null) ? "second-evolution" : item.max.some(x=>x!==null) ? "partner-or-reward" : "weapon-ranks";
  }
  return {
    ...job,end:g.time,status:g.mode,...measure(g),survived:g.time>=cap-1e-6 && g.p.hp>0,
    firstUpgrade:decisions[0]?.time ?? null, firstEvolution:events.find(e=>e.kind==="evo")?.time ?? null,
    firstFusion:events.find(e=>e.kind==="fusion")?.time ?? null,
    firstFire,firstThreat, largestKillGap:Math.max(largestKillGap,g.time-lastKillAt),
    largestDamageGap:Math.max(largestDamageGap,g.time-lastHitAt), eligibleLoot,missedEligibleLoot,
    fusionWindow, damage:{...g.metrics.damage},shots:{...g.metrics.shots},
    bossDefeated:g.bossKilled, victory:g.mode==="results" && g.time>=g.endTime-1e-6 && g.p.hp>0,
    bossKills:events.filter(e=>e.kind==="bossDefeated").length || Number(g.bossKilled),
    finalBuild:{active:{...g.active},passive:{...g.passive},evolved:{...g.evolved},fused:{...g.fused}},
    milestones,builds,decisions,events,progress,
  };
}

const read=(dir,name)=>fs.readFileSync(path.join(dir,"src",name),"utf8");
async function worker() {
  const {p0,p1,cap,queue}=workerData;
  const contexts=new Map();
  for (const job of queue) {
    if (!contexts.has(job.arm)) {
      const root=job.arm==="P1"?p1:p0;
      const files=Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>[name,read(root,name)]));
      if (job.arm === "P7") files["game.js"]=require("./crazygames-round2-growth-pilot.cjs").reviseGame(files["game.js"]);
      else if (!["P0","P1"].includes(job.arm))
        files["game.js"]=require("./crazygames-round2-growth.cjs").reviseGame(files["game.js"],{arm:job.arm});
      assert(files["game.js"].includes("const QA = false;"));
      files["game.js"]=files["game.js"].replace("const QA = false;","const QA = true;");
      contexts.set(job.arm,(await createModel(files,viewport)).SurvivorQA);
    }
    parentPort.postMessage(await run(contexts.get(job.arm),job,cap));
  }
}

const dist=(values)=>{
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  const at=p=>sorted[Math.floor((sorted.length-1)*p)] ?? null;
  return {n:sorted.length,p10:at(.10),p25:at(.25),median:at(.5),p75:at(.75),p90:at(.9)};
};
function summarize(rows,cap) {
  const result=[];
  const groups = new Map();
  for (const r of rows) {
    for (const group of [r.arm,r.arm+"/"+r.policy,...(r.route?[r.arm+"/"+r.route]:[])]) {
      if (!groups.has(group)) groups.set(group,[]);
      groups.get(group).push(r);
    }
  }
  for (const [group, subset] of groups) {
    const survivors=subset.filter(r=>r.survived);
    const evo=r=>r.firstEvolution!==null && r.firstEvolution<=cap;
    const fusion=r=>r.firstFusion!==null && r.firstFusion<=cap;
    const milestoneStats = Object.fromEntries(thresholds.filter(t=>t<=cap).map(t=>{
      const at=subset.map(r=>r.milestones[t]).filter(Boolean);
      return [t,{reached:at.length,...Object.fromEntries(["level","kills","hp","enemies","xp","collectedXp","credits","attackCount"].map(k=>[k,dist(at.map(v=>v[k]))]))}];
    }));
    const routeSuccess=Object.fromEntries(routes.map(data=>[data.id,subset.filter(r=>r.progress[data.id].fused!==null).length]));
    const picks = {};
    for (const r of subset) for (const d of r.decisions) picks[d.pick]=(picks[d.pick]||0)+1;
    result.push({group,starts:subset.length,survivors:survivors.length,
      evolvedAll:subset.filter(evo).length,evolvedAmongSurvivors:survivors.filter(evo).length,
      fusedAll:subset.filter(fusion).length,fusedAmongSurvivors:survivors.filter(fusion).length,
      targetFused:subset.filter(r=>r.route&&r.progress[r.route].fused!==null).length,
      bossClears:subset.filter(r=>r.bossKills>0).length,
      eligibleRewards:subset.reduce((sum,r)=>sum+r.eligibleLoot,0), missedEligibleRewards:subset.reduce((sum,r)=>sum+r.missedEligibleLoot,0),
      victories:subset.filter(r=>r.victory).length,
      timings:Object.fromEntries(["firstUpgrade","firstEvolution","firstFusion","firstFire","largestDamageGap","largestKillGap","end"].map(k=>[k,dist(subset.map(r=>r[k]))])),
      finished:Object.fromEntries(["level","kills","hp","credits"].map(k=>[k,dist(subset.map(r=>r[k]))])),
      at:milestoneStats, routeSuccess, picks,
      recommendedOffered:subset.reduce((sum,r)=>sum+r.decisions.filter(d=>d.options.some(x=>x[2]===2)).length,0),
      recommendedChosen:subset.reduce((sum,r)=>sum+r.decisions.filter(d=>d.recommended).length,0),
      weak:subset.filter(r=>(r.milestones[Math.min(cap,300)]?.level ?? r.level)<=9).map(({seed,policy,route,level,kills,end})=>({seed,policy,route,level,kills,end})),
      distinctBuilds:new Set(subset.map(({finalBuild})=>JSON.stringify(Object.fromEntries(Object.entries(finalBuild).map(([key,value])=>[key,Object.fromEntries(Object.entries(value).sort())]))))).size,
    });
  }
  return result;
}

async function main() {
  const [p0,p1,output]=process.argv.slice(2);
  assert(p0&&p1&&output,"Usage: <P0 V03 directory> <P1 V03 directory> <output.json>");
  const arms=(process.env.GROWTH_ARMS || "P0,P1,P2,P3").split(",");
  const set=process.env.GROWTH_SET || "exploration";
  assert(["exploration","validation","endurance"].includes(set));
  const count=Number(process.env.GROWTH_SEEDS || (set==="exploration"?30:set==="validation"?60:10));
  const cap=Number(process.env.GROWTH_CAP || (set==="endurance"?900:300));
  const selected=process.env.GROWTH_POLICIES?.split(",") || policies;
  assert(selected.every(x=>policies.includes(x)));
  const workers=Number(process.env.GROWTH_WORKERS || Math.min(6,availableParallelism()));
  const seeds=seedSet(set,count);
  const jobs=seeds.flatMap(seed=>arms.flatMap(arm=>set==="endurance"
    ?routes.map(target=>({arm,seed,policy:"mixed",route:target.id}))
    :selected.map(policy=>({arm,seed,policy}))));
  const queues=Array.from({length:workers},()=>[]);
  jobs.forEach((job,i)=>queues[i%workers].push(job));
  const rows=[];
  const partial=fs.createWriteStream(output+".ndjson",{flags:"wx"});
  await Promise.all(queues.filter(queue=>queue.length).map(queue=>new Promise((resolve,reject)=>{
    const child=new Worker(__filename,{workerData:{p0,p1,cap,queue}});
    child.on("message",row=>{
      rows.push(row);
      partial.write(JSON.stringify(row)+"\n");
      if(rows.length%30===0||rows.length===jobs.length) console.log(`${rows.length}/${jobs.length} ${set}`);
    });
    child.once("error",reject);
    child.once("exit",code=>code===0?resolve():reject(Error("worker exit "+code)));
  })));
  await new Promise((resolve,reject)=>partial.end(error=>error?reject(error):resolve()));
  assert.equal(rows.length,jobs.length);
  rows.sort((a,b)=>a.arm.localeCompare(b.arm)||a.seed-b.seed||a.policy.localeCompare(b.policy)||(a.route||"").localeCompare(b.route||""));
  const inputFiles = ["game.js","balance.js","art-catalog.js"];
  const inputs = Object.fromEntries([["P0",p0],["P1",p1]].map(([arm,root])=>[arm,
    Object.fromEntries(inputFiles.map(name=>[name,createHash("sha256").update(read(root,name)).digest("hex")]))]));
  fs.writeFileSync(output,JSON.stringify({ scope:"Ordinary new game model, production logic, zero refits, fixed-step, no preset equipment",
    set,cap,seeds,arms,inputs,policies:set==="endurance"?["mixed"]:selected,metrics:summarize(rows,cap),rows },null,2)+"\n",{flag:"wx"});
}
if (require.main === module) {
  (isMainThread ? main() : worker()).catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = { run, summarize, seedSet, policies, routes, dist, weapons, choose, pressure, routeScore };
