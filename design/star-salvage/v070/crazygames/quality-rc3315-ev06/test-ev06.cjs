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
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.evHold) update(dt);')
      .replace("      start: reset,",`      start: reset,
      evAward(id) {
        g.time=94;
        g.active={shield:activeMaximum()};g.passive={armor:passiveMaximum()};
        if(id==="ionbastion"){
          g.active.cannon=activeMaximum();g.passive.lens=passiveMaximum();
          g.evolved={shield:"reactiveaegis",cannon:"piercebeam"};
        }
        const withoutBoss=availableUpgrades().some(row=>row.id===id);
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const killed=boss.hp<=0&&g.bossRewards.pending.some(row=>row.id===boss.id);
        const opened=openBossReward();
        const absent=id==="reactiveaegis"?[
          availableUpgrades({...g,active:{...g.active,shield:activeMaximum()-1}}).some(row=>row.id===id),
          availableUpgrades({...g,passive:{...g.passive,armor:passiveMaximum()-1}}).some(row=>row.id===id),
        ]:[availableUpgrades({...g,evolved:{shield:"reactiveaegis"}}).some(row=>row.id===id)];
        return {withoutBoss,killed,opened,absent,source:g.upgradeSource};
      },
      evStage(kind,dense) {
        g.time=96;
        if(kind==="base"||kind==="approved"){
          g.active=kind==="base"?{shield:5}:{shield:5,blade:5};
          g.passive=kind==="base"?{armor:5}:{armor:5,magnet:5};
          g.evolved=kind==="base"?{}:{blade:"spiralsaw"};
        }
        g.p.shield=0;g.p.shieldCooldown=0;g.p.inv=0;g.p.vx=0;g.p.vy=0;
        g.enemy=[];g.enemyShots=[];g.shots=[];g.beams=[];g.arcs=[];g.rings=[];g.bursts=[];
        g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.spawnTime=1000;g.celebration=null;
        g.anomalySeen=true;g.upgradeGrace=25;g.attackClock={cannon:999};
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time).map(row=>row.type+":"+row.at);
        g.metrics.damage={};g.metrics.shipDamage=0;g.metrics.shieldsBlocked=0;
        const sites=[[62,-60],[100,0],[121,0],[151,0],[-60,69],[-71,-69]];
        const offsets=dense?Array.from({length:18},(_,i)=>{
          const angle=2*Math.PI*i/18;
          const radius=80+(i%4)*22;
          return [Math.cos(angle)*radius,Math.sin(angle)*radius];
        }):sites;
        for(const [x,y] of offsets){
          const enemy=spawnEnemy("skimmer");
          Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,hp:3000,maxhp:3000,speed:0,fire:999});
        }
        $("toast").classList.remove("visible");
        window.evTrace={blocks:[],ready:[],hull:[],hits:[],shots:[]};
        updateHud(true);render();
      },
      evShot(index) {
        const angle=[-.73,2.52,.60,-2.72][index];
        const distance=145;
        const accepted=hostileShot({x:g.p.x+Math.cos(angle)*distance,
          y:g.p.y+Math.sin(angle)*distance},angle+Math.PI,210);
        window.evTrace.shots.push({time:g.time,index,accepted});
      },
      evMove(i) {
        g.keys=i>=100&&i<108?{arrowright:true}:i>=152&&i<160?{arrowdown:true}:
          i>=177&&i<185?{arrowleft:true}:i>=228&&i<236?{arrowup:true}:{};
      },
      evState() {
        return {time:g.time,mode:g.mode,seed:g.seed,visualSeed:g.visualSeed,
          player:[g.p.x,g.p.y,g.p.hp,g.p.shield,g.p.shieldCooldown,g.p.inv],
          damage:{...g.metrics.damage},shipDamage:g.metrics.shipDamage,blocked:g.metrics.shieldsBlocked,
          enemies:g.enemy.map(row=>[row.id,row.x,row.y,row.radius,row.hp,row.disabled])};
      },
      evProject:toScreen,`)
      .replace("      window.SurvivorRC324.markShieldRing(g,g.rings[g.rings.length-1]);",`
      window.SurvivorRC324.markShieldRing(g,g.rings[g.rings.length-1]);
      if(window.evTrace) window.evTrace.blocks.push({time:g.time,x:g.p.x,y:g.p.y,cooldown:g.p.shieldCooldown,
        hp:g.p.hp,radius:g.rings.at(-1).to,targets:g.enemy.map(row=>[row.id,row.x,row.y,row.radius])});`)
      .replace('        window.SurvivorRC324.shieldEvent(g, "ready");',`
        window.SurvivorRC324.shieldEvent(g, "ready");
        window.evTrace?.ready.push({time:g.time});`)
      .replace("    g.metrics.shipDamage += damage;",`    g.metrics.shipDamage += damage;
      window.evTrace?.hull.push({time:g.time,damage,hp:g.p.hp});`)
      .replace("    enemy.hp -= damage;",`    if(source==="reactiveaegis"||source==="ionbastion")
        window.evTrace?.hits.push({time:g.time,id:enemy.id,x:enemy.x,y:enemy.y,source,actual});
      enemy.hp -= damage;`);
    if(perf)body=body.replace("    render();\n    raf = requestAnimationFrame(loop);",`
      const before=performance.now();
      render();
      if(window.evFrames) window.evFrames.push([elapsed*1000,performance.now()-before]);
      raf = requestAnimationFrame(loop);`);
    assert(body!==source&&body.includes("evState")&&body.includes("evTrace.blocks"));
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
  const image=region.locator('img[src*="reactiveaegis-"]').first();
  return image.evaluate(async (node,config)=>{
    await node.decode();
    const file=node.currentSrc.split("/").slice(-2).join("/");
    const match=/^rc3(2?)\/reactiveaegis-(\d+)\.png$/.exec(file);
    if(!match||Boolean(match[1])!==(config.tag!=="old")||node.naturalWidth!==Number(match[2])
       ||config.tag!=="old"&&!config.grids.includes(node.naturalWidth)) throw Error("Bad icon "+file);
    return file;
  },{tag,grids});
}
async function award(page,kind,tag,film) {
  const id=kind==="fusion"?"ionbastion":"reactiveaegis";
  const result=await page.evaluate(id=>SurvivorQA.evAward(id),id);
  assert(result.killed&&result.opened&&!result.withoutBoss&&result.source.kind==="boss"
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
async function collect(page,kind,tag,film,reduce) {
  await page.evaluate(kind=>SurvivorQA.evStage(kind,false),kind);
  if(film){
    const folder=path.join(out,tag);
    await fs.mkdir(folder,{recursive:true});
    await page.exposeFunction("shieldFrame",(i,data)=>fs.writeFile(
      path.join(folder,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
    await page.exposeFunction("shieldViewport",()=>page.screenshot({path:path.join(out,tag+"-viewport.png")}).then(()=>{}));
  }
  const result=await page.evaluate(async ({film,kind})=>{
    const qa=SurvivorQA,art=SurvivorArt,original=art.draw;
    const frames=[];
    let drawn=[];
    art.draw=function(ctx,id,x,y,options) {
      if(id.startsWith("ev06_")) drawn.push([id,x,y,options?.frame,options?.scale,options?.alpha]);
      return original.call(this,ctx,id,x,y,options);
    };
    try{
      for(let i=0;i<264;i++){
        const schedule=[22,64,131,198].indexOf(i);
        if(schedule>=0) qa.evShot(schedule);
        if(film) qa.evMove(i);
        qa.step(1/24);
        drawn=[];
        qa.runRender();
        const snapshot=qa.evState();
        const validOrigins=evTrace.blocks.filter(row=>snapshot.time>=row.time&&snapshot.time-row.time<.351)
          .map(row=>qa.evProject(row.x,row.y));
        frames.push({snapshot,drawn:drawn.slice(),validOrigins,
          hitOrigins:evTrace.hits.filter(row=>snapshot.time>=row.time&&snapshot.time-row.time<.211)
            .map(row=>qa.evProject(row.x,row.y))});
        if(film) await shieldFrame(i,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
        if(film&&i===41) await shieldViewport();
      }
    }finally{art.draw=original;}
    return {trace:evTrace,frames};
  },{film,kind});
  const {trace,frames}=result;
  const expectedRadius=kind==="base"||kind==="approved"?63:112;
  assert(frames.every(row=>row.snapshot.mode==="play"));
  assert(Math.abs(frames.at(-1).snapshot.time-107)<1e-6);
  assert(trace.blocks.length>=1&&trace.hull.length>=1&&trace.ready.length>=2);
  assert(trace.blocks.every(row=>row.radius===expectedRadius));
  assert(trace.shots.every(row=>row.accepted));
  if(kind==="evolved"){
    assert.equal(trace.blocks.length,2);
    assert.equal(trace.hull.length,2);
    const cooldown=trace.blocks[0].cooldown;
    for(const block of trace.blocks){
      assert.equal(block.cooldown,cooldown);
      const hits=trace.hits.filter(hit=>hit.time===block.time);
      const expected=block.targets.filter(row=>Math.hypot(row[1]-block.x,row[2]-block.y)<112+row[3]);
      assert.deepEqual(hits.map(row=>row.id),expected.map(row=>row[0]));
      assert(hits.every(row=>row.source==="reactiveaegis"&&row.actual===58));
      const next=trace.ready.find(row=>row.time>block.time);
      assert(next&&Math.abs(next.time-block.time-cooldown)<1/55);
    }
  }
  const all=frames.flatMap(row=>row.drawn);
  if(tag==="old"||kind!=="evolved") assert.equal(all.length,0);
  else {
    const ids=[...new Set(all.map(row=>row[0]))].sort();
    assert.deepEqual(ids,["ev06_field","ev06_generator","ev06_impact","ev06_pulse"]);
    for(const frame of frames){
      for(const [id,x,y,cel,scale] of frame.drawn){
        if(id==="ev06_pulse"){
          assert(frame.validOrigins.some(row=>row.x===x&&row.y===y));
          assert(scale>0&&scale<1);
        }
        if(id==="ev06_impact") assert(frame.hitOrigins.some(row=>row.x===x&&row.y===y));
        if(reduce&&id==="ev06_field") assert.equal(cel,0);
      }
    }
  }
  return {trace,states:frames.map(row=>row.snapshot),visuals:[...new Set(all.map(row=>row[0]))]};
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
  await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="reactiveaegis-"]')}).click();
  const detail=await icon(page.locator("#rc31ArchiveDetail"),tag,[64,96]);
  if(width===821 && tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="reactiveaegis.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(video=>video.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(video=>video.currentTime>.1&&video.videoWidth===640,handle);
  }
  return {hud,pause,result,archive,detail};
}
async function run(browser,tag,url,kind,size,reduce=false) {
  const {page,errors}=await open(browser,url,size,reduce,job==="perf");
  try {
    const receipt=kind==="evolved"||kind==="fusion"?await award(page,kind,tag,job==="film"):null;
    if(job==="ui"){
      const result=await checkUI(page,tag,size[0]);assert.deepEqual(errors,[]);
      return {tag,size,receipt,result};
    }
    if(job==="perf"){
      await page.evaluate(()=>{
        SurvivorQA.evStage("evolved",true);window.evHold=false;SurvivorQA.evShot(0);
      });
      await page.waitForTimeout(1000);
      await page.evaluate(()=>window.evFrames=[]);
      for(const index of [1,2,3]) {
        await page.waitForTimeout(1300);
        await page.evaluate(i=>SurvivorQA.evShot(i),index);
      }
      await page.waitForTimeout(1300);
      const samples=await page.evaluate(()=>window.evFrames);
      const p95=arr=>arr.sort((a,b)=>a-b)[Math.floor((arr.length-1)*.95)];
      assert(samples.length>150);assert.deepEqual(errors,[]);
      return {tag,samples,frameP95:p95(samples.map(row=>row[0])),drawP95:p95(samples.map(row=>row[1])),
        long:[50,100,250].map(limit=>samples.filter(row=>row[0]>limit).length)};
    }
    const result=await collect(page,kind,tag,job==="film",reduce);
    if(job==="probe") await page.screenshot({path:path.join(out,tag+"-"+kind+(reduce?"-reduce":"")+".png")});
    assert.deepEqual(errors,[]);
    return {tag,receipt,...result};
  }finally{await page.close();}
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch(
    engine==="edge"?{executablePath:process.env.EV_EDGE}:{channel:"chrome"});
  await fs.mkdir(out,{recursive:true});
  const report={job,engine,version:browser.version(),seed,rows:[]};
  try{
    if(job==="ui"){
      for(const [tag,url] of builds) for(const size of engine==="chrome"?layouts:[layouts[0]])
        report.rows.push(await run(browser,tag,url,"evolved",size));
    } else if(job==="perf"){
      for(const [tag,url] of [...builds,builds[0]])
        report.rows.push(await run(browser,tag,url,"evolved",layouts[2]));
    } else {
      const cases=job==="film"?[["evolved",false]]:
        [["evolved",false],["evolved",true],["base",false],["approved",false],["fusion",false]];
      for(const [kind,reduce] of cases){
        const rows=[];
        for(const [tag,url] of builds) rows.push(await run(browser,tag,url,kind,layouts[2],reduce));
        for(const candidate of rows.slice(1)){
          assert.deepEqual(candidate.states,rows[0].states,"gameplay state");
          assert.deepEqual(candidate.trace,rows[0].trace,"gameplay event");
          assert.deepEqual(candidate.receipt?.receipt,rows[0].receipt?.receipt);
        }
        const {states,trace}=rows[0];
        report.rows.push({kind,reduce,identicalBuilds:rows.length,frames:states.length,
          start:states[0],end:states.at(-1),trace,
          builds:rows.map(({tag,receipt,visuals})=>({tag,receipt,visuals}))});
      }
    }
    await fs.writeFile(path.join(out,`ev06-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
