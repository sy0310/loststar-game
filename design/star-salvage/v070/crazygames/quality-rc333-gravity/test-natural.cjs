/* A fresh local profile plays real upgrade cards. The browser clock makes input timing reproducible. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("@playwright/test");

async function play(browser,url,seed,tag,output){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const pause=new Date("2026-12-05T23:20:01Z");
  const state=()=>page.evaluate(()=>SurvivorDemo.state());
  const ready=async ()=>{
    for(let i=0;i<100;i++){
      if(await page.evaluate(()=>window.SurvivorDemo?.ready()&&!SurvivorDemo.saving())) return;
      await new Promise(resolve=>setTimeout(resolve,30));
    }
    throw Error("Game readiness or save remained pending");
  };
  const click=async selector=>{
    const control=page.locator(selector);
    assert(await control.isVisible()&&await control.isEnabled(),selector);
    await control.click({force:true});
  };
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  try {
    await page.clock.install({time:new Date(pause.getTime()-1000)});
    await page.addInitScript(value=>{
      const source=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=array=>{
        if(array instanceof Uint32Array&&array.length===1){array[0]=value;return array;}
        return source(array);
      };
    },seed);
    await page.goto(url+"?lang=en");
    await ready();
    await page.clock.pauseAt(pause);
    await click("#startBtn");
    await ready();
    const picks=[];
    let firstWell=null;
    let gravityDamage=0;
    for(let step=0;step<150;step++){
      await page.clock.runFor(200);
      const snapshot=await state();
      if(snapshot.mode==="results") break;
      if(snapshot.wells.length&&snapshot.active.gravity&&!firstWell){
        const {x,y,radius}=snapshot.wells[0];
        firstWell={x,y,radius,time:snapshot.time};
        await page.screenshot({path:path.join(output,tag+"-normal-w08.png"),timeout:5000});
      }
      gravityDamage=snapshot.metrics.damage.gravity||0;
      if(gravityDamage>0&&firstWell) break;
      if(snapshot.mode!=="upgrade") continue;
      const choose=world=>world.presented.findIndex(card=>card.kind==="active"&&card.id==="gravity");
      let index=choose(snapshot);
      if(index<0&&snapshot.rerollsRemaining>0&&!snapshot.active.gravity){
        await click("#rerollBtn");
        await ready();
        index=choose(await state());
      }
      const before=await state();
      await click(`#upgradeList [data-pick="${Math.max(index,0)}"]`);
      await ready();
      picks.push({time:before.time,card:before.presented[Math.max(index,0)].id});
    }
    const finish=await state();
    if(!firstWell||gravityDamage<=0) return {seed,picks,firstWell,gravityDamage};
    if(finish.mode==="play"){
      await click("#pauseBtn");
      await ready();
      await click("#leaveBtn");
      await ready();
    }
    const settlement=await page.evaluate(()=>!!SurvivorDemo.store()?.lastResult);
    assert(settlement);
    assert.deepEqual(errors,[]);
    await page.screenshot({path:path.join(output,tag+"-normal-w08-result.png"),timeout:5000});
    return {seed,picks,firstWell,gravityDamage,settlement,seconds:finish.time,active:finish.active};
  } finally {await page.close();}
}

async function main(){
  const [a,b,output]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const attempted=[];
    let first;
    for(const seed of [601,479,407,555,701,313]){
      first=await play(browser,a,seed,"a",output);
      if(first.settlement) break;
      attempted.push(first);
    }
    assert(first?.settlement,JSON.stringify(attempted));
    const second=await play(browser,b,first.seed,"b",output);
    assert(second.settlement,JSON.stringify(second));
    await fs.writeFile(path.join(output,"normal-w08.json"),JSON.stringify({
      rules:"fresh-profile, ordinary UI cards, controlled browser clock",
      a:first,b:second,priorAttempts:attempted,
    },null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
