/* Exercise the fixed game's update function and legal selection, with QA-only observations. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const {Worker,isMainThread,parentPort,workerData}=require("node:worker_threads");
const previous=require("../quality-rc35-playability/model.cjs");
const {instrument}=require("../quality-rc351-playability/model.cjs");
const {researchPick,followTriage}=require("./policy.cjs");
const probe=require.resolve("../../../../../prototypes/salvage-survivor-demo/international/crazygames-round2-growth-probe.cjs");
const {run,routes}=require(probe);
const points=[30,60,120,180,300,450,600,750,900];
const controllers={slow:"novice",basic:"casual",aware:"veteran"};
const stops=[300,600,900];
const round=n=>Math.round(n*1000)/1000;

function replace(source,from,to) {
  assert.equal(source.split(from).length,2,from);
  return source.replace(from,to);
}
function read(root){
  const files=instrument(previous.readAssets(root));
  let js=files["game.js"];
  js=replace(js,'    g.metrics.damage[source] = (g.metrics.damage[source] || 0) + actual;',
    '    g.metrics.damage[source] = (g.metrics.damage[source] || 0) + actual;\n'+
    '    if (enemy.t==="boss") window.rc352BossHit?.(source,actual);');
  js=replace(js,'      if (restored > 0) window.SurvivorRC327.onRepair(g);',
    '      if (restored > 0) { window.rc352Repair?.("pod",restored); window.SurvivorRC327.onRepair(g); }');
  js=replace(js,'          const restored = Math.min(pickup.value, g.p.maxhp - g.p.hp);',
    '          const restored = Math.min(pickup.value, g.p.maxhp - g.p.hp);\n          window.rc352Repair?.("pickup",restored);');
  js=replace(js,'    const repaired = option.id === "repair" ? upgradeRepairAmount() : 0;',
    '    const repaired = option.id === "repair" ? upgradeRepairAmount() : 0;\n'+
    '    if (repaired) window.rc352Repair?.("card",Math.min(repaired,g.p.maxhp-g.p.hp));');
  return {...files,"game.js":js};
}

function rerollRunner() {
  const before="      const options=g.presented;";
  const original=fs.readFileSync(probe,"utf8").replace(/^#![^\n]*\n/,"");
  const source=replace(original,before,
    "      if (hooks.beforePick) await hooks.beforePick(q,g);\n"+before);
  const runner={exports:{}};
  new Function("require","__dirname","module",source)(createRequire(probe),path.dirname(probe),runner);
  return runner.exports.run;
}

function phaseStats(){
  return {samples:0,near:0,enemies:0,bosses:0,contacts:0,blocks:0,acceptedHits:0,hullLost:0,
    enemyKinds:{},hostileClose:0,repairs:{},damage:{},bossDamage:{},kills:0,experience:0,cards:0,starts:null,ends:null};
}
const plus=(obj,key,n)=>obj[key]=(obj[key]||0)+n;
const distance=(enemy,g)=>Math.hypot(enemy.x-g.p.x,enemy.y-g.p.y);
const sliceOf=t=>points.find(n=>n>=t-.001)||points.at(-1);

async function trial(root,jobs,emit){
  const model=await previous.adapter()(read(root),{width:907,height:510,native:true});
  for(const job of jobs){
    const q=model.SurvivorQA;
    const configured=previous.profiles[job.profile];
    const base=previous.hooks(configured);
    const input=previous.hooks(previous.profiles[controllers[job.driver]||"casual"]).input;
    const hooks={...base,checkpoints:[...points]};
    if (job.driver) hooks.input=input;
    const stages=Object.fromEntries(points.map(t=>[t,phaseStats()]));
    const checkpoints={};
    const logic=[], rerollLog=[];
    const hitTimes=[];
    const growth=Object.fromEntries(routes.map(r=>[r.id,{
      weapon:[null,null],support:[null,null],weaponMax:[null,null],supportMax:[null,null],
      ready:[null,null],evolutionOffer:[null,null],evolved:[null,null],both:null,fusionOffer:null,
      fused:null,declined:[],slotBlocked:[null,null,null,null],recovered:[],
    }]));
    let nextSnapshot=0, lastDamage={}, lastKills=0, lastXp=0, routeWindow=null, endedWindow=null;
    const sampleGrowth=g=>{
      for (const route of routes) {
        const s=growth[route.id];
        for(let i=0;i<2;i++){
          const active=g.active[route.actives[i]]||0, support=g.passive[route.passives[i]]||0;
          if(active) s.weapon[i]??=round(g.time);
          if(support) s.support[i]??=round(g.time);
          if(active===5) s.weaponMax[i]??=round(g.time);
          if(support===5) s.supportMax[i]??=round(g.time);
          if(active===5&&support===5) s.ready[i]??=round(g.time);
          if(g.evolved[route.actives[i]]) s.evolved[i]??=round(g.time);
          const missing=[!active,!support];
          const full=[Object.keys(g.active).length+Object.keys(g.fused).length>=g.rules.activeSlots,
            Object.keys(g.passive).length>=g.rules.passiveSlots];
          for (let kind=0;kind<2;kind++){
            const check=i*2+kind;
            if(missing[kind]&&full[kind])s.slotBlocked[check]??=round(g.time);
            if(s.slotBlocked[check]!==null&&!full[kind]&&!s.recovered.includes(check))s.recovered.push(check);
          }
        }
        if(s.evolved.every(x=>x!==null))s.both??=round(g.time);
        if(g.fused[route.id])s.fused??=round(g.time);
      }
    };
    function sample(g){
      sampleGrowth(g);
      const s=stages[sliceOf(g.time)];
      if(!s.starts)s.starts=round(g.time);
      s.ends=round(g.time);
      for(const [id,value] of Object.entries(g.metrics.damage)){
        plus(s.damage,id,value-(lastDamage[id]||0));
        lastDamage[id]=value;
      }
      s.kills+=g.kills-lastKills;lastKills=g.kills;
      s.experience+=g.metrics.collectedXP-lastXp;lastXp=g.metrics.collectedXP;
      if(g.time>=nextSnapshot){
        nextSnapshot=g.time+1;
        const alive=g.enemy.filter(e=>e.hp>0);
        s.samples++; s.enemies+=alive.length; s.bosses+=alive.filter(e=>e.t==="boss").length;
        for(const e of alive){
          if(distance(e,g)<135){s.near++;plus(s.enemyKinds,e.t,1);}
        }
        s.hostileClose+=(g.enemyShots||[]).filter(shot=>distance(shot,g)<135).length;
      }
      if(routeWindow&&g.time>=routeWindow.started+45&&!endedWindow){
        endedWindow={at:round(g.time),dealt:{...g.metrics.damage},blocks:g.metrics.shieldsBlocked,kills:g.kills,
          hullLost:g.metrics.shipDamage,hp:g.p.hp};
      }
      for(const t of points)if(g.time>=t-.001&&!checkpoints[t]){
        checkpoints[t]={hp:g.p.hp/g.p.maxhp,damage:g.metrics.shipDamage,blocks:g.metrics.shieldsBlocked,
          repair:g.metrics.r5Repair??0,level:g.level,kills:g.kills,credits:g.credits,
          equipment:{active:{...g.active},passive:{...g.passive},evolved:{...g.evolved},fused:{...g.fused}}};
      }
    }
    hooks.prepare=(_q,g)=>sampleGrowth(g);
    hooks.sample=sample;
    const equipped=base.choose;
    if(job.refresh)hooks.beforePick=async (q,g)=>{
      if(g.upgradeSource||g.time<95||g.time>550||!g.rerollsRemaining)return;
      if(g.presented.some(card=>["evo","fusion"].includes(card.kind)||
        ((card.kind==="active"||card.kind==="passive")&&g[card.kind][card.id])))return;
      const before=g.presented.map(card=>card.id);
      if(await q.reroll())rerollLog.push({time:round(g.time),before,
        after:g.presented.map(card=>card.id),remaining:g.rerollsRemaining});
    };
    hooks.choose=(g,policy,random,route)=>{
      sampleGrowth(g);
      const pressure={density:g.enemy.filter(e=>e.hp>0&&distance(e,g)<135).length,
        hits:hitTimes.filter(t=>t>=g.time-14).length};
      const hand=job.picker==="triage" ? followTriage(g) : -1;
      let choice=job.picker==="native" ? equipped(g,policy,random,route) :
        researchPick(job.picker==="triage"?"pressure":job.picker,g,random,route,pressure);
      if(hand>=0)choice=hand;
      if(job.picker==="supply"&&!g.presented.some(card=>card.kind==="evo"||card.kind==="fusion"))
        for(const recipe of routes) {
          const bonus=g.presented.findIndex(card=>recipe.passives.includes(card.id)&&
            (g.active[recipe.actives[recipe.passives.indexOf(card.id)]]||0)>=3&&
            (g.passive[card.id]||0)<3);
          if(bonus>=0){ choice=bonus; break; }
        }
      const picked=g.presented[choice], ids=g.presented.map(o=>o.id);
      for(const recipe of routes){
        const s=growth[recipe.id];
        for(let i=0;i<2;i++)if(ids.includes(recipe.evolutions[i]))s.evolutionOffer[i]??=round(g.time);
        if(ids.includes(recipe.id))s.fusionOffer??=round(g.time);
        const ingredients=recipe.actives.concat(recipe.passives).concat(recipe.evolutions,recipe.id);
        const alternate=ids.filter(id=>ingredients.includes(id)&&id!==picked.id);
        if(alternate.length&&!ingredients.includes(picked.id))s.declined.push([round(g.time),picked.id,alternate]);
      }
      if(picked.kind==="fusion"&&!routeWindow){
        routeWindow={id:picked.id,started:g.time,dealt:{...g.metrics.damage},blocks:g.metrics.shieldsBlocked,kills:g.kills,
          hullLost:g.metrics.shipDamage,hp:g.p.hp};
      }
      stages[sliceOf(g.time)].cards++;
      logic.push({time:round(g.time),hp:g.p.hp/g.p.maxhp,picked:picked.id,ids,rerolls:g.rerollsRemaining,
        source:g.upgradeSource?.kind||"level",advancedRoll:g.upgradeSource?.advancedRoll??null,
        pressure,trialCard:g.presented.find(card=>card.rc352Triage||card.rc352Partner)?.id??null});
      return choice;
    };
    model.rc351Hit=(g,source,kind,removed)=>{
      const s=stages[sliceOf(g.time)];
      if (source.startsWith("contact:"))s.contacts++;
      if(kind==="shield")s.blocks++;
      else {s.acceptedHits++;s.hullLost+=removed;hitTimes.push(g.time);}
    };
    model.rc352Repair=(kind,amount)=>plus(stages[sliceOf(q.state().time)].repairs,kind,amount);
    model.rc352BossHit=(source,amount)=>plus(stages[sliceOf(q.state().time)].bossDamage,source,amount);
    const row=await (job.refresh?rerollRunner():run)(q,job,900.02,hooks);
    const g=q.state(); sampleGrowth(g);
    emit({...row,completed:!!g.r5?.standard?.complete,finalHull:g.p.hp,finalShield:g.p.shield,
      deathCause:g.metrics.rc35Death??null,rerolls:g.rerollsRemaining,rerollLog,checkpoints,stages,growth,logic,
      postFusion:routeWindow?{before:routeWindow,after:endedWindow}:null});
  }
}

const driverArms=Object.keys(controllers);
const pickerArms=["fire","balance","hull","pressure","recipe"];
const allProfiles=Object.entries(previous.profiles);
const baseSeeds={d1:1231049,screen:1403849,holdout:1629181,routes:1790029,refresh:2074517,uptake:2381027};
function matrix(set,n) {
  assert(baseSeeds[set]&&Number.isInteger(n)&&n>0);
  return Array.from({length:n},(_,i)=>{
    const seed=baseSeeds[set]+7919*i;
    const route=routes[i%routes.length];
    const make=(profile,picker,driver,target,starter)=>({seed,profile,policy:previous.profiles[profile].policy,
      picker,...(driver?{driver}:{}),...(target?{route:target.id}:{}),...(starter?{starter}:{})});
    if(set==="d1")return driverArms.flatMap(driver=>pickerArms.map(picker=>
      make("casual",picker,driver,picker==="recipe"?route:null)));
    if(set==="routes")return routes.map(target=>make("strategy","recipe","aware",target));
    if(set==="refresh")return [false,true].flatMap(refresh=>["mismatched","random"].map(profile=>
      ({...make(profile,"native"),refresh})));
    if(set==="uptake")return ["triage","supply"].map(picker=>make("casual",picker,"basic"));
    return allProfiles.map(([profile,setting])=>make(profile,"native",null,
      setting.planned||setting.preferred?route:null,setting.preferred?["drone","missile","prism","shield"][i%4]:null));
  }).flat();
}

async function main(){
  const [root,out,set="d1",sizes="12"]=process.argv.slice(2);
  assert(root&&out);
  const jobs=matrix(set,Number(sizes));
  const lanes=Array.from({length:Math.min(Number(process.env.RC352_WORKERS||8),jobs.length)},()=>[]);
  jobs.forEach((job,i)=>lanes[i%lanes.length].push(job));
  const sink=fs.createWriteStream(out,{flags:"wx"});
  let count=0;
  await Promise.all(lanes.map(batch=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{root,batch}});
    worker.on("message",row=>{
      sink.write(JSON.stringify(row)+"\n");
      if(++count%12===0)console.log(count,jobs.length);
    });
    worker.once("error",reject);
    worker.once("exit",code=>code?reject(Error("trial worker failed: "+code)):resolve());
  })));
  await new Promise(resolve=>sink.end(resolve));
  assert.equal(count,jobs.length);
}
if(require.main===module)(isMainThread?main():trial(workerData.root,workerData.batch,row=>parentPort.postMessage(row)))
  .catch(e=>{console.error(e);process.exitCode=1;});
module.exports={matrix,read,stops};
