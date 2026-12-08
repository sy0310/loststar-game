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
      evAward(id) {
        g.time=94;
        g.active={gravity:activeMaximum()};g.passive={singularity:passiveMaximum()};
        if(id==="eventhorizon"){
          g.active.prism=activeMaximum();g.passive.refraction=passiveMaximum();
          g.evolved={gravity:"collapse",prism:"kaleidoscope"};
        }
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const killed=boss.hp<=0&&g.bossRewards.pending.some(row=>row.id===boss.id);
        const opened=openBossReward();
        const absent=id==="collapse"?[
          availableUpgrades({...g,active:{...g.active,gravity:activeMaximum()-1}}).some(row=>row.id===id),
          availableUpgrades({...g,passive:{...g.passive,singularity:passiveMaximum()-1}}).some(row=>row.id===id),
        ]:[availableUpgrades({...g,evolved:{gravity:"collapse"}}).some(row=>row.id===id)];
        return {killed,opened,absent,source:g.upgradeSource};
      },
      evStage(kind,dense,rank=5,passive=5) {
        g.time=96;
        if(kind==="base"||kind==="approved"){
          g.active=kind==="base"?{gravity:rank}:{gravity:5,prism:5,shield:5,repairpod:5};
          g.passive=kind==="base"?{singularity:passive}:{singularity:5,refraction:5,armor:5};
          g.evolved=kind==="base"?{}:{prism:"kaleidoscope",shield:"reactiveaegis"};
        }
        g.p.vx=0;g.p.vy=0;g.p.inv=0;
        g.enemy=[];g.enemyShots=[];g.shots=[];g.beams=[];g.arcs=[];g.rings=[];g.bursts=[];
        g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.wells=[];g.spawnTime=1000;g.celebration=null;
        g.anomalySeen=true;g.upgradeGrace=25;g.attackClock={cannon:999};
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time).map(row=>row.type+":"+row.at);
        g.metrics.damage={};g.metrics.shots={};g.metrics.shipDamage=0;
        const sites=[[138,14],[168,-88],[182,95],[232,-35],[255,95],[273,-142],[228,185],
          [61,157],[52,-164],[113,-159],[311,21],[303,-43],[350,160],[95,220],[-216,-169],[-251,134]];
        if(dense) for(let i=0;i<42;i++){
          const a=i*2.399963,r=177+(i%8)*17;
          sites.push([r*Math.cos(a),r*Math.sin(a)]);
        }
        for(let index=0;index<sites.length;index++){
          const [x,y]=sites[index];
          const enemy=spawnEnemy(index===11?"elite":"skimmer");
          if(!enemy) break;
          Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,hp:12000,maxhp:12000,speed:0,fire:999,barrier:0});
        }
        $("toast").classList.remove("visible");
        window.evTrace={casts:[],pulses:[],end:[],blasts:[],hits:[],pulls:[],firstStep:[]};
        updateHud(true);render();
      },
      evMove(i) {
        g.keys=i>=114&&i<122?{arrowdown:true}:i>=208&&i<216?{arrowup:true}:{};
      },
      evState() {
        return {time:g.time,mode:g.mode,seed:g.seed,visualSeed:g.visualSeed,
          player:[g.p.x,g.p.y,g.p.hp,g.p.shield],damage:g.metrics.damage,shipDamage:g.metrics.shipDamage,
          enemies:g.enemy.map(row=>[row.id,row.t,row.x,row.y,row.hp,row.gravitySlow||0]),
          wells:g.wells.map(row=>({...row})),arcs:g.arcs.length,bursts:g.bursts.length,rings:g.rings.length,
          shots:g.shots.map(row=>[row.x,row.y,row.vx,row.vy,row.source,row.damage]),kills:g.kills};
      },
      evProject:toScreen,`)
      .replace('          });\n          blast(\n            center.x,',`          });
          if(window.evTrace) evTrace.casts.push({...g.wells.at(-1),time:g.time});
          blast(
            center.x,`)
      .replace('      if (pulse) well.clock = 0.3;',`      if (pulse) {
        well.clock = 0.3;
        if(window.evTrace) evTrace.pulses.push({born:well.born,time:g.time,x:well.x,y:well.y,radius:well.radius});
      }`)
      .replace('        if (distance > 0) {\n          enemy.x += ((well.x - enemy.x) / distance) * pull;',`        if(window.evTrace && distance>0 && well.born===evTrace.casts[0]?.born) {
          if(!evTrace.firstStep.some(row=>row.enemy===enemy.id)) {
            evTrace.firstStep.push({enemy:enemy.id,type:enemy.t,x:enemy.x,y:enemy.y,distance,pull,dt});
          }
          if(enemy.t!=="skimmer"||evTrace.firstStep[0]?.enemy===enemy.id)
            evTrace.pulls.push({enemy:enemy.id,from:distance,to:distance-pull,dt,time:g.time});
        }
        if (distance > 0) {
          enemy.x += ((well.x - enemy.x) / distance) * pull;`)
      .replace('      if (well.t <= 0 && (well.evolved || well.fused)) {',`      if (well.t <= 0 && (well.evolved || well.fused)) {
        if(window.evTrace) evTrace.end.push({born:well.born,time:g.time,x:well.x,y:well.y,radius:well.radius});`)
      .replace('  function blast(x, y, radius, damage, color = "#f4c57a", source = "missile") {',`  function blast(x, y, radius, damage, color = "#f4c57a", source = "missile") {
    if(window.evTrace&&["collapse","gravity","eventhorizon"].includes(source))
      evTrace.blasts.push({time:g.time,x,y,radius,damage,source});`)
      .replace('    const actual = Math.min(enemy.hp, damage);',`    const actual = Math.min(enemy.hp, damage);
    if(window.evTrace&&["collapse","gravity","eventhorizon"].includes(source))
      evTrace.hits.push({time:g.time,id:enemy.id,x:enemy.x,y:enemy.y,source,raw:amount,actual});`);
    if(perf)body=body.replace("    render();\n    raf = requestAnimationFrame(loop);",`
      const before=performance.now();
      render();
      if(window.evFrames) window.evFrames.push([elapsed*1000,performance.now()-before,g.enemy.length,g.shots.length]);
      raf = requestAnimationFrame(loop);`);
    assert(body!==source&&body.includes("evState")&&body.includes("evTrace.casts"));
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
  const image=region.locator('img[src*="collapse-"]').first();
  return image.evaluate(async (node,config)=>{
    await node.decode();
    const file=node.currentSrc.split("/").slice(-2).join("/");
    const match=/^rc32\/collapse-(\d+)\.png$/.exec(file);
    if(!match||node.naturalWidth!==Number(match[1])||!config.grids.includes(node.naturalWidth)) throw Error("Bad icon "+file);
    return file;
  },{tag,grids});
}
async function award(page,kind,tag,film) {
  const id=kind==="fusion"?"eventhorizon":"collapse";
  const result=await page.evaluate(id=>SurvivorQA.evAward(id),id);
  assert(result.killed&&result.opened&&result.source.kind==="boss"
    &&result.absent.every(absent=>!absent),JSON.stringify(result));
  const index=await page.evaluate(id=>SurvivorDemo.state().presented.findIndex(row=>row.id===id),id);
  assert(index>=0,"missing legitimate card "+id);
  const card=page.locator(`#upgradeList [data-pick="${index}"]`);
  if(kind!=="fusion") result.icon=await icon(card,tag,[64,96,128]);
  if(film) await page.screenshot({path:path.join(out,tag+"-card.png")});
  await card.click();await mode(page,"play");await ready(page);
  result.receipt=await page.evaluate(id=>SurvivorDemo.state().metrics.events.find(row=>row.id===id),id);
  assert.equal(result.receipt.rewardId,result.source.id);
  assert.equal(result.receipt.kind,kind==="fusion"?"fusion":"evo");
  return result;
}
async function collect(page,test,tag,film) {
  const {kind,rank=5,passive=5,dense=false}=test;
  await page.evaluate(({kind,dense,rank,passive})=>SurvivorQA.evStage(kind,dense,rank,passive),{kind,dense,rank,passive});
  if(film){
    const folder=path.join(out,tag);
    await fs.mkdir(folder,{recursive:true});
    await page.exposeFunction("coreFrame",(i,data)=>fs.writeFile(
      path.join(folder,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
    await page.exposeFunction("coreViewport",()=>page.screenshot({path:path.join(out,tag+"-viewport.png")}).then(()=>{}));
  }
  const {trace,frames,canvas}=await page.evaluate(async ({film,test,probe})=>{
    const qa=SurvivorQA,art=SurvivorArt,original=art.draw;
    const ctx=document.querySelector("#game").getContext("2d"),clip=ctx.clip,arc=ctx.arc;
    const frames=[];
    let drawn=[],circles=[],lastArc;
    art.draw=function(ctx,id,x,y,options) {
      if(id.startsWith("ev08_")){
        const matrix=ctx.getTransform();
        drawn.push({id,x:matrix.e+x,y:matrix.f+y,frame:options?.frame,angle:options?.angle});
      }
      return original.call(this,ctx,id,x,y,options);
    };
    ctx.arc=function(...args){
      const matrix=ctx.getTransform();
      lastArc=[matrix.e+args[0],matrix.f+args[1],args[2],args[3],args[4]];
      return arc.apply(this,args);
    };
    ctx.clip=function(...args){
      if(lastArc) circles.push(lastArc);
      return clip.apply(this,args);
    };
    try {
      const count=film?264:test.growth?156:180;
      for(let i=0;i<count;i++){
        if(film) qa.evMove(i);
        qa.step(1/24);
        drawn=[];circles=[];lastArc=null;
        qa.runRender();
        const state=qa.evState();
        const points=rows=>rows.map(event=>({...qa.evProject(event.x,event.y),radius:event.radius}));
        frames.push({state,drawn:drawn.slice(),circles:circles.slice(),anchors:points(state.wells),
          opens:points(evTrace.blasts.filter(event=>event.radius===evTrace.blasts[0].radius&&
            state.time-event.time>=0&&state.time-event.time<.24)),
          ends:points(evTrace.end.filter(event=>state.time-event.time<.27))});
        if(film) await coreFrame(i,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
        if(film&&i===33) await coreViewport();
      }
    }finally{
      art.draw=original;ctx.arc=arc;ctx.clip=clip;
    }
    const canvas=probe?document.querySelector("#game").toDataURL("image/png").split(",")[1]:null;
    return {trace:evTrace,frames,canvas};
  },{film,test,probe:job==="probe"});
  assert(frames.every(row=>row.state.mode==="play"),JSON.stringify(frames.find(row=>row.state.mode!=="play")?.state));
  const visuals=[...new Set(frames.flatMap(row=>row.drawn.map(row=>row.id)))].sort();
  if(kind==="evolved"&&tag!=="old"){
    assert.deepEqual(visuals,["ev08_core","ev08_flow","ev08_focus","ev08_seal"]);
    let overlaps=0;
    for(const frame of frames){
      const {anchors,opens,ends,circles,drawn}=frame;
      assert.equal(drawn.filter(row=>row.id==="ev08_core").length,anchors.length);
      assert.equal(drawn.filter(row=>row.id==="ev08_seal").length,ends.length);
      if(anchors.length&&ends.length) overlaps++;
      for(const origin of [...anchors,...opens,...ends])
        assert(circles.some(([x,y,r,start,end])=>x===origin.x&&y===origin.y&&r===origin.radius&&start===0&&end===2*Math.PI));
      for(const item of drawn){
        const {x,y,angle}=item;
        if(item.id==="ev08_flow"){
          assert(anchors.some(center=>{
            const inward=Math.atan2(center.y-y,center.x-x);
            return Math.hypot(center.x-x,center.y-y)<center.radius&&Math.cos(inward-angle+Math.PI/2)>.999999;
          }));
        } else {
          const sources=item.id==="ev08_core"?anchors:item.id==="ev08_seal"?ends:[...anchors,...ends];
          assert(sources.some(center=>center.x===x&&center.y===y));
        }
      }
    }
    if(film) assert(overlaps>0);
    const startFrames=frames.filter(frame=>frame.opens.length>0);
    const closeFrames=frames.filter(frame=>frame.ends.length>0);
    assert(startFrames.length>0&&closeFrames.length>0);
    assert(startFrames.every(frame=>frame.opens.every(open=>frame.anchors.some(well=>
      well.x===open.x&&well.y===open.y&&well.radius>open.radius))));
    if(!test.reduce){
      assert(startFrames.some(frame=>frame.drawn.every(row=>row.id!=="ev08_flow")));
      assert(closeFrames.some(frame=>frame.drawn.some(row=>row.id==="ev08_focus"&&row.frame===3)));
    }
    const pressurePatterns=new Set(frames.filter(frame=>frame.anchors.length===1).map(frame=>{
      const [origin]=frame.anchors;
      return JSON.stringify(frame.drawn.filter(row=>row.id==="ev08_flow")
        .map(row=>[Math.round((row.x-origin.x)*100),Math.round((row.y-origin.y)*100)]));
    }));
    if(test.reduce){
      assert.equal(pressurePatterns.size,1,"Reduced-motion pressure guides hold position");
      assert(frames.every(frame=>frame.drawn.filter(row=>row.id==="ev08_seal").every(row=>row.frame===1)));
    } else assert(pressurePatterns.size>12,"Normal pressure fronts advance with the real pulse clock");
  }else if(kind==="evolved") assert.deepEqual(visuals,["ev08_core","ev08_flow","ev08_focus","ev08_seal"]);
  else assert.equal(visuals.length,0);

  const states=frames.map(row=>row.state);
  const {casts,pulses,end,blasts,hits,firstStep}=trace;
  assert(casts.length>0&&pulses.length>0&&hits.length>0);
  const sample=casts[0];
  const channels={evolved:"collapse",base:"gravity",fusion:"eventhorizon",approved:"gravity"};
  const unique=(well,rows)=>rows.filter(row=>row.born===well.born);
  for(const next of casts){
    assert(next.radius>0&&next.t===next.max);
    const cadence=unique(next,pulses);
    assert(cadence.length&&Math.abs(cadence[0].time-next.time)<1e-6);
    assert(cadence.slice(1).every((row,i)=>Math.abs(row.time-cadence[i].time-.3)<.0167));
    const launch=blasts.find(row=>row.time===next.time&&row.x===next.x&&row.y===next.y);
    assert(launch&&launch.radius<next.radius&&launch.source===channels[kind]);
  }
  for(const last of end){
    assert(blasts.some(row=>row.time===last.time&&row.x===last.x&&row.y===last.y&&row.radius===last.radius&&row.damage===95));
  }
  assert(firstStep.every(row=>row.distance<sample.radius));
  assert(firstStep.every(row=>Math.abs(row.pull-Math.min(row.distance,row.dt*(row.type==="elite"?18:kind==="base"||kind==="approved"?75:115)))<1e-8));
  if(kind==="evolved") assert(end.length>0&&firstStep.some(row=>row.type==="elite"));
  return {trace,states,visuals,canvas,summary:{
    radius:sample.radius,duration:sample.t,rawPulse:sample.damage,
    casts:casts.length,pulses:pulses.length,closures:end.length,firstPulseCount:unique(sample,pulses).length,
    firstCenter:[sample.x,sample.y],castInterval:casts.length>1?casts[1].time-sample.time:null,
    castsMaxOverlap:Math.max(...states.map(row=>row.wells.length)),
    ordinaryPull:(kind==="base"||kind==="approved"?75:115),elitePull:18,
    damagingHits:hits.length,totalDamage:states.at(-1).damage,
    realInitialZone:blasts[0].radius,castDamage:blasts[0].damage,endingRadius:end[0]?.radius,
    referenceEnemyTravel:trace.pulls.length?[trace.pulls[0].from,trace.pulls.filter(row=>row.enemy===trace.pulls[0].enemy).at(-1).to]:null,
  }};
}
async function checkUI(page,tag,width) {
  const hud=await icon(page.locator("#loadout"),tag,[16,24,32]);
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await icon(page.locator("#rc3PauseActive"),tag,[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await icon(page.locator("#resultBuild"),tag,[24,32]);
  await page.locator("#r3ResultArchive").click();
  await page.locator('[data-pane="r3Evolutions"]').click();
  const archive=await icon(page.locator("#r3Evolutions"),tag,[32,64]);
  assert.equal(await page.locator("#r3Evolutions .rc3-unknown img").count(),0);
  await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="collapse-"]')}).click();
  const detail=await icon(page.locator("#rc31ArchiveDetail"),tag,[64,96]);
  if(width===821 && tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="collapse.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(video=>video.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(video=>video.currentTime>.1&&video.videoWidth===640,handle);
  }
  return {hud,pause,result,archive,detail};
}


async function run(browser,tag,url,test,size){
  const {kind,reduce}=test;
  const {page,errors}=await open(browser,url,size,reduce,job==="perf");
  try{
    const filming=job==="film"||job==="dense";
    const receipt=kind==="evolved"||kind==="fusion"?await award(page,kind,tag,filming):null;
    if(job==="ui"){
      const result=await checkUI(page,tag,size[0]);
      assert.deepEqual(errors,[]);
      return {tag,size,receipt,result};
    }
    if(job==="perf"){
      await page.evaluate(()=>{SurvivorQA.evStage("evolved",true);window.evHold=false;});
      await page.waitForTimeout(1100);
      await page.evaluate(()=>{window.evFrames=[];window.evTrace=null;});
      await page.waitForTimeout(5500);
      const samples=await page.evaluate(()=>window.evFrames);
      const p95=arr=>arr.sort((a,b)=>a-b)[Math.floor((arr.length-1)*.95)];
      assert(samples.length>200);assert.deepEqual(errors,[]);
      return {tag,samples,frameP95:p95(samples.map(row=>row[0])),drawP95:p95(samples.map(row=>row[1])),
        enemyRange:[Math.min(...samples.map(row=>row[2])),Math.max(...samples.map(row=>row[2]))],
        long:[50,100,250].map(limit=>samples.filter(row=>row[0]>limit).length)};
    }
    const result=await collect(page,test,tag,filming);
    if(result.canvas)
      await fs.writeFile(path.join(out,tag+"-"+kind+(reduce?"-reduce":"")+".png"),Buffer.from(result.canvas,"base64"));
    assert.deepEqual(errors,[]);
    return {tag,receipt,...result};
  } finally {await page.close();}
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch(
    engine==="edge"?{executablePath:process.env.EV_EDGE}:{channel:"chrome",
      args:process.env.EV08_SOFTWARE_RASTER==="1"?["--disable-gpu"]:[]});
  await fs.mkdir(out,{recursive:true});
  const report={job,engine,version:browser.version(),seed,rows:[]};
  try{
    if(job==="ui"){
      for(const [tag,url] of builds) for(const size of engine==="chrome"?layouts:[layouts[0]])
        report.rows.push(await run(browser,tag,url,{kind:"evolved"},size));
    } else if(job==="perf"){
      for(const [tag,url] of [...builds,builds[0]])
        report.rows.push(await run(browser,tag,url,{kind:"evolved"},layouts[2]));
    } else {
      const evolved={kind:"evolved"};
      const cases=job==="film"?[evolved]:job==="dense"?[{...evolved,dense:true}]:job==="growth"?[
        ...[1,2,3,4,5].map(rank=>({kind:"base",rank,passive:0,growth:true})),
        {kind:"base",rank:5,passive:5,growth:true},{...evolved,growth:true},{kind:"fusion",growth:true},
      ]:[evolved,{...evolved,reduce:true},{kind:"base"},{kind:"approved"},{kind:"fusion"}];
      for(const test of cases){
        const rows=[];
        for(const [tag,url] of builds) rows.push(await run(browser,tag,url,test,job==="film"||job==="dense"?layouts[1]:layouts[2]));
        for(const candidate of rows.slice(1)){
          assert.deepEqual(candidate.states,rows[0].states,"gameplay state");
          assert.deepEqual(candidate.trace,rows[0].trace,"gameplay event");
          assert.deepEqual(candidate.receipt?.receipt,rows[0].receipt?.receipt);
        }
        const {states,trace,summary}=rows[0];
        report.rows.push({...test,identicalBuilds:rows.length,frames:states.length,summary,
          start:states[0],end:states.at(-1),trace,
          builds:rows.map(({tag,receipt,visuals})=>({tag,receipt,visuals}))});
        await fs.writeFile(path.join(out,`ev08-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
      }
    }
    await fs.writeFile(path.join(out,`ev08-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
