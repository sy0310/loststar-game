const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createModel}=require("../tests/model-harness.cjs");
const {swap}=require("./crazygames-round3-rules.cjs");

const [bundle,baseline,out]=process.argv.slice(2);
assert(bundle&&baseline&&out);
async function load(root){
  const files=Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>[name,fs.readFileSync(path.join(root,"src",name),"utf8")]));
  files["game.js"]=swap(files["game.js"],"const QA = false;","const QA = true;");
  files["game.js"]=swap(files["game.js"],"      r5Continue,r5Return,",`      r5Continue,r5Return,
      rcProbe:()=>{
        r5Threat();
        return {time:g.time,clock:typeof rcChaseClock==="function" ? rcChaseClock() : g.time,
          pressure:r5CurveScale(),tier:g.r5.tier,surge:g.r5.surge};
      },`);
  return (await createModel(files,{width:907,height:510,native:true})).SurvivorQA;
}
function rank(q,g,id,kind,to){
  while((g[kind][id]||0)<to) assert(q.pick(id),id);
}
async function advance(q){
  const g=q.startModel(92);
  for(const [weapon,part,evo] of [["cannon","lens","piercebeam"],["shield","armor","reactiveaegis"]]){
    rank(q,g,weapon,"active",5);rank(q,g,part,"passive",5);
    assert(q.reward(true)&&q.pick(evo));
  }
  assert(q.reward(true)&&q.pick("ionbastion"));
  g.time=899.99;g.spawnTime=20;
  q.step(.04);
  assert.equal(g.mode,"r5Gate");
  assert(await q.r5Continue());
  return g;
}

async function main(){
  const [rc,old]=await Promise.all([load(bundle),load(baseline)]);
  const cases=[];
  const a=rc.startModel(1681);
  const previous=old.startModel(1681);
  const original=old.snapshot();
  assert(rc.validate(original));
  assert.equal(original.game.rules.r5Growth,"EG2");
  const frozen=rc.snapshot();
  for(let i=0;i<37;i++) rc.round3Decoration(0,1);
  assert.equal(rc.snapshot().seed,frozen.seed);
  assert.notEqual(rc.snapshot().game.visualSeed,frozen.game.visualSeed);
  for(const [engine,game] of [[rc,a],[old,previous]]){
    for(let n=0;n<50;n++) {
      if(game.mode==="upgrade") assert(engine.select(0));
      else engine.step(.3);
    }
  }
  assert.deepEqual([a.time,a.kills,a.active,a.passive,a.p.hp],[previous.time,previous.kills,previous.active,previous.passive,previous.p.hp]);
  cases.push({check:"Old rule saved and standard model unchanged after visual draws",seed:frozen.seed,time:a.time});

  const priorEndless=await advance(old);
  priorEndless.time=1670;
  assert(rc.validate(old.snapshot()));
  const game=await advance(rc);
  game.time=1100;game.level=27;
  rc.level();
  const offered=game.presented.filter(card=>card.kind==="r5Growth");
  assert.equal(game.presented.length,3);
  assert.equal(offered.length,1);
  assert(rc.select(game.presented.indexOf(offered[0])));
  assert.equal(game.r5.upgrades[offered[0].id],1);
  assert(rc.validate(rc.snapshot()));
  rank(rc,game,"blade","active",4);rank(rc,game,"magnet","passive",3);
  game.level=29;
  rc.level();
  assert.equal(game.presented.filter(card=>card.kind==="r5Growth").length,0);
  cases.push({check:"Real optional slot, rank validation and near-recipe protection",offered:offered.map(card=>card.id)});
  assert(rc.select(0));

  const phases=[];
  for(const time of [5400,5470,7200,7290]) {
    game.time=time;priorEndless.time=time;
    const tested=rc.rcProbe(), control=old.rcProbe();
    assert(tested.clock===3600 && control.clock===time);
    assert.equal(tested.tier,12);
    phases.push({tested,control});
  }
  assert(phases[0].tested.pressure>phases[1].tested.pressure);
  assert(phases[3].tested.pressure>phases[2].tested.pressure);
  cases.push({check:"90/120-minute chase and pressure calculation",phases});
  fs.writeFileSync(out,JSON.stringify({status:"PASS",cases},null,2)+"\n",{flag:"wx"});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
