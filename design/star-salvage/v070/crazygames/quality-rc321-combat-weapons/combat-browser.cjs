/* Fixture access and trace instrumentation exist only in these isolated browser contexts. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("@playwright/test");
const [rc31,rc32,candidate,output,job="capture"]=process.argv.slice(2);
const urls={rc31,rc32,rc321:candidate};
const stages=["cannon","drone","arc","mixed"];
const seeds=[413,701,1079];
const viewport={width:1280,height:720};
const wait=page=>page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
const mode=(page,wanted)=>page.waitForFunction(wanted=>SurvivorDemo.state()?.mode===wanted,wanted);
const click=(page,id)=>page.locator(id).click();

async function open(browser,tag,{record=false,fixture=true,trace=false,perf=false}={}) {
  const context=await browser.newContext({viewport,deviceScaleFactor:1,
    ...(record?{recordVideo:{dir:path.join(output,"recordings"),size:viewport}}:{})});
  await context.addInitScript(()=>{
    const original=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=typed=>{
      if (typed instanceof Uint32Array&&typed.length===1) {typed[0]=479;return typed;}
      return original(typed);
    };
  });
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{
    if(r.status()>=400 && new URL(r.url()).origin===new URL(urls[tag]).origin) errors.push(r.status()+" "+r.url());
  });
  if (fixture) {
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      const raw=await response.text();
      let code=raw.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.combatHold) update(dt);')
        .replace("      start: reset,",`      start: reset,
        paint: () => { updateHud(true); render(); },
        clock: () => g.time,
        point: toScreen,
        prepare(name) {
          g.time=94;
          g.enemy=[];g.shots=[];g.enemyShots=[];g.arcs=[];g.particles=[];g.bursts=[];g.texts=[];
          g.spawnTime=1000;g.aim=-.32;g.p.hp=g.p.maxhp;
          g.active=name==="mixed"||name==="dense"?{cannon:2,drone:3,arc:3}:
            {[name]:name==="arc"?3:1};
          g.passive=g.active.arc ? {capacitor:1} : {};
          g.attackClock={cannon:.65,drone:.75,arc:.85};
          g.evolved={};g.fused={};g.keys={};
          $("toast").classList.remove("visible");
          updateHud(true);
          render();
        },
        cards() {
          g.upgradeSource=null;
          g.presented=["cannon","drone","arc"].map(id=>availableUpgrades().find(card=>card.id===id));
          if (g.presented.some(card=>!card)) throw Error("Mixed fixture has an illegal card");
          setMode("upgrade");
          renderUpgrades(true);
        },
        targets(name,many=false) {
          const p=g.p;
          const offsets=name==="dense" ? Array.from({length:48},(_,i)=>{
            const ang=i*Math.PI/24, r=128+(i%4)*27;
            return [Math.cos(ang)*r,Math.sin(ang)*r];
          }) : name==="drone" ? [[180,-64],[210,25],[170,98]] :
            [[127,-44],[201,-92],[192,32],[269,-27],[95,113],[220,132],[-150,-77]];
          if (name==="drone" && many) g.active.drone=3;
          for (const [x,y] of offsets.slice(0,many||name==="mixed"||name==="dense"?undefined:1)) {
            const enemy=spawnEnemy("skimmer");
            if (!enemy) break;
            Object.assign(enemy,{x:p.x+x,y:p.y+y,hp:name==="dense"?100000:1100,
              maxhp:name==="dense"?100000:1100,speed:0,fire:999});
          }
          g.attackClock={cannon:.035,drone:.035,arc:.035};
        },`);
      if (trace) {
        code=code.replace("    g.shots.push(shot);",`    g.shots.push(shot);
    if (window.combatTrace) window.combatTrace.shots.push([g.time,shot.kind,shot.x,shot.y,shot.vx,shot.vy,shot.damage,shot.targetId]);`)
          .replace("    enemy.hp -= damage;",`    enemy.hp -= damage;
    if (window.combatTrace) window.combatTrace.hits.push([g.time,source,enemy.id,enemy.x,enemy.y,actual,enemy.hp]);`)
          .replace('    playSound("arc", { evolved: sourceKind !== "arc" });',`
    if (window.combatTrace) window.combatTrace.arcs.push([g.time,sourceKind,count,range,x,y,damage]);
    playSound("arc", { evolved: sourceKind !== "arc" });`);
      }
      if (perf) code=code.replace("    render();\n    raf = requestAnimationFrame(loop);",`
    const drawStart=performance.now();
    render();
    if (window.combatPerf) window.combatPerf.push([elapsed*1000,performance.now()-drawStart,g.enemy.length]);
    raf = requestAnimationFrame(loop);`);
      assert.notEqual(code,raw);
      await route.fulfill({response,body:code});
    });
  }
  const before=performance.now();
  await page.goto(urls[tag]+"?lang=en");
  await wait(page);
  const ready=performance.now()-before;
  return {page,context,errors,ready};
}
async function screenshot(page,name) {
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img=>img.getClientRects().length).map(img=>img.decode()));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  await page.screenshot({path:path.join(output,name+".png")});
}
async function fixture(browser,tag,stage) {
  const {page,context,errors}=await open(browser,tag);
  try {
    await page.evaluate(()=>window.combatHold=true);
    await click(page,"#startBtn"); await mode(page,"play");await wait(page);
    await page.evaluate(stage=>SurvivorQA.prepare(stage),stage);
    await screenshot(page,`${tag}-${stage}-idle`);
    await page.evaluate(stage=>{const q=SurvivorQA;q.targets(stage);q.paint();},stage);
    if (stage==="cannon") await screenshot(page,`${tag}-${stage}-charge`);
    await page.evaluate(()=>{const q=SurvivorQA;q.step(.067);q.paint();});
    await screenshot(page,`${tag}-${stage}-fire`);
    const first=await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      const p=q.point(g.p.x,g.p.y);
      return {p,drone:q.orbits().drone.map(d=>q.point(d.x,d.y)),arcs:g.arcs.map(a=>[a.x1,a.y1,a.x2,a.y2]),
        shots:g.shots.map(s=>s.kind),damage:g.metrics.damage};
    });
    if (stage==="arc"||stage==="drone") {
      await page.evaluate(stage=>{
        const q=SurvivorQA;q.prepare(stage);q.targets(stage,true);q.step(.067);q.paint();
      },stage);
      await screenshot(page,`${tag}-${stage}-many`);
    }
    if (stage==="mixed") {
      await page.evaluate(()=>{
        const q=SurvivorQA; q.prepare("dense");q.targets("dense",true);q.step(.08);q.paint();
      });
      await screenshot(page,`${tag}-mixed-many`);
      await page.evaluate(()=>SurvivorQA.cards());
      await mode(page,"upgrade");
      await screenshot(page,`${tag}-mixed-cards`);
    }
    assert.deepEqual(errors,[]);
    return first;
  } finally{await context.close();}
}
async function film(browser,stage,starter=false) {
  const {page,context,errors}=await open(browser,"rc321",{record:true});
  try{
    await page.evaluate(()=>window.combatHold=true);
    await click(page,"#startBtn");await mode(page,"play");await wait(page);
    await page.evaluate(({stage,starter})=>{
      const q=SurvivorQA; q.prepare(stage);
      if (starter) {
        const game=q.state();
        game.active={[stage]:1};game.passive={};game.launchWeapon=stage;
      }
      window.combatHold=false;
    },{stage,starter});
    await page.waitForTimeout(1450);
    await page.evaluate(({stage,starter})=>SurvivorQA.targets(stage,!starter && stage==="arc"),{stage,starter});
    await page.waitForTimeout(2950);
    if (stage==="drone" && !starter) await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();g.enemy=[];q.targets("drone",true);
    });
    await page.waitForTimeout(starter?1000:2100);
    const result=await page.evaluate(()=>({time:SurvivorDemo.state().time,
      shots:SurvivorDemo.state().metrics.shots,damage:SurvivorDemo.state().metrics.damage,
      active:SurvivorDemo.state().active,audio:SurvivorAudio.inspect().contextState}));
    assert((result.shots[stage==="cannon"?"pulse":stage]||0)>0 || (result.damage[stage]||0)>0);
    assert.deepEqual(errors,[]);
    return result;
  }finally{
    const video=page.video();
    await context.close();
    await video.saveAs(path.join(output,stage+".webm"));
  }
}
async function model(browser,tag){
  const {page,context,errors}=await open(browser,tag,{trace:true});
  try{
    return await page.evaluate(({seeds,stages})=>{
      window.combatHold=true;
      const q=SurvivorQA;
      const results=[];
      for (const seed of seeds) for(const stage of ["normal",...stages,"advanced","fusion"]) {
        const g=q.startModel(seed);
        window.combatTrace={shots:[],hits:[],arcs:[]};
        if (stage!=="normal") {
          const encounter=["advanced","fusion"].includes(stage)?"mixed":stage;
          q.prepare(encounter);
          if (stage==="advanced") {
            g.active={cannon:5,drone:5,arc:5};
            g.evolved={cannon:"piercebeam",drone:"hunterswarm",arc:"chainstorm"};
          }
          if (stage==="fusion") {
            g.active={};g.fused={thunderhive:true,ionbastion:true};
          }
          q.targets(encounter,true);
        }
        const end=g.time+(stage==="normal"?52:13);
        const picks=[];
        while (g.time<end-.0001 && ["play","upgrade"].includes(g.mode)) {
          if (g.mode==="upgrade") {
            const picked=g.presented[0];
            picks.push([g.time,picked.id,picked.kind,picked.level]);
            q.select(0);
          } else q.step(.25);
        }
        const snapshot=q.snapshot();
        delete snapshot.game.r5.conditions.date;
        // Date and record construction are outside deterministic battle state.
        const currentStats={time:g.time,kills:g.kills,level:g.level,credits:g.credits,hull:g.p.hp,mode:g.mode,
          shotCounts:{...g.metrics.shots},damage:{...g.metrics.damage},positions:q.orbits().drone};
        results.push({seed,stage,snapshot,picks,currentStats,trace:window.combatTrace});
      }
      return results;
    },{seeds,stages});
  }finally{
    assert.deepEqual(errors,[]);
    await context.close();
  }
}
const tally=list=>Object.fromEntries([...new Set(list.map(e=>e[1]))].sort().map(key=>[key,list.filter(e=>e[1]===key).length]));
async function perf(browser,tag){
  const {page,context,errors,ready}=await open(browser,tag,{perf:true});
  try{
    await page.evaluate(()=>window.combatHold=true);
    await click(page,"#startBtn");await mode(page,"play");await wait(page);
    await page.evaluate(()=>{
      const q=SurvivorQA;q.prepare("dense");q.targets("dense",true);
      window.combatPerf=[];window.combatHold=false;
    });
    await page.waitForTimeout(1450);
    const first=await page.evaluate(()=>{const interval=window.combatPerf;window.combatPerf=[];return interval;});
    await page.waitForTimeout(6500);
    const intervals=await page.evaluate(()=>window.combatPerf);
    assert.deepEqual(errors,[]);
    const stats=array=>{
      const values=array.slice(1);
      const quant=(series,p)=>series.slice().sort((a,b)=>a-b)[Math.floor((series.length-1)*p)];
      const frame=values.map(row=>row[0]),draw=values.map(row=>row[1]);
      return {frames:frame.length,fps:frame.length*1000/frame.reduce((a,b)=>a+b,0),
        frameMedian:quant(frame,.5),frameP95:quant(frame,.95),maxFrame:Math.max(...frame),
        renderMedian:quant(draw,.5),renderP95:quant(draw,.95),longFrames:Object.fromEntries([50,100,250].map(n=>[n,frame.filter(x=>x>n).length])),
        enemies:[Math.min(...values.map(v=>v[2])),Math.max(...values.map(v=>v[2]))]};
    };
    return {tag,readyMs:ready,first:stats(first),dense:stats(intervals),samples:intervals};
  }finally{await context.close();}
}
const limits={cannon:1,drone:1,arc:1};
async function natural(browser){
  const {page,context,errors}=await open(browser,"rc321",{fixture:false});
  try{
    await click(page,"#startBtn"); await mode(page,"play"); await wait(page);
    const events=[];
    for (let round=0;round<12;round++) {
      const phase=await page.waitForFunction(()=>["upgrade","results"].includes(SurvivorDemo.state()?.mode),null,{timeout:55000});
      await phase.dispose();
      const g=await page.evaluate(()=>SurvivorDemo.state());
      if (g.mode==="results") break;
      let index=g.presented.findIndex(option=>option.kind==="active"&&Object.hasOwn(limits,option.id)&&!g.active[option.id]);
      if (index<0 && g.rerollsRemaining && !(g.active.drone&&g.active.arc)) {
        await click(page,"#rerollBtn");await wait(page);
        const rerolled=await page.evaluate(()=>SurvivorDemo.state());
        index=rerolled.presented.findIndex(option=>option.kind==="active"&&Object.hasOwn(limits,option.id)&&!g.active[option.id]);
      }
      await click(page,`#upgradeList [data-pick="${Math.max(index,0)}"]`);
      await mode(page,"play");await wait(page);
      const record=await page.evaluate(()=>SurvivorDemo.state());
      events.push({time:record.time,active:record.active});
      if (record.active.drone && record.active.arc) {
        await page.waitForTimeout(3400);
        const live=await page.evaluate(()=>SurvivorDemo.state());
        if (live.mode!=="play") break;
        await screenshot(page,"rc321-normal-combined");
        break;
      }
    }
    let result=await page.evaluate(()=>SurvivorDemo.state());
    if (result.mode==="upgrade") {
      await click(page,'#upgradeList [data-pick="0"]');await mode(page,"play");await wait(page);
    }
    result=await page.evaluate(()=>SurvivorDemo.state());
    if (result.mode==="play") {
      await click(page,"#pauseBtn");await mode(page,"pause");await wait(page);
      await click(page,"#leaveBtn");await mode(page,"results");await wait(page);
    }
    assert.deepEqual(errors,[]);
    return {events,final:result.metrics,active:result.active,time:result.time,
      settled:await page.evaluate(()=>Boolean(SurvivorDemo.store().lastResult))};
  }finally{await context.close();}
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({channel:"chrome"});
  try{
    let report={engine:browser.version(),job};
    if(job==="capture"){
      report.fixtures={};
      for (const version of ["rc32","rc321"]) for (const stage of stages) {
        console.log("capture",version,stage);
        report.fixtures[`${version}-${stage}`]=await fixture(browser,version,stage);
      }
      report.films={};
      for(const stage of stages.slice(0,3)) {console.log("film",stage);report.films[stage]=await film(browser,stage);}
    } else if(job==="starter"){
      report.films={};
      for (const stage of stages.slice(0,3)) report.films[stage]=await film(browser,stage,true);
    } else if(job==="parity"){
      const reference=await model(browser,"rc31");
      for(const tag of ["rc32","rc321"]) assert.deepEqual(await model(browser,tag),reference);
      report.results=reference.map(({seed,stage,picks,currentStats,trace})=>({seed,stage,picks,currentStats,trace,
        counts:{shots:tally(trace.shots),hits:tally(trace.hits),arcs:tally(trace.arcs)}}));
    } else if(job==="perf"){
      report.samples=[];
      for(const tag of ["rc32","rc321","rc321","rc32"]) report.samples.push(await perf(browser,tag));
    } else if(job==="natural") report.play=await natural(browser);
    else throw Error("Unknown job "+job);
    await fs.writeFile(path.join(output,job+".json"),JSON.stringify(report,null,2)+"\n");
  } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
