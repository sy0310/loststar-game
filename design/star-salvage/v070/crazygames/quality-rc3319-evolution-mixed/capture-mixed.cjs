/* Review-only browser probes. Serve the byte-for-byte signed ZIP on its own origin. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {chromium,webkit} = require("@playwright/test");
const scenes = require("./scenes.json");

const [url,out,kind="film",only,engine="chrome"] = process.argv.slice(2);
const FPS=24;
const FRAMES=264;
const INITIAL="0.7.0-rc3.3.18-a";
const sizeSet=[[1280,720],[821,462]];
const damageKey=id=>id==="hunterswarm"?"drone":id;
const sampleFrames=[17,30,48,66,78,99,125,145,161,192,219,248];

function instrument(source) {
  function swap(body,needle,replacement) {
    assert.equal(body.split(needle).length,2,"QA hook drift: "+needle);
    return body.replace(needle,replacement);
  }
  let body=swap(source,"  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA");
  body=swap(body,'if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.mixedHold) update(dt);');
  return swap(body,"      start: reset,",`      start: reset,
      recipes: () => EVO.map(([base,passive,evolution])=>({base,passive,evolution,name:NAMES[evolution]})),
      cap: () => ({active:runRules().activeSlots,passive:runRules().passiveSlots}),
      beginLoadout() { g.active={};g.passive={};g.evolved={};g.fused={};g.time=60; },
      awardEvolution(base) {
        const [,passive,evolution]=EVO.find(row=>row[0]===base);
        if(!availableUpgrades().some(card=>card.id===base&&card.kind==="active")) throw Error("Illegal slot "+base);
        if(!availableUpgrades().some(card=>card.id===passive&&card.kind==="passive")) throw Error("Illegal slot "+passive);
        applyEquipmentUpgrade({kind:"active",id:base,level:activeMaximum()});
        applyEquipmentUpgrade({kind:"passive",id:passive,level:passiveMaximum()});
        let reward=null;
        if(!g.bossRewards.ids.length){
          const boss=spawnEnemy("boss");
          hurtEnemy(boss,boss.hp*12,false,"pulse");
          if(!g.bossRewards.pending.some(row=>row.id===boss.id)||!openBossReward()) throw Error("Boss reward missing");
          reward=boss.id;
        } else {
          g.upgradeGrace=0;
          awardXP(g.xpNext-g.xp);
          if(g.mode!=="upgrade") throw Error("Level reward missing");
        }
        const choices=g.presented;
        const index=choices.findIndex(card=>card.id===evolution&&card.kind==="evo"&&isLegalUpgrade(card));
        if(index<0) throw Error("Evolution missing: "+evolution+" / "+choices.map(card=>card.id).join(","));
        return {evolution,name:NAMES[evolution],index,reward,kind:g.upgradeSource?.kind||"level"};
      },
      stage(scene, key) {
        g.time=scene.time;
        g.enemy=[];g.shots=[];g.enemyShots=[];g.salvos=[];g.beams=[];g.arcs=[];g.rings=[];
        g.wells=[];g.bursts=[];g.particles=[];g.texts=[];g.hazards=[];g.pickups=[];g.celebration=null;
        g.spawnTime=1000;g.upgradeGrace=25;g.anomalySeen=true;g.xp=0;
        g.encounters.seen=g.encounters.schedule.filter(row=>row.at<=g.time+12).map(row=>row.kind);
        g.p.hp=g.p.maxhp;g.p.inv=0;g.p.shield=0;g.p.shieldCooldown=0;g.p.vx=0;g.p.vy=0;
        g.camera.x=g.p.x;g.camera.y=g.p.y;g.camera.lookX=0;g.camera.lookY=0;
        g.attackClock={cannon:.03,drone:.15,arc:.25,missile:.33,prism:.14,gravity:.46};
        g.milestoneSeen=B.assault.milestones.filter(row=>row.at<=g.time+12).map(row=>row.type+":"+row.at);
        g.metrics.damage={};g.metrics.shots={};g.metrics.shieldsBlocked=0;g.metrics.shipDamage=0;g.metrics.refractions=0;
        const ship=g.p;
        const positions=key==="line"
          ? [[195,-28],[235,-37],[262,-44],[244,22],[145,-125],[190,-155],[84,167],[214,155],[-207,-74],[-235,37],[-152,-157]]
          : [[80,-38],[66,65],[-78,35],[-84,-28],[132,35],[122,-72],[73,-141],[170,118],[-168,115],[-206,-67],[-115,-145]];
        for(let i=positions.length;i<scene.count;i++){
          const angle=i*2.399963;
          const radius=(key==="line"?166:138)+(i%5)*32;
          positions.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);
        }
        if(scene.boss){
          const boss=spawnEnemy("boss",1,"hunter","ark");
          Object.assign(boss,{x:ship.x+154,y:ship.y+30,hp:20800,maxhp:41000,barrier:0,fire:.9,aim:Math.PI});
        }
        positions.slice(0,scene.count).forEach(([x,y],i)=>{
          const type=i%9===8?"ranger":i%7===6?"wisp":i%13===12?"tank":"skimmer";
          const target=spawnEnemy(type);
          if(!target) throw Error("Enemy cap");
          const hp=key==="line"?760:key==="guard"?880:900;
          Object.assign(target,{x:ship.x+x,y:ship.y+y,hp,maxhp:hp,fire:1+(i%5)*.53});
        });
        $("toast").classList.remove("visible");
        updateHud(true);render();
      },
      mixedReinforce(key,detail) {
        const line=key==="line";
        for(let i=0;i<(line?12:9);i++){
          const angle=i*2.399963+detail;
          const reach=(line?175:122)+(i%4)*24;
          const target=spawnEnemy(i%6===5?"ranger":i%5===4?"tank":"skimmer");
          if(!target) throw Error("Reinforcement cap");
          const hp=line?1000:1100;
          Object.assign(target,{x:g.p.x+Math.cos(angle)*reach,y:g.p.y+Math.sin(angle)*reach,
            hp,maxhp:hp,fire:1.1+(i%3)*.4});
        }
      },
      mixedInput(x,y) {
        g.keys={};
        if(x>0) g.keys.arrowright=true;
        if(x<0) g.keys.arrowleft=true;
        if(y>0) g.keys.arrowdown=true;
        if(y<0) g.keys.arrowup=true;
      },
      mixedHostile(angle) {
        return hostileShot({x:g.p.x+Math.cos(angle)*104,y:g.p.y+Math.sin(angle)*104},angle+Math.PI,235);
      },
      markMixed() { updateHud(true);render(); },
      mixedMetrics() {
        return {
          time:g.time,mode:g.mode, seed:g.seed,visualSeed:g.visualSeed,
          active:{...g.active},passive:{...g.passive},evolved:{...g.evolved},fused:{...g.fused},
          player:[g.p.x,g.p.y,g.p.hp,g.p.maxhp,g.p.shield,g.p.shieldCooldown],
          damage:{...g.metrics.damage},shots:{...g.metrics.shots},
          blocks:g.metrics.shieldsBlocked,shipDamage:g.metrics.shipDamage,refractions:g.metrics.refractions,
          enemies:g.enemy.filter(enemy=>enemy.hp>0).map(({id,t,x,y,hp,maxhp,disabled})=>[id,t,x,y,hp,maxhp,disabled]),
          wells:g.wells.map(({x,y,radius,clock,t})=>[x,y,radius,clock,t]),
          hostiles:g.enemyShots.length,kills:g.kills,arcs:g.arcs.length,
          evolvedDroneShots:g.shots.filter(shot=>shot.kind==="drone"&&shot.evolvedAtLaunch).length,
          drones:g.active.drone?droneNodes().length:0,
        };
      },`);
}

async function boot(page,scene) {
  await page.addInitScript(seed=>{
    const random=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=array=>{
      if(array instanceof Uint32Array&&array.length===1){array[0]=seed;return array;}
      return random(array);
    };
  },scene.seed);
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:instrument(await response.text())});
  });
  await page.goto(url+"?lang=zh",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.SurvivorDemo?.ready()&&!SurvivorDemo.saving());
  assert.equal(await page.evaluate(()=>SurvivorBuild.version),INITIAL);
  await page.evaluate(()=>window.mixedHold=true);
  await page.locator("#startBtn").click();
  await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
}

async function icons(page,selector,valid) {
  return page.locator(selector+" img").evaluateAll(async (images,valid)=>{
    const entries=[];
    for(const image of images){
      const id=image.src.match(/\/rc32\/([a-z]+)-(\d+)\.png$/);
      if(!id||!valid.includes(id[1])) continue;
      await image.decode();
      const box=image.getBoundingClientRect();
      entries.push({id:id[1],url:new URL(image.currentSrc).pathname,size:image.naturalWidth,
        rendered:[box.width,box.height],onScreen:box.left>=0&&box.right<=innerWidth+1&&box.top>=0&&box.bottom<=innerHeight+1,
        objectFit:getComputedStyle(image).objectFit,pixelated:getComputedStyle(image).imageRendering==="pixelated"});
    }
    return entries;
  },valid);
}

async function equip(page,scene) {
  const recipes=await page.evaluate(()=>SurvivorQA.recipes());
  assert.equal(recipes.length,8);
  assert.deepEqual(await page.evaluate(()=>SurvivorQA.cap()),{active:6,passive:6});
  await page.evaluate(()=>SurvivorQA.beginLoadout());
  const receipts=[];
  for(const base of scene.gear){
    const reward=await page.evaluate(base=>SurvivorQA.awardEvolution(base),base);
    assert.equal(reward.kind,receipts.length?"level":"boss");
    const card=page.locator(`#upgradeList [data-pick="${reward.index}"]`);
    await card.locator('img[src*="'+reward.evolution+'-"]').first().waitFor({state:"visible"});
    const art=await icons(card,".ico",[reward.evolution]);
    assert.equal(art.length,1);
    assert(art[0].onScreen&&art[0].pixelated);
    await card.click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const receipt=await page.evaluate(id=>SurvivorDemo.state().metrics.events.find(row=>row.kind==="evo"&&row.id===id),reward.evolution);
    assert.equal(receipt.rewardId,reward.reward);
    receipts.push({...recipes.find(row=>row.base===base),image:art[0],reward:reward.reward,source:reward.kind});
  }
  return receipts;
}

async function capture(browser,key,scene,size,record) {
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400&&new URL(response.url()).origin===new URL(url).origin)
      errors.push(response.status()+" "+response.url());
  });
  try {
    await boot(page,scene);
    const receipts=await equip(page,scene);
    const ids=receipts.map(row=>row.evolution);
    const folder=path.join(out,`${key}-${width}`);
    await fs.mkdir(folder,{recursive:true});
    await page.evaluate(([key,scene])=>SurvivorQA.stage(scene,key),[key,scene]);
    const hud=await icons(page,"#loadout",ids);
    assert.deepEqual(hud.map(row=>row.id).sort(),ids.slice().sort());
    assert(hud.every(row=>row.onScreen&&row.pixelated&&row.rendered[0]>0));
    await page.locator("#pauseBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="pause");
    const pause=await icons(page,"#rc3PauseActive",ids);
    assert.deepEqual(pause.map(row=>row.id).sort(),ids.slice().sort());
    const resume=page.locator("#resumeBtn");
    assert(await resume.isVisible());
    await resume.click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());

    if(record){
      await page.exposeFunction("mixedFrame",frame=>page.screenshot({
        path:path.join(folder,String(frame).padStart(4,"0")+".png"),
      }).then(()=>{}));
    }
    const trace=await page.evaluate(async ({key,record,sampleFrames,allFrames,frames,fps})=>{
      const qa=SurvivorQA;
      const timeline=[];
      for(let i=0;i<frames;i++){
        if(key==="line"&&[70,164,224].includes(i)) qa.mixedReinforce(key,i/96);
        if(key==="guard"&&[138,213].includes(i)) qa.mixedReinforce(key,i/80);
        if(key!=="line"&&[4,101,202].includes(i)&&!qa.mixedHostile(i===101?2.7:-.40))
          throw Error("Enemy projectile rejected");
        // Inputs move away from the closest lane, then sweep back for a second contact window.
        if(i<31) qa.mixedInput(0,0);
        else if(i<82) qa.mixedInput(-1,0);
        else if(i<126) qa.mixedInput(0,-1);
        else if(i<171) qa.mixedInput(1,0);
        else if(i<218) qa.mixedInput(0,1);
        else qa.mixedInput(-1,0);
        qa.step(1/fps);
        const state=qa.mixedMetrics();
        if(state.mode!=="play") throw Error("Battle stopped "+i+" "+state.mode+" HP="+state.player[2]);
        timeline.push(state);
        if(record&&(allFrames||sampleFrames.includes(i))){
          qa.markMixed();
          await window.mixedFrame(i);
        }
      }
      return timeline;
    },{key,record,allFrames:width===1280,frames:FRAMES,fps:FPS,sampleFrames});
    const last=trace.at(-1);
    assert.equal(trace[0].enemies.length,scene.count+Number(scene.boss));
    assert(trace.every(row=>Object.keys(row.active).length===ids.length&&Object.keys(row.fused).length===0));
    assert(trace.every(row=>row.player[2]>0));
    assert(Math.abs(last.time-scene.time-FRAMES/FPS)<1e-6);
    for(const id of ids) assert(last.damage[damageKey(id)]>0,key+" no actual damage for "+id);
    if(ids.includes("hunterswarm")) {
      assert(trace.every(frame=>frame.drones===4));
      assert(trace.some(frame=>frame.evolvedDroneShots>0));
    }
    if(scene.boss) assert(trace.some(row=>row.enemies.some(e=>e[1]==="boss"&&e[4]<e[5]*.5)));
    if(scene.gear.includes("shield")) {
      assert(last.blocks>0);
      assert(trace.some(row=>row.blocks>0&&row.player[4]>0),"No real shield refill");
    }
    assert.deepEqual(errors,[]);
    return {receipts,hud,pause,trace};
  } finally {
    await page.close();
  }
}

async function main(){
  const browser=engine==="webkit"?await webkit.launch():await chromium.launch(engine==="edge"
    ?{executablePath:process.env.MIX_EDGE}:{channel:"chrome"});
  try {
    await fs.mkdir(out,{recursive:true});
    const result={build:INITIAL,engine,browser:browser.version(),fps:FPS,frames:FRAMES,groups:{}};
    for(const [key,scene] of Object.entries(scenes)){
      if(only&&only!==key) continue;
      const [wide,narrow]=sizeSet;
      const full=await capture(browser,key,scene,wide,kind==="film");
      const compact=await capture(browser,key,scene,narrow,kind==="film");
      const firstDifference=full.trace.findIndex((row,i)=>JSON.stringify(row)!==JSON.stringify(compact.trace[i]));
      assert.equal(firstDifference,-1,"Gameplay changed with viewport");
      assert.deepEqual(compact.receipts.map(({name,reward})=>({name,reward})),
                       full.receipts.map(({name,reward})=>({name,reward})));
      const initial=full.trace[0],last=full.trace.at(-1);
      const at=(predicate)=>full.trace.findIndex(predicate);
      result.groups[key]={...scene,receipts:full.receipts,initialEnemies:initial.enemies.length,
        remainingEnemies:last.enemies.length,minimumHull:Math.min(...full.trace.map(row=>row.player[2])),
        firstDamage:Object.fromEntries(full.receipts.map(row=>[row.evolution,at(state=>state.damage[damageKey(row.evolution)]>0)])),
        shield:{blocks:last.blocks,firstBlock:at(row=>row.blocks>0),recharge:at(row=>row.blocks>0&&row.player[4]>0)},
        pressure:{highestHostiles:Math.max(...full.trace.map(row=>row.hostiles)),
          firstWell:at(row=>row.wells.length>0),bossSecondPhase:at(row=>row.enemies.some(e=>e[1]==="boss"&&e[4]<e[5]*.5))},
        damage:last.damage,refractions:last.refractions,crossViewportFrames:full.trace.length,
        hud:{desktop:full.hud,compact:compact.hud},pause:{desktop:full.pause,compact:compact.pause}};
      if(kind==="film"){
        const trace=full.trace.map(row=>"    "+JSON.stringify(row)).join(",\n");
        await fs.writeFile(path.join(out,key+"-trace.json"),'{ "frames": [\n'+trace+'\n]}\n');
      }
      console.log(key,JSON.stringify({damage:last.damage,opened:full.receipts.length,blocks:last.blocks,left:last.enemies.length,bossSecondPhase:result.groups[key].pressure.bossSecondPhase}));
    }
    await fs.writeFile(path.join(out,(only||"mixed")+"-"+kind+"-"+engine+".json"),JSON.stringify(result,null,2)+"\n");
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
