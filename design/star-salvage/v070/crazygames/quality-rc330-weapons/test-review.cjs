const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");

async function main() {
  const [url,output]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const page=await browser.newPage({viewport:{width:907,height:510},acceptDownloads:true});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    await page.goto(url);
    assert.equal(await page.locator("section:visible").count(),1);
    assert.match(await page.locator("h1").textContent(),/W09/);
    await page.locator("section img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    assert(await page.evaluate(()=>{
      const clip=document.querySelector("#repairpod-gif").getBoundingClientRect();
      const form=document.querySelector("#motion").getBoundingClientRect();
      return form.top>=clip.bottom&&form.top-clip.bottom<90;
    }));
    const submit=page.getByRole("button",{name:"提交 W09 复审"});
    const exporter=page.getByRole("button",{name:"导出复审记录"});
    await submit.click();
    assert.equal(await exporter.isVisible(),false);
    await page.locator('[name="choice"]').selectOption("B");
    await page.locator('[name="motion"]').selectOption("A");
    await page.locator('[name="notes"]').fill("测试意见");
    await submit.click();
    await page.reload();
    assert.equal(await page.locator('[name="notes"]').inputValue(),"测试意见");
    const [download]=await Promise.all([page.waitForEvent("download"),exporter.click()]);
    const data=JSON.parse(await fs.readFile(await download.path(),"utf8"));
    assert.deepEqual(data,{build:"RC3.2.10",weapons:{W09:{choice:"B",motion:"A",notes:"测试意见"}}});
    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await mobile.goto(url);
    assert(await mobile.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(errors,[]);
    await fs.writeFile(output,JSON.stringify({onlyW09:true,imagesDecoded:true,formAdjacent:true,choiceAndRating:true,
      blankSubmissionBlocked:true,savedAfterReload:true,jsonExport:true,mobileNoOverflow:true},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
