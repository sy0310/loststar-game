/* Capture real game drawing and real contacts at a shared 30 fps simulation clock. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {chromium} = require("@playwright/test");

const [baseline,a,b,output] = process.argv.slice(2);
const packages = {old:baseline,a,b};

async function replay(browser, tag, url) {
  const context = await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror",error=>errors.push(error.message));
  const directory = path.join(output,tag);
  await fs.mkdir(directory,{recursive:true});
  try {
    await context.addInitScript(() => {
      const fill = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = array => {
        if (array instanceof Uint32Array && array.length === 1) {array[0] = 601; return array;}
        return fill(array);
      };
    });
    await page.route("**/src/game.js", async route => {
      const response = await route.fetch();
      const source = await response.text();
      const next = source.replace("  if (QA)\n    window.SurvivorQA","  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);','if (g && g.mode === "play" && !window.bladeHold) update(dt);')
        .replace("      start: reset,", "      start: reset,\n      bladeRadius,");
      assert(next.includes("      bladeRadius,") && next.includes("window.bladeHold") && next !== source);
      await route.fulfill({response,body:next});
    });
    await page.exposeFunction("saveBladeFrame",async (number,data) => {
      await fs.writeFile(path.join(directory, String(number).padStart(4,"0")+".png"), Buffer.from(data,"base64"));
    });
    await page.goto(url + "?lang=en");
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    await page.evaluate(()=>window.bladeHold=true);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play");
    const report = await page.evaluate(async () => {
      const qa = SurvivorQA, g = qa.state();
      const contactLog = [];
      const batch = SurvivorRC324, onContact = batch.bladeHit;
      batch.bladeHit = (game,index,x,y,heading) => {
        contactLog.push({time:game.time,index,x,y,heading});
        onContact(game,index,x,y,heading);
      };
      g.time = 94;
      g.active = {blade:1};
      g.passive = {};
      g.evolved = {};
      g.fused = {};
      g.spawnTime = 1000;
      g.enemy = [];
      const center = [g.p.x,g.p.y];
      const radius = qa.bladeRadius();
      for (let index=0; index<8; index++) {
        const theta = index*Math.PI/4;
        qa.enemy("skimmer",center[0]+Math.cos(theta)*radius,center[1]+Math.sin(theta)*radius,1000);
      }
      const source = document.querySelector("#game");
      const clip = Object.assign(document.createElement("canvas"),{width:432,height:432});
      const ctx = clip.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const left = Math.round(source.width / 2) - clip.width / 2;
      const top = Math.round(source.height * .51) - clip.height / 2;
      for (let frame=0; frame<270; frame++) {
        qa.runRender();
        ctx.drawImage(source,left,top,clip.width,clip.height,0,0,clip.width,clip.height);
        await saveBladeFrame(frame,clip.toDataURL("image/png").split(",")[1]);
        qa.step(1/30);
      }
      return {seconds:g.time-94,radius,center,damage:g.metrics.damage.blade,contactLog};
    });
    assert(report.contactLog.length >= 30 && report.damage > 0);
    assert.deepEqual(errors,[]);
    return report;
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const reports = {};
    for (const [tag,url] of Object.entries(packages)) {
      reports[tag] = await replay(browser,tag,url);
      console.log(tag,reports[tag].contactLog.length,reports[tag].damage);
    }
    assert.deepEqual(reports.old,reports.a);
    assert.deepEqual(reports.old,reports.b);
    await fs.writeFile(path.join(output,"blade-replay.json"),JSON.stringify(reports,null,2)+"\n");
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
