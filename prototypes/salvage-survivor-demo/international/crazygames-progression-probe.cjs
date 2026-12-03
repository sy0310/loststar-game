#!/usr/bin/env node
/* Fixed-step model of the actual exported code. No player, rendering, or audio claims. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createModel } = require("../tests/model-harness.cjs");
const { reviseGame } = require("./crazygames-progression-layer.cjs");
const { steer, inputDirections } = require("../tests/capture-v065.cjs");

const [baseline, output] = process.argv.slice(2);
assert(baseline && output, "Usage: <previous full-art variant directory> <output.json>");
const sources = Object.fromEntries(["game.js","balance.js","art-catalog.js"]
  .map((name) => [name, fs.readFileSync(path.join(baseline,"src",name),"utf8")]));
const modes = {
  baseline: sources["game.js"],
  draft: reviseGame(sources["game.js"], { lateXpScale:null }),
  draftAndXp: reviseGame(sources["game.js"]),
  draftXpAndLoot: reviseGame(sources["game.js"], { guideEliteLoot:true }),
};
const seeds = [413, 92, 38191];
const policies = ["first", "guide", "thunder"];
const thunder = ["drone","lock","arc","capacitor","hunterswarm","chainstorm","thunderhive"];
const compass = ["d","s","a","w"];

async function fresh(mode) {
  const game = modes[mode].replace("const QA = false;", "const QA = true;");
  assert.notEqual(game, modes[mode], "Expected production QA guard");
  const world = await createModel({ ...sources, "game.js": game }, { width:907, height:510 });
  return world.SurvivorQA;
}

function choose(g, policy) {
  if (policy === "first") return 0;
  const offers = g.presented;
  const repair = offers.findIndex(o => o.id === "repair");
  if (repair >= 0 && g.p.hp < g.p.maxhp * .42) return repair;
  const advanced = offers.findIndex(o => o.kind === "fusion" || o.kind === "evo");
  if (advanced >= 0) return advanced;
  if (policy === "thunder") {
    const route = offers.findIndex(o => thunder.includes(o.id) ||
      o.grants?.some(({id}) => thunder.includes(id)));
    if (route >= 0) return route;
  }
  const recommended = offers.findIndex(o => o.recipeRecommended);
  if (recommended >= 0) return recommended;
  const current = offers.findIndex(o => o.id === g.buildFocus);
  return Math.max(current, 0);
}

async function run(mode, seed, policy, disable = false) {
  const q = await fresh(mode);
  const g = q.startModel(seed);
  if (disable) delete g.rules.recipeOffersVersion;
  const decisions = [];
  const milestones = {};
  const marks = [30,60,120,180,240,300];
  let last = -1;
  while (g.time < 300 && ["play","upgrade"].includes(g.mode)) {
    if (g.mode === "upgrade") {
      const choice = choose(g, policy);
      decisions.push({ time:g.time, pick:g.presented[choice].id,
        eligible:g.presented.map(({ id, kind, recipeRecommended }) => ({ id, kind, recipeRecommended })),
        loot:g.upgradeSource?.loot ?? null });
      assert(q.select(choice));
      continue;
    }
    if (policy === "first") {
      g.keys = {[compass[Math.floor(g.time/1.3)%compass.length]]:true};
    } else {
      last = steer(g,last,true,{width:907,height:510,hudTop:105});
      g.keys = Object.fromEntries(inputDirections[last].map((key) => [key,true]));
    }
    q.step(.25);
    for (const t of marks) if (g.time >= t && !milestones[t]) {
      milestones[t] = { hp:g.p.hp, kills:g.kills, level:g.level, active:{...g.active}, passive:{...g.passive} };
    }
  }
  const events = g.metrics.events.filter(({ kind }) => ["evo","fusion","cache","elite","boss","bossDefeated"].includes(kind));
  return {
    mode,seed,policy,end:g.time,status:g.mode,level:g.level, kills:g.kills, hp:g.p.hp, decisions, milestones, events,
    firstUpgrade:decisions[0]?.time ?? null,
    firstEvolution:events.find(e=>e.kind==="evo")?.time ?? null,
    firstFusion:events.find(e=>e.kind==="fusion")?.time ?? null,
  };
}

async function invariants() {
  const base = await run("baseline", 92, "guide");
  const old = await run("draftXpAndLoot", 92, "guide", true);
  assert.equal(JSON.stringify({...old,mode:"baseline"}),JSON.stringify(base),"Old rule replay changed");
  async function xpCurve(mode) {
    const tester = await fresh(mode);
    const game = tester.startModel(413);
    const xp = [game.xpNext];
    for (let i=2;i<=25;i++) {
      tester.level();
      xp.push(game.xpNext);
    }
    return xp;
  }
  const oldXp = await xpCurve("baseline");
  const newXp = await xpCurve("draftAndXp");
  assert.deepEqual(newXp.slice(0,10),oldXp.slice(0,10),"Opening XP changed");
  assert.deepEqual(newXp.slice(23),oldXp.slice(23),"Late XP changed");
  assert(newXp.every((value,index)=>index===0 || value >= newXp[index-1]),"XP must not decrease");
  assert(newXp.slice(10,23).every((value,index)=>value<oldXp[index+10]),"Midrun XP easing missing");
  const q = await fresh("draftXpAndLoot");
  const g = q.startModel(413);
  q.level();
  assert(g.presented.every(o=>!o.recipeRecommended), "First card must use the original pool");
  g.active = { cannon:1, drone:3 };
  g.passive = { lock:1 };
  g.buildFocus = "drone";
  q.refreshUpgrades();
  assert.equal(g.presented.find(o=>o.recipeRecommended)?.id,"lock");
  const before = q.snapshot();
  q.validate(before);
  const malformed = structuredClone(before);
  malformed.game.rules.recipeOffersVersion = 2;
  assert.throws(()=>q.validate(malformed));
  const oldRerolls = g.rerollsRemaining;
  const prior = g.presented.map(o=>o.id);
  await q.reroll();
  assert.equal(g.rerollsRemaining,oldRerolls-1);
  assert(g.presented.every(o=>!prior.includes(o.id)), "Reroll recycled old cards with fresh options left");
  const owned = g.passive.lock;
  const candidates = q.options();
  assert(!candidates.some(o => o.kind === "fusion" || o.kind === "evo" ));
  assert(q.reward(true));
  assert(g.upgradeSource.loot.some(o=>o.id==="lock" && o.from===owned), "First cache reinforcement should follow the owned component");
  assert(g.upgradeSource.loot.reduce((sum,e)=>sum+e.level-e.from,0)<=3);
  q.validate(q.snapshot());
  g.mode = "play";
  g.active = { cannon:1, drone:3 };
  g.passive = { armor:1, capacitor:1, refraction:1, singularity:1, cooler:1, magnet:1 };
  q.level();
  assert(!g.presented.some(o=>o.id==="lock"), "No slot for lock");
  const recommended = g.presented.find(o=>o.recipeRecommended);
  assert(!recommended || recommended.id!=="drone", "Do not recommend a blocked recipe");
  return { legacyReplay:true, firstCardUnforced:true, focusedCard:true, reroll:true,
    legalRewardCap:true, impossibleSlotRejected:true, saveValidation:true, oldXp, newXp };
}

(async()=>{
  const checks = await invariants();
  const rows = [];
  for (const mode of Object.keys(modes)) for (const seed of seeds) for (const policy of policies) {
    const row=await run(mode,seed,policy);
    rows.push(row);
    console.log(mode,seed,policy,row.end.toFixed(1),row.level,row.firstEvolution?.toFixed(1) ?? "-",row.firstFusion?.toFixed(1) ?? "-");
  }
  const median=(values)=>values.length ? [...values].sort((a,b)=>a-b)[Math.floor((values.length-1)/2)] : null;
  const summary=Object.keys(modes).flatMap(mode=>policies.map(policy=>{
    const subset=rows.filter(row=>row.mode===mode && row.policy===policy);
    return {mode,policy,runs:subset.length, completed:subset.filter(r=>r.end>=300).length,
      medianTime:median(subset.map(r=>r.end)),medianLevel:median(subset.map(r=>r.level)),
      evolution:subset.filter(r=>r.firstEvolution!==null).length,
      fusion:subset.filter(r=>r.firstFusion!==null).length,
      medianEvolution:median(subset.map(r=>r.firstEvolution).filter(t=>t!==null))};
  }));
  fs.writeFileSync(output,JSON.stringify({scope:"Packaged logic, fixed seeds and scripted movement, 300-second cap",checks,seeds,policies,summary,rows},null,2)+"\n");
})().catch(e=>{console.error(e);process.exitCode=1});
