const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {Worker,isMainThread,parentPort,workerData}=require("node:worker_threads");
const {createModel}=require("../tests/model-harness.cjs");
const {run,routes}=require("./crazygames-round2-growth-probe.cjs");
const {auditDamage,hooksFor}=require("./crazygames-round5-model.cjs");
const {baseGameSha,gameRules}=require("./crazygames-rc.cjs");
const {swap}=require("./crazygames-round3-rules.cjs");
const sha=data=>createHash("sha256").update(data).digest("hex");

function read(root) {
  return Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>[name,fs.readFileSync(path.join(root,"src",name),"utf8")]));
}
const key=job=>[job.growth,job.audit ? "audit" : "ordinary",job.noPush ? "no-push" : "normal",
  ...(job.contactPatch ? [job.contactPatch] : [])].join("/");

function contactTrial(source, trial) {
  const gate='r5Open() && g.time>=1500 && Object.keys(g.fused).length===1';
  if (trial==="hive") {
    return swap(source,'threat.disabled=Math.max(threat.disabled||0,threat.t==="elite"?.13:.27);',
      `threat.disabled=Math.max(threat.disabled||0,threat.t==="elite"?.13:(${gate}?.57:.27));`);
  }
  if (trial==="well") {
    const withDrag=swap(source,'      enemy.gravitySlow = 0;',`      const rcChargeDrag = enemy.gravitySlow >= .70 && ${gate} && g.fused.eventhorizon ? .58 : 1;
      enemy.gravitySlow = 0;`);
    return swap(withDrag,'speed = newCombat() ? 350 : 315;','speed = (newCombat() ? 350 : 315) * rcChargeDrag;');
  }
  if (trial==="shield") {
    return swap(source,'            enemy.disabled = 0.4;',
      `            enemy.disabled = ${gate} && g.fused.ionbastion && enemy.t!=="boss" ? .72 : .4;`);
  }
  assert.equal(trial,"blade-control");
  return source;
}

function rules(source,job){
  const baseline=gameRules(source,job.growth);
  const text=job.contactPatch ? contactTrial(baseline,job.contactPatch) : baseline;
  return job.noPush ? swap(text,'if (g.fused.blastwheel && lateRule("push")) lateBladePush(enemy);',
    'if (false && g.fused.blastwheel && lateRule("push")) lateBladePush(enemy);') : text;
}

function outfits(q,g,job,balance) {
  for (const id of job.preset) {
    const route=routes.find(r=>r.id===id);
    for (const [i,weapon] of route.actives.entries()) {
      for(let rank=1;rank<=5;rank++) {
        if ((g.active[weapon]||0)<5) assert(q.pick(weapon));
        assert(q.pick(route.passives[i]));
      }
      assert(q.reward(true)&&q.pick(route.evolutions[i]));
    }
    assert(q.reward(true)&&q.pick(route.id));
  }
  for (let i=0;i<5;i++) assert(q.pick("repairpod"));
  if(job.matchDefense) for (let i=0;i<5;i++) {
    if((g.passive.armor||0)<5) assert(q.pick("armor"));
    if(!g.fused.ionbastion && (g.active.shield||0)<5) assert(q.pick("shield"));
  }
  g.level=32;
  g.time=899.99;
  g.milestoneSeen=balance.showcase.milestones.map(mark=>mark.type+":"+mark.at);
  if (job.stress) g.p.hp=g.p.maxhp=50000;
}

