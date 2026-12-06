/* Deterministic review fixtures on the original signed archive. Only the QA HTTP response is instrumented. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("@playwright/test");

const fps=24;
const totalFrames=12*fps;
const sampleFrames=[25,45,81,258];
const groups={
  "group-1":{active:{cannon:2,drone:2,arc:2,prism:2,gravity:1,repairpod:2},
    sources:["pulse","drone","arc","prism","gravity"],block:false},
  "group-2":{active:{missile:2,blade:2,shield:2,prism:2,gravity:1,repairpod:2},
    sources:["missile","blade","prism","gravity"],block:true},
};
const moves=new Map([[79,["down","ArrowDown"]],[88,["up","ArrowDown"]],[138,["down","ArrowUp"]],
  [147,["up","ArrowUp"]],[207,["down","ArrowLeft"]],[216,["up","ArrowLeft"]]]);
const identity={version:"0.7.0-rc3.2.13-a",gravityVisual:"pressure"};

async function capture(browser,url,output,group,settings,size) {
  const [width,height]=size;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const full=width===1280&&!process.env.RC333_STILLS_ONLY;
  const folder=path.join(output,`${group}-${width}`);
  await fs.mkdir(folder,{recursive:true});
  const errors=[];
  const badResponses=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",response=>{
    if(response.status()>=400&&new URL(response.url()).origin===new URL(url).origin) badResponses.push(response.url());
  });
  try {
    await page.addInitScript(()=>{
      const fill=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array&&array.length===1){array[0]=601;return array;}
        return fill(array);
      };
    });
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch(),source=await response.text();
      const body=source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.mixedHold) update(dt);')
        .replace("      start: reset,",`      start: reset,
      prepareMixed(active) {
        g.time=94;g.active=active;g.passive={};g.evolved={};g.fused={};
        g.enemy=[];g.shots=[];g.salvos=[];g.arcs=[];g.bursts=[];g.wells=[];g.rings=[];g.beams=[];
        g.enemyShots=[];g.particles=[];g.texts=[];g.pickups=[];g.spawnTime=1000;
        g.p.shield=0;g.p.shieldCooldown=0;g.p.inv=0;g.p.hp=g.p.maxhp;g.launchWeapon="cannon";
        g.attackClock={cannon:.1,drone:.19,arc:.27,missile:.24,prism:.36,gravity:.43};
        const sites=[[78,4],[47,67],[-39,76],[-67,-49],[27,-89],[88,35],[136,-24],[142,47]];
        for(let i=0;i<23;i++){
          sites.push([152+i%5*18,-106+Math.floor(i/5)*43+(i%2?6:0)]);
        }
        for(let i=0;i<7;i++) sites.push([-150-i%3*24,-104+i*31]);
        for(const [x,y] of sites){
          const target=spawnEnemy("skimmer");
          if(target) Object.assign(target,{x:g.p.x+x,y:g.p.y+y,hp:1250,maxhp:1250,speed:0,fire:999});
        }
        $("toast").classList.remove("visible");
      },
      sceneMetrics() {
        return {
          time:g.time,active:{...g.active},position:[g.p.x,g.p.y],hp:g.p.hp,shield:g.p.shield,
          fired:{...g.metrics.shots},damage:{...g.metrics.damage},blocked:g.metrics.shieldsBlocked,
          repaired:g.metrics.repaired||0,alive:g.enemy.filter(enemy=>enemy.hp>0).length,
          wells:g.wells.map(({x,y,radius,clock})=>[x,y,radius,clock]),
          coilArcs:g.arcs.filter(arc=>window.SurvivorRC321.hasArc(arc)).length,
        };
      },
      paintMixed() { updateHud(true);render(); },`);
      assert(body!==source&&body.includes("prepareMixed")&&body.includes("window.mixedHold"));
      await route.fulfill({response,body});
    });
    await page.goto(url+"?lang=zh");
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    assert.deepEqual(await page.evaluate(()=>({version:SurvivorBuild.version,gravityVisual:SurvivorBuild.gravityVisual})),identity);
    await page.evaluate(()=>window.mixedHold=true);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    await page.exposeFunction("captureMixedFrame",async frame=>{
      if(full||sampleFrames.includes(frame)){
        await page.screenshot({path:path.join(folder,String(frame).padStart(4,"0")+".png")});
      }
      const move=moves.get(frame);
      if(move) await page.keyboard[move[0]](move[1]);
    });
    const result=await page.evaluate(async ({active,block,count,dt,callbackFrames})=>{
      const qa=SurvivorQA;
      qa.prepareMixed(active);
      qa.paintMixed();
      const images=[...document.querySelectorAll("#loadout img")];
      const icons=await Promise.all(images.map(async img=>{
        const box=img.getBoundingClientRect();
        const inBounds=box.width>0&&box.height>0&&box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight;
        const pixelated=getComputedStyle(img).imageRendering==="pixelated";
        const src=img.src;
        const [,id,nativeSize]=src.match(/\/rc32\/([a-z]+)-(\d+)\.png$/)||[];
        const asset=new Image();
        asset.src=src;
        try { await asset.decode(); } catch { throw Error("HUD image failed: "+src); }
        return {id,size:asset.naturalWidth,nativeSize:Number(nativeSize),inBounds,pixelated};
      }));
      const trace=[];
      for(let frame=0;frame<count;frame++){
        // Drive the same damage method used by hits and collisions. In group 2 the first hit contacts the shield.
        if(frame===13) qa.forceDamage(3.8);
        if(block&&frame===31) qa.forceDamage(3.8);
        qa.step(dt);
        const sample=qa.sceneMetrics();
        qa.paintMixed();
        trace.push(sample);
        if(callbackFrames.includes(frame)) await captureMixedFrame(frame);
      }
      return {icons,trace};
    },{active:settings.active,block:settings.block,count:totalFrames,dt:1/fps,
       callbackFrames:full?Array.from({length:totalFrames},(_,index)=>index):[...new Set([...sampleFrames,...moves.keys()])]});
    assert.deepEqual(errors,[]);
    assert.deepEqual(badResponses,[]);
    const expected=Object.keys(settings.active).sort();
    assert.deepEqual(result.icons.map(icon=>icon.id).sort(),expected);
    assert.equal(expected.length,6);
    assert(result.icons.every(icon=>[16,24].includes(icon.size)&&icon.nativeSize===icon.size&&icon.inBounds&&icon.pixelated),JSON.stringify(result.icons));
    assert.equal(result.trace[0].alive,38);
    const completion=result.trace.at(-1);
    for(const source of settings.sources) assert(completion.damage[source]>0,`${group} never hit with ${source}`);
    assert(completion.repaired>0);
    assert.notDeepEqual(completion.position,result.trace[0].position);
    assert(result.trace.some(sample=>sample.wells.length&&sample.wells[0][2]===92));
    assert.equal(completion.blocked,settings.block?1:0);
    if(settings.block) {
      const blockFrame=result.trace.findIndex(sample=>sample.blocked>0);
      assert(result.trace.slice(blockFrame).some(sample=>sample.shield>0),"Shield never recovered");
    } else {
      assert(result.trace.some(sample=>sample.coilArcs>0));
    }
    return result;
  } finally {await page.close();}
}

function milestone(trace, predicate) {
  const frame=trace.findIndex(predicate);
  return frame<0?null:{frame,second:Number((frame/fps).toFixed(2))};
}

async function main(){
  const [url,output,only]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const evidence={build:identity,fps,totalFrames,groups:{}};
    for(const [id,settings] of Object.entries(groups)){
      if(only&&only!==id) continue;
      const desktop=await capture(browser,url,output,id,settings,[1280,720]);
      const compact=await capture(browser,url,output,id,settings,[821,462]);
      assert.deepEqual(compact.trace,desktop.trace);
      const {trace}=desktop;
      const last=trace.at(-1);
      evidence.groups[id]={
        active:settings.active,initialAlive:trace[0].alive,finalAlive:last.alive,
        iconChecks:{"1280x720":desktop.icons,"821x462":compact.icons},
        attacks:Object.fromEntries(settings.sources.map(source=>[source,{
          firstDamage:milestone(trace,sample=>sample.damage[source]>0),
          totalDamage:last.damage[source],
          projectiles:last.fired[source]||0,
        }])),
        repair:{first:milestone(trace,sample=>sample.repaired>0),total:last.repaired,
          minimumHull:Math.min(...trace.map(sample=>sample.hp)),finalHull:last.hp},
        shield:{blocks:last.blocked,firstBlock:milestone(trace,sample=>sample.blocked>0),
          recharged:milestone(trace,sample=>sample.blocked>0&&sample.shield>0)},
        firstWell:milestone(trace,sample=>sample.wells.length>0),
        matchingFramesAcrossViewports:trace.length,
      };
      const active=JSON.stringify(settings.active);
      const frames=trace.map(row=>"    "+JSON.stringify(row)).join(",\n");
      await fs.writeFile(path.join(output,`${id}-trace.json`),
        `{\n  "active": ${active},\n  "frames": [\n${frames}\n  ]\n}\n`);
    }
    await fs.writeFile(path.join(output,"mixed-run.json"),JSON.stringify(evidence,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
