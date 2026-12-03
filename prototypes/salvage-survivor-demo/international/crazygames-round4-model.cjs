/* Stage four model matrix. Model clocks and playable rules match the previous baseline. */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { Worker, workerData, parentPort, isMainThread } = require("node:worker_threads");
const { createModel } = require("../tests/model-harness.cjs");
const { run, routes } = require("./crazygames-round2-growth-probe.cjs");
const { reviseSupport } = require("./crazygames-round3-support.cjs");
const { reviseGame } = require("./crazygames-round3-rules.cjs");
const { instrument } = require("./crazygames-round4-telemetry.cjs");

const names = ["game.js","balance.js","art-catalog.js"];
const sha = data => createHash("sha256").update(data).digest("hex");
const readBase = base => Object.fromEntries(names.map(name=>[name,fs.readFileSync(path.join(base,"src",name),"utf8")]));

function transform(source, arm) {
  if (arm === "support") return reviseSupport(source);
  if (arm === "routebalance") return reviseGame(source,{arm});
  return require("./crazygames-round4-rules.cjs").tune(reviseSupport(source),arm);
}

function sample(g) {
  let nearby = 0, controlled = 0, closeShots = 0;
  for (const enemy of g.enemy) if (enemy.hp > 0 && Math.hypot(enemy.x-g.p.x, enemy.y-g.p.y)<180) {
    nearby++;
    if (enemy.disabled > 0 || enemy.gravitySlow > 0 || enemy.recovery > 0) controlled++;
  }
  for (const shot of g.enemyShots) if (Math.hypot(shot.x-g.p.x,shot.y-g.p.y)<160) closeShots++;
  return [g.time,g.p.hp/g.p.maxhp,g.enemy.length,nearby,controlled,closeShots,
    g.hazards.length,g.p.shield,g.kills,Object.values(g.metrics.damage).reduce((a,b)=>a+b,0),
    g.metrics.shipDamage,g.metrics.shieldsBlocked];
}

async function work() {
  const {base,jobs,native} = workerData;
  const sources = readBase(base);
  let current, q;
  for (const job of jobs) {
    if (current!==job.arm) {
      current=job.arm;
      const game=instrument(transform(sources["game.js"],current)).replace("const QA = false;","const QA = true;");
      q=(await createModel({...sources,"game.js":game},{width:907,height:510,native})).SurvivorQA;
    }
    let next = 1;
    const timeline = [];
    const hooks = job.strategy || job.pilot ? require("./crazygames-round4-strategies.cjs").controllers(job) : {};
    const row = await run(q,job,job.cap||900,{...hooks,sample(g){
      if (g.time < next) return;
      timeline.push(sample(g));
      next=Math.floor(g.time)+1;
    }});
    const state=q.state();
    row.late = {...q.lateAudit(), timeline, hullMax:state.p.maxhp,
      effects:Object.fromEntries(["hiveIntercepts","bladePushes","gravityShotSeconds"].map(key=>[key,state.metrics[key]||0]))};
    parentPort.postMessage(row);
  }
}

async function main() {
  const [base, plan, prefix] = process.argv.slice(2);
  assert(base && plan && prefix,"Usage: <F1> <job plan JSON> <new output prefix>");
  const jobs=JSON.parse(fs.readFileSync(plan,"utf8"));
  const identity=readBase(base);
  const arms=[...new Set(jobs.map(job=>job.arm))];
  const keyOf=job=>[job.arm,job.seed,job.route,job.strategy,job.pilot,job.policy,job.cap].join("/");
  const keys=new Set(jobs.map(keyOf));
  assert.equal(keys.size,jobs.length,"Jobs must be distinct");
  const native=process.env.R4_VM !== "1";
  const manifest={jobs,native,
    base:Object.fromEntries(names.map(name=>[name,sha(identity[name])])),
    game:Object.fromEntries(arms.map(arm=>[arm,sha(transform(identity["game.js"],arm))])),
    telemetry:sha(fs.readFileSync(require.resolve("./crazygames-round4-telemetry.cjs"))),
    strategy:jobs.some(job=>job.strategy||job.pilot) ? sha(fs.readFileSync(require.resolve("./crazygames-round4-strategies.cjs"))) : null,
    timelineFields:["time","hullFraction","enemies","nearEnemies","nearControlled","nearShots","hazards","shield","kills","output","shipDamage","blocks"]
  };
  const prior=process.env.R4_RESUME;
  const completed=new Set();
  let history=[];
  if(prior) {
    const earlier=JSON.parse(fs.readFileSync(prior+".manifest.json","utf8"));
    for (const field of ["jobs","base","game","telemetry"]) assert.deepEqual(earlier[field],manifest[field],field);
    if (manifest.strategy) assert.equal(earlier.strategy,manifest.strategy);
    history=fs.readFileSync(prior+".ndjson","utf8").split("\n").slice(0,-1);
    for(const line of history) {
      const key=keyOf(JSON.parse(line));
      assert(keys.has(key)&&!completed.has(key),"Unexpected replay key "+key);
      completed.add(key);
    }
    manifest.resume={from:path.basename(prior),rows:history.length,native:earlier.native||false};
  }
  fs.writeFileSync(prefix+".manifest.json",JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
  const log=fs.createWriteStream(prefix+".ndjson",{flags:"wx"});
  for(const row of history) log.write(row+"\n");
  let finished=history.length;
  const count=Number(process.env.R4_WORKERS || 7);
  const queues=Array.from({length:count},()=>[]);
  for (const [i,job] of jobs.filter(job=>!completed.has(keyOf(job))).sort((a,b)=>b.arm.localeCompare(a.arm)).entries()) queues[i%count].push(job);
  await Promise.all(queues.filter(x=>x.length).map(queue=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{base,jobs:queue,native}});
    worker.on("message",row=>{
      log.write(JSON.stringify(row)+"\n");
      if (++finished%20===0||finished===jobs.length) console.log(prefix,finished,"/",jobs.length);
    });
    worker.once("error",reject);
    worker.once("exit",code=>code?reject(Error("Worker exit "+code)):resolve());
  })));
  await new Promise(resolve=>log.end(resolve));
  assert.equal(finished,jobs.length);
}

(isMainThread ? main() : work()).catch(error=>{console.error(error);process.exitCode=1;});
