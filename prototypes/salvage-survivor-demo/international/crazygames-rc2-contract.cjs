const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createModel}=require("../tests/model-harness.cjs");
const {swap}=require("./crazygames-round3-rules.cjs");
const {contactRules}=require("./crazygames-rc2-combat.cjs");
const {chase,trajectory}=require("./crazygames-rc2-pilot.cjs");

const [root,out]=process.argv.slice(2);
const files=Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>
  [name,fs.readFileSync(path.join(root,"src",name),"utf8")]));
const dt=1/60, view={width:907,height:510,hudTop:105};

async function engine(arms) {
  const source=swap(contactRules(files["game.js"],arms),"const QA = false;","const QA = true;");
  const probe=arms.includes("T2") ? "rc2CrowdSpace(dt);" : "";
  return createModel({...files,"game.js":swap(source,"      start: reset,",`      frameEnemies:(dt,crowd)=>{g.time+=dt;if(crowd){${probe}}updateEnemies(dt);},
      start: reset,`)},{...view,native:true});
}

function fixtures(q,time,enemies) {
  const g=q.startModel(17);
  g.time=time;
  g.r5.phase=time>=900?"endless":"standard";
  g.camera={x:g.p.x,y:g.p.y};
  g.enemy=enemies.map((fields,id)=>({
    ...{id,t:"skimmer",x:g.p.x+130,y:g.p.y,speed:112,hp:100,maxhp:100,radius:16,disabled:0,recovery:0,
      warn:0,charge:0,phase:0,flash:0,marked:0,fire:10,pattern:0,chargeAngle:Math.PI},...fields,
  }));
  return g;
}

function distance(enemy,start){
  return Math.hypot(enemy.x-start.x,enemy.y-start.y);
}

async function main() {
  const base=await engine([]), q=base.SurvivorQA, balance=base.SurvivorBalance;
  const records=[];
  for (const time of [1800,2400,3600]) {
    for (const state of [{},{charge:.3},{recovery:.7},{disabled:.2},{gravitySlow:.71},{t:"lancer",warn:.4}]) {
      const g=fixtures(q,time,[state]), enemy=g.enemy[0];
      const start={x:enemy.x,y:enemy.y};
      const expected=trajectory(g,enemy,balance,view,[dt],false,[])[0];
      q.frameEnemies(dt,false);
      const error=distance(enemy,expected);
      assert(error<.002,JSON.stringify({time,state,error}));
      records.push({time,state,factor:chase(g,enemy,balance,time),gameStep:distance(enemy,start),v0NormalStep:112*1.12*dt,error});
    }
  }
  const trials=[];
  for (const arm of ["T1","T2","T3"]) {
    const variant=(await engine([arm])).SurvivorQA;
    const sameA=fixtures(q,898,[{}]), sameB=fixtures(variant,898,[{}]);
    q.frameEnemies(dt,false);variant.frameEnemies(dt,false);
    assert.deepEqual(sameA.enemy,sameB.enemy);
    const fields=arm==="T2" ? [{x:70,y:70,speed:0},{x:70,y:70,speed:0}] : [{x:arm==="T3"?2:130,y:0}];
    const a=fixtures(q,1800,fields), b=fixtures(variant,1800,fields);
    a.p.x=b.p.x=0;a.p.y=b.p.y=0;
    q.frameEnemies(dt,false);variant.frameEnemies(dt,true);
    if (arm==="T1") assert(b.enemy[0].x>a.enemy[0].x);
    if (arm==="T2") assert(distance(b.enemy[0],b.enemy[1])>distance(a.enemy[0],a.enemy[1]));
    if (arm==="T3") {
      assert.equal(a.p.hp,b.p.hp);
      assert(b.enemy[0].x>a.enemy[0].x);
      const immune=fixtures(variant,1800,fields);immune.p.x=0;immune.p.y=0;immune.p.inv=.8;
      variant.frameEnemies(dt,true);
      assert.equal(immune.enemy[0].x,a.enemy[0].x);
    }
    trials.push({arm,hp:[a.p.hp,b.p.hp],positions:[a.enemy.map(e=>[e.x,e.y]),b.enemy.map(e=>[e.x,e.y])]});
  }
  fs.writeFileSync(out,JSON.stringify({status:"PASS",records,trials},null,2)+"\n",{flag:"wx"});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
