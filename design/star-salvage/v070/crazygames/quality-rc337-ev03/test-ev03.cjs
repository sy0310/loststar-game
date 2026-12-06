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
        g.active={arc:activeMaximum()}; g.passive={capacitor:passiveMaximum()}; g.evolved={}; g.fused={};
        if(mode==="fusion") {
          g.active.drone=activeMaximum();g.passive.lock=passiveMaximum();
          g.evolved={arc:"chainstorm",drone:"hunterswarm"};
        }
        const id=mode==="fusion"?"thunderhive":"chainstorm";
        const before=availableUpgrades().some(row=>row.id===id);
        const boss=spawnEnemy("boss");
        if(!boss) throw Error("Boss fixture failed");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const actualKill=boss.hp<=0&&g.bossRewards.pending.some(item=>item.id===boss.id);
        const opened=openBossReward();
        const eligible=availableUpgrades().some(row=>row.id===id);
        const below=mode==="fusion" ? {
          missingEvolution:availableUpgrades({...g,evolved:{arc:"chainstorm"}}).some(row=>row.id===id),
        } : {
          arc:availableUpgrades({...g,active:{...g.active,arc:activeMaximum()-1}}).some(row=>row.id===id),
          capacitor:availableUpgrades({...g,passive:{...g.passive,capacitor:passiveMaximum()-1}}).some(row=>row.id===id),
        };
        return {before,below,eligible,actualKill,opened,source:g.upgradeSource};
      },
      evStage(mode) {
        g.time=96;
        g.enemy=[];g.beams=[];g.shots=[];g.arcs=[];g.particles=[];g.rings=[];g.texts=[];g.bursts=[];
        g.enemyShots=[];g.hazards=[];g.pickups=[];g.spawnTime=1000;g.upgradeGrace=25;
        g.celebration=null;g.p.inv=0;g.p.vx=0;g.p.vy=0;g.attackClock={drone:.34,arc:mode==="dense"?1:.34};
        g.metrics.shots={};g.metrics.damage={};
        if(mode==="base"){g.active={arc:3};g.passive={capacitor:1};g.evolved={};g.fused={};}
        if(mode!=="empty"){
          const formation=[[-115,-67],[-197,-40],[-270,-94],[-345,-51],[-393,-109],
                           [153,-92],[230,-40],[280,-123],[-35,195],[-128,202],[-225,245],[329,109]];
          const count=mode==="dense"?24:12;
          for(let i=0;i<count;i++){
            const theta=i*Math.PI/6;
            const [x,y]=formation[i]||[Math.cos(theta)*345,Math.sin(theta)*235];
            const enemy=spawnEnemy("skimmer");
            if(enemy) Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,hp:9800,maxhp:9800,
              speed:mode==="dense"?9+i%3*4:0,fire:999});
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
      evState() {
        return {time:g.time,seed,visualSeed:g.visualSeed,arcClock:g.attackClock.arc,
          player:[g.p.x,g.p.y,g.facing,g.p.hp],source:g.upgradeSource,evolved:g.evolved.arc||null,
          fused:!!g.fused.thunderhive,metrics:{fired:{...g.metrics.shots},damage:{...g.metrics.damage}},
          shots:g.shots.map(({x,y,vx,vy,kind,homing,targetId,t})=>[x,y,vx,vy,kind,homing,targetId,t]),
          drones:droneNodes().map(({x,y})=>[x,y]),
          arcs:g.arcs.map(({x1,y1,x2,y2,t})=>[x1,y1,x2,y2,t,toScreen(x2,y2)]),
          targets:g.enemy.map(({id,x,y,hp,disabled})=>[id,x,y,hp,disabled])};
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
  const wanted=type==="fusion"?"thunderhive":"chainstorm";
  const index=await page.evaluate(wanted=>SurvivorDemo.state().presented.findIndex(option=>option.id===wanted),wanted);
  assert(index>=0,"Missing legitimate "+wanted+" offer");
  const card=page.locator(`#upgradeList [data-pick="${index}"]`);
  const image=card.locator("img").first();
  await image.evaluate(element=>element.decode());
  const cardResource=await image.getAttribute("src");
  const testAsset=(!workprint&&tag!=="old")&&type!=="fusion";
  assert.match(cardResource,testAsset?/rc32\/chainstorm-(64|96|128)\.png$/:new RegExp(wanted+"-"));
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
      if(id.startsWith("ev03_")) draw.push([id,x,y,options?.frame,options?.angle]);
      return original.call(this,ctx,id,x,y,options);
    };
    try {
      qa.evStage(scene);
      const states=[],visuals=[];
      for(let i=0;i<frames;i++){
        draw=[];
        if(scene==="dense") qa.evMove(i);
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
  },{highRes:!workprint&&tag!=="old",id,grids});
}

