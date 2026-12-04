/* Package-only testing. QA methods below are injected into Playwright responses, never the build. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [old,a,b,output,job="capture",channel="chrome"]=process.argv.slice(2);
const addresses={old,a,b};
const batch=["missile","blade","shield"];
const approved=["cannon","drone","arc"];
const matrices=[[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const clear=page=>page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
const mode=(page,name)=>page.waitForFunction(name=>SurvivorDemo.state()?.mode===name,name);
const click=(page,selector)=>page.locator(selector).click();

async function open(browser,tag,{viewport={width:1280,height:720},fixture=true,record=false,telemetry=false,seed=479}={}) {
  const touch=viewport.width===390;
  const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:touch,isMobile:touch,
    ...(record?{recordVideo:{dir:path.join(output,"raw"),size:viewport}}:{})});
  await context.addInitScript(seed=>{
    const fill=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=out=>{
      if (out instanceof Uint32Array && out.length===1) {out[0]=seed;return out;}
      return fill(out);
    };
  },seed);
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400 && new URL(response.url()).origin===new URL(addresses[tag]).origin)
      errors.push(response.status()+" "+response.url());
  });
  if(fixture) await page.route("**/src/game.js",async route=>{
    const response=await route.fetch(),original=await response.text();
    let code=original.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.batchHold) update(dt);')
      .replace("      start: reset,",`      start: reset,
      paint() {updateHud(true);render();},
      prep(key) {
        g.time=94;g.enemy=[];g.shots=[];g.enemyShots=[];g.salvos=[];g.arcs=[];
        g.bursts=[];g.rings=[];g.particles=[];g.texts=[];
        g.spawnTime=1000;g.aim=-.31;g.p.hp=g.p.maxhp;g.p.inv=0;
        g.active=key==="six"||key==="dense"?{cannon:2,drone:2,arc:2,missile:2,blade:2,shield:2}:
          key==="cards"?{missile:1,blade:1,shield:1}:{[key]:1};
        g.passive={};g.evolved={};g.fused={};g.keys={};
        g.p.shield=0;g.p.shieldCooldown=0;
        g.attackClock={cannon:.52,drone:.72,arc:.64,missile:.64};
        g.launchWeapon=["missile","blade"].includes(key)?key:"cannon";
        $("toast").classList.remove("visible");
        if (key==="cards") {
          g.presented=["missile","blade","shield"].map(id=>availableUpgrades().find(option=>option.id===id));
          if (g.presented.some(option=>!option)) throw Error("Illegal batch option");
          setMode("upgrade");renderUpgrades(true);
        } else {updateHud(true);render();}
      },
      batchTargets(key) {
        const p=g.p;
        const radius=bladeRadius();
        const coords=key==="dense"?Array.from({length:38},(_,i)=>{
          const angle=i*Math.PI*2/38,r=110+(i%4)*22; return [Math.cos(angle)*r,Math.sin(angle)*r];
        }):key==="blade"?Array.from({length:3},(_,i)=>{
          const theta=(g.time+.19)*2.7+i*Math.PI*2/3;return [Math.cos(theta)*radius,Math.sin(theta)*radius];
        }):[[120,-44],[165,31],[201,-88],[-135,70],[101,102],[220,-4]];
        for(const [x,y] of coords){
          const enemy=spawnEnemy("skimmer");
          if (!enemy) break;
          Object.assign(enemy,{x:p.x+x,y:p.y+y,hp:1000,maxhp:1000,speed:0,fire:999});
        }
      },
      batchHit() {g.p.inv=0;damageShip(16);},
      batchState() {return {time:g.time,hull:g.p.hp,shield:g.p.shield,cooldown:g.p.shieldCooldown,
        damage:{...g.metrics.damage},velocity:g.shots.map(shot=>[shot.kind,shot.x,shot.y,shot.vx,shot.vy]),
        blocked:g.metrics.shieldsBlocked};},`);
    if (telemetry) code=code.replace("    render();\n    raf = requestAnimationFrame(loop);",`
    const startDraw=performance.now();
    render();
    if (window.batchPerf) window.batchPerf.push([elapsed*1000,performance.now()-startDraw,g.enemy.length]);
    raf = requestAnimationFrame(loop);`);
    assert.notEqual(code,original);
    await route.fulfill({response,body:code});
  });
  await page.goto(addresses[tag]+"?lang=en");await clear(page);
  if (fixture) await page.evaluate(()=>window.batchHold=true);
  return {page,context,errors};
}

