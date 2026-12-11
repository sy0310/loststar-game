#!/usr/bin/env node
/* Start, select, move, suspend and recover A01 from the normal packaged entry. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("@playwright/test");

const [out, ...urls] = process.argv.slice(2);
const full = urls.at(-1) === "--full";
if (full) urls.pop();
assert(out && urls.length === 3, "Usage: <new-output> <V01 URL> <V02 URL> <V03 URL> [--full]");
fs.mkdirSync(out, { recursive: false });
const rows = [];
const sizes = full
  ? [[821,462], [907,510], [1077,606], [1216,684], [1280,720], [1366,768], [1536,864], [1920,1080]]
  : [[821,462], [907,510], [1216,684], [1920,1080]];

async function checkHome(page) {
  const geometry = await page.evaluate(() => {
    const view = (selector) => document.querySelector(selector);
    const rect = (node) => node.getBoundingClientRect().toJSON();
    const stage = view(".a01-ship-visual");
    const ship = stage.querySelector("img");
    const visible = (node) => node.getClientRects().length > 0;
    const info = ["#start h1", "#start .intro-copy", "#start .run-promise", "#start .cg-fusion-preview",
      "#start .language-toggle", "#startBtn", "#continueBtn", "#dockBtn", "#recordText", "#buildStamp"]
      .map((selector) => [selector, view(selector)]).filter(([, node]) => visible(node))
      .map(([selector, node]) => ({ selector, ...rect(node) }));
    const blocked = ["#startBtn", "#continueBtn", "#dockBtn"].map(view).filter(visible).filter((button) => {
      const { x, y, width, height } = rect(button);
      return !button.contains(document.elementFromPoint(x + width/2, y + height/2));
    }).map((button) => button.id);
    return { stage: rect(stage), ship: rect(ship), decoded: ship.naturalWidth > 0,
      viewport: { width: innerWidth, height: innerHeight }, info, blocked };
  });
  const { stage, ship, info, blocked } = geometry;
  const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  assert(geometry.decoded && ship.width > 0 && ship.height > 0, "Start ship image missing");
  assert(ship.left >= stage.left - .5 && ship.right <= stage.right + .5 &&
    ship.top >= stage.top - .5 && ship.bottom <= stage.bottom + .5, "Ship image escapes its reserved area");
  assert.deepEqual(info.filter((item) => overlaps(stage, item)).map((item) => item.selector), [],
    "Ship area overlaps start information");
  assert.deepEqual(blocked, [], "Start-screen action is covered");
  return geometry;
}

async function trial(browser, engine, url, viewport, extra = "") {
  const portrait = viewport.height > viewport.width;
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, hasTouch: portrait,
    reducedMotion: extra === "reduced-motion" ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  const row = { engine, browser: browser.version(), url, viewport, extra, status: "FAIL", errors: [], mediaCancellations: [] };
  rows.push(row);
  const dimensions = viewport.width + "x" + viewport.height;
  const shot = (name) => page.screenshot({ path: path.join(out,
    [engine, new URL(url).port, dimensions, extra, name].filter(Boolean).join("-") + ".png") });
  const failImage = extra === "asset-recovery";
  let missing = failImage;
  page.on("pageerror", (error) => row.errors.push(String(error)));
  page.on("requestfailed", (request) => {
    const url = request.url(), error = request.failure()?.errorText;
    if (failImage && url.endsWith("v03-hull@2x.png") && error === "net::ERR_FAILED") return;
    const media = /\/assets\/audio\/nebula-(loop|groove)\.mp3$/.test(url) &&
      ["net::ERR_ABORTED", "Cancelled", "cancelled", "Load request cancelled"].includes(error);
    (media ? row.mediaCancellations : row.errors).push(url + " " + error);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) row.errors.push(response.status() + " " + response.url());
  });
  try {
    if (failImage) await page.route("**/assets/a01/v03-hull@2x.png", (request) => missing ? request.abort() : request.continue());
    await page.goto(url + "?qa=1", { waitUntil: "domcontentloaded" });
    if (failImage) {
      await page.locator("#retrySaveBtn").waitFor({ state: "visible" });
      assert(await page.locator("#startBtn").isDisabled());
      await shot("resource-failed");
      missing = false;
      await page.locator("#retrySaveBtn").click();
    }
    await page.waitForFunction(() => SurvivorDemo?.ready(), null, { timeout: 20000 });
    row.identity = await page.evaluate(() => SurvivorBuild);
    row.readyMs = await page.evaluate(() => performance.now());
    assert.equal(await page.evaluate(() => SurvivorDemo.artCount()), row.identity.artCount ?? 78);
    assert.equal(await page.evaluate(() => Boolean(window.SurvivorQA)), false);
    assert(await page.locator("#startBtn").isVisible());
    row.homeEnglish = await checkHome(page);
    await shot("home");
    await page.locator("#start .language-toggle").click();
    row.homeChinese = await checkHome(page);
    await shot("home-zh");
    await page.locator("#start .language-toggle").click();
    await page.locator("#startBtn")[portrait ? "tap" : "click"]();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
    row.playMs = await page.evaluate(() => performance.now());
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "upgrade", null, { timeout: 20000 });
    const cards = page.locator("#upgradeList [data-pick]");
    const content = await cards.evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, width: box.width,
        textOverflow: node.scrollWidth > node.clientWidth + 1 };
    }));
    assert(content.length > 0 && content.every((box) => box.width > 70 && !box.textOverflow));
    if (!portrait) assert(content.every((box) => box.top >= 0 && box.bottom <= viewport.height));
    await shot("card");
    if (portrait) await cards.first().tap();
    else await page.keyboard.press("1");
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(160);
    await page.keyboard.up("ArrowRight");
    await shot("battle");
    if (await page.locator("#upgrade").isVisible()) await cards.first().click();
    await page.keyboard.press("p");
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "pause" && !SurvivorDemo.saving());
    const paused = await page.evaluate(() => SurvivorDemo.state().time);
    await page.reload();
    await page.waitForFunction(() => SurvivorDemo?.ready());
    await page.locator("#continueBtn").click();
    await page.waitForFunction((time) => SurvivorDemo.state()?.time >= time - .1, paused);
    assert.deepEqual(row.errors, []);
    row.status = "PASS";
  } catch (error) {
    row.error = String(error);
    await shot("failure").catch(() => {});
  } finally {
    await context.close();
  }
}

async function engine(type, label, options) {
  const browser = await type.launch(options);
  try {
    for (const url of urls) {
      for (const [width, height] of sizes) await trial(browser, label, url, { width, height });
    }
    for (const [width, height] of [[360,640], [360,800], [390,844]]) {
      await trial(browser, label, urls[2], { width, height }, "portrait");
    }
    if (label === "chrome") {
      await trial(browser, label, urls[2], { width:907, height:510 }, "asset-recovery");
      await trial(browser, label, urls[2], { width:907, height:510 }, "reduced-motion");
    }
  } finally {
    await browser.close();
  }
}

Promise.allSettled([engine(chromium, "chrome", { channel: "chrome" }), engine(webkit, "webkit", {})])
  .then((results) => {
    for (const result of results) if (result.status === "rejected") rows.push({ status:"BLOCKED", error:String(result.reason) });
    const status = rows.length && rows.every((row) => row.status === "PASS") ? "PASS" : "FAIL_OR_BLOCKED";
    fs.writeFileSync(path.join(out,"art-smoke.json"), JSON.stringify({ status, rows }, null, 2) + "\n");
    for (const row of rows) console.log(row.engine, row.url, row.viewport, row.extra, row.status, row.error || "");
    if (status !== "PASS") process.exitCode = 1;
  });
