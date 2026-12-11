const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");

async function main(){
  const [url,output]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const page=await browser.newPage({viewport:{width:907,height:510},acceptDownloads:true});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    await page.goto(url);
    await page.waitForFunction(()=>[...document.querySelectorAll("video")].every(video=>video.readyState>=1));
    const clips=await page.locator("video").evaluateAll(list=>list.map(video=>[video.videoWidth,video.videoHeight,video.duration]));
    assert.deepEqual(clips,[[1280,720,12],[1280,720,12]]);
    assert.equal(await page.locator("form select").count(),1);
    assert(await page.evaluate(()=>{
      const groups=document.querySelector(".groups").getBoundingClientRect();
      const form=document.querySelector("form").getBoundingClientRect();
      return form.top>=groups.bottom&&form.top-groups.bottom<65;
    }));
    const submit=page.getByRole("button",{name:"保存综合审核"});
    const exporter=page.getByRole("button",{name:"导出审核记录"});
    await submit.click();
    assert.equal(await exporter.isVisible(),false);
    await page.locator("[name=grade]").selectOption("B");
    await page.locator("[name=notes]").fill("测试意见");
    await submit.click();
    await page.reload();
    assert.equal(await page.locator("[name=grade]").inputValue(),"B");
    const [download]=await Promise.all([page.waitForEvent("download"),exporter.click()]);
    assert.deepEqual(JSON.parse(await fs.readFile(await download.path(),"utf8")),
      {build:"0.7.0-rc3.2.13-a",review:"six-slot-composition",grade:"B",notes:"测试意见"});
    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await mobile.goto(url);
    assert(await mobile.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(errors,[]);
    await fs.writeFile(output,JSON.stringify({clips,oneOverallRating:true,blankSubmissionBlocked:true,
      formAdjacent:true,savedAfterReload:true,jsonExport:true,mobileNoOverflow:true},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
