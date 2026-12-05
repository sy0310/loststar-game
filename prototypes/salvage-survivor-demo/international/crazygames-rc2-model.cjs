const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { Worker,isMainThread,parentPort,workerData } = require("node:worker_threads");
const { createModel } = require("../tests/model-harness.cjs");
const { run,routes } = require("./crazygames-round2-growth-probe.cjs");
const { hooksFor,auditDamage } = require("./crazygames-round5-model.cjs");
const { contactRules,measureContact } = require("./crazygames-rc2-combat.cjs");
const { chase,control,trajectory } = require("./crazygames-rc2-pilot.cjs");

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const key = job => [job.growth,...job.arms].join("/");
const snapshot = game => Object.fromEntries(["active","passive","evolved","fused"].map(id=>[id,{...game[id]}]));
const dimensions = {width:907,height:510};
const view = {...dimensions,hudTop:105};
const checkpoints = [300,900,1200,1350,1500,1800,2100,2400,3000,3600];

function load(root,growth) {
  const folder = path.join(root,growth);
  const files=Object.fromEntries(["game.js","balance.js","art-catalog.js"].map(name=>
    [name,fs.readFileSync(path.join(folder,"src",name),"utf8")]));
  const manifest=JSON.parse(fs.readFileSync(path.join(folder,"round5-manifest.json")));
  assert.equal(manifest.growth,growth);
  for (const [name,source] of Object.entries(files))
    assert.equal(sha(source),manifest.files["src/"+name]);
  return files;
}

function code(sources,job) {
  return contactRules(sources[job.growth]["game.js"],job.arms);
}

function preset(q,g,job,balance) {
  for (const target of job.kit) {
    const route = routes.find(item=>item.id===target);
    for (const [i,weapon] of route.actives.entries()) {
      for (let rank=1;rank<=5;rank++) {
        if ((g.active[weapon]||0)<5) assert(q.pick(weapon),weapon);
        assert(q.pick(route.passives[i]),route.passives[i]);
      }
      assert(q.reward(true) && q.pick(route.evolutions[i]));
    }
    assert(q.reward(true) && q.pick(route.id));
  }
  for (let rank=1;rank<=job.defense;rank++) {
    assert(q.pick("repairpod"));
    if ((g.passive.armor||0)<rank) assert(q.pick("armor"));
    if (!g.fused.ionbastion) assert(q.pick("shield"));
  }
  g.level=32;
  g.time=899.99;
  g.milestoneSeen=balance.showcase.milestones.map(mark=>mark.type+":"+mark.at);
}

function battlefield(g,balance,job) {
  const enemies=g.enemy.filter(e=>e.hp>0 && Math.hypot(e.x-g.p.x,e.y-g.p.y)<190);
  let touching=0, pairs=0, topRatio=0;
  const shipSpeed=g.p.speed*(1+.025*(1-Math.pow(.78,g.r5.upgrades.r5Drive||0))/.22);
  const heading=Array.from({length:8},(_,i)=>({x:Math.cos(i*Math.PI/4),y:Math.sin(i*Math.PI/4)}));
  const tracks=enemies.map((e,i)=>{
    touching+=Number(Math.hypot(e.x-g.p.x,e.y-g.p.y)<e.radius+12);
    topRatio=Math.max(topRatio,e.speed*chase(g,e,balance,g.time,job.arms)/shipSpeed);
    for (let j=0;j<i;j++) {
      const other=enemies[j];
      pairs+=Number(Math.hypot(e.x-other.x,e.y-other.y)<.66*(e.radius+other.radius));
    }
    return trajectory(g,e,balance,view,[.2,.45],false,job.arms);
  });
  const lanes=heading.filter(dir=>tracks.every((track,i)=>track.every((point,j)=>
    Math.hypot(g.p.x+dir.x*shipSpeed*[.2,.45][j]-point.x,g.p.y+dir.y*shipSpeed*[.2,.45][j]-point.y)>enemies[i].radius+15))).length;
  return [enemies.length,touching,pairs,lanes,topRatio,enemies.filter(e=>e.warn>0).length,enemies.filter(e=>e.charge>0).length];
}

