const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createModel}=require("../tests/model-harness.cjs");
const {ruleset}=require("./crazygames-round5-board.cjs");
const [latest,previous,out]=process.argv.slice(2);
assert(latest&&previous&&out);
const base=root=>Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(file=>[file,fs.readFileSync(path.join(root,"src",file),"utf8")]));
async function qa(root){
  const files=base(root);
  files["game.js"]=files["game.js"].replace("const QA = false;","const QA = true;");
  return (await createModel(files,{width:907,height:510,native:true})).SurvivorQA;
}
const check=(name,run,results)=>Promise.resolve().then(run).then(result=>results.push({name,result:result ?? "PASS"}));

async function main(){
  const results=[];
  await check("actual rule partitions and ten-row retention",()=>{
    const board=ruleset(), profile={};
    function entry(n,rule="A",bracket="zero",route="thunderhive"){
      return board.normalize("run-"+rule+"-"+bracket+"-"+n,"endless",{time:920+n,kills:21,level:6,fused:{[route]:true}},
        {rule,bracket,starter:"cannon",date:n});
    }
    for(let n=1;n<=15;n++) assert(board.record(profile,entry(n)));
    assert(!board.record(profile,entry(15)));
    assert.equal(board.entries(profile,"endless","A","zero").length,10);
    assert.equal(board.entries(profile,"endless","A","zero")[0].time,935);
    assert.equal(board.entries(profile,"endless","A","zero","blastwheel").length,0);
    board.record(profile,entry(1,"B","zero","blastwheel"));
    board.record(profile,entry(1,"A","reserved","blastwheel"));
    assert.equal(board.entries(profile,"endless","B","zero","blastwheel").length,1);
    assert.equal(board.entries(profile,"endless","A","reserved","blastwheel").length,1);
    assert(board.migrate(profile,[{id:"legacy",time:600,kills:180,level:17,victory:true}]));
    assert(!board.migrate(profile,[]));
    assert.equal(board.entries(profile,"standard","legacy","unknown").length,1);
  },results);
  const [q,old]=await Promise.all([qa(latest),qa(previous)]);
  await check("legacy snapshot keeps original settlement and rules",async()=>{
    const prior=old.startModel(19);
    prior.time=899.99;
    const snapshot=old.snapshot();
    assert(q.validate(snapshot));
    assert.equal(snapshot.game.r5,undefined);
    old.step(.02);
    assert.equal(prior.mode,"results");
  },results);
  await check("prepared save continues, advances stage, grows, and does not end at 60 minutes",async()=>{
    const g=q.startModel(99321);
    const preset=[
      ["cannon","lens","piercebeam"],["shield","armor","reactiveaegis"],
    ];
    for (const [weapon,passive,evolution] of preset) {
      for(let level=1;level<=5;level++){
        if((g.active[weapon] || 0)<5) assert(q.pick(weapon));
        assert(q.pick(passive));
      }
      assert(q.reward(true) && q.pick(evolution));
    }
    assert(q.reward(true) && q.pick("ionbastion"));
    g.level=26;
    g.time=899.99;
    g.p.hp=70;
    g.p.inv=0;
    g.spawnTime=20;
    q.step(.03);
    assert.equal(g.mode,"r5Gate");
    assert.equal(g.p.hp,70);
    const gate=q.snapshot();
    assert(q.validate(gate));
    assert(await q.r5Continue());
    assert.equal(g.r5.phase,"endless");
    assert.equal(g.p.hp,70);
    assert.equal(g.p.inv,0);
    assert.equal(g.time,900);
    assert.deepEqual(g.fused,{ionbastion:true});
    assert(!await q.r5Continue());
    if(g.rules.r5Growth==="EG2B") {
      q.level();
      assert.equal(g.level,27);
      assert.equal(g.presented.length,3);
      assert.equal(g.presented.filter(card=>card.kind==="r5Growth").length,1);
      const slot=g.presented.findIndex(card=>card.kind==="r5Growth");
      const id=g.presented[slot].id;
      assert(q.select(slot));
      assert.equal(g.r5.upgrades[id],1);
      assert(q.validate(q.snapshot()));
    }
    if(["EG2","EG2B"].includes(g.rules.r5Growth)) {
      assert(q.options().some(card=>card.id==="r5Tune-ionbastion"));
      for(let n=(g.r5.upgrades["r5Tune-ionbastion"]||0)+1;n<=5;n++) assert(q.pick("r5Tune-ionbastion"));
      assert(!q.options().some(card=>card.id==="r5Tune-ionbastion"));
      assert.equal(g.r5.upgrades["r5Tune-ionbastion"],5);
    }
    const stages=[];
    for (const time of [1200.02,1500.02,1800.02,2400.02,3600.02,3660.02]) {
      g.time=time;
      g.p.inv=0;
      g.p.hp=g.p.maxhp;
      q.step(.02);
      const snapshot=q.snapshot();
      assert(q.validate(snapshot));
      assert.equal(g.mode,"play");
      stages.push({time:g.time,threat:g.r5.tier,enemies:g.enemy.length,bytes:Buffer.byteLength(JSON.stringify(snapshot))});
    }
    return stages;
  },results);
  fs.writeFileSync(out,JSON.stringify({status:"PASS",scope:"Fixed-step model plus transactional board policy",results},null,2)+"\n",{flag:"wx"});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
