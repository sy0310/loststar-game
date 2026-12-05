/* Native browser and controlled CPU-throttle evidence for the frozen local build. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("@playwright/test");

const [url, output] = process.argv.slice(2);
assert(url && output, "Usage: <candidate URL> <new-report.json>");
const binary = process.env.ROUND2_EDGE_BINARY;
const throttle = Number(process.env.ROUND2_CPU_THROTTLE || 1);
const headless = process.env.ROUND2_HEADFUL !== "1";

async function main() {
  const engine = binary ? "Microsoft Edge" : "Google Chrome";
  const browser = await chromium.launch({
    ...(binary ? {executablePath: binary} : {channel: "chrome"}),
    headless,
    args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
  });
  const report = { engine, version: browser.version(), headless, throttle, seed: 413, checks: {} };
  try {
    const session = await browser.newBrowserCDPSession();
    const { gpu } = await session.send("SystemInfo.getInfo");
    report.gpu = { device: gpu.devices[0]?.deviceString, glRenderer: gpu.auxAttributes?.glRenderer,
      compositing: gpu.featureStatus?.gpu_compositing };
    const context = await browser.newContext({ viewport: {width: 907, height: 510}, deviceScaleFactor: 1 });
    await context.addInitScript((seed) => {
      const source = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (array) => {
        if (array instanceof Uint32Array && array.length === 1) {
          array[0] = seed;
          return array;
        }
        return source(array);
      };
    }, report.seed);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const devtools = await context.newCDPSession(page);
    await devtools.send("Performance.enable");
    if (throttle !== 1) await devtools.send("Emulation.setCPUThrottlingRate", {rate: throttle});
    await page.goto(url, {waitUntil: "domcontentloaded"});
    await page.waitForFunction(() => SurvivorDemo?.ready());
    report.build = await page.evaluate(() => SurvivorBuild);
    assert.equal(await page.evaluate(() => Boolean(window.SurvivorQA)), false);
    report.checks.opening = await page.evaluate(() => ({readyMs: performance.now(), assets: SurvivorDemo.artCount()}));
    await page.locator("#startBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "upgrade", null, {timeout: 30000});
    report.checks.firstCard = await page.evaluate(() => ({
      gameSeconds: SurvivorDemo.state().time, options: SurvivorDemo.state().presented.map(option => option.id),
    }));
    await page.keyboard.press("1");
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
    await page.keyboard.press("p");
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "pause" && !SurvivorDemo.saving());
    await page.reload();
    await page.waitForFunction(() => SurvivorDemo?.ready());
    await page.locator("#continueBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
    report.checks.restore = true;
    const readPerformance = async () => Object.fromEntries((await devtools.send("Performance.getMetrics"))
      .metrics.map(({name, value}) => [name, value]));
    const before = await readPerformance();
    report.performance = await page.evaluate(async () => {
      const frames = [];
      const startGame = SurvivorDemo.state().time;
      const elapsedMs = await new Promise(resolve => {
        let start, previous;
        requestAnimationFrame(function tick(now) {
          start ??= now;
          if (SurvivorDemo.state()?.mode === "upgrade") document.querySelector("#upgradeList [data-pick]")?.click();
          if (previous !== undefined) frames.push(now - previous);
          previous = now;
          if (now - start < 10000) requestAnimationFrame(tick);
          else resolve(now - start);
        });
      });
      frames.sort((a, b) => a - b);
      const percentile = (p) => frames[Math.floor((frames.length - 1) * p)];
      return { elapsedMs, fps: frames.length * 1000 / elapsedMs,
        p50: percentile(.50), p95: percentile(.95), p99: percentile(.99), max: frames.at(-1),
        gameDeltaSeconds: SurvivorDemo.state().time - startGame, audio: SurvivorAudio.inspect() };
    });
    const after = await readPerformance();
    report.performance.cpuRendererMainPercent = (after.TaskDuration - before.TaskDuration)
      * 1e5 / report.performance.elapsedMs;
    report.performance.heapBytesBefore = before.JSHeapUsedSize;
    report.performance.heapBytesAfter = after.JSHeapUsedSize;
    report.checks.restarts = 0;
    for (let count = 0; count < 3; count++) {
      if (await page.locator("#upgrade:not([hidden]) #upgradeList [data-pick]").first().isVisible()) {
        await page.locator("#upgradeList [data-pick]").first().click();
      }
      await page.keyboard.press("p");
      await page.locator("#leaveBtn").click();
      await page.waitForFunction(() => SurvivorDemo.state()?.mode === "results" && !SurvivorDemo.saving());
      await page.locator("#retryBtn").click();
      await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
      report.checks.restarts++;
    }
    assert.deepEqual(errors, []);
    report.status = "PASS";
  } finally {
    fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
