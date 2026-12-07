/* Browser evidence from the real rules, with isolated equipment/target fixtures for comparison. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [job,out,oldUrl,aUrl,bUrl,engine="chrome"]=process.argv.slice(2);
const builds=[["old",oldUrl],["a",aUrl],["b",bUrl]].filter(row=>row[1]);
const seed=601;
const layouts=[[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const configs=[
  ...[1,2,3,4,5].map(rank=>({id:"lv"+rank,rank,magnet:0})),
  {id:"magnet3",rank:5,magnet:3},{id:"magnet5",rank:5,magnet:5},
  {id:"ev05",award:"spiralsaw"},
  {id:"fusion",award:"blastwheel"},
  {id:"endless-control",award:"spiralsaw",endless:true},
  {id:"endless",award:"spiralsaw",endless:true,card:"r5Power"},
  {id:"fusion-endless-control",award:"blastwheel",endless:true},
  {id:"fusion-endless",award:"blastwheel",endless:true,card:"r5Tune-blastwheel"},
];
const featured=new Set(["lv1","lv3","lv5","ev05","fusion","endless"]);
const normal={id:"ev05",award:"spiralsaw"};

async function open(browser,url,size,reduce,perf=false) {
  const [width,height]=size;
  const page=await browser.newPage({
    viewport:{width,height},deviceScaleFactor:1,isMobile:width===390,hasTouch:width===390,
    reducedMotion:reduce?"reduce":"no-preference",
  });
  const errors=[];
  const origin=new URL(url).origin;
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400 && new URL(response.url()).origin===origin) errors.push(response.url());
  });
  await page.addInitScript(value=>{
    const original=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=array=>{
      if(array instanceof Uint32Array&&array.length===1){array[0]=value;return array;}
      return original(array);
    };
  },seed);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch(),source=await response.text();
    let body=source
      .replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.evFreeze) update(dt);')
      .replace("      start: reset,",`      start: reset,
      evAward(id) {
        g.time=94;
        g.active={blade:activeMaximum()};g.passive={magnet:passiveMaximum()};
        if(id==="blastwheel"){
          g.active.missile=activeMaximum();g.passive.cooler=passiveMaximum();
          g.evolved={blade:"spiralsaw",missile:"meteorbarrage"};
        }
        const ordinary=availableUpgrades().some(row=>row.id===id);
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        const killed=boss.hp<=0&&g.bossRewards.pending.some(row=>row.id===boss.id);
        const opened=openBossReward();
        const absent = id==="spiralsaw" ? [
          availableUpgrades({...g,active:{...g.active,blade:activeMaximum()-1}}).some(row=>row.id===id),
          availableUpgrades({...g,passive:{...g.passive,magnet:passiveMaximum()-1}}).some(row=>row.id===id),
        ] : [availableUpgrades({...g,evolved:{blade:"spiralsaw"}}).some(row=>row.id===id)];
        return {ordinary,killed,opened,absent,source:g.upgradeSource,active:g.active,passive:g.passive};
      },
      evGate() {g.time=900;return r5ReachGate();},
      evSelectUpgrade(id) {
        g.level=23;
        g.active.cannon=activeMaximum();
        const options=availableUpgrades().filter(row=>row.kind==="r5Growth");
        const wanted=options.find(row=>row.id===id);
        if(!wanted||!isLegalUpgrade(wanted)) throw Error("Wrong growth reward "+id);
        setMode("upgrade");
        g.presented=[wanted];
        renderUpgrades(true);
        return options;
      },
      evStage({rank,magnet,award,endless,dense}) {
        g.time=endless?1200:96;
        if(endless) g.r5.nextSpecial=g.time+30;
        const past=showcaseCombat()?B.showcase.milestones:assaultCombat()?B.assault.milestones:B.progression.milestones;
        g.milestoneSeen=past.filter(row=>row.at<=g.time).map(row=>row.type+":"+row.at);
        g.anomalySeen=true;
        if(!award){g.active={blade:rank};g.passive=magnet?{magnet}:{};}
        if(endless) g.active.cannon=activeMaximum();
        g.enemy=[];g.beams=[];g.shots=[];g.arcs=[];g.particles=[];g.rings=[];g.texts=[];g.bursts=[];
        g.enemyShots=[];g.hazards=[];g.pickups=[];g.salvos=[];g.spawnTime=1000;g.upgradeGrace=25;
        g.celebration=null;g.p.inv=0;g.p.vx=0;g.p.vy=0;
        g.attackClock={cannon:100};g.metrics.damage={};
        const radius=bladeRadius();
        const sites=dense?18:6;
        for(let i=0;i<sites;i++){
          const angle=i*Math.PI*2/sites+.12;
          const target=spawnEnemy("skimmer");
          if(target) Object.assign(target,{
            x:g.p.x+Math.cos(angle)*(radius+[0,8,-5][i%3]),
            y:g.p.y+Math.sin(angle)*(radius+[0,8,-5][i%3]),
            hp:50000,maxhp:50000,speed:0,fire:999,
          });
        }
        const outer=spawnEnemy("skimmer");
        Object.assign(outer,{x:g.p.x-radius-55,y:g.p.y,hp:50000,maxhp:50000,speed:0,fire:999});
        window.evData={contacts:[],damage:[],bursts:[]};
        $("toast").classList.remove("visible");updateHud(true);render();
        return {time:g.time,radius,xpPull:pickupRadius("xp"),partsPull:pickupRadius("parts"),
          rule:g.rules,level:g.level,active:{...g.active},passive:{...g.passive},phase:g.r5.phase,
          tune:{...g.r5.upgrades},evolved:{...g.evolved},fused:{...g.fused},
          outer:outer.id,targets:g.enemy.map(row=>({id:row.id,x:row.x,y:row.y,radius:row.radius}))};
      },
      evSteer(frame) {
        const bearing = frame<67?"":frame<81?"arrowright":frame<126?"":frame<137?"arrowdown":
          frame<176?"":frame<191?"arrowleft":frame<220?"":frame<231?"arrowup":"";
        g.keys=bearing?{[bearing]:true}:{};
      },
      evSnapshot() {
        return {time:g.time,mode:g.mode,seed:g.seed,visualSeed:g.visualSeed,p:{...g.p},
          damage:{...g.metrics.damage},bounds:[VW,VH], enemies:g.enemy.map(row=>[row.id,row.x,row.y,row.hp,row.bladeAt])};
      },
      evProject:toScreen,`)
      .replace("            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);", `
            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);
            window.evData?.contacts.push({time:g.time,count,radius,index,x,y,heading,
              enemy:enemy.id,enemyRadius:enemy.radius,enemyX:enemy.x,enemyY:enemy.y,nextAt:enemy.bladeAt});`)
      .replace("    enemy.hp -= damage;",`    if(["blade","spiralsaw","blastwheel"].includes(source))
        window.evData?.damage.push({time:g.time,source,actual,enemy:enemy.id});
      enemy.hp -= damage;`)
      .replace("    ring(x, y, radius, color, 0.32);",`    if(source==="blastwheel") window.evData?.bursts.push({time:g.time,x,y,radius,damage});
      ring(x, y, radius, color, 0.32);`);
    if(perf) body=body.replace("    render();\n    raf = requestAnimationFrame(loop);",`
      const paintStart=performance.now();
      render();
      if(window.evFrames) window.evFrames.push([elapsed*1000,performance.now()-paintStart]);
      raf = requestAnimationFrame(loop);`);
    assert(source!==body&&body.includes("evSnapshot")&&body.includes("evData?.damage"));
    await route.fulfill({response,body});
  });
  await page.goto(url,{waitUntil:"domcontentloaded"});
  await ready(page);
  await page.evaluate(()=>{window.evFreeze=true;});
  await page.locator("#startBtn").click();
  await mode(page,"play");
  await ready(page);
  return {page,errors};
}

async function ready(page) {
  await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
}
async function mode(page,id) {
  await page.waitForFunction(id=>SurvivorDemo.state()?.mode===id,id);
}
async function award(page,id,tag,save) {
  const result=await page.evaluate(id=>SurvivorQA.evAward(id),id);
  assert(!result.ordinary&&result.killed&&result.opened&&result.source.kind==="boss"
    && result.absent.every(row=>row===false),JSON.stringify(result));
  const index=await page.evaluate(id=>SurvivorDemo.state().presented.findIndex(row=>row.id===id),id);
  assert(index>=0,"legitimate card "+id);
  const button=page.locator(`#upgradeList [data-pick="${index}"]`);
  if(id==="spiralsaw") result.image=await checkImage(button,tag,"spiralsaw",[64,96,128]);
  if(save) await page.screenshot({path:path.join(out,`${tag}-card.png`)});
  await button.click();
  await mode(page,"play");await ready(page);
  result.receipt=await page.evaluate(id=>SurvivorDemo.state().metrics.events.find(row=>row.id===id),id);
  assert.equal(result.receipt.rewardId,result.source.id);
  assert.equal(result.receipt.kind,id==="spiralsaw"?"evo":"fusion");
  return result;
}
async function checkImage(region,tag,id,grids) {
  return region.locator(`img[src*="${id}-"]`).first().evaluate(async (img,{tag,id,grids})=>{
    await img.decode();
    const image=img.currentSrc.split("/").slice(-2).join("/");
    const match=image.match(new RegExp("^rc3(2?)/"+id+"-(\\d+)\\.png$"));
    if(!match || Boolean(match[1])!==(tag!=="old") || (tag!=="old"&&!grids.includes(Number(match[2])))
      || img.naturalWidth!==Number(match[2])) throw Error("Wrong image "+image);
    return image;
  },{tag,id,grids});
}

async function collect(page, fixture, tag, film, count, move=false) {
  const context=await page.evaluate(fixture=>SurvivorQA.evStage(fixture),fixture);
  if(film) {
    const folder=path.join(out,job==="film"?tag:fixture.id);
    await fs.mkdir(folder,{recursive:true});
    await page.exposeFunction("evSaveFrame",(i,data)=>fs.writeFile(
      path.join(folder,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
    await page.exposeFunction("evTakeViewport",()=>page.screenshot({
      path:path.join(out,(job==="film"?tag:fixture.id)+"-viewport.png"),
    }).then(()=>{}));
  }
  const seen=await page.evaluate(async ({film,count,move})=>{
    const qa=SurvivorQA,art=SurvivorArt;
    const original=art.draw;
    let paint=[];
    const painted=[];
    const checkpoints=[];
    art.draw=function(ctx,id,x,y,options) {
      if(id.startsWith("ev05_")) paint.push([id,x,y,options?.frame,options?.angle]);
      return original.call(this,ctx,id,x,y,options);
    };
    try {
      for(let i=0;i<count;i++){
        if(move) qa.evSteer(i);
        qa.step(1/24);
        if(i%2===0 || !film) {
          paint=[];
          qa.runRender();
          const snapshot=qa.evSnapshot();
          if(i%8===0) checkpoints.push(snapshot);
          const center=qa.evProject(snapshot.p.x,snapshot.p.y);
          const related=paint.some(row=>row[0]==="ev05_hit") ? window.evData.contacts.filter(
            row=>snapshot.time>=row.time && snapshot.time-row.time<.16
          ).map(row=>({...qa.evProject(row.x,row.y),angle:row.heading})) : [];
          painted.push({frame:i,time:snapshot.time,center,paint:paint.slice(),related});
          if(film) await evSaveFrame(i/2,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
        }
        if(film&&i===46) await evTakeViewport();
      }
      return {events:window.evData,end:qa.evSnapshot(),checkpoints,painted};
    }finally{art.draw=original;}
  },{film,count,move});
  const {events,end,painted,checkpoints}=seen;
  assert(Math.abs(end.time-context.time-count/24)<1e-6,JSON.stringify({context,end}));
  if(!move) assert(!events.contacts.some(row=>row.enemy===context.outer),"Outside target hit by actual blade");
  assert(events.contacts.length && events.damage.length);
  const hits=events.contacts, distinct=arr=>[...new Set(arr)];
  const rounds=n=>Number(n.toFixed(5));
  const sameTarget=new Map(), gaps=[];
  for(const event of hits) {
    const previous=sameTarget.get(event.enemy);
    if(previous!==undefined) gaps.push(event.time-previous);
    sameTarget.set(event.enemy,event.time);
    assert(Math.hypot(event.enemyX-event.x,event.enemyY-event.y)<event.enemyRadius+11);
  }
  const sample=hits.find(row=>row.index===hits[0].index && row.time-hits[0].time>.02);
  const angularSpeed=rounds((sample.heading-hits[0].heading)/(sample.time-hits[0].time));
  assert.equal(angularSpeed,2.7);
  const stats={
    count:hits[0].count,radius:context.radius, angularSpeed, contacts:hits.length,
    minObservedRepeat:rounds(Math.min(...gaps)), triggerCooldown:rounds(hits[0].nextAt-hits[0].time),
    damage:distinct(events.damage.map(row=>rounds(row.actual))).sort((a,b)=>a-b),
    damageCount:events.damage.length, totalDamage:end.damage,
    sources:distinct(events.damage.map(row=>row.source)), blasts:events.bursts.length,
    blastRadius:distinct(events.bursts.map(row=>row.radius)), damageTolerance:hits[0].enemyRadius+11,
  };
  assert(hits.every(row=>row.count===stats.count));
  assert(stats.sources.includes(fixture.award??"blade"));
  const visuals=painted.flatMap(row=>row.paint);
  if(tag==="old"||fixture.award!=="spiralsaw") assert(!visuals.length);
  else {
    const quiet=await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
    assert(visuals.some(row=>row[0]==="ev05_hit"));
    for(const frame of painted){
      const blades=frame.paint.filter(row=>row[0]==="ev05_blade");
      assert.equal(blades.length,stats.count);
      for(const [index,blade] of blades.entries()){
        const heading=frame.time*2.7+index*Math.PI*2/stats.count;
        assert(Math.abs(blade[4]-heading)<1e-8);
        assert(Math.hypot(blade[1]-frame.center.x-Math.cos(heading)*stats.radius,
                          blade[2]-frame.center.y-Math.sin(heading)*stats.radius)<1e-7);
        if(quiet) assert.equal(blade[3],0);
      }
    }
    if(quiet) assert(visuals.filter(row=>row[0]==="ev05_hit").every(row=>row[3]===1));
    // Each visible contact animation has an actual accepted contact interval and bearing.
    for(const frame of painted) for(const draw of frame.paint.filter(row=>row[0]==="ev05_hit"))
      assert(frame.related.some(row=>draw[1]===row.x && draw[2]===row.y && Math.abs(draw[4]-row.angle)<1e-8));
  }
  return {context,events,end,checkpoints,stats,visuals:{
    sprites:distinct(visuals.map(row=>row[0])),
    bladeFrames:distinct(visuals.filter(row=>row[0]==="ev05_blade").map(row=>row[3])),
  }};
}

async function interfaceCheck(page,tag,width) {
  const hud=await checkImage(page.locator("#loadout"),tag,"spiralsaw",[16,24,32]);
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await checkImage(page.locator("#rc3PauseActive"),tag,"spiralsaw",[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const results=await checkImage(page.locator("#resultBuild"),tag,"spiralsaw",[24,32]);
  await page.locator("#r3ResultArchive").click();
  await page.locator('[data-pane="r3Evolutions"]').click();
  const archive=await checkImage(page.locator("#r3Evolutions"),tag,"spiralsaw",[32,64]);
  const unknown=await page.locator("#r3Evolutions .rc3-unknown img").count();
  assert.equal(unknown,0);
  await page.locator("#r3Evolutions button").filter({has:page.locator('img[src*="spiralsaw-"]')}).click();
  const detail=await checkImage(page.locator("#rc31ArchiveDetail"),tag,"spiralsaw",[64,96]);
  if(width===821 && tag!=="old") {
    const video=page.locator('#rc31ArchiveDetail video[src$="spiralsaw.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(video=>video.play());
    const handle=await video.elementHandle();
    await page.waitForFunction(video=>video.videoWidth===640 && video.currentTime>.1,handle);
  }
  return {hud,pause,results,archive,detail,unknown};
}

async function run(browser,tag,url,fixture,size,options={}) {
  const {page,errors}=await open(browser,url,size,options.reduce,job==="perf");
  try {
    let reward=null,legal=null;
    if(fixture.award) reward=await award(page,fixture.award,tag,options.film&&job==="film");
    if(fixture.endless){
      await page.evaluate(()=>SurvivorQA.evGate());
      await page.locator("#r5Continue").click();
      await mode(page,"play");await ready(page);
      if(fixture.card){
        legal=await page.evaluate(id=>SurvivorQA.evSelectUpgrade(id),fixture.card);
        await page.locator("#upgradeList [data-pick='0']").click();
        await mode(page,"play");await ready(page);
      }
    }
    if(job==="ui") {
      const ui=await interfaceCheck(page,tag,size[0]);
      assert.deepEqual(errors,[]);
      return {tag,size,reward,ui};
    }
    if(job==="perf") {
      await page.evaluate(fixture=>{
        SurvivorQA.evStage(fixture);window.evFreeze=false;
      },fixture);
      await page.waitForTimeout(1000);
      await page.evaluate(()=>{window.evFrames=[];});
      await page.waitForTimeout(5200);
      const samples=await page.evaluate(()=>window.evFrames);
      const p95=arr=>arr.sort((a,b)=>a-b)[Math.floor((arr.length-1)*.95)];
      assert(samples.length>150);
      assert.deepEqual(errors,[]);
      return {tag,samples,frameP95:p95(samples.map(row=>row[0])),paintP95:p95(samples.map(row=>row[1])),
        long:[50,100,250].map(limit=>samples.filter(row=>row[0]>limit).length)};
    }
    const result=await collect(page,fixture,tag,options.film,options.count,options.move);
    if(fixture.card) assert.equal(result.context.tune[fixture.card],1);
    if(job==="probe") await page.screenshot({path:path.join(out,`${tag}-${fixture.id}${options.reduce?"-reduce":""}.png`)});
    assert.deepEqual(errors,[]);
    return {tag,reward,legal,...result};
  }finally{await page.close();}
}

async function main() {
  const browser=engine==="webkit"?await webkit.launch():
    await chromium.launch(engine==="edge"?{executablePath:process.env.EV_EDGE}:{channel:"chrome"});
  await fs.mkdir(out,{recursive:true});
  const evidence={job,engine,version:browser.version(),seed,rows:[]};
  const write=()=>fs.writeFile(path.join(out,`ev05-${job}-${engine}.json`),JSON.stringify(evidence,null,2)+"\n");
  try {
    if(job==="ui"){
      for(const [tag,url] of builds) for(const size of engine==="chrome"?layouts:[layouts[0]])
        evidence.rows.push(await run(browser,tag,url,normal,size));
    } else if(job==="perf"){
      for(const [tag,url] of [...builds,builds[0]]) evidence.rows.push(await run(browser,tag,url,{...normal,dense:true},layouts[2]));
    } else if(job==="growth") {
      assert.equal(builds.length,1);
      for(const fixture of configs){
        const [tag,url]=builds[0];
        const result=await run(browser,tag,url,fixture,layouts[2],{film:featured.has(fixture.id),count:240});
        console.log(fixture.id,result.stats.count,result.stats.contacts,result.stats.damage,result.context.xpPull);
        const {checkpoints,...compact}=result;
        evidence.rows.push({id:fixture.id,...compact});
        await write();
      }
    } else {
      const cases=job==="film"?[[{...normal,dense:false},false]]:
        [[normal,false],[normal,true],[configs[0],false],[configs[4],false],[configs[8],false]];
      for(const [fixture,reduce] of cases) {
        const rows=[];
        for(const [tag,url] of builds) rows.push(await run(browser,tag,url,fixture,layouts[2],
          {film:job==="film",count:job==="film"?264:96,move:job==="film",reduce}));
        for(const other of rows.slice(1)){
          for(const key of ["end","events","checkpoints","context","stats"]) assert.deepEqual(other[key],rows[0][key],key);
          assert.deepEqual(other.reward?.receipt,rows[0].reward?.receipt);
        }
        evidence.rows.push({fixture:fixture.id,reduce,identicalBuilds:rows.length,
          builds:rows.map(({tag,reward,visuals})=>({tag,reward,visuals})),
          context:rows[0].context,stats:rows[0].stats,events:rows[0].events,end:rows[0].end});
      }
    }
    await write();
  }finally{await browser.close();}
}

main().catch(error=>{console.error(error);process.exitCode=1;});