async function snap(page,file) {
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img=>img.getClientRects().length).map(img=>img.decode()));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  await page.screenshot({path:path.join(output,file+".png")});
}
async function begin(page) {await click(page,"#startBtn");await mode(page,"play");await clear(page);}
async function state(page) {return page.evaluate(()=>SurvivorQA.batchState());}

async function stills(browser,tag,key) {
  const {page,context,errors}=await open(browser,tag);
  try {
    await begin(page);
    await page.evaluate(key=>{const q=SurvivorQA;q.prep(key);q.step(.025);q.paint();},key);
    await snap(page,`${tag}-${key}-idle`);
    if (key==="shield") {
      await page.evaluate(()=>{const q=SurvivorQA;q.batchHit();q.step(.065);q.paint();});
      await snap(page,`${tag}-${key}-action`);
      const blocked=await state(page);
      assert.equal(blocked.shield,0);assert.equal(blocked.blocked,1);assert.equal(blocked.hull,100);
      await page.evaluate(()=>{const q=SurvivorQA;q.step(q.state().p.shieldCooldown+.04);q.paint();});
      const restored=await state(page);assert.equal(restored.shield,1);
      await snap(page,`${tag}-${key}-result`);
      assert.deepEqual(errors,[]);
      return {blocked,restored};
    }
    await page.evaluate(key=>{
      const q=SurvivorQA;q.batchTargets(key);q.step(key==="missile"?.83:key==="blade"?.25:.9);q.paint();
    },key);
    await snap(page,`${tag}-${key}-action`);
    const active=await state(page);
    if(key==="missile") {
      assert(active.velocity.some(row=>row[0]==="missile"));
      await page.evaluate(()=>{const q=SurvivorQA;q.step(.27);q.paint();});
      await snap(page,`${tag}-${key}-result`);
    }
    const end=await state(page);
    if (key==="blade" || key==="missile") assert(end.damage[key]>0,key+" did not connect");
    if (key==="six") {
      await page.evaluate(()=>{const q=SurvivorQA;q.prep("dense");q.batchTargets("dense");q.step(.9);q.paint();});
      await snap(page,`${tag}-six-dense`);
    }
    assert.deepEqual(errors,[]);
    return {active,end};
  }finally{await context.close();}
}

async function film(browser,tag,key) {
  const {page,context,errors}=await open(browser,tag,{record:true});
  try{
    await begin(page);
    await page.evaluate(key=>{SurvivorQA.prep(key);window.batchHold=false;},key);
    await page.waitForTimeout(1200);
    if(key==="shield") {
      await page.evaluate(()=>SurvivorQA.batchHit());
      await page.waitForTimeout(11300);
    } else {
      await page.evaluate(key=>SurvivorQA.batchTargets(key),key);
      await page.waitForTimeout(4700);
    }
    assert.deepEqual(errors,[]);
    const result=await state(page);
    if (key==="shield") {assert.equal(result.blocked,1);assert.equal(result.shield,1);}
    else assert(result.damage[key]>0);
    return result;
  }finally{
    const video=page.video();
    await context.close();
    await video.saveAs(path.join(output,`${tag}-${key}.webm`));
  }
}

