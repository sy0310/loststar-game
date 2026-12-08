const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");

async function main(){
  const [url,output]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const page=await browser.newPage({viewport:{width:907,height:510},acceptDownloads:true});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(url);
    assert.match(await page.locator("h1").textContent(),/FU02/);
    await page.locator("section img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    assert(await page.evaluate(()=>{
      const gif=document.querySelector("#attack-gif").getBoundingClientRect();
      const form=document.querySelector("form").getBoundingClientRect();
      return form.top>=gif.bottom&&form.top-gif.bottom<75;
    }));
    assert.equal(await page.locator("select").count(),2);
    const fields={shape:"B",motion:"C",notes:"测试"};
    const submit=page.getByRole("button",{name:"保存 FU02 复审"});
    const exporter=page.getByRole("button",{name:"导出复审记录"});
    await submit.click();
    assert.equal(await exporter.isVisible(),false);
    for(const field of ["shape","motion"]) await page.locator(`[name="${field}"]`).selectOption(fields[field]);
    await page.locator("[name=notes]").fill(fields.notes);
    await submit.click();
    await page.reload();
    assert.equal(await page.locator("[name=motion]").inputValue(),"C");
    const [download]=await Promise.all([page.waitForEvent("download"),exporter.click()]);
    const saved=JSON.parse(await fs.readFile(await download.path(),"utf8"));
    assert.deepEqual(saved,{build:"RC3.4.4",weapons:{FU02:fields}});
    const touch=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await touch.goto(url);
    assert(await touch.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(errors,[]);
    await fs.writeFile(output,JSON.stringify({gifDecoded:true,formAdjacent:true,twoRatings:true,blankBlocked:true,
      savedAfterReload:true,jsonExport:true,touchNoOverflow:true},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
