/* Fixed-tick visual comparison; both sides are actual screenshots of the supplied game packages. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("@playwright/test");
const [parent,candidate,output]=process.argv.slice(2);
const viewport={width:1280,height:720};
const clip={x:320,y:166,width:640,height:398};
const ticks=72,fps=24;

async function side(browser,address) {
  const context=await browser.newContext({viewport,deviceScaleFactor:1});
  await context.addInitScript(()=>{
    const draw=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=value=>{
      if (value instanceof Uint32Array && value.length===1) {value[0]=479;return value;}
      return draw(value);
    };
  });
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/src/game.js",async route=>{
    const response=await route.fetch();
    const raw=await response.text();
    const body=raw.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
      .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.compositionHold) update(dt);')
      .replace("      start: reset,",`      start: reset,
        composeFixture(dense) {
          g.time=94;g.enemy=[];g.shots=[];g.enemyShots=[];g.arcs=[];g.particles=[];g.bursts=[];g.texts=[];
          g.spawnTime=1000;g.aim=-.32;g.p.hp=g.p.maxhp;
          g.active={cannon:2,drone:3,arc:3};g.passive={capacitor:1};
          g.attackClock={cannon:.48,drone:.72,arc:.52};g.evolved={};g.fused={};g.keys={};
          const p=g.p,points=dense?Array.from({length:38},(_,i)=>{
            const angle=i*Math.PI*2/38,radius=128+(i%4)*27;
            return [Math.cos(angle)*radius,Math.sin(angle)*radius];
          }):[[127,-44],[201,-92],[192,32],[269,-27],[95,113],[220,132],[-150,-77]];
          for (const [x,y] of points) {
            const enemy=spawnEnemy("skimmer");
            if(!enemy) break;
            Object.assign(enemy,{x:p.x+x,y:p.y+y,hp:100000,maxhp:100000,speed:0,fire:999});
          }
          $("toast").classList.remove("visible");
          updateHud(true);render();
        },
        compositionFrame() { render(); return {
          time:g.time,arcs:g.arcs.length,targets:g.enemy.map(e=>[e.id,e.x,e.y,e.hp]),
          shots:g.shots.map(shot=>[shot.kind,shot.x,shot.y]),position:g.p.hp
        }; },`);
    assert.notEqual(body,raw);
    await route.fulfill({response,body});
  });
  await page.goto(address+"?lang=en");
  await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
  await page.evaluate(()=>window.compositionHold=true);
  await page.locator("#startBtn").click();
  await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
  return {context,page,errors};
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const report={seed:479,viewport,clip,ticks,fps,scenes:[],engine:browser.version()};
    for(const dense of [false,true]) {
      const label=dense?"dense":"mixed";
      const scenes=await Promise.all([side(browser,parent),side(browser,candidate)]);
      try{
        const scene={label,frames:[],versions:[]};
        for(const {page} of scenes) {
          await page.evaluate(dense=>SurvivorQA.composeFixture(dense),dense);
          scene.versions.push(await page.evaluate(()=>SurvivorBuild.version));
        }
        for(const [index] of Array.from({length:ticks}).entries()){
          const states=await Promise.all(scenes.map(({page})=>page.evaluate(({index,fps})=>{
            if(index) SurvivorQA.step(1/fps);
            return SurvivorQA.compositionFrame();
          },{index,fps})));
          assert.deepEqual(states[0],states[1],label+" tick "+index);
          const frame=String(index).padStart(3,"0");
          const images=await Promise.all(scenes.map(({page},side)=>page.screenshot({
            path:path.join(output,`${label}-${side===0?"old":"new"}-${frame}.png`),clip
          })));
          scene.frames.push({index,time:states[0].time,targets:states[0].targets.length,
            bolts:states[0].arcs,pixelsDiffer:!images[0].equals(images[1])});
        }
        assert(scene.frames.some(frame=>frame.pixelsDiffer));
        assert(scene.frames.some(frame=>!frame.pixelsDiffer));
        assert.deepEqual(scenes.flatMap(x=>x.errors),[]);
        report.scenes.push(scene);
      }finally{await Promise.all(scenes.map(item=>item.context.close()));}
    }
    await fs.writeFile(path.join(output,"paired-motion.json"),JSON.stringify(report,null,2)+"\n");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