async function icon(page,scope,id,variant,grid) {
  const prefix=variant==="old"?"rc3":"rc32";
  const element=page.locator(scope+` img[src*="/${prefix}/${id}-"]:visible`).first();
  await element.waitFor();
  const record=await element.evaluate(async img=>{
    await img.decode();
    return {src:new URL(img.currentSrc).pathname,size:img.naturalWidth,mode:getComputedStyle(img).imageRendering};
  });
  if (variant!=="old") assert.deepEqual(record,{src:`/assets/rc32/${id}-${grid}.png`,size:grid,mode:"pixelated"});
  return record;
}
async function ui(browser,tag,viewport) {
  const {page,context,errors}=await open(browser,tag,{viewport});
  const report={tag,viewport,icons:{}};
  const evidence=section=>job==="ui-review"?snap(page,tag+"-"+section):undefined;
  try{
    const size=viewport.width;
    await click(page,"#dockBtn");await click(page,"#chooseLaunchBtn");
    for(const id of ["missile","blade"]) {
      await click(page,`[data-launch-weapon="${id}"]`);
      report.icons[id+"Launch"]=await icon(page,"#launchPortrait",id,tag,96);
      await evidence("launch-"+id);
    }
    assert.equal(await page.locator('[data-launch-weapon="shield"]').count(),0);
    await click(page,"#closeLaunchBtn");await click(page,"#closeDockBtn");await begin(page);
    await page.evaluate(()=>SurvivorQA.prep("cards"));
    await mode(page,"upgrade");await clear(page);
    const grid=size>=1920?128:size>=1280?96:64;
    report.icons.cards=await Promise.all(batch.map(id=>icon(page,"#upgradeList .ico",id,tag,grid)));
    assert.equal(await page.locator('#upgradeList .rc3-unknown img,#upgradeList .rc3-unknown [title]').count(),0);
    if (channel==="chrome" && [821,1280].includes(size)) await snap(page,`${tag}-cards-${size}`);
    await evidence("cards");
    await click(page,'#upgradeList [data-pick="0"]');await mode(page,"play");await clear(page);
    report.icons.hud=await Promise.all(batch.map(id=>icon(page,"#loadout",id,tag,16)));
    await evidence("hud");
    if (size===390) await page.locator("#pauseBtn").tap(); else await click(page,"#pauseBtn");
    await mode(page,"pause");await clear(page);
    report.icons.pause=await Promise.all(batch.map(id=>icon(page,"#rc3PauseActive",id,tag,32)));
    await evidence("pause");
    await click(page,"#resumeBtn");await mode(page,"play");await clear(page);
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();g.passive={cooler:2,magnet:2,armor:2};q.paint();
    });
    await click(page,"#pauseBtn");await mode(page,"pause");await clear(page);
    report.icons.recipes=[];
    for (const id of batch) {
      await page.locator("#rc3PauseActive button").filter({has:page.locator(`img[src*="/${id}-"]`)}).click();
      report.icons.recipes.push(await icon(page,'#rc3PauseDetail [data-state="resonance"]',id,tag,24));
      await evidence("recipe-"+id);
    }
    await click(page,"#leaveBtn");await mode(page,"results");await clear(page);
    report.icons.results=await Promise.all(batch.map(id=>icon(page,"#resultBuild",id,tag,24)));
    await evidence("results");
    await click(page,"#r3ResultArchive");
    assert.equal(await page.locator("#r3Archive .rc3-unknown img").count(),0);
    await click(page,'[data-pane="rc3ArchiveArms"]');
    report.icons.collection=await Promise.all(batch.map(id=>icon(page,"#rc3ArchiveArms",id,tag,32)));
    await evidence("collection");
    report.icons.details=[];
    for(const id of batch) {
      await page.locator("#rc3ArchiveArms button").filter({has:page.locator(`img[src*="/${id}-"]`)}).click();
      report.icons.details.push(await icon(page,"#rc31ArchiveDetail",id,tag,96));
      await evidence("detail-"+id);
      if(tag!=="old"&&size===821) {
        const video=page.locator(`#rc31ArchiveDetail video[src$="starter-${id}.mp4"]`);
        await video.locator("xpath=../summary").click();
        await video.evaluate(node=>node.play());
        await page.waitForFunction(()=>document.querySelector("#rc31ArchiveDetail video")?.currentTime>.1);
        assert.equal(await video.evaluate(node=>node.videoWidth),640);
      }
    }
    await click(page,"#r3ArchiveClose");
    await click(page,"#retryBtn");await mode(page,"play");await clear(page);
    assert.deepEqual(errors,[]);
    return report;
  }finally{await context.close();}
}

