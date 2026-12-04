/* Real Chromium storage regression. The test fixture is injected in one isolated context. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium,webkit}=require("@playwright/test");
const {ruleset}=require("./crazygames-round5-board.cjs");
const [url,out]=process.argv.slice(2);
assert(url&&out);
const observe=()=>({run:SurvivorDemo.store().active?.id,profile:SurvivorDemo.profile(),
  g:SurvivorDemo.state(),lastResult:SurvivorDemo.store().lastResult});
const wait=(page,condition,arg)=>page.waitForFunction(condition,arg,{timeout:60000,polling:100});
const fixture=`
  window.R5BoundaryFixture = {
    prepare(time, hull, credits) {
      g.time=time;
      g.p.hp=hull;
      g.p.inv=0;
      g.credits=credits;
      g.enemy=[];
      g.shots=[];
      g.enemyShots=[];
      g.hazards=[];
      g.spawnTime=20;
      g.milestoneSeen=B.showcase.milestones.map(m=>m.type+":"+m.at);
      lastFrame=performance.now();
    },
    snapshot:captureSnapshot,
    check:validateSnapshot,
    update,
    damage:damageShip,
    continue:r5Continue,
    giveUpgrade:()=>levelUp(),
    clearShield:()=>{g.p.shield=0;},
    setKills:value=>{g.kills=value;},
    collision:()=>{const target=spawnEnemy("skimmer"); target.x=g.p.x; target.y=g.p.y; target.speed=0;},
  };
`;

async function main(){
  fs.mkdirSync(out);
  const result={scope:"Production HTTP, Chrome and IndexedDB. Boundary clock and pressure fixtures are isolated from the normal first-minute run.",cases:[]};
  const errors=[];
  let diagnosticPage;
  const executablePath=process.env.R5_EDGE_BINARY;
  const engine=process.env.R5_WEBKIT ? "WebKit" : executablePath ? "Microsoft Edge" : "Google Chrome";
  const browser=engine==="WebKit" ? await webkit.launch() : await chromium.launch({...(executablePath ? {executablePath} : {channel:"chrome"}),
    args:["--disable-renderer-backgrounding","--disable-background-timer-throttling"],ignoreDefaultArgs:["--mute-audio"]});
  result.browser=engine;
  result.version=browser.version();
  result.scope=result.scope.replace("Chrome",result.browser);
  const snap=()=>fs.writeFileSync(path.join(out,"browser.json"),JSON.stringify(result,null,2)+"\n");
  try {
    const normal=await browser.newContext({viewport:{width:1280,height:720}});
    const clean=await normal.newPage();
    clean.on("pageerror",e=>errors.push(e.message));
    await clean.goto(url,{waitUntil:"domcontentloaded"});
    await wait(clean,()=>window.SurvivorDemo?.ready());
    assert.equal(await clean.evaluate(()=>!!window.SurvivorQA || !!window.R5BoundaryFixture),false);
    await clean.locator("#r5Records").click();
    await clean.locator("#r5NoRecord").waitFor();
    await clean.locator("#r5BoardBack").click();
    await clean.locator("#startBtn").click();
    await wait(clean,()=>window.SurvivorDemo.state()?.mode==="upgrade");
    const first=await clean.evaluate(observe);
    assert(first.g.time<60 && first.g.kills>0);
    result.cases.push({case:"ordinary new save and first card with an empty local board",time:first.g.time,kills:first.g.kills});
    if (process.env.R5_BROWSER_SMOKE) {
      const playing=()=>wait(clean,()=>SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving());
      await clean.locator("#upgradeList [data-pick]").first().click();
      await playing();
      await clean.locator("#pauseBtn").click();
      await wait(clean,()=>SurvivorDemo.state()?.mode==="pause" && !SurvivorDemo.saving());
      const paused=(await clean.evaluate(observe)).g.time;
      await clean.reload({waitUntil:"domcontentloaded"});
      await wait(clean,()=>SurvivorDemo.ready());
      await clean.locator("#continueBtn").click();
      await playing();
      const resumed=await clean.evaluate(observe);
      assert.equal(resumed.run,first.run);
      assert(resumed.g.time>=paused && resumed.g.time<paused+4);
      await clean.screenshot({path:path.join(out,"ordinary-restored.png")});
      result.cases.push({case:"ordinary card selection, pause, reload and continue",paused,restored:resumed.g.time});
      await clean.locator("#pauseBtn").click();
      await wait(clean,()=>SurvivorDemo.state()?.mode==="pause" && !SurvivorDemo.saving());
      await clean.locator("#leaveBtn").click();
      await wait(clean,()=>SurvivorDemo.state()?.mode==="results" && !SurvivorDemo.saving());
      await clean.locator("#menuBtn").click();
      await clean.locator("#startBtn").click();
      await playing();
      assert.notEqual((await clean.evaluate(observe)).run,first.run);
      result.cases.push({case:"settle and restart through the normal menu"});
      assert.deepEqual(errors,[]);
      result.status="PASS";snap();return;
    }
    await normal.close();

    const context=await browser.newContext({viewport:{width:1280,height:720}});
    const page=await context.newPage();
    diagnosticPage=page;
    page.on("pageerror",e=>errors.push(e.message));
    const route = async request=>{
      const response=await request.fetch();
      const source=await response.text();
      assert(source.includes("  if (QA)\n    window.SurvivorQA"));
      await request.fulfill({response,body:source.replace("  if (QA)\n    window.SurvivorQA",fixture+"  if (QA)\n    window.SurvivorQA")});
    };
    await page.route("**/src/game.js",route);
    const open=()=>page.goto(url,{waitUntil:"domcontentloaded"});
    const ready=()=>wait(page,()=>window.SurvivorDemo?.ready() && !SurvivorDemo.saving());
    const mode=x=>wait(page,m=>SurvivorDemo.state()?.mode===m && !SurvivorDemo.saving(),x);
    const begin=async()=>{await page.locator("#startBtn").click();await mode("play");};
    await open();
    await ready();
    await begin();
    await page.evaluate(()=>{
      R5BoundaryFixture.prepare(899.99,64,27);
      R5BoundaryFixture.giveUpgrade();
    });
    await mode("upgrade");
    const beforeChoice=await page.evaluate(observe);
    await page.reload({waitUntil:"domcontentloaded"}); await ready();
    await page.locator("#continueBtn").click();
    await mode("upgrade");
    assert.deepEqual((await page.evaluate(observe)).g.presented,beforeChoice.g.presented);
    const unchangedHull=beforeChoice.g.presented.findIndex(card=>!["armor","repair"].includes(card.id));
    assert(unchangedHull>=0);
    await page.locator(`#upgradeList [data-pick="${unchangedHull}"]`).click();
    await mode("r5Gate");
    const gate=await page.evaluate(observe);
    assert.equal(gate.g.time,900);
    assert.equal(gate.g.p.hp,64);
    assert.equal(gate.profile.credits,0);
    assert.equal(gate.g.credits,27);
    assert.equal(gate.profile.voyages.entries.length,1);
    const layouts=[];
    for (const [width,height] of [[821,462],[907,510],[1280,720],[1920,1080],[390,844]]) {
      await page.setViewportSize({width,height});
      const box=await page.locator("#r5Gate").boundingBox();
      assert(box.x>=-1 && box.y>=-1 && box.x+box.width<=width+1 && box.y+box.height<=height+1,JSON.stringify({width,height,box}));
      layouts.push({width,height,gate:box});
      if (width===1280 || width===821) await page.screenshot({path:path.join(out,"gate-"+width+".png")});
    }
    await page.setViewportSize({width:1280,height:720});
    result.cases.push({case:"gate fits the five requested viewports",layouts});
    await page.reload({waitUntil:"domcontentloaded"}); await ready();
    await page.locator("#continueBtn").click();
    await mode("r5Gate");
    assert.equal((await page.evaluate(observe)).run,gate.run);
    await page.locator("#r5Continue").evaluate(button=>{button.click();button.click();});
    await mode("play");
    const endless=await page.evaluate(observe);
    assert.equal(endless.run,gate.run);
    assert.equal(endless.g.r5.phase,"endless");
    assert.equal(endless.g.p.hp,gate.g.p.hp);
    assert.deepEqual(endless.g.active,gate.g.active);
    assert.equal(endless.profile.credits,0);
    await page.screenshot({path:path.join(out,"entered-fixture.png")});
    await page.keyboard.press("p"); await mode("pause");
    await page.reload({waitUntil:"domcontentloaded"}); await ready();
    await page.locator("#continueBtn").click(); await mode("play");
    await page.evaluate(()=>{
      R5BoundaryFixture.prepare(1199.99,64,27);
    });
    await wait(page,()=>SurvivorDemo.state().time>=1200.05);
    const later=await page.evaluate(observe);
    assert(later.g.r5.tier>=2);
    await page.keyboard.press("p"); await mode("pause");
    await page.locator("#leaveBtn").evaluate(button=>{button.click();button.click();});
    await mode("results");
    let settled=await page.evaluate(observe);
    assert.equal(settled.profile.credits,27);
    assert.equal(settled.profile.runs,1);
    assert.deepEqual(settled.profile.voyages.entries.map(row=>row.mode).sort(),["endless","standard"]);
    assert.equal(settled.lastResult.voyage.standard.time,900);
    if (endless.g.rules.r5Contact==="T1") {
      const rules=Object.fromEntries(settled.profile.voyages.entries.map(row=>[row.mode,row.rule]));
      assert.deepEqual(rules,{standard:"r5.1/L7C2/E3/EG2R",endless:"r5.2/L7C2/E3/EG2R"});
      result.cases.push({case:"standard record remains in its original group, changed endless rules have their own record",rules});
    }
    result.cases.push({case:"persisted 899.99 choice, 900 gate, continuation and post-20-minute return",laps:1,
      sameRun:gate.run===endless.run,credits:settled.profile.credits,threat:later.g.r5.tier});
    await page.locator("#r5ResultRecords").click();
    await page.locator("#r5BoardMode").selectOption("endless");
    await wait(page,()=>document.querySelectorAll("#r5Scores tr").length===1);
    const receipt=page.locator("#r5Scores tr[data-latest] td:last-child");
    assert.match(await receipt.innerText(),/Returned|主动返航/);
    assert.match(await receipt.innerText(),/Latest voyage|最近一局/);
    await page.screenshot({path:path.join(out,"records-fixture.png")});
    await page.locator("#r5BoardBack").click();
    await page.locator("#menuBtn").click();

    await begin();
    await page.evaluate(()=>{R5BoundaryFixture.prepare(899.99,1,0);R5BoundaryFixture.collision();R5BoundaryFixture.update(.02);});
    await mode("results");
    settled=await page.evaluate(observe);
    assert.equal(settled.lastResult.voyage.standard.complete,false);
    assert.equal(settled.lastResult.voyage.endless,null);
    assert.equal(settled.lastResult.time,900);
    result.cases.push({case:"lethal hit on the terminal tick takes precedence",second:settled.lastResult.time});

    await page.locator("#menuBtn").click();
    await begin();
    await page.evaluate(()=>{R5BoundaryFixture.prepare(899.99,80,11);R5BoundaryFixture.update(.02);});
    await mode("r5Gate");
    await page.locator("#r5Return").evaluate(button=>{button.click();button.click();});
    await mode("results");
    settled=await page.evaluate(observe);
    assert.equal(settled.profile.credits,38);
    assert.equal(settled.profile.runs,3);
    assert(settled.lastResult.voyage.standard.complete);
    assert.equal(settled.lastResult.voyage.endless,null);
    result.cases.push({case:"safe return settles exactly once",credits:settled.profile.credits});

    await page.locator("#menuBtn").click();
    await page.locator("#start [data-language-toggle]").click();
    await wait(page,()=>document.documentElement.lang==="zh-CN");
    await begin();
    await page.evaluate(()=>{R5BoundaryFixture.prepare(899.99,80,0);R5BoundaryFixture.update(.02);});
    await mode("r5Gate");
    await page.locator("#r5Continue").click();
    await mode("play");
    await page.evaluate(()=>{
      R5BoundaryFixture.prepare(3661.04,80,0);
      R5BoundaryFixture.setKills(98765432);
    });
    await page.keyboard.press("p");
    await mode("pause");
    await page.locator("#leaveBtn").click();
    await mode("results");
    await page.locator("#r5ResultRecords").click();
    await page.locator("#r5BoardMode").selectOption("endless");
    const longRow=page.locator("#r5Scores tr").first();
    assert.match(await longRow.innerText(),/1:01:01/);
    assert.match(await longRow.innerText(),/98765432/);
    assert.match(await longRow.innerText(),/主动返航/);
    for (const [width,height] of [[821,462],[907,510],[1280,720],[1920,1080],[390,844]]) {
      await page.setViewportSize({width,height});
      const box=await page.locator("#r5BoardScreen").boundingBox();
      assert(box.x>=-1 && box.y>=-1 && box.x+box.width<=width+1 && box.y+box.height<=height+1);
      if (width===390) await page.screenshot({path:path.join(out,"records-390-zh.png")});
    }
    result.cases.push({case:"Chinese board with over-hour display and eight-digit kills at all viewports",time:"1:01:01",kills:98765432});
    if (await page.locator("#rcScoreHint").count()) {
      assert(await page.locator("#rcScoreHint").isVisible());
      assert.match(await page.locator("#rcScoreHint").innerText(),/横向滚动/);
      await page.locator("#r5BoardBack").click();
      await page.locator("#menuBtn").click();
      const beforeDeath=(await page.evaluate(observe)).profile;
      await begin();
      await page.evaluate(()=>{R5BoundaryFixture.prepare(899.99,80,31);R5BoundaryFixture.update(.02);});
      await mode("r5Gate");
      assert.equal((await page.evaluate(observe)).profile.credits,beforeDeath.credits);
      await page.locator("#r5Continue").click();
      await mode("play");
      await page.evaluate(()=>R5BoundaryFixture.giveUpgrade());
      await mode("upgrade");
      await page.locator("#upgradeList [data-pick]").first().click();
      await mode("play");
      await page.evaluate(()=>{
        R5BoundaryFixture.prepare(1199.99,1,31);
        R5BoundaryFixture.clearShield();
        R5BoundaryFixture.damage(10000);
        R5BoundaryFixture.damage(10000);
      });
      await mode("results");
      const lost=await page.evaluate(observe);
      assert.equal(lost.profile.credits,beforeDeath.credits+31);
      assert.equal(lost.profile.runs,beforeDeath.runs+1);
      assert(lost.lastResult.voyage.standard.complete);
      assert.equal(lost.lastResult.voyage.endless.reason,"lost");
      await page.reload({waitUntil:"domcontentloaded"});await ready();
      const reloaded=await page.evaluate(()=>({profile:SurvivorDemo.profile(),lastResult:SurvivorDemo.store().lastResult}));
      assert.deepEqual(reloaded,{profile:lost.profile,lastResult:lost.lastResult});
      result.cases.push({case:"mobile hint, endless card and death settle once through a reload",credited:31});
    }
    assert.deepEqual(errors,[]);
    result.status="PASS";snap();
  } catch(error){
    result.status="FAIL";result.error=String(error);result.errors=errors;
    result.diagnostic=await diagnosticPage?.evaluate(()=>({
      last:SurvivorDemo.store().lastResult?.voyage,mode:SurvivorDemo.state()?.mode,
      save:document.getElementById("saveStatus")?.textContent,
      table:document.getElementById("r5Scores")?.innerText,
    })).catch(()=>null);
    snap();throw error;
  }
  finally{await browser.close();}
}

main().catch(error=>{console.error(error);process.exitCode=1;});
