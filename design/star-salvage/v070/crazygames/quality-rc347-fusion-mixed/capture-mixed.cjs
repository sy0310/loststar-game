/* Browser-only capture fixtures for the unchanged RC3.4.6 B game. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const scenes=require("./scenes.json");
const [url,out,job="film",only,engine="chrome"]=process.argv.slice(2);
const BUILD="0.7.0-rc3.4.6-b";
const FPS=24, FRAMES=264;
const SIZES=[[1280,720],[821,462]];
const waitMode=(page,state)=>page.waitForFunction(name=>SurvivorDemo.state()?.mode===name&&!SurvivorDemo.saving(),state);

function instrument(source){
  function swap(needle,change){
    assert.equal(source.split(needle).length,2,"Capture hook changed: "+needle);
    source=source.replace(needle,change);
  }
  swap("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA");
  swap('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.mixedHold) update(dt);');
  swap("      start: reset,",`
      start: reset,
      mixSetup(){
        g.time=94;
        return {activeCap:runRules().activeSlots,passiveCap:runRules().passiveSlots,
          recipes:FUSION.map(([one,two,id])=>({id,sources:[one,two],passives:[one,two].map(key=>EVO.find(r=>r[0]===key)[1])}))};
      },
      mixSlotLimit(id){
        const [, , result]=FUSION.find(row=>row[2]===id);
        const recipe=FUSION.find(row=>row[2]===result);
        const supports=recipe.slice(0,2).map(key=>EVO.find(r=>r[0]===key)[1]);
        const pool=availableUpgrades();
        return {used:Object.keys(g.passive),supports,supportOffered:supports.map(s=>pool.some(c=>c.id===s&&c.kind==="passive")),
          fusionOffered:pool.some(c=>c.id===id&&c.kind==="fusion"),validated:!!validateSnapshot(captureSnapshot())};
      },
      mixPrepare(kind,id) {
        const ranks=kind==="active"?g.active:g.passive;
        const cap=kind==="active"?activeMaximum():passiveMaximum();
        const choices=[];
        while((ranks[id]||0)<cap){
          const card=availableUpgrades().find(c=>c.kind===kind&&c.id===id);
          if(!card||!isLegalUpgrade(card))throw Error("Illegal prerequisite "+kind+" "+id);
          choices.push(card.level);
          applyEquipmentUpgrade(card);
        }
        return choices;
      },
      mixReward(id,kind){
        g.enemy=[];
        const boss=spawnEnemy("boss");
        if(!boss)throw Error("Could not stage actual reward Boss");
        hurtEnemy(boss,boss.hp*40,false,"pulse");
        if(!openBossReward())throw Error("Boss reward missing");
        const index=g.presented.findIndex(c=>c.kind===kind&&c.id===id&&isLegalUpgrade(c));
        const recipe=kind==="fusion"?FUSION.find(row=>row[2]===id).slice(0,2):null;
        const missing=recipe?recipe.map(key=>{
          const evolved={...g.evolved};delete evolved[key];
          return !availableUpgrades({...g,evolved}).some(c=>c.id===id);
        }):[];
        return {index,source:g.upgradeSource?.kind,reward:g.upgradeSource?.id,
          offered:g.presented.map(c=>c.id),missing,recipe};
      },
      mixLoad(){
        const game=validateSnapshot(captureSnapshot()).game;
        return {active:{...game.active},evolved:{...game.evolved},fused:{...game.fused},passive:{...game.passive}};
      },
      mixGate(){g.time=900;return r5ReachGate();},
      mixTune(id){
        g.level=24;
        const card=availableUpgrades().find(c=>c.kind==="r5Growth"&&c.id===id);
        if(!card||!isLegalUpgrade(card))throw Error("No legal endless tuning "+id);
        // Present an actual eligible EG2R option in this isolated fixture.
        g.presented=[card];setMode("upgrade");renderUpgrades(true);
      },
      mixStage(scene,key){
        g.time=r5Open()?1200:scene.time;
        g.enemy=[];g.shots=[];g.enemyShots=[];g.salvos=[];g.beams=[];g.arcs=[];g.rings=[];
        g.wells=[];g.bursts=[];g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.celebration=null;
        g.spawnTime=1000;g.upgradeGrace=25;g.anomalySeen=true;g.xp=0;g.r5.nextSpecial=g.time+50;
        g.encounters.seen=g.encounters.schedule.filter(row=>row.at<=g.time+22).map(row=>row.kind);
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time+22).map(row=>row.type+":"+row.at);
        g.p.hp=g.p.maxhp;g.p.inv=0;g.p.shield=0;g.p.shieldCooldown=0;g.p.vx=0;g.p.vy=0;
        g.camera.x=g.p.x;g.camera.y=g.p.y;g.camera.lookX=0;g.camera.lookY=0;
        g.attackClock={cannon:.03,drone:.15,prism:.14,gravity:.62};
        g.metrics.damage={};g.metrics.shots={};g.metrics.shieldsBlocked=0;g.metrics.shipDamage=0;
        g.metrics.refractions=0;g.metrics.repaired=0;
        window.mixEvents={hiveHits:[],chains:[],bladeContacts:[],blasts:[],guard:[],charge:[],rails:[],hull:[],shots:[],phases:[]};
        const player=g.p;
        const sites=key==="gold"
          ? [[143,5],[193,7],[242,8],[310,11],[208,-44],[244,52],[273,-42],[126,87],[155,-125],[-167,48],[-215,-73],[-127,-152]]
          : [[147,26],[191,23],[228,30],[270,39],[110,43],[143,73],[116,-79],[175,-82],[-150,40],[-134,-81],[-164,114],[-72,159]];
        for(let i=sites.length;i<scene.count;i++){
          const angle=i*2.399963, radius=134+(i%6)*25;
          sites.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);
        }
        if(scene.boss){
          const boss=spawnEnemy("boss",1,"hunter","ark");
          const x=player.x+269,y=player.y+30;
          Object.assign(boss,{x,y,hp:43500,maxhp:85500,barrier:0,fire:1.1,aim:Math.PI});
        }
        sites.slice(0,scene.count-Number(scene.boss)).forEach(([x,y],i)=>{
          const enemy=spawnEnemy(i%11===9?"ranger":i%10===7?"tank":"skimmer");
          if(!enemy)throw Error("Enemy capacity reached "+i);
          const hp=key==="boss"?10500:key==="orbit"?10200:16800;
          Object.assign(enemy,{x:player.x+x,y:player.y+y,hp,maxhp:hp,speed:key==="boss"?10:13,
            fire:key==="boss"?1.35+(i%7)*.33:8+(i%5)*.22});
        });
        $("toast").classList.remove("visible");updateHud(true);render();
      },
      mixInput(x,y){
        g.keys={};
        if(x>0)g.keys.arrowright=true;
        if(x<0)g.keys.arrowleft=true;
        if(y>0)g.keys.arrowdown=true;
        if(y<0)g.keys.arrowup=true;
      },
      mixNeedle(angle){
        return hostileShot({x:g.p.x+Math.cos(angle)*42,y:g.p.y+Math.sin(angle)*42},angle+Math.PI,310,{damage:10});
      },
      mixPaint(){updateHud(true);render();},
      mixState(){
        return {time:g.time,mode:g.mode,stage:g.r5.phase,seed,gameSeed:g.seed,visualSeed:g.visualSeed,
          active:{...g.active},evolved:{...g.evolved},fused:{...g.fused},passive:{...g.passive},
          player:[g.p.x,g.p.y,g.p.hp,g.p.maxhp,g.p.shield,g.p.shieldCooldown,g.p.inv],
          damage:{...g.metrics.damage},shots:{...g.metrics.shots},upgrades:{...g.r5.upgrades},
          blocks:g.metrics.shieldsBlocked,shipDamage:g.metrics.shipDamage,repaired:g.metrics.repaired||0,
          refractions:g.metrics.refractions,kills:g.kills,cooldowns:{...g.attackClock},
          enemies:g.enemy.filter(e=>e.hp>0).map(e=>[e.id,e.t,e.x,e.y,e.hp,e.maxhp,e.disabled]),
          wells:g.wells.map(w=>[w.x,w.y,w.radius,w.t,w.clock,w.fused]),
          hostile:g.enemyShots.map(s=>[s.x,s.y,s.vx,s.vy,s.kind]),
          bolts:g.shots.map(s=>[s.x,s.y,s.vx,s.vy,s.kind,s.source]),
          drones:g.fused.thunderhive?droneNodes().length:0,prismNodes:prismNodes().length};
      },`);
  swap('    ring(x, y, radius, color, 0.32);',`
    if(window.mixEvents&&["eventhorizon","blastwheel"].includes(source))
      mixEvents.blasts.push({at:g.time,source,x,y,radius,damage,stage:source==="eventhorizon"?presentation:"contact"});
    ring(x, y, radius, color, 0.32);`);
  swap('    let origin = { x, y };',`
    let origin = { x, y };
    const hiveTrace=window.mixEvents&&sourceKind==="thunderhive"?{at:g.time,x,y,source:first?.id,count,range,jumps:[]}:null;
    if(hiveTrace)mixEvents.chains.push(hiveTrace);`);
  swap('      excluded.add(target);',`
      if(hiveTrace)hiveTrace.jumps.push({from:[origin.x,origin.y],to:[target.x,target.y],id:target.id});
      excluded.add(target);`);
  swap('        if (enemy.hp < preHitHull && window.SurvivorFU01.isShot(shot)) window.SurvivorFU01.contact(g,shot,enemy);',`
        if(window.mixEvents&&enemy.hp<preHitHull&&shot.kind==="hive")mixEvents.hiveHits.push({at:g.time,id:enemy.id,x:enemy.x,y:enemy.y});
        if (enemy.hp < preHitHull && window.SurvivorFU01.isShot(shot)) window.SurvivorFU01.contact(g,shot,enemy);`);
  swap('            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);',`
            if(window.mixEvents&&g.fused.blastwheel)mixEvents.bladeContacts.push({at:g.time,x,y,index,count,radius,enemy:enemy.id});
            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);`);
  swap('      window.SurvivorFU04.block(g,g.rings.at(-1));',`
      if(window.mixEvents&&g.fused.ionbastion)mixEvents.guard.push({at:g.time,x:g.p.x,y:g.p.y,
        radius:g.rings.at(-1).to,cooldown:g.p.shieldCooldown,hp:g.p.hp});
      window.SurvivorFU04.block(g,g.rings.at(-1));`);
  swap('        window.SurvivorFU04.recharged(g);',`
        if(window.mixEvents&&g.fused.ionbastion)mixEvents.charge.push({at:g.time,shield:g.p.shield});
        window.SurvivorFU04.recharged(g);`);
  swap('    g.metrics.shipDamage += damage;',`
    if(window.mixEvents)mixEvents.hull.push({at:g.time,damage,hp:g.p.hp,cooldown:g.p.shieldCooldown});
    g.metrics.shipDamage += damage;`);
  swap('    if (source === "ionbastion") window.SurvivorFU04.fired(g,g.beams.at(-1),heading,counter);',`
    if(window.mixEvents&&source==="ionbastion")mixEvents.rails.push({at:g.time,from:[g.p.x,g.p.y],to:[x,y],
      target:target.id,counter,damage,hits:0});
    if (source === "ionbastion") window.SurvivorFU04.fired(g,g.beams.at(-1),heading,counter);`);
  swap('        if (source === "ionbastion" && enemy.hp<hullBeforeRail)',`
        if(window.mixEvents&&source==="ionbastion"&&enemy.hp<hullBeforeRail)mixEvents.rails.at(-1).hits++;
        if (source === "ionbastion" && enemy.hp<hullBeforeRail)`);
  swap('            if (window.SurvivorFU03.crystal(shot)) window.SurvivorFU03.turn(g,shot,g.rings.at(-1));',`
            if(window.mixEvents&&shot.source==="eventhorizon")mixEvents.shots.push({at:g.time,from:[shot.x,shot.y],
              next:[shot.vx,shot.vy],target:target.id,remaining:shot.bounces});
            if (window.SurvivorFU03.crystal(shot)) window.SurvivorFU03.turn(g,shot,g.rings.at(-1));`);
  swap('    if (enemy.hp > 0 && enemy.hp < enemy.maxhp / 2 && enemy.hp + damage >= enemy.maxhp / 2)\n      worldBossSignal(enemy, "phase");',`
    if (enemy.hp > 0 && enemy.hp < enemy.maxhp / 2 && enemy.hp + damage >= enemy.maxhp / 2){
      if(window.mixEvents&&enemy.t==="boss")mixEvents.phases.push({at:g.time,id:enemy.id,x:enemy.x,y:enemy.y,hp:enemy.hp,max:enemy.maxhp});
      worldBossSignal(enemy, "phase");
    }`);
  if(job==="perf")swap("    render();\n    raf = requestAnimationFrame(loop);",`
    const drawStart=performance.now();
    render();
    if(window.mixTiming)mixTiming.push([elapsed*1000,performance.now()-drawStart,g.enemy.length]);
    raf = requestAnimationFrame(loop);`);
  return source;
}

async function icons(page,selector,ids){
  return page.locator(selector+" img").evaluateAll(async(images,ids)=>{
    const found=[];
    for(const image of images){
      await image.decode();
      const match=image.currentSrc.match(/\/rc32\/([a-z]+)-(\d+)\.png$/);
      if(!match||!ids.includes(match[1]))continue;
      const box=image.getBoundingClientRect(), css=getComputedStyle(image);
      found.push({id:match[1],pixels:image.naturalWidth,display:[box.width,box.height],box:[box.x,box.y,box.right,box.bottom],
        pixelated:css.imageRendering==="pixelated",visible:box.x>=0&&box.y>=0&&box.right<=innerWidth+1&&box.bottom<=innerHeight+1});
    }
    return found;
  },ids);
}

async function equip(page,scene){
  const rules=await page.evaluate(()=>SurvivorQA.mixSetup());
  assert.deepEqual([rules.activeCap,rules.passiveCap],[6,6]);
  assert.equal(new Set(rules.recipes.flatMap(r=>r.passives)).size,8);
  const receipts=[],prerequisites=[];
  const evolutions={drone:"hunterswarm",arc:"chainstorm",missile:"meteorbarrage",blade:"spiralsaw",
    prism:"kaleidoscope",gravity:"collapse",cannon:"piercebeam",shield:"reactiveaegis"};
  async function claim(id,kind){
    const reward=await page.evaluate(([id,kind])=>SurvivorQA.mixReward(id,kind),[id,kind]);
    assert(reward.index>=0&&reward.source==="boss"&&reward.missing.every(Boolean),JSON.stringify(reward));
    const card=page.locator(`#upgradeList [data-pick="${reward.index}"]`);
    const iconsShown=await icons(card,".ico",[id]);
    assert(iconsShown.length===1&&iconsShown[0].visible,JSON.stringify({id,iconsShown}));
    await card.click();
    await waitMode(page,"play");
    const received=await page.evaluate(([id,kind])=>SurvivorDemo.state().metrics.events.find(e=>e.kind===kind&&e.id===id),[id,kind]);
    assert(received&&received.rewardId===reward.reward);
    receipts.push({id,kind,offered:reward.offered,reward:reward.reward,missing:reward.missing});
  }
  for(const fusion of scene.fusions){
    const recipe=rules.recipes.find(r=>r.id===fusion);
    for(let i=0;i<2;i++){
      for(const [kind,id] of [["active",recipe.sources[i]],["passive",recipe.passives[i]]]){
        const levels=await page.evaluate(([kind,id])=>SurvivorQA.mixPrepare(kind,id),[kind,id]);
        prerequisites.push({kind,id,levels});
      }
      await claim(evolutions[recipe.sources[i]],"evo");
    }
    await claim(fusion,"fusion");
    const legal=await page.evaluate(()=>SurvivorQA.mixLoad());
    assert(legal.fused[fusion]&&recipe.sources.every(id=>!legal.active[id]&&!legal.evolved[id]));
  }
  if(scene.extra){
    const levels=await page.evaluate(id=>SurvivorQA.mixPrepare("active",id),scene.extra);
    prerequisites.push({kind:"active",id:scene.extra,levels});
  }
  const load=await page.evaluate(()=>SurvivorQA.mixLoad());
  const limit=scene.fusions.length===3?await page.evaluate(()=>SurvivorQA.mixSlotLimit("thunderhive")):null;
  if(limit)assert(limit.used.length===6&&limit.supportOffered.every(x=>!x)&&!limit.fusionOffered&&limit.validated);
  return {rules,receipts,prerequisites,load,limit};
}

async function run(browser,key,scene,size){
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400&&new URL(r.url()).origin===new URL(url).origin)errors.push(r.url());});
  try{
    await page.addInitScript(seed=>{
      const random=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1){a[0]=seed;return a;}return random(a);};
    },scene.seed);
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:instrument(await response.text())});
    });
    await page.goto(url+"?lang=zh");
    await page.waitForFunction(()=>window.SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    assert.equal(await page.evaluate(()=>SurvivorBuild.version),BUILD);
    await page.evaluate(()=>window.mixedHold=true);
    await page.locator("#startBtn").click();await waitMode(page,"play");
    const load=await equip(page,scene);
    if(job==="tune"){
      await page.evaluate(()=>SurvivorQA.mixGate());await waitMode(page,"r5Gate");
      await page.locator("#r5Continue").click();await waitMode(page,"play");
      await page.evaluate(()=>SurvivorQA.mixTune("r5Tune-ionbastion"));
      await page.locator('#upgradeList [data-pick="0"]').click();await waitMode(page,"play");
      assert.equal(await page.evaluate(()=>SurvivorDemo.state().r5.upgrades["r5Tune-ionbastion"]),1);
    }
    await page.evaluate(([scene,key])=>SurvivorQA.mixStage(scene,key),[scene,key]);
    const ids=[...Object.keys(load.load.active),...scene.fusions].sort();
    const hud=await icons(page,"#loadout",ids);
    assert.deepEqual(hud.map(x=>x.id).sort(),ids);
    assert(hud.every(x=>x.visible&&x.pixelated));
    await page.locator("#pauseBtn").click();await waitMode(page,"pause");
    const pause=await icons(page,"#rc3PauseActive",ids);
    assert.deepEqual(pause.map(x=>x.id).sort(),ids);
    await page.locator("#resumeBtn").click();await waitMode(page,"play");

    if(job==="perf"){
      await page.evaluate(()=>{window.mixEvents=null;window.mixedHold=false;});
      await page.waitForTimeout(900);
      await page.evaluate(()=>window.mixTiming=[]);
      await page.waitForTimeout(5500);
      const samples=await page.evaluate(()=>window.mixTiming);
      assert(samples.length>200);
      const p95=values=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*.95)];
      assert.deepEqual(errors,[]);
      return {size,samples,frameP95:p95(samples.map(s=>s[0])),renderP95:p95(samples.map(s=>s[1])),
        tails:[50,100,250].map(limit=>samples.filter(s=>s[0]>limit).length)};
    }

    const folder=path.join(out,`${key}-${width}`);
    if(job==="film"){
      await fs.mkdir(folder,{recursive:true});
      await page.exposeFunction("mixedFrame",frame=>page.screenshot({path:path.join(folder,String(frame).padStart(4,"0")+".png")}).then(()=>{}));
    }
    const evidence=await page.evaluate(async ({record,key,frames,fps})=>{
      const qa=SurvivorQA,trace=[];
      for(let i=0;i<frames;i++){
        if(key!=="orbit"&&[18,49,130,163,243].includes(i))qa.mixNeedle(i===130?2.1:0);
        if(i>=83&&i<97)qa.mixInput(0,-1);
        else if(i>=110&&i<122)qa.mixInput(-1,0);
        else if(i>=177&&i<193)qa.mixInput(0,1);
        else if(i>=204&&i<218)qa.mixInput(1,0);
        else qa.mixInput(0,0);
        qa.step(1/fps);
        const state=qa.mixState();
        if(state.mode!=="play")throw Error("Capture stopped "+i+" "+state.mode+" HP="+state.player[2]);
        trace.push(state);
        if(record){qa.mixPaint();await mixedFrame(i);}
      }
      return {trace,events:mixEvents};
    },{record:job==="film",key,frames:FRAMES,fps:FPS});
    const {trace,events}=evidence, last=trace.at(-1), first=trace[0];
    assert.equal(first.enemies.length,scene.count);
    for(const id of scene.fusions)assert(last.damage[id]>0,"Missing real damage "+id);
    if(scene.fusions.includes("thunderhive")){
      assert(trace.every(f=>f.drones===6)&&events.chains.some(c=>c.jumps.length));
      assert(events.chains.every(c=>events.hiveHits.some(h=>h.id===c.source&&h.at===c.at&&h.x===c.x&&h.y===c.y)));
    }
    if(scene.fusions.includes("blastwheel")){
      const blasts=events.blasts.filter(b=>b.source==="blastwheel");
      assert(blasts.length>0&&blasts.length===events.bladeContacts.length);
      assert(blasts.every((b,i)=>b.x===events.bladeContacts[i].x&&b.y===events.bladeContacts[i].y&&
        events.bladeContacts[i].count===8&&b.radius===59));
    }
    if(scene.fusions.includes("eventhorizon")){
      assert(trace.every(f=>f.prismNodes===6)&&events.shots.length>0);
      const blasts=events.blasts.filter(b=>b.source==="eventhorizon");
      assert(blasts.some(b=>b.stage==="collapse"));
      assert(blasts.filter(b=>b.stage==="collapse").every(b=>blasts.some(a=>a.stage==="deploy"&&a.x===b.x&&a.y===b.y)));
    }
    if(scene.fusions.includes("ionbastion")){
      assert(events.guard.length&&events.rails.some(r=>r.counter)&&events.rails.some(r=>!r.counter&&r.hits>1));
      assert(events.charge.some(r=>r.at>events.guard[0].at));
    }
    if(scene.boss&&job!=="tune")assert(events.phases.length>0&&trace.some(row=>row.hostile.length>0)&&last.repaired>0);
    assert.deepEqual(errors,[]);
    return {size,...load,hud,pause,...evidence};
  }finally{await page.close();}
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
  const report={build:BUILD,review:"RC3.4.7",engine,version:browser.version(),fps:FPS,frames:FRAMES,groups:{}};
  await fs.mkdir(out,{recursive:true});
  try{
    for(const [key,scene] of Object.entries(scenes)){
      if(only&&only!==key)continue;
      if(job==="perf"){
        report.groups[key]=[];
        for(const size of SIZES)report.groups[key].push(await run(browser,key,scene,size));
        continue;
      }
      const results=await Promise.all(SIZES.map(size=>run(browser,key,scene,size)));
      const [full,compact]=results;
      const mismatch=full.trace.findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(compact.trace[i]));
      assert.equal(mismatch,-1,JSON.stringify({key,frame:mismatch,full:full.trace[mismatch],compact:compact.trace[mismatch]}));
      assert.deepEqual(full.events,compact.events);
      assert.deepEqual(full.receipts,compact.receipts);
      const {trace,events}=full,last=trace.at(-1),first=trace[0];
      const at=predicate=>trace.findIndex(predicate);
      report.groups[key]={...scene,receipts:full.receipts,prerequisites:full.prerequisites,load:full.load,rules:full.rules,limit:full.limit,
        summary:{damage:last.damage,hiveHits:events.hiveHits.length,jumps:events.chains.reduce((n,c)=>n+c.jumps.length,0),
          bladeContacts:events.bladeContacts.length,refractions:events.shots.length,collapses:events.blasts.filter(b=>b.stage==="collapse").length,
          blocks:events.guard.length,hullHits:events.hull.length,rails:events.rails.length,counters:events.rails.filter(r=>r.counter).length,
          recharge:events.charge.filter(r=>r.at>(events.guard[0]?.at??Infinity)).length,
          repaired:last.repaired,minimumHull:Math.min(...trace.map(f=>f.player[2])),bossPhaseAt:events.phases[0]?.at??null,
          highestHostiles:Math.max(...trace.map(f=>f.hostile.length)),initialEnemies:first.enemies.length,
          stage:last.stage,upgrades:last.upgrades},
        frames:{firstBlock:at(v=>v.blocks>0),firstRefraction:at(v=>v.refractions>0),firstWell:at(v=>v.wells.length>0),
          bossPhase:at(v=>v.enemies.some(e=>e[1]==="boss"&&e[4]<e[5]/2))},
        crossViewportFrames:trace.length,hud:{full:full.hud,compact:compact.hud},pause:{full:full.pause,compact:compact.pause}};
      console.log(key,JSON.stringify(report.groups[key].summary));
      const compactTrace=trace.map(row=>"    "+JSON.stringify(row)).join(",\n");
      await fs.writeFile(path.join(out,`${key}-${job}-trace.json`),'{ "frames": [\n'+compactTrace+
        '\n], "events": '+JSON.stringify(events,null,2)+'\n}\n');
    }
    await fs.writeFile(path.join(out,`${only||"mixed"}-${job}-${engine}.json`),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
