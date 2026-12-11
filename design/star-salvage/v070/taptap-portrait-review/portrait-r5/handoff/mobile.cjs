/* Touch, audio, checkpoint, resource recovery on the fixed packages. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const [base, out] = process.argv.slice(2);
const ready = () => window.SurvivorDemo?.ready();
const playing = () => SurvivorDemo.state()?.mode === "play" && !SurvivorDemo.saving();
const music = () => SurvivorAudio.inspect().externalMusic.activeMedia === 1;

async function normal(browser, url) {
  const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors = [];
  const mediaCancellations = [];
  try {
    const page=await context.newPage();
    page.on("pageerror",error=>errors.push(error.message));
    page.on("requestfailed",request=>{
      const error=request.failure()?.errorText;
      if (request.resourceType()==="media" && error==="net::ERR_ABORTED") {
        mediaCancellations.push(new URL(request.url()).pathname);
      } else errors.push(error+" "+request.url());
    });
    page.on("response",response=>{if(response.status()>=400) errors.push(response.status()+" "+response.url());});
    await page.goto(url);
    await page.waitForFunction(ready);
    const version=await page.evaluate(()=>SurvivorBuild.version);
    await page.locator("#rc360Difficulty").selectOption("hard");
    await page.locator("#startBtn").tap();
    await page.waitForFunction(playing);
    await page.waitForFunction(music);
    const session=await context.newCDPSession(page);
    const before=await page.evaluate(()=>SurvivorDemo.state().p.x);
    await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:188,y:450}]});
    await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:273,y:450}]});
    await page.waitForFunction(x=>SurvivorDemo.state().p.x-x>18,before);
    const moved=await page.evaluate(x=>SurvivorDemo.state().p.x-x,before);
    await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await session.detach();
    await page.waitForFunction(()=>!SurvivorDemo.state().input.active);
    const id=await page.evaluate(()=>SurvivorDemo.store().active.id);
    await page.locator("#upgradeList [data-pick]").first().tap({timeout:45000});
    await page.waitForFunction(playing);
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));
    await page.waitForFunction(()=>SurvivorDemo.state().mode==="pause"&&!SurvivorDemo.saving()&&SurvivorAudio.inspect().externalMusic.activeMedia===0);
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
    await page.locator("#resumeBtn").tap();
    await page.waitForFunction(music);
    await page.locator("#pauseBtn").tap();
    await page.waitForFunction(()=>!SurvivorDemo.saving());
    const savedTime=await page.evaluate(()=>SurvivorDemo.state().time);
    await page.reload();
    await page.waitForFunction(ready);
    await page.locator("#continueBtn").tap();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
    const restored=await page.evaluate(()=>({time:SurvivorDemo.state().time,id:SurvivorDemo.store().active.id,
      difficulty:SurvivorDemo.state().rules.rc360Difficulty,locale:document.documentElement.lang}));
    assert.equal(restored.id,id);
    assert.equal(restored.difficulty,"hard");
    assert(restored.time>=savedTime-.1);
    await page.locator("#pauseBtn").tap();
    await page.waitForFunction(()=>!SurvivorDemo.saving());
    await page.locator("#leaveBtn").tap();
    await page.waitForFunction(()=>SurvivorDemo.state().mode==="results"&&!SurvivorDemo.saving());
    const recorded=await page.evaluate(()=>({runs:SurvivorDemo.profile().runs,withdrawn:SurvivorDemo.store().lastResult.withdrawn}));
    await page.reload();
    await page.waitForFunction(ready);
    assert.deepEqual(await page.evaluate(()=>({runs:SurvivorDemo.profile().runs,withdrawn:SurvivorDemo.store().lastResult.withdrawn})),recorded);
    assert.equal(recorded.runs,1);
    assert.equal(recorded.withdrawn,true);
    assert.deepEqual(errors,[]);
    return {version,locale:restored.locale,touchDistance:moved,resumedAt:restored.time,difficulty:restored.difficulty,
      sameRunAfterRefresh:true,oneSettlementAfterRefresh:true,syntheticPagehidePageshowAudioRecovery:true,
      mediaCancellationsOnUnload:mediaCancellations.length,errors};
  } finally {await context.close();}
}

async function recover(browser,url){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  try{
    const asset="**/assets/a01/v03-hull@2x.png";
    let intercepted=0;
    await page.route(asset,route=>{intercepted++;return route.abort("internetdisconnected");});
    await page.goto(url);
    await page.locator("#retrySaveBtn").waitFor({state:"visible"});
    assert(intercepted>0);
    assert.equal(await page.evaluate(ready),false);
    assert(await page.locator("#startBtn").isDisabled());
    await page.unroute(asset);
    await page.locator("#retrySaveBtn").tap();
    await page.waitForFunction(ready);
    assert(await page.locator("#startBtn").isEnabled());
    return {offlineHullBlockedStart:true,restoredAssetRetryEnabledStart:true};
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  const report={browser:browser.version(),scope:"Browser touch emulation and synthetic page lifecycle, no physical device",builds:{}};
  try{
    for(const mode of ["cn","en"]){
      const url=new URL(mode+"/",base).href;
      report.builds[mode]={...await normal(browser,url),...await recover(browser,url)};
    }
  } finally{
    await browser.close();
    await fs.writeFile(path.join(out,"mobile.json"),JSON.stringify(report,null,2)+"\n");
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