async function work({root,jobs}) {
  const sources=read(root);
  let last, scope;
  for (const job of jobs) {
    if (last!==key(job)) {
      last=key(job);
      const text=rules(sources["game.js"],job);
      scope=await createModel({...sources,"game.js":(job.audit ? auditDamage(text) : text).replace("const QA = false;","const QA = true;")},
        {width:907,height:510,native:true});
    }
    const q=scope.SurvivorQA;
    const hooks=hooksFor(job);
    hooks.checkpoints=[300,600,900,1200,1500,1800,2100,2400,3000,3600,4500,5400,6300,7200];
    if (job.preset) hooks.prepare=(q,g)=>outfits(q,g,job,scope.SurvivorBalance);
    if (job.stationary) {
      const original=hooks.input;
      hooks.input=(g,...args)=>g.time>=900 ? {direction:8,interval:.45,keys:{}} : original(g,...args);
    }
    const timeline=[], offers=[];
    let sampled=0;
    const choose=hooks.choose;
    hooks.choose=(g,policy,random,route)=>{
      const index=choose(g,policy,random,route);
      if (g.r5.phase==="endless" && !g.upgradeSource) {
        offers.push({time:g.time,level:g.level,legal:q.options().filter(card=>card.kind==="r5Growth").map(card=>card.id),
          offered:g.presented.filter(card=>card.kind==="r5Growth").map(card=>card.id),
          chosen:g.presented[index]?.id,
          advanced:g.presented.some(card=>card.kind==="evo" || card.kind==="fusion"),
          near:routes.some(r=>r.actives.some((w,i)=>!g.evolved[w]&&g.active[w]>=4&&g.passive[r.passives[i]]>=3))});
      }
      return index;
    };
    hooks.sample=g=>{
      if (g.time<sampled) return;
      const totals=g.metrics;
      timeline.push([g.time,g.p.hp,g.p.maxhp,g.kills,g.enemy.length,Object.values(totals.damage).reduce((a,b)=>a+b,0),
        totals.shipDamage,totals.r5Repair||0,totals.shieldsBlocked,g.enemy.filter(e=>e.disabled>.05||e.gravitySlow>.15).length,
        g.p.shield,g.r5.tier,g.credits,g.shots.length,g.enemyShots.length,g.pickups.length,g.particles.length,
        g.metrics.events.length,g.p.inv,g.r5.surge]);
      sampled=g.time+4;
    };
    const row=await run(q,job,job.cap,hooks);
    const g=q.state();
    row.endless=g.r5;
    row.timeline=timeline;
    row.offers=offers;
    row.effects={hive:g.metrics.hiveIntercepts||0,blade:g.metrics.bladePushes||0,well:g.metrics.gravityShotSeconds||0};
    row.censored=g.p.hp>0&&g.time>=job.cap-1e-6;
    if (job.audit) row.damageAudit=q.lateAudit();
    parentPort.postMessage(row);
  }
}

async function main() {
  const [root,plan,prefix]=process.argv.slice(2);
  assert(root&&plan&&prefix,"Usage: <frozen r3 directory> <plan.json> <new output prefix>");
  const source=read(root);
  assert.equal(sha(source["game.js"]),baseGameSha);
  const jobs=JSON.parse(fs.readFileSync(plan));
  assert.equal(new Set(jobs.map(job=>JSON.stringify(job))).size,jobs.length);
  const outputs=Object.fromEntries(jobs.map(job=>[key(job),sha(rules(source["game.js"],job))]));
  fs.writeFileSync(prefix+".manifest.json",JSON.stringify({jobs,base:baseGameSha,outputs,runner:sha(fs.readFileSync(__filename)),
    fields:["time","hp","maxHp","kills","enemies","damage","received","repaired","blocks","controlled","shield","tier","credits",
      "friendlyShots","hostileShots","pickups","particles","events","invulnerability","surge"]},null,2)+"\n",{flag:"wx"});
  const stream=fs.createWriteStream(prefix+".ndjson",{flags:"wx"});
  const queues=Array.from({length:Number(process.env.RC_WORKERS || 6)},()=>[]);
  jobs.sort((a,b)=>key(a).localeCompare(key(b))).forEach((job,i)=>queues[i%queues.length].push(job));
  let done=0;
  await Promise.all(queues.filter(q=>q.length).map(queue=>new Promise((ok,fail)=>{
    const worker=new Worker(__filename,{workerData:{root,jobs:queue}});
    worker.on("message",row=>{
      stream.write(JSON.stringify(row)+"\n");
      if (++done%16===0||done===jobs.length) console.log(path.basename(prefix),done);
    });
    worker.once("error",fail);
    worker.once("exit",code=>code ? fail(Error(`Worker exited ${code}`)) : ok());
  })));
  await new Promise(resolve=>stream.end(resolve));
  assert.equal(done,jobs.length);
}

(isMainThread?main():work(workerData)).catch(error=>{console.error(error);process.exitCode=1;});