async function oldSave(browser) {
  const {page,context,errors}=await open(browser,"old",{fixture:false,viewport:{width:907,height:510}});
  try{
    await begin(page);await mode(page,"upgrade");await clear(page);
    const pending=await page.evaluate(()=>({id:SurvivorDemo.store().active.id,options:SurvivorDemo.state().presented,
      rerolls:SurvivorDemo.state().rerollsRemaining}));
    await page.route("**/*",async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==new URL(old).origin)return route.continue();
      await route.fulfill({response:await route.fetch({url:new URL(url.pathname+url.search,a).href})});
    });
    await page.reload();await clear(page);await click(page,"#continueBtn");await mode(page,"upgrade");await clear(page);
    assert.deepEqual(await page.evaluate(()=>({id:SurvivorDemo.store().active.id,options:SurvivorDemo.state().presented,
      rerolls:SurvivorDemo.state().rerollsRemaining})),pending);
    await click(page,"#rerollBtn");await clear(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.state().rerollsRemaining),pending.rerolls-1);
    await evidence("cards");
    await click(page,'#upgradeList [data-pick="0"]');await mode(page,"play");await clear(page);
    await click(page,"#pauseBtn");await mode(page,"pause");await clear(page);
    await click(page,"#leaveBtn");await mode(page,"results");await clear(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.store().lastResult.id),pending.id);
    assert.deepEqual(errors,[]);
    return {id:pending.id,migrated:true,refreshed:true,settled:true};
  }finally{await context.close();}
}

async function model(browser,tag) {
  const {page,context,errors}=await open(browser,tag);
  try {
    const result=await page.evaluate(()=>{
      const q=SurvivorQA,rows=[];
      for(const seed of [413,701,1079]) for(const key of ["missile","blade","shield","six","evolved","fusion"]){
        const g=q.startModel(seed);q.prep(["evolved","fusion"].includes(key)?"six":key);
        if(key==="evolved") {
          g.active={missile:5,blade:5,shield:5};
          g.evolved={missile:"meteorbarrage",blade:"spiralsaw",shield:"reactiveaegis"};
        }
        if(key==="fusion") {g.active={};g.fused={blastwheel:true,ionbastion:true};}
        q.batchTargets(key);
        if (g.active.shield||g.fused.ionbastion) {q.step(.1);q.batchHit();}
        const end=g.time+13;
        while(g.time<end&&["play","upgrade"].includes(g.mode)){
          if(g.mode==="upgrade") q.select(0);else q.step(.25);
        }
        const snapshot=q.snapshot();
        delete snapshot.game.r5.conditions.date;
        rows.push({seed,key,snapshot,state:q.batchState(),orbits:q.orbits()});
      }
      return rows;
    });
    assert.deepEqual(errors,[]);
    return result;
  }finally{await context.close();}
}

async function live(browser,tag) {
  const seed=Number(process.env.RC324_SEED||479);
  const {page,context,errors}=await open(browser,tag,{fixture:false,seed});
  try {
    await begin(page);const picks=[];
    for (let i=0;i<11;i++) {
      const phase=await page.waitForFunction(()=>["upgrade","results"].includes(SurvivorDemo.state()?.mode),null,{timeout:45000});
      await phase.dispose();
      let current=await page.evaluate(()=>SurvivorDemo.state());
      if(current.mode==="results")break;
      const choose=g=>g.presented.findIndex(card=>card.kind==="active"&&batch.includes(card.id)&&!g.active[card.id]);
      let index=choose(current);
      if(index<0&&current.rerollsRemaining>0) {
        await click(page,"#rerollBtn");await clear(page);
        current=await page.evaluate(()=>SurvivorDemo.state());index=choose(current);
      }
      await click(page,`#upgradeList [data-pick="${Math.max(index,0)}"]`);
      await mode(page,"play");await clear(page);
      current=await page.evaluate(()=>SurvivorDemo.state());
      picks.push({time:current.time,active:current.active});
      if (batch.some(id=>current.active[id])) await snap(page,`${tag}-ordinary-fight`);
      if(batch.every(id=>current.active[id])) break;
    }
    let g=await page.evaluate(()=>SurvivorDemo.state());
    if(g.mode==="play") {
      await snap(page,`${tag}-ordinary-fight`);
      await click(page,"#pauseBtn");await mode(page,"pause");await clear(page);
      await click(page,"#leaveBtn");await mode(page,"results");await clear(page);
    }
    assert.deepEqual(errors,[]);
    await snap(page,`${tag}-ordinary`);
    return {tag,seed,picks,active:g.active,seconds:g.time,settled:await page.evaluate(()=>Boolean(SurvivorDemo.store().lastResult))};
  }finally{await context.close();}
}

