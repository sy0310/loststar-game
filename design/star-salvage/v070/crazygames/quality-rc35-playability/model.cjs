/* Playability runs reuse the checked-in growth probe and execute the fixed package's rules verbatim. */
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const {Worker,isMainThread,parentPort,workerData}=require("node:worker_threads");
const core=path.resolve(__dirname,"../../../../../prototypes/salvage-survivor-demo");
const harness=path.join(core,"tests/model-harness.cjs");
const {run,choose}=require(core+"/international/crazygames-round2-growth-probe.cjs");
const {aware,controllers}=require(core+"/international/crazygames-round4-strategies.cjs");
const {steer,inputDirections}=require(core+"/tests/capture-v065.cjs");
const profiles={
  novice:{policy:"first",input:"slow"},
  casual:{policy:"firepower",input:"basic"},
  veteran:{policy:"mixed",input:"aware"},
  strategy:{policy:"mixed",input:"aware",planned:true},
  preference:{policy:"mixed",input:"basic",preferred:true},
  random:{policy:"random",input:"basic"},
  mismatched:{policy:"random",input:"slow"},
};
const routes=["thunderhive","blastwheel","eventhorizon","ionbastion"];
const checkpoints=[30,60,180,300,600,900,1200,1500,1800];

function readAssets(root){
  const read=name=>fs.readFileSync(path.join(root,"src",name),"utf8");
  const source=read("game.js");
  assert(source.includes("const QA = false;"));
  const game=source.replace("const QA = false;","const QA = true;")
    .replace("function damageShip(amount)","function damageShip(amount, origin = 'other')")
    .replace("g.metrics.shipDamage += damage;",`g.metrics.shipDamage += damage;
      g.metrics.rc35Damage ??= {};
      g.metrics.rc35Damage[origin]=(g.metrics.rc35Damage[origin] || 0)+damage;
      if(g.p.hp<=0)g.metrics.rc35Death=origin;`)
    .replace("damageShip(shot.damage || 8);","damageShip(shot.damage || 8, 'enemy-shot:'+(shot.kind||'basic'));")
    .replaceAll("damageShip(hazard.damage);","damageShip(hazard.damage, 'hazard:'+hazard.kind);")
    .replace("if (dist(origin, g.p) < 32) damageShip(9);","if (dist(origin, g.p) < 32) damageShip(9, 'siege-zone');")
    .replace(": 6,\n        );",": 6, 'contact:'+enemy.t,\n        );");
  const files=Object.fromEntries(["balance.js","art-catalog.js"].map(name=>[name,read(name)]));
  const index=fs.readFileSync(path.join(root,"index.html"),"utf8");
  files.identity=JSON.parse(index.match(/window\.SurvivorBuild = (\{[^\n]+\});/)[1]);
  files.presentation=[...index.matchAll(/src="\.\/src\/([^" ]+-(?:visuals|optics|repair|motion)\.js)"/g)].map(match=>read(match[1]));
  files["game.js"]=game;
  return files;
}

function adapter(){
  let code=fs.readFileSync(harness,"utf8");
  code=code.replace('  scope.window = scope;',`  scope.SurvivorBuild=sourceFiles.identity;
  scope.SurvivorI18n={text:value=>String(value),apply(){},css(){},language:()=>"en",mount(){},refresh(){},labels(){}};
  scope.document.body=element("body");
  scope.document.body.classList.contains=()=>false;
  scope.globalThis=scope;
  scope.MutationObserver=class{observe(){}};
  scope.window = scope;`);
  const before='  for (const file of ["balance.js", "game.js"])';
  assert(code.includes(before));
  code=code.replace(before,`  sourceFiles.presentation.forEach((source,index)=>execute(source,"visual-"+index+".js"));
`+before);
  const out={exports:{}};
  new Function("require","__dirname","module",code)(createRequire(harness),path.dirname(harness),out);
  return out.exports.createModel;
}

