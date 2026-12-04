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
  let source=swap(sources["game.js"],"const QA = false;","const QA = true;");
  source=swap(source,"      start: reset,","      frameEnemy:(dt)=>{g.time+=dt;updateEnemies(dt);},\n      start: reset,");
  return (await createModel({...sources,"game.js":source},
    {width:907,height:510,native:true})).SurvivorQA;
}

function reachGate(engine){
  const g=engine.startModel(287);
  g.time=899.99;g.spawnTime=20;
  engine.step(.04);
  assert.equal(g.mode,"r5Gate");
  return g;
}

function lateDisplacement(engine,game){
  game.time=1800;
  const x=game.p.x+130,y=game.p.y;
  game.enemy=[{id:102,t:"skimmer",speed:112,radius:16,hp:100,x,y,disabled:0,fire:10,phase:0}];
  engine.frameEnemy(1/60);
  return x-game.enemy[0].x;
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
  const oldDistance=lateDisplacement(old,gate);
  const t1Distance=lateDisplacement(revised,fresh);
  assert(t1Distance<oldDistance);
  fresh.rules=structuredClone(gate.rules);
  fresh.r5=structuredClone(gate.r5);
  const inherited=lateDisplacement(revised,fresh);
  assert.equal(inherited,oldDistance);
  fs.writeFileSync(out,JSON.stringify({status:"PASS",oldRule:gate.r5.conditions.rule,
    newEndless:"r5.2/L7C2/E3/EG2R",standardSeconds:fresh.r5.standard.time,
    lateDistance:{old:oldDistance,new:t1Distance,oldOnNewPackage:inherited}},null,2)+"\n",{flag:"wx"});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
