/* Native Chromium, real RAF and audio. Prepared fixtures run in their own context. */
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {chromium}=require("@playwright/test");
const {steer,inputDirections}=require("../tests/capture-v065.cjs");
const {choose,pressure,routeScore,routes}=require("./crazygames-round2-growth-probe.cjs");
const {aware,defense,select}=require("./crazygames-round4-strategies.cjs");
const [url,out,routeName="ionbastion",seedText="92",capText="1200",kind="ordinary",recording="no"]=process.argv.slice(2);
const route=routes.find(r=>r.id===routeName);
const cap=Number(capText), seed=Number(seedText);
assert(url && out && route && ["ordinary","prepared"].includes(kind));
const prepared=kind==="prepared";
const goalFusion=process.env.R5_FUSION_EVIDENCE==="1" && !prepared ? routeName : null;
const weak=process.env.R5_WEAK_PILOT==="1" && !prepared;
const smoke=process.env.R5_SMOKE_ONLY==="1" && !prepared && cap<=90;
const growthAware=process.env.RC_GROWTH_PILOT==="1";
const preparedFrom=Number(process.env.R5_PREPARED_FROM || 0);
const throttle=Number(process.env.R5_CPU_THROTTLE || 1);
assert(Number.isFinite(preparedFrom) && preparedFrom>=0 && preparedFrom<cap && (!preparedFrom || prepared));
assert(Number.isFinite(throttle) && throttle>=1 && throttle<=8);
const viewport=prepared?{width:1920,height:1080}:goalFusion?{width:907,height:510}:{width:1280,height:720};
const arsenal=["cannon","drone","arc","missile","blade","prism","gravity"];
const affinity=Object.fromEntries(routes.flatMap(({actives,passives})=>actives.map((id,i)=>[passives[i],id])));
const script=[choose,pressure,routeScore,steer,aware,defense,select].map(f=>f.toString()).join("\n");

