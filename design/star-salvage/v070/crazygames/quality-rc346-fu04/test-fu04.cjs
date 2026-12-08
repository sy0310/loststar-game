/* Browser-only instrumentation. The same engine rewards and substeps run on all builds. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [job,out,oldURL,aURL,bURL,engine="chrome"]=process.argv.slice(2);
const builds=[["old",oldURL],["a",aURL],["b",bURL]].filter(([,url])=>url);
const sizes=[[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const seed=601;
const ready=page=>page.waitForFunction(()=>window.SurvivorDemo?.ready()&&!SurvivorDemo.saving());
const mode=(page,name)=>page.waitForFunction(value=>SurvivorDemo.state()?.mode===value,name);

function patch(source){
  function insert(a,b){
    assert.equal(source.split(a).length,2,a);
    source=source.replace(a,b);
  }
  insert("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA");
  insert('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.citadelHold) update(dt);');
  insert("      start: reset,",`
      start: reset,
      citadelOffer(id) {
        g.time=94;g.enemy=[];
        if(id==="piercebeam"){g.active={};g.passive={};}
        const recipe=EVO.find(row=>row[2]===id);
        if(recipe){
          g.active[recipe[0]]=activeMaximum();
          g.passive[recipe[1]]=passiveMaximum();
        }
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        if(!openBossReward())throw Error("Missing Boss reward");
        const slot=g.presented.findIndex(card=>card.id===id&&isLegalUpgrade(card));
        const blocked=id==="ionbastion"?["cannon","shield"].map(key=>{
          const evolved={...g.evolved};delete evolved[key];
          return !availableUpgrades({...g,evolved}).some(card=>card.id===id);
        }):[];
        return {slot,blocked,reward:g.upgradeSource};
      },
      citadelStage(kind,dense,delay) {
        g.time=g.r5.phase==="endless"?1200:96;
        if(kind==="base"){g.active={cannon:5,shield:5};g.passive={lens:5,armor:5};}
        g.p.vx=0;g.p.vy=0;g.p.inv=0;g.p.shield=0;g.p.shieldCooldown=0;
        g.enemy=[];g.enemyShots=[];g.shots=[];g.beams=[];g.arcs=[];g.rings=[];g.bursts=[];g.salvos=[];
        g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.wells=[];g.spawnTime=1000;
        g.celebration=null;g.anomalySeen=true;g.upgradeGrace=30;g.r5.nextSpecial=g.time+50;
        g.encounters.seen=g.encounters.schedule.filter(row=>row.at<=g.time+15).map(row=>row.kind);
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time+16).map(row=>row.type+":"+row.tier);
        g.attackClock={};g.metrics.damage={};g.metrics.shots={};g.metrics.shieldsBlocked=0;g.metrics.shipDamage=0;
        window.citadelTrace={beams:[],blocks:[],ready:[],hull:[]};
        if(!delay&&kind!=="empty")this.citadelEnemies(dense);
        $("toast").classList.remove("visible");updateHud(true);render();
      },
      citadelEnemies(dense) {
        const offsets=[[151,0],[206,0],[260,0],[327,0],[205,-58],[254,-68],[280,31],[245,80],
          [133,104],[160,120],[-180,80],[-149,-109],[-280,33],[-226,-118],[181,-132],[76,166],[51,-151],[298,99]];
        if(dense)for(let i=0;i<20;i++){const a=i*2.399963,r=145+(i%5)*26;offsets.push([Math.cos(a)*r,Math.sin(a)*r]);}
        for(let i=0;i<offsets.length;i++){
          const enemy=spawnEnemy(dense&&i===3?"boss":"skimmer");
          if(!enemy) break;
          const [x,y]=offsets[i];
          Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,speed:dense?4:5,fire:999,hp:40000,maxhp:40000});
        }
      },
      citadelNeedle(near) {
        if(near){
          const contact=spawnEnemy("skimmer") || g.enemy.findLast(enemy=>enemy.t==="skimmer");
          if(contact)Object.assign(contact,{x:g.p.x+96,y:g.p.y+4,speed:0,fire:999,hp:40000,maxhp:40000});
        }
        hostileShot({x:g.p.x+28,y:g.p.y},Math.PI,310,{damage:10});
      },
      citadelVolley() {
        const boss=g.enemy.find(enemy=>enemy.t==="boss" && enemy.hp>0);
        if(boss)enemyFire(boss);
      },
      citadelMove(i) {
        g.keys=i>=98&&i<110?{arrowup:true}:i>=120&&i<133?{arrowleft:true}:
          i>=206&&i<219?{arrowdown:true}:i>=223&&i<235?{arrowright:true}:{};
      },
      citadelGate(){g.time=900;return r5ReachGate();},
      citadelTune(){
        g.time=1200;g.level=24;
        const card=availableUpgrades().find(row=>row.id==="r5Tune-ionbastion"&&row.kind==="r5Growth");
        if(!card)throw Error("Missing legal bastion tuning card");
        g.presented=[card];setMode("upgrade");renderUpgrades(true);
      },
      citadelState(){
        const point=toScreen(g.p.x,g.p.y);
        return {time:g.time,mode:g.mode,seed:g.seed,visualSeed:g.visualSeed,point,player:[g.p.x,g.p.y,g.p.hp,g.p.shield,g.p.shieldCooldown,g.p.inv,g.aim],
          active:{...g.active},evolved:{...g.evolved},fused:{...g.fused},cooldowns:{...g.attackClock},
          shotCount:{...g.metrics.shots},damage:{...g.metrics.damage},upgrades:{...g.r5.upgrades},
          enemies:g.enemy.map(e=>[e.id,e.t,e.x,e.y,e.hp,e.disabled]),
          beams:g.beams.map(b=>[b.source,b.x1,b.y1,b.x2,b.y2,b.t]),rings:g.rings.map(r=>[r.x,r.y,r.to,r.t])};
      },`);
  insert('      window.SurvivorEV06.recordBlock(g,g.rings.at(-1));',`
      if(window.citadelTrace && g.fused.ionbastion)citadelTrace.blocks.push({at:g.time,
        x:g.p.x,y:g.p.y,radius:g.rings.at(-1).to,hp:g.p.hp,cooldown:g.p.shieldCooldown,targets:[]});
      window.SurvivorEV06.recordBlock(g,g.rings.at(-1));`);
  insert('            enemy.disabled = 0.4;\n          }\n        if (g.fused.ionbastion)',`
            enemy.disabled = 0.4;
            if(window.citadelTrace&&g.fused.ionbastion)citadelTrace.blocks.at(-1).targets.push({
              id:enemy.id,distance:dist(enemy,g.p),radius:enemy.radius,disabled:enemy.disabled});
          }
        if (g.fused.ionbastion)`);
  insert('        window.SurvivorEV06.recordReady(g);',`
        if(window.citadelTrace && g.fused.ionbastion)citadelTrace.ready.push({at:g.time,shield:g.p.shield});
        window.SurvivorEV06.recordReady(g);`);
  insert('    g.metrics.shipDamage += damage;',`
    if(window.citadelTrace && g.fused.ionbastion)citadelTrace.hull.push({at:g.time,hp:g.p.hp,amount:damage,cooldown:g.p.shieldCooldown});
    g.metrics.shipDamage += damage;`);
  const begin=source.indexOf("  function beamAttack("),end=source.indexOf("  function enemyFire",begin);
  const unpatched=source.slice(begin,end);
  let beam=unpatched.replace('    g.metrics.shots[source] =',`
    const audit=window.citadelTrace && source==="ionbastion"?{at:g.time,origin:[g.p.x,g.p.y],end:[x,y],target:target.id,
      damage,length:Math.hypot(x-g.p.x,y-g.p.y),counter:damage===170,hits:[]}:null;
    if(audit)citadelTrace.beams.push(audit);
    g.metrics.shots[source] =`);
  beam=beam.replace('        hurtEnemy(',`        const auditHp=enemy.hp;
        hurtEnemy(`);
  beam=beam.replace('          source,\n        );','          source,\n        );\n        if(audit && enemy.hp<auditHp) audit.hits.push({id:enemy.id,x:enemy.x,y:enemy.y,amount:auditHp-enemy.hp});');
  assert(beam.includes('audit.hits'));source=source.replace(unpatched,beam);
  if(job==="perf")insert("    render();\n    raf = requestAnimationFrame(loop);",`
    const began=performance.now();
    render();
    if(window.citadelTiming)citadelTiming.push([elapsed*1000,performance.now()-began,g.enemy.length]);
    raf = requestAnimationFrame(loop);`);
  return source;
}
async function open(browser,url,size,reduced){
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:width===390,
    isMobile:width===390,reducedMotion:reduced?"reduce":"no-preference"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400&&new URL(response.url()).origin===new URL(url).origin)errors.push(response.url());
  });
  await page.addInitScript(seed=>{
    const fill=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=array=>{
      if(array instanceof Uint32Array&&array.length===1){array[0]=seed;return array;}
      return fill(array);
    };
  },seed);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:patch(await response.text())});
  });
  await page.goto(url);
  await ready(page);
  await page.evaluate(()=>window.citadelHold=true);
  await page.locator("#startBtn").click();await mode(page,"play");await ready(page);
  return {page,errors};
}

async function icon(region,tag,sizes){
  return region.locator('img[src*="ionbastion-"]').first().evaluate(async(node,{tag,sizes})=>{
    await node.decode();
    const file=node.currentSrc.split("/").slice(-2).join("/");
    const match=/^rc3(2?)\/ionbastion-(\d+)\.png$/.exec(file);
    if(!match||Boolean(match[1])!==(tag!=="old")||node.naturalWidth!==Number(match[2])||
       tag!=="old"&&!sizes.includes(node.naturalWidth))throw Error("Unexpected icon "+file);
    return file;
  },{tag,sizes});
}

async function award(page,tag,id,still){
  const offered=await page.evaluate(id=>SurvivorQA.citadelOffer(id),id);
  assert(offered.slot>=0&&offered.blocked.every(Boolean),JSON.stringify(offered));
  assert.equal(offered.reward.kind,"boss");
  const card=page.locator(`#upgradeList [data-pick="${offered.slot}"]`);
  if(id==="ionbastion")await icon(card,tag,[64,96,128]);
  if(still)await page.screenshot({path:still});
  await card.click();await mode(page,"play");await ready(page);
  const receipt=await page.evaluate(id=>SurvivorDemo.state().metrics.events.find(row=>row.id===id),id);
  assert.equal(receipt.rewardId,offered.reward.id);
  assert.equal(receipt.kind,id==="ionbastion"?"fusion":"evo");
  return receipt;
}


async function collect(page,tag,test){
  const {kind,dense=false,film=false,reduce=false}=test;
  await page.evaluate(([kind,dense,delay])=>SurvivorQA.citadelStage(kind,dense,delay),[kind,dense,film]);
  if(film){
    const target=path.join(out,tag);
    await fs.mkdir(target,{recursive:true});
    await page.exposeFunction("storeCitadelFrame",(i,data)=>fs.writeFile(path.join(target,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
  }
  const result=await page.evaluate(async({film,kind,dense,reduce})=>{
    const qa=SurvivorQA,original=SurvivorArt.draw,states=[],types=new Set();
    let drawn=[],visual={online:0,depleted:0,ready:0,counter:0};
    SurvivorArt.draw=function(ctx,id,x,y,o){
      if(id.startsWith("fu04_")){drawn.push({id,x,y,frame:o?.frame,angle:o?.angle});types.add(id);}
      return original.call(this,ctx,id,x,y,o);
    };
    try{
      for(let i=0;i<(film?264:kind==="empty"?112:132);i++){
        if(film&&i===24)qa.citadelEnemies(dense);
        if(film&&dense&&i===134)qa.citadelVolley();
        if(kind==="fusion"||kind==="empty"){
          if(i===45||i===80||i===177&&film)qa.citadelNeedle(kind!=="empty"&&i!==80);
          if(film)qa.citadelMove(i);
        }
        qa.step(1/24);drawn=[];qa.runRender();
        const state=qa.citadelState();
        states.push(state);
        if((kind==="fusion"||kind==="empty")&&window.SurvivorFU04){
          const mount=drawn.filter(s=>s.id==="fu04_barrel");
          const pods=drawn.filter(s=>s.id==="fu04_emitter");
          if(mount.length!==1||mount[0].x!==state.point.x||mount[0].y!==state.point.y||pods.length!==2)throw Error("Missing mounted hardware");
          if(state.player[3]===0){
            if(pods.some(p=>p.frame!==0))throw Error("Shield lit during cooldown");
            visual.depleted++;
          }else{
            if(pods.some(p=>p.frame===0))throw Error("Shield ready but graphics depleted");
            visual.online++;
            if(pods.every(p=>p.frame===2))visual.ready++;
          }
          if(reduce&&mount[0].frame!==0)throw Error("Reduced motion recoil");
          if(mount[0].frame===2)visual.counter++;
        }else if(drawn.length)throw Error("FU04 visual bleed");
        if(film)await storeCitadelFrame(i,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
      }
    }finally{SurvivorArt.draw=original;}
    return {states,trace:citadelTrace,types:[...types].sort(),visual,
      still:film?null:document.querySelector("#game").toDataURL("image/png").split(",")[1]};
  },{film,kind,dense,reduce});
  if(result.still)await fs.writeFile(path.join(out,`${tag}-${kind}${reduce?"-reduce":test.tune?"-tuned":""}.png`),Buffer.from(result.still,"base64"));
  const {trace,states,types,visual}=result;
  assert(states.every(row=>row.mode==="play"));
  if(kind==="fusion"||kind==="empty"){
    assert(states.every(row=>!row.active.cannon&&!row.active.shield&&!row.evolved.cannon&&
      !row.evolved.shield&&row.fused.ionbastion));
    assert(trace.blocks.length>0&&trace.hull.length>0&&trace.hull.some(row=>row.cooldown>0));
    for(const blocked of trace.blocks){
      assert.equal(blocked.radius,112);
      assert(blocked.targets.every(t=>t.distance<112+t.radius&&t.disabled===.4));
    }
    if(kind==="empty"){
      assert.equal(trace.beams.length,0);
      assert(trace.blocks.every(row=>row.targets.length===0));
    }else{
      assert(trace.beams.some(b=>b.counter)&&trace.beams.some(b=>!b.counter&&b.hits.length>=2));
      assert(trace.beams.every(b=>Math.abs(b.length-660)<1e-8));
      assert(trace.beams.filter(b=>b.counter).every(b=>trace.blocks.some(r=>r.at===b.at)));
      if(film)assert(trace.ready.some(r=>r.at>trace.blocks[0].at));
    }
    if(tag!=="old"){
      assert(types.includes("fu04_barrel")&&types.includes("fu04_emitter"));
      assert(visual.online>0&&visual.depleted>0);
      if(film)assert(visual.counter>0&&visual.ready>0);
    }
  }
  return {trace,states,types,visual};
}
async function ui(page,tag,size){
  const hud=await icon(page.locator("#loadout"),tag,[16,24,32]);
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await icon(page.locator("#rc3PauseActive"),tag,[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await icon(page.locator("#resultBuild"),tag,[24,32]);
  await page.locator("#r3ResultArchive").click();await page.locator('[data-pane="r3Fusions"]').click();
  const archive=await icon(page.locator("#r3Fusions"),tag,[32,64]);
  assert.equal(await page.locator("#r3Fusions .rc3-unknown img").count(),0);
  await page.locator("#r3Fusions button").filter({has:page.locator('img[src*="ionbastion-"]')}).click();
  const detail=await icon(page.locator("#rc31ArchiveDetail"),tag,[64,96]);
  if(size[0]===821&&tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="ionbastion-fusion.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(video=>video.play());
    await page.waitForFunction(video=>video.currentTime>.1&&video.videoWidth===640,await video.elementHandle());
  }
  return {tag,size,hud,pause,result,archive,detail};
}

async function run(browser,tag,url,test,size){
  const {page,errors}=await open(browser,url,size,test.reduce);
  try{
    const receipts=[];
    if(test.kind!=="base"){
      for(const id of ["piercebeam","reactiveaegis"])receipts.push(await award(page,tag,id));
      if(["fusion","empty"].includes(test.kind))receipts.push(await award(page,tag,"ionbastion",test.film?path.join(out,tag+"-card.png"):null));
    }
    if(test.tune){
      await page.evaluate(()=>SurvivorQA.citadelGate());await mode(page,"r5Gate");
      await page.locator("#r5Continue").click();await mode(page,"play");await ready(page);
      await page.evaluate(()=>SurvivorQA.citadelTune());
      await page.locator('#upgradeList [data-pick="0"]').click();await mode(page,"play");await ready(page);
    }
    let result;
    if(job==="ui")result=await ui(page,tag,size);
    else if(job==="perf"){
      await page.evaluate(()=>{SurvivorQA.citadelStage("fusion",true,false);window.citadelTrace=null;window.citadelHold=false;});
      await page.waitForTimeout(800);
      await page.evaluate(()=>window.citadelTiming=[]);
      await page.waitForTimeout(5500);
      const samples=await page.evaluate(()=>window.citadelTiming);
      assert(samples.length>210);
      const p95=values=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*.95)];
      result={tag,samples,frameP95:p95(samples.map(v=>v[0])),drawP95:p95(samples.map(v=>v[1])),
        long:[50,100,250].map(n=>samples.filter(v=>v[0]>n).length)};
    }else result={tag,receipts,...await collect(page,tag,test)};
    assert.deepEqual(errors,[]);
    return result;
  }finally{await page.close();}
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
  const report={job,engine,version:browser.version(),seed,rows:[]};
  await fs.mkdir(out,{recursive:true});
  try{
    if(job==="ui"||job==="perf"){
      const variants=job==="perf"?[...builds,builds[0]]:builds;
      for(const [tag,url] of variants)
        for(const size of job==="perf"?[sizes[2]]:engine==="chrome"?sizes:[sizes[0]])
          report.rows.push(await run(browser,tag,url,{kind:"fusion"},size));
    }else{
      const cases=job==="film"||job==="dense"?[{kind:"fusion",film:true,dense:job==="dense"}]:
        job==="source"?[{kind:"base"},{kind:"evo"}]:[{kind:"fusion",reduce:true},{kind:"fusion",tune:true},{kind:"empty"}];
      for(const test of cases){
        const rows=[];
        for(const [tag,url] of builds)rows.push(await run(browser,tag,url,test,sizes[1]));
        const first=rows[0];
        for(const row of rows.slice(1)){
          assert.deepEqual(row.trace,first.trace,"real gameplay events");
          assert.deepEqual(row.states,first.states,"per-frame gameplay");
          assert.deepEqual(row.receipts,first.receipts);
        }
        const end=first.states.at(-1),t=first.trace;
        report.rows.push({...test,frames:first.states.length,
          summary:{beams:t.beams.length,regular:t.beams.filter(b=>!b.counter).length,counters:t.beams.filter(b=>b.counter).length,
            maxTargets:Math.max(0,...t.beams.map(b=>b.hits.length)),blocks:t.blocks.length,
            reacquired:t.ready.filter(r=>t.blocks.some(b=>b.at<r.at)).length,hullHits:t.hull.length,
            enemies:end.enemies.length,boss:end.enemies.some(e=>e[1]==="boss"),damage:end.damage,upgrades:end.upgrades},
          trace:t,builds:rows.map(({tag,types,visual,receipts})=>({tag,types,visual,receipts}))});
      }
    }
    await fs.writeFile(path.join(out,`fu04-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