async function perf(browser,tag) {
  const {page,context,errors}=await open(browser,tag,{telemetry:true});
  try {
    await begin(page);await page.evaluate(()=>{
      const q=SurvivorQA;q.prep("dense");q.batchTargets("dense");window.batchHold=false;
    });
    await page.waitForTimeout(1400);
    await page.evaluate(()=>window.batchPerf=[]);
    await page.waitForTimeout(5800);
    const samples=await page.evaluate(()=>window.batchPerf);
    assert.deepEqual(errors,[]);
    function percentile(series,p){return [...series].sort((a,b)=>a-b)[Math.floor((series.length-1)*p)];}
    const frames=samples.map(row=>row[0]),renders=samples.map(row=>row[1]);
    return {tag,count:samples.length,fps:frames.length*1000/frames.reduce((a,b)=>a+b,0),
      frameP95:percentile(frames,.95),renderP95:percentile(renders,.95),
      long:[50,100,250].map(v=>frames.filter(n=>n>v).length),
      enemies:[Math.min(...samples.map(row=>row[2])),Math.max(...samples.map(row=>row[2]))],samples};
  }finally{await context.close();}
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await (channel==="webkit"?webkit:chromium).launch(channel==="chrome"?{channel:"chrome"}:
    channel==="edge"?{executablePath:process.env.RC324_EDGE}:{});
  let result={job,channel,engine:browser.version()};
  try{
    if(job==="film") {
      result.films=Object.fromEntries(await Promise.all(batch.map(async key=>{
        const tag=process.env.RC324_VARIANT||"a";
        return [key,await film(browser,tag,key)];
      })));
    } else if(job==="capture") {
      result.scenes={};
      for (const tag of ["old","a","b"]) for(const key of [...batch,"six"]) {
        console.log(tag,key);
        result.scenes[tag+"-"+key]=await stills(browser,tag,key);
      }
    } else if(job==="ui") {
      result.layouts=[];
      for (const tag of channel==="chrome"?["a","b"]:["a"])
        for (const [width,height] of channel==="chrome"?matrices:[matrices[0]]) {
          console.log(tag,width,height);
          result.layouts.push(await ui(browser,tag,{width,height}));
        }
      if(channel==="chrome") result.oldSave=await oldSave(browser);
    } else if(job==="ui-review") {
      result.layouts=[];
      for (const tag of ["old","a","b"]) result.layouts.push(await ui(browser,tag,{width:1280,height:720}));
    } else if(job==="parity") {
      const original=await model(browser,"old");
      for (const tag of ["a","b"]) assert.deepEqual(await model(browser,tag),original);
      result.identical=original.map(({seed,key,state})=>({seed,key,state}));
    } else if(job==="natural") result.play=await live(browser,process.env.RC324_VARIANT||"a");
    else if(job==="perf") {
      result.samples=[];
      for (const tag of ["old","a","b","old"]) result.samples.push(await perf(browser,tag));
    } else throw Error("Unknown job "+job);
    const suffix=["film","natural"].includes(job)?"-"+(process.env.RC324_VARIANT||"a"):"";
    await fs.writeFile(path.join(output,`${job}-${channel}${suffix}.json`),JSON.stringify(result,null,2)+"\n");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
