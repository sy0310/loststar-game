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
  await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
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
        g.active={prism:activeMaximum()};g.passive={refraction:passiveMaximum()};
        if(id==="eventhorizon"){
          g.active.gravity=activeMaximum();g.passive.singularity=passiveMaximum();
          g.evolved={prism:"kaleidoscope",gravity:"collapse"};
        }
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const killed=boss.hp<=0&&g.bossRewards.pending.some(row=>row.id===boss.id);
        const opened=openBossReward();
        const absent=id==="kaleidoscope"?[
          availableUpgrades({...g,active:{...g.active,prism:activeMaximum()-1}}).some(row=>row.id===id),
          availableUpgrades({...g,passive:{...g.passive,refraction:passiveMaximum()-1}}).some(row=>row.id===id),
        ]:[availableUpgrades({...g,evolved:{prism:"kaleidoscope"}}).some(row=>row.id===id)];
        return {killed,opened,absent,source:g.upgradeSource};
      },
      evGate() { g.time=900; return r5ReachGate(); },
      evEndless(id,rank) {
        g.level=24;
        if(!g.fused.eventhorizon) g.active.cannon=5;
        g.time=1200;
        if(!id) return null;
        const card=availableUpgrades().find(row=>row.id===id);
        if(!card || card.level!==rank) throw Error("Expected legal card "+id);
        g.presented=[card];
        setMode("upgrade");renderUpgrades(true);
        return card;
      },
      evStage(kind,dense,rank=5,passive=5) {
        g.time=g.r5.phase==="endless"?1200:96;
        if(kind==="base"||kind==="approved"){
          g.active=kind==="base"?{prism:rank}:{arc:5,gravity:5,shield:5};
          g.passive=kind==="base"?{refraction:passive}:{capacitor:5,singularity:5,armor:5};
          g.evolved=kind==="base"?{}:{arc:"chainstorm",shield:"reactiveaegis"};
        }
        g.p.vx=0;g.p.vy=0;g.p.inv=0;
        g.enemy=[];g.enemyShots=[];g.shots=[];g.beams=[];g.arcs=[];g.rings=[];g.bursts=[];
        g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.wells=[];g.spawnTime=1000;g.celebration=null;
        g.anomalySeen=true;g.upgradeGrace=25;g.attackClock={cannon:999};
        g.r5.nextSpecial=g.time+60;
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time).map(row=>row.type+":"+row.at);
        g.metrics.damage={};g.metrics.shots={};g.metrics.refractions=0;
        const sites=[[-136,-99],[-194,-135],[-229,-69],[-149,42],[-215,77],[-131,112],
          [-196,165],[31,140],[98,178],[117,90],[171,130],[147,0],[216,-33],[186,-112],
          [101,-134],[33,-169],[-45,-151],[-61,162]];
        if(dense) for(let i=0;i<42;i++){
          const a=i*2.399963;const r=166+(i%8)*13;
          sites.push([r*Math.cos(a),r*Math.sin(a)]);
        }
        for(const [x,y] of sites){
          const enemy=spawnEnemy("skimmer");
          if(!enemy) break;
          Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,hp:100000,maxhp:100000,speed:0,fire:999});
        }
        $("toast").classList.remove("visible");
        window.evTrace={launch:[],hit:[],turn:[]};window.evShotIds=new WeakMap();
        updateHud(true);render();
      },
      evMove(i) {
        g.keys=i>=44&&i<53?{arrowright:true}:i>=96&&i<105?{arrowdown:true}:
          i>=149&&i<158?{arrowleft:true}:i>=202&&i<211?{arrowup:true}:{};
      },
      evState() {
        return {time:g.time,mode:g.mode,seed:g.seed,visualSeed:g.visualSeed,
          player:[g.p.x,g.p.y,g.p.hp],nodes:prismNodes(),damage:g.metrics.damage,
          count:g.metrics.shots,refractions:g.metrics.refractions,ranks:{...g.r5.upgrades},
          enemies:g.enemy.map(row=>[row.id,row.x,row.y,row.hp,row.disabled]),
          shots:g.shots.filter(row=>row.kind==="crystal").map(row=>[evShotIds.get(row),row.x,row.y,row.vx,row.vy,row.damage,row.bounces]),
          arcs:g.arcs.length,rings:g.rings.length,wells:g.wells.length};
      },
      evProject:toScreen,`)
      .replace('    if (source === "prism") window.SurvivorRC329.launched(g,g.shots[g.shots.length-1],heading);',`
    if(window.evTrace){
      const shot=g.shots.at(-1),id=evTrace.launch.length;
      evShotIds.set(shot,id);
      evTrace.launch.push({id,time:g.time,x:shot.x,y:shot.y,heading,source,damage,
        speed:Math.hypot(shot.vx,shot.vy),budget:shot.bounces,target:target.id});
    }
    if (source === "prism") window.SurvivorRC329.launched(g,g.shots[g.shots.length-1],heading);`)
      .replace('        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);',`
        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);
        if(window.evTrace && shot.kind==="crystal" && evShotIds.has(shot) && enemy.hp<preHitHull)
          evTrace.hit.push({id:evShotIds.get(shot),time:g.time,x:shot.x,y:shot.y,enemy:enemy.id,
            heading:Math.atan2(shot.vy,shot.vx),damage:preHitHull-enemy.hp});`)
      .replace('            ring(shot.x, shot.y, 12, "#b9a1e8", 0.18);',`
            ring(shot.x, shot.y, 12, "#b9a1e8", 0.18);
            if(window.evTrace&&evShotIds.has(shot)) evTrace.turn.push({
              id:evShotIds.get(shot),time:g.time,x:shot.x,y:shot.y,heading,target:target.id,
              damage:shot.damage,remaining:shot.bounces});`);
    if(perf)body=body.replace("    render();\n    raf = requestAnimationFrame(loop);",`
      const before=performance.now();
      render();
      if(window.evFrames) window.evFrames.push([elapsed*1000,performance.now()-before,g.enemy.length,g.shots.length]);
      raf = requestAnimationFrame(loop);`);
    assert(body!==source&&body.includes("evState")&&body.includes("evTrace.turn"));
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
  const image=region.locator('img[src*="kaleidoscope-"]').first();
  return image.evaluate(async (node,config)=>{
    await node.decode();
    const file=node.currentSrc.split("/").slice(-2).join("/");
    const match=/^rc3(2?)\/kaleidoscope-(\d+)\.png$/.exec(file);
    if(!match||Boolean(match[1])!==(config.tag!=="old")||node.naturalWidth!==Number(match[2])
       ||config.tag!=="old"&&!config.grids.includes(node.naturalWidth)) throw Error("Bad icon "+file);
    return file;
  },{tag,grids});
}
async function award(page,kind,tag,film) {
  const id=kind==="fusion"?"eventhorizon":"kaleidoscope";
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
  const {kind,rank=5,passive=5,growth}=test;
  await page.evaluate(({kind,rank,passive})=>SurvivorQA.evStage(kind,false,rank,passive),{kind,rank,passive});
  if(film){
    const folder=path.join(out,tag);
    await fs.mkdir(folder,{recursive:true});
    await page.exposeFunction("opticsFrame",(i,data)=>fs.writeFile(
      path.join(folder,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
    await page.exposeFunction("opticsViewport",()=>page.screenshot({path:path.join(out,tag+"-viewport.png")}).then(()=>{}));
  }
  const {trace,frames,canvas}=await page.evaluate(async ({film,growth,kind,probe})=>{
    const qa=SurvivorQA,art=SurvivorArt,original=art.draw;
    const frames=[];
    let drawn=[];
    art.draw=function(ctx,id,x,y,options) {
      if(id.startsWith("ev07_")) drawn.push({id,x,y,angle:options?.angle,frame:options?.frame});
      return original.call(this,ctx,id,x,y,options);
    };
    try {
      for(let i=0;i<(growth?144:264);i++){
        if(kind==="evolved"&&!growth) qa.evMove(i);
        qa.step(1/24);
        drawn=[];
        qa.runRender();
        const state=qa.evState();
        const age = ({time})=>state.time-time;
        const points = (events,duration)=>events.filter(event=>age(event)>=0&&age(event)<duration)
          .map(event=>({...qa.evProject(event.x,event.y),angle:event.heading+Math.PI/2}));
        frames.push({state,drawn:drawn.slice(),anchors:{
          node:state.nodes.map(row=>qa.evProject(row.x,row.y)),
          crystal:state.shots.map(([,x,y,vx,vy])=>({...qa.evProject(x,y),angle:Math.atan2(vy,vx)+Math.PI/2})),
          launch:points(evTrace.launch,.144),hit:points(evTrace.hit,.204),turn:points(evTrace.turn,.232),
        }});
        if(film) await opticsFrame(i,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
        if(film&&i===39) await opticsViewport();
      }
    }finally{art.draw=original;}
    let canvas=null;
    if(probe){
      const game=document.querySelector("#game");
      qa.runRender();
      canvas=game.toDataURL("image/png").split(",")[1];
    }
    return {trace:evTrace,frames,canvas};
  },{film,growth,kind,probe:job==="probe"||job==="protected"});
  assert(frames.every(row=>row.state.mode==="play"));
  const visuals=[...new Set(frames.flatMap(row=>row.drawn.map(row=>row.id)))].sort();
  if(kind==="evolved"&&tag!=="old"){
    const expected=["crystal","hit","node","turn",...test.reduce?[]:["launch","shard"]].map(id=>"ev07_"+id).sort();
    assert.deepEqual(visuals,expected);
    for(const frame of frames){
      assert.equal(frame.drawn.filter(row=>row.id==="ev07_node").length,6);
      for(const item of frame.drawn){
        const anchors=frame.anchors[item.id.slice(5)];
        if(anchors) assert(anchors.some(anchor=>Math.hypot(anchor.x-item.x,anchor.y-item.y)<1e-5&&
          (anchor.angle===undefined||Math.abs(anchor.angle-item.angle)<1e-5)),JSON.stringify(item));
      }
    }
  }else assert.equal(visuals.length,0);
  if(kind!=="approved"){
    assert(trace.launch.length>0&&trace.hit.length>0);
    const nodes=kind==="base"?rank:6;
    assert(frames.every(row=>row.state.nodes.length===nodes));
    assert(trace.launch.every(row=>Math.abs(row.speed-520)<1e-8));
    assert.equal(trace.turn.length,frames.at(-1).state.refractions);
    const shipped=trace.launch.every((row,i)=>i%nodes===0||trace.launch[i-1].time===row.time);
    assert(shipped);
  }
  const states=frames.map(row=>row.state);
  const radius=states[0].nodes.length?Math.hypot(states[0].nodes[0].x-states[0].player[0],
                                               states[0].nodes[0].y-states[0].player[1]):null;
  const volleys=[...new Set(trace.launch.map(row=>row.time))];
  const hitSizes=trace.hit.filter(row=>row.id===0).map(row=>row.damage);
  const turnCount=Object.values(trace.turn.reduce((counts,row)=>({...counts,[row.id]:(counts[row.id]||0)+1}),{}));
  const summary={nodes:states[0].nodes.length,radius,volleys:volleys.length,
    intervals:volleys.slice(1).map((time,i)=>time-volleys[i]),launches:trace.launch.length,
    first:trace.launch[0],hits:trace.hit.length,firstHitSequence:hitSizes,turns:trace.turn.length,
    maxPerCrystal:Math.max(0,...turnCount),damage:states.at(-1).damage,ranks:states.at(-1).ranks};
  return {trace,states,summary,visuals,canvas};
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
  await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="kaleidoscope-"]')}).click();
  const detail=await icon(page.locator("#rc31ArchiveDetail"),tag,[64,96]);
  if(width===821 && tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="kaleidoscope.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(video=>video.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(video=>video.currentTime>.1&&video.videoWidth===640,handle);
  }
  return {hud,pause,result,archive,detail};
}

async function run(browser,tag,url,test,size) {
  const {kind,reduce,growth,boost}=test;
  const {page,errors}=await open(browser,url,size,reduce,job==="perf");
  try {
    const receipt=kind==="evolved"||kind==="fusion"?await award(page,kind,tag,job==="film"):null;
    if(job==="ui"){
      const result=await checkUI(page,tag,size[0]);
      assert.deepEqual(errors,[]);
      return {tag,size,receipt,result};
    }
    if(job==="perf"){
      await page.evaluate(()=>{
        SurvivorQA.evStage("evolved",true);window.evHold=false;
      });
      await page.waitForTimeout(1150);
      await page.evaluate(()=>window.evFrames=[]);
      await page.waitForTimeout(5500);
      const samples=await page.evaluate(()=>window.evFrames);
      const p95=arr=>arr.sort((a,b)=>a-b)[Math.floor((arr.length-1)*.95)];
      assert(samples.length>200);assert.deepEqual(errors,[]);
      return {tag,samples,frameP95:p95(samples.map(row=>row[0])),drawP95:p95(samples.map(row=>row[1])),
        enemyRange:[Math.min(...samples.map(row=>row[2])),Math.max(...samples.map(row=>row[2]))],
        crystalPeak:Math.max(...samples.map(row=>row[3])),
        long:[50,100,250].map(limit=>samples.filter(row=>row[0]>limit).length)};
    }
    if(test.endless){
      await page.evaluate(()=>SurvivorQA.evGate());
      await mode(page,"r5Gate");
      await page.locator("#r5Continue").click();await mode(page,"play");await ready(page);
      for(let rank=1;rank<=Number(test.boostRank||1);rank++){
        const card=await page.evaluate(([boost,rank])=>SurvivorQA.evEndless(boost,rank),[boost,rank]);
        if(card){
          assert.equal(card.kind,"r5Growth");
          await page.locator("#upgradeList [data-pick='0']").click();
          await mode(page,"play");await ready(page);
        }
      }
    }
    const result=await collect(page,test,tag,job==="film");
    if(result.canvas)
      await fs.writeFile(path.join(out,tag+"-"+kind+(reduce?"-reduce":"")+".png"),Buffer.from(result.canvas,"base64"));
    assert.deepEqual(errors,[]);
    return {tag,receipt,...result};
  }finally{await page.close();}
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch(
    engine==="edge"?{executablePath:process.env.EV_EDGE}:{channel:"chrome",
      args:process.env.EV07_SOFTWARE_RASTER==="1"?["--disable-gpu"]:[]});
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
      const cases=job==="film"?[evolved]:job==="growth"?[
        ...[1,2,3,4,5].map(rank=>({kind:"base",rank,passive:0,growth:true})),
        ...[3,5].map(passive=>({kind:"base",rank:5,passive,growth:true})),
        {...evolved,growth:true},{kind:"fusion",growth:true},
        {...evolved,growth:true,endless:true},{...evolved,growth:true,endless:true,boost:"r5Power"},
        {kind:"fusion",growth:true,endless:true},
        {kind:"fusion",growth:true,endless:true,boost:"r5Tune-eventhorizon"},
        {kind:"fusion",growth:true,endless:true,boost:"r5Tune-eventhorizon",boostRank:2},
      ]:job==="protected"?[{kind:"base"},{kind:"approved"},{kind:"fusion"}]:
        [evolved,{...evolved,reduce:true},{kind:"base"},{kind:"approved"},{kind:"fusion"}];
      for(const test of cases){
        const rows=[];
        for(const [tag,url] of builds) rows.push(await run(browser,tag,url,test,job==="film"?layouts[1]:layouts[2]));
        for(const candidate of rows.slice(1)){
          assert.deepEqual(candidate.states,rows[0].states,"gameplay state");
          assert.deepEqual(candidate.trace,rows[0].trace,"gameplay event");
          assert.deepEqual(candidate.receipt?.receipt,rows[0].receipt?.receipt);
        }
        const {states,trace,summary}=rows[0];
        report.rows.push({...test,identicalBuilds:rows.length,frames:states.length,summary,
          start:states[0],end:states.at(-1),trace,
          builds:rows.map(({tag,receipt,visuals})=>({tag,receipt,visuals}))});
        await fs.writeFile(path.join(out,`ev07-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
      }
    }
    await fs.writeFile(path.join(out,`ev07-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
