"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");
const [url,out]=process.argv.slice(2);
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  const page=await browser.newPage({viewport:{width:821,height:462},acceptDownloads:true});
  try{
    await page.goto(url);
    assert.match(await page.locator("h1").innerText(),/RC3.4.8/);
    assert.equal(await page.locator("#icon-grid tbody tr").count(),21);
    const preview=page.locator('img[src="media/singularity-1280.gif"]').first();
    await preview.evaluate(image=>image.decode());
    const first=await preview.screenshot();
    await page.waitForTimeout(280);
    assert.notDeepEqual(first,await preview.screenshot());
    await page.locator("#review").scrollIntoViewIfNeeded();
    for(const select of await page.locator("select").all())await select.selectOption("B");
    await page.locator("textarea").fill("审片回归，不算主创签收");
    await page.getByRole("button",{name:"保存审核"}).click();
    await page.reload();
    assert.equal(await page.locator("textarea").inputValue(),"审片回归，不算主创签收");
    const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"导出 JSON"}).click()]);
    const payload=JSON.parse(await fs.readFile(await download.path(),"utf8"));
    assert.equal(payload.build,"0.7.0-rc3.4.8");
    assert.equal(Object.values(payload.scores).filter(x=>x==="B").length,6);
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>document.documentElement.scrollWidth<=window.innerWidth);
    await fs.writeFile(out,JSON.stringify({scenes:11,icons:126,playedGif:true,storedAndReloaded:true,exported:true,touchWidth:390},null,2)+"\n");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
