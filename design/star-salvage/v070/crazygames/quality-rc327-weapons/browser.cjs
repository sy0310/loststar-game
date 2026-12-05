/* Instrument only the browser responses in QA; fixed packages never expose these methods. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {chromium,webkit} = require("@playwright/test");
const [old,a,b,output,job="capture",engine="chrome"] = process.argv.slice(2);
const addresses = {old,a,b};
const builds = Object.keys(addresses).filter(tag=>addresses[tag]);
const candidates = builds.slice(1);
const repairDamage = Number(process.env.RC327_REPAIR_DAMAGE || 10);
const ids = ["prism","gravity","repairpod"];
const starters = ids.slice(0,2);
const sizes = [[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const ready = page => page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
const mode = (page,name) => page.waitForFunction(value=>SurvivorDemo.state()?.mode===value,name);
const press = (page, selector) => page.locator(selector).click();
const still = (page,file) => page.screenshot({path:path.join(output,file+".png")});

async function open(browser,tag,{size=[1280,720],fixture=true,seed=601,measure=false}={}) {
  const [width,height] = size;
  const context = await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<500,isMobile:width<500});
  await context.addInitScript(seed=>{
    const fill=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=list=>{
      if (list instanceof Uint32Array && list.length===1) {list[0]=seed;return list;}
      return fill(list);
    };
  },seed);
  const page = await context.newPage(), errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",res=>{
    if (res.status()>=400 && new URL(res.url()).origin===new URL(addresses[tag]).origin) errors.push(res.status()+" "+res.url());
  });
  if (fixture) await page.route("**/src/game.js",async route=>{
    const res=await route.fetch(),original=await res.text();
    let body=original.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.batchHold) update(dt);')
      .replace("      start: reset,",`      start: reset,
      setUpThird(key) {
        g.time=94;g.enemy=[];g.shots=[];g.enemyShots=[];g.wells=[];g.salvos=[];g.arcs=[];
        g.bursts=[];g.rings=[];g.particles=[];g.texts=[];g.beams=[];g.spawnTime=1000;
        g.p.hp=g.p.maxhp;g.p.inv=0;g.p.shield=0;g.p.shieldCooldown=0;
        g.active=key==="mix1"||key==="dense"?{cannon:2,drone:2,arc:2,prism:2,gravity:2,repairpod:2}:
          key==="mix2"?{missile:2,blade:2,shield:2,prism:2,gravity:2,repairpod:2}:
          key==="cards"?{prism:1,gravity:1,repairpod:1}:
          key==="approved"?{cannon:2,drone:2,arc:2,missile:2,blade:2,shield:2}:{[key]:1};
        g.passive={};g.evolved={};g.fused={};g.keys={};g.launchWeapon=["prism","gravity"].includes(key)?key:"cannon";
        g.attackClock={prism:.45,gravity:.55,cannon:.22,arc:.36,missile:.3,drone:.35};
        $("toast").classList.remove("visible");
        if (key==="cards") {
          g.presented=["prism","gravity","repairpod"].map(id=>availableUpgrades().find(card=>card.id===id));
          if(g.presented.some(option=>!option)) throw Error("Illegal third batch card");
          setMode("upgrade");renderUpgrades(true);
        }
        updateHud(true);
        render();
      },
      targetsThird(key) {
        const p=g.p;
        const sites=key==="dense"?Array.from({length:38},(_,i)=>{
          const angle=i*Math.PI*2/38,r=98+(i%4)*24;return [Math.cos(angle)*r,Math.sin(angle)*r];
        }):[[143,-30],[162,18],[199,-44],[226,47],[116,82],[-161,-24],[-159,110],[-188,15]];
        for(const [dx,dy] of sites) {
          const enemy=spawnEnemy("skimmer");
          if(enemy) Object.assign(enemy,{x:p.x+dx,y:p.y+dy,hp:1000,maxhp:1000,speed:0,fire:999});
        }
      },
      thirdState() {return {time:g.time,hp:g.p.hp,repaired:g.metrics.repaired||0,damage:{...g.metrics.damage},fired:{...g.metrics.shots},
        active:g.active,wells:g.wells.map(row=>[row.x,row.y,row.radius,row.t,row.clock]),shots:g.shots.map(row=>[row.source,row.x,row.y,row.vx,row.vy]),
        targets:g.enemy.map(enemy=>[enemy.x,enemy.y,enemy.hp])};},
      paintThird() {updateHud(true);render();},`);
    if(measure) body=body.replace("    render();\n    raf = requestAnimationFrame(loop);",`
    const paintBegan=performance.now();
    render();
    if(window.rc327Frames) window.rc327Frames.push([elapsed*1000,performance.now()-paintBegan,g.enemy.length]);
    raf = requestAnimationFrame(loop);`);
    assert(body!==original&&body.includes("window.batchHold")&&body.includes("setUpThird(key)"));
    await route.fulfill({response:res,body});
  });
  await page.goto(addresses[tag]+"?lang=en");
  await ready(page);
  if(fixture) await page.evaluate(()=>window.batchHold=true);
  return {page,context,errors};
}
async function begin(page){
  await press(page,"#startBtn");await mode(page,"play");await ready(page);
}

