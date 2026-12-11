#!/usr/bin/env node
/* Same-state browser evidence for the second-stage environments and bosses. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const [previous, guardianA, guardianB, output] = process.argv.slice(2);
assert(previous && guardianA && guardianB && output,
  "Usage: <control-url> <guardian-a-url> <guardian-b-url> <new-output-dir>");
fs.mkdirSync(output);
const viewport = { width: 1920, height: 1080 };
const environments = ["deep", "salvage", "station", "gravity", "storm"];
const bosses = ["core", "weaver", "ark", "judicator"];

async function setup(browser, url, reducedMotion = "no-preference") {
  const context = await browser.newContext({ viewport, reducedMotion, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url().startsWith(new URL(url).origin))
      errors.push(response.status() + " " + new URL(response.url()).pathname);
  });
  // Enable only in this browser session. The built package still ships with QA off.
  await page.route("**/src/game.js", async (route) => {
    const response = await route.fetch();
    let source = await response.text();
    assert.equal(source.split("const QA = false;").length, 2);
    assert.equal(source.split("      start: reset,").length, 2);
    const frame = "    render();\n    raf = requestAnimationFrame(loop);";
    assert.equal(source.split(frame).length, 2);
    source = source.replace("const QA = false;", "const QA = true;")
      .replace(frame, `    const worldTiming = window.round2WorldTiming;
    const beforeRender = worldTiming ? performance.now() : 0;
    render();
    if (worldTiming) worldTiming.push(performance.now() - beforeRender);
    raf = requestAnimationFrame(loop);`)
      .replace("      start: reset,", `      start: reset,
      worldReview: {
        hit: hurtEnemy, fire: enemyFire, circles: enemyCircles, port: enemyPort, pose: enemyPose,
        hud: updateHud, screen: toScreen,
      },`);
    await route.fulfill({ response, body: source });
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.SurvivorDemo?.ready());
  return { page, context, errors };
}

function terrainFixture({ index, density }) {
  const q = SurvivorQA, g = q.startModel(197221);
  const world = q.worldReview;
  g.spawnTime = 9999;
  g.encounters.schedule = [];
  g.bossSpawned = true;
  g.eliteSpawned = true;
  g.p.inv = 120;
  g.active = { cannon: 1 };
  if (density) {
    for (const [a,pa,ea,b,pb,eb,fused] of [
      ["drone","lock","hunterswarm","arc","capacitor","chainstorm","thunderhive"],
      ["prism","refraction","kaleidoscope","gravity","singularity","collapse","eventhorizon"],
    ]) {
      for (const [weapon, passive, evolve] of [[a,pa,ea],[b,pb,eb]]) {
        for (let i = 0; i < 5; i++)
          if (!q.pick(weapon) || !q.pick(passive)) throw Error("Unavailable density upgrade");
        if (!q.reward(true) || !q.pick(evolve)) throw Error("Unavailable density evolution");
      }
      if (!q.reward(true) || !q.pick(fused)) throw Error("Unavailable density fusion");
    }
  }
  g.time = index * 180 + 8;
  g.pickups = [
    { type: "xp", x: -68, y: 80, value: 6, t: 25 },
    { type: "scrap", x: 0, y: 91, value: 4, t: 25 },
    { type: "heal", x: 65, y: 77, value: 18, t: 25 },
  ];
  const roster = ["lancer", "wisp", "skimmer", "ranger", "sentinel", "tank", "minelayer"];
  const hulls = ["core", "weaver", "ark", "judicator"];
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1;
    const slot = Math.floor(i / 2);
    const x = side * (135 + slot % 5 * 48);
    const y = (Math.floor(slot / 5) - 1) * 123 + slot % 5 * 10 - 22;
    q.enemy(roster[i % roster.length], x, y, 1050);
  }
  g.hazards.push({ kind: "mine", stage: "fuse", x: 126, y: -70, age: .1,
    radius: 42, duration: 6, fuse: .6 });
  if (density) {
    for (let i = 0; i < hulls.length; i++) {
      q.enemy("boss", [-280,-112,112,280][i], -130, 3650, hulls[i]);
      const enemy = g.enemy.at(-1);
      enemy.aim = Math.atan2(-enemy.y, -enemy.x);
      enemy.targetX = 0;
      enemy.targetY = -60;
      enemy.pattern = 2;
      world.fire(enemy);
    }
    for (const enemy of g.enemy.slice(0, 19)) {
      enemy.aim = Math.atan2(-enemy.y, -enemy.x);
      enemy.targetX = 0;
      enemy.targetY = -60;
      world.fire(enemy);
    }
    q.step(.66);
  }
  g.mode = "pause";
  world.hud();
  q.runRender();
  return {
    state: {
      time: g.time, player: {...g.p}, actors: g.enemy.map(({ t, bossProfile, x, y, hp, warn, pattern }) =>
        [t,bossProfile,x,y,hp,warn,pattern]),
      hazards: g.hazards.map(({ kind,x,y,age,stage }) => [kind,x,y,age,stage]),
      shots: g.enemyShots.length, playerShots: g.shots.length, arcs: g.arcs.length,
      particles: g.particles.length, damage: g.metrics.damage, fusions: Object.keys(g.fused),
    },
    artCount: SurvivorArt.loaded(),
  };
}

