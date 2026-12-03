/* Targeted route regression on known completed normal runs from the earlier candidate. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createModel } = require("../tests/model-harness.cjs");
const { reviseSupport } = require("./crazygames-round3-support.cjs");
const { run, routes } = require("./crazygames-round2-growth-probe.cjs");
const [dir,pairs,out] = process.argv.slice(2);
assert(dir && pairs && out);

async function main() {
  const sources = Object.fromEntries(["game.js", "balance.js", "art-catalog.js"].map(name=>
    [name,fs.readFileSync(path.join(dir,"src",name),"utf8")]));
  sources["game.js"] = reviseSupport(sources["game.js"]).replace("const QA = false;","const QA = true;");
  const {SurvivorQA:q} = await createModel(sources,{width:907,height:510});
  const earlier = fs.readFileSync(pairs,"utf8").trimEnd().split("\n").map(line=>JSON.parse(line));
  const result = [];
  for (const {id} of routes) {
    const first = earlier.find(row=>row.route===id && row.victory && row.progress[id].fused !== null);
    assert(first,"No known ordinary fusion clear for " + id);
    const replay = await run(q,{arm:"support",seed:first.seed,policy:"mixed",route:id,allowTarget:true},900);
    for (const field of ["decisions","finalBuild","events","damage","progress","victory","end"])
      assert.deepEqual(JSON.parse(JSON.stringify(replay[field])),first[field],id + " changed " + field);
    result.push({route:id,seed:first.seed, seconds:replay.end, victory:replay.victory,
      fused:replay.progress[id].fused, kills:replay.kills});
  }
  fs.writeFileSync(out,JSON.stringify({status:"PASS",scope:"Known-seed parity only. Four replayed ordinary clears, separate from the independent cohorts.",result},null,2)+"\n",{flag:"wx"});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
