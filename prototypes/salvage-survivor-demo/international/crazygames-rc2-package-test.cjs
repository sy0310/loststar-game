const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createModel}=require("../tests/model-harness.cjs");
const {swap}=require("./crazygames-round3-rules.cjs");
const {candidate,keepStandardGroup}=require("./crazygames-rc2-build.cjs");

const [prior,bundle,out]=process.argv.slice(2);
const files=root=>Object.fromEntries(["game.js","balance.js","art-catalog.js","persistence.js"].map(name=>
  [name,fs.readFileSync(path.join(root,"src",name),"utf8")]));

async function open(sources){
  return (await createModel({...sources,"game.js":swap(sources["game.js"],"const QA = false;","const QA = true;")},
    {width:907,height:510,native:true})).SurvivorQA;
}

function reachGate(engine){
  const g=engine.startModel(287);
  g.time=899.99;g.spawnTime=20;
  engine.step(.04);
  assert.equal(g.mode,"r5Gate");
  return g;
}

async function main(){
  const base=files(prior), next=files(bundle);
  assert.equal(next["game.js"],candidate(base["game.js"]));
  assert.equal(next["persistence.js"],keepStandardGroup(base["persistence.js"]));
  const [old,revised]=await Promise.all([open(base),open(next)]);
  const gate=reachGate(old);
  assert(revised.validate(old.snapshot()));
  assert(await old.r5Continue());
  assert.equal(gate.r5.conditions.rule,"r5.1/L7C2/E3/EG2R");
  assert(revised.validate(old.snapshot()));
  const fresh=reachGate(revised);
  assert.equal(fresh.rules.r5Contact,"T1");
  assert.equal(fresh.r5.conditions.rule,"r5.1/L7C2/E3/EG2R");
  assert(revised.validate(revised.snapshot()));
  assert(await revised.r5Continue());
  assert.equal(fresh.r5.conditions.rule,"r5.2/L7C2/E3/EG2R");
  assert(revised.validate(revised.snapshot()));
  assert.equal(fresh.r5.standard.time,900);
  const invalid=structuredClone(revised.snapshot());
  invalid.game.rules.r5Contact="unexpected";
  assert.throws(()=>revised.validate(invalid));
  fs.writeFileSync(out,JSON.stringify({status:"PASS",oldRule:gate.r5.conditions.rule,
    newEndless:fresh.r5.conditions.rule,standardSeconds:fresh.r5.standard.time},null,2)+"\n",{flag:"wx"});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