async function worker(root,jobs) {
  const sources=Object.fromEntries([...new Set(jobs.map(job=>job.growth))].map(growth=>[growth,load(root,growth)]));
  const engines=new Map();
  for (const job of jobs) {
    const id=key(job);
    if (!engines.has(id)) {
      const body=auditDamage(measureContact(code(sources,job))).replace("const QA = false;","const QA = true;");
      engines.set(id,await createModel({...sources[job.growth],"game.js":body},{...dimensions,native:true}));
    }
    const scope=engines.get(id), q=scope.SurvivorQA, balance=scope.SurvivorBalance;
    const hooks=hooksFor(job), timeline=[], offers=[];
    let nextT=0, staticKit;
    hooks.checkpoints=checkpoints;
    hooks.input=control(job,balance,hooks.input);
    if (job.kit) {
      hooks.prepare=(q,g)=>{preset(q,g,job,balance); staticKit=snapshot(g);};
      const enter=hooks.gate;
      hooks.gate=async(q,g)=>{
        await enter(q,g);
        for(const [id,rank] of Object.entries(job.upgrades||{})) g.r5.upgrades[id]=rank;
      };
    }
    const choose=hooks.choose;
    hooks.choose=(g,policy,random,route)=>{
      const index=job.kit ? Math.max(0,g.presented.findIndex(card=>card.id==="salvage")) : choose(g,policy,random,route);
      if (g.r5.phase==="endless") {
        const legal=q.options().filter(card=>card.kind==="r5Growth").map(card=>card.id);
        const opts=g.presented.map(({id,kind,recipeRecommended,defenseRecommended})=>[id,kind,!!recipeRecommended,!!defenseRecommended]);
        offers.push({time:g.time,legal,opts,picked:g.presented[index].id});
      }
      return index;
    };
    const wrapped=job.kit ? {...q,select(index){
      const selected=q.select(index), g=q.state();
      if (selected) {
        Object.assign(g,structuredClone(staticKit));
        g.r5.upgrades={...job.upgrades};
      }
      return selected;
    }} : q;
    hooks.sample=g=>{
      if (g.time<nextT) return;
      nextT=g.time+8;
      const totals=g.metrics;
      timeline.push([g.time,g.p.hp,g.p.maxhp,g.kills,Object.values(totals.damage).reduce((a,b)=>a+b,0),
        totals.shipDamage,totals.r5Repair||0,totals.shieldsBlocked,...battlefield(g,balance,job)]);
    };
    const row=await run(wrapped,job,job.cap,hooks);
    const g=q.state(), audit=q.lateAudit();
    row.endless=g.r5;
    row.timeline=timeline;
    row.offers=offers;
    row.contacts=q.rc2Contacts();
    row.damageAudit=audit;
    row.censored=g.p.hp>0&&g.time>=job.cap-1e-6;
    parentPort.postMessage(row);
  }
}

async function main() {
  const [root,plan,out]=process.argv.slice(2);
  assert(root && plan && out,"Usage: <EG2/EG2R parent directory> <plan> <new output prefix>");
  const jobs=JSON.parse(fs.readFileSync(plan));
  assert(jobs.length && new Set(jobs.map(job=>JSON.stringify(job))).size===jobs.length);
  const sources=Object.fromEntries([...new Set(jobs.map(job=>job.growth))].map(growth=>[growth,load(root,growth)]));
  const outputs=Object.fromEntries(jobs.map(job=>[key(job),sha(code(sources,job))]));
  const fields=["time","hp","maxHp","kills","output","damage","repaired","shieldBlocks","nearEnemies","touching",
    "overlapPairs","predictedLanes","maximumChaseRatio","warnings","charges"];
  const modules=["crazygames-rc2-model.cjs","crazygames-rc2-combat.cjs","crazygames-rc2-pilot.cjs",
    "crazygames-round4-strategies.cjs","crazygames-round4-telemetry.cjs"];
  fs.writeFileSync(out+".manifest.json",JSON.stringify({jobs,outputs,fields,
    runners:Object.fromEntries(modules.map(file=>[file,sha(fs.readFileSync(path.join(__dirname,file)))]))},null,2)+"\n",{flag:"wx"});
  const stream=fs.createWriteStream(out+".ndjson",{flags:"wx"});
  const queues=Array.from({length:Number(process.env.RC_WORKERS||5)},()=>[]);
  jobs.forEach((job,index)=>queues[index%queues.length].push(job));
  let done=0;
  await Promise.all(queues.filter(queue=>queue.length).map(queue=>new Promise((resolve,reject)=>{
    const thread=new Worker(__filename,{workerData:{root,jobs:queue}});
    thread.on("message",row=>{
      stream.write(JSON.stringify(row)+"\n");
      if (++done%16===0||done===jobs.length) console.log(path.basename(out),done,jobs.length);
    });
    thread.once("error",reject);
    thread.once("exit",status=>status?reject(Error("Worker exited "+status)):resolve());
  })));
  await new Promise(resolve=>stream.end(resolve));
  assert.equal(done,jobs.length);
}

(isMainThread?main():worker(workerData.root,workerData.jobs)).catch(error=>{console.error(error);process.exitCode=1;});
