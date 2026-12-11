/* Additional actual screens and visible English text audit at 390×844. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const [base,out] = process.argv.slice(2);
const viewport={width:390,height:844};

async function visit(browser,mode) {
  const dir=path.join(out,mode);
  await fs.mkdir(dir,{recursive:true});
  const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:true,isMobile:true});
  try{
    const page=await context.newPage();
    const errors=[], shots={};
    page.on("pageerror",error=>errors.push(error.message));
    const url=new URL(mode+"/",base);
    url.searchParams.set("lang",mode==="en"?"zh-CN":"en");
    await page.goto(url.href);
    await page.waitForFunction(()=>window.SurvivorDemo?.ready());
    await page.addStyleTag({content:"body.taptap-mobile{--tap-top:47px;--tap-right:8px;--tap-bottom:34px;--tap-left:8px}"});
    assert.equal(await page.evaluate(()=>document.documentElement.lang),mode==="en"?"en":"zh-CN");
    const tap=selector=>page.locator(selector).first().tap();
    async function shot(name, selector) {
      const panel=page.locator(selector);
      await panel.waitFor({state:"visible"});
      shots[name]=await panel.evaluate(async root=>{
        await document.fonts.ready;
        const imgs=[...root.querySelectorAll("img")].filter(img=>img.getClientRects().length);
        await Promise.all(imgs.map(img=>img.decode()));
        return root.innerText.trim();
      });
      if(mode==="en") assert(!/[\u3400-\u9fff]/.test(shots[name]),name+" "+shots[name]);
      await page.screenshot({path:path.join(dir,name+".png")});
    }
    await page.locator("#rc360Difficulty").selectOption("easy");
    await shot("20-easy-difficulty","#start");
    await page.locator("#rc360Difficulty").selectOption("hard");
    await shot("21-hard-difficulty","#start");
    await tap("#rc3HomeArchive");
    const categories=[
      ["rc3ArchiveParts","22-support-codex"],
      ["r3Evolutions","23-locked-evolutions"],
      ["r3Fusions","24-locked-fusions"],
      ["rc3ArchiveEndless","25-endless-upgrades"],
    ];
    for(const [name,label] of categories){
      await tap('#rc3ArchiveTabs [data-pane="'+name+'"]');
      await shot(label,"#r3Archive");
    }
    await tap("#r3ArchiveClose");
    await tap("#startBtn");
    await page.waitForFunction(()=>SurvivorDemo.state()?.mode==="play"&&!SurvivorDemo.saving());
    await tap("#pauseBtn");
    await page.waitForFunction(()=>!SurvivorDemo.saving());
    await page.reload();
    await page.waitForFunction(()=>window.SurvivorDemo?.ready());
    await page.addStyleTag({content:"body.taptap-mobile{--tap-top:47px;--tap-right:8px;--tap-bottom:34px;--tap-left:8px}"});
    await page.locator("#continueBtn").waitFor({state:"visible"});
    await shot("26-resume-home","#start");
    assert.deepEqual(errors,[]);
    await fs.writeFile(path.join(dir,"panels.json"),JSON.stringify({viewport,locale:await page.evaluate(()=>document.documentElement.lang),shots,errors},null,2)+"\n");
  } finally {await context.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  try{for(const mode of ["cn","en"]) await visit(browser,mode);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