async function capture(browser,tag,key,film) {
  const {page,context,errors}=await open(browser,tag);
  try {
    await begin(page);
    const directory=path.join(output,tag+"-"+key);
    if(film) {
      await fs.mkdir(directory,{recursive:true});
      await page.exposeFunction("writeThirdFrame",(frame,b64)=>fs.writeFile(
        path.join(directory,String(frame).padStart(4,"0")+".png"),Buffer.from(b64,"base64")));
    }
    await page.evaluate(key=>SurvivorQA.setUpThird(key),key);
    await still(page,tag+"-"+key+"-idle");
    const result=await page.evaluate(async ({key,film,repairDamage})=>{
      const q=SurvivorQA;
      if(key!=="repairpod") q.targetsThird(key);
      const source=document.querySelector("#game");
      const width=key==="repairpod"?220:420,height=key==="repairpod"?160:key==="gravity"?288:250;
      const canvas=Object.assign(document.createElement("canvas"),{width,height});
      const cx=canvas.getContext("2d");
      const left=Math.round(source.width/2)-(key==="repairpod"?110:80);
      const top=Math.round(source.height*.51)-Math.floor(height/2)+(key==="gravity"?55:0);
      cx.imageSmoothingEnabled=false;
      const evidence={firstShot:null,firstWell:null,beforeDamage:null,afterDamage:null,peakRepair:null};
      const frames=film?192:key==="shield"?19:38;
      const sequence=[];
      let previous=q.thirdState();
      let pull=null;
      for(let frame=0;frame<frames;frame++) {
        if(frame===16&&["repairpod","mix1","mix2","shield"].includes(key)) {
          evidence.beforeDamage=q.thirdState().hp;
          q.forceDamage(key==="repairpod"?repairDamage:10);
          evidence.afterDamage=q.thirdState().hp;
        }
        q.step(1/24);
        const s=q.thirdState();
        if(!evidence.firstShot && s.shots.some(shot=>shot[0]==="prism")) evidence.firstShot=s.shots.find(shot=>shot[0]==="prism");
        if(!evidence.firstWell && s.wells.length) evidence.firstWell=s.wells[0];
        if(s.repaired>0) evidence.peakRepair=s.repaired;
        if (key==="prism" && (s.fired.prism!==previous.fired.prism || s.damage.prism!==previous.damage.prism))
          sequence.push({frame,fired:s.fired.prism||0,damage:s.damage.prism||0});
        if (key==="gravity" && s.wells.length) {
          const well=s.wells[0];
          const distances=s.targets.map(([x,y])=>Math.hypot(x-well[0],y-well[1]));
          if (!pull) {
            const index=distances.findIndex(distance=>distance>1&&distance<well[2]);
            if(index>=0) pull={index,start:distances[index],closest:distances[index]};
          }
          const distance=pull?distances[pull.index]:null;
          if(pull) pull.closest=Math.min(pull.closest,distance);
          if (well[4]===.3 || s.damage.gravity!==previous.damage.gravity)
            sequence.push({frame,damage:s.damage.gravity||0,clock:well[4],distance});
        }
        if (key==="repairpod" && (s.repaired!==previous.repaired || s.hp!==previous.hp))
          sequence.push({frame,hp:s.hp,repaired:s.repaired});
        previous=s;
        if(film) {
          q.paintThird();
          cx.drawImage(source,left,top,width,height,0,0,width,height);
          await writeThirdFrame(frame,canvas.toDataURL("image/png").split(",")[1]);
        }
      }
      return {events:evidence,after:q.thirdState(),sequence,pull};
    },{key,film,repairDamage});
    if(key==="prism") assert(result.events.firstShot && result.after.damage.prism>0);
    if(key==="gravity") assert(result.events.firstWell && result.after.damage.gravity>0);
    if(key==="repairpod") assert(result.events.beforeDamage>result.events.afterDamage && result.after.repaired>0);
    await page.evaluate(()=>SurvivorQA.paintThird());
    await still(page,tag+"-"+key+"-action");
    assert.deepEqual(errors,[]);
    return result;
  } finally {await context.close();}
}

