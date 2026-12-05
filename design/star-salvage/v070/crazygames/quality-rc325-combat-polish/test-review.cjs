const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const {chromium} = require("@playwright/test");

async function main() {
  const [url, output] = process.argv.slice(2);
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const page = await browser.newPage({acceptDownloads:true,viewport:{width:907,height:510}});
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(url);
    const title = () => page.locator("#item h2").textContent();
    const verifyPage = async expected => {
      assert.equal(await title(), expected);
      assert.equal(await page.locator("#item section").count(), 1);
      await page.locator("#item img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
      assert(await page.evaluate(() => {
        const item = document.querySelector("#item section");
        const animation = item.querySelector("[data-gif]").getBoundingClientRect();
        const form = item.querySelector("form").getBoundingClientRect();
        return animation.bottom <= form.top && form.top-animation.bottom < 40;
      }));
    };
    await verifyPage("W05 旋刃护卫");
    await page.getByRole("button",{name:"提交本项"}).click();
    assert.equal(await title(),"W05 旋刃护卫");
    await page.locator('[name="shape"]').selectOption("A");
    await page.locator('[name="motion"]').selectOption("B");
    await page.locator('[name="notes"]').fill("测试意见");
    await page.getByRole("button",{name:"提交本项"}).click();
    await verifyPage("W06 离子护盾");
    await page.reload();
    await verifyPage("W06 离子护盾");
    await page.getByRole("button",{name:"返回上一项"}).click();
    await verifyPage("W05 旋刃护卫");
    assert.equal(await page.locator('[name="notes"]').inputValue(),"测试意见");
    await page.getByRole("button",{name:"提交本项"}).click();
    await page.locator('[name="shape"]').selectOption("B");
    await page.locator('[name="motion"]').selectOption("A");
    await page.getByRole("button",{name:"提交本项"}).click();
    assert.equal(await title(),"已保存两项复审");
    const [file] = await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"导出复审记录"}).click()]);
    const exportData = JSON.parse(await fs.readFile(await file.path(),"utf8"));
    assert.deepEqual(exportData,{build:"RC3.2.5",weapons:{
      W05:{shape:"A",motion:"B",notes:"测试意见"},W06:{shape:"B",motion:"A",notes:""}
    }});
    await page.reload();
    assert.equal(await title(),"已保存两项复审");
    const small = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await small.goto(url);
    assert(await small.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(errors,[]);
    await fs.writeFile(output,JSON.stringify({
      oneItemAtATime:true, formAdjacent:true, blankRatingsBlocked:true, twoStepFlow:true,
      persistence:true, editPrevious:true, exportRecords:true, mobileNoOverflow:true, decodedMedia:true,
    },null,2)+"\n");
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
