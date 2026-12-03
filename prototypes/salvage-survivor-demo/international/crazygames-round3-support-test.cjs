/* The same earned cache budget, matched partner, and save/resume checks. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createModel } = require("../tests/model-harness.cjs");
const { reviseSupport } = require("./crazygames-round3-support.cjs");
const [dir,out] = process.argv.slice(2);
assert(dir && out);

async function main() {
  const files = Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>
    [name,fs.readFileSync(path.join(dir,"src",name),"utf8")]));
  files["game.js"] = reviseSupport(files["game.js"],{leanSave:true}).replace("const QA = false;","const QA = true;");
  const {SurvivorQA:q} = await createModel(files,{width:907,height:510});
  const g = q.startModel(650312);
  g.time = 147;
  for (let level=1;level<5;level++) assert(q.pick("cannon"));
  const caches = [];
  let reward = 0;
  while (!g.evolved.cannon && reward++<10) {
    assert(q.reward());
    const evo = g.presented.findIndex(option=>option.id==="piercebeam");
    if (evo >= 0) {
      assert(q.select(evo));
      break;
    }
    const index = g.presented.findIndex(option=>option.kind==="cache");
    assert(index >= 0);
    const item = g.presented[index];
    const total = item.grants.reduce((sum,grant)=>sum+grant.level-grant.from,0);
    assert(total>=1 && total<=3);
    const lens = item.grants.find(grant=>grant.id==="lens");
    assert(lens && lens.from===(g.passive.lens||0));
    assert.doesNotThrow(()=>q.validate(q.snapshot()));
    const before = g.credits;
    assert(q.select(index));
    assert.equal(g.passive.lens,lens.level);
    assert.equal(g.credits,before);
    assert.equal(g.evolved.cannon,undefined);
    caches.push({total,lens});
  }
  assert(caches.length && caches[0].lens.from===0);
  assert.equal(g.passive.lens,5);
  assert.equal(g.evolved.cannon,"piercebeam");
  assert(!g.fused.ionbastion);
  fs.writeFileSync(out,JSON.stringify({status:"PASS",caches,proof:"Received cache levels through legal selection; snapshot accepted at rank zero and after collection; evolution remained a separate choice."},null,2)+"\n",{flag:"wx"});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
