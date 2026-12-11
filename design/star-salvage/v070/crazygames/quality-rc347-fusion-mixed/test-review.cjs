const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");
const [url,out]=process.argv.slice(2);

async function main(){
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const page=await browser.newPage({viewport:{width:821,height:462},acceptDownloads:true});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    page.on("response",response=>{if(response.status()>=400)errors.push(response.url());});
    await page.goto(url);
    await page.locator("main img").evaluateAll(rows=>Promise.all(rows.map(row=>row.decode())));
    assert.equal(await page.locator("main img[src$='.gif']").count(),3);
    assert.equal(await page.locator("select").count(),1);
    const save=page.getByRole("button",{name:"保存综合审核"});
    const download=page.getByRole("button",{name:"导出审核记录"});
    await save.click();
    assert.equal(await download.isVisible(),false);
    await page.selectOption("#grade","B");
    await page.fill("#notes","密集场景的范围提示");
    await save.click();
    await page.reload();
    assert.equal(await page.locator("#grade").inputValue(),"B");
    await page.setViewportSize({width:390,height:844});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const [file]=await Promise.all([page.waitForEvent("download"),download.click()]);
    const actual=JSON.parse(await fs.readFile(await file.path(),"utf8"));
    assert.deepEqual(actual,{review:"RC3.4.7",game:"0.7.0-rc3.4.6-b",scope:"fusion-mixed",grade:"B",notes:"密集场景的范围提示"});
    assert.deepEqual(errors,[]);
    await fs.writeFile(out,JSON.stringify({review:actual.review,singleGrade:true,gifsDecoded:3,saved:true,export:true,mobileOverflow:false},null,2)+"\n");
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
