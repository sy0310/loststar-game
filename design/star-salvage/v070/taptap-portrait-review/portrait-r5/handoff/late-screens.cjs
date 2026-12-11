/* Seed isolated late states via the pre-existing QA hooks; verify the same save through the byte-identical H5. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {createHash} = require("node:crypto");
const { chromium } = require("@playwright/test");
const [base,out]=process.argv.slice(2);
const appViewport={width:390,height:844};
const ready=()=>window.SurvivorDemo?.ready();
const playing=()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving();
const idle=()=>!SurvivorDemo.saving();

async function scenario(browser,mode,goal){
  const dir=path.join(out,mode);
  await fs.mkdir(dir,{recursive:true});
  const context=await browser.newContext({viewport:appViewport,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  try{
    const page=await context.newPage();
    const cdp=await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
    const errors=[], shots={};
    page.on("pageerror",error=>errors.push(error.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.status()+" "+r.url());});
    const url=new URL(mode+"/",base).href;
    const gameJs="**/src/game.js";
    await page.route(gameJs,async route=>{
      const response=await route.fetch();
      const body=await response.text();
      assert(body.includes("const QA = false;"));
      await route.fulfill({response,headers:{...response.headers(),"cache-control":"no-store"},
        body:body.replace("const QA = false;","const QA = true;")});
    });
    const tap=selector=>page.locator(selector).first().tap();
    await page.goto(url);
    await page.waitForFunction(ready);
    await tap("#startBtn");
    await page.waitForFunction(playing);
    const initial=await page.evaluate(()=>SurvivorDemo.store().active);
    const {id}=initial;
    await page.evaluate(goal=>{
      const qa=SurvivorQA;
      if(goal==="defeat") {
        qa.end(false,false);
        return;
      }
      const game=qa.state();
      game.time=899.90;
      qa.step(.20);
    },goal);
    await page.waitForFunction(()=>["results","r5Gate"].includes(SurvivorDemo.state()?.mode)&&!SurvivorDemo.saving());
    // QA uses its own database. Move the genuine snapshot into an empty,
    // isolated normal-save namespace through the same persistence API.
    await page.evaluate(async ({goal,initial})=>{
      const record=SurvivorDemo.store();
      const snapshot=goal==="defeat"?initial.snapshot:record.active.snapshot;
      SurvivorQA.validate(snapshot);
      const store=await SurvivorPersistence.create();
      try {
        await store.begin(initial.id,snapshot);
        if(goal==="defeat") await store.settle(initial.id,0,record.lastResult);
      } finally {store.close();}
    },{goal,initial});
    await page.unroute(gameJs);
    const response=page.waitForResponse("**/src/game.js");
    await page.reload();
    await page.waitForFunction(ready);
    const gameSha=createHash("sha256").update(await (await response).body()).digest("hex");
    assert.equal(gameSha,"0de76e6aa4a306ea4b66293b376bd93d5fe16765e5b7de4b30ae92521c1ab425");
    assert.equal(await page.evaluate(()=>typeof window.SurvivorQA),"undefined");
    await page.addStyleTag({content:"body.taptap-mobile{--tap-top:47px;--tap-right:8px;--tap-bottom:34px;--tap-left:8px}"});
    async function shot(name,selector){
      const el=page.locator(selector);
      await el.waitFor({state:"visible"});
      shots[name]=await el.evaluate(async root=>{
        await document.fonts.ready;
        await Promise.all([...root.querySelectorAll("img")].filter(i=>i.getClientRects().length).map(i=>i.decode()));
        return root.innerText.trim();
      });
      if(mode==="en") assert(!/[\u3400-\u9fff]/.test(shots[name]),name+" "+shots[name]);
      await page.screenshot({path:path.join(dir,name+".png")});
    }
    if(goal==="defeat"){
      await shot("28-defeat","#results");
      assert.equal(await page.evaluate(()=>SurvivorDemo.store().lastResult.victory),false);
    } else {
      await tap("#continueBtn");
      await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="r5Gate"&&!SurvivorDemo.saving());
      assert.equal(await page.evaluate(()=>SurvivorDemo.store().active.id),id);
      if(goal==="return"){
        await tap("#r5Return");
        await page.waitForFunction(()=>SurvivorDemo.state().mode==="results"&&!SurvivorDemo.saving());
        assert.equal(await page.evaluate(()=>SurvivorDemo.store().lastResult.victory),true);
        await shot("27-standard-victory","#results");
      } else {
        await shot("17-blockade-gate","#r5Gate");
        await tap("#r5Continue");
        await page.waitForFunction(playing);
        await page.waitForFunction(()=>SurvivorDemo.state().time>=902);
        await shot("18-endless-hud","#hud");
        await tap("#pauseBtn");
        await page.waitForFunction(idle);
        await page.reload();
        await page.waitForFunction(ready);
        await tap("#continueBtn");
        await page.waitForFunction(playing);
        assert.equal(await page.evaluate(()=>SurvivorDemo.state().r5.phase),"endless");
        assert.equal(await page.evaluate(()=>SurvivorDemo.store().active.id),id);
        await tap("#pauseBtn");
        await page.waitForFunction(idle);
        await tap("#leaveBtn");
        await page.waitForFunction(()=>SurvivorDemo.state().mode==="results"&&!SurvivorDemo.saving());
        assert(await page.evaluate(()=>SurvivorDemo.store().lastResult.voyage.endless.time>=902));
        await shot("19-endless-results","#results");
        await page.locator("#r4ResultMore summary").tap();
        await tap("#r5ResultRecords");
        await page.locator("#r5BoardMode").selectOption("endless");
        await shot("29-endless-records","#r5BoardScreen");
        assert(await page.locator("#r5Scores tr").count());
      }
    }
    assert.deepEqual(errors,[]);
    return {viewport:appViewport,seededSave:true,unmodifiedPackageAfterReload:true,gameSha,shots,errors};
  } finally {await context.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  try{
    for(const mode of ["cn","en"]){
      const results={};
      for(const goal of ["endless","return","defeat"]) results[goal]=await scenario(browser,mode,goal);
      await fs.writeFile(path.join(out,mode,"late.json"),JSON.stringify(results,null,2)+"\n");
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