async function model(browser,tag) {
  const {page,context,errors}=await open(browser,tag);
  try {
    const rows=await page.evaluate(()=>{
      const q=SurvivorQA, out=[];
      for(const seed of [413,701,1079]) for(const key of ["prism","gravity","repairpod","mix1","mix2","evolved","fusion"]) {
        const g=q.startModel(seed);
        q.setUpThird(["evolved","fusion"].includes(key)?"mix1":key);
        if(key==="evolved") {g.active={prism:5,gravity:5}; g.evolved={prism:"kaleidoscope",gravity:"collapse"};}
        if(key==="fusion") {g.active={};g.fused={eventhorizon:true};}
        q.targetsThird(key);
        q.forceDamage(10);
        for(let tick=0;tick<32;tick++) {
          if(g.mode==="upgrade") q.select(0);
          else q.step(.25);
        }
        const snap=q.snapshot();
        delete snap.game.r5.conditions.date;
        out.push({seed,key,snap,live:q.thirdState(),orbits:q.orbits()});
      }
      return out;
    });
    assert.deepEqual(errors,[]);
    return rows;
  } finally {await context.close();}
}

async function icon(page,scope,id,size) {
  const node=page.locator(scope+` img[src$="/rc32/${id}-${size}.png"]:visible`).first();
  await node.waitFor({timeout:6000});
  return node.evaluate(async (image,size)=>{
    await image.decode();
    if(image.naturalWidth!==size||getComputedStyle(image).imageRendering!=="pixelated") throw Error(image.currentSrc);
    return new URL(image.currentSrc).pathname;
  },size);
}
async function preview(page,scope,id) {
  const video=page.locator(scope+` video[src$="starter-${id}.mp4"]`);
  await video.locator("xpath=../summary").click();
  await video.evaluate(element=>element.play());
  const handle=await video.elementHandle();
  await page.waitForFunction(element=>element.currentTime>.1&&element.videoWidth===640,handle);
}
async function ui(browser,tag,size) {
  const {page,context,errors}=await open(browser,tag,{size});
  try {
    const [width]=size;
    const record={tag,size,entries:{}};
    await press(page,"#dockBtn");await press(page,"#chooseLaunchBtn");
    for(const id of starters) {
      await press(page,`[data-launch-weapon="${id}"]`);
      await icon(page,"#launchPortrait",id,96);
      if(width===821) await preview(page,"#launchRoute",id);
    }
    assert.equal(await page.locator('[data-launch-weapon="repairpod"]').count(),0);
    record.entries.launch=starters;
    await press(page,"#closeLaunchBtn");await press(page,"#closeDockBtn");await begin(page);
    await page.evaluate(()=>SurvivorQA.setUpThird("cards"));await mode(page,"upgrade");await ready(page);
    const grid=width>=1920?128:width>=1280?96:64;
    record.entries.cards=await Promise.all(ids.map(id=>icon(page,"#upgradeList .ico",id,grid)));
    assert.equal(await page.locator("#upgradeList .rc3-unknown img").count(),0);
    if(width===1280) await still(page,tag+"-cards");
    await press(page,'#upgradeList [data-pick="0"]');await mode(page,"play");await ready(page);
    record.entries.hud=await Promise.all(ids.map(id=>icon(page,"#loadout",id,16)));
    if(width<500) await page.locator("#pauseBtn").tap(); else await press(page,"#pauseBtn");
    await mode(page,"pause");await ready(page);
    record.entries.pause=await Promise.all(ids.map(id=>icon(page,"#rc3PauseActive",id,32)));
    await press(page,"#resumeBtn");await mode(page,"play");await ready(page);
    await page.evaluate(()=>{SurvivorQA.state().passive={refraction:2,singularity:2};SurvivorQA.paintThird();});
    await press(page,"#pauseBtn");await mode(page,"pause");await ready(page);
    record.entries.recipe=[];
    for(const id of starters) {
      await page.locator("#rc3PauseActive button").filter({has:page.locator(`img[src*="/${id}-"]`)}).click();
      record.entries.recipe.push(await icon(page,'#rc3PauseDetail [data-state="resonance"]',id,24));
    }
    await press(page,"#leaveBtn");await mode(page,"results");await ready(page);
    record.entries.results=await Promise.all(ids.map(id=>icon(page,"#resultBuild",id,24)));
    await press(page,"#r3ResultArchive");await press(page,'[data-pane="rc3ArchiveArms"]');
    assert.equal(await page.locator("#r3Archive .rc3-unknown img").count(),0);
    record.entries.collection=await Promise.all(ids.map(id=>icon(page,"#rc3ArchiveArms",id,32)));
    record.entries.detail=[];
    for(const id of ids) {
      await page.locator("#rc3ArchiveArms button").filter({has:page.locator(`img[src*="/${id}-"]`)}).click();
      record.entries.detail.push(await icon(page,"#rc31ArchiveDetail",id,96));
      if(width===821) await preview(page,"#rc31ArchiveDetail",id);
    }
    await press(page,"#r3ArchiveClose");await press(page,"#retryBtn");await mode(page,"play");await ready(page);
    assert.deepEqual(errors,[]);
    return record;
  } finally {await context.close();}
}