function setup({script,route,viewport,arsenal,affinity,inputDirections,recording,weak,growthAware}) {
  const pilot=new Function("weapons","affinity",script+"\nreturn {move:aware,card:select}")(arsenal,affinity);
  const events=[], frames=[], gaps=[], tasks=[], growthDecisions=[];
  let aim=-1, nextAt=0, keys=[], lastStamp, previousMode, lastAlive=0;
  const began=performance.now();
  let observeTasks;
  if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
    observeTasks=new PerformanceObserver(list=>{
      tasks.push(...list.getEntries().map(v=>[v.startTime,v.duration]));
    });
    observeTasks.observe({type:"longtask"});
  }
  function frame(stamp){
    const mode=window.r5LiveMode, time=window.r5LiveTime;
    if (lastStamp!==undefined && mode==="play") {
      const gap=stamp-lastStamp;
      frames.push(gap);
      if (gap>50) gaps.push({wall:(stamp-began)/1000,time,gap});
    }
    lastStamp=stamp;
    window.r5LiveRaf=requestAnimationFrame(frame);
  }
  window.r5LiveRaf=requestAnimationFrame(frame);
  function input(next){
    for(const key of keys.filter(key=>!next.includes(key)))
      window.dispatchEvent(new KeyboardEvent("keyup",{key,bubbles:true}));
    for(const key of next)
      window.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true}));
    keys=next;
  }
  window.r5LivePilot=setInterval(()=>{
    const g=window.SurvivorQA?.state() || SurvivorDemo.state();
    if (!g) return;
    window.r5LiveMode=g.mode;
    window.r5LiveTime=g.time;
    if (g.mode!==previousMode) {
      events.push([g.time,g.mode,performance.now()-began]);
      previousMode=g.mode;
    }
    if (g.mode==="results") {
      input([]);clearInterval(window.r5LivePilot);
      return;
    }
    if(g.mode==="upgrade") {
      const focus=document.querySelector("[data-growth-route]");
      if(g.level>=3 && !g.round2Focus && focus && [...focus.options].some(o=>o.value===route.actives[0])){
        focus.value=route.actives[0];
        focus.dispatchEvent(new Event("change",{bubbles:true}));
      }else{
        const specialty=growthAware && g.p.hp/g.p.maxhp>=.38 && g.presented.findIndex(card=>card.id==="r5Tune-"+route.id);
        const growth=growthAware && g.p.hp/g.p.maxhp>=.38 && g.presented.findIndex(card=>card.kind==="r5Growth");
        const index=weak ? 0 : specialty!==false && specialty>=0 ? specialty : growth!==false && growth>=0 ? growth
          : pilot.card("dynamic",g,"mixed",()=>0,route);
        const card=document.querySelector('[data-pick="'+index+'"]');
        if(card && !card.disabled) {
          const candidates=g.presented.filter(option=>option.kind==="r5Growth").map(option=>option.id);
          if(candidates.length) growthDecisions.push({time:g.time,level:g.level,candidates,chosen:g.presented[index].id});
          card.click();
        }
      }
    } else if(g.mode==="play" && g.time>=nextAt){
      aim=weak ? 8 : pilot.move(g,aim,true,{...viewport,hudTop:105});
      input(inputDirections[aim]||[]);
      nextAt=g.time+.35;
      lastAlive=g.time;
    }
  },125);
  window.r5LiveRead=full=>{
    const g=window.SurvivorQA?.state() || SurvivorDemo.state(), a=SurvivorAudio.inspect();
    const row={time:g.time,mode:g.mode,hull:g.p.hp,maxHull:g.p.maxhp,kills:g.kills,level:g.level,
      credits:g.credits,bosses:g.metrics.killed.boss || 0,phase:g.r5.phase,tier:g.r5.tier,
      active:g.active,passive:g.passive,evolved:g.evolved,fused:g.fused,upgrades:g.r5.upgrades,
      damage:{...g.metrics.damage},shieldBlocks:g.metrics.shieldsBlocked,
      entities:{enemies:g.enemy.length,shots:g.shots.length,hostile:g.enemyShots.length,
        pickups:g.pickups.length,particles:g.particles.length,metrics:g.metrics.events.length},
      memory:performance.memory?.usedJSHeapSize || null,
      sound:{context:a.contextState,unlocked:a.unlocked,muted:a.settings.muted,played:a.played,
        musicStarts:a.externalMusic?.mediaStarts,activeVoices:a.activeVoices,maxSfx:a.maxSfx,
        maxTotalVoices:a.maxTotalVoices,voiceDrops:a.voiceDrops,limits:a.limits}, wall:(performance.now()-began)/1000};
    if (!full) return row;
    cancelAnimationFrame(window.r5LiveRaf);
    clearInterval(window.r5LivePilot);
    observeTasks?.disconnect();
    input([]);
    const sorted=[...frames].sort((a,b)=>a-b), p=n=>sorted[Math.floor((sorted.length-1)*n)];
    const during=gaps.map(item=>({...item,near:events.filter(e=>Math.abs(e[2]/1000-item.wall)<.18)}));
    return {...row,events,gaps:during,tasks,growthDecisions,navigationOffset:began,lastAlive,p50:p(.5),p95:p(.95),p99:p(.99),max:sorted.at(-1),
      frames:frames.length,fps:1000/(frames.reduce((a,b)=>a+b,0)/frames.length),
      over50:gaps.length,over100:gaps.filter(x=>x.gap>100).length,over250:gaps.filter(x=>x.gap>250).length};
  };
  if (recording!=="no"){
    const canvas=document.querySelector("#game");
    const video=canvas.captureStream(20).getVideoTracks()[0];
    const audio=SurvivorAudio.recordingStream().getAudioTracks()[0];
    const recorder=new MediaRecorder(new MediaStream([video,audio]),{
      mimeType:"video/webm;codecs=vp8,opus",videoBitsPerSecond:330000,audioBitsPerSecond:64000});
    let pending=Promise.resolve();
    recorder.ondataavailable=e=>{
      if (!e.data.size) return;
      pending=pending.then(async()=>{
        const reader=new FileReader();
        const base64=await new Promise((resolve,reject)=>{
          reader.onload=()=>resolve(reader.result.slice(reader.result.indexOf(";base64,")+8));
          reader.onerror=reject;
          reader.readAsDataURL(e.data);
        });
        await window.r5Write(base64);
      });
    };
    window.r5StopFilm=()=>new Promise((resolve,reject)=>{
      recorder.onstop=()=>pending.then(resolve,reject);
      recorder.stop();
    });
    recorder.start(1200);
  }
}

