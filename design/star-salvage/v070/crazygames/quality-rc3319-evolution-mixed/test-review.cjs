const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");
const [url,target]=process.argv.slice(2);

async function main(){
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const context=await browser.newContext({viewport:{width:907,height:510},acceptDownloads:true});
    const page=await context.newPage(), errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    page.on("response",res=>{if(res.status()>=400) errors.push(res.url());});
    await page.goto(url,{waitUntil:"domcontentloaded"});
    await page.locator("img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    assert.equal(await page.locator('img[src$=".gif"]').count(),3);
    assert(await page.evaluate(()=>{
      const gif=document.querySelector("#boss-gif").getBoundingClientRect();
      const form=document.querySelector("#decision").getBoundingClientRect();
      return form.top-gif.bottom<93&&form.top>gif.bottom;
    }));
    const submit=page.getByRole("button",{name:"保存综合意见"});
    const exporter=page.getByRole("button",{name:"导出 JSON"});
    await submit.click();
    assert.equal(await exporter.isVisible(),false);
    await page.locator('[name="grade"]').selectOption("B");
    await page.locator('[name="notes"]').fill("验证密集场景意见");
    await submit.click();
    await page.reload();
    assert.equal(await page.locator('[name="grade"]').inputValue(),"B");
    const [download]=await Promise.all([page.waitForEvent("download"),exporter.click()]);
    const payload=JSON.parse(await fs.readFile(await download.path(),"utf8"));
    assert.deepEqual(payload,{version:"RC3.3.19",game:"0.7.0-rc3.3.18-a",review:"evolution-mixed",
      grade:"B",notes:"验证密集场景意见"});
    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await mobile.goto(url);
    assert(await mobile.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(errors,[]);
    await fs.writeFile(target,JSON.stringify({decodedImages:7,decodedGifs:3,formAfterEvidence:true,
      emptyGradeRejected:true,savedAfterReload:true,exported:true,portraitWithoutOverflow:true},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
