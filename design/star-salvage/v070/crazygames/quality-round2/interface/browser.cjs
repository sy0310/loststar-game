const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {chromium,webkit} = require("@playwright/test");
const [cinematic, hangar, root] = process.argv.slice(2);
assert(cinematic && hangar && root, "Usage: node browser.cjs <C3A URL> <C3B URL> <new output dir>");
fs.mkdirSync(root);
const urls = {cinematic, hangar};
async function run(browser, engine, home, [width,height], gameplay) {
  const context=await browser.newContext({viewport:{width,height}, hasTouch:width<700});
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror", problem=>errors.push(problem.message));
  page.on("response", response=>{if(response.status() >= 400) errors.push(response.status()+" "+response.url());});
  await page.goto(urls[home]);
  await page.waitForFunction(()=>window.SurvivorDemo?.ready());
  assert.equal(await page.evaluate(()=>Boolean(window.SurvivorQA)), false);
  const layout=() => page.evaluate(()=>{
    const box = (selector) => document.querySelector(selector).getBoundingClientRect().toJSON();
    const intersects = (a,b) => Math.min(a.right,b.right) > Math.max(a.left,b.left)+1 && Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top)+1;
    const art=box(".a01-ship-visual img");
    const start=box("#startBtn");
    const dock=box("#dockBtn");
    const title=box("#start h1");
    const overlay=box("#start");
    const routes=box(".cg-fusion-preview");
    const footer=box(".r2-home-footer");
    return {lang:document.documentElement.lang,art,start,dock,title,overlay,routes,footer,collisions:[start,dock,title,routes].map(rect=>intersects(art,rect)),imageLoaded:document.querySelector(".a01-ship-visual img").complete && document.querySelector(".a01-ship-visual img").naturalWidth>0};
  });
  const prefix=root+"/"+engine+"-"+home+"-"+width+"x"+height;
  const homeRows=[];
  for(const lang of ["en","zh-CN"]){
    const was = await page.locator("html").getAttribute("lang");
    if(was!==lang) await page.locator("#start [data-language-toggle]").click();
    const row=await layout();
    assert.equal(row.lang,lang);
    assert(row.imageLoaded);
    assert.equal(row.collisions.some(Boolean),false,JSON.stringify({engine,width,home,lang,row}));
    assert(row.start.height>=34 && row.start.bottom<=height);
    assert(row.routes.bottom<=height && row.routes.x>=0 && row.routes.right<=width);
    await page.screenshot({path:prefix+"-home-"+lang+".png"});
    homeRows.push(row);
  }
  if(gameplay) {
    await page.locator("#dockBtn").click();
    await page.waitForFunction(()=>!document.getElementById("dock").hidden);
    await page.screenshot({path:prefix+"-dock.png"});
    await page.locator("#closeDockBtn").click();
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
    assert.equal(await page.locator("#start").isVisible(),false);
    await page.screenshot({path:prefix+"-hud.png"});
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="upgrade",{}, {timeout:22000});
    const listState = await page.locator("#upgradeList").evaluate(list=>({
      count:list.dataset.count, columns:getComputedStyle(list).gridTemplateColumns,
      visible:list.getBoundingClientRect().bottom <= window.innerHeight,
      options:[...list.querySelectorAll("[data-pick]")].map(el=>({
        heading:el.querySelector("h3").textContent,
        key:el.querySelector("kbd")?.textContent,
        detail:el.querySelector(".r2-option-stat")?.innerText,
        rec:el.querySelector(".r2-card-recommendation")?.innerText,
        icon:el.querySelector(".ico img")?.getBoundingClientRect().width,
        bounds:el.getBoundingClientRect().toJSON()
      }))
    }));
    assert.equal(listState.count,String(listState.options.length));
    assert(listState.visible);
    assert(listState.options.every(card=>card.icon>=50));
    await page.screenshot({path:prefix+"-actual-cards.png"});
    await page.keyboard.press("1");
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
    await page.waitForFunction(()=>!SurvivorDemo.saving());
    await page.reload();
    await page.waitForFunction(()=>SurvivorDemo.ready());
    assert.equal(await page.locator("#continueBtn").isVisible(),true);
    const resumeLayout=await layout();
    assert.equal(resumeLayout.collisions.some(Boolean),false);
    await page.screenshot({path:prefix+"-saved-home.png"});
    await page.locator("#continueBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play" && !SurvivorDemo.saving());
    await page.locator("#pauseBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="pause" && !SurvivorDemo.saving());
    await page.locator("#leaveBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="results" && !SurvivorDemo.saving());
    assert.equal(await page.locator("#results").getAttribute("data-outcome"),"withdrawn");
    assert.equal(await page.locator("#resultState").innerText(),"主动返航");
    await page.screenshot({path:prefix+"-withdrawal.png"});
    homeRows.push({listState,resumeLayout});
  }
  assert.deepEqual(errors,[]);
  await context.close();
  return {engine,home,width,height,checks:homeRows,errors};
}

