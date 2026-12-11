/* The fixture sets prerequisites only. Boss kills, rewards, picks and shots use the original engine. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const sizes=[[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const expected=["old","a","b"];
const seed=601;
const workprint=process.env.EV_WORKPRINT==="1";
const skipFrameFiles=process.env.EV_SKIP_FRAME_FILES==="1";

async function open(browser,url,tag,size,still=false,measure=false){
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,
    isMobile:width===390,hasTouch:width===390,reducedMotion:still?"reduce":"no-preference"});
  page.setDefaultNavigationTimeout(90000);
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
        g.active={missile:activeMaximum()}; g.passive={cooler:passiveMaximum()}; g.evolved={}; g.fused={};
        if(mode==="fusion") {
          g.active.blade=activeMaximum();g.passive.magnet=passiveMaximum();
          g.evolved={missile:"meteorbarrage",blade:"spiralsaw"};
        }
        const id=mode==="fusion"?"blastwheel":"meteorbarrage";
        const before=availableUpgrades().some(row=>row.id===id);
        const boss=spawnEnemy("boss");
        if(!boss) throw Error("Boss fixture failed");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const actualKill=boss.hp<=0&&g.bossRewards.pending.some(item=>item.id===boss.id);
        const opened=openBossReward();
        const eligible=availableUpgrades().some(row=>row.id===id);
        const below=mode==="fusion" ? {
          missingEvolution:availableUpgrades({...g,evolved:{missile:"meteorbarrage"}}).some(row=>row.id===id),
        } : {
          missile:availableUpgrades({...g,active:{...g.active,missile:activeMaximum()-1}}).some(row=>row.id===id),
          cooler:availableUpgrades({...g,passive:{...g.passive,cooler:passiveMaximum()-1}}).some(row=>row.id===id),
        };
        return {before,below,eligible,actualKill,opened,source:g.upgradeSource};
      },
      evStage(mode) {
        g.time=96;
        g.enemy=[];g.beams=[];g.shots=[];g.arcs=[];g.particles=[];g.rings=[];g.texts=[];g.bursts=[];
        g.enemyShots=[];g.hazards=[];g.pickups=[];g.spawnTime=1000;g.upgradeGrace=25;
        g.celebration=null;g.p.inv=0;g.p.vx=0;g.p.vy=0;g.attackClock={missile:mode==="dense"?.7:.34,blade:.14};
        g.salvos=[];g.metrics.shots={};g.metrics.damage={}; window.evLaunch=[];window.evBlast=[];
        if(mode==="base"){g.active={missile:1};g.passive={};g.evolved={};g.fused={};}
        if(mode==="linked") g.active.blade=2;
        {
          const orbit=mode==="fusion"?bladeRadius():0;
          const formation=mode==="fusion"?[[orbit,0],[0,orbit],[-orbit,0],[0,-orbit]]:
            [[188,-56],[224,33],[285,-88],[324,-49],[371,-70],[205,145],
             [330,156],[248,-178],[-162,121],[-126,214],[-256,57],[361,73]];
          const targets=mode==="fusion"?formation.length:mode==="dense"?18:12;
          const count=targets;
          for(let i=0;i<count;i++){
            const theta=i*Math.PI/6;
            const [x,y]=formation[i]||[Math.cos(theta)*345,Math.sin(theta)*235];
            const enemy=spawnEnemy("skimmer");
            if(enemy) Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,hp:9800,maxhp:9800,
              speed:mode==="dense"||mode==="retarget"?13+i%3*11:0,fire:999});
          }
        }
        $("toast").classList.remove("visible");
        updateHud(true);
        render();
      },
      evMove(frame) {
        let key=null;
        if(frame>=72&&frame<86) key="arrowright";
        if(frame>=111&&frame<129) key="arrowdown";
        if(frame>=153&&frame<169) key="arrowleft";
        if(frame>=193&&frame<208) key="arrowup";
        g.keys=key?{[key]:true}:{};
      },
      evRemoveTarget() {
        const target=g.enemy.find(enemy=>enemy.id===g.shots.find(shot=>shot.kind==="missile")?.targetId);
        if(target) hurtEnemy(target,target.hp*40,false,"hazard");
      },
      evState() {
        window.evShotIDs ||= new WeakMap();
        window.evShotCount ||= 0;
        return {time:g.time,seed,visualSeed:g.visualSeed,missileClock:g.attackClock.missile,
          player:[g.p.x,g.p.y,g.facing,g.p.hp],source:g.upgradeSource,evolved:g.evolved.missile||null,
          fused:!!g.fused.blastwheel,metrics:{fired:{...g.metrics.shots},damage:{...g.metrics.damage}},
          launches:window.evLaunch.splice(0).map(event=>({...event,point:toScreen(event.x,event.y)})),
          blasts:window.evBlast.splice(0).map(event=>({...event,point:toScreen(event.x,event.y)})),
          salvos:g.salvos.map(({delay,evolved})=>[delay,evolved]),
          shots:g.shots.map(shot=>{
            const {x,y,vx,vy,kind,homing,targetId,t}=shot;
            if(!window.evShotIDs.has(shot)) window.evShotIDs.set(shot,++window.evShotCount);
            return [x,y,vx,vy,kind,homing,targetId,t,window.evShotIDs.get(shot),toScreen(x,y)];
          }),
          targets:g.enemy.map(({id,x,y,hp,disabled})=>[id,x,y,hp,disabled])};
      },
      evPaint() {render();},`)
      .replace("    g.shots.push(shot);", `    g.shots.push(shot);
    if (kind==="missile" && window.evLaunch)
      window.evLaunch.push({time:g.time,x,y,vx:shot.vx,vy:shot.vy,target:target.id,homing:shot.homing,advanced:shot.evolvedAtLaunch});`)
      .replace('    ring(x, y, radius, color, 0.32);', `    if(window.evBlast) window.evBlast.push({time:g.time,x,y,radius,damage,source});
    ring(x, y, radius, color, 0.32);`);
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
  await page.goto(url+"?lang=en",{waitUntil:"domcontentloaded"});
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
  const wanted=type==="fusion"?"blastwheel":"meteorbarrage";
  const index=await page.evaluate(wanted=>SurvivorDemo.state().presented.findIndex(option=>option.id===wanted),wanted);
  assert(index>=0,"Missing legitimate "+wanted+" offer");
  const card=page.locator(`#upgradeList [data-pick="${index}"]`);
  const image=card.locator("img").first();
  await image.evaluate(element=>element.decode());
  const cardResource=await image.getAttribute("src");
  const testAsset=(!workprint&&tag!=="old")&&type!=="fusion";
  assert.match(cardResource,testAsset?/rc32\/meteorbarrage-(64|96|128)\.png$/:new RegExp(wanted+"-"));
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
    await page.exposeFunction("writeBattleFrame",(frame,data)=>fs.writeFile(
      path.join(folder,String(frame).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
    await page.exposeFunction("fullGameplayScreenshot",()=>page.screenshot({
      path:path.join(output,tag+"-viewport.png"),
    }).then(()=>{}));
  }
  const captured=await page.evaluate(async ({scene,film,frames})=>{
    const qa=SurvivorQA, art=SurvivorArt, original=art.draw;
    let draw=[];
    art.draw=function(ctx,id,x,y,options){
      if(id.startsWith("ev04_")) draw.push([id,x,y,options?.frame,options?.angle]);
      return original.call(this,ctx,id,x,y,options);
    };
    try {
      qa.evStage(scene);
      const states=[],visuals=[];
      for(let i=0;i<frames;i++){
        draw=[];
        if(scene==="dense") qa.evMove(i);
        if((scene==="retarget"&&i===18)||(scene==="dense"&&i===83)) qa.evRemoveTarget();
        qa.step(1/24);
        const state=qa.evState();
        qa.evPaint();
        states.push(state);
        visuals.push(draw.slice());
        if(film && i%2===0) {
          await writeBattleFrame(i/2,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
        }
        if(film && i===46) await fullGameplayScreenshot();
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
  },{highRes:!workprint&&tag!=="old",id,grids});
}

async function ui(page,tag,width,output,finish){
  const hud=await iconBuilt(page,tag,"#loadout","meteorbarrage",[16,24,32]);
  if(finish) await page.screenshot({path:path.join(output,tag+"-hud.png")});
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await iconBuilt(page,tag,"#rc3PauseActive","meteorbarrage",[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await iconBuilt(page,tag,"#resultBuild","meteorbarrage",[24,32]);
  await page.locator("#r3ResultArchive").click();
  await page.locator('[data-pane="r3Evolutions"]').click();
  const archive=await iconBuilt(page,tag,"#r3Evolutions","meteorbarrage",[32,64]);
  await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="meteorbarrage-"]')}).click();
  const detail=await iconBuilt(page,tag,"#rc31ArchiveDetail","meteorbarrage",[64,96]);
  assert.equal(await page.locator("#r3Evolutions .rc3-unknown img").count(),0);
  if(finish) await page.screenshot({path:path.join(output,tag+"-archive.png")});
  if(process.env.EV_FINAL==="1"&&width===821&&tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="meteorbarrage.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(element=>element.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(element=>element.currentTime>.1&&element.videoWidth===640,handle);
  }
  return {hud,pause,result,archive,detail};
}

function sequences(states,scene) {
  const launches=states.flatMap((state,frame)=>state.launches.map(row=>({...row,frame})));
  const blasts=states.flatMap((state,frame)=>state.blasts.map(row=>({...row,frame})));
  if(scene==="fusion") {
    assert(blasts.some(row=>row.source==="blastwheel"));
    assert(blasts.every(row=>row.source!=="meteorbarrage"));
    return {launches,blasts};
  }
  const evolved=scene!=="base";
  const source=evolved?"meteorbarrage":"missile";
  assert(launches.length>0);
  const hits=blasts.filter(row=>row.source===source);
  assert(hits.length&&hits.every(row=>row.radius===(evolved?68:46)));
  const groups=[];
  for(const launch of launches){
    if(groups.length===0||launch.time-groups.at(-1).at(-1).time>.24) groups.push([]);
    groups.at(-1).push(launch);
  }
  if(evolved) {
    for(const group of groups.slice(0,-1)) assert.equal(group.length,4);
    assert.equal(groups[0].length,4);
    for(const group of groups) {
      assert(group.length<=4);
      assert(group.every(row=>row.homing===true&&row.advanced===true));
      for(let i=1;i<group.length;i++){
        const delta=group[i].time-group[i-1].time;
        assert(delta>.07&&delta<.132,delta);
      }
    }
  } else assert(groups.every(group=>group.length===1));
  const last=states.at(-1);
  assert(last.metrics.damage[source]>0);
  let retargeted=0,maxTurn=0;
  for(let i=1;i<states.length;i++) {
    const before=new Map(states[i-1].shots.filter(row=>row[4]==="missile").map(row=>[row[8],row]));
    for(const current of states[i].shots) {
      const previous=before.get(current[8]);
      if(!previous) continue;
      if(current[6]!==previous[6]) retargeted++;
      const angle=Math.atan2(current[3],current[2])-Math.atan2(previous[3],previous[2]);
      maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle))));
    }
  }
  if(scene==="retarget") assert(retargeted>0 && maxTurn>.01);
  if(scene==="linked") assert(states.some(state=>state.shots.some(row=>row[4]==="shard")));
  return {launches,blasts: hits,groups:groups.map(group=>group.length),retargeted,maxTurn,
    damage:last.metrics.damage[source]};
}

async function run(browser,url,tag,size,scene,output,film=false,still=false,checkUi=false){
  const {page,errors}=await open(browser,url,tag,size,still);
  try {
    await start(page);
    const awardResult=scene==="base"?null:await award(page,scene==="fusion"?"fusion":"rail",tag,output,film&&!workprint);
    const capture=await collect(page,tag,scene,output,{film:film&&!skipFrameFiles,frames:film?264:96});
    const report={capture,award:awardResult,ui:null,episodes:sequences(capture.states,scene)};
    if(scene!=="base"&&scene!=="fusion") {
      if(tag!=="old") {
        const cels=capture.visuals.flat().filter(draw=>draw[0]==="ev04_plume").map(draw=>draw[3]);
        assert(cels.length&& (still?cels.every(cel=>cel===0):new Set(cels).size===3));
        assert(capture.visuals.flat().some(draw=>draw[0]==="ev04_impact"));
        assert(capture.visuals.flat().some(draw=>draw[0]==="ev04_launch"));
        for(let i=0;i<capture.states.length;i++){
          const state=capture.states[i];
          for(const [eventList,id] of [[state.launches,"ev04_launch"],
                                       [state.blasts.filter(row=>row.source==="meteorbarrage"),"ev04_impact"]]){
            for(const event of eventList) assert(capture.visuals[i].some(draw=>draw[0]===id&&
                 Math.hypot(draw[1]-event.point.x,draw[2]-event.point.y)<1e-6),id);
          }
          const positions=state.shots.filter(row=>row[4]==="missile");
          const bodies=capture.visuals[i].filter(draw=>draw[0]==="ev04_body");
          assert.equal(positions.length,bodies.length);
          for(const [k,shot] of positions.entries()) {
            const axis=Math.atan2(shot[3],shot[2])+Math.PI/2;
            assert(Math.hypot(bodies[k][1]-shot[9].x,bodies[k][2]-shot[9].y)<1e-6);
            assert(Math.abs(bodies[k][4]-axis)<1e-6);
          }
        }
      }
      if((film&&!workprint)||checkUi) report.ui=await ui(page,tag,size[0],output,film);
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
      frames:window.evFrames,damage:SurvivorDemo.state().metrics.damage.meteorbarrage||0,
    }));
    assert(report.frames.length>150&&report.damage>0);
    assert.deepEqual(errors,[]);
    const p95=values=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*.95)];
    return {tag,frames:report.frames.length,damage:report.damage,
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
      await fs.writeFile(path.join(output,"ev04-perf-chrome.json"),JSON.stringify(evidence,null,2)+"\n");
      return;
    }
    const cases=job==="film"?[[[1280,720],"dense",true,false]]:
      job==="ui"?(engine==="chrome"?sizes:[sizes[0]]).map(size=>[size,"rail",false,false]):
      [[[1280,720],"rail",false,false],[[1280,720],"retarget",false,false],[[1280,720],"linked",false,false],[[1280,720],"base",false,false],[[1280,720],"fusion",false,false],
       [[1280,720],"rail",false,true]];
    for(const [size,scene,film,still] of cases){
      const pending=entries.map((url,i)=>url?[url,expected[i]]:null).filter(Boolean);
      const runs=[];
      for(const [url,tag] of pending) runs.push(await run(browser,url,tag,size,scene,output,film,still,job==="ui"));
      for(const result of runs.slice(1)){
        assert.deepEqual(result.capture.states,runs[0].capture.states);
        if(result.award) assert.deepEqual(result.award.receipt,runs[0].award.receipt);
      }
      evidence.rows.push({size,scene,still,film,gameFrames:runs[0].capture.states.length,
        identical:runs.length,episodes:runs[0].episodes,builds:runs.map(({award,ui,capture})=>{
          const {states,visuals}=capture;
          return {award,ui,final:states.at(-1),plumeCels:[...new Set(visuals.flat().filter(row=>row[0]==="ev04_plume").map(row=>row[3]))]};
        })});
    }
    await fs.writeFile(path.join(output,`ev04-${job}-${engine}.json`),JSON.stringify(evidence,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
