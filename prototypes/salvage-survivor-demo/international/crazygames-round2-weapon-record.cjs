/* Real Playwright video of four legal equipment stages, one clip per fusion. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const { routes, loadout, enableQa } = require("./crazygames-full-art-test.cjs");

async function record(browser, url, directory, route) {
  const size = { width: 1280, height: 720 };
  const context = await browser.newContext({ viewport: size, recordVideo: { dir: directory, size } });
  const id = route[6];
  const page = await context.newPage();
  const report = { id, qa: true, errors: [], stages: [] };
  const video = page.video();
  page.on("pageerror", error => report.errors.push(error.message));
  try {
    await enableQa(page);
    await page.goto(url);
    await page.waitForFunction(() => SurvivorDemo?.ready());
    report.build = await page.evaluate(() => SurvivorBuild);
    await page.locator("#startBtn").click();
    for (const rank of ["basic", "maxed", "evolved"]) {
      await loadout(page, route, rank);
      const state = await page.evaluate(() => {
        const g = SurvivorDemo.state();
        return { active: g.active, evolved: g.evolved, crew: g.enemy.length, startMs: performance.now() };
      });
      report.stages.push({ rank, ...state });
      await page.waitForTimeout(2100);
    }
    const offers = await loadout(page, route, "card");
    const index = offers.indexOf(id);
    assert(index >= 0, "Missing fusion card " + id);
    await page.waitForTimeout(500);
    await page.locator("#upgradeList [data-pick]").nth(index).click();
    if (id === "ionbastion") await page.evaluate(() => {
      const g = SurvivorQA.state();
      g.p.inv = 0;
      g.p.shield = 1;
      SurvivorQA.forceDamage(10);
    });
    await page.waitForFunction((weapon) => SurvivorDemo.state()?.metrics.damage[weapon] > 0, id);
    await page.waitForTimeout(2400);
    const hits = await page.evaluate((weapon) => {
      const g = SurvivorDemo.state();
      return { fused: g.fused[weapon], damage: g.metrics.damage[weapon], blocked: g.metrics.shieldsBlocked };
    }, id);
    assert(hits.fused && hits.damage > 0);
    report.stages.push({ rank: "fused", ...hits });
    assert.deepEqual(report.errors, []);
  } finally {
    await context.close();
  }
  await video.saveAs(path.join(directory, id + ".webm"));
  await video.delete();
  return report;
}

async function main() {
  const [url, directory] = process.argv.slice(2);
  assert(url && directory, "Usage: node crazygames-round2-weapon-record.cjs <local URL> <new-output-dir>");
  fs.mkdirSync(directory);
  const browser = await chromium.launch({ channel: "chrome" });
  const results = [];
  try {
    for (const route of routes) results.push(await record(browser, url, directory, route));
    fs.writeFileSync(path.join(directory, "stages.json"), JSON.stringify({ status: "PASS", results }, null, 2) + "\n");
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
