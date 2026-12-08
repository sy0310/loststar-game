/* Fixed-package engine runner. Telemetry is isolated from snapshots and RNG. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {Worker,isMainThread,parentPort,workerData}=require("node:worker_threads");
const {readAssets,adapter,profiles,hooks,checkpoints}=require("../quality-rc35-playability/model.cjs");
const core=path.resolve(__dirname,"../../../../../prototypes/salvage-survivor-demo");
const {run}=require(core+"/international/crazygames-round2-growth-probe.cjs");
const routes=["thunderhive","blastwheel","eventhorizon","ionbastion"];
const clean=n=>Math.round(n*1000)/1000;
const rank=(ship,id)=>ship[id]||0;
const patch=(source,needle,change)=>{
  assert.equal(source.split(needle).length,2,needle);
  return source.replace(needle,change);
};

function instrument(files){
  let source=files["game.js"];
  source=patch(source,"      g.metrics.shieldsBlocked++;",`      g.metrics.shieldsBlocked++;
      window.rc351Hit?.(g,origin,'shield',0,0);`);
  source=patch(source,"    g.p.hp = Math.max(0, g.p.hp - damage);",`    const hullBeforeTrace = g.p.hp;
    g.p.hp = Math.max(0, g.p.hp - damage);
    window.rc351Hit?.(g,origin,'hull',hullBeforeTrace-g.p.hp,damage);`);
  source=patch(source,"      state: () => g,",`      state: () => g,
      context351(){
        const valid=g.enemy.filter(e=>e.hp>0);
        return {targets:valid.map(e=>[e.id,e.t,e.x,e.y,e.speed,e.charge,e.warn,
          ...enemyCircles(e).map(c=>[c.x,c.y,c.radius+12])]),
          evolution:EVO.map(([a,p,id])=>[id,a,p,g.active[a]||0,g.passive[p]||0,!!g.evolved[a]]),
          fusion:FUSION.map(([a,b,id])=>[id,a,b,!!g.evolved[a],!!g.evolved[b],!!g.fused[id]]),
          known:Object.keys(discoveredWeapons()), branch:g.rules.rc351Trial||null};
      },
      grantKnowledge351(id){
        if(!EVO.some(row=>row[2]===id)&&!FUSION.some(row=>row[2]===id))throw Error("Unknown archive id");
        profile.discoveries={items:{...(profile.discoveries?.items||{}),[id]:{time:120}}};
      },`);
  return {...files,"game.js":source};
}

function sector(x,y){
  let angle=Math.atan2(y,x);
  if(angle<0)angle+=2*Math.PI;
  return Math.min(7,Math.floor(angle/(Math.PI/4)));
}
function spacing(g,ctx){
  const {x,y}=g.p;
  const positions=ctx.targets.filter(e=>Math.hypot(e[2]-x,e[3]-y)<156);
  const circles=positions.flatMap(e=>e.slice(7));
  let bearings=0;
  const close=positions.filter(e=>Math.hypot(e[2]-x,e[3]-y)<=94);
  for(const e of close)bearings|=1<<sector(e[2]-x,e[3]-y);
  let clear=0;
  // Static line-of-travel proxy: check 8 rays at 24, 48, 72 px. Incoming projectiles and moving enemies are excluded.
  for(let s=0;s<8;s++){
    const angle=(s+.5)*Math.PI/4;
    if([24,48,72].every(r=>circles.every(c=>Math.hypot(c[0]-x-r*Math.cos(angle),c[1]-y-r*Math.sin(angle))>c[2])))
      clear|=1<<s;
  }
  return {inside56:positions.filter(e=>Math.hypot(e[2]-x,e[3]-y)<=56).length,inside94:close.length,
    inside156:positions.length,bearings,clear,nearest:positions.length?clean(Math.min(...positions.map(e=>Math.hypot(e[2]-x,e[3]-y)))):null,
    localBodies:close.map(e=>[e[0],e[1],clean(e[2]-x),clean(e[3]-y),clean(e[4]),clean(e[5]||0),clean(e[6]||0)])};
}
function pickups(g){
  const result={};
  for(const id of ["xp","heal","scrap"]){
    const items=g.pickups.filter(p=>p.type===id&&p.t>0);
    const nearby=items.filter(p=>Math.hypot(p.x-g.p.x,p.y-g.p.y)<125);
    result[id]=[items.length,items.reduce((total,p)=>total+p.value,0),nearby.length,items.filter(p=>p.magnetized).length];
  }
  return result;
}

function sampler(){
  let previous;
  return (g,ctx)=>{
    const dx=previous?g.p.x-previous.x:0,dy=previous?g.p.y-previous.y:0;
    const elapsed=previous?g.time-previous.t:0;
    const frame={time:clean(g.time),x:clean(g.p.x),y:clean(g.p.y),level:g.level,xp:g.xp,nextXp:g.xpNext,
      collectedXp:g.metrics.collectedXP,credits:g.credits,hp:clean(g.p.hp),maxHp:g.p.maxhp,
      shield:g.p.shield,shieldCooldown:clean(g.p.shieldCooldown),inv:clean(g.p.inv),kills:g.kills,
      damage:clean(Object.values(g.metrics.damage).reduce((a,b)=>a+b,0)),shots:{...g.metrics.shots},
      repair:clean(g.metrics.r5Repair??g.metrics.repaired??0),loss:clean(g.metrics.shipDamage),
      keys:Object.keys(g.keys).filter(key=>g.keys[key]),bearing:elapsed&&Math.hypot(dx,dy)>0?clean(Math.atan2(dy,dx)):null,
      realizedSpeed:elapsed?clean(Math.hypot(dx,dy)/elapsed):0,
      active:{...g.active},passive:{...g.passive},evolved:{...g.evolved},fused:{...g.fused},ready:ctx.evolution,
      fusionReady:ctx.fusion,boss:ctx.targets.filter(e=>e[1]==="boss").map(e=>e[0]),
      spacing:spacing(g,ctx),pickups:pickups(g)};
    previous={t:g.time,x:g.p.x,y:g.p.y};
    return frame;
  };
}

const tagFor=(g,cards)=>{
  const guns=Object.keys(g.active).filter(id=>!["shield","repairpod"].includes(id)).length+Object.keys(g.fused).length;
  if(g.p.hp/g.p.maxhp<.55){
    const defense=cards.findIndex(c=>c.id==="repair" || c.id==="shield" || c.id==="armor");
    if(defense>=0)return defense;
  }
  if(guns<2)return cards.findIndex(c=>c.kind==="active"&&!["shield","repairpod"].includes(c.id));
  return -1;
};

async function slice(root,jobs,cap,emit,detail){
  const files=instrument(readAssets(root));
  const model=await adapter()(files,{width:907,height:510,native:true});
  for(const job of jobs){
    const q=model.SurvivorQA, telemetry=[], hits=[], readiness={}, progressAt={};
    const snapshot=sampler();
    const context=hooks(profiles[job.profile]);
    let started,gate=null,last=null,nextRead=0;
    context.prepare=()=>{
      if(job.known)q.grantKnowledge351(job.known);
      started=snapshot(q.state(),q.context351());
    };
    model.rc351Hit=(g,origin,kind,removed,damage)=>hits.push([clean(g.time),origin,kind,clean(removed),
      clean(damage),clean(g.p.hp),clean(g.p.x),clean(g.p.y)]);
    const chooseBase=context.choose;
    context.choose=(g,policy,random,route)=>{
      const baseline=chooseBase(g,policy,random,route);
      if(job.advice&&["casual","novice"].includes(job.profile)&&g.level%2===0){
        const i=tagFor(g,g.presented);
        if(i>=0)return i;
      }
      return baseline;
    };
    context.sample=g=>{
      if(g.time<nextRead-.0001&&g.mode==="play")return;
      nextRead=g.time+(detail ? .44 : 1.75);
      const ctx=q.context351();
      for(const e of ctx.evolution){
        if(e[3]===5&&e[4]===5&&!e[5])readiness[e[0]]??=clean(g.time);
      }
      for(const f of ctx.fusion){
        if(f[3]&&f[4]&&!f[5])readiness[f[0]]??=clean(g.time);
      }
      if(g.mode==="r5Gate")gate={time:g.time,credits:g.credits,hp:g.p.hp};
      last=snapshot(g,ctx);
      for(const time of checkpoints)if(g.time>=time&&!progressAt[time])progressAt[time]=last;
      if(detail){
        telemetry.push(last);
        while(telemetry.length>1&&telemetry[0].time<g.time-31)telemetry.shift();
      }
    };
    const row=await run(q,job,cap,context);
    const g=q.state(), end=g.time, isDeath=g.p.hp<=0;
    const damageHits=hits.filter(e=>e[2]==="hull");
    const phaseWindows={};
    if(isDeath&&detail){
      for(const window of [30,10,5]){
        const target=end-window;
        const frame=[started,...telemetry].filter(a=>a.time<=target+.001).at(-1)??telemetry[0]??started;
        phaseWindows[window]={at:frame,loss:clean(g.metrics.shipDamage-frame.loss),hpLost:clean(frame.hp-g.p.hp),
          kills:g.kills-frame.kills,damage:clean((last?.damage||0)-frame.damage),xp:g.metrics.collectedXP-frame.collectedXp,
          repairs:clean((g.metrics.r5Repair??g.metrics.repaired??0)-frame.repair),hits:hits.filter(e=>e[0]>=target)};
      }
    }
    emit({...row,cap,cause:g.metrics.rc35Death??null,death:isDeath,rightCensored:!isDeath&&end>=cap-.001,
      phase:g.r5?.phase,branch:g.rules.rc351Trial??null,readiness,firstHit:damageHits[0]?.[0]??null,firstBlock:hits.find(r=>r[2]==="shield")?.[0]??null,
      hitIntervals:damageHits.slice(1).map((h,i)=>clean(h[0]-damageHits[i][0])),
      hitLog:hits,totalDamageByCause:g.metrics.rc35Damage??{},gate,progressAt,last,phaseWindows,
      ...(isDeath&&detail?{deathTimeline:telemetry}:{})});
  }
}

function jobsFor(set,count){
  const sets={archive:[150013,12],panel:[740503,18],holdout:[930701,18]};
  const [base,max]=sets[set];
  assert(count<=max);
  return Array.from({length:count},(_,i)=>base+7919*i).flatMap((seed,i)=>
    Object.entries(profiles).map(([profile,p])=>({seed,profile,policy:p.policy,route:p.planned||p.preferred?routes[i%4]:null,
      ...(p.preferred?{starter:["drone","missile","prism","shield"][i%4]}:{})})));
}

async function main(){
  const [root,out,set="archive",count="12",seconds="1800",mode="detail"]=process.argv.slice(2);
  assert(root&&out);
  const planned=jobsFor(set,Number(count));
  if(mode==="advice"){
    for(const job of planned)job.advice=true;
  }
  const resume=process.env.RC351_RESUME==="1";
  const id=row=>row.seed+"/"+row.profile;
  const expected=new Map(planned.map(row=>[id(row),row]));
  const completed=new Set();
  if(resume){
    for(const line of fs.readFileSync(out,"utf8").trim().split("\n").filter(Boolean)){
      const row=JSON.parse(line), stable=expected.get(id(row));
      assert(stable&&!completed.has(id(row))&&row.cap===Number(seconds)&&row.advice===stable.advice);
      completed.add(id(row));
    }
  }
  const jobs=planned.filter(row=>!completed.has(id(row)));
  if(!jobs.length)return;
  const stream=fs.createWriteStream(out,{flags:resume?"a":"wx"});
  let total=completed.size;
  const lanes=Array.from({length:Math.min(Number(process.env.RC351_WORKERS||4),jobs.length)},()=>[]);
  jobs.forEach((job,i)=>lanes[i%lanes.length].push(job));
  await Promise.all(lanes.map(batch=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{root,batch,cap:Number(seconds),detail:mode==="detail"}});
    worker.on("message",row=>{stream.write(JSON.stringify(row)+"\n");if(++total%7===0)console.log(total,planned.length);});
    worker.once("error",reject);
    worker.once("exit",code=>code?reject(Error("worker failed "+code)):resolve());
  })));
  await new Promise(resolve=>stream.end(resolve));
  assert.equal(total,planned.length);
}
if(require.main===module)(isMainThread?main():slice(workerData.root,workerData.batch,workerData.cap,row=>parentPort.postMessage(row),workerData.detail))
  .catch(error=>{console.error(error);process.exitCode=1;});
module.exports={jobsFor,tagFor,instrument};
