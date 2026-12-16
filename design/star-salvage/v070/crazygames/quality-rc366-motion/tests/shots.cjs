// Walk one unpacked build through every UI screen and save a screenshot of each.
// usage: node shots.cjs <buildRoot> <outDir> <landscape|portrait|small-portrait|small-landscape> [lang] [engine]
const path = require("node:path"), fs = require("node:fs");
const pw = require("playwright");
const serve = require("../../../taptap-portrait-review/portrait-r5/r56-recovery/serve.cjs");

const [root, outDir, profileName = "landscape", lang = "", engine = "chromium"] = process.argv.slice(2);
const PROFILES = {
  landscape: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  "small-landscape": { viewport: { width: 854, height: 480 }, deviceScaleFactor: 1 },
  portrait: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  "small-portrait": { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const log = [];
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const site = await serve(root);
  const browser = await pw[engine].launch();
  const context = await browser.newContext({ ...PROFILES[profileName], locale: lang === "en" ? "en-US" : "zh-CN" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const url = site.url + (lang ? `?lang=${lang}` : "");
  const visible = sel => page.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && !!e.offsetParent; }, sel);
  const until = (fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });
  const ready = () => until(() => window.SurvivorDemo?.ready());
  const metrics = () => page.evaluate(() => {
    const doc = document.documentElement;
    const offenders = [...document.querySelectorAll("body *")].filter(e => {
      if (!e.offsetParent || e.closest("[hidden]")) return false;
      const r = e.getBoundingClientRect();
      return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1);
    }).slice(0, 6).map(e => (e.id ? "#" + e.id : e.tagName.toLowerCase() + "." + [...e.classList].join(".")));
    return { overflowX: doc.scrollWidth > innerWidth + 1, offenders };
  });
  async function shot(name, note = "") {
    const file = path.join(outDir, name + ".png");
    await wait(350);
    await page.screenshot({ path: file });
    log.push({ name, note, ...(await metrics()) });
    console.log("shot", name, note);
  }
  async function step(name, fn) {
    try { await fn(); } catch (error) { log.push({ name, error: error.message.split("\n")[0] }); console.log("FAIL", name, error.message.split("\n")[0]); }
  }
  async function click(sel) {
    await page.waitForSelector(sel, { state: "visible", timeout: 10000 });
    await page.click(sel);
  }
  async function back() {
    for (const sel of ["#closeLaunchBtn", "#closeDockBtn", "#r3ArchiveClose", "#r5BoardBack", "#r5PaintBack", "#r5PaintClose"]) {
      if (await visible(sel)) { await page.click(sel); await wait(250); }
    }
  }
  async function craft(changes) {
    // Rewrite the saved run from the start page through a second storage handle, then reload.
    await page.evaluate(async changes => {
      const s = await window.SurvivorPersistence.create();
      const { record } = await s.read();
      const a = record.active;
      const snap = structuredClone(a.snapshot);
      Object.assign(snap.game, changes);
      await s.checkpoint(a.id, a.revision, snap);
      s.close();
    }, changes);
    await page.reload();
    await ready();
    await wait(600);
  }

  // 01 loading screen: hold image responses so the loader stays up.
  await step("loading", async () => {
    await page.route("**/assets/**", route => setTimeout(() => route.continue().catch(() => {}), 2500));
    await page.goto(url);
    await wait(700);
    await shot("01-loading");
    await page.unroute("**/assets/**");
  });
  await step("home", async () => { await ready(); await wait(1200); await shot("02-home"); });
  await step("dock", async () => { await click("#dockBtn"); await shot("03-dock"); });
  await step("launch", async () => { await click("#chooseLaunchBtn"); await shot("04-launch-weapon"); await back(); });
  await step("archive", async () => {
    await back();
    await click("#rc3HomeArchive");
    await shot("05-archive");
    const item = await page.$("#r3Archive ul:not([hidden]) li button, #r3Archive ul:not([hidden]) li");
    if (item) { await item.click(); await shot("05b-archive-detail"); }
    await back();
  });
  await step("records-empty", async () => { await back(); await click("#r5Records"); await shot("06-records-empty"); await back(); });
  await step("paint", async () => {
    await back();
    if (!(await page.$("#r5PaintBtn"))) return;
    await click("#r5PaintBtn");
    await shot("07-paint");
    await page.keyboard.press("Escape");
    await back();
    if (await visible("#r5PaintScreen")) { const b = await page.$("#r5PaintScreen button.primary, #r5PaintScreen footer button"); if (b) await b.click(); }
  });
  await step("hud-opening", async () => {
    await back();
    await click("#startBtn");
    await until(() => window.SurvivorDemo.state()?.time > 2.2);
    await shot("08-hud-opening");
  });
  await step("levelup", async () => {
    await until(() => window.SurvivorDemo.state()?.mode === "upgrade");
    await shot("09-levelup");
    await page.click("#upgradeList > *:first-child");
    await until(() => window.SurvivorDemo.state()?.mode === "play");
  });
  await step("pause", async () => {
    await wait(800);
    if (await visible("#pauseBtn")) await page.click("#pauseBtn"); else await page.keyboard.press("p");
    await until(() => window.SurvivorDemo.state()?.mode === "pause");
    await shot("10-pause");
  });
  await step("results-leave", async () => {
    await click("#leaveBtn");
    await wait(400);
    if (!(await visible("#results"))) {
      const confirm = await page.$("#leaveBtn, button.primary:visible");
      if (confirm) await confirm.click();
    }
    await page.waitForSelector("#results", { state: "visible", timeout: 10000 });
    await shot("11-results");
  });
  await step("records", async () => {
    // A closed <details> still reports a box for its content, so check the expander itself.
    if (await page.$("#r4ResultMore:not([open]) > summary")) {
      // Portrait results tuck the side links under the "更多 / More" expander.
      const more = await page.$("#r4ResultMore:not([open]) > summary");
      if (more) { await more.click(); await wait(300); }
      await page.$eval("#r5ResultRecords", e => e.scrollIntoView({ block: "center" })).catch(() => {});
      await shot("11b-results-more");
    }
    await click("#r5ResultRecords");
    await shot("12-records");
    await back();
  });
  // Mid-run state with a full loadout and the 5:00 boss.
  await step("hud-boss", async () => {
    await back();
    if (await visible("#menuBtn")) await page.click("#menuBtn");
    await click("#startBtn");
    await until(() => window.SurvivorDemo.state()?.time > 1);
    await wait(1500);
    await page.reload();
    await ready();
    await wait(800);
    await shot("02b-home-continue");
    await craft({ time: 296, mode: "pause", level: 14, xp: 40, kills: 612, credits: 85,
      active: { cannon: 4, missile: 3, arc: 3, drone: 2 }, passive: { cooler: 3, armor: 2, magnet: 1 } });
    await click("#continueBtn");
    for (let i = 0; i < 40; i++) {
      const state = await page.evaluate(() => ({ mode: window.SurvivorDemo.state()?.mode, time: window.SurvivorDemo.state()?.time }));
      if (state.time > 301.5) break;
      if (state.mode === "upgrade") { await page.click("#upgradeList > *:first-child"); await wait(250); }
      else await wait(500);
    }
    await until(() => window.SurvivorDemo.state()?.time > 301.5, null, 20000);
    await shot("13-hud-boss");
  });
  await step("gate", async () => {
    await page.reload();
    await ready();
    await wait(600);
    await craft({ time: 897.5, mode: "pause" });
    await click("#continueBtn");
    // A crafted run may open on a level-up or the pause panel; clear those until the gate shows.
    for (let i = 0; i < 60 && !(await visible("#r5Gate")); i++) {
      const mode = await page.evaluate(() => window.SurvivorDemo.state()?.mode);
      if (mode === "upgrade") await page.click("#upgradeList > *:first-child").catch(() => {});
      else if (mode === "pause" && (await visible("#resumeBtn"))) await page.click("#resumeBtn").catch(() => {});
      await wait(400);
    }
    await page.waitForSelector("#r5Gate", { state: "visible", timeout: 20000 });
    await shot("14-gate");
  });
  await step("results-victory", async () => {
    await click("#r5Return");
    await page.waitForSelector("#results", { state: "visible", timeout: 10000 });
    await shot("15-results-return");
  });
  fs.writeFileSync(path.join(outDir, "log.json"), JSON.stringify({ root, profileName, lang, engine, errors, log }, null, 1));
  console.log("errors", errors.length, errors.slice(0, 3));
  await browser.close();
  site.close();
})();
