/* Browser-only instrumentation. The same engine rewards and substeps run on all builds. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const [job,out,oldURL,aURL,bURL,engine="chrome"]=process.argv.slice(2);
const builds=[["old",oldURL],["a",aURL],["b",bURL]].filter(([,url])=>url);
const sizes=[[821,462],[907,510],[1280,720],[1920,1080],[390,844]];
const seed=601;
const ready=page=>page.waitForFunction(()=>window.SurvivorDemo?.ready()&&!SurvivorDemo.saving());
const mode=(page,name)=>page.waitForFunction(value=>SurvivorDemo.state()?.mode===value,name);

function patch(source){
  function insert(a,b){
    assert.equal(source.split(a).length,2,a);
    source=source.replace(a,b);
  }
  insert("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA");
  insert('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.horizonHold) update(dt);');
  insert("      start: reset,",`
      start: reset,
      horizonOffer(id) {
        g.time=94;g.enemy=[];
        if(id==="kaleidoscope"){g.active={};g.passive={};}
        const recipe=EVO.find(row=>row[2]===id);
        if(recipe){
          g.active[recipe[0]]=activeMaximum();
          g.passive[recipe[1]]=passiveMaximum();
        }
        const boss=spawnEnemy("boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        if(!openBossReward())throw Error("Missing actual Boss reward");
        const slot=g.presented.findIndex(card=>card.id===id&&isLegalUpgrade(card));
        const blocked=id==="eventhorizon"?["prism","gravity"].map(key=>{
          const evolved={...g.evolved};delete evolved[key];
          return !availableUpgrades({...g,evolved}).some(card=>card.id===id);
        }):[];
        return {slot,blocked,reward:g.upgradeSource};
      },
      horizonStage(kind,dense,delay) {
        g.time=g.r5.phase==="endless"?1200:96;
        if(kind==="base"){g.active={prism:5,gravity:5};g.passive={refraction:5,singularity:5};}
        g.p.vx=0;g.p.vy=0;g.p.inv=0;
        g.enemy=[];g.enemyShots=[];g.shots=[];g.beams=[];g.arcs=[];g.rings=[];g.bursts=[];g.salvos=[];
        g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.wells=[];g.spawnTime=1000;
        g.celebration=null;g.anomalySeen=true;g.upgradeGrace=30;g.r5.nextSpecial=g.time+50;
        g.encounters.seen=g.encounters.schedule.filter(row=>row.at<=g.time+15).map(row=>row.kind);
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time+16).map(row=>row.type+":"+row.at);
        g.attackClock={};g.metrics.damage={};g.metrics.shots={};g.metrics.refractions=0;
        window.hTrace={launches:[],hits:[],turns:[],blasts:[],pull:{moves:0,distance:0,min:Infinity,max:0},markers:[]};
        window.horizonIds=new WeakMap();
        if(!delay)this.horizonEnemies(dense);
        $("toast").classList.remove("visible");
        updateHud(true);render();
      },
      horizonEnemies(dense) {
        const offsets=[[156,-76],[183,-48],[201,-23],[143,-22],[107,-69],[248,-60],[230,4],
          [264,55],[197,88],[112,111],[63,163],[-67,106],[-111,133],[-127,47],[-168,55],[-164,-44],[-98,-120],[51,-156]];
        if(dense)for(let i=0;i<20;i++){
          const a=i*2.399963,r=117+(i%5)*28;
          offsets.push([31+Math.cos(a)*r,Math.sin(a)*r]);
        }
        for(let i=0;i<offsets.length;i++){
          const enemy=spawnEnemy("skimmer");
          if(!enemy)break;
          const [x,y]=offsets[i];
          Object.assign(enemy,{x:g.p.x+x,y:g.p.y+y,speed:dense?9:12,fire:999,hp:18000,maxhp:18000});
        }
      },
      horizonMove(i) {
        g.keys=i>=70&&i<85?{arrowleft:true}:i>=117&&i<132?{arrowdown:true}:
          i>=164&&i<181?{arrowright:true}:i>=222&&i<230?{arrowup:true}:{};
      },
      horizonGate(){g.time=900;return r5ReachGate();},
      horizonTune(){
        g.time=1200;g.level=24;
        const card=availableUpgrades().find(row=>row.id==="r5Tune-eventhorizon"&&row.kind==="r5Growth");
        if(!card)throw Error("Missing legal tuning card");
        g.presented=[card];setMode("upgrade");renderUpgrades(true);
      },
      horizonState(){
        return {time:g.time,mode:g.mode,seed:g.seed,visualSeed:g.visualSeed,player:[g.p.x,g.p.y,g.p.hp,g.p.shield],
          active:{...g.active},evolved:{...g.evolved},fused:{...g.fused},cooldowns:{...g.attackClock},
          shotCount:{...g.metrics.shots},damage:{...g.metrics.damage},turns:g.metrics.refractions,
          upgrades:{...g.r5.upgrades},nodes:prismNodes(),
          enemies:g.enemy.map(e=>[e.id,e.x,e.y,e.hp,e.gravitySlow]),
          shots:g.shots.map(s=>[s.kind,s.source,s.x,s.y,s.vx,s.vy,s.damage,s.bounces,s.t]),
          wells:g.wells.map(w=>[w.x,w.y,w.radius,w.t,w.clock,w.damage,w.fused]),rings:g.rings.map(r=>[r.x,r.y,r.to,r.t])};
      },
      horizonProject:toScreen,`);
  insert('    window.SurvivorEV07.launched(g,g.shots.at(-1),heading);',`
    if(window.hTrace && ["eventhorizon","prism","kaleidoscope"].includes(source)){
      const shot=g.shots.at(-1),id=hTrace.launches.length;
      horizonIds.set(shot,id);
      hTrace.launches.push({id,source,at:g.time,x:shot.x,y:shot.y,target:target.id,
        fromNode:prismNodes().some(n=>n.x===shot.x&&n.y===shot.y),
        speed:Math.hypot(shot.vx,shot.vy),budget:shot.bounces,damage:shot.damage});
    }
    window.SurvivorEV07.launched(g,g.shots.at(-1),heading);`);
  insert('        if (enemy.hp < preHitHull && window.SurvivorEV07.isCrystal(shot)) window.SurvivorEV07.hit(g,shot);',`
        if(window.hTrace && horizonIds.has(shot) && enemy.hp<preHitHull)
          hTrace.hits.push({id:horizonIds.get(shot),at:g.time,x:enemy.x,y:enemy.y,enemy:enemy.id,damage:preHitHull-enemy.hp});
        if (enemy.hp < preHitHull && window.SurvivorEV07.isCrystal(shot)) window.SurvivorEV07.hit(g,shot);`);
  insert('            shot.bounces--;',`
            shot.bounces--;
            if(window.hTrace && horizonIds.has(shot))
              hTrace.turns.push({id:horizonIds.get(shot),at:g.time,x:shot.x,y:shot.y,enemy:enemy.id,target:target.id,
                distance:dist(target,shot),remaining:shot.bounces,vx:shot.vx,vy:shot.vy,damage:shot.damage});`);
  insert('    ring(x, y, radius, color, 0.32);',`
    if(window.hTrace && source==="eventhorizon"){
      const well=g.wells.findLast(row=>row.fused&&row.x===x&&row.y===y);
      hTrace.blasts.push({at:g.time,x,y,radius,damage,pullRadius:well?.radius,life:well?.t});
    }
    ring(x, y, radius, color, 0.32);`);
  insert('          enemy.y += ((well.y - enemy.y) / distance) * pull;',`
          enemy.y += ((well.y - enemy.y) / distance) * pull;
          if(window.hTrace&&well.fused&&pull>0){
            const stats=hTrace.pull;
            stats.moves++;stats.distance+=pull;stats.min=Math.min(stats.min,pull);stats.max=Math.max(stats.max,pull);
            if(Math.hypot(well.x-enemy.x,well.y-enemy.y)>distance+1e-8)throw Error("Target moved outside real pull");
          }`);
  if(job==="perf")insert("    render();\n    raf = requestAnimationFrame(loop);",`
    const began=performance.now();
    render();
    if(window.hTiming)hTiming.push([elapsed*1000,performance.now()-began,g.enemy.length]);
    raf = requestAnimationFrame(loop);`);
  return source;
}

async function open(browser,url,size,reduced){
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:width===390,
    isMobile:width===390,reducedMotion:reduced?"reduce":"no-preference"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400&&new URL(response.url()).origin===new URL(url).origin)errors.push(response.url());
  });
  await page.addInitScript(seed=>{
    const fill=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=array=>{
      if(array instanceof Uint32Array&&array.length===1){array[0]=seed;return array;}
      return fill(array);
    };
  },seed);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:patch(await response.text())});
  });
  await page.goto(url);
  await ready(page);
  await page.evaluate(()=>window.horizonHold=true);
  await page.locator("#startBtn").click();await mode(page,"play");await ready(page);
  return {page,errors};
}

async function icon(region,tag,sizes){
  return region.locator('img[src*="eventhorizon-"]').first().evaluate(async(node,{tag,sizes})=>{
    await node.decode();
    const file=node.currentSrc.split("/").slice(-2).join("/");
    const match=/^rc3(2?)\/eventhorizon-(\d+)\.png$/.exec(file);
    if(!match||Boolean(match[1])!==(tag!=="old")||node.naturalWidth!==Number(match[2])||
       tag!=="old"&&!sizes.includes(node.naturalWidth))throw Error("Unexpected icon "+file);
    return file;
  },{tag,sizes});
}

async function award(page,tag,id,still){
  const offered=await page.evaluate(id=>SurvivorQA.horizonOffer(id),id);
  assert(offered.slot>=0&&offered.blocked.every(Boolean),JSON.stringify(offered));
  assert.equal(offered.reward.kind,"boss");
  const card=page.locator(`#upgradeList [data-pick="${offered.slot}"]`);
  if(id==="eventhorizon")await icon(card,tag,[64,96,128]);
  if(still)await page.screenshot({path:still});
  await card.click();await mode(page,"play");await ready(page);
  const receipt=await page.evaluate(id=>SurvivorDemo.state().metrics.events.find(row=>row.id===id),id);
  assert.equal(receipt.rewardId,offered.reward.id);
  assert.equal(receipt.kind,id==="eventhorizon"?"fusion":"evo");
  return receipt;
}

async function collect(page,tag,test){
  const {kind,dense=false,film=false,reduce=false}=test;
  await page.evaluate(([kind,dense,delay])=>SurvivorQA.horizonStage(kind,dense,delay),[kind,dense,film]);
  if(film){
    const target=path.join(out,tag);
    await fs.mkdir(target,{recursive:true});
    await page.exposeFunction("storeHorizonFrame",(i,data)=>fs.writeFile(path.join(target,String(i).padStart(4,"0")+".png"),Buffer.from(data,"base64")));
  }
  const result=await page.evaluate(async({film,kind,dense,reduce})=>{
    const qa=SurvivorQA,original=SurvivorArt.draw,states=[],types=new Set();
    let drawn=[];
    SurvivorArt.draw=function(ctx,id,x,y,o){
      if(id.startsWith("fu03_")){drawn.push({id,x,y,frame:o?.frame});types.add(id);}
      return original.call(this,ctx,id,x,y,o);
    };
    let pulses=0;
    try{
      for(let i=0;i<(film?264:114);i++){
        if(film&&i===24)qa.horizonEnemies(dense);
        if(film)qa.horizonMove(i);
        qa.step(1/24);drawn=[];qa.runRender();
        const state=qa.horizonState();
        states.push(state);
        if(kind==="fusion"&&window.SurvivorFU03){
          const anchors={
            fu03_node:state.nodes.map(n=>qa.horizonProject(n.x,n.y)),
            fu03_bolt:state.shots.filter(s=>s[1]==="eventhorizon").map(s=>qa.horizonProject(s[2],s[3])),
            fu03_ring:state.wells.filter(w=>w[6]).map(w=>qa.horizonProject(w[0],w[1])),
            fu03_iris:state.wells.filter(w=>w[6]).map(w=>qa.horizonProject(w[0],w[1])),
            fu03_nova:hTrace.blasts.filter(e=>state.time-e.at<.331).map(e=>qa.horizonProject(e.x,e.y)),
            fu03_contact:[hTrace.launches,hTrace.hits,hTrace.turns].map(track=>track.filter(e=>state.time-e.at<.184)
              .map(e=>qa.horizonProject(e.x,e.y))),
          };
          if(drawn.filter(s=>s.id==="fu03_node").length!==6)throw Error("Incorrect ring nodes");
          if(reduce&&drawn.some(s=>s.id==="fu03_vane"||(s.id==="fu03_contact"&&s.frame===0)))throw Error("Reduced motion leaked");
          if(i<24&&film&&drawn.some(s=>s.id!=="fu03_node"))throw Error("No-target effects");
          for(const item of drawn){
            if(item.id==="fu03_vane"){
              if(!state.wells.some(w=>{
                const center=qa.horizonProject(w[0],w[1]);
                return Math.hypot(item.x-center.x,item.y-center.y)<=w[2];
              }))throw Error("Out-of-range field mark");
              continue;
            }
            const targets=item.id==="fu03_contact"?anchors.fu03_contact[item.frame]:anchors[item.id];
            if(!targets?.some(p=>p.x===item.x&&p.y===item.y))throw Error("Unanchored "+JSON.stringify({item,time:state.time,targets, recent:hTrace.hits.slice(-2)}));
            if(item.id==="fu03_nova"&&hTrace.blasts.some(e=>e.life<=0&&state.time-e.at<.33))pulses++;
          }
        }else if(drawn.length)throw Error("FU03 visual bleed");
        if(film)await storeHorizonFrame(i,document.querySelector("#game").toDataURL("image/png").split(",")[1]);
      }
    }finally{SurvivorArt.draw=original;}
    return {states,trace:hTrace,types:[...types].sort(),pulses,
      still:film?null:document.querySelector("#game").toDataURL("image/png").split(",")[1]};
  },{film,kind,dense,reduce});
  if(result.still)await fs.writeFile(path.join(out,`${tag}-${kind}${reduce?"-reduce":test.tune?"-tuned":""}.png`),Buffer.from(result.still,"base64"));
  const {trace,states,types,pulses}=result;
  assert(states.every(row=>row.mode==="play"));
  if(kind==="fusion"){
    assert(states.every(row=>row.nodes.length===6&&!row.active.prism&&!row.active.gravity&&
      !row.evolved.prism&&!row.evolved.gravity&&row.fused.eventhorizon));
    assert(trace.launches.length>=6&&trace.hits.length>0&&trace.turns.length>0&&trace.pull.moves>0);
    assert(trace.launches.every(s=>s.fromNode&&s.source==="eventhorizon"&&s.budget===4&&Math.abs(s.speed-520)<1e-8));
    assert(trace.turns.every(s=>s.distance<210&&s.enemy!==s.target&&s.remaining>=0&&s.remaining<4&&
      Math.abs(Math.hypot(s.vx,s.vy)-520)<1e-8));
    for(const turn of trace.turns)assert(trace.hits.some(s=>s.id===turn.id&&s.enemy===turn.enemy&&s.at===turn.at));
    for(const end of trace.blasts.filter(e=>e.life<=0)){
      assert.equal(end.radius,end.pullRadius);
      assert(trace.blasts.some(start=>start.x===end.x&&start.y===end.y&&start.at<end.at&&start.life>0));
    }
    if(film)assert(trace.blasts.some(e=>e.life<=0));
    if(tag!=="old"){
      assert(types.includes("fu03_ring")&&types.includes("fu03_contact")&&types.includes("fu03_nova"));
      if(film)assert(pulses>0);
    }
  }
  return {trace,states,types,pulses};
}

async function ui(page,tag,size){
  const hud=await icon(page.locator("#loadout"),tag,[16,24,32]);
  await page.locator("#pauseBtn").click();await mode(page,"pause");
  const pause=await icon(page.locator("#rc3PauseActive"),tag,[32]);
  await page.locator("#leaveBtn").click();await mode(page,"results");await ready(page);
  const result=await icon(page.locator("#resultBuild"),tag,[24,32]);
  await page.locator("#r3ResultArchive").click();await page.locator('[data-pane="r3Fusions"]').click();
  const archive=await icon(page.locator("#r3Fusions"),tag,[32,64]);
  assert.equal(await page.locator("#r3Fusions .rc3-unknown img").count(),0);
  await page.locator("#r3Fusions button").filter({has:page.locator('img[src*="eventhorizon-"]')}).click();
  const detail=await icon(page.locator("#rc31ArchiveDetail"),tag,[64,96]);
  if(size[0]===821&&tag!=="old"){
    const video=page.locator('#rc31ArchiveDetail video[src$="eventhorizon-fusion.mp4"]');
    await video.locator("xpath=../summary").click();
    await video.evaluate(video=>video.play());
    await page.waitForFunction(video=>video.currentTime>.1&&video.videoWidth===640,await video.elementHandle());
  }
  return {tag,size,hud,pause,result,archive,detail};
}

async function run(browser,tag,url,test,size){
  const {page,errors}=await open(browser,url,size,test.reduce);
  try{
    const receipts=[];
    if(test.kind!=="base"){
      for(const id of ["kaleidoscope","collapse"])receipts.push(await award(page,tag,id));
      if(test.kind==="fusion")receipts.push(await award(page,tag,"eventhorizon",test.film?path.join(out,tag+"-card.png"):null));
    }
    if(test.tune){
      await page.evaluate(()=>SurvivorQA.horizonGate());await mode(page,"r5Gate");
      await page.locator("#r5Continue").click();await mode(page,"play");await ready(page);
      await page.evaluate(()=>SurvivorQA.horizonTune());
      await page.locator('#upgradeList [data-pick="0"]').click();await mode(page,"play");await ready(page);
    }
    let result;
    if(job==="ui")result=await ui(page,tag,size);
    else if(job==="perf"){
      await page.evaluate(()=>{SurvivorQA.horizonStage("fusion",true,false);window.hTrace=null;window.horizonHold=false;});
      await page.waitForTimeout(800);
      await page.evaluate(()=>window.hTiming=[]);
      await page.waitForTimeout(5500);
      const samples=await page.evaluate(()=>window.hTiming);
      assert(samples.length>210);
      const p95=values=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*.95)];
      result={tag,samples,frameP95:p95(samples.map(v=>v[0])),drawP95:p95(samples.map(v=>v[1])),
        long:[50,100,250].map(n=>samples.filter(v=>v[0]>n).length)};
    }else result={tag,receipts,...await collect(page,tag,test)};
    assert.deepEqual(errors,[]);
    return result;
  }finally{await page.close();}
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
  const report={job,engine,version:browser.version(),seed,rows:[]};
  await fs.mkdir(out,{recursive:true});
  try{
    if(job==="ui"||job==="perf"){
      const variants=job==="perf"?[...builds,builds[0]]:builds;
      for(const [tag,url] of variants)
        for(const size of job==="perf"?[sizes[2]]:engine==="chrome"?sizes:[sizes[0]])
          report.rows.push(await run(browser,tag,url,{kind:"fusion"},size));
    }else{
      const cases=job==="film"||job==="dense"?[{kind:"fusion",film:true,dense:job==="dense"}]:
        job==="source"?[{kind:"base"},{kind:"evo"}]:[{kind:"fusion",reduce:true},{kind:"fusion",tune:true}];
      for(const test of cases){
        const rows=[];
        for(const [tag,url] of builds)rows.push(await run(browser,tag,url,test,sizes[1]));
        const first=rows[0];
        for(const row of rows.slice(1)){
          assert.deepEqual(row.trace,first.trace,"real gameplay events");
          assert.deepEqual(row.states,first.states,"per-frame gameplay");
          assert.deepEqual(row.receipts,first.receipts);
        }
        const end=first.states.at(-1),t=first.trace;
        report.rows.push({...test,frames:first.states.length,summary:{projectiles:t.launches.length,hits:t.hits.length,
          refractions:t.turns.length,wellBlasts:t.blasts.length,collapses:t.blasts.filter(row=>row.life<=0).length,
          moves:t.pull.moves,enemies:end.enemies.length,damage:end.damage,upgrades:end.upgrades},
          trace:t,builds:rows.map(({tag,types,pulses,receipts})=>({tag,types,pulses,receipts}))});
      }
    }
    await fs.writeFile(path.join(out,`fu03-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
