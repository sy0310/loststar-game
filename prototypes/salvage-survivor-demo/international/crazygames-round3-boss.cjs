/* Actual game compositor for before/after mechanical timing and weapon hits. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium } = require("@playwright/test");
const { swap } = require("./crazygames-round3-rules.cjs");

const [baseline, candidate, output, selected] = process.argv.slice(2);
assert(baseline && candidate && output,"Usage: <old URL> <new URL> <new capture directory>");
const specs = {core:1,weaver:2,ark:1,judicator:1};
const size = {width:1280,height:720};

async function record(browser, url, label, profile, pattern) {
  const context = await browser.newContext({viewport:size,deviceScaleFactor:1});
  const page = await context.newPage();
  const frames = [];
  const labelDir = path.join(output,label+"-"+profile);
  fs.mkdirSync(labelDir);
  const errors = [];
  page.on("pageerror", error=>errors.push(error.message));
  try {
    await page.route("**/src/game.js",async route=>{
      const response = await route.fetch();
      let body = swap(await response.text(),"const QA = false;","const QA = true;");
      body = swap(body,"      start: reset,",`      start: reset,
      r3Actor: { hit:hurtEnemy, fire:enemyFire, circles:enemyCircles,
        port:enemyPort, pose:enemyPose, hud:updateHud, screen:toScreen },`);
      await route.fulfill({response,body});
    });
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:120000});
    await page.waitForFunction(()=>SurvivorDemo?.ready(),null,{timeout:120000});
    const cdp = await context.newCDPSession(page);
    cdp.on("Page.screencastFrame",({data,metadata,sessionId})=>{
      void cdp.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
      const file = "frame-" + String(frames.length).padStart(4,"0") + ".jpg";
      fs.writeFileSync(path.join(labelDir,file),Buffer.from(data,"base64"));
      frames.push({file,seconds:metadata.timestamp});
    });
    await cdp.send("Page.startScreencast",{format:"jpeg",quality:72,maxWidth:960,maxHeight:540,everyNthFrame:3});
    const start = await page.evaluate(({profile,pattern})=>{
      const q = SurvivorQA, actor = q.r3Actor, g = q.startModel(51722);
      g.spawnTime = 9999;
      g.encounters.schedule = [];
      g.p.inv = 120;
      g.active = {};
      g.time = 728;
      g.qaLabel = profile + " · boss art fixture";
      const boss = q.enemy("boss",0,-115,2500,profile);
      const target = g.enemy.find(enemy=>enemy.id===boss);
      target.facing=.16;
      target.aim=Math.PI/2;
      target.fire=8;
      target.targetX=0;
      target.targetY=0;
      target.pattern=pattern;
      g.mode="pause";
      actor.hud();
      const geometry = {circles:actor.circles(target),heading:actor.pose(target),
        ports:Array.from({length:6},(_,i)=>({shot:actor.port(target,i),launch:actor.port(target,i,true)}))};
      let clock = 0, previous = performance.now();
      const frames = [];
      let charged = false, fired = false, phase = false, secondFire = false, destroyed = false;
      function frame(now) {
        clock += Math.min(.08,(now-previous)/1000);
        previous=now;
        g.time=728+clock;
        if (clock>=.5 && !charged) {
          charged = true;
          target.warn=.6;
        }
        if (clock>=1.2 && !fired) {
          fired = true;
          target.warn=0;
          actor.fire(target);
          const beam = g.hazards.find(x=>x.kind==="beam"&&x.owner===target.id);
          frames.push({phase:"fire",clock,shotKinds:g.enemyShots.map(x=>x.kind),
            hazards:g.hazards.map(x=>x.kind),beam:beam&&{x:beam.x,y:beam.y,heading:beam.heading}});
        }
        if (clock>=2.35 && !phase) {
          phase = true;
          actor.hit(target,1800,false,"pulse");
          frames.push({phase:"transition",clock,hp:target.hp});
        }
        if (clock>=3.1 && !secondFire) {
          secondFire=true;
          actor.fire(target);
          frames.push({phase:"phase-two-fire",clock,hp:target.hp,shots:g.enemyShots.length});
        }
        if (clock>=4.15 && !destroyed) {
          destroyed=true;
          actor.hit(target,100000,false,"pulse");
          frames.push({phase:"destroyed",clock,kills:g.kills,hp:target.hp,damage:g.metrics.damage.pulse,
            current:q.state()===g});
        }
        actor.hud();
        q.runRender();
        if (clock<5.7) requestAnimationFrame(frame);
        else window.r3BossProof = frames;
      }
      requestAnimationFrame(frame);
      return {build:SurvivorBuild,geometry,bossSpawned:!!boss||!!target,viewport:[innerWidth,innerHeight]};
    },{profile,pattern});
    const phases = await page.waitForFunction(()=>window.r3BossProof,null,{timeout:90000}).then(value=>value.jsonValue());
    await cdp.send("Page.stopScreencast");
    assert(frames.length>=12);
    const concat=["ffconcat version 1.0"];
    for (const [index,item] of frames.entries()) {
      concat.push("file '" + item.file + "'", "option framerate 1000");
      if (index+1<frames.length) concat.push("duration " + Math.max(.001,frames[index+1].seconds-item.seconds).toFixed(6));
    }
    const list=path.join(labelDir,"frames.ffconcat");
    fs.writeFileSync(list,concat.join("\n")+"\n");
    const clip=path.join(output,label+"-"+profile+".mp4");
    execFileSync("ffmpeg",["-v","error","-f","concat","-safe","0","-i",list,"-vf","fps=24,format=yuv420p",
      "-c:v","libx264","-preset","ultrafast","-crf","25","-threads","2","-movflags","+faststart",clip]);
    assert.equal(phases.at(-1).kills,1,JSON.stringify({profile,label,phases}));
    assert(phases.find(item=>item.phase==="transition").hp<1250);
    assert.deepEqual(errors,[]);
    return {label,profile,...start,phases,frames:frames.length};
  } finally {
    await context.close();
  }
}

async function main() {
  fs.mkdirSync(output);
  const browser = await chromium.launch({channel:"chrome",args:["--disable-renderer-backgrounding"]});
  const results = [];
  try {
    for (const [profile,pattern] of Object.entries(specs)) {
      if (selected && !selected.split(",").includes(profile)) continue;
      const old = await record(browser,baseline,"before",profile,pattern);
      const next = await record(browser,candidate,"after",profile,pattern);
      assert.deepEqual(next.geometry,old.geometry);
      const finish = next.phases.find(p=>p.phase==="fire");
      assert(finish.hazards.length||finish.shotKinds.length);
      results.push({old,next});
      fs.writeFileSync(path.join(output,"boss.json"),JSON.stringify({results},null,2)+"\n");
    }
    fs.writeFileSync(path.join(output,"boss.json"),JSON.stringify({status:"PASS",results},null,2)+"\n");
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