async function ui(page,tag,width,output,finish){
  const hud=await iconBuilt(page,tag,"#loadout","chainstorm",[16,24,32]);
  if(finish) await page.screenshot({path:path.join(output,tag+"-hud.png")});
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await iconBuilt(page,tag,"#rc3PauseActive","chainstorm",[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await iconBuilt(page,tag,"#resultBuild","chainstorm",[24,32]);
  await page.locator("#r3ResultArchive").click();
  await page.locator('[data-pane="r3Evolutions"]').click();
  const archive=await iconBuilt(page,tag,"#r3Evolutions","chainstorm",[32,64]);
  await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="chainstorm-"]')}).click();
  const detail=await iconBuilt(page,tag,"#rc31ArchiveDetail","chainstorm",[64,96]);
  assert.equal(await page.locator("#r3Evolutions .rc3-unknown img").count(),0);
  if(finish) await page.screenshot({path:path.join(output,tag+"-archive.png")});
  if(process.env.EV_FINAL==="1"&&width===821&&tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="chainstorm.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(element=>element.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(element=>element.currentTime>.1&&element.videoWidth===640,handle);
  }
  return {hud,pause,result,archive,detail};
}

function barrages(states,source,expectedLinks) {
  const rows=[];
  for(let i=1;i<states.length;i++){
    const previous=states[i-1], next=states[i];
    const damage=(next.metrics.damage[source]||0)-(previous.metrics.damage[source]||0);
    if(damage<=0) continue;
    if(expectedLinks) assert.equal(next.arcs.length,expectedLinks);
    const endpoints=next.arcs.map(row=>row.slice(0,4));
    if(expectedLinks) {
      // A render frame spans several simulation substeps when the player is moving.
      const [x,y]=endpoints[0];
      const travel=Math.hypot(next.player[0]-previous.player[0],next.player[1]-previous.player[1]);
      const past=Math.hypot(x-previous.player[0],y-previous.player[1]);
      const remaining=Math.hypot(x-next.player[0],y-next.player[1]);
      assert(Math.abs(past+remaining-travel)<1e-6);
      for(let q=1;q<endpoints.length;q++) assert.deepEqual(endpoints[q-1].slice(2),endpoints[q].slice(0,2));
    }
    const stunned=next.targets.filter(row=>row[4]>0).map(row=>row[0]);
    if(source==="chainstorm") assert(stunned.length>=4);
    rows.push({frame:i,links:endpoints.length,damage,endpoints,stunned});
  }
  assert(rows.length);
  return {rows,firstImpact:rows[0].frame,damage:states.at(-1).metrics.damage[source]};
}

async function run(browser,url,tag,size,scene,output,film=false,still=false,checkUi=false){
  const {page,errors}=await open(browser,url,tag,size,still);
  try {
    await start(page);
    const awardResult=scene==="base"?null:await award(page,scene==="fusion"?"fusion":"rail",tag,output,film&&!workprint);
    const capture=await collect(page,tag,scene,output,{film:film&&!skipFrameFiles,frames:film?264:64});
    const report={capture,award:awardResult,ui:null};
    const isEvolution=scene!=="base"&&scene!=="fusion";
    const source=scene==="fusion"?"thunderhive":scene==="base"?"arc":"chainstorm";
    if(scene==="empty") {
      assert(capture.states.every(state=>state.arcs.length===0));
      assert(capture.visuals.every(draws=>draws.every(draw=>draw[0]!=="ev03_contact")));
    } else {
      report.barrages=barrages(capture.states,source,scene==="fusion"?null:4);
    }
    if(isEvolution) {
      if(tag!=="old") {
        const cels=capture.visuals.flat().filter(draw=>draw[0]==="ev03_emitter").map(draw=>draw[3]);
        assert(still?cels.every(frame=>frame===0):scene==="empty"?cels.includes(0):new Set(cels).size>=3);
        if(scene!=="empty") {
          for(let i=0;i<capture.states.length;i++){
            const {arcs}=capture.states[i];
            const hits=capture.visuals[i].filter(draw=>draw[0]==="ev03_contact");
            for(const arc of arcs) assert(hits.some(draw=>Math.hypot(draw[1]-arc[5].x,draw[2]-arc[5].y)<1e-6));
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
      frames:window.evFrames,damage:SurvivorDemo.state().metrics.damage.chainstorm||0,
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
      await fs.writeFile(path.join(output,"ev03-perf-chrome.json"),JSON.stringify(evidence,null,2)+"\n");
      return;
    }
    const cases=job==="film"?[[[1280,720],"dense",true,false]]:
      job==="ui"?(engine==="chrome"?sizes:[sizes[0]]).map(size=>[size,"rail",false,false]):
      [[[1280,720],"rail",false,false],[[1280,720],"empty",false,false],[[1280,720],"base",false,false],[[1280,720],"fusion",false,false],
       [[1280,720],"rail",false,true]];
    for(const [size,scene,film,still] of cases){
      const pending=entries.map((url,i)=>url?[url,expected[i]]:null).filter(Boolean);
      const runs=await Promise.all(pending.map(([url,tag])=>run(browser,url,tag,size,scene,output,film,still,job==="ui")));
      for(const result of runs.slice(1)){
        assert.deepEqual(result.capture.states,runs[0].capture.states);
        if(result.award) assert.deepEqual(result.award.receipt,runs[0].award.receipt);
      }
      evidence.rows.push({size,scene,still,film,gameFrames:runs[0].capture.states.length,
        identical:runs.length,barrages:runs[0].barrages,builds:runs.map(({award,ui,capture})=>{
          const {states,visuals}=capture;
          return {award,ui,final:states.at(-1),emitterCels:[...new Set(visuals.flat().filter(row=>row[0]==="ev03_emitter").map(row=>row[3]))]};
        })});
    }
    await fs.writeFile(path.join(output,`ev03-${job}-${engine}.json`),JSON.stringify(evidence,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