async function main(){
  fs.mkdirSync(out);
  const report={scope:prepared?"Prepared isolated performance convoy":"Ordinary production new save",
    clockRate:1,requested:cap,prepared,preparedFrom,weak,smoke,viewport,seed,route:routeName,goalFusion,growthAware,throttle,rows:[],errors:[],
    host:{model:os.cpus()[0]?.model,logicalCpus:os.cpus().length,memoryBytes:os.totalmem()}};
  const save=()=>fs.writeFileSync(path.join(out,"live.json"),JSON.stringify(report,null,2)+"\n");
  const browser=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--mute-audio"],
    args:["--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding","--disable-background-timer-throttling"]});
  let sink;
  try {
    const context=await browser.newContext({viewport,deviceScaleFactor:1});
    await context.addInitScript(seed=>{
      const native=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=values=>{
        if(values instanceof Uint32Array && values.length===1){ values[0]=seed; return values; }
        return native(values);
      };
    },seed);
    const page=await context.newPage();
    page.on("pageerror",error=>report.errors.push(error.message));
    const src=await context.request.get(new URL("src/game.js",url).href);
    assert(src.ok());
    report.source=createHash("sha256").update(await src.body()).digest("hex");
    if(prepared) await page.route("**/src/game.js",async request=>{
      const response=await request.fetch();
      const body=await response.text();
      await request.fulfill({response,body:body.replace("const QA = false;","const QA = true;")});
    });
    if (recording!=="no"){
      sink=fs.createWriteStream(path.join(out,"combat.webm"),{flags:"wx"});
      await page.exposeFunction("r5Write",chunk=>new Promise((resolve,reject)=>
        sink.write(Buffer.from(chunk,"base64"),e=>e?reject(e):resolve())));
    }
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:120000});
    await page.waitForFunction(()=>window.SurvivorDemo?.ready(),null,{timeout:120000});
    report.build=await page.evaluate(()=>SurvivorBuild);
    report.browser=browser.version();
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving(),null,{timeout:120000});
    if (prepared) await page.evaluate(async ({routes,preparedFrom})=>{
      const q=SurvivorQA;
      const game=q.state();
      game.persisted=false;
      game.active={};
      for (const r of routes) {
        for (let i=0;i<2;i++) {
          for(let rank=1;rank<=5;rank++) { q.pick(r.actives[i]);q.pick(r.passives[i]); }
          if(!q.reward(true)||!q.pick(r.evolutions[i])) throw Error("Prepared evolution failed");
        }
        if(!q.reward(true)||!q.pick(r.id)) throw Error("Prepared fusion failed");
      }
      // The endurance fixture has surplus hull so renderer/load limits are observable at minute 60.
      game.p.maxhp=50000;game.p.hp=50000;
      if (preparedFrom>=900) {
        game.time=899.99;
        q.step(.04);
        if (!await q.r5Continue()) throw Error("Prepared test endless entry failed");
      }
      if (preparedFrom) game.time=preparedFrom;
      game.persisted=true;
      if(!await q.save()) throw Error("Prepared test save failed");
    },{routes:[routes[3],routes[0],routes[2]],preparedFrom});
    const pageProfile=await context.newCDPSession(page);
    await pageProfile.send("Performance.enable");
    if (throttle>1) await pageProfile.send("Emulation.setCPUThrottlingRate",{rate:throttle});
    const browserProfile=await browser.newBrowserCDPSession();
    async function profile(){
      const {metrics}=await pageProfile.send("Performance.getMetrics");
      const cpu=await browserProfile.send("SystemInfo.getProcessInfo").catch(()=>({processInfo:[]}));
      return {host:{load:os.loadavg(),freeBytes:os.freemem()},
        timers:Object.fromEntries(metrics.filter(item=>["TaskDuration","ScriptDuration","LayoutDuration","JSHeapUsedSize"]
        .includes(item.name)).map(item=>[item.name,item.value])),
        processes:cpu.processInfo.map(item=>({type:item.type,id:item.id,cpuTime:item.cpuTime}))};
    }
    await page.evaluate(setup,{script,route,viewport,arsenal,affinity,inputDirections,recording,weak,growthAware});
    async function flushFilm(){
      if(!sink) return;
      await page.evaluate(()=>r5StopFilm());
      await new Promise((resolve,reject)=>sink.end(e=>e?reject(e):resolve()));
      sink=null;
    }
    const gateCapture=process.env.R5_GATE_CAPTURE==="1" ?
      require("./crazygames-round5-gate-film.cjs").captureGate(page,path.join(out,"gate-film"))
        .catch(error=>({status:"FAIL",error:String(error)})) : null;
    let gate=false;
    const milestones=[10,60,180,300,600,900,1200,1500,1800,2100,2400,2700,3000,3300,3600,cap];
    for(const target of milestones.filter((n,i,a)=>n>preparedFrom&&n<=cap&&a.indexOf(n)===i).sort((a,b)=>a-b)){
      await page.waitForFunction(({target,gate,goalFusion})=>{
        const g=window.SurvivorQA?.state() || SurvivorDemo.state();
        return g.time>=target || g.mode==="results" || !gate&&g.mode==="r5Gate" || !!(goalFusion&&g.fused[goalFusion]);
      },{target,gate,goalFusion},{polling:500,timeout:1200000});
      let row=await page.evaluate(()=>r5LiveRead(false));
      if (!gate && row.mode==="r5Gate") {
        report.gate=row;save();
        await page.screenshot({path:path.join(out,"stage-900.png"),timeout:15000});
        if (gateCapture) await new Promise(resolve=>setTimeout(resolve,1800));
        await page.locator("#r5Continue").click();
        await page.waitForFunction(()=>SurvivorDemo.state()?.r5?.phase==="endless" && !SurvivorDemo.saving());
        gate=true;
        row=await page.evaluate(()=>r5LiveRead(false));
        await page.screenshot({path:path.join(out,"entered-endless.png"),timeout:15000});
      }
      row.profile=await profile();
      report.rows.push(row);save();
      console.log(kind,target,row.mode,row.time.toFixed(1),row.hull,Object.keys(row.fused));
      if ([1200,1500,1800,2400,3600].includes(target)||row.mode==="results")
        await page.screenshot({path:path.join(out,"actual-"+target+".png"),timeout:12000}).catch(()=>{});
      if (goalFusion && row.fused[goalFusion]) {
        await page.waitForFunction(id=>{
          const g=SurvivorDemo.state();
          return g.mode==="results" || g.metrics.damage[id] > 0;
        },goalFusion,{timeout:30000,polling:200});
        const attack=await page.evaluate(id=>{
          const {time,metrics}=SurvivorDemo.state();
          return {time,shots:metrics.shots[id] || 0,damage:metrics.damage[id] || 0};
        },goalFusion);
        report.fusionAttack=attack;
        await page.screenshot({path:path.join(out,"earned-"+goalFusion+".png"),timeout:15000});
        break;
      }
      if(row.mode==="results")break;
    }
    report.end=await page.evaluate(()=>r5LiveRead(true));
    if (prepared && report.end.time>=3600 && report.end.mode==="play") {
      await flushFilm();
      const t=Date.now();
      await page.keyboard.press("p");
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="pause" && !SurvivorDemo.saving());
      const stored=await page.evaluate(()=>SurvivorDemo.store().active);
      const pauseMs=Date.now()-t;
      const resume=Date.now();
      await page.reload({waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>window.SurvivorDemo?.ready());
      await page.locator("#continueBtn").click();
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving());
      const after=await page.evaluate(()=>({time:SurvivorDemo.state().time,phase:SurvivorDemo.state().r5.phase,
        id:SurvivorDemo.store().active?.id}));
      assert.equal(after.id,stored.id);
      assert.equal(after.phase,"endless");
      assert(after.time>=3600 && stored.snapshot.game.time>=3600);
      report.longSave={pauseMs,resumeMs:Date.now()-resume,time:after.time,id:after.id,
        bytes:Buffer.byteLength(JSON.stringify(stored.snapshot))};
      await page.screenshot({path:path.join(out,"restored-3600.png"),timeout:15000});
    }
    if(report.end.mode==="play" || report.end.mode==="upgrade") {
      if(report.end.mode==="upgrade") await page.locator("#upgradeList [data-pick]").first().click();
      await page.keyboard.press("p");
      await page.locator("#leaveBtn").evaluate(button=>{button.click();button.click();});
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="results" && !SurvivorDemo.saving());
    }
    report.after=await page.evaluate(()=>({profile:SurvivorDemo.profile(),result:SurvivorDemo.store()?.lastResult}));
    if (gateCapture) report.gateCapture=await gateCapture;
    const completed=smoke ? report.end.time>=cap && ["play","upgrade"].includes(report.end.mode)
      : weak ? report.end.mode==="results"&&!gate&&report.end.hull<=0
      : goalFusion ? report.end.fused[goalFusion]&&report.fusionAttack?.damage>0
      : report.end.time>=cap&&(gate || preparedFrom>0);
    report.status=completed&&report.end.sound.context==="running"&&!report.end.sound.muted&&!report.errors.length?"PASS":"FAIL";
    save();
    await flushFilm();
    assert.equal(report.status,"PASS");
  }catch(error){report.status="FAIL";report.error=String(error);save();throw error;}
  finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
