/* The fixture sets prerequisites only. Boss kills, rewards, picks and shots use the original engine. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const sizes=[[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const expected=["old","a","b"];
const seed=601;
const signedBaseline=process.env.EV_SIGNED_BASE==="1";

async function open(browser,url,tag,size,still=false,measure=false){
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,
    isMobile:width===390,hasTouch:width===390,reducedMotion:still?"reduce":"no-preference"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400&&new URL(response.url()).origin===new URL(url).origin) errors.push(response.url());
  });
  await page.addInitScript(value=>{
    const fill=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=array=>{
      if(array instanceof Uint32Array&&array.length===1){array[0]=value;return array;}
      return fill(array);
    };
  },seed);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch(),source=await response.text();
    let body=source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.evHold) update(dt);')
      .replace("      start: reset,",`      start: reset,
      evAward(mode) {
        g.time=94;
        g.active={drone:activeMaximum()}; g.passive={lock:passiveMaximum()}; g.evolved={}; g.fused={};
        if(mode==="fusion") {
          g.active.arc=activeMaximum();g.passive.capacitor=passiveMaximum();
          g.evolved={drone:"hunterswarm",arc:"chainstorm"};
        }
        const id=mode==="fusion"?"thunderhive":"hunterswarm";
        const before=availableUpgrades().some(row=>row.id===id);
        const boss=spawnEnemy("boss");
        if(!boss) throw Error("Boss fixture failed");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const actualKill=boss.hp<=0&&g.bossRewards.pending.some(item=>item.id===boss.id);
        const opened=openBossReward();
        const eligible=availableUpgrades().some(row=>row.id===id);
        const below=mode==="fusion" ? {
          missingEvolution:availableUpgrades({...g,evolved:{drone:"hunterswarm"}}).some(row=>row.id===id),
        } : {
          drone:availableUpgrades({...g,active:{...g.active,drone:activeMaximum()-1}}).some(row=>row.id===id),
          lock:availableUpgrades({...g,passive:{...g.passive,lock:passiveMaximum()-1}}).some(row=>row.id===id),
        };
        return {before,below,eligible,actualKill,opened,source:g.upgradeSource};
      },
      evStage(mode) {
        g.time=96;
        g.enemy=[];g.beams=[];g.shots=[];g.arcs=[];g.particles=[];g.rings=[];g.texts=[];g.bursts=[];
        g.enemyShots=[];g.hazards=[];g.pickups=[];g.spawnTime=1000;g.upgradeGrace=25;
        g.celebration=null;g.p.inv=0;g.p.vx=0;g.p.vy=0;g.attackClock={drone:.34,arc:1000};
        g.metrics.shots={};g.metrics.damage={};
        if(mode==="base"){g.active={drone:2};g.passive={};g.evolved={};g.fused={};}
        const count=mode==="dense"?36:12;
        for(let i=0;i<count;i++){
          const theta=i*Math.PI*2/count, radius=181+(i%4)*27;
          const enemy=spawnEnemy("skimmer");
          if(enemy) Object.assign(enemy,{x:g.p.x+Math.cos(theta)*radius,
            y:g.p.y+Math.sin(theta)*radius,hp:9800,maxhp:9800,speed:0,fire:999});
        }
        $("toast").classList.remove("visible");
        updateHud(true);
        render();
      },
      evLoseTargets() {
        // Kill live targets after missiles leave the nodes so their original homing must reacquire.
        const initial=new Set(g.shots.filter(shot=>shot.kind==="drone").map(shot=>shot.targetId));
        for(const enemy of g.enemy) if(initial.has(enemy.id)) hurtEnemy(enemy,enemy.hp*40,false,"hazard");
      },
      evState() {
        window.evShotIds ||= new WeakMap();
        window.evShotCount ||= 0;
        return {time:g.time,seed,visualSeed:g.visualSeed,attackClock:g.attackClock.drone,
          source:g.upgradeSource,evolved:g.evolved.drone||null,fused:!!g.fused.thunderhive,
          metrics:{fired:{...g.metrics.shots},damage:{...g.metrics.damage}},
          shots:g.shots.map(shot=>{
            const {x,y,vx,vy,kind,homing,targetId,t}=shot;
            if(!window.evShotIds.has(shot)) window.evShotIds.set(shot,++window.evShotCount);
            return [x,y,vx,vy,kind,homing,targetId,t,window.evShotIds.get(shot)];
          }),
          nodes:droneNodes().map(node=>[node.x,node.y,toScreen(node.x,node.y)]),
          beams:g.beams.map(({x1,y1,x2,y2,t,source})=>[x1,y1,x2,y2,t,source]),
          targets:g.enemy.map(({id,x,y,hp})=>[id,x,y,hp])};
      },
      evPaint() {render();},`);
    if(measure) {
      const loop="    render();\n    raf = requestAnimationFrame(loop);";
      assert(body.includes(loop));
      body=body.replace(loop,`
    const paintStart=performance.now();
    render();
    if(window.evFrames) window.evFrames.push([elapsed*1000,performance.now()-paintStart,g.enemy.length]);
    raf = requestAnimationFrame(loop);`);
    }
    assert(body.includes("evAward")&&body.includes("evHold")&&source!==body);
    await route.fulfill({response,body});
  });
  await page.goto(url+"?lang=en");
  await ready(page);
  await page.evaluate(()=>window.evHold=true);
  return {page,errors};
}

async function ready(page){await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());}
async function mode(page,id){await page.waitForFunction(x=>SurvivorDemo.state()?.mode===x,id);}
async function start(page){
  await page.locator("#startBtn").click();
  await mode(page,"play");
  await ready(page);
}

async function award(page,type,tag,output,screenshot){
  const result=await page.evaluate(type=>SurvivorQA.evAward(type),type);
  assert(result.actualKill&&result.opened&&result.source.kind==="boss"&&result.source.advancedRoll,result);
  assert.equal(result.before,false);
  assert(result.eligible&&Object.values(result.below).every(offered=>offered===false));
  const eligibility={availableWithoutBoss:result.before,invalidPrerequisites:result.below,bossKilled:result.actualKill};
  await mode(page,"upgrade");await ready(page);
  const wanted=type==="fusion"?"thunderhive":"hunterswarm";
  const index=await page.evaluate(wanted=>SurvivorDemo.state().presented.findIndex(option=>option.id===wanted),wanted);
  assert(index>=0,"Missing legitimate "+wanted+" offer");
  const card=page.locator(`#upgradeList [data-pick="${index}"]`);
  const image=card.locator("img").first();
  await image.evaluate(element=>element.decode());
  const cardResource=await image.getAttribute("src");
  const testAsset=(signedBaseline||tag!=="old")&&type!=="fusion";
  assert.match(cardResource,testAsset?/rc32\/hunterswarm-(64|96|128)\.png$/:new RegExp(wanted+"-"));
  if(screenshot) await page.screenshot({path:path.join(output,tag+"-card.png")});
  await card.click();
  await mode(page,"play");await ready(page);
  const receipt=await page.evaluate(wanted=>SurvivorDemo.state().metrics.events.find(row=>row.id===wanted),wanted);
  assert.equal(receipt.rewardId,result.source.id);
  assert.equal(receipt.kind,type==="fusion"?"fusion":"evo");
  return {source:result.source,receipt,cardResource,eligibility};
}

async function collect(page,tag,scene,output,{film=false,frames=48}={}){
  if(film) {
    const folder=path.join(output,tag+"-rail");
    await fs.mkdir(folder,{recursive:true});
    await page.exposeFunction("railScreenshot",frame=>page.screenshot({path:path.join(folder,String(frame).padStart(4,"0")+".png")}).then(()=>{}));
  }
  const captured=await page.evaluate(async ({scene,film,frames})=>{
    const qa=SurvivorQA, art=SurvivorArt, original=art.draw;
    let draw=[];
    art.draw=function(ctx,id,x,y,options){
      if(id.startsWith("ev02_")) draw.push([id,x,y,options?.frame,options?.angle]);
      return original.call(this,ctx,id,x,y,options);
    };
    try {
      qa.evStage(scene);
      const states=[],visuals=[];
      for(let i=0;i<frames;i++){
        draw=[];
        if(scene==="retarget"&&i===10) qa.evLoseTargets();
        qa.step(1/24);
        const state=qa.evState();
        qa.evPaint();
        states.push(state);
        visuals.push(draw.slice());
        if(film) await railScreenshot(i);
      }
      return {states,visuals};
    } finally {art.draw=original;}
  },{scene,film,frames});
  if(!film) await page.screenshot({path:path.join(output,`${tag}-${scene}.png`)});
  return captured;
}

async function iconBuilt(page,tag,scope,id,grids){
  const img=page.locator(scope+` img[src*="${id}-"]`).first();
  await img.waitFor({timeout:5000});
  return img.evaluate(async (image,{highRes,id,grids})=>{
    await image.decode();
    const name=image.currentSrc.split("/").slice(-2).join("/");
    const parsed=name.match(new RegExp("^rc3(2?)/"+id+"-(\\d+)\\.png$"));
    if(!parsed||Boolean(parsed[1])!==highRes||!grids.includes(Number(parsed[2]))||image.naturalWidth!==Number(parsed[2])) {
      throw Error("Wrong icon "+name);
    }
    return name;
  },{highRes:signedBaseline||tag!=="old",id,grids});
}

async function ui(page,tag,width,output,finish){
  const hud=await iconBuilt(page,tag,"#loadout","hunterswarm",[16,24,32]);
  if(finish) await page.screenshot({path:path.join(output,tag+"-hud.png")});
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await iconBuilt(page,tag,"#rc3PauseActive","hunterswarm",[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await iconBuilt(page,tag,"#resultBuild","hunterswarm",[24,32]);
  await page.locator("#r3ResultArchive").click();
  await page.locator('[data-pane="r3Evolutions"]').click();
  const archive=await iconBuilt(page,tag,"#r3Evolutions","hunterswarm",[32,64]);
  await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="hunterswarm-"]')}).click();
  const detail=await iconBuilt(page,tag,"#rc31ArchiveDetail","hunterswarm",[64,96]);
  assert.equal(await page.locator("#r3Evolutions .rc3-unknown img").count(),0);
  if(finish) await page.screenshot({path:path.join(output,tag+"-archive.png")});
  if(process.env.EV_FINAL==="1"&&width===821&&tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="hunterswarm.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(element=>element.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(element=>element.currentTime>.1&&element.videoWidth===640,handle);
  }
  return {hud,pause,result,archive,detail};
}

function barrages(states,source,nodeCount){
  const rows=[];
  for(let i=1;i<states.length;i++){
    const previous=states[i-1],next=states[i];
    const launched=(next.metrics.fired[source]||0)-(previous.metrics.fired[source]||0);
    if(launched<=0) continue;
    assert.equal(launched,nodeCount);
    rows.push({frame:i,launched,nodes:next.nodes.map(row=>row.slice(0,2)),
               targets:next.shots.filter(shot=>shot[4]===source&&shot[7]>3.1).map(shot=>shot[6])});
  }
  assert(rows.length);
  const impact=states.findIndex(state=>state.metrics.damage[source]>0);
  assert(impact>=0,"The real shots must hit in the fixture");
  return {rows,firstImpact:impact,damage:states.at(-1).metrics.damage[source]};
}

async function run(browser,url,tag,size,scene,output,film=false,still=false,checkUi=false){
  const {page,errors}=await open(browser,url,tag,size,still);
  try {
    await start(page);
    const awardResult=scene==="base"?null:await award(page,scene==="fusion"?"fusion":"rail",tag,output,film);
    const capture=await collect(page,tag,scene,output,{film,frames:film?240:64});
    const report={capture,award:awardResult,ui:null};
    const count=scene==="base"?2:scene==="fusion"?6:4;
    const source=scene==="fusion"?"hive":"drone";
    assert(capture.states.every(state=>state.nodes.length===count));
    report.barrages=barrages(capture.states,source,count);
    if(scene==="retarget") {
      const before=new Map(capture.states[9].shots.map(shot=>[shot[8],shot[6]]));
      assert.equal(before.size,4);
      report.retargeted=capture.states[10].shots.filter(shot=>before.has(shot[8])&&before.get(shot[8])!==shot[6]).length;
      assert.equal(report.retargeted,4);
    }
    if(scene==="rail"||scene==="dense"||scene==="retarget") {
      const cells=capture.visuals.flat().filter(draw=>draw[0]==="ev02_hunter").map(draw=>draw[3]);
      const contacts=capture.visuals.flat().filter(draw=>draw[0]==="ev02_impact");
      if(tag!=="old") {
        assert(still?cells.every(frame=>frame===0):new Set(cells).size>=3);
        assert(contacts.length>0);
        for(let i=0;i<capture.states.length;i++){
          const nodes=capture.states[i].nodes;
          const draws=capture.visuals[i].filter(row=>row[0]==="ev02_hunter");
          assert.equal(draws.length,count);
          assert(draws.every((draw,index)=>Math.hypot(draw[1]-nodes[index][2].x,draw[2]-nodes[index][2].y)<1e-6));
        }
      }
      if(film||checkUi) report.ui=await ui(page,tag,size[0],output,film);
    } else {
      assert(capture.visuals.every(draws=>draws.length===0));
    }
    assert.deepEqual(errors,[]);
    return report;
  } finally {await page.close();}
}

async function performance(browser,url,tag,output){
  const {page,errors}=await open(browser,url,tag,[1280,720],false,true);
  try {
    await start(page);
    await award(page,"rail",tag,output,false);
    await page.evaluate(()=>{SurvivorQA.evStage("dense");window.evHold=false;});
    await page.waitForTimeout(1050);
    await page.evaluate(()=>window.evFrames=[]);
    await page.waitForTimeout(5200);
    const report=await page.evaluate(()=>({
      frames:window.evFrames,shots:SurvivorDemo.state().metrics.shots.drone||0,
    }));
    assert(report.frames.length>150&&report.shots>=5);
    assert.deepEqual(errors,[]);
    const p95=values=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*.95)];
    return {tag,frames:report.frames.length,shots:report.shots,
      frameP95:p95(report.frames.map(row=>row[0])),renderP95:p95(report.frames.map(row=>row[1])),
      long:[50,100,250].map(limit=>report.frames.filter(row=>row[0]>limit).length),
      enemies:[Math.min(...report.frames.map(row=>row[2])),Math.max(...report.frames.map(row=>row[2]))],
      samples:report.frames};
  } finally {await page.close();}
}

async function main(){
  const [original,a,b,output,job="probe",engine="chrome"]=process.argv.slice(2);
  const entries=[original,a,b];
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch(engine==="edge"?
    {executablePath:process.env.EV_EDGE}:{channel:"chrome"});
  await fs.mkdir(output,{recursive:true});
  try {
    const evidence={job,engine,version:browser.version(),rows:[]};
    if(job==="perf") {
      for(const [url,tag] of [[original,"old"],[a,"a"],[b,"b"],[original,"old"]])
        if(url) evidence.rows.push(await performance(browser,url,tag,output));
      await fs.writeFile(path.join(output,"ev02-perf-chrome.json"),JSON.stringify(evidence,null,2)+"\n");
      return;
    }
    const cases=job==="film"?[[[1280,720],"dense",true,false]]:
      job==="ui"?(engine==="chrome"?sizes:[sizes[0]]).map(size=>[size,"rail",false,false]):
      [[[1280,720],"rail",false,false],[[1280,720],"retarget",false,false],[[1280,720],"base",false,false],[[1280,720],"fusion",false,false],
       [[1280,720],"rail",false,true]];
    for(const [size,scene,film,still] of cases){
      const runs=[];
      for(let i=0;i<entries.length;i++){
        const tag=expected[i];
        if(!entries[i]) continue;
        const result=await run(browser,entries[i],tag,size,scene,output,film,still,job==="ui");
        if(runs.length){
          assert.deepEqual(result.capture.states,runs[0].capture.states);
          if(result.award) assert.deepEqual(result.award.receipt,runs[0].award.receipt);
        }
        runs.push(result);
      }
      evidence.rows.push({size,scene,still,film,gameFrames:runs[0].capture.states.length,
        identical:runs.length,barrages:runs[0].barrages,retargeted:runs[0].retargeted,builds:runs.map(({award,ui,capture})=>{
          const {states,visuals}=capture;
          return {award,ui,final:states.at(-1),hunterCels:[...new Set(visuals.flat().filter(row=>row[0]==="ev02_hunter").map(row=>row[3]))]};
        })});
    }
    await fs.writeFile(path.join(output,`ev02-${job}-${engine}.json`),JSON.stringify(evidence,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
