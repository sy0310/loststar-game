/* Test the mounted defensive equipment with actual update and damage functions. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createModel}=require("../tests/model-harness.cjs");
const {standard}=require("./crazygames-round5-balance.cjs");
const [root,out]=process.argv.slice(2);
assert(root && out);
const files=Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>
  [name,fs.readFileSync(path.join(root,"src",name),"utf8")]));

async function main(){
  const rows=[];
  for (const arm of ["L6","L7C2","L7D"]) {
    const rules=arm==="L6" ? files["game.js"] : standard(files["game.js"],arm);
    const model=await createModel({...files,"game.js":rules.replace("const QA = false;","const QA = true;")},
      {width:907,height:510,native:true});
    const q=model.SurvivorQA, b=model.SurvivorBalance;
    for (const rank of [0,1,2,3,4,5]) for (const plated of [false,true]) {
      const perks=plated?{hull:3,engineering:{version:1,thrusters:0,salvage:0,plating:3}}:{};
      const g=q.startModel(92,perks);
      for (let i=0;i<rank;i++) assert(q.pick("repairpod"));
      if (plated) {
        for (let i=0;i<5;i++) assert(q.pick("armor"));
        assert(q.pick("shield"));
      }
      g.time=600;g.spawnTime=1000;
      g.milestoneSeen=b.showcase.milestones.map(m=>m.type+":"+m.at);
      g.p.hp=g.p.maxhp*.5;g.p.inv=0;g.p.shield=plated?1:0;
      if(plated) {
        const hp=g.p.hp;
        q.forceDamage(20);
        assert.equal(hp,g.p.hp);
        assert.equal(g.metrics.shieldsBlocked,1);
        g.p.inv=0;
      }
      q.forceDamage(20);
      const after=g.p.hp;
      q.step(20);
      assert.equal(g.mode,"play");
      rows.push({arm,repairpod:rank,plated,capacity:g.p.maxhp,received:g.metrics.shipDamage,
        blocked:g.metrics.shieldsBlocked,repaired:g.p.hp-after,seconds:g.time-600});
    }
  }
  const high=arm=>rows.find(r=>r.arm===arm && r.repairpod===5 && r.plated);
  assert(high("L7D").repaired<high("L7C2").repaired);
  assert(high("L7D").received>high("L7C2").received);
  fs.writeFileSync(out,JSON.stringify({status:"PASS",scope:"Isolated native 600–620 s equipment fixture; fixed hits, legal kits and zero/three permanent plating. No ordinary win claims.",rows},null,2)+"\n",{flag:"wx"});
}

main().catch(error=>{console.error(error);process.exitCode=1;});
