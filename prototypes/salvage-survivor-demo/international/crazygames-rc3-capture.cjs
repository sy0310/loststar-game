/* Capture matching screenshots and tours from the fixed HTTP candidates. */
const {chromium}=require("@playwright/test");
const fs=require("node:fs/promises");
const path=require("node:path");
const assert=require("node:assert/strict");
const [rc2,a,b,destination]=process.argv.slice(2);
assert(rc2&&a&&b&&destination);
const geometry={width:907,height:510};
const wait=page=>page.waitForFunction(()=>SurvivorDemo?.ready() && !SurvivorDemo.saving());
const click=(page,sel)=>page.locator(sel).click();
const file=(name,state,kind)=>path.join(destination,name+(state?"-"+state:"")+"."+kind);
async function shots(browser,name,url) {
  const context=await browser.newContext({viewport:geometry,recordVideo:{dir:path.join(destination,"track-"+name),size:geometry}});
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const snap=async feature=>{
    await page.waitForTimeout(230);
    await page.screenshot({path:file(name,feature,"png")});
  };
  try {
    await page.route("**/src/game.js",async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace("      start: reset,",`      start: reset,
        comparisonCards(ids) {
          g.mode="play";g.upgradeSource=null;
          g.presented=ids.map(id=>availableUpgrades().find(card=>card.id===id));
          if(g.presented.some(card=>!card)) throw Error("Illegal fixture");
          setMode("upgrade");
          renderUpgrades(true);
        },`);
      await route.fulfill({response,body});
    });
    await page.goto(url);await wait(page);await snap("home");
    await click(page,"#dockBtn");await snap("dock");
    await click(page,"#chooseLaunchBtn");await snap("launch");
    await click(page,"#closeLaunchBtn");
    await click(page,"#r3DockArchive");await snap("archive");
    await click(page,"#r3ArchiveClose");await click(page,"#closeDockBtn");
    await click(page,"#startBtn");await wait(page);await snap("hud");
    await page.evaluate(()=>{
      const g=SurvivorQA.state();
      if (g.mode==="upgrade") document.querySelector("#upgradeList [data-pick]")?.click();
      if (g.mode==="play") document.getElementById("pauseBtn").click();
    });
    await page.locator("#pause").waitFor({state:"visible"});await wait(page);await snap("pause");
    await click(page,"#resumeBtn");
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.active={cannon:1,arc:2};g.passive={};
      q.comparisonCards(["cannon","arc","capacitor"]);
    });
    await snap("cards");
    await click(page,'#upgradeList [data-pick="2"]');await wait(page);
    await page.evaluate(()=>SurvivorQA.comparisonCards(["cannon","arc","capacitor"]));
    await snap("resonance");
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.active={cannon:1,arc:5};g.passive={capacitor:5};q.reward(true);
    });
    await snap("evolution");
    await click(page,'#upgradeList [data-kind="evo"]');await wait(page);
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.active.drone=5;g.passive.lock=5;
      q.reward(true);q.pick("hunterswarm");q.reward(true);
    });
    await wait(page);await snap("fusion");
    await click(page,'#upgradeList [data-kind="fusion"]');await wait(page);
    await page.evaluate(()=>{const q=SurvivorQA,g=q.state();g.time=899.99;q.step(.04);});
    await page.waitForFunction(()=>SurvivorDemo.state().mode==="r5Gate");await wait(page);await snap("gate");
    await click(page,"#r5Continue");await wait(page);
    await page.evaluate(()=>{
      const q=SurvivorQA,g=q.state();
      g.time=1080;g.level=30;q.comparisonCards(["r5Power","r5Drive","r5Tune-thunderhive"]);
    });
    await snap("endless");
    await click(page,'#upgradeList [data-pick="1"]');await wait(page);
    await page.keyboard.press("p");
    await click(page,"#leaveBtn");await wait(page);await snap("result");
    await click(page,"#r5ResultRecords");
    await page.locator("#r5BoardMode").selectOption("endless");
    await snap("board");
    assert.deepEqual(errors,[]);
  }finally{
    const video=page.video();
    await context.close();
    await video.saveAs(file(name,null,"webm"));
  }
}
(async()=>{
  await fs.mkdir(destination,{recursive:true});
  const browser=await chromium.launch({channel:"chrome"});
  try {
    for(const [name,url] of [["rc2",rc2],["visual-a",a],["visual-b",b]]) {
      await shots(browser,name,url);console.log(name,"captured");
    }
  }finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
