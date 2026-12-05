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
          sample.push([id,x,y,opts?.frame||0]);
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

function verify(data,mode,still){
  const start=data.states.findIndex(([hp,max])=>hp<max);
  const end=data.states.findIndex(([hp,max],index)=>index>start&&hp===max);
  const isEffect=id=>id.startsWith("rc330_");
  const active=new Set(mode==="mechanical"?["rc330_spark"]:["rc330_dose","rc330_patch"]);
  assert(start===16&&end>start);
  const idle=[["rc328_repairpod",-24,15,0]];
  assert.deepEqual(data.visuals[0],idle);
  assert.deepEqual(data.visuals.at(-1),idle);
  assert(data.visuals.slice(0,start).every(frame=>frame.every(([id])=>!isEffect(id))));
  assert(data.visuals.slice(end).every(frame=>frame.every(([id])=>!active.has(id))));

  const work=data.visuals.slice(start,end).flat();
  const effects=work.filter(([id])=>active.has(id));
  assert(effects.length>0);
  if(mode==="mechanical"){
    const clamp=work.filter(([id])=>id==="rc330_clamp");
    assert(clamp.some(([,x,y])=>x===5&&y===12));
    if(!still) {
      assert(clamp.some(([,x])=>x<0&&x>-8));
      assert(data.visuals.slice(end,end+5).some(frame=>frame.some(([id])=>id==="rc330_clamp")));
    }
    for(const [,x,y] of effects) assert((x===-9||x===5)&&y===12);
  } else {
    const doses=effects.filter(([id])=>id==="rc330_dose");
    if(!still) assert(doses.some(([,x])=>x>0&&x<5));
    for(const [id,x,y] of effects) if(id==="rc330_patch") assert((x===-9||x===5)&&y===12);
  }
  return {firstRecoveringFrame:start,fullHullFrame:end,actualRestored:data.states.at(-1)[2],
    activeEffectDraws:effects.length,fullHealthIdle:true,fullHealthEffects:0,
    samples:data.visuals.map((items,frame)=>({frame,hp:data.states[frame][0],items}))};
}

async function main(){
  const [old,a,b,dest]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const original=await sample(browser,old,"no-preference");
    const modes=[[a,"mechanical"],[b,"pulse"]];
    const record={ordinary:{},reducedMotion:{}};
    for(const [url,variant] of modes) {
      for(const [setting,key] of [["no-preference","ordinary"],["reduce","reducedMotion"]]) {
        const candidate=await sample(browser,url,setting);
        assert.deepEqual(candidate.states,original.states);
        record[key][variant]=verify(candidate,variant,setting==="reduce");
      }
    }
    await fs.writeFile(dest,JSON.stringify(record,null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
