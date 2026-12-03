#!/usr/bin/env node
/* Evidence from the exported CrazyGames runner. QA is injected in isolated pages only. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const { steer } = require("../tests/capture-v065.cjs");

const [url, destination, kind, canRecord] = process.argv.slice(2);
assert(url && destination && ["natural", "fixture", "fusion-choice", "parity", "performance"].includes(kind),
  "Usage: <url> <new-output-dir> <natural|fixture|fusion-choice|parity|performance> [--record]");
const out = path.resolve(destination);
fs.mkdirSync(out, { recursive: false });
const report = { url, kind, errors: [], mediaCancellations: [], capture: [], screenshots: [] };
const viewport = { width: 1920, height: 1080 };
const isAudioAbort = (request) => /\/assets\/audio\/(nebula-loop|nebula-groove)\.mp3$/.test(request.url())
  && request.failure()?.errorText === "net::ERR_ABORTED";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function snap(page, name) {
  const file = name + ".png";
  await page.screenshot({ path: path.join(out, file), timeout: 15000 });
  report.screenshots.push(file);
}

async function startCompositor(context, page, name, audio) {
  if (canRecord !== "--record") return async () => {};
  const folder = path.join(out, name);
  fs.mkdirSync(folder);
  const session = await context.newCDPSession(page);
  const frames = [];
  session.on("Page.screencastFrame", (event) => {
    void session.send("Page.screencastFrameAck", { sessionId: event.sessionId }).catch(() => {});
    const name = "f" + String(frames.length).padStart(5, "0") + ".jpg";
    fs.writeFileSync(path.join(folder, name), Buffer.from(event.data, "base64"));
    frames.push({ name, at: event.metadata.timestamp });
  });
  await session.send("Page.startScreencast", { format: "jpeg", quality: 88,
    maxWidth: viewport.width, maxHeight: viewport.height, everyNthFrame: 2 });
  let start = null;
  if (audio) {
    start = await page.evaluate(() => {
      const stream = SurvivorAudio.recordingStream();
      if (!stream?.getAudioTracks().length) throw Error("No game audio bus");
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
      const chunks = [];
      window.a01AudioDone = new Promise((resolve) => {
        recorder.ondataavailable = (event) => chunks.push(event.data);
        recorder.onstop = async () => {
          const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
          let result = "";
          for (let i = 0; i < bytes.length; i += 8192) {
            result += String.fromCharCode(...bytes.subarray(i, i + 8192));
          }
          resolve(btoa(result));
        };
      });
      window.stopA01Audio = () => recorder.stop();
      recorder.start(100);
      return Date.now() / 1000;
    });
  }
  return async () => {
    if (audio) {
      await page.evaluate(() => window.stopA01Audio());
      const data = await page.evaluate(() => window.a01AudioDone);
      fs.writeFileSync(path.join(folder, "audio.webm"), Buffer.from(data, "base64"));
    }
    await session.send("Page.stopScreencast");
    await session.detach();
    assert(frames.length > 3, "Missing real compositor frames");
    const timeline = ["ffconcat version 1.0"];
    for (const [i, frame] of frames.entries()) {
      timeline.push("file '" + frame.name + "'", "option framerate 1000");
      if (i + 1 < frames.length) timeline.push("duration " + Math.max(.001, frames[i+1].at - frame.at).toFixed(6));
    }
    fs.writeFileSync(path.join(folder, "frames.ffconcat"), timeline.join("\n") + "\n");
    report.capture.push({ name, frames: frames.length, first: frames[0].at, last: frames.at(-1).at, audioStart: start });
  };
}

function summarize(g) {
  return { seconds: g.time, level: g.level, kills: g.kills, credits: g.credits,
    hp: g.p.hp, maxhp: g.p.maxhp, mode: g.mode, enemy: g.enemy.length, evolved: g.evolved, fused: g.fused, events: g.metrics.events };
}

async function natural(context, page) {
  report.firstReadableMs = await page.evaluate(() =>
    performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null);
  await snap(page, "home");
  if (canRecord === "--record") {
    const stop = await startCompositor(context, page, "home-take", false);
    await page.mouse.move(1500, 300);
    await sleep(2800);
    await stop();
  }
  await page.locator("#startBtn").click();
  await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
  report.firstPlayableMs = await page.evaluate(() => performance.now());
  let stop = await startCompositor(context, page, "ordinary-take", true);
  let held = false, direction = -1, milestone = 0, firstCard = false;
  const marks = [10, 30, 60, 120, 180, 300];
  const max = Number(process.env.A01_NATURAL_SECONDS || 300);
  const exitLoop = process.env.A01_EXIT_LOOP === "1";
  const progression = process.env.A01_CAPTURE_PROGRESSION === "1";
  const start = Date.now();
  const cards = page.locator("#upgradeList [data-pick]");
  const routes = {
    thunderhive: ["arc", "drone", "lock", "capacitor", "hunterswarm", "chainstorm", "thunderhive"],
    blastwheel: ["missile", "blade", "cooler", "magnet", "meteorbarrage", "spiralsaw", "blastwheel"],
    eventhorizon: ["prism", "gravity", "refraction", "singularity", "kaleidoscope", "collapse", "eventhorizon"],
    ionbastion: ["cannon", "shield", "lens", "armor", "piercebeam", "reactiveaegis", "ionbastion"],
  };
  const routeId = process.env.A01_FUSION_ROUTE || "thunderhive";
  const route = routes[routeId];
  assert(route, "Unknown natural browser capture route");
  const weak = process.env.A01_CAPTURE_POLICY === "first-still";
  report.policy = weak ? "First option and no steering" : "Route-biased real choices and adaptive steering";
  if (!weak) report.target = routeId;
  report.samples = [];
  report.picks = [];
  const recordedUpgradeKinds = new Set();
  while (Date.now() - start < (max + 110) * 1000) {
    const g = await page.evaluate(() => SurvivorDemo.state());
    if (g.mode === "upgrade") {
      if (held) await page.mouse.up();
      held = false;
      if (!firstCard) {
        await snap(page, "first-upgrade");
        report.firstUpgradeSeconds = g.time;
        firstCard = true;
        await sleep(canRecord === "--record" ? 1500 : 120);
      }
      let index = g.presented.findIndex((entry) => entry.id === "repair" && g.p.hp < g.p.maxhp * .55);
      if (weak) index = 0;
      if (progression && index < 0) index = g.presented.findIndex((entry) => entry.kind === "evo" || entry.kind === "fusion");
      if (progression && index < 0) index = g.presented.findIndex((entry) => entry.recipeRecommended && route.includes(entry.id));
      if (index < 0) index = g.presented.findIndex((entry) => route.includes(entry.id));
      index = Math.max(index, 0);
      const chosen = g.presented[index];
      if (progression) {
        const stage = chosen?.recipeRecommended ? "recommended-card" : chosen?.kind === "evo" ? "evolution-card" : chosen?.kind === "fusion" ? "fusion-card" : "";
        if (stage && !recordedUpgradeKinds.has(stage)) {
          await snap(page, stage);
          recordedUpgradeKinds.add(stage);
        }
      }
      report.picks.push({ time: g.time, chosen: chosen?.id, options: g.presented.map((item) => item.id),
        ...(progression ? {recommended: g.presented.find((item) => item.recipeRecommended)?.id ?? null} : {}) });
      await cards.nth(index).click();
    } else if (g.mode === "play") {
      const state = summarize(g);
      while (g.time >= marks[milestone]) {
        await snap(page, "battle-" + marks[milestone]);
        report.samples.push(state);
        milestone++;
      }
      if (stop && g.time >= 23) {
        await stop();
        stop = null;
      }
      if (g.time >= max || (exitLoop && g.credits >= 60 && g.time >= 20)) break;
      if (weak) {
        await sleep(120);
        continue;
      }
      if (!held) {
        await page.mouse.move(1340, 800);
        await page.mouse.down();
        held = true;
      }
      direction = steer(g, direction, true, progression ? {width:907,height:510,hudTop:105} : undefined);
      if (direction < 0) direction = Math.floor(g.time / 1.3) % 8;
      const angle = direction * Math.PI / 4;
      await page.mouse.move(1340 + Math.cos(angle) * 95, 800 + Math.sin(angle) * 95);
    } else if (g.mode === "results") break;
    await sleep(105);
  }
  if (held) await page.mouse.up();
  if (stop) await stop();
  report.end = summarize(await page.evaluate(() => SurvivorDemo.state()));
  if (exitLoop && report.end.mode === "play") {
    await page.keyboard.press("p");
    await page.locator("#leaveBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "results" && !SurvivorDemo.saving());
    report.end = summarize(await page.evaluate(() => SurvivorDemo.state()));
    report.voluntaryExit = true;
  }
  if (report.end.mode === "results") {
    await snap(page, "natural-result");
    if (exitLoop && await page.locator("#upgradeHullBtn").isEnabled()) {
      const before = await page.evaluate(() => SurvivorDemo.profile());
      await page.locator("#upgradeHullBtn").click();
      await page.waitForFunction((hull) => SurvivorDemo.profile().hull > hull, before.hull);
      const after = await page.evaluate(() => SurvivorDemo.profile());
      report.purchase = { before, after };
    }
    await page.locator("#retryBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play");
    report.restart = true;
    report.nextMaxHull = await page.evaluate(() => SurvivorDemo.state().p.maxhp);
    if (report.purchase) assert(report.nextMaxHull > report.end.maxhp);
  }
}

async function stage(page, name, debug = false, replay = false) {
  return page.evaluate(({ name, debug, replay }) => {
    const q = SurvivorQA;
    const g = q.startModel(38191);
    g.encounters.schedule = [];
    g.spawnTime = 9999;
    g.p.inv = 0;
    g.qaLabel = name;
    g.active = { cannon: 1 };
    const equip = (id, rank) => {
      for (let i = 0; i < rank; i++) if (!q.pick(id)) throw Error("Cannot equip " + id);
    };
    const evolve = (active, passive, evolution) => {
      equip(active, 5);
      equip(passive, 5);
      if (!q.reward(true) || !q.pick(evolution)) throw Error("Cannot evolve " + evolution);
    };
    if (["ordinary", "evolved", "card", "thunderhive"].includes(name)) {
      if (name === "ordinary") {
        equip("drone", 1);
        equip("arc", 1);
      } else {
        evolve("drone", "lock", "hunterswarm");
        evolve("arc", "capacitor", "chainstorm");
      }
    }
    if (["blastwheel", "eventhorizon", "ionbastion"].includes(name)) {
      if (name === "blastwheel") {
        evolve("missile", "cooler", "meteorbarrage");
        evolve("blade", "magnet", "spiralsaw");
      }
      if (name === "eventhorizon") {
        evolve("prism", "refraction", "kaleidoscope");
        evolve("gravity", "singularity", "collapse");
      }
      if (name === "ionbastion") {
        g.active = {};
        evolve("cannon", "lens", "piercebeam");
        evolve("shield", "armor", "reactiveaegis");
      }
      if (!q.reward(true) || !q.pick(name)) throw Error("Cannot fuse " + name);
    }
    if (name === "thunderhive" && (!q.reward(true) || !q.pick("thunderhive"))) throw Error("Cannot fuse thunderhive");
    if (name === "card") q.reward(true);
    if (name === "shield" || debug) {
      equip("shield", 1);
      g.p.shield = 8;
    }
    if (name === "elite" || name === "boss") q.enemy(name, 65, -110, 7000, name === "boss" ? "core" : "hunter");
    else for (let i = 0, count = 30; i < count; i++) {
      const angle = (i + .35) * Math.PI * 2 / count;
      const radius = 110 + (i % 5) * 27;
      q.enemy(i % 2 ? "ranger" : "skimmer", Math.cos(angle) * radius, Math.sin(angle) * radius, 1400);
    }
    if (debug) {
      // Classic enemy contact and projectile thresholds are 12 and 10 plus the other radius.
      // The old art manifest separately records a 7px radius on its 24px grid.
      const art = SurvivorArt.catalog.player;
      const ctx = document.getElementById("game").getContext("2d");
      const original = ctx.drawImage.bind(ctx);
      const radii = [10, 12, 14];
      ctx.drawImage = function (image, ...args) {
        original(image, ...args);
        if (image.getAttribute?.("src") !== art.src) return;
        this.save();
        for (const [i, radius] of radii.entries()) {
          this.strokeStyle = ["#ff84ad", "#ffe393", "#72f3ff"][i];
          this.lineWidth = .55;
          this.setLineDash(i ? [1, 2] : []);
          this.beginPath();
          this.arc(0, 0, radius, 0, Math.PI * 2);
          this.stroke();
        }
        this.restore();
      };
    }
    if (replay) {
      q.step(3);
      return { seconds: g.time, armor: g.p.shield, damage: g.metrics.damage, shots: g.metrics.shots,
        enemies: g.enemy.map(({ id, hp, x, y }) => [id, hp, x, y]), fused: g.fused, orbits: q.orbits().drone.length };
    }
    return { actors: g.enemy.length, active: g.active, orbits: q.orbits().drone.length,
      presented: (g.presented || []).map((item) => item.id) };
  }, { name, debug, replay });
}

async function fixtures(context, page) {
  const control = !report.build.version.includes("a01");
  report.scenes = {};
  for (const name of control
    ? ["dense", "ordinary", "evolved", "card", "thunderhive", "elite", "boss", "blastwheel", "eventhorizon", "ionbastion", "shield", "collision"]
    : ["dense", "ordinary", "evolved", "card", "thunderhive", "shield", "collision"]) {
    report.scenes[name] = await stage(page, name, name === "collision");
    if (name === "card") {
      const expected = report.scenes[name].presented.indexOf("thunderhive");
      assert(expected >= 0, "Fusion card missing");
      await page.locator("#upgradeList [data-pick]").nth(expected).waitFor({ state: "visible" });
      await snap(page, "fusion-card");
      continue;
    }
    const record = name === "thunderhive" ? await startCompositor(context, page, "fusion-take", true) : null;
    if (name === "thunderhive") {
      await page.waitForFunction(() => SurvivorDemo.state()?.metrics.damage.thunderhive > 0, null, { timeout: 12000 });
      await page.waitForFunction(() => SurvivorDemo.state()?.arcs.length > 0, null, { timeout: 5000 });
    } else await sleep(480);
    await snap(page, name);
    if (record) {
      if (canRecord === "--record") await sleep(12200);
      await record();
    }
    const state = await page.evaluate(() => SurvivorDemo.state());
    report.scenes[name].damage = state.metrics.damage;
    report.scenes[name].shots = state.metrics.shots;
  }
  assert.equal(report.scenes.dense.actors, 30);
  assert.equal(report.scenes.thunderhive.orbits, 6);
  assert(report.scenes.thunderhive.damage.thunderhive > 0);
}

async function fusionChoice(context, page) {
  const setup = await stage(page, "card");
  const index = setup.presented.indexOf("thunderhive");
  assert(index >= 0);
  const card = page.locator("#upgradeList [data-pick]").nth(index);
  await card.waitFor({ state: "visible" });
  await snap(page, "before-choice");
  const stop = await startCompositor(context, page, "fusion-choice-take", true);
  await sleep(1000);
  await card.click();
  await page.waitForFunction(() => {
    const state = SurvivorDemo.state();
    return state?.fused.thunderhive && state.metrics.damage.thunderhive > 0;
  });
  await snap(page, "after-choice");
  await sleep(7000);
  await stop();
  report.outcome = await page.evaluate(() => {
    const g = SurvivorDemo.state();
    return { acts: g.metrics.events.filter((event) => event.kind === "evo" || event.kind === "fusion"),
      orbits: SurvivorQA.orbits().drone.length, damage: g.metrics.damage.thunderhive, shots: g.metrics.shots.hive };
  });
  assert.equal(report.outcome.orbits, 6);
  assert(report.outcome.shots > 0 && report.outcome.damage > 0);
}

async function parity(page) {
  report.checks = await page.evaluate(() => {
    const q = SurvivorQA, art = SurvivorArt.catalog;
    function scenario(distance, projectile) {
      const g = q.startModel(12221);
      g.active = {};
      g.spawnTime = 9999;
      g.encounters.schedule = [];
      g.p.inv = 0;
      const before = g.p.hp;
      if (projectile) g.enemyShots.push({ x: distance, y: 0, vx: 0, vy: 0, t: 1, damage: 8, radius: 2 });
      else q.enemy("skimmer", distance, 0, 1400);
      q.step(.017);
      return before - g.p.hp;
    }
    const collision = [11.9, 12, 12.1].map((distance) => scenario(distance, true));
    const body = [22, 28].map((distance) => scenario(distance, false));
    const g = q.startModel(38191);
    g.spawnTime = 9999;
    g.encounters.schedule = [];
    g.active = { cannon: 1 };
    q.enemy("ranger", 300, 0, 1400);
    g.keys = { w: true };
    q.step(.64);
    const shoot = g.shots.find((shot) => shot.kind === "pulse");
    const motion = { facing: g.facing, aim: g.aim, thrust: g.thrust, shotVelocity: [shoot.vx, shoot.vy] };
    const actor = art.player;
    const scale = actor.drawScale ?? 2;
    return { collision, body, motion, nativeSize: actor.nativeSize, rendered: actor.nativeSize.map((x) => x*scale),
      radiusMetadata: actor.collisionRadius, forward: actor.forward,
      exhaustWorld: actor.exhaustAnchors.map((pair) => pair.map((v, i) => (v-actor.center[i])*scale)) };
  });
  assert(report.checks.collision[0] > 0);
  assert.deepEqual(report.checks.collision.slice(1), [0, 0]);
  assert(report.checks.body[0] > 0 && report.checks.body[1] === 0);
  assert.deepEqual(report.checks.rendered, [48, 48]);
  assert.deepEqual(report.checks.exhaustWorld.map((pair) => pair.map(Math.round)), [[-7,22],[5,22]]);
  assert.equal(report.checks.radiusMetadata, 7);
  assert.notEqual(report.checks.motion.facing, report.checks.motion.aim);
  report.replay = await stage(page, "thunderhive", false, true);
}

async function performanceCheck(page) {
  await stage(page, "thunderhive");
  report.performance = await page.evaluate(async () => {
    const fixture = SurvivorQA.state();
    for (const enemy of fixture.enemy) enemy.hp = enemy.maxhp = 1e7;
    fixture.p.inv = 35;
    const intervals = [];
    const heapStart = performance.memory?.usedJSHeapSize ?? null;
    await new Promise((resolve) => {
      let first, previous;
      function tick(now) {
        if (previous !== undefined) intervals.push(now - previous);
        previous = now;
        first ??= now;
        if (now - first < 30000) requestAnimationFrame(tick);
        else resolve();
      }
      requestAnimationFrame(tick);
    });
    intervals.sort((a, b) => a - b);
    const p = (q) => intervals[Math.floor((intervals.length-1)*q)];
    const g = SurvivorDemo.state();
    return { frames: intervals.length, p50: p(.5), p95: p(.95), p99: p(.99), max: intervals.at(-1),
      fps: intervals.length / 30, gameSeconds: g.time, ships: g.enemy.length, heapStart,
      heapEnd: performance.memory?.usedJSHeapSize ?? null, audio: SurvivorAudio.inspect() };
  });
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    if (process.env.A01_SEED) {
      report.seed = Number(process.env.A01_SEED);
      assert(Number.isInteger(report.seed) && report.seed >= 0 && report.seed <= 0xffffffff);
      await context.addInitScript((seed) => {
        const native = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = (buffer) => {
          if (buffer instanceof Uint32Array && buffer.length === 1) {
            buffer[0]=seed;
            return buffer;
          }
          return native(buffer);
        };
      }, report.seed);
    }
    const page = await context.newPage();
    page.on("pageerror", (error) => report.errors.push(String(error)));
    page.on("requestfailed", (request) => {
      (isAudioAbort(request) ? report.mediaCancellations : report.errors)
        .push(request.url() + " " + request.failure()?.errorText);
    });
    page.on("response", (response) => {
      if (response.status() >= 400) report.errors.push(response.status() + " " + response.url());
    });
    if (kind !== "natural") await page.route("**/src/game.js", async (route) => {
      const response = await route.fetch();
      const game = await response.text();
      assert.equal(game.split("const QA = false;").length, 2);
      await route.fulfill({ response, body: game.replace("const QA = false;", "const QA = true;") });
    });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => SurvivorDemo?.ready(), null, { timeout: 30000 });
    report.build = await page.evaluate(() => SurvivorBuild);
    report.qa = await page.evaluate(() => Boolean(window.SurvivorQA));
    report.art = await page.evaluate(() => SurvivorDemo.artCount());
    assert.equal(report.qa, kind !== "natural");
    if (kind === "natural") await natural(context, page);
    else {
      await page.locator("#startBtn").click();
      await page.waitForFunction(() => !SurvivorDemo.saving());
      if (kind === "fixture") await fixtures(context, page);
      if (kind === "fusion-choice") await fusionChoice(context, page);
      if (kind === "parity") await parity(page);
      if (kind === "performance") await performanceCheck(page);
    }
    report.audio = await page.evaluate(() => SurvivorAudio.inspect());
    assert.deepEqual(report.errors, []);
    report.status = "PASS";
  } finally {
    fs.writeFileSync(path.join(out, "run.json"), JSON.stringify(report, null, 2) + "\n");
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