async function oldSave(browser){
  const {page,context,errors}=await open(browser,"old",{fixture:false});
  const pending=page=>page.evaluate(()=>({id:SurvivorDemo.store().active.id,options:SurvivorDemo.state().presented,
    refresh:SurvivorDemo.state().rerollsRemaining}));
  try {
    await begin(page);await mode(page,"upgrade");await ready(page);
    const previous=await pending(page);
    await page.route("**/*",async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==new URL(old).origin) return route.continue();
      await route.fulfill({response:await route.fetch({url:new URL(url.pathname+url.search,a).href})});
    });
    await page.reload();await ready(page);await press(page,"#continueBtn");await mode(page,"upgrade");await ready(page);
    assert.deepEqual(await pending(page),previous);
    await press(page,"#rerollBtn");await ready(page);
    assert.equal((await pending(page)).refresh,previous.refresh-1);
    await press(page,'#upgradeList [data-pick="0"]');await mode(page,"play");
    await press(page,"#pauseBtn");await mode(page,"pause");await ready(page);
    await press(page,"#leaveBtn");await mode(page,"results");await ready(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().lastResult.id),previous.id);
    assert.deepEqual(errors,[]);
    return {runId:previous.id,options:true,refresh:true,settlement:true};
  } finally {await context.close();}
}

