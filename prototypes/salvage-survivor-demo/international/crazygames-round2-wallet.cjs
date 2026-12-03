/* Normal-origin settlement, one-time reservation and permanent refit. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("@playwright/test");

const [url, requirement] = process.argv.slice(2);
assert(url && requirement, "Usage: <local candidate URL> <report.json>");
const report = {seed: 38191, scope: "Actual ordinary new save, buttons and IndexedDB, no QA or seeded balance"};

async function main() {
  const browser = await chromium.launch({channel: "chrome"});
  try {
    const context = await browser.newContext({viewport: {width: 1920, height: 1080}});
    await context.addInitScript(seed => {
      const normal = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = target => {
        if (target instanceof Uint32Array && target.length === 1) {
          target[0] = seed;
          return target;
        }
        return normal(target);
      };
    }, report.seed);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(url);
    await page.waitForFunction(() => SurvivorDemo?.ready());
    assert(!(await page.evaluate(() => window.SurvivorQA)));
    report.build = await page.evaluate(() => SurvivorBuild);
    report.profileBefore = await page.evaluate(() => SurvivorDemo.profile());
    await page.locator("#startBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "upgrade");
    const before = await page.evaluate(() => SurvivorDemo.state().presented[0].id);
    await page.keyboard.down("1");
    await page.keyboard.down("1"); // Repeat sends the native keyboard event with repeat=true.
    await page.keyboard.up("1");
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
    const first = await page.evaluate(() => {
      const g = SurvivorDemo.state();
      return {level: g.level, active: g.active, passive: g.passive};
    });
    assert.equal(first.level, 2);
    report.firstPick = {offered: before, ...first};
    report.runs = [];
    const start = Date.now();
    let settled = report.profileBefore;
    while (Date.now() - start < 225000 && settled.credits < 290) {
      const state = await page.evaluate(() => {
        const g = SurvivorDemo.state();
        return {mode: g.mode, parts: g.credits, time: g.time, kills: g.kills};
      });
      if (state.mode === "upgrade") {
        await page.locator("#upgradeList [data-pick]").first().click();
      } else if (state.mode === "play" && state.parts >= Math.min(120, 290 - settled.credits)) {
        await page.keyboard.press("p");
        await page.locator("#leaveBtn").waitFor();
        await page.locator("#leaveBtn").evaluate(button => {
          button.click();
          button.click();
        });
        report.repeatedSettlement = true;
      } else if (state.mode === "results") {
        await page.waitForFunction(() => !SurvivorDemo.saving());
        const paid = await page.evaluate(() => SurvivorDemo.profile());
        assert.equal(paid.runs, settled.runs + 1);
        assert.equal(paid.credits, settled.credits + state.parts);
        report.runs.push({state, paid});
        settled = paid;
        if (settled.credits < 290) {
          await page.locator("#retryBtn").click();
          await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
        }
      }
      await page.waitForTimeout(145);
    }
    assert(settled.credits >= 290, "Normal sessions did not earn enough to test real refit and booking");
    assert(report.repeatedSettlement);
    report.settled = settled;
    await page.locator("#upgradeHullBtn").click();
    await page.waitForFunction((rank) => SurvivorDemo.profile().hull === rank + 1, report.profileBefore.hull);
    report.permanentRefit = await page.evaluate(() => SurvivorDemo.profile());
    await page.waitForTimeout(600);
    await page.locator("#resultDockBtn").click();
    await page.locator("#chooseLaunchBtn").click();
    await page.locator('[data-launch-weapon="arc"]').click();
    await page.locator("#bookLaunchBtn").click();
    await page.waitForFunction(() => SurvivorDemo.profile()?.launchPlan?.weapon === "arc" && !SurvivorDemo.saving());
    report.booked = await page.evaluate(() => SurvivorDemo.profile());
    assert.equal(report.permanentRefit.credits - report.booked.credits, 200);
    await page.reload();
    await page.waitForFunction(() => SurvivorDemo?.ready());
    report.restored = await page.evaluate(() => SurvivorDemo.profile());
    assert.deepEqual(report.restored, report.booked);
    await page.locator("#menuBtn").click();
    await page.locator("#startBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play" && !SurvivorDemo.saving());
    report.nextRun = await page.evaluate(() => {
      const g = SurvivorDemo.state();
      return { launchWeapon: g.launchWeapon, active: g.active, maxHull: g.p.maxhp, profile: SurvivorDemo.profile() };
    });
    assert.equal(report.nextRun.launchWeapon, "arc");
    assert.equal(report.nextRun.active.arc, 1);
    assert.equal(report.nextRun.active.cannon, undefined);
    assert.equal(report.nextRun.profile.launchPlan ?? null, null);
    assert(report.nextRun.maxHull > 100);
    assert.equal(report.nextRun.profile.runs, report.settled.runs);
    assert.deepEqual(errors, []);
    report.status = "PASS";
  } catch (error) {
    report.status = "FAIL";
    report.error = String(error);
    throw error;
  } finally {
    fs.writeFileSync(requirement, JSON.stringify(report, null, 2) + "\n");
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
