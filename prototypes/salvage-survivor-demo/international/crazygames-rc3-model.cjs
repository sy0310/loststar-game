/* Fixed-seed comparisons on the actual packaged combat and ordinary choice transactions. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {Worker,isMainThread,parentPort,workerData}=require("node:worker_threads");
const {createModel}=require("../tests/model-harness.cjs");
const {run,routes}=require("./crazygames-round2-growth-probe.cjs");
const {hooksFor}=require("./crazygames-round5-model.cjs");
const {defense}=require("./crazygames-round4-strategies.cjs");

const policies=["random","immediate","owned","survival","discovered"];
const guns=new Set(["cannon","drone","arc","missile","blade","prism","gravity"]);
const diagnosis=[1187184640,1187394098,1187603556,1187813014,1188022472,1188231930,
  1188441388,1188650846,1188860304,1189069762,1189279220,1189488678];
const holdout=Array.from({length:30},(_,index)=>createHash("sha256")
  .update("lostship-rc3-random-discovery-holdout-2026-12-04-"+index).digest().readUInt32BE(0));
const finalSeeds=Array.from({length:30},(_,index)=>createHash("sha256")
  .update("lostship-rc3-retained-growth-independent-2026-12-04-"+index).digest().readUInt32BE(0));
function pick(game,policy,random,knownRoute) {
  if (policy==="random") return Math.floor(random()*game.presented.length);
  const hull=game.p.hp/game.p.maxhp;
  const urgency=hull<.31 ? 2.35 : hull<.58 ? 1.4 : .31;
  let best=-Infinity, selected=0;
  for (const [index,card] of game.presented.entries()) {
    const rank=game.active[card.id] || game.passive[card.id] || 0;
    let score=4;
    if (card.kind==="evo") score=55;
    else if (card.kind==="fusion") score=75;
    else if (card.kind==="cache") score=15+card.grants.reduce((sum,item)=>sum+(item.level-item.from)*5,0);
    else if (card.kind==="r5Growth") score=17;
    else if (card.kind==="active" && guns.has(card.id))
      score=rank ? 14+(rank<3 ? 5 : 1) : 12;
    else if (card.id==="repair") score=hull<.32 ? 60 : hull<.56 ? 23 : 0;
    if (["owned","survival","discovered"].includes(policy) && rank)
      score+=card.kind==="active" ? 5+rank*2 : 3+rank*1.4;
    if (policy==="survival") score+=defense(card,game)*urgency;
    if (policy==="discovered") {
      const i=knownRoute.passives.indexOf(card.id);
      if (i>=0 && game.active[knownRoute.actives[i]]) score+=16+rank;
      if (knownRoute.actives.includes(card.id) && !game.fused[knownRoute.id]) score+=rank ? 10 : 15;
    }
    if (score>best) {best=score;selected=index;}
  }
  return selected;
}
async function engine(root) {
  const sources=Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(file=>[file,
    fs.readFileSync(path.join(root,"src",file),"utf8")]));
  assert(sources["game.js"].includes("const QA = false;"));
  sources["game.js"]=sources["game.js"].replace("const QA = false;","const QA = true;");
  return (await createModel(sources,{width:907,height:510,native:true})).SurvivorQA;
}
function sample(row,game,endless) {
  const decisions=row.decisions.map(({time,kind,pick,options,source})=>({time,kind,pick,options,source}));
  const signature=createHash("sha256").update(JSON.stringify({decisions,events:row.events,milestones:row.milestones,
    builds:row.builds,damage:row.damage,shots:row.shots,shipDamage:game.metrics.shipDamage,p:game.p,end:row.end,
    seed:game.visualSeed,final:row.finalBuild})).digest("hex");
  return { seed:row.seed,policy:row.policy,arm:row.arm,firstUpgrade:row.firstUpgrade,
    five:row.end>=300,firstEvolution:row.firstEvolution,firstFusion:row.firstFusion,
    firstAdvanced:row.events.find(event=>event.kind==="evo" || event.kind==="fusion")?.id ?? null,
    finishedStandard:row.end>=900,after900:row.milestones[900]??null,end:row.end,
    kills:row.kills,hull:row.hp,credits:row.credits,fusions:Object.keys(row.finalBuild.fused),
    weapons:Object.keys(row.finalBuild.active).sort(),routeProgress:row.progress,endless,signature };
}
async function work(roots,jobs) {
  const engines=new Map();
  for(const job of jobs) {
    if (!engines.has(job.arm)) engines.set(job.arm,await engine(roots[job.arm]));
    const q=engines.get(job.arm);
    const knownRoute=routes[job.seed%routes.length];
    const endless={available:0,picked:0,first:null};
    const hooks=hooksFor({move:"high",curve:"E3"});
    hooks.choose=(game,policy,random)=>{
      const index=pick(game,policy,random,knownRoute);
      assert.equal(game.round2Focus,undefined,"A controller supplied a target unexpectedly");
      if (game.r5.phase==="endless") {
        if (game.presented.some(card=>card.kind==="r5Growth")) endless.available++;
        if (game.presented[index].kind==="r5Growth") {
          endless.picked++;
          endless.first ??=game.time;
        }
      }
      return index;
    };
    const row=await run(q,job,job.cap,hooks);
    parentPort.postMessage(sample(row,q.state(),endless));
  }
}
async function main() {
  const [phase,baseline,visual,current,out,parallel="5"]=process.argv.slice(2);
  assert(["parity","diagnosis","holdout","refinement","confirm","final"].includes(phase) && baseline && visual && current && out);
  const seeds=phase==="final"?finalSeeds:["holdout","confirm"].includes(phase)?holdout:phase==="parity"?diagnosis.slice(0,4):diagnosis;
  assert.equal(new Set([...diagnosis,...holdout,...finalSeeds]).size,72);
  const oldArms=phase==="parity"?["rc2","visual"]:phase==="refinement"?["rc3Initial","rc3"]:phase==="confirm"?["rc3"]:["rc2","rc3"];
  const jobs=seeds.flatMap(seed=>policies.flatMap(policy=>oldArms.map(arm=>({seed,policy,arm,cap:phase==="parity"?960:1200}))));
  fs.writeFileSync(out,"",{flag:"wx"});
  const groups=Array.from({length:Number(parallel)},()=>[]);
  jobs.forEach((item,index)=>groups[index%groups.length].push(item));
  const rows=[];
  await Promise.all(groups.map(queue=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{roots:{rc2:baseline,visual,rc3Initial:visual,rc3:current},jobs:queue}});
    worker.on("message",row=>{
      rows.push(row);
      fs.appendFileSync(out,JSON.stringify(row)+"\n");
      if(rows.length%20===0) console.log(phase,rows.length+"/"+jobs.length);
    });
    worker.on("error",reject);
    worker.on("exit",code=>code===0?resolve():reject(Error("worker "+code)));
  })));
  assert.equal(rows.length,jobs.length);
  if (phase==="parity") {
    for (const left of rows.filter(row=>row.arm==="rc2")) {
      const right=rows.find(row=>row.arm==="visual" && row.seed===left.seed && row.policy===left.policy);
      assert.equal(left.signature,right.signature,JSON.stringify([left,right]));
    }
    console.log("Visual parity",rows.length/2,"pairs");
  }
  console.log(phase,rows.length);
}
if(isMainThread) main().catch(error=>{console.error(error);process.exitCode=1;});
else work(workerData.roots,workerData.jobs).catch(error=>{throw error;});