async function fixtures(browser) {
  const context = await browser.newContext({ viewport: { width: 821, height: 462 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", problem => errors.push(problem.message));
  await page.route("**/src/game.js", async route => {
    const response = await route.fetch();
    const script = await response.text();
    assert.equal(script.split("const QA = false;").length, 2);
    await route.fulfill({ response, body: script.replace("const QA = false;", "const QA = true;") });
  });
  await page.goto(cinematic);
  await page.waitForFunction(() => window.SurvivorDemo?.ready() && window.SurvivorQA);
  await page.locator("#startBtn").click();
  await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play" && !SurvivorDemo.saving());
  const outcomes = {};
  for (const kind of ["one", "two", "three", "fusion"]) {
    await page.evaluate(kind => {
      const qa = SurvivorQA;
      const game = qa.startModel(38191);
      game.qaLabel = kind;
      game.spawnTime = 9999;
      game.encounters.schedule = [];
      game.p.inv = 10;
      const max = id => {
        let steps = 0;
        while (qa.pick(id)) steps++;
        if (!steps) throw new Error("Expected an upgrade " + id);
      };
      if (kind === "two") {
        max("cannon");
        max("lens");
        if (!qa.pick("prism")) throw new Error("Expected a partially ranked weapon for the elite cache");
      }
      if (kind === "fusion") {
        for (const [weapon, part, evolution] of [
          ["drone", "lock", "hunterswarm"],
          ["arc", "capacitor", "chainstorm"],
        ]) {
          max(weapon);
          max(part);
          if (!qa.reward(true) || !qa.pick(evolution)) throw new Error("Failed to equip " + evolution);
        }
      }
      if (kind === "three") qa.level();
      else if (!qa.reward(kind !== "one")) throw new Error("Missing an elite reward");
    }, kind);
    const cards = await page.locator("#upgradeList").evaluate(list => {
      const options = [...list.querySelectorAll("[data-pick]")];
      const bounds = list.getBoundingClientRect();
      return {
        count: options.length,
        ids: SurvivorQA.state().presented.map(({id}) => id),
        kinds: options.map(card => card.dataset.kind),
        keys: options.map(card => card.getAttribute("aria-keyshortcuts")),
        centerOffset: Math.abs((bounds.left + bounds.right - innerWidth) / 2),
        visible: options.every(card => card.getBoundingClientRect().bottom <= innerHeight + 1)
      };
    });
    if (kind === "one") assert.deepEqual(cards.kinds, ["cache"]);
    if (kind === "two") assert.deepEqual(cards.kinds, ["evo", "cache"]);
    if (kind === "three") assert.equal(cards.count, 3);
    if (kind === "fusion") assert(cards.ids.includes("thunderhive"));
    assert(cards.visible && cards.centerOffset <= 2, JSON.stringify(cards));
    assert.deepEqual(cards.keys, cards.ids.map((_, index) => String(index + 1)));
    await page.screenshot({ path: path.join(root, "qa-card-" + kind + ".png") });
    outcomes[kind] = cards;
  }
  for (const victory of [false, true]) {
    await page.evaluate(victory => {
      const qa = SurvivorQA;
      const game = qa.startModel(38191);
      game.qaLabel = victory ? "victory fixture" : "defeat fixture";
      game.spawnTime = 9999;
      game.encounters.schedule = [];
      return qa.end(victory);
    }, victory);
    const expected = victory ? "victory" : "defeat";
    assert.equal(await page.locator("#results").getAttribute("data-outcome"), expected);
    assert(await page.locator("#r2ResultRoute").isVisible());
    await page.screenshot({ path: path.join(root, "qa-result-" + expected + ".png") });
    outcomes[expected] = await page.locator("#resultState").innerText();
  }
  for (const health of [1000, 400]) {
    const phase = health === 1000 ? "1" : "2";
    await page.evaluate(health => {
      const qa = SurvivorQA;
      const game = qa.startModel(38191);
      game.qaLabel = "boss HUD fixture";
      game.spawnTime = 9999;
      game.encounters.schedule = [];
      game.enemy.length = 0;
      const id = qa.enemy("boss", 215, 120, 1000, "core");
      game.enemy.find(actor => actor.id === id).hp = health;
      qa.step(0.02);
      qa.runRender();
    }, health);
    await page.waitForFunction(phase => document.getElementById("r2BossPhase").dataset.phase === phase, phase);
    assert(await page.locator("#r2BossPhase").isVisible());
    await page.screenshot({ path: path.join(root, "qa-boss-hud-phase-" + phase + ".png") });
    outcomes["phase" + phase] = await page.locator("#r2BossPhase").innerText();
  }
  assert.deepEqual(errors, []);
  await context.close();
  return outcomes;
}

(async()=>{
  const chrome=await chromium.launch({channel:"chrome",headless:true});
  const safari=await webkit.launch({headless:true});
  const results=[];
  for (const [browser,engine] of [[chrome,"chromium"],[safari,"webkit"]]) {
    for (const home of ["cinematic","hangar"]) {
      for (const size of [[821,462],[1280,720],[1920,1080],[390,844],[320,568]]) {
        const result=await run(browser,engine,home,size,engine==="chromium" && size[0]===821);
        results.push(result);
        process.stdout.write(engine+" "+home+" "+size.join("×")+" PASS\n");
      }
    }
  }
  const fixtureResults = await fixtures(chrome);
  fs.writeFileSync(path.join(root, "ui-results.json"), JSON.stringify({ results, fixtures: fixtureResults }, null, 2));
  await chrome.close();
  await safari.close();
})().catch(error=>{console.error(error);process.exit(1);});
