#!/usr/bin/env node
/* Paired ordinary C2/C3 replay. Screen rendering and audio are exercised by browser evidence. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { createModel } = require("../tests/model-harness.cjs");
const { steer, inputDirections } = require("../tests/capture-v065.cjs");

const [control, candidate, target] = process.argv.slice(2);
assert(control && candidate && target, "Usage: <C2 directory> <C3 directory> <output.json>");
const viewport = {width:907,height:510};
const plain = value => JSON.parse(JSON.stringify(value));
async function boot(root) {
  const files=Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(file=>[file,fs.readFileSync(path.join(root,"src",file),"utf8")]));
  assert(files["game.js"].includes("const QA = false;"));
  const hash=createHash("sha256").update(files["game.js"]).digest("hex");
  files["game.js"]=files["game.js"].replace("const QA = false;","const QA = true;");
  const model = await createModel(files,viewport);
  const lookup=model.document.getElementById;
  model.document.getElementById=(id)=>{
    const element=lookup(id);
    element.dataset??={};
    element.querySelectorAll??=()=>[];
    return element;
  };
  return {q:model.SurvivorQA,hash};
}
function trace(q,seed) {
  const g=q.startModel(seed);
  assert.equal(g.rules.round2Growth,"P3");
  const decisions=[];
  let previous=-1;
  while (g.time<120-1e-6 && ["play","upgrade"].includes(g.mode)) {
    if(g.mode==="upgrade") {
      const repair=g.presented.findIndex(o=>o.id==="repair");
      const attack=g.presented.findIndex(o=>o.kind==="active"&&!["shield","repairpod"].includes(o.id));
      const choice=g.p.hp<g.p.maxhp*.32 && repair>=0 ? repair : Math.max(0,attack);
      decisions.push({time:g.time,choice,options:plain(g.presented),source:plain(g.upgradeSource)});
      assert(q.select(choice));
    } else {
      previous=steer(g,previous,true,{...viewport,hudTop:105});
      g.keys=Object.fromEntries(inputDirections[previous].map(key=>[key,true]));
      q.step(Math.min(.45,120-g.time));
    }
  }
  const {seed:rng, game}=q.snapshot();
  return plain({ rng, time:g.time, mode:g.mode, player:g.p, kills:g.kills, level:g.level, xp:g.xp,
    credits:g.credits, enemy:g.enemy, enemyShots:g.enemyShots, shots:g.shots, pickups:g.pickups, hazards:g.hazards,
    metrics:g.metrics, active:g.active, passive:g.passive, fused:g.fused, evolved:g.evolved, decisions,
    rewards:game.bossRewards });
}
async function main() {
  const [older,newer]=await Promise.all([boot(control),boot(candidate)]);
  const pairs=[];
  for (const seed of [413,92,38191]) {
    const a=trace(older.q,seed), b=trace(newer.q,seed);
    assert.deepEqual(b,a,"C2/C3 trace diverged for seed "+seed);
    pairs.push({seed,time:a.time,mode:a.mode,hp:a.player.hp,kills:a.kills,level:a.level,upgrades:a.decisions.length,
      projectionsMatch:true,traceHash:createHash("sha256").update(JSON.stringify(a)).digest("hex")});
  }
  fs.writeFileSync(target,JSON.stringify({ controlHash:older.hash,candidateHash:newer.hash,cap:120,viewport,pairs },null,2)+"\n");
  console.log("C2/C3 matched three ordinary model replays");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
