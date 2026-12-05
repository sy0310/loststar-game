/* Independent fixtures for each late growth change, plus unchanged weapon thresholds. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createModel } = require("../tests/model-harness.cjs");
const { reviseGame } = require("./crazygames-round3-rules.cjs");

const [dir,out] = process.argv.slice(2);
assert(dir && out,"Usage: <frozen F1> <new JSON>");
const seed = 781308;
async function fixture(arm) {
  const sources = Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>
    [name,fs.readFileSync(path.join(dir,"src",name),"utf8")]));
  sources["game.js"] = reviseGame(sources["game.js"],{arm,starter:false}).replace("const QA = false;","const QA = true;");
  const {SurvivorQA:q} = await createModel(sources,{width:907,height:510});
  const g = q.startModel(seed);
  g.time = 275;
  g.spawnTime = 9999;
  g.encounters.schedule = [];
  g.round2Focus = "drone";
  return {q,g};
}

function obtain(q, weapon, partner) {
  for (let rank=0; rank<5; rank++) {
    assert(q.pick(weapon) && q.pick(partner));
  }
}
function evolve(q,evolution) {
  assert(q.reward(true));
  assert(q.pick(evolution));
}

async function main() {
  const rows = [];
  for (const arm of ["pair","second","fusion","recovery","combined","earned","routebalance"]) {
    const {q,g} = await fixture(arm);
    obtain(q,"drone","lock");
    const firstGuaranteed = q.growthBossRoll(false).advancedRoll;
    evolve(q,"hunterswarm");
    obtain(q,"arc","capacitor");
    const secondGuaranteed = q.growthBossRoll(false).advancedRoll;
    const before = g.time;
    q.level();
    const xpEvolution = g.presented.some(option=>option.id==="chainstorm");
    g.mode = "play";
    evolve(q,"chainstorm");
    g.time = before + 19.5;
    q.level();
    const fusionEarly = g.presented.some(option=>option.id==="thunderhive");
    g.time = before + 20.05;
    q.level();
    const fusionAfter20 = g.presented.some(option=>option.id==="thunderhive");
    assert.equal(firstGuaranteed,["earned","routebalance"].includes(arm),arm);
    assert.equal(secondGuaranteed,["second","combined","earned","routebalance"].includes(arm),arm);
    assert.equal(xpEvolution,["earned","routebalance"].includes(arm),arm);
    assert.equal(fusionEarly,false,arm);
    assert.equal(fusionAfter20,["fusion","combined","earned","routebalance"].includes(arm),arm);
    assert(!g.fused.thunderhive, "Only offering the card cannot award fusion");

    const weak = await fixture(arm);
    weak.g.level = 6;
    weak.g.kills = 30;
    weak.g.pickups.push({x:weak.g.p.x+230,y:weak.g.p.y,t:25,type:"xp",value:4});
    weak.g.pickups.push({x:weak.g.p.x+230,y:weak.g.p.y+50,t:25,type:"scrap",value:4});
    const startXP=weak.g.xp;
    const startCredits=weak.g.credits;
    weak.q.step(.18);
    const recall = weak.g.pickups[0]?.magnetized === true;
    assert.equal(recall,["recovery","combined","earned","routebalance"].includes(arm),arm);
    assert(!weak.g.pickups[1]?.magnetized, "No scrap attraction change");
    assert.equal(weak.g.xp,startXP,"Recall moves existing XP instead of creating XP");
    assert.equal(weak.g.credits,startCredits);
    rows.push({arm,firstGuaranteed,secondGuaranteed,xpEvolution,fusionEarly,fusionAfter20,recall});
  }
  fs.writeFileSync(out,JSON.stringify({status:"PASS",rows},null,2)+"\n",{flag:"wx"});
}

main().catch(error=>{console.error(error);process.exitCode=1;});
