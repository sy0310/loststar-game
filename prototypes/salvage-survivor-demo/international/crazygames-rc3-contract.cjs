const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createModel}=require("../tests/model-harness.cjs");
const [base,visual,combined,out]=process.argv.slice(2);
async function load(folder){
  const files=Object.fromEntries(["game.js","balance.js","art-catalog.js","persistence.js"].map(name=>
    [name,fs.readFileSync(path.join(folder,"src",name),"utf8")]));
  files["game.js"]=files["game.js"].replace("const QA = false;","const QA = true;").replace(
    "      start: reset,","      start: reset,\n      stepEnemy(dt){ g.time+=dt; updateEnemies(dt); },");
  const scope=await createModel(files,{width:907,height:510,native:true});
  scope.document.getElementById("rc3LaunchDefault").insertAdjacentHTML=()=>{};
  return {q:scope.SurvivorQA,files};
}
function steady(snapshot) {
  const clean=structuredClone(snapshot);
  delete clean.game.r5.conditions.date;
  if(clean.game.r5.standard) delete clean.game.r5.standard.date;
  return clean;
}
const play=(q,g,seconds)=>{
  while(g.time<seconds-1e-6) {
    if(g.mode==="upgrade") { assert(q.select(0)); continue; }
    assert.equal(g.mode,"play");
    q.step(Math.min(.3,seconds-g.time));
  }
};
async function main(){
  const [old,pure,next]=await Promise.all([load(base),load(visual),load(combined)]);
  assert.equal(old.files["persistence.js"],next.files["persistence.js"]);
  const sg=old.q.startModel(413), vg=pure.q.startModel(413);
  for (const {q} of [old,pure]) play(q,q.state(),43);
  assert.deepEqual(steady(old.q.snapshot()),steady(pure.q.snapshot()));
  const raw=next.q.startModel(413);
  for (const {q,g} of [{q:old.q,g:sg},{q:next.q,g:raw}]) {
    q.level();
    if(q===old.q) assert(q.setGrowthRoute("drone"));
    else assert.equal(q.setGrowthRoute("drone"),false);
  }
  const pending=old.q.snapshot();
  assert.equal(pending.game.round2Focus,"drone");
  assert(next.q.validate(pending));
  const guard=structuredClone(next.q.snapshot());
  guard.game.round2Focus="drone";
  assert.throws(()=>next.q.validate(guard));
  const results=[];
  for (const item of [old,pure,next]) {
    const g=item.q.startModel(92);
    g.time=899.99;g.spawnTime=20;
    item.q.step(.03);
    assert.equal(g.mode,"r5Gate");
    const standardRule=g.r5.conditions.rule;
    assert.equal(g.r5.standard.time,900);
    assert(await item.q.r5Continue());
    assert(item.q.validate(item.q.snapshot()));
    g.time=1800;
    const x=g.p.x+130,y=g.p.y;
    g.enemy=[{id:44,t:"skimmer",speed:112,radius:16,hp:100,x,y,disabled:0,fire:10,phase:0}];
    item.q.stepEnemy(1/60);
    const paid=g.credits=17;
    await item.q.end(false,true);
    await item.q.end(false,true);
    assert.equal(item.q.profile().credits,paid);
    results.push({standardRule,endlessRule:g.r5.conditions.rule,enemyDisplacement:x-g.enemy[0].x,
      hp:g.p.hp,payments:item.q.profile().credits});
  }
  assert.deepEqual(results[0],results[1]);
  assert.equal(results[2].enemyDisplacement,results[0].enemyDisplacement);
  assert.equal(results[2].endlessRule,"r5.3/L7C2/E3/EG2R");
  fs.writeFileSync(out,JSON.stringify({status:"PASS",sameSnapshot:43,legacyFocus:pending.game.round2Focus,
    cases:results},null,2)+"\n");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
