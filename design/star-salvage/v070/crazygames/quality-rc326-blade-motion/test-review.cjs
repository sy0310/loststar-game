const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const {chromium} = require("@playwright/test");

async function main() {
  const [url, output] = process.argv.slice(2);
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const page = await browser.newPage({viewport:{width:907,height:510},acceptDownloads:true});
    const errors = [];
    page.on("pageerror",err=>errors.push(err.message));
    await page.goto(url);
    const visible = async (item) => {
      assert.equal(await page.locator("section:visible").count(),1);
      assert(await page.locator(item).isVisible());
    };
    await visible("#blade");
    await page.locator("#blade img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    assert(await page.evaluate(()=>{
      const images = document.querySelectorAll("#blade figure");
      const end = images[images.length-1].getBoundingClientRect().bottom;
      const start = document.querySelector("#motion").getBoundingClientRect().top;
      return start >= end && start-end < 44;
    }));
    const rate = page.locator('#motion [name="grade"]');
    const select = page.locator('#motion [name="candidate"]');
    const submit = page.getByRole("button",{name:"提交 W05 复审"});
    await submit.click();
    assert.equal(await page.locator("#notice").textContent(),"");
    await select.selectOption("b");
    await rate.selectOption("B");
    await submit.click();
    await visible("#blade");
    await page.reload();
    await visible("#blade");
    assert.equal(await rate.inputValue(),"B");
    await rate.selectOption("A");
    await submit.click();
    await visible("#mix");
    await page.locator("#mix-shot").evaluate(image=>image.decode());
    assert.match(await page.locator("#mix-shot").getAttribute("src"),/six-b\.png$/);
    await page.locator('#composition [name="grade"]').selectOption("A");
    await page.getByRole("button",{name:"提交综合确认"}).click();
    await page.reload();
    await visible("#mix");
    assert.equal(await page.locator('#composition [name="grade"]').inputValue(),"A");
    const [download] = await Promise.all([page.waitForEvent("download"),
      page.locator("#composition [data-export]").click()]);
    assert.deepEqual(JSON.parse(await fs.readFile(await download.path(),"utf8")),{
      build:"RC3.2.6",motion:{candidate:"b",grade:"A",notes:""},composition:{grade:"A",notes:""},
    });
    await page.getByRole("button",{name:"返回 W05"}).click();
    await visible("#blade");
    await select.selectOption("a");
    await submit.click();
    await visible("#mix");
    assert.match(await page.locator("#mix-shot").getAttribute("src"),/six-a\.png$/);
    assert.equal(await page.locator('#composition [name="grade"]').inputValue(),"");
    const mobile = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await mobile.goto(url);
    assert(await mobile.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    assert.deepEqual(errors,[]);
    await fs.writeFile(output,JSON.stringify({oneItemVisible:true,validSubmissionRequired:true,
      imageFormAdjacent:true,gradeAGatesComposition:true,resetOnCandidateChange:true,storage:true,
      exported:true,mobileNoOverflow:true},null,2)+"\n");
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
