/* Real browser resume, normal spawn and telegraph evidence for the formation build. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("@playwright/test");
const { enableQa } = require("./crazygames-full-art-test.cjs");

const [baseline, candidate, out] = process.argv.slice(2);
assert(baseline && candidate && out, "Usage: <C3A URL> <F1 URL> <new-output-directory>");
fs.mkdirSync(out);

async function ready(page) {
  await page.waitForFunction(() => SurvivorDemo?.ready());
  assert.equal(await page.evaluate(() => Boolean(window.SurvivorQA)), false);
}

async function firstOffer(page) {
  await page.waitForFunction(() => SurvivorDemo.state()?.mode === "upgrade", null, {timeout:18000});
  await page.waitForFunction(() => !SurvivorDemo.saving());
  return page.evaluate(() => {
    const g = SurvivorDemo.state();
    return {time:g.time, rules:g.rules, cards:g.presented, firstEnemies:g.metrics.spawned};
  });
}

async function roundTrip(browser, engine, viewport) {
  const phone = viewport.height > viewport.width;
  const context = await browser.newContext({viewport, hasTouch:phone});
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await context.addInitScript(() => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = 413;
        return array;
      }
      return original(array);
    };
  });
  try {
    const old = await context.request.get(new URL("src/game.js", baseline).href);
    assert(old.ok());
    const oldScript = await old.body();
    await page.route("**/src/game.js", route => route.fulfill({contentType:"application/javascript", body:oldScript}));
    await page.goto(candidate);
    await ready(page);
    await page.locator("#startBtn").click();
    const before = await firstOffer(page);
    assert.equal(before.rules.waveFormationsVersion, undefined);

    await page.unroute("**/src/game.js");
    await page.reload();
    await ready(page);
    await page.locator("#continueBtn").click();
    const restored = await firstOffer(page);
    assert.deepEqual(restored, before);

    await page.locator("#upgradeList [data-pick]").first().click();
    await page.locator("#pauseBtn").click();
    await page.locator("#leaveBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "results" && !SurvivorDemo.saving());
    await page.locator("#retryBtn").click();
    const fresh = await firstOffer(page);
    assert.equal(fresh.rules.waveFormationsVersion, 1);
    await page.screenshot({path:path.join(out, engine + "-" + viewport.width + "-first-card.png")});
    await page.reload();
    await ready(page);
    await page.locator("#continueBtn").click();
    assert.deepEqual(await firstOffer(page), fresh);
    assert.deepEqual(errors, []);
    return {engine,viewport,build:await page.evaluate(() => SurvivorBuild),
      legacyFirstCard:before.time, newFirstCard:fresh.time, legacyRestored:true, newRestored:true};
  } finally {
    await context.close();
  }
}

async function chargeProof(browser) {
  const context = await browser.newContext({viewport:{width:1280,height:720}});
  const page = await context.newPage();
  try {
    await enableQa(page);
    await page.goto(candidate);
    await page.waitForFunction(() => SurvivorDemo?.ready());
    await page.locator("#startBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play" && !SurvivorDemo.saving());
    await page.evaluate(() => {
      const g = SurvivorQA.startModel(413);
      g.time = 63.2;
      g.spawnTime = 0.01;
      g.p.inv = 15;
      g.active = {};
      g.encounters.schedule = [];
      g.qaLabel = "F1 · Strike wave";
    });
    const lancer = await page.waitForFunction(() => SurvivorQA.state()?.enemy.find(enemy => enemy.t === "lancer"));
    const {id} = await lancer.jsonValue();
    await page.screenshot({path:path.join(out,"f1-charge-formation.png")});
    await page.waitForFunction(id => SurvivorQA.state().enemy.some(enemy => enemy.id === id && enemy.warn > 0), id);
    await page.screenshot({path:path.join(out,"f1-charge-warning.png")});
    await page.waitForFunction(id => SurvivorQA.state().enemy.some(enemy => enemy.id === id && enemy.charge > 0), id);
    const dash = await page.evaluate(id => {
      const g = SurvivorQA.state();
      const enemy = g.enemy.find(entry => entry.id === id);
      return {time:g.time, kind:enemy.t, lockedHeading:enemy.chargeAngle, advertisedHeading:enemy.aim};
    }, id);
    assert.equal(dash.lockedHeading, dash.advertisedHeading);
    await page.screenshot({path:path.join(out,"f1-charge-dash.png")});
    return dash;
  } finally {
    await context.close();
  }
}

async function main() {
  const chrome = await chromium.launch({channel:"chrome"});
  const safariEngine = await webkit.launch();
  const report = {scope:"Real browser. Normal saves are exercised on the candidate origin. Dash is a separate QA fixture.",
    rows:[]};
  try {
    report.rows.push(await roundTrip(chrome, "chrome", {width:907,height:510}));
    report.rows.push(await roundTrip(safariEngine, "webkit", {width:390,height:844}));
    report.dash = await chargeProof(chrome);
    report.status = "PASS";
  } catch (error) {
    report.status = "FAIL";
    report.error = String(error);
    throw error;
  } finally {
    fs.writeFileSync(path.join(out,"browser.json"),JSON.stringify(report,null,2)+"\n");
    await Promise.all([chrome.close(), safariEngine.close()]);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
