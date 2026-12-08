const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const {chromium} = require("@playwright/test");

async function main() {
  const [url, report] = process.argv.slice(2);
  const browser = await chromium.launch({channel: "chrome"});
  const context = await browser.newContext({viewport: {width: 920, height: 740}, acceptDownloads: true});
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => {
      if (response.status() >= 400) errors.push(response.url());
    });
    await page.goto(url);
    await page.locator("figure img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
    assert.equal(await page.locator("figure img").count(), 2);
    assert.equal(await page.locator("select").count(), 1);
    const grade = page.locator("#motion");
    assert.equal(await grade.inputValue(), "");
    await grade.selectOption("B");
    await page.locator("#notes").fill("密集场景复审样例");
    await page.reload();
    assert.equal(await grade.inputValue(), "B");
    assert.equal(await page.locator("#notes").inputValue(), "密集场景复审样例");
    const pending = page.waitForEvent("download");
    await page.getByRole("button", {name: "导出复审记录"}).click();
    const download = await pending;
    const record = JSON.parse(await fs.readFile(await download.path(), "utf8"));
    assert.deepEqual(record, {build: "0.7.0-rc3.4.2-b", weapon: "FU01", motion: "B", notes: "密集场景复审样例"});
    await page.setViewportSize({width: 390, height: 844});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(errors, []);
    await fs.writeFile(report, JSON.stringify({browser: browser.version(), decodedGifs: 2,
      ratingFields: ["motion", "notes"], restoredDraft: true, validExport: true, mobileOverflow: false}, null, 2) + "\n");
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
