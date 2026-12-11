/* Run actual damage/recovery and inspect draw calls at the live hull anchors. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");

async function sample(browser,url,reducedMotion){
  const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion});
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  try {
    await context.addInitScript(()=>{
      const fill=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array&&array.length===1){array[0]=479;return array;}
        return fill(array);
      };
    });
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch(),source=await response.text();
      const body=source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.repairHold) update(dt);')
        .replace("      start: reset,",`      start: reset,
      prepareRepair() {
        g.time=94;g.active={repairpod:1};g.passive={};g.fused={};g.evolved={};g.enemy=[];g.shots=[];
        g.enemyShots=[];g.spawnTime=1000;g.p.hp=g.p.maxhp;g.p.inv=0;
        $("toast").classList.remove("visible");
      },
      repairState(){ return [g.p.hp,g.p.maxhp,g.metrics.repaired||0]; },
      paintRepair(){updateHud(true);render();},`);
      assert(body.includes("prepareRepair")&&body.includes("window.repairHold"));
      await route.fulfill({response,body});
    });
    await page.goto(url+"?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    await page.evaluate(()=>window.repairHold=true);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
    const data=await page.evaluate(()=>{
      const qa=SurvivorQA;
      qa.prepareRepair();
      const draw=SurvivorArt.draw;
      let sample;
      SurvivorArt.draw=function(ctx,id,x,y,opts){
        if (sample&&(id.startsWith("rc330_")||id==="rc328_repairpod"))
          sample.push([id,x,y,opts?.frame||0,opts?.angle||0,opts?.alpha??1]);
        return draw.call(this,ctx,id,x,y,opts);
      };
      const states=[],visuals=[];
      for(let frame=0;frame<192;frame++){
        if(frame===16) qa.forceDamage(2.6);
        qa.step(1/24);
        states.push(qa.repairState());
        sample=[];
        qa.paintRepair();
        visuals.push(sample);
        sample=null;
      }
      SurvivorArt.draw=draw;
      return {states,visuals};
    });
    assert.deepEqual(errors,[]);
    return data;
  } finally {await context.close();}
}

async function main(){
  const [old,candidate,dest]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const record={};
    for(const setting of ["no-preference","reduce"]){
      const baseline=await sample(browser,old,setting);
      const revised=await sample(browser,candidate,setting);
      assert.deepEqual(revised,baseline);
      const start=baseline.states.findIndex(([hp,max])=>hp<max);
      const full=baseline.states.findIndex(([hp,max],index)=>index>start&&hp===max);
      assert.equal(start,16);
      assert(full>start);
      const effects=baseline.visuals.map(frame=>frame.filter(([id])=>id.startsWith("rc330_")));
      assert(effects.slice(0,start).every(frame=>frame.length===0));
      assert(effects.slice(full).every(frame=>frame.length===0));
      const draws=effects.flat();
      assert(draws.some(([id])=>id==="rc330_dose"));
      const patches=draws.filter(([id])=>id==="rc330_patch");
      assert(patches.some(([,x,y])=>x===5&&y===12));
      assert(patches.every(([,x,y])=>(x===-9||x===5)&&y===12));
      record[setting]={identicalStatesAndSpriteDraws:baseline.states.length,firstRecoveringFrame:start,
        fullHullFrame:full,actualRestored:baseline.states.at(-1)[2],effectDraws:draws.length,
        fullHealthEffectDraws:0,samples:effects};
    }
    await fs.writeFile(dest,JSON.stringify(record)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
