/* Production continuous restart and physical browser playback of late cards. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const { routes, loadout, enableQa } = require("./crazygames-full-art-test.cjs");

const [url, full] = process.argv.slice(2);
assert(url && full,"Usage: <URL> <new directory>");
const viewport = {width:1366,height:768};
const wait = (page, fn, arg) => page.waitForFunction(fn,arg,{timeout:120000,polling:200});
const navigate = page => page.goto(url,{waitUntil:"domcontentloaded",timeout:120000});

async function checkRestarts(browser) {
  const context = await browser.newContext({viewport});
  try {
    const page = await context.newPage();
    await navigate(page);
    await wait(page,()=>SurvivorDemo?.ready());
    const ids = new Set();
    const rows = [];
    for (let index=0;index<8;index++) {
      await page.locator(index ? "#retryBtn" : "#startBtn").click();
      await wait(page,()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
      const runId = await page.evaluate(()=>SurvivorDemo.store().active.id);
      assert(!ids.has(runId));
      ids.add(runId);
      await page.keyboard.press("p");
      await page.locator("#leaveBtn").evaluate(button=>{button.click();button.click();});
      await wait(page,()=>SurvivorDemo.state().mode==="results"&&!SurvivorDemo.saving());
      const result = await page.evaluate(()=>({runs:SurvivorDemo.profile().runs,
        count:SurvivorDemo.store().receipts.length,receipt:SurvivorDemo.store().lastResult.id}));
      assert.equal(result.runs,index+1);
      assert.equal(result.count,index+1);
      assert.equal(result.receipt,runId);
      rows.push(result);
    }
    return rows;
  } finally { await context.close(); }
}

async function checkPreviews(browser) {
  const context = await browser.newContext({viewport});
  try {
    const page = await context.newPage();
    await enableQa(page);
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    await navigate(page);
    await wait(page,()=>SurvivorDemo?.ready());
    await page.locator("#startBtn").click();
    const results = [];
    for (const route of routes) {
      const id = route[6];
      const offers = await loadout(page,route,"card");
      assert(offers.includes(id));
      const details = page.locator("#r3CardPreviews details");
      const before = await page.evaluate(()=>SurvivorDemo.state().presented.map(o=>o.id));
      await details.locator("summary").click();
      const video = details.locator("video");
      await video.waitFor();
      await video.evaluate(node=>node.play());
      await wait(page,()=>document.querySelector("#r3CardPreviews video")?.currentTime>.24);
      const playback = await video.evaluate(node=>({src:new URL(node.currentSrc).pathname,time:node.currentTime,
        width:node.videoWidth,height:node.videoHeight,duration:node.duration}));
      const after = await page.evaluate(()=>SurvivorDemo.state().presented.map(o=>o.id));
      assert.deepEqual(before,after);
      await page.screenshot({path:path.join(full,"preview-"+id+".png"),timeout:12000}).catch(()=>{});
      assert.equal(playback.src,"/assets/r3-preview/"+id+"-fusion.mp4");
      results.push({id,...playback});
    }
    assert.deepEqual(errors,[]);
    return results;
  } finally { await context.close(); }
}

async function main() {
  fs.mkdirSync(full);
  const browser = await chromium.launch({channel:"chrome",args:["--disable-renderer-backgrounding"]});
  const report = {browser:browser.version()};
  const write = () => fs.writeFileSync(path.join(full,"smoke.json"),JSON.stringify(report,null,2)+"\n");
  try {
    report.restarts = await checkRestarts(browser);
    write();
    report.previews = await checkPreviews(browser);
    report.status = "PASS";
    write();
  } catch (error) {
    report.status = "FAIL";
    report.error = String(error);
    write();
    throw error;
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
