const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");

async function main() {
  const [url,output]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const page=await browser.newPage({viewport:{width:907,height:510},acceptDownloads:true});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(url);
    const check=async number=>{
      assert.equal(await page.locator("section:visible").count(),1);
      assert.match(await page.locator("#item h2").textContent(),new RegExp(number));
      await page.locator("#item img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
      assert(await page.evaluate(()=>{
        const clip=document.querySelector("[data-full-film]").parentElement.getBoundingClientRect();
        const form=document.querySelector("form").getBoundingClientRect();
        return form.top>=clip.bottom&&form.top-clip.bottom<40;
      }));
    };
    const rate=async choice=>{
      for(const [entry,grade] of Object.entries({choice,ui:"A",shape:"B",motion:"A"}))
        await page.locator(`form [name="${entry}"]`).selectOption(grade);
      await page.getByRole("button",{name:"提交本件"}).click();
    };
    await check("W08");
    assert.match(await page.locator("[data-step]").textContent(),/第 2 项/);
    assert.equal(await page.locator("[data-previous]").isVisible(),false);
    await page.getByRole("button",{name:"提交本件"}).click();
    await check("W08");
    await page.evaluate(()=>{
      localStorage.setItem("lostship-rc327-weapon-review",JSON.stringify({
        W07:{choice:"B",ui:"D",shape:"D",motion:"D",notes:"旧浏览器草稿"},
      }));
    });
    await page.reload();
    await check("W08");
    await page.locator('form [name="notes"]').fill("测试意见");
    await rate("B");
    await check("W09");
    await page.reload();
    await check("W09");
    await page.getByRole("button",{name:"返回上一件"}).click();
    await check("W08");
    assert.equal(await page.locator('form [name="notes"]').inputValue(),"测试意见");
    await rate("B");
    await rate("A");
    assert.equal(await page.locator("section:visible").count(),1);
    assert.equal(await page.locator("#item li").count(),3);
    const [file]=await Promise.all([page.waitForEvent("download"),
      page.getByRole("button",{name:"导出审核记录"}).click()]);
    const data=JSON.parse(await fs.readFile(await file.path(),"utf8"));
    assert.equal(data.build,"RC3.2.7");
    assert.deepEqual(data.weapons.W07,{choice:"A",ui:"A",shape:"A",motion:"B",notes:""});
    assert.equal(data.weapons.W08.notes,"测试意见");
    assert.equal(await page.evaluate(()=>JSON.parse(
      localStorage.getItem("lostship-rc327-weapon-review")).W07.notes),"旧浏览器草稿");
    assert.equal(data.weapons.W08.choice,"B");
    assert.equal(Object.keys(data.weapons).length,3);
    const small=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await small.goto(url);
    assert(await small.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(errors,[]);
    await fs.writeFile(output,JSON.stringify({confirmedW07Included:true,startsAtW08:true,blankSubmissionBlocked:true,formAdjacent:true,
      imagesDecoded:true,localStorage:true,editEarlier:true,exported:true,mobileNoOverflow:true},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