function bossFixture({ profile, pose }) {
  const q = SurvivorQA, g = q.startModel(51722), world = q.worldReview;
  g.spawnTime = 9999;
  g.encounters.schedule = [];
  g.p.inv = 120;
  g.active = {};
  g.time = 728;
  q.enemy("boss", 0, -92, 2500, profile);
  const boss = g.enemy[0];
  boss.facing = pose === "geometry" ? Math.PI / 3 : .16;
  boss.aim = Math.PI / 2;
  boss.targetX = 0;
  boss.targetY = 0;
  boss.pattern = 1;
  g.mode = "pause";
  world.hud();
  q.runRender();
  const geometry = {
    circles: world.circles(boss), heading: world.pose(boss),
    ports: Array.from({length: 6}, (_, i) => ({ shot: world.port(boss, i), launch: world.port(boss, i, true) })),
  };
  const drawLog = [];
  const art = SurvivorArt, draw = art.draw;
  art.draw = (ctx, id, ...args) => {
    if (id.startsWith("r2_boss_")) drawLog.push([id, args[2], args[0], args[1]]);
    return draw(ctx,id,...args);
  };
  try {
    if (pose === "charge") {
      boss.warn = .33;
      g.time += .34;
    } else if (pose === "geometry" || pose === "fire") {
      world.fire(boss);
      g.time += .1;
    } else if (pose === "phase") {
      world.hit(boss, 1800, false, "pulse");
      g.time += .12;
    } else if (pose === "death") {
      world.hit(boss, 9000, false, "pulse");
      g.time += .14;
    }
    world.hud();
    q.runRender();
  } finally { art.draw = draw; }
  const beam = g.hazards.find((hazard) => hazard.kind === "beam" && hazard.owner === boss.id);
  const actualBeam = beam && { origin: world.screen(beam.x, beam.y), heading: beam.heading };
  return { geometry, drawLog, actualBeam, hp: boss.hp, kills: g.kills, shots: g.enemyShots,
    hazards: g.hazards, pickups: g.pickups, damage: g.metrics.damage,
    phase: boss.hp < boss.maxhp/2 ? 2 : 1 };
}

function transitionFixture({ index, reduced }) {
  const q = SurvivorQA, g = q.startModel(51722);
  g.mode = "pause";
  const art = SurvivorArt, draw = art.draw;
  const frames = [];
  for (const since of [0, .625, 1.25, 1.875, 2.5]) {
    g.time = index * 180 + since;
    g.camera.x = 5321 + since * 50;
    g.camera.y = -7123 + since * 50;
    const rendered = {};
    art.draw = (ctx, id, x, y, options) => {
      if (id.startsWith("r2_scene_")) (rendered[id] ||= []).push({ x,y,alpha: options.alpha });
      draw(ctx,id,x,y,options);
    };
    try { q.runRender(); } finally { art.draw = draw; }
    frames.push(rendered);
  }
  return { reduced, frames };
}

async function measure(page) {
  return page.evaluate(async () => {
    const frames = [];
    const summarize = (times) => {
      times.sort((a,b) => a-b);
      return { samples: times.length, p50: times[Math.floor(times.length*.5)],
        p95: times[Math.floor(times.length*.95)], p99: times[Math.floor(times.length*.99)], max: times.at(-1) };
    };
    for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame);
    let prev = await new Promise(requestAnimationFrame);
    window.round2WorldTiming = [];
    for (let i = 0; i < 91; i++) {
      const now = await new Promise(requestAnimationFrame);
      if (i > 0) frames.push(now-prev);
      prev = now;
    }
    const render = window.round2WorldTiming.slice(1);
    delete window.round2WorldTiming;
    return { renderScriptMs: summarize(render), rafIntervalMs: summarize(frames) };
  });
}

