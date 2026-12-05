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
    const heading=()=>page.locator("#item h2").textContent();
    const check=async(id,fields)=>{
      assert.equal(await page.locator("#item section:visible").count(),1);
      assert.match(await heading(),new RegExp(id));
      assert.deepEqual(await page.locator("#item select").evaluateAll(nodes=>nodes.map(node=>node.name)),fields);
      await page.locator("#item img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
      assert(await page.evaluate(()=>{
        const clip=document.querySelector("[data-full-film]").parentElement.getBoundingClientRect();
        const form=document.querySelector("form").getBoundingClientRect();
        return form.top>=clip.bottom&&form.top-clip.bottom<40;
      }));
    };
    const select=async data=>{
      for(const [key,value] of Object.entries(data)) await page.locator(`select[name="${key}"]`).selectOption(value);
    };
    const submit=()=>page.getByRole("button",{name:"提交本件"}).click();
    await page.goto(url);
    await check("W07",["motion"]);
    await submit();
    await check("W07",["motion"]);
    await select({motion:"A"});
    await submit();
    await check("W08",["shape","motion"]);
    await page.reload();
    await check("W08",["shape","motion"]);
    await select({shape:"A",motion:"A"});
    await submit();
    await check("W09",["shape","motion"]);
    await select({shape:"A",motion:"B"});
    await submit();
    assert.equal(await page.getByRole("button",{name:"进入六槽混装确认"}).isVisible(),false);
    await page.getByRole("button",{name:"返回上一件"}).click();
    await check("W09",["shape","motion"]);
    assert.equal(await page.locator('select[name="motion"]').inputValue(),"B");
    await select({motion:"A"});
    await submit();
    await page.getByRole("button",{name:"进入六槽混装确认"}).click();
    assert.match(await heading(),/混装确认/);
    await page.locator("#item img").evaluate(node=>node.decode());
    await select({grade:"A"});
    await page.getByRole("button",{name:"提交混装确认"}).click();
    const [download]=await Promise.all([page.waitForEvent("download"),
      page.getByRole("button",{name:"导出复审记录"}).click()]);
    assert.deepEqual(JSON.parse(await fs.readFile(await download.path(),"utf8")),{
      build:"RC3.2.8",reviews:{W07:{motion:"A",notes:""},W08:{shape:"A",motion:"A",notes:""},
      W09:{shape:"A",motion:"A",notes:""},composition:{grade:"A",notes:""}},
    });
    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await mobile.goto(url);
    assert(await mobile.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(errors,[]);
    await fs.writeFile(output,JSON.stringify({singleItemAtATime:true,onlyFiveRequiredRatings:true,
      blankSubmissionBlocked:true,formAdjacent:true,decoded:true,resumeOnReload:true,editEarlier:true,
      mixOnlyAfterFiveApprovals:true,exported:true,mobileNoOverflow:true},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
