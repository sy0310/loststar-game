/* Production entry point, actual buttons and IndexedDB. The wallet is earned in one real run. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const { steer, inputDirections } = require("../tests/capture-v065.cjs");

const [url, oldUrl, out] = process.argv.slice(2);
assert(url && oldUrl && out,"Usage: <round 3 URL> <C3A URL> <new directory>");
const viewport = {width:1280,height:720};
const go = page => page.goto(url,{waitUntil:"domcontentloaded",timeout:120000});
const wait = (page, fn, value, timeout = 120000) => page.waitForFunction(fn,value,{polling:250,timeout});

async function setup(browser, seed, storageState) {
  const context = await browser.newContext({viewport,storageState});
  await context.addInitScript(value => {
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = target => {
      if (target instanceof Uint32Array && target.length === 1) {
        target[0] = value;
        return target;
      }
      return random(target);
    };
  },seed);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror",error=>errors.push(error.message));
  return {context,page,errors};
}

async function start(page) {
  await wait(page,()=>SurvivorDemo?.ready());
  assert(!await page.evaluate(()=>Boolean(window.SurvivorQA)));
  if (await page.locator("#results").isVisible()) await page.locator("#menuBtn").click();
  await page.locator("#startBtn").click();
  await wait(page,()=>["play","upgrade","pause"].includes(SurvivorDemo.state()?.mode)&&!SurvivorDemo.saving());
  if (await page.locator("#pause").isVisible()) await page.locator("#resumeBtn").click();
}

function pilot({ steering, directions, target }) {
  const move = (0,eval)("(" + steering + ")");
  let choice = -1;
  let pressed = [];
  window.r3PlayerPilot = () => {
    const g = SurvivorDemo.state();
    const state = {mode:g.mode,credits:g.credits, time:g.time,kills:g.kills, level:g.level, hp:g.p.hp};
    if (g.mode === "upgrade") {
      const selection = document.querySelector("[data-growth-route]");
      if (target && selection && g.level >= 3 && !selection.value) {
        selection.value = target;
        selection.dispatchEvent(new Event("change",{bubbles:true}));
        return state;
      }
      const repair = g.presented.findIndex(item=>item.id==="repair");
      const targetIds = target ? ["cannon","lens","shield","armor","piercebeam","reactiveaegis","ionbastion"] : [];
      const score = ({id,kind,recipeRecommended,firepowerRecommended}) => {
        if (kind === "fusion") return 100;
        if (kind === "evo") return 80;
        if (id === "repair") return g.p.hp < g.p.maxhp*.5 ? 32 : 0;
        return (targetIds.includes(id)?22:0) + (kind==="cache"?11:0)
          + (kind==="active"?12:0) + Number(recipeRecommended===true)*7 + Number(firepowerRecommended===true)*3;
      };
      const index = repair >= 0 && g.p.hp < g.p.maxhp*.31 ? repair
        : g.presented.map((option,i)=>({i,score:score(option)})).sort((a,b)=>b.score-a.score)[0].i;
      document.querySelector('[data-pick="' + index + '"]').click();
    } else if (g.mode === "pause") {
      document.getElementById("resumeBtn").click();
    } else if (g.mode === "play") {
      choice = move(g,choice,true,{width:1280,height:720,hudTop:105});
      const next = directions[choice];
      for (const key of pressed.filter(item=>!next.includes(item))) {
        window.dispatchEvent(new KeyboardEvent("keyup",{key,bubbles:true}));
      }
      for (const key of next) window.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true}));
      pressed = next;
    }
    return state;
  };
}

async function normalPilot(page, callback, target = null, timeout = 390000) {
  await page.evaluate(pilot,{steering:steer.toString(),directions:inputDirections,target});
  const end = Date.now()+timeout;
  while (Date.now()<end) {
    const state = await page.evaluate(()=>r3PlayerPilot());
    if (await callback(state)) return state;
    await page.waitForTimeout(180);
  }
  throw Error("Normal pilot timeout");
}

async function settle(page) {
  if (await page.evaluate(()=>SurvivorDemo.state().mode==="play")) await page.keyboard.press("p");
  await page.locator("#leaveBtn").waitFor();
  await page.locator("#leaveBtn").evaluate(button=>{button.click();button.click();});
  await wait(page,()=>SurvivorDemo.state().mode === "results" && !SurvivorDemo.saving());
}

async function earnWallet(browser) {
  const {context,page,errors} = await setup(browser,38191);
  try {
    await go(page);
    await start(page);
    const before = await page.evaluate(()=>SurvivorDemo.profile());
    assert.equal(before.credits,0);
    const runs = [];
    while (runs.length < 5) {
      const state = await normalPilot(page,nullState=>nullState.mode==="results" ||
        nullState.mode==="play" && nullState.credits>=274);
      if (state.mode === "play") await settle(page);
      await wait(page,()=>!SurvivorDemo.saving());
      const profile = await page.evaluate(()=>SurvivorDemo.profile());
      runs.push({state,profile});
      if (profile.credits >= 274) {
        const after = await context.storageState({indexedDB:true});
        assert(after.origins.some(o=>o.indexedDB?.length));
        await page.screenshot({path:path.join(out,"wallet-earned.png")});
        assert.deepEqual(errors,[]);
        const wallet = {runs,save:after,profile};
        fs.writeFileSync(path.join(out,"earned-wallet.local.json"),JSON.stringify(wallet));
        return wallet;
      }
      await page.locator("#retryBtn").click();
    }
    throw Error("Could not earn wallet");
  } finally { await context.close(); }
}

async function starter(browser, wallet, weapon, index) {
  const {context,page,errors} = await setup(browser,711601+7919*index,wallet.save);
  let stage = "loading earned profile";
  try {
    await go(page);
    await wait(page,()=>SurvivorDemo?.ready());
    const loaded = await page.evaluate(()=>SurvivorDemo.profile());
    assert.equal(loaded.credits,wallet.profile.credits);
    stage = "buying via refit";
    await page.locator("#resultDockBtn").click();
    await page.locator("#chooseLaunchBtn").click();
    await page.locator('[data-launch-weapon="' + weapon + '"]').click();
    await page.locator("#bookLaunchBtn").click();
    await wait(page,w=>SurvivorDemo.profile()?.launchPlan?.weapon===w&&!SurvivorDemo.saving(),weapon);
    stage = "reloading reservation";
    const booked = await page.evaluate(()=>SurvivorDemo.profile());
    assert.equal(loaded.credits-booked.credits,200);
    await page.reload({waitUntil:"domcontentloaded",timeout:120000});
    await wait(page,w=>SurvivorDemo?.ready()&&SurvivorDemo.profile()?.launchPlan?.weapon===w,weapon);
    stage = "normal launch";
    await start(page);
    const started = await page.evaluate(()=>({profile:SurvivorDemo.profile(),launch:SurvivorDemo.state().launchWeapon, active:SurvivorDemo.state().active}));
    assert.equal(started.launch,weapon);
    assert.equal(started.active[weapon],1);
    assert.equal(started.profile.launchPlan,undefined);
    assert.equal(started.profile.credits,booked.credits);
    stage = "first upgrade";
    const first = await wait(page,w=>{
      const g=SurvivorDemo.state();
      if (g.mode==="pause") document.getElementById("resumeBtn").click();
      return g.mode==="upgrade" && { time:g.time, damage:g.metrics.damage[w] || 0, cards:g.presented.map(x=>x.id) };
    },weapon,85000).then(handle=>handle.jsonValue());
    assert(first.damage>0 && first.time<=60);
    await page.screenshot({path:path.join(out,"starter-" + weapon + ".png"),timeout:8000}).catch(()=>{});
    stage = "settling and restarting";
    await page.locator("#upgradeList [data-pick]").first().click();
    await wait(page,()=>SurvivorDemo.state().mode==="play"&&!SurvivorDemo.saving());
    await settle(page);
    const beforeRetry = await page.evaluate(()=>SurvivorDemo.profile());
    assert.equal(beforeRetry.runs,loaded.runs+1);
    await page.locator("#retryBtn").click();
    await wait(page,()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    const retry = await page.evaluate(()=>({launch:SurvivorDemo.state().launchWeapon,profile:SurvivorDemo.profile()}));
    assert.equal(retry.launch,"cannon");
    assert.equal(retry.profile.credits,beforeRetry.credits);
    assert.deepEqual(errors,[]);
    return {weapon, before:loaded, booked, started, first, beforeRetry, retry};
  } catch (error) {
    throw Error(stage + ": " + error.message);
  } finally { await context.close(); }
}

async function naturalArchive(browser) {
  const {context,page,errors} = await setup(browser,413);
  const replayRate = Number(process.env.R3_ARCHIVE_REPLAY || 1);
  if (replayRate > 1) await context.addInitScript(rate => {
    const nativeRAF = requestAnimationFrame.bind(window);
    let time = performance.now(), sequence = 0;
    const pending = new Map();
    window.requestAnimationFrame = callback => {
      pending.set(++sequence,callback);
      return sequence;
    };
    window.cancelAnimationFrame = id => pending.delete(id);
    const replay = () => {
      for (let step=0;step<rate;step++) {
        const ready = [...pending.entries()];
        time += 1000/60;
        for (const [id, callback] of ready) {
          if (pending.delete(id)) callback(time);
        }
      }
      nativeRAF(replay);
    };
    nativeRAF(replay);
  },replayRate);
  try {
    await go(page);
    await start(page);
    const result = await normalPilot(page,async state=>{
      if (state.mode==="results") return true;
      const archive = await page.evaluate(()=>SurvivorDemo.profile().discoveries?.items);
      return Boolean(archive?.ionbastion) && state.mode==="play";
    },"cannon",600000);
    if (result.mode==="play") await settle(page);
    await wait(page,()=>!SurvivorDemo.saving());
    const before = await page.evaluate(()=>({profile:SurvivorDemo.profile(),receipt:SurvivorDemo.store().lastResult}));
    assert(before.profile.discoveries?.items?.piercebeam, "No true evolution reached");
    fs.writeFileSync(path.join(out,"archive-obtained.json"),JSON.stringify({result,before,replayRate},null,2)+"\n");
    await page.locator("#r3ResultArchive").evaluate(button=>button.click());
    await page.locator(".r3-archive-item[data-found=true]").first().waitFor({timeout:90000});
    const displayed = await page.locator("#r3ArchiveCount").textContent();
    assert.equal(displayed,Object.keys(before.profile.discoveries.items).length + " / 12");
    await page.screenshot({path:path.join(out,"archive-natural.png"),timeout:12000}).catch(()=>{});
    await page.locator("#r3ArchiveClose").evaluate(button=>button.click());
    await page.reload({waitUntil:"domcontentloaded",timeout:120000});
    await wait(page,()=>SurvivorDemo?.ready());
    const after = await page.evaluate(()=>({profile:SurvivorDemo.profile(),receipt:SurvivorDemo.store().lastResult}));
    assert.deepEqual(before,after);
    assert.deepEqual(errors,[]);
    return {result,before,after,displayed,replayRate};
  } finally { await context.close(); }
}

async function migrate(browser) {
  const {context,page,errors} = await setup(browser,92);
  try {
    const host = new URL(url).origin;
    const old = new URL(oldUrl);
    const pattern = host+"/**";
    await page.route(pattern, async route => {
      const target = new URL(route.request().url());
      const response = await route.fetch({url:new URL(target.pathname+target.search,old).href});
      await route.fulfill({response});
    });
    await go(page);
    await start(page);
    await wait(page,()=>SurvivorDemo.state().mode==="upgrade"&&!SurvivorDemo.saving());
    const oldSave = await page.evaluate(()=>SurvivorDemo.store().active.snapshot);
    assert(oldSave.game.presented.length);
    await page.unroute(pattern);
    await page.reload({waitUntil:"domcontentloaded",timeout:120000});
    await wait(page,()=>SurvivorDemo?.ready());
    await page.locator("#continueBtn").click();
    await wait(page,()=>SurvivorDemo.state().mode==="upgrade"&&!SurvivorDemo.saving());
    const resumed = await page.evaluate(()=>SurvivorDemo.store().active.snapshot);
    assert.deepEqual(oldSave,resumed);
    await page.keyboard.press("1");
    await wait(page,()=>SurvivorDemo.state().mode==="play");
    assert.deepEqual(errors,[]);
    return {oldRules:oldSave.game.rules, continuedRules:resumed.game.rules, cards:resumed.game.presented.map(x=>x.id)};
  } finally { await context.close(); }
}

async function main() {
  fs.mkdirSync(out);
  const browser = await chromium.launch({channel:"chrome",args:["--disable-renderer-backgrounding","--disable-background-timer-throttling"]});
  const report = {scope:"Production code, actual browser with normal new games; one genuinely earned IndexedDB wallet copied to six independent contexts.",
    browser:browser.version(), starters:[]};
  const save = () => fs.writeFileSync(path.join(out,"player.json"),JSON.stringify(report,null,2)+"\n");
  const attempt = promise => promise.then(value=>({status:"PASS",value}),error=>({status:"FAIL",error:String(error)}));
  try {
    if (process.env.R3_ARCHIVE_ONLY === "1") {
      report.naturalArchive = await attempt(naturalArchive(browser));
      report.status = report.naturalArchive.status;
      save();
      assert.equal(report.status,"PASS");
      return;
    }
    const migration = attempt(migrate(browser)).then(value=>{report.migration=value;save();});
    const wallet = process.env.R3_EARNED_WALLET ? JSON.parse(fs.readFileSync(process.env.R3_EARNED_WALLET,"utf8")) : await earnWallet(browser);
    report.wallet = {runs:wallet.runs, profile:wallet.profile};
    save();
    const weapons = ["drone","arc","missile","blade","prism","gravity"];
    for (const [index,weapon] of weapons.entries()) {
      const result = await attempt(starter(browser,wallet,weapon,index));
      report.starters.push({weapon,...result});
      save();
    }
    await migration;
    report.naturalArchive = await attempt(naturalArchive(browser));
    report.status=report.naturalArchive.status==="PASS"&&report.migration.status==="PASS"&&
      report.starters.length===6&&report.starters.every(row=>row.status==="PASS")?"PASS":"FAIL";
    save();
    assert.equal(report.status,"PASS");
  } catch (error) {
    report.error=String(error);
    save();
    throw error;
  } finally { await browser.close(); }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