async function natural(browser,tag,seed) {
  const {page,context,errors}=await open(browser,tag,{fixture:false,seed});
  try {
    await begin(page);
    const picks=[];
    const choose=state=>state.presented.findIndex(card=>card.kind==="active"&&ids.includes(card.id)&&!state.active[card.id]);
    for(let turn=0;turn<9;turn++) {
      await page.waitForFunction(()=>["upgrade","results"].includes(SurvivorDemo.state()?.mode),null,{timeout:45000});
      await ready(page);
      let state=await page.evaluate(()=>SurvivorDemo.state());
      if(state.mode==="results") break;
      let index=choose(state);
      if(index<0&&state.rerollsRemaining>0) {
        await press(page,"#rerollBtn");await ready(page);
        state=await page.evaluate(()=>SurvivorDemo.state());index=choose(state);
      }
      await press(page,`#upgradeList [data-pick="${Math.max(0,index)}"]`);
      await mode(page,"play");await ready(page);
      const snapshot=await page.evaluate(()=>SurvivorDemo.state());
      picks.push({time:snapshot.time,active:snapshot.active});
      if(ids.some(id=>snapshot.active[id])) await still(page,tag+"-ordinary");
      if(ids.every(id=>snapshot.active[id])||(turn>=5&&ids.filter(id=>snapshot.active[id]).length>=2)) break;
    }
    const state=await page.evaluate(()=>SurvivorDemo.state());
    if(state.mode==="play") {
      await press(page,"#pauseBtn");await mode(page,"pause");await ready(page);
      await press(page,"#leaveBtn");await mode(page,"results");await ready(page);
    }
    await still(page,tag+"-ordinary-result");
    assert.deepEqual(errors,[]);
    return {seed,seconds:state.time,picks,active:state.active,settlement:!!await page.evaluate(()=>SurvivorDemo.store().lastResult)};
  } finally {await context.close();}
}

async function performance(browser,tag) {
  const {page,context,errors}=await open(browser,tag,{measure:true});
  try {
    await begin(page);
    await page.evaluate(()=>{const q=SurvivorQA;q.setUpThird("dense");q.targetsThird("dense");q.forceDamage(12);window.batchHold=false;});
    await page.waitForTimeout(1050);
    await page.evaluate(()=>window.rc327Frames=[]);
    await page.waitForTimeout(5200);
    const frames=await page.evaluate(()=>window.rc327Frames);
    assert(frames.length>150);
    assert.deepEqual(errors,[]);
    const percentile=values=>values.sort((u,v)=>u-v)[Math.floor((values.length-1)*.95)];
    return {tag,frames:frames.length,frameP95:percentile(frames.map(row=>row[0])),renderP95:percentile(frames.map(row=>row[1])),
      long:[50,100,250].map(limit=>frames.filter(row=>row[0]>limit).length),
      enemyCount:[Math.min(...frames.map(row=>row[2])),Math.max(...frames.map(row=>row[2]))],samples:frames};
  } finally {await context.close();}
}

async function main(){
  await fs.mkdir(output,{recursive:true});
  const browser=await (engine==="webkit"?webkit:chromium).launch(
    engine==="chrome"?{channel:"chrome"}:engine==="edge"?{executablePath:process.env.RC327_EDGE}:{});
  try {
    const report={job,engine,version:browser.version()};
    const tag=process.env.RC327_VARIANT||"a";
    if(job==="capture") {
      report.samples={};
      for(const which of builds) for(const id of [...ids,"mix1","mix2","dense","approved"]) {
        console.log(which,id);
        report.samples[which+"-"+id]=await capture(browser,which,id,ids.includes(id));
      }
    } else if(job==="locked") {
      report.samples={};
      for(const key of ["cannon","drone","arc","missile","blade","shield","approved"]) {
        const base=await capture(browser,"old",key,false);
        for(const which of candidates) assert.deepEqual(await capture(browser,which,key,false),base);
        report.samples[key]=base;
      }
    } else if(job==="parity") {
      const baseline=await model(browser,"old");
      for(const which of candidates) assert.deepEqual(await model(browser,which),baseline);
      report.identical=baseline.map(({seed,key,live})=>({seed,key,live}));
    } else if(job==="ui") {
      report.layouts=[];
      for(const which of engine==="chrome"?candidates:[tag]) for(const size of engine==="chrome"?sizes:[sizes[0]]) {
        report.layouts.push(await ui(browser,which,size));
      }
      if(engine==="chrome") report.oldSave=await oldSave(browser);
    } else if(job==="natural") report.play=await natural(browser,tag,Number(process.env.RC327_SEED||601));
    else if(job==="perf") {
      report.runs=[];
      for(const which of [...builds,"old"]) report.runs.push(await performance(browser,which));
    } else throw Error(job);
    const suffix=job==="natural"?"-"+tag:"";
    await fs.writeFile(path.join(output,job+"-"+engine+suffix+".json"),JSON.stringify(report,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
