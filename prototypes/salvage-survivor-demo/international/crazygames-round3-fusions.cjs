/* Captures the card, legal selection, and actual damage from each fusion. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium } = require("@playwright/test");
const { routes, loadout, enableQa } = require("./crazygames-full-art-test.cjs");

const [url,out] = process.argv.slice(2);
assert(url && out);
const wait = (page,fn,arg) => page.waitForFunction(fn,arg,{timeout:120000,polling:200});

async function take(context,page,route) {
  const id = route[6];
  const dir = path.join(out,id);
  fs.mkdirSync(dir);
  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame",({data,metadata,sessionId})=>{
    void cdp.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
    const file = "frame-" + String(frames.length).padStart(4,"0") + ".jpg";
    fs.writeFileSync(path.join(dir,file),Buffer.from(data,"base64"));
    frames.push({file,time:metadata.timestamp});
  });
  const options = await loadout(page,route,"card");
  const index = options.indexOf(id);
  assert(index >= 0);
  await cdp.send("Page.startScreencast",{format:"jpeg",quality:76,maxWidth:960,maxHeight:540,everyNthFrame:3});
  await page.waitForTimeout(650);
  await page.locator("#upgradeList [data-pick]").nth(index).evaluate(button=>button.click());
  if (id === "ionbastion") await page.evaluate(()=>{
    const run = SurvivorQA.state();
    run.p.inv=0;
    run.p.shield=1;
    SurvivorQA.forceDamage(10);
  });
  await wait(page,key=>SurvivorQA.state().metrics.damage[key] > 0,id);
  await page.waitForTimeout(2700);
  await cdp.send("Page.stopScreencast");
  await cdp.detach();
  assert(frames.length>=12);
  const list = ["ffconcat version 1.0"];
  for (const [i,item] of frames.entries()) {
    list.push("file '" + item.file + "'", "option framerate 1000");
    if (i+1<frames.length) list.push("duration "+Math.max(.001,frames[i+1].time-item.time).toFixed(6));
  }
  const file = path.join(dir,"frames.ffconcat");
  fs.writeFileSync(file,list.join("\n")+"\n");
  execFileSync("ffmpeg",["-v","error","-f","concat","-safe","0","-i",file,"-vf","fps=24,format=yuv420p",
    "-c:v","libx264","-preset","ultrafast","-crf","24","-threads","2","-movflags","+faststart",path.join(out,id+".mp4")]);
  const outcome = await page.evaluate(key=>{
    const g=SurvivorQA.state();
    return {equipped:g.fused[key],hitDamage:g.metrics.damage[key],shots:g.metrics.shots[key],
      shieldsBlocked:g.metrics.shieldsBlocked,seconds:g.time};
  },id);
  return {id,frames:frames.length,options,...outcome};
}

async function main() {
  fs.mkdirSync(out);
  const browser = await chromium.launch({channel:"chrome",args:["--disable-renderer-backgrounding"]});
  try {
    const context = await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    await enableQa(page);
    await page.goto(url,{waitUntil:"domcontentloaded",timeout:120000});
    await wait(page,()=>SurvivorDemo?.ready());
    await page.locator("#startBtn").click();
    const report = {build:await page.evaluate(()=>SurvivorBuild),results:[]};
    const save = () => fs.writeFileSync(path.join(out,"fusions.json"),JSON.stringify(report,null,2)+"\n");
    for (const route of routes) {
      report.results.push(await take(context,page,route));
      save();
    }
    assert.deepEqual(errors,[]);
    report.status="PASS";
    save();
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
