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
        g.active={cannon:activeMaximum()}; g.passive={lens:passiveMaximum()}; g.evolved={}; g.fused={};
        if(mode==="fusion") {
          g.active.shield=activeMaximum();g.passive.armor=passiveMaximum();
          g.evolved={cannon:"piercebeam",shield:"reactiveaegis"};
        }
        const id=mode==="fusion"?"ionbastion":"piercebeam";
        const before=availableUpgrades().some(row=>row.id===id);
        const boss=spawnEnemy("boss");
        if(!boss) throw Error("Boss fixture failed");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const actualKill=boss.hp<=0&&g.bossRewards.pending.some(item=>item.id===boss.id);
        const opened=openBossReward();
        const eligible=availableUpgrades().some(row=>row.id===id);
        const below=mode==="fusion" ? {
          missingEvolution:availableUpgrades({...g,evolved:{cannon:"piercebeam"}}).some(row=>row.id===id),
        } : {
          cannon:availableUpgrades({...g,active:{...g.active,cannon:activeMaximum()-1}}).some(row=>row.id===id),
          lens:availableUpgrades({...g,passive:{...g.passive,lens:passiveMaximum()-1}}).some(row=>row.id===id),
        };
        return {before,below,eligible,actualKill,opened,source:g.upgradeSource};
      },
      evStage(mode) {
        g.time=96;
        g.enemy=[];g.beams=[];g.shots=[];g.arcs=[];g.particles=[];g.rings=[];g.texts=[];g.bursts=[];
        g.enemyShots=[];g.hazards=[];g.pickups=[];g.spawnTime=1000;g.upgradeGrace=25;
        g.celebration=null;g.p.inv=0;g.p.vx=0;g.p.vy=0;g.attackClock={cannon:.5,arc:.23};
        g.metrics.shots={};g.metrics.damage={};
        if(mode==="base"){g.active={cannon:2};g.passive={};g.evolved={};g.fused={};}
        if(mode==="dense") g.active.arc=1;
        const lineup=[[122,0],[184,0],[254,0],[332,0],[414,0],[185,-86],[192,76]];
        if(mode==="dense") {
          for(let i=0;i<29;i++) lineup.push([118+i%7*45,(i<14?-1:1)*(64+Math.floor(i/7)*24+i%3*4)]);
        }
        const angle=mode==="turn"?-Math.PI/4:0;
        for(const [dx,dy] of lineup) {
          const enemy=spawnEnemy("skimmer");
          if(enemy) Object.assign(enemy,{x:g.p.x+dx*Math.cos(angle)-dy*Math.sin(angle),
            y:g.p.y+dx*Math.sin(angle)+dy*Math.cos(angle),hp:9800,maxhp:9800,speed:0,fire:999});
        }
        $("toast").classList.remove("visible");
        updateHud(true);
        render();
      },
      evState() {
        return {time:g.time,seed,visualSeed:g.visualSeed,attackClock:g.attackClock.cannon,
          source:g.upgradeSource,evolved:g.evolved.cannon||null,fused:!!g.fused.ionbastion,
          metrics:{fired:{...g.metrics.shots},damage:{...g.metrics.damage}},
          shots:g.shots.map(({x,y,vx,vy,kind})=>[x,y,vx,vy,kind]),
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
  const wanted=type==="fusion"?"ionbastion":"piercebeam";
  const index=await page.evaluate(wanted=>SurvivorDemo.state().presented.findIndex(option=>option.id===wanted),wanted);
  assert(index>=0,"Missing legitimate "+wanted+" offer");
  const card=page.locator(`#upgradeList [data-pick="${index}"]`);
  const image=card.locator("img").first();
  const cardResource=await image.getAttribute("src");
  const testAsset=(signedBaseline||tag!=="old")&&type!=="fusion";
  assert.match(cardResource,testAsset?/rc32\/piercebeam-(64|96|128)\.png$/:new RegExp(wanted+"-"));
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
      if(id.startsWith("ev01_")) draw.push([id,x,y,options?.frame,options?.angle]);
      return original.call(this,ctx,id,x,y,options);
    };
    try {
      qa.evStage(scene);
      const states=[],visuals=[];
      for(let i=0;i<frames;i++){
        draw=[];
        qa.step(1/24);
        const state=qa.evState();
        qa.evPaint();
        states.push(state);
        visuals.push(draw);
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
  const hud=await iconBuilt(page,tag,"#loadout","piercebeam",[16,24,32]);
  if(finish) await page.screenshot({path:path.join(output,tag+"-hud.png")});
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await iconBuilt(page,tag,"#rc3PauseActive","piercebeam",[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await iconBuilt(page,tag,"#resultBuild","piercebeam",[24,32]);
  await page.locator("#r3ResultArchive").click();
  await page.locator('[data-pane="r3Evolutions"]').click();
  const archive=await iconBuilt(page,tag,"#r3Evolutions","piercebeam",[32,64]);
  await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="piercebeam-"]')}).click();
  const detail=await iconBuilt(page,tag,"#rc31ArchiveDetail","piercebeam",[64,96]);
  assert.equal(await page.locator("#r3Evolutions .rc3-unknown img").count(),0);
  if(finish) await page.screenshot({path:path.join(output,tag+"-archive.png")});
  if(process.env.EV_FINAL==="1"&&width===821&&tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="piercebeam.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(element=>element.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(element=>element.currentTime>.1&&element.videoWidth===640,handle);
  }
  return {hud,pause,result,archive,detail};
}

function hits(states, minimum){
  const volleys=[];
  for(let i=1;i<states.length;i++){
    const prior=states[i-1],next=states[i];
    if((next.metrics.fired.piercebeam||0)===(prior.metrics.fired.piercebeam||0)) continue;
    const damaged=next.targets.filter(([id,,,hp])=>prior.targets.some(row=>row[0]===id&&row[3]>hp));
    const active=next.beams.at(-1);
    assert(active?.at(-1)==="piercebeam");
    assert(Math.abs(Math.hypot(active[2]-active[0],active[3]-active[1])-660)<1e-7);
    volleys.push({frame:i,targetIds:damaged.map(row=>row[0]),damage:next.metrics.damage.piercebeam});
  }
  assert(volleys.length&&volleys[0].targetIds.length>=minimum,JSON.stringify(volleys[0]));
  return volleys;
}

async function run(browser,url,tag,size,scene,output,film=false,still=false){
  const {page,errors}=await open(browser,url,tag,size,still);
  try {
    await start(page);
    const awardResult=scene==="base"?null:await award(page,scene==="fusion"?"fusion":"rail",tag,output,film);
    const capture=await collect(page,tag,scene,output,{film,frames:film?240:64});
    const report={capture,award:awardResult,ui:null};
    if(scene==="rail"||scene==="dense"||scene==="turn") {
      report.volleys=hits(capture.states,size[0]===1280?5:1);
      const appearances=capture.visuals.flat().filter(draw=>draw[0]==="ev01_turret").map(draw=>draw[3]);
      const contacts=capture.visuals.flat().filter(draw=>draw[0]==="ev01_contact");
      if(tag!=="old"){
        assert(still?appearances.every(frame=>frame===0):new Set(appearances).size>=3);
        assert(contacts.length>0);
        if(scene==="turn") {
          const fire=report.volleys[0].frame;
          const active=capture.states[fire].beams.at(-1);
          const barrel=capture.visuals[fire].find(row=>row[0]==="ev01_turret");
          assert(Math.abs(barrel[4]-(Math.atan2(active[3]-active[1],active[2]-active[0])+Math.PI/2))<1e-8);
        }
      }
      if(film||size[0]!==1280) report.ui=await ui(page,tag,size[0],output,film);
    } else {
      assert(capture.visuals.every(draws=>draws.length===0));
      assert(capture.states.at(-1).metrics.fired[scene==="base"?"pulse":"ionbastion"]>0);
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
      frames:window.evFrames,shots:SurvivorDemo.state().metrics.shots.piercebeam||0,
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
      await fs.writeFile(path.join(output,"ev01-perf-chrome.json"),JSON.stringify(evidence,null,2)+"\n");
      return;
    }
    const cases=job==="film"?[[[1280,720],"dense",true,false]]:
      job==="ui"?(engine==="chrome"?sizes:[sizes[0]]).map(size=>[size,"rail",false,false]):
      [[[1280,720],"rail",false,false],[[1280,720],"turn",false,false],[[1280,720],"base",false,false],[[1280,720],"fusion",false,false],
       [[1280,720],"rail",false,true]];
    for(const [size,scene,film,still] of cases){
      const runs=[];
      for(let i=0;i<entries.length;i++){
        const tag=expected[i];
        if(!entries[i]) continue;
        const result=await run(browser,entries[i],tag,size,scene,output,film,still);
        if(runs.length){
          assert.deepEqual(result.capture.states,runs[0].capture.states);
          if(result.award) assert.deepEqual(result.award.receipt,runs[0].award.receipt);
        }
        runs.push(result);
      }
      evidence.rows.push({size,scene,still,film,gameFrames:runs[0].capture.states.length,
        identical:runs.length,volleys:runs[0].volleys,builds:runs.map(({award,ui,capture})=>{
          const {states,visuals}=capture;
          return {award,ui,final:states.at(-1),turretCels:[...new Set(visuals.flat().filter(row=>row[0]==="ev01_turret").map(row=>row[3]))]};
        })});
    }
    await fs.writeFile(path.join(output,`ev01-${job}-${engine}.json`),JSON.stringify(evidence,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