async function captureSet(browser, entry, label, { terrain = false, motion = "no-preference" } = {}) {
  const { page, context, errors } = await setup(browser, entry, motion);
  const result = { boss: {}, terrain: {} };
  async function screenshot(key) {
    const file = `${label}-${key}.png`;
    await page.screenshot({ path: path.join(output, file) });
    return file;
  }
  try {
    if (terrain) {
      for (const [index, scene] of environments.entries()) {
        result.terrain[scene] = {};
        for (const density of [false,true]) {
          const key = density ? "dense" : "30-enemy";
          result.terrain[scene][key] = await page.evaluate(terrainFixture, { index,density });
          result.terrain[scene][key].file = await screenshot(`${scene}-${key}`);
        }
      }
      result.performance = await measure(page);
    }
    for (const profile of (terrain ? bosses : ["core"])) {
      result.boss[profile] = {};
      for (const pose of ["geometry", "arrival", "charge", "fire", "phase", "death"]) {
        const value = await page.evaluate(bossFixture, { profile,pose });
        if (pose !== "geometry") value.file = await screenshot(`${profile}-${pose}`);
        result.boss[profile][pose] = value;
      }
    }
    if (label !== "reduced") {
      await page.evaluate(bossFixture, { profile: "core", pose: "charge" });
      result.guardianPerformance = await measure(page);
    }
    if (label !== "old") result.transition = await page.evaluate(transitionFixture, { index: 3, reduced: motion === "reduce" });
    assert.deepEqual(errors, [], label);
    return result;
  } finally { await context.close(); }
}

function assertActorParity(old, next) {
  const compare = ({ geometry, hp, kills, shots, hazards, pickups, damage, phase }) =>
    ({ geometry, hp, kills, shots, hazards, pickups, damage, phase });
  for (const [profile, fixtures] of Object.entries(next.boss)) {
    for (const [fixture, result] of Object.entries(fixtures)) {
      assert.deepEqual(compare(result), compare(old.boss[profile][fixture]), `${profile} ${fixture}`);
      if (fixture === "death") {
        assert.equal(result.kills, 1);
        assert(result.drawLog.some(([id]) => id.endsWith("_wreck")), `${profile} wreck layer`);
      } else {
        for (const layer of ["_hull", "_armor", "_modules", "_core"])
          assert(result.drawLog.some(([id]) => id.endsWith(layer)), `${profile} ${layer}`);
      }
      if (fixture === "fire") assert(result.drawLog.some(([id]) => id.endsWith("_fire")), `${profile} muzzle layer`);
      if (profile === "core" && fixture === "fire") {
        const [, {angle,scale}, x, y] = result.drawLog.find(([id]) => id.endsWith("_fire"));
        const { origin, heading } = result.actualBeam;
        assert(Math.abs(angle - heading - Math.PI / 2) < 1e-10, "Guardian beam angle");
        assert(Math.abs(origin.x - (x + Math.sin(angle) * 34 * scale)) < 1e-10, "Guardian beam port X");
        assert(Math.abs(origin.y - (y - Math.cos(angle) * 34 * scale)) < 1e-10, "Guardian beam port Y");
      }
      if (fixture === "phase") assert(result.phase === 2 && result.hp > 0, `${profile} phase change`);
    }
  }
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.ROUND2_BROWSER_CHANNEL || undefined });
  try {
    const old = await captureSet(browser, previous, "old", { terrain: true });
    const a = await captureSet(browser, guardianA, "new-a", { terrain: true });
    const b = await captureSet(browser, guardianB, "new-b");
    const reduced = await captureSet(browser, guardianA, "reduced", { motion: "reduce" });
    for (const scene of environments) {
      for (const key of ["30-enemy","dense"])
        assert.deepEqual(old.terrain[scene][key].state, a.terrain[scene][key].state, `${scene} ${key}`);
      assert.equal(a.terrain[scene]["30-enemy"].state.actors.length, 30, scene);
      assert(a.terrain[scene].dense.state.actors.length >= 34 && a.terrain[scene].dense.state.shots > 10, scene);
    }
    for (const candidate of [a,b,reduced]) assertActorParity(old, candidate);
    const checkTransition = ({ frames, reduced }) => {
      const current = "r2_scene_gravity_far", former = "r2_scene_station_far";
      const alpha = (frame) => frame[current][0].alpha;
      assert.deepEqual(frames.map(alpha), reduced ? [1,1,1,1,1] : [0,.15625,.5,.84375,1]);
      assert.equal(Boolean(frames[0][former]), !reduced);
      assert(!frames[4][former]);
      assert.equal(frames[0][current][0].x === frames[4][current][0].x, reduced);
    };
    checkTransition(a.transition);
    checkTransition(reduced.transition);
    const report = { status: "PASS", renderer: browser.version(), viewport, old, a, b, reduced };
    fs.writeFileSync(path.join(output,"world-report.json"), JSON.stringify(report,null,2)+"\n");
    console.log(JSON.stringify({ status:"PASS", visualParityScenes:environments.length,
      bossVisuals:5, performance:{ old:old.performance, new:a.performance },
      guardianPerformance:{ old:old.guardianPerformance, a:a.guardianPerformance, b:b.guardianPerformance } },null,2));
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
