/* Actual engine/reward/browser probes. Fixtures supply equipment prerequisites and threats. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [job,out,oldURL,aURL,bURL,engine="chrome"]=process.argv.slice(2);
const builds=[["old",oldURL],["a",aURL],["b",bURL]].filter(([,url])=>url);
const layouts=[[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const seed=601;

async function ready(page) {
  await page.waitForFunction(()=>window.SurvivorDemo?.ready()&&!SurvivorDemo.saving());
}
async function mode(page,name) {
  await page.waitForFunction(value=>SurvivorDemo.state()?.mode===value,name);
}
async function open(browser,url,size,reduce,perf=false) {
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:width===390,
    isMobile:width===390,reducedMotion:reduce?"reduce":"no-preference"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400&&new URL(response.url()).origin===new URL(url).origin) errors.push(response.url());
  });
  await page.addInitScript(seed=>{
    const random=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=array=>{
      if(array instanceof Uint32Array&&array.length===1){array[0]=seed;return array;}
      return random(array);
    };
  },seed);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch(),source=await response.text();
    let body=source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.evHold) update(dt);');
    body=body.replace("      start: reset,",`      start: reset,
      fuOffer(id) {
        g.time=94;g.enemy=[];
        if(id==="hunterswarm"){
          g.active={drone:activeMaximum()};g.passive={lock:passiveMaximum()};
        }
        if(id==="chainstorm"){
          if(!g.evolved.drone){g.active={};g.passive={};}
          g.active.arc=activeMaximum();g.passive.capacitor=passiveMaximum();
        }
        const boss=spawnEnemy("boss");hurtEnemy(boss,boss.hp*40,false,"pulse");
        if(!g.bossRewards.pending.some(row=>row.id===boss.id)||!openBossReward()) throw Error("Boss reward missing");
        const index=g.presented.findIndex(card=>card.id===id&&isLegalUpgrade(card));
        const blocked=id==="thunderhive"?["drone","arc"].map(removed=>{
          const evolved={...g.evolved};delete evolved[removed];
          return !availableUpgrades({...g,evolved}).some(card=>card.id===id);
        }):[];
        return {index,blocked,source:g.upgradeSource};
      },
      fuStage(profile,rank,delayed) {
        g.time=g.r5.phase==="endless"?1200:96;
        if(profile==="baseDrone"||profile==="baseArc"||profile==="protected"){
          g.active=profile==="baseDrone"?{drone:rank}:profile==="baseArc"?{arc:rank}:{missile:5,blade:5,cannon:5,prism:5,gravity:5};
          g.passive=profile==="protected"?{cooler:5,magnet:5,lens:5,refraction:5,singularity:5}:{};
          g.evolved=profile==="protected"?{missile:"meteorbarrage",blade:"spiralsaw",cannon:"piercebeam",prism:"kaleidoscope",gravity:"collapse"}:{};
        }
        if(["blastwheel","eventhorizon","ionbastion"].includes(profile)){
          g.active={};g.passive={magnet:5,cooler:5,refraction:5,singularity:5,armor:5,lens:5};
          g.evolved={};g.fused={[profile]:true};
        }
        g.p.vx=0;g.p.vy=0;g.p.inv=0;
        g.enemy=[];g.enemyShots=[];g.shots=[];g.beams=[];g.arcs=[];g.rings=[];g.bursts=[];g.salvos=[];
        g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.wells=[];g.spawnTime=1000;
        g.celebration=null;g.anomalySeen=true;g.upgradeGrace=30;g.r5.nextSpecial=g.time+50;
        g.encounters.seen=g.encounters.schedule.filter(row=>row.at<=g.time+15).map(row=>row.kind);
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time+15).map(row=>row.type+":"+row.at);
        g.attackClock={};g.metrics.damage={};g.metrics.shots={};
        g.metrics.hiveIntercepts=0;
        window.fuTrace={shots:[],direct:[],chains:[]};window.fuIds=new WeakMap();
        if(!delayed) this.fuEnemies(false);
        $("toast").classList.remove("visible");updateHud(true);render();
      },
      fuEnemies(dense) {
        const sites=[[146,-42],[176,-94],[211,-60],[233,-118],[195,54],[151,100],[264,60],
          [-134,-117],[-165,-55],[-218,-94],[-228,-27],[-190,105],[-142,151],[-89,153],
          [61,-163],[112,-201],[82,178],[239,134]];
        if(dense) for(let i=0;i<28;i++){
          const angle=i*2.399963,radius=128+(i%6)*23;
          sites.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);
        }
        for(const [x,y] of sites){
          const enemy=spawnEnemy("skimmer");
          if(!enemy)break;
          Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,speed:0,fire:999,hp:120000,maxhp:120000});
        }
      },
      fuInterceptStage() {
        this.fuStage("fusion",5,true);
        g.time=388;
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=400).map(row=>row.type+":"+row.at);
        g.encounters.seen=g.encounters.schedule.filter(row=>row.at<=400).map(row=>row.kind);
        const shot=hostileShot({x:g.p.x+96,y:g.p.y},Math.PI,270);
        if(!shot) throw Error("Could not stage hostile projectile");
      },
      fuApproach() {
        const enemy=spawnEnemy("skimmer");
        Object.assign(enemy,{x:g.p.x+86,y:g.p.y,speed:0,fire:999,hp:120000,maxhp:120000});
      },
      fuInterception() { return {count:g.metrics.hiveIntercepts, shots:g.enemyShots.length, hp:g.p.hp,
        clock:g.attackClock.hiveIntercept, stop:g.enemy[0]?.disabled}; },
      fuMove(i) {
        g.keys=i>=87&&i<96?{arrowdown:true}:i>=151&&i<160?{arrowleft:true}:
          i>=206&&i<215?{arrowup:true}:{};
      },
      fuGate() { g.time=900;return r5ReachGate(); },
      fuTune(id) {
        g.time=1200;g.level=24;
        const card=availableUpgrades().find(row=>row.id===id&&row.kind==="r5Growth");
        if(!card) throw Error("Unavailable tuning "+id);
        g.presented=[card];setMode("upgrade");renderUpgrades(true);
        return card;
      },
      fuState() {
        return {time:g.time,mode:g.mode,seed:g.seed,visualSeed:g.visualSeed,
          player:[g.p.x,g.p.y,g.p.hp,g.p.shield,g.facing],active:{...g.active},evolved:{...g.evolved},fused:{...g.fused},
          nodes:g.active.drone||g.fused.thunderhive?droneNodes():[],
          damage:{...g.metrics.damage},shotCount:{...g.metrics.shots},intercepts:g.metrics.hiveIntercepts,
          upgrades:{...g.r5.upgrades},cooldowns:{...g.attackClock},enemies:g.enemy.map(row=>[row.id,row.x,row.y,row.hp,row.disabled]),
          shots:g.shots.map(row=>[row.kind,row.x,row.y,row.vx,row.vy,row.damage]),
          arcs:g.arcs.length,rings:g.rings.length};
      },
      fuProject:toScreen,`)
      .replace('    if (kind === "drone" && window.SurvivorEV02.equipped(g))',`
    if(window.fuTrace&&(kind==="drone"||kind==="hive")){
      const id=fuTrace.shots.length;
      fuIds.set(shot,id);
      fuTrace.shots.push({id,kind,time:g.time,x:shot.x,y:shot.y,target:target.id,
        speed:Math.hypot(shot.vx,shot.vy),damage:shot.damage,
        node:droneNodes().findIndex(node=>node.x===shot.x&&node.y===shot.y)});
    }
    if (kind === "drone" && window.SurvivorEV02.equipped(g))`)
      .replace('        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);',`
        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);
        if(window.fuTrace&&fuIds.has(shot)&&enemy.hp<preHitHull)fuTrace.direct.push({
          shot:fuIds.get(shot),enemy:enemy.id,time:g.time,x:shot.x,y:shot.y,center:[enemy.x,enemy.y],damage:preHitHull-enemy.hp});`)
      .replace('    let origin = { x, y };',`
    let origin = { x, y };
    const audit=window.fuTrace&&["thunderhive","arc","chainstorm","droneArc"].includes(sourceKind)
      ? {source:sourceKind,start:[x,y],from:first?.id??null,time:g.time,count,damage,range,stun,jumps:[]} : null;
    if(audit)fuTrace.chains.push(audit);`)
      .replace('      hurtEnemy(target, damage, false, sourceKind);',`
      const beforeHp=target.hp, beforeStun=target.disabled;
      hurtEnemy(target, damage, false, sourceKind);`)
      .replace('      excluded.add(target);',`
      if(audit) audit.jumps.push({id:target.id,start:[origin.x,origin.y],end:[target.x,target.y],
        damage:beforeHp-target.hp,stunBefore:beforeStun,stunAfter:target.disabled});
      excluded.add(target);`);
    if(perf)body=body.replace("    render();\n    raf = requestAnimationFrame(loop);",`
      const before=performance.now();
      render();
      if(window.evFrames) window.evFrames.push([elapsed*1000,performance.now()-before,g.enemy.length,g.shots.length]);
      raf = requestAnimationFrame(loop);`);
    assert(body!==source&&body.includes("fuState")&&body.includes("fuTrace.shots"));
    await route.fulfill({response,body});
  });
  await page.goto(url,{waitUntil:"domcontentloaded"});
  await ready(page);
  await page.evaluate(()=>{window.evHold=true;});
  await page.locator("#startBtn").click();
  await mode(page,"play");await ready(page);
  return {page,errors};
}
async function icon(region,tag,grids) {
  const image=region.locator('img[src*="thunderhive-"]').first();
  return image.evaluate(async (node,config)=>{
    await node.decode();
    const file=node.currentSrc.split("/").slice(-2).join("/");
    const match=/^rc3(2?)\/thunderhive-(\d+)\.png$/.exec(file);
    if(!match||Boolean(match[1])!==(config.tag!=="old")||node.naturalWidth!==Number(match[2])
       ||config.tag!=="old"&&!config.grids.includes(node.naturalWidth)) throw Error("Bad icon "+file);
    return file;
  },{tag,grids});
}
async function award(page,id,tag,film=false) {
  const result=await page.evaluate(id=>SurvivorQA.fuOffer(id),id);
  assert.equal(result.source.kind,"boss");
  assert(result.index>=0 && result.blocked.every(Boolean),JSON.stringify(result));
  const card=page.locator(`#upgradeList [data-pick="${result.index}"]`);
  if(id==="thunderhive"){
    result.icon=await icon(card,tag,[64,96,128]);
    if(film)await page.screenshot({path:path.join(out,tag+"-card.png")});
  }
  await card.click();await mode(page,"play");await ready(page);
  result.receipt=await page.evaluate(id=>SurvivorDemo.state().metrics.events.find(row=>row.id===id),id);
  assert.equal(result.receipt.rewardId,result.source.id);
  assert.equal(result.receipt.kind,id==="thunderhive"?"fusion":"evo");
  return result;
}

async function collect(page,test,tag,film) {
  const {kind,rank=5,dense=false,growth=false}=test;
  await page.evaluate(([kind,rank,delayed])=>SurvivorQA.fuStage(kind,rank,delayed),[kind,rank,film]);
  if(film){
    const folder=path.join(out,tag);
    await fs.mkdir(folder,{recursive:true});
    await page.exposeFunction("fuFrame",(i,data)=>fs.writeFile(path.join(folder,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
  }
  const {trace,frames,canvas}=await page.evaluate(async ({film,dense,growth,probe})=>{
    const qa=SurvivorQA,original=SurvivorArt.draw,frames=[];
    let drawn=[];
    SurvivorArt.draw=function(ctx,id,x,y,options) {
      if(id.startsWith("fu01_"))drawn.push({id,x,y,frame:options?.frame,angle:options?.angle});
      return original.call(this,ctx,id,x,y,options);
    };
    try{
      for(let i=0;i<(growth?120:264);i++){
        if(film&&i===31)qa.fuEnemies(dense);
        if(film)qa.fuMove(i);
        qa.step(1/24);drawn=[];qa.runRender();
        const state=qa.fuState();
        const nodes=state.nodes.map(row=>qa.fuProject(row.x,row.y));
        const bolts=state.shots.filter(row=>row[0]==="hive").map(row=>qa.fuProject(row[1],row[2]));
        const contacts=fuTrace.direct.filter(hit=>state.time-hit.time<.161).map(hit=>qa.fuProject(hit.x,hit.y));
        for(const chain of fuTrace.chains)if(state.time-chain.time<.223)
          for(const jump of chain.jumps)contacts.push(qa.fuProject(...jump.end));
        frames.push({state,nodes,bolts,contacts,drawn:drawn.slice()});
        if(film) await fuFrame(i,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
      }
    }finally{SurvivorArt.draw=original;}
    const canvas=probe?document.querySelector("#game").toDataURL("image/png").split(",")[1]:null;
    return {trace:fuTrace,frames,canvas};
  },{film,dense,growth,probe:job==="probe"});
  assert(frames.every(row=>row.state.mode==="play"));
  const states=frames.map(row=>row.state), first=states[0],end=states.at(-1);
  const visuals=[...new Set(frames.flatMap(row=>row.drawn.map(item=>item.id)))].sort();
  if(kind==="fusion"){
    assert.deepEqual(first.evolved,{});
    assert.deepEqual(first.active,{});
    assert.deepEqual(first.fused,{thunderhive:true});
    assert(states.every(row=>row.nodes.length===6));
    const chains=trace.chains.filter(row=>row.source==="thunderhive");
    assert(chains.some(row=>row.jumps.length===4));
    assert(trace.shots.every(shot=>shot.node>=0&&Math.abs(shot.speed-345)<1e-8));
    assert(Object.values(trace.shots.reduce((acc,shot)=>({...acc,[shot.time]:(acc[shot.time]||0)+1}),{})).every(count=>count===6));
    if(film)assert(trace.shots[0].time>=97.28);
    for(const row of chains){
      assert.equal(row.count,4);
      assert.equal(row.range,275);
      assert.equal(row.stun,0);
      assert(trace.direct.some(hit=>hit.time===row.time&&hit.enemy===row.from&&
        hit.center[0]===row.start[0]&&hit.center[1]===row.start[1]));
      let origin=row.start;
      const seen=new Set([row.from]);
      for(const hop of row.jumps){
        assert.deepEqual(hop.start,origin);
        assert(Math.hypot(hop.end[0]-origin[0],hop.end[1]-origin[1])<row.range&&!seen.has(hop.id));
        assert.equal(hop.stunBefore,hop.stunAfter);
        seen.add(hop.id);origin=hop.end;
      }
    }
    if(tag!=="old"){
      assert.deepEqual(visuals,["bolt","contact","escort","muzzle","relay","turret"].map(name=>"fu01_"+name));
      for(const frame of frames){
        assert.equal(frame.drawn.filter(row=>row.id==="fu01_escort").length,6);
        const same=(anchor,item)=>anchor.x===item.x&&anchor.y===item.y;
        for(const item of frame.drawn){
          const anchors=item.id==="fu01_bolt"?frame.bolts:item.id==="fu01_contact"?frame.contacts:
            ["fu01_escort","fu01_muzzle","fu01_turret"].includes(item.id)?frame.nodes:null;
          if(anchors)assert(anchors.some(anchor=>same(anchor,item)),JSON.stringify(item));
        }
      }
      const neutral=frames.filter(frame=>frame.state.time<(film?97.15:96.1));
      if(film) assert(neutral.every(frame=>frame.drawn.every(row=>!["fu01_contact","fu01_bolt","fu01_muzzle"].includes(row.id))));
      if(test.reduce) assert(new Set(frames.flatMap(frame=>frame.drawn.filter(row=>row.id==="fu01_escort").map(row=>row.angle))).size===1);
    }
  }else assert.equal(visuals.length,0);
  const volleys=[...new Set(trace.shots.map(row=>row.time))];
  const summary={nodes:first.nodes.length,volleys:volleys.length,shots:trace.shots.length,
    initialSpeed:trace.shots[0]?.speed,launchDamage:trace.shots[0]?.damage,firstDirect:trace.direct[0]?.damage,
    interval:volleys.length>1?volleys[1]-volleys[0]:null,
    chains:trace.chains.length,actualJumps:trace.chains.flatMap(row=>row.jumps).length,
    maxActualJumps:Math.max(0,...trace.chains.map(row=>row.jumps.length)),
    actualDamage:end.damage,intercepts:end.intercepts,upgrades:end.upgrades};
  return {states,trace,canvas,visuals,summary};
}
async function checkUI(page,tag,width) {
  const hud=await icon(page.locator("#loadout"),tag,[16,24,32]);
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await icon(page.locator("#rc3PauseActive"),tag,[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await icon(page.locator("#resultBuild"),tag,[24,32]);
  await page.locator("#r3ResultArchive").click();
  await page.locator('[data-pane="r3Fusions"]').click();
  const archive=await icon(page.locator("#r3Fusions"),tag,[32,64]);
  assert.equal(await page.locator("#r3Fusions .rc3-unknown img").count(),0);
  await page.locator("#r3Fusions button").filter({has:page.locator('img[src*="thunderhive-"]')}).click();
  const detail=await icon(page.locator("#rc31ArchiveDetail"),tag,[64,96]);
  if(width===821 && tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="thunderhive-fusion.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(video=>video.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(video=>video.currentTime>.1&&video.videoWidth===640,handle);
  }
  return {hud,pause,result,archive,detail};
}


async function run(browser,tag,url,test,size){
  const {kind,reduce=false,boost,dense}=test;
  const {page,errors}=await open(browser,url,size,reduce,job==="perf");
  try{
    const receipts=[];
    const movie=job==="film"||job==="dense";
    if(kind==="fusion"||kind==="hunter")receipts.push(await award(page,"hunterswarm",tag));
    if(kind==="fusion"||kind==="chain")receipts.push(await award(page,"chainstorm",tag));
    if(kind==="fusion")receipts.push(await award(page,"thunderhive",tag,movie));
    if(job==="ui"){
      const views=await checkUI(page,tag,size[0]);
      assert.deepEqual(errors,[]);
      return {tag,size,views,receipts};
    }
    if(job==="intercept"){
      const result=await page.evaluate(()=>{
        const qa=SurvivorQA;
        qa.fuInterceptStage();
        const before=qa.fuInterception();
        qa.step(1/60);
        const shot=qa.fuInterception();
        qa.step(.8);
        qa.fuApproach();qa.step(1/60);
        const approach=qa.fuInterception();
        return {before,shot,approach};
      });
      assert.equal(result.before.shots,1);
      assert.equal(result.shot.shots,0);
      assert.equal(result.shot.count,1);
      assert.equal(result.shot.hp,result.before.hp);
      assert.equal(result.approach.count,2);
      assert(result.approach.stop>.24&&result.approach.stop<=.27);
      assert.deepEqual(errors,[]);
      return {tag,result};
    }
    if(job==="perf"){
      await page.evaluate(()=>{
        SurvivorQA.fuStage("fusion",5,true);SurvivorQA.fuEnemies(true);window.evHold=false;window.fuTrace=null;
      });
      await page.waitForTimeout(900);
      await page.evaluate(()=>window.evFrames=[]);
      await page.waitForTimeout(5500);
      const samples=await page.evaluate(()=>window.evFrames);
      const p95=arr=>arr.sort((a,b)=>a-b)[Math.floor((arr.length-1)*.95)];
      assert(samples.length>200);assert.deepEqual(errors,[]);
      return {tag,samples,frameP95:p95(samples.map(row=>row[0])),drawP95:p95(samples.map(row=>row[1])),
        long:[50,100,250].map(limit=>samples.filter(row=>row[0]>limit).length)};
    }
    if(test.endless){
      await page.evaluate(()=>SurvivorQA.fuGate());await mode(page,"r5Gate");
      await page.locator("#r5Continue").click();await mode(page,"play");await ready(page);
      if(boost){
        const offer=await page.evaluate(id=>SurvivorQA.fuTune(id),boost);
        assert.equal(offer.level,1);
        await page.locator('#upgradeList [data-pick="0"]').click();await mode(page,"play");await ready(page);
      }
    }
    const result=await collect(page,test,tag,movie);
    if(result.canvas)await fs.writeFile(path.join(out,tag+"-"+kind+(reduce?"-reduce":"")+".png"),Buffer.from(result.canvas,"base64"));
    if(movie)await page.screenshot({path:path.join(out,tag+"-viewport.png")});
    assert.deepEqual(errors,[]);
    return {tag,...result,receipts};
  }finally{await page.close();}
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch(
    engine==="edge"?{executablePath:process.env.EV_EDGE}:{channel:"chrome",
      args:process.env.FU01_SOFTWARE_RASTER==="1"?["--disable-gpu"]:[]});
  await fs.mkdir(out,{recursive:true});
  const report={job,engine,version:browser.version(),seed,rows:[]};
  try{
    if(job==="ui"){
      for(const [tag,url] of builds) for(const size of engine==="chrome"?layouts:[layouts[0]])
        report.rows.push(await run(browser,tag,url,{kind:"fusion"},size));
    }else if(job==="intercept"){
      for(const [tag,url] of builds)report.rows.push(await run(browser,tag,url,{kind:"fusion"},layouts[2]));
      for(const row of report.rows.slice(1))assert.deepEqual(row.result,report.rows[0].result);
    }else if(job==="perf"){
      for(const [tag,url] of [...builds,builds[0]]) report.rows.push(await run(browser,tag,url,{kind:"fusion"},layouts[2]));
    }else{
      const fused={kind:"fusion"};
      const tests=job==="film"?[fused]:job==="dense"?[{...fused,dense:true}]:job==="growth"?[
        ...["baseDrone","baseArc"].flatMap(kind=>[1,3,5].map(rank=>({kind,rank,growth:true}))),
        {kind:"hunter",growth:true},{kind:"chain",growth:true},{...fused,growth:true},
        {...fused,growth:true,endless:true},{...fused,growth:true,endless:true,boost:"r5Power"},
        {...fused,growth:true,endless:true,boost:"r5Tune-thunderhive"},
      ]:[fused,{...fused,reduce:true},{kind:"baseDrone"},{kind:"hunter"},{kind:"chain"},{kind:"protected"},{kind:"blastwheel"},{kind:"eventhorizon"},{kind:"ionbastion"}];
      for(const sample of tests){
        const rows=[];
        for(const [tag,url] of builds)rows.push(await run(browser,tag,url,sample,job==="film"||job==="dense"?layouts[1]:layouts[2]));
        const first=rows[0];
        for(const row of rows.slice(1)){
          assert.deepEqual(row.states,first.states,"gameplay state");
          assert.deepEqual(row.trace,first.trace,"gameplay events");
          assert.deepEqual(row.receipts.map(rec=>rec.receipt),first.receipts.map(rec=>rec.receipt));
        }
        report.rows.push({...sample,identicalBuilds:rows.length,frames:first.states.length,
          summary:first.summary,start:first.states[0],end:first.states.at(-1),trace:first.trace,
          builds:rows.map(({tag,visuals,receipts})=>({tag,visuals,receipts}))});
        await fs.writeFile(path.join(out,`fu01-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
      }
    }
    await fs.writeFile(path.join(out,`fu01-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
