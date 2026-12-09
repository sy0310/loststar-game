/* Paired runs of the unchanged production update function. Capture combat at two-second intervals. */
const fs=require("node:fs");
const assert=require("node:assert/strict");
const {Worker,isMainThread,parentPort,workerData}=require("node:worker_threads");
const {adapter,profiles,hooks}=require("../quality-rc35-playability/model.cjs");
const {read}=require("../quality-rc352-gameplay/model.cjs");
const {researchPick}=require("../quality-rc352-gameplay/policy.cjs");
const {run,routes}=require("../../../../../prototypes/salvage-survivor-demo/international/crazygames-round2-growth-probe.cjs");
const weapons=["cannon","drone","arc","missile","blade","prism","gravity"];
const marks=[15,30,60,120,180,240,300,360,420,480,540,600,660,720,780,840,900,930,975,1020];
const round=n=>Math.round(n*1000)/1000;
const total=object=>Object.values(object).reduce((a,b)=>a+b,0);

function jobsFor(set,n){
  const seeds={screen:2910449,holdout:3090727,routes:3221093};
  assert(seeds[set]&&Number.isInteger(n)&&n>0);
  return Array.from({length:n},(_,i)=>{
    const seed=seeds[set]+7919*i;
    const focus=routes[i%routes.length].id;
    if(set==="routes")return routes.map(route=>({seed,profile:"strategy",policy:"mixed",route:route.id}));
    return Object.entries({...profiles,adaptive:{...profiles.casual}}).map(([profile,config])=>({
      seed,profile,policy:config.policy,
      ...(config.planned||config.preferred?{route:focus}:{}),
      ...(config.preferred?{starter:["drone","missile","prism","shield"][i%4]}:{})
    }));
  }).flat();
}

async function runSlice(root,jobs,cap,emit,legacy){
  const model=await adapter()(read(root),{width:907,height:510,native:true});
  for(const job of jobs){
    const q=model.SurvivorQA;
    const chosen=hooks(profiles[job.profile==="adaptive"?"casual":job.profile]);
    const baselineChoice=chosen.choose;
    const track=[], breakpoints=[], hits=[], sources={}, bossDamage={};
    let initial, next=0, firstCombo, standard=null;
    const record=(stage,time,id)=>breakpoints.push({stage,time:round(time),id});
    function snapshot(g){
      const near=g.enemy.filter(e=>e.hp>0&&Math.hypot(e.x-g.p.x,e.y-g.p.y)<=150).length;
      const max=g.p.maxhp;
      return [round(g.time),g.kills,g.enemy.filter(e=>e.hp>0).length,near,round(g.p.hp),max,
        round(g.metrics.shipDamage),round(total(sources)),round(total(g.metrics.damage)),
        Object.entries(g.metrics.shots).filter(([id])=>!id.startsWith("hostile-")).reduce((a,[,b])=>a+b,0),
        g.level,g.numberSpawned,g.metrics.shieldsBlocked,g.enemyShots.length,
        g.enemy.filter(e=>e.hp>0&&e.t==="boss").length,g.metrics.collectedXP,round(total(bossDamage))];
    }
    chosen.prepare=(_q,g)=>{
      initial=Object.keys(g.active)[0];
      if(legacy){
        delete g.rules.rc353Trial;
        const old=g.r5.conditions.rule;
        g.r5.conditions.rule=old.replace(/^r5\.3-steps-[abc]/,"r5.3");
      }
      track.push(snapshot(g));
    };
    chosen.checkpoints=marks;
    chosen.sample=g=>{
      if(g.r5?.standard?.complete)standard=g.r5.standard;
      if(!firstCombo&&weapons.filter(id=>g.active[id]).length+Object.keys(g.fused).length>=2){
        firstCombo=round(g.time);
        record("combo",g.time,Object.keys(g.active).join("+"));
      }
      if(g.time>=next-.001){
        track.push(snapshot(g));
        next=g.time+2;
      }
    };
    chosen.choose=(g,policy,random,route)=>{
      const pressure={density:g.enemy.filter(e=>e.hp>0&&Math.hypot(e.x-g.p.x,e.y-g.p.y)<=135).length,
        hits:hits.filter(t=>t>=g.time-14).length};
      let index=baselineChoice(g,policy,random,route);
      if(job.profile==="adaptive"){
        index=researchPick("pressure",g,random,null,pressure);
        if(g.time>=80&&g.p.hp/g.p.maxhp>.59 &&
            !g.presented.some(o=>o.kind==="evo"||o.kind==="fusion"||o.kind==="cache")){
          const intentional=g.presented.findIndex(o=>routes.some(r=>{
            const i=r.passives.indexOf(o.id);
            return i>=0&&(g.active[r.actives[i]]||0)>=3;
          }));
          if(intentional>=0)index=intentional;
        }
      }
      const card=g.presented[index];
      if(card.kind==="active"&&weapons.includes(card.id)&&[2,3,5].includes(card.level))
        record("rank"+card.level,g.time,card.id);
      if(card.kind==="cache")for(const grant of card.grants)if(weapons.includes(grant.id)){
        for(const rank of [2,3,5])if(grant.from<rank&&grant.level>=rank) record("rank"+rank,g.time,grant.id);
      }
      if(["evo","fusion","r5Growth"].includes(card.kind))record(card.kind,g.time,card.id);
      if(card.id==="repair"||card.id==="shield"||card.id==="repairpod"||card.id==="armor")
        record(card.id,g.time,card.id);
      return index;
    };
    model.rc351Hit=(g,_source,kind)=>{
      if(kind==="hull")hits.push(round(g.time));
    };
    model.rc352Repair=(id,amount)=>sources[id]=(sources[id]||0)+amount;
    model.rc352BossHit=(id,amount)=>bossDamage[id]=(bossDamage[id]||0)+amount;
    const row=await run(q,job,cap,chosen);
    const g=q.state();
    if(track.at(-1)[0]<g.time-.01)track.push(snapshot(g));
    emit({...row,initial,firstCombo,breakpoints,measurement:track,hits,sources,bossDamage,
      completed:!!(standard||g.r5?.standard?.complete),phase:g.r5?.phase,cause:g.metrics.rc35Death??null,
      rule:g.r5?.conditions.rule,upgradeRanks:g.r5?.upgrades,finalHull:g.p.hp});
  }
}

async function main(){
  const [root,out,set="screen",num="9",capArg="900.02"]=process.argv.slice(2);
  const cap=Number(capArg), legacy=process.env.RC353_LEGACY==="1";
  assert(root&&out);
  const jobs=jobsFor(set,Number(num));
  const lanes=Array.from({length:Math.min(Number(process.env.RC353_WORKERS||3),jobs.length)},()=>[]);
  jobs.forEach((job,i)=>lanes[i%lanes.length].push(job));
  let complete=0;
  const sink=fs.createWriteStream(out,{flags:"wx"});
  await Promise.all(lanes.map(batch=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{root,batch,cap,legacy}});
    worker.on("message",row=>{
      sink.write(JSON.stringify(row)+"\n");
      if(++complete%8===0)console.log(complete,jobs.length);
    });
    worker.once("error",reject);
    worker.once("exit",code=>code?reject(Error("worker ended "+code)):resolve());
  })));
  await new Promise(resolve=>sink.end(resolve));
  assert.equal(complete,jobs.length);
}
if(require.main===module)(isMainThread?main():
  runSlice(workerData.root,workerData.batch,workerData.cap,row=>parentPort.postMessage(row),workerData.legacy))
  .catch(error=>{console.error(error);process.exitCode=1;});
