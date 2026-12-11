/* Resume real R5.2 IndexedDB profiles in the candidate. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium,webkit}=require("@playwright/test");
const [base,out,engine="chromium"]=process.argv.slice(2);
const report={engine,builds:{}};
const ready=()=>window.SurvivorDemo?.ready();
const playing=()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving();

(async()=>{
  const browser=await (engine==="webkit"?webkit.launch():chromium.launch({channel:"chrome"}));
  try{
    for(const mode of ["cn","en"]){
      const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      try{
        const page=await context.newPage(), errors=[];
        page.on("pageerror",error=>errors.push(error.message));
        const click=selector=>page.locator(selector).tap();
        await page.goto(new URL("r52-"+mode+"/",base).href);
        await page.waitForFunction(ready);
        await click("#r5PaintBtn");
        await click('[data-paint="blue"]');
        await click("#r5PaintBack");
        await page.locator("#rc360Difficulty").selectOption("hard");
        await click("#startBtn");
        await page.waitForFunction(playing);
        await page.locator("#upgradeList [data-pick]").first().tap({timeout:45000});
        await page.waitForFunction(playing);
        await click("#pauseBtn");
        await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="pause"&&!SurvivorDemo.saving());
        const prior=await page.evaluate(()=>SurvivorDemo.store().active);
        await page.goto(new URL("vfx2-"+mode+"/",base).href);
        await page.waitForFunction(ready);
        assert.equal(await page.evaluate(()=>typeof window.SurvivorQA),"undefined");
        assert.equal(await page.evaluate(()=>LostshipPaint.get()),"blue");
        assert.deepEqual(await page.evaluate(()=>SurvivorDemo.store().active),prior);
        await click("#continueBtn");
        await page.waitForFunction(playing);
        const recovered=await page.evaluate(()=>({rules:SurvivorDemo.state().rules,id:SurvivorDemo.store().active.id,
          locale:document.documentElement.lang,paint:LostshipPaint.get(),build:SurvivorBuild.version}));
        assert.equal(recovered.id,prior.id);
        assert.deepEqual(recovered.rules,prior.snapshot.game.rules);
        assert.equal(recovered.locale,mode==="en"?"en":"zh-CN");
        await click("#pauseBtn");
        await page.waitForFunction(()=>!SurvivorDemo.saving());
        await click("#leaveBtn");
        await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="results"&&!SurvivorDemo.saving());
        const receipt=await page.evaluate(()=>SurvivorDemo.store().lastResult);
        assert.equal(receipt.id,prior.id);
        assert.equal(await page.evaluate(()=>SurvivorDemo.profile().runs),1);
        assert.deepEqual(errors,[]);
        report.builds[mode]={build:recovered.build,locale:recovered.locale,paint:recovered.paint,
          restoredPersistedSnapshot:true,keptRulesAndDifficulty:true,oneReceipt:true,errors};
      } finally {await context.close();}
    }
  } finally {
    await browser.close();
    await fs.writeFile(out,JSON.stringify(report,null,2)+"\n");
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
