/* Normal build entry checks, matched homes and resource measurements. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("@playwright/test");

const viewports = [[907, 510], [1920, 1080], [320, 568], [390, 844]];
const [output, ...pairs] = process.argv.slice(2);
assert(output && pairs.length, "Usage: <new-output-dir> <label=URL>...");
fs.mkdirSync(output);
const rows = [];

async function sample(browser, engine, id, url, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1,
    locale: "zh-CN", hasTouch: width < height });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(response.status() + " " + response.url());
  });
  try {
    await page.goto(url, {waitUntil: "domcontentloaded"});
    await page.waitForFunction(() => window.SurvivorDemo?.ready());
    const boot = await page.evaluate(() => {
      const resources = performance.getEntriesByType("resource");
      const bytes = resources.reduce((sum, entry) => sum + entry.encodedBodySize, 0);
      return { source: window.SurvivorBuild, normal: !window.SurvivorQA,
        fullLoadMs: performance.now(), firstPaintMs: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
        initialResourceBytes: bytes, initialResourceCount: resources.length, decodedAssets: SurvivorDemo.artCount() };
    });
    assert.equal(boot.normal, true);
    assert.equal(await page.locator("#startBtn").isVisible(), true);
    if (engine === "Chrome") await page.screenshot({path: path.join(output, id + "-" + width + "x" + height + ".png")});
    const started = Date.now();
    await page.locator("#startBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
    const elapsed = Date.now() - started;
    assert.deepEqual(errors, []);
    return { id, url, engine, width, height, status: "PASS", boot, clickToFrameMs: elapsed };
  } finally {
    await context.close();
  }
}

async function main() {
  const browsers = [["Chrome", await chromium.launch({channel: "chrome"})], ["WebKit", await webkit.launch()]];
  try {
    for (const pair of pairs) {
      const divider = pair.indexOf("=");
      assert(divider > 0);
      const id = pair.slice(0, divider), url = pair.slice(divider + 1);
      for (const [engine, browser] of browsers) for (const [width, height] of viewports) {
        try {
          rows.push(await sample(browser, engine, id, url, width, height));
        } catch (error) {
          rows.push({id, engine, url, width, height, status: "FAIL", error: String(error)});
        }
        fs.writeFileSync(path.join(output, "entry.json"), JSON.stringify({
          scope: "Loopback HTTP, cold isolated context, normal game entry, not external transfer", rows,
          status: rows.every(row => row.status === "PASS") ? "PASS" : "FAIL",
        }, null, 2) + "\n");
      }
    }
  } finally {
    await Promise.all(browsers.map(([, browser]) => browser.close()));
  }
  assert(rows.every(row => row.status === "PASS"));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