function input(kind,g,previous,view){
  const drift=Math.floor(g.time/6)%12;
  let direction;
  if(kind==="slow")direction=drift<2&&g.time<9?-1:Math.floor(drift/3)*2;
  else if(kind==="basic"&&drift%5===4)direction=previous;
  else direction=(kind==="aware"?aware:steer)(g,previous,true,view);
  return {direction,interval:kind==="slow"?1.2:kind==="basic"?.7:.34,
    keys:Object.fromEntries((inputDirections[direction]||[]).map(key=>[key,true]))};
}
const dynamic=controllers({strategy:"dynamic"}).choose;
function hooks(profile){
  return {
    checkpoints, async gate(q){assert(await q.r5Continue(),"Model storage could not enter endless");},
    input:(g,prior,view)=>input(profile.input,g,prior,view),
    choose(g,policy,random,route){
      if(profile.planned)return dynamic(g,policy,random,route);
      if(profile.preferred&&g.level>=5&&random()>.34)return choose(g,"mixed",random,route);
      if(policy==="mixed"&&random()<.15)return choose(g,"random",random,null);
      return choose(g,policy,random,null);
    },
  };
}

async function runSlice(root,jobs,cap,consume){
  const files=readAssets(root);
  const model=await adapter()(files,{width:907,height:510,native:true});
  for(const job of jobs){
    const profile=profiles[job.profile];
    const context=hooks(profile);
    let last=null, gate=null;
    context.sample=g=>{
      if(g.time!==last?.time)last={time:g.time,hp:g.p.hp,maxHP:g.p.maxhp,shipDamage:g.metrics.shipDamage,
           repair:g.metrics.r5Repair??g.metrics.repaired??0,blocks:g.metrics.shieldsBlocked,boss: g.enemy.filter(e=>e.t==="boss"&&e.hp>0).map(e=>[e.id,e.hp,e.maxhp])};
      if(g.mode==="r5Gate")gate={time:g.time,credits:g.credits,hp:g.p.hp};
    };
    const data=await run(model.SurvivorQA,job,cap,context);
    const g=model.SurvivorQA.state();
    const receipt=g.r5?.standard||null;
    const classification=g.p.hp<=0?"death":data.end>=cap-.001?"right-censored":data.status;
    consume({...data,last,gate,receipt,classification,rules:g.rules,finalPhase:g.r5?.phase??null,
      cause:g.metrics.rc35Death??null, shipDamageByCause:g.metrics.rc35Damage??{}});
  }
}

async function main(){
  const [root,out,repeat="12",seconds="1800"]=process.argv.slice(2);
  assert(root&&out,"<fixed build root> <NDJSON output> [seeds] [cap]");
  const n=Number(repeat),cap=Number(seconds);
  const seeds=Array.from({length:n},(_,i)=>150013+7919*(i+Number(process.env.RC35_SEED_OFFSET||0)));
  const selected=(process.env.RC35_PROFILES||Object.keys(profiles).join(",")).split(",");
  const jobs=seeds.flatMap((seed,i)=>Object.entries(profiles).filter(([key])=>selected.includes(key)).map(([profile,values])=>
    ({profile,seed,policy:values.policy,route:values.planned||values.preferred?routes[i%4]:null,
      ...(values.preferred?{starter:["drone","missile","prism","shield"][i%4]}:{})})));
  const stream=fs.createWriteStream(out,{flags:"wx"});
  const lanes=Array.from({length:Math.min(5,n)},()=>[]);
  jobs.forEach((job,i)=>lanes[i%lanes.length].push(job));
  let completed=0;
  await Promise.all(lanes.map(batch=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{root,batch,cap}});
    worker.on("message",row=>{stream.write(JSON.stringify(row)+"\n");if(++completed%7===0)console.log(completed,jobs.length);});
    worker.once("error",reject);
    worker.once("exit",code=>code?reject(Error("Worker failed "+code)):resolve());
  })));
  await new Promise(resolve=>stream.end(resolve));
  assert.equal(completed,jobs.length);
}
if(require.main===module)(isMainThread?main():runSlice(workerData.root,workerData.batch,workerData.cap,row=>parentPort.postMessage(row)))
  .catch(e=>{console.error(e);process.exitCode=1;});
module.exports={readAssets,adapter,profiles,hooks,checkpoints};
