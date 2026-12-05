const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const {Worker, workerData, parentPort, isMainThread} = require("node:worker_threads");
const {createModel} = require("../tests/model-harness.cjs");
const {run, choose, routeScore} = require("./crazygames-round2-growth-probe.cjs");
const {controllers, aware} = require("./crazygames-round4-strategies.cjs");
const {steer, inputDirections} = require("../tests/capture-v065.cjs");
const {standard} = require("./crazygames-round5-balance.cjs");
const {swap} = require("./crazygames-round3-rules.cjs");
const {instrument} = require("./crazygames-round4-telemetry.cjs");
const sha=value=>createHash("sha256").update(value).digest("hex");
const files=["game.js","balance.js","art-catalog.js"];
const read=root=>Object.fromEntries(files.map(name=>[name,fs.readFileSync(path.join(root,"src",name),"utf8")]));

function transform(sources,job,support) {
  if (job.arm==="support") return support;
  if (job.arm==="L6") return sources["game.js"];
  const text=standard(sources["game.js"],job.arm);
  return job.curve ? require("./crazygames-round5-runtime.cjs").voyage(text,job.curve,job.growth || "EG0") : text;
}

function auditDamage(source) {
  const heal='          if (r5Balance()) g.metrics.r5Repair = (g.metrics.r5Repair || 0) + restored;\n';
  const log='          r4Log("heal",{source:"pickup",amount:restored,hp:g.p.hp,max:g.p.maxhp});';
  // Round five tracks the same pickup heal for recommendations. Keep both measurements in order.
  return swap(instrument(swap(source,heal,"")),log,heal+log);
}

function hooksFor(job) {
  if (job.opening) return {checkpoints:[60,180,300]};
  const mixed = controllers({strategy:"dynamic"}).choose;
  const hooks = {
    choose(g,policy,random,route) {
      if (job.growthAware && g.r5?.phase==="endless" && g.p.hp/g.p.maxhp>=.38) {
        const current=g.presented.findIndex(card=>card.id===`r5Tune-${route.id}`);
        const general=g.presented.findIndex(card=>card.kind==="r5Growth");
        if (current>=0 || general>=0) return current>=0 ? current : general;
      }
      if (job.card==="random") return choose(g,"random",random,null);
      if (job.card==="firepower") return choose(g,"firepower",random,null);
      if (job.card==="ordinary") {
        if (random()<.16) return choose(g,"random",random,null);
        return choose(g,"mixed",random,g.level >= 8 ? route : null);
      }
      if (job.card==="target") {
        const ranks=g.presented.map((card,i)=>({i,score:routeScore(card,g,route)+(card.kind==="evo"||card.kind==="fusion"?18:0)}));
        return ranks.sort((a,b)=>b.score-a.score)[0]?.i ?? 0;
      }
      return mixed(g,policy,random,route);
    },
    input(g,previous,view) {
      const drift=Math.floor(g.time / 7) % 11;
      const direction=job.move==="weak"
        ? drift%4*2 : job.move==="basic" && drift===6 && previous>=0
          ? previous : job.move==="high" ? aware(g,previous,true,view) : steer(g,previous,true,view);
      return {direction,interval:job.move==="weak"?1.10:job.move==="basic"?.70:.35,
        keys:Object.fromEntries((inputDirections[direction] || []).map(key=>[key,true]))};
    },
    checkpoints:[60,180,300,450,600,750,900,1200,1500,1800,2400,3600],
  };
  if (job.curve) hooks.gate=(q)=>q.r5Continue();
  return hooks;
}

async function worker() {
  const {roots,jobs}=workerData;
  const base=read(roots.l6), support=read(roots.support)["game.js"];
  let cached, q;
  for (const job of jobs) {
    const key=implementation(job);
    if (cached!==key) {
      cached=key;
      const raw=transform(base,job,support);
      const text=(job.audit ? auditDamage(raw) : raw).replace("const QA = false;","const QA = true;");
      q=(await createModel({...base,"game.js":text},{width:907,height:510,native:true})).SurvivorQA;
    }
    const hooks=hooksFor(job), trends=[];
    let next=1;
    hooks.sample=g=>{
      if (g.time<next) return;
      trends.push([g.time,g.p.hp,g.p.maxhp,g.kills,g.enemy.length,
        Object.values(g.metrics.damage).reduce((a,b)=>a+b,0),g.metrics.shipDamage,
        g.metrics.r5Repair || g.metrics.repaired || 0,g.metrics.shieldsBlocked,
        g.enemy.filter(enemy=>enemy.disabled>.05 || enemy.gravitySlow>.15).length,g.p.shield,
        g.r5?.tier || 0,g.credits]);
      next=g.time+(job.curve?4:2);
    };
    const row=await run(q,job,job.cap||900,hooks);
    const g=q.state();
    row.trends=trends;
    row.finalHull=100*g.p.hp/g.p.maxhp;
    row.endless=g.r5 || null;
    row.effects={hive:g.metrics.hiveIntercepts||0,blade:g.metrics.bladePushes||0,well:g.metrics.gravityShotSeconds||0};
    if (job.audit) row.late=q.lateAudit();
    parentPort.postMessage(row);
  }
}

const implementation=job=>[job.arm,job.curve,job.growth,...(job.audit ? ["damage"] : [])].join("/");

async function main() {
  const [l6,support,plan,out]=process.argv.slice(2);
  assert(l6&&support&&plan&&out,"Usage: <L6 unpacked> <support unpacked> <plan> <output prefix>");
  const roots={l6,support};
  const jobs=JSON.parse(fs.readFileSync(plan,"utf8"));
  const keys=new Set(jobs.map(j=>JSON.stringify(j)));
  assert.equal(keys.size,jobs.length,"Duplicate matrix entries");
  const base=read(l6), control=read(support);
  const arms=new Map(jobs.map(j=>[implementation(j),j]));
  const manifest={jobs,
    sources:Object.fromEntries(Object.entries(roots).map(([id,root])=>[id,
      Object.fromEntries(Object.entries(read(root)).map(([name,src])=>[name,sha(src)]))])),
    transformed:Object.fromEntries([...arms].map(([id,j])=>[id,sha(transform(base,j,control["game.js"]))])),
    ...(jobs.some(j=>j.audit) ? {telemetry:sha(fs.readFileSync(require.resolve("./crazygames-round4-telemetry.cjs")))} : {}),
    trendFields:["time","hull","maxHull","kills","enemies","output","shipDamage","repair","blocks","controlled","shield","tier","credits"]};
  fs.writeFileSync(out+".manifest.json",JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
  const log=fs.createWriteStream(out+".ndjson",{flags:"wx"});
  const queues=Array.from({length:Number(process.env.R5_WORKERS||6)},()=>[]);
  [...jobs].sort((a,b)=>implementation(a).localeCompare(implementation(b)))
    .forEach((job,i)=>queues[i%queues.length].push(job));
  let done=0;
  await Promise.all(queues.filter(row=>row.length).map(queue=>new Promise((resolve,reject)=>{
    const process=new Worker(__filename,{workerData:{roots,jobs:queue}});
    process.on("message",result=>{
      log.write(JSON.stringify(result)+"\n");
      if (++done%20===0 || done===jobs.length) console.log(path.basename(out),done,jobs.length);
    });
    process.once("error",reject);
    process.once("exit",code=>code?reject(Error("Worker exit "+code)):resolve());
  })));
  await new Promise(resolve=>log.end(resolve));
  assert.equal(done,jobs.length);
}
module.exports={auditDamage,hooksFor};
if (require.main===module) (isMainThread?main():worker()).catch(error=>{console.error(error);process.exitCode=1;});
