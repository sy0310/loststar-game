#!/usr/bin/env node
/* Save migration and guided cards through the packaged normal entry. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("@playwright/test");

const [control, candidate, out] = process.argv.slice(2);
assert(control && candidate && out, "Usage: <full-art URL> <progression URL> <new-output>");
fs.mkdirSync(out);
const rows = [];
const sizes = [[907,510], [1216,684], [390,844]];

async function boot(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => SurvivorDemo?.ready());
  assert(await page.evaluate(() => !window.SurvivorQA));
}

async function card(page) {
  await page.waitForFunction(() => SurvivorDemo.state()?.mode === "upgrade",{},{timeout:22000});
  return page.evaluate(() => SurvivorDemo.state().presented);
}

async function begin(page) {
  await page.locator("#startBtn").click();
  await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
}

async function choose(page, index, viewport) {
  if (viewport.width >= 800) await page.keyboard.press(String(index+1));
  else await page.locator("#upgradeList [data-pick]").nth(index).tap();
}

async function resume(page) {
  await page.reload();
  await page.waitForFunction(() => SurvivorDemo?.ready());
  await page.locator("#continueBtn").click();
}

async function test(browser, engine, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor:1, hasTouch:viewport.width < 800 });
  await context.addInitScript(() => {
    // Fix the run seed while keeping multiword persistence IDs independent.
    const native = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (value) => {
      if (value instanceof Uint32Array && value.length === 1) {
        value[0]=92;
        return value;
      }
      return native(value);
    };
  });
  const page = await context.newPage();
  const row = {engine,viewport,status:"FAIL", errors:[]};
  rows.push(row);
  page.on("pageerror",error=>row.errors.push(error.message));
  page.on("response",response=>{if(response.status()>=400)row.errors.push(response.status()+" "+response.url());});
  const shot=(stage)=>page.screenshot({ path:path.join(out,engine+"-"+viewport.width+"x"+viewport.height+"-"+stage+".png") });
  try {
    // Serve the previous game logic at the new origin to exercise IndexedDB
    // snapshot compatibility with the old code, then reload the new script.
    const old = await context.request.get(new URL("src/game.js",control).href);
    assert(old.ok());
    const oldScript=await old.body();
    await page.route("**/src/game.js", route=>route.fulfill({contentType:"application/javascript",body:oldScript}));
    await boot(page,candidate);
    await begin(page);
    const oldOffer = await card(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.state().rules.recipeOffersVersion), undefined);
    await page.waitForFunction(()=>!SurvivorDemo.saving());
    await page.unroute("**/src/game.js");
    await resume(page);
    const restored = await card(page);
    assert.deepEqual(restored,oldOffer,"Upgrading the candidate regenerated existing card offers");
    assert.equal(await page.evaluate(()=>SurvivorDemo.state().rules.recipeOffersVersion), undefined);
    assert.equal(await page.locator(".cg-recipe-pick").count(),0);
    await choose(page,0,viewport);
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode === "play");
    await page.keyboard.press("p");
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode === "pause" && !SurvivorDemo.saving());
    await page.locator("#leaveBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode === "results" && !SurvivorDemo.saving());
    await page.locator("#retryBtn").click();
    const first = await card(page);
    assert.equal(await page.evaluate(()=>SurvivorDemo.state().rules.recipeOffersVersion),1);
    assert(!first.some(o=>o.recipeRecommended),"Fresh first card shouldn't be preselected");
    let index=first.findIndex(o=>o.kind==="active" && !["repairpod","cannon"].includes(o.id));
    if(index<0) index=first.findIndex(o=>o.id==="cannon" || o.id==="lens");
    assert(index>=0, "Seed should offer an initial direction");
    await choose(page,index,viewport);
    const second=await card(page);
    const recommended=second.find(o=>o.recipeRecommended);
    assert(recommended, "Focused new run should offer the recipe component");
    assert(second.filter(o=>o.recipeRecommended).length===1);
    await page.waitForFunction(()=>!SurvivorDemo.saving());
    const badge=page.locator(".cg-recipe-pick");
    assert.equal(await badge.textContent(),"Recipe pick");
    await shot("recipe");
    await resume(page);
    assert.deepEqual(await card(page),second,"Existing new-run options should also survive reload");
    await page.evaluate(()=>SurvivorI18n.setLocale("zh-CN"));
    await page.waitForFunction(()=>document.querySelector(".cg-recipe-pick")?.textContent==="配方推荐");
    await shot("recipe-zh");
    await choose(page,second.findIndex(o=>o.recipeRecommended),viewport);
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode === "play");
    const state=await page.evaluate(()=>SurvivorDemo.state());
    assert.equal(state[recommended.kind][recommended.id],recommended.level);
    assert.deepEqual(row.errors,[]);
    Object.assign(row,{status:"PASS", oldOfferPreserved:true, newOfferPreserved:true, first,second,recommended});
  } catch(error) {
    row.error=String(error);
    await shot("failure").catch(()=>{});
  } finally {
    await context.close();
  }
}

async function engine(name,type,options) {
  const browser=await type.launch(options);
  try { for(const [width,height] of sizes) await test(browser,name,{width,height}); }
  finally { await browser.close(); }
}

(async()=>{
  const results=await Promise.allSettled([engine("chrome",chromium,{channel:"chrome"}),engine("webkit",webkit,{})]);
  for(const r of results) if(r.status==="rejected") rows.push({status:"BLOCKED",error:String(r.reason)});
  const status=rows.length === 6 && rows.every(row=>row.status==="PASS") ? "PASS" : "FAIL";
  fs.writeFileSync(path.join(out,"browser.json"),JSON.stringify({status, rows},null,2)+"\n");
  for(const row of rows) console.log(row.engine,row.viewport,row.status,row.error||"");
  if(status!=="PASS") process.exitCode=1;
})();
