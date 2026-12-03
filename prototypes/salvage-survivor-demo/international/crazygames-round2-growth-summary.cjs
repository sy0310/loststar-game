#!/usr/bin/env node
/* Review snapshot. In-flight batches are explicitly distinguished from complete trials. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { summarize, seedSet, policies, routes, dist, weapons } = require("./crazygames-round2-growth-probe.cjs");

const [root, target] = process.argv.slice(2);
assert(root && target, "Usage: <growth probe outputs directory> <model-status.json>");
const groups = {
  exploration: { files:["explore-controls", "explore-core", "explore-extra"], arms:["P0","P1","P2","P3","P4","P5","P6"], cap:300, count:30 },
  validation: { files:["validation-control", "validation-candidates"], arms:["P0","P3","P4"], cap:300, count:60 },
  endurance: { files:["endurance-p3"], arms:["P3"], cap:900, count:10 },
  enduranceDiagnostic: { files:["endurance-p4"], arms:["P4"], cap:900, count:10 },
};
function rowsIn(file) {
  if (!fs.existsSync(file)) return [];
  const source = fs.readFileSync(file, "utf8");
  // Taking the prefix ending at the final newline supports concurrently written files.
  const end = source.lastIndexOf("\n");
  if (end < 0) return [];
  return source.slice(0,end).split("\n").map(line => JSON.parse(line));
}

function firstFirepower(row) {
  for (const decision of row.decisions) {
    const ranks = {...decision.active};
    if (decision.kind === "active") ranks[decision.pick] = (ranks[decision.pick] || 0) + 1;
    if (decision.kind === "cache") for (const item of decision.loot.filter(grant=>grant.kind==="active")) ranks[item.id]=item.level;
    if (weapons.some(id=>(ranks[id]||0)>=3) || weapons.filter(id=>ranks[id]).length>=2) return decision.time;
  }
  return null;
}

function routeSummary(rows,arm,route) {
  const targets=rows.filter(row=>row.arm===arm&&row.route===route.id);
  const progress=targets.map(row=>row.progress[route.id]);
  const firstDefined=values=>{
    const reached=values.filter(Number.isFinite);
    return reached.length ? Math.min(...reached) : null;
  };
  const blockers={};
  for(const row of progress) if(row.bottleneck) blockers[row.bottleneck]=(blockers[row.bottleneck]||0)+1;
  return {arm,id:route.id,starts:targets.length,
    firstWeapon:dist(progress.map(row=>firstDefined(row.obtained))),
    firstMax:dist(progress.map(row=>firstDefined(row.max))),
    firstEvolution:dist(progress.map(row=>firstDefined(row.evolved))),
    dualEvolution:dist(progress.map(row=>row.bothEvolved)),
    fusionOffer:dist(progress.map(row=>row.firstOffer)),fusion:dist(progress.map(row=>row.fused)),
    postFusion10sKills:dist(targets.map(row=>row.fusionWindow?.id===route.id ? row.fusionWindow.after?.kills : null)),blockers};
}

const review = { scope:"Normal zero-refit model, production game logic, fixed 1/60s steps, no preset equipment or rerolls" };
for (const [set, run] of Object.entries(groups)) {
  const endurance = run.cap===900;
  const seeds=seedSet(endurance ? "endurance" : set,run.count);
  const rows=run.files.flatMap(name => rowsIn(path.join(root,name+".json.ndjson")));
  const keys = new Set();
  rows.forEach(r=>{
    assert(run.arms.includes(r.arm) && seeds.includes(r.seed));
    assert(endurance ? (r.policy==="mixed" && routes.some(x=>x.id===r.route)) : policies.includes(r.policy));
    assert(r.end<=run.cap+1e-6);
    const key=[r.arm,r.seed,r.policy,r.route].join("/");
    assert(!keys.has(key),"Duplicate run "+key);
    keys.add(key);
  });
  const expectedPerArm = run.count * (endurance ? routes.length : policies.length);
  const expected = expectedPerArm * run.arms.length;
  const expectedCount = Object.fromEntries(run.arms.flatMap(arm => [
    [arm,expectedPerArm], ...(endurance ? routes.map(({id})=>[arm+"/"+id,run.count]) : policies.map(id=>[arm+"/"+id,run.count])),
  ]));
  const metrics = summarize(rows,run.cap).filter(m => m.group in expectedCount).map(({weak,...group}) => {
    const [arm, subdivision]=group.group.split("/");
    const cohort=rows.filter(row=>row.arm===arm && (!subdivision || [row.policy,row.route].includes(subdivision)));
    return {...group, expected:expectedCount[group.group], complete:group.starts===expectedCount[group.group], weakCount:weak.length,
      survivalRate:group.survivors/group.starts,
      evolutionRate:group.evolvedAll/group.starts,
      evolutionRateAmongSurvivors:group.survivors ? group.evolvedAmongSurvivors/group.survivors : null,
      fusionRate:group.fusedAll/group.starts,
      fusionRateAmongSurvivors:group.survivors ? group.fusedAmongSurvivors/group.survivors : null,
      firstFirepower:dist(cohort.map(firstFirepower)),
    };
  });
  const adaptive = run.arms.map(arm=>{
    const cohort=rows.filter(r=>r.arm===arm && ["firepower","recipe","mixed"].includes(r.policy));
    const survivors=cohort.filter(r=>r.survived);
    const evolved=survivors.filter(r=>r.firstEvolution!==null);
    return {arm,starts:cohort.length,survived:survivors.length,evolvedAmongSurvivors:evolved.length};
  });
  review[set]={cap:run.cap,seeds,arms:run.arms,expected,expectedPerArm,actual:rows.length,
    complete:rows.length===expected,metrics,adaptive};
  if (endurance) review[set].routes=run.arms.flatMap(arm=>routes.map(route=>routeSummary(rows,arm,route)));
}
const file=target+".tmp";
fs.writeFileSync(file,JSON.stringify(review,null,2)+"\n");
fs.renameSync(file,target);
console.log(Object.keys(groups).map(set=>`${set} ${review[set].actual}/${review[set].expected}`).join(", "));
