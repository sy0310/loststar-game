/* Compare real packaged wave code at fixed ticks, without a browser's frame jitter. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createModel } = require("../tests/model-harness.cjs");

const [control, candidate, reportPath] = process.argv.slice(2);
assert(control && candidate && reportPath, "Usage: <C3A build> <F1 build> <report.json>");

async function load(root, viewport) {
  const files = Object.fromEntries(["art-catalog.js", "balance.js", "game.js"].map(name =>
    [name, fs.readFileSync(path.join(root, "src", name), "utf8")]));
  assert.equal(files["game.js"].split("const QA = false;").length, 2);
  files["game.js"] = files["game.js"].replace("const QA = false;", "const QA = true;");
  const model = await createModel(files, viewport);
  const qa = model.SurvivorQA;
  qa.fixtureMilestones = Array.from(model.SurvivorBalance.showcase.milestones, ({type, at}) => type + ":" + at);
  return qa;
}

function spawnAt(q, time, seed = 413, filled = 0) {
  const g = q.startModel(seed);
  g.time = time;
  g.active = {};
  g.p.inv = 100;
  g.spawnTime = 0.01;
  g.encounters.schedule = [];
  g.milestoneSeen = [...q.fixtureMilestones];
  for (let i = 0; i < filled; i++) q.enemy("skimmer", 1000 + i * 40, 1000, 1000);
  const start = g.numberSpawned;
  q.step(1 / 60);
  return Array.from(g.enemy.filter(enemy => enemy.id > start), ({id, t, x, y, hp}) => ({id, t, x, y, hp}));
}

function gap(a, b) {
  const angle = Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x);
  return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
}

function opening(q, seed) {
  const g = q.startModel(seed);
  let first;
  const milestones = {};
  const until = 60;
  for (let tick = 0; tick < until * 60; tick++) {
    if (g.mode === "upgrade") {
      first ??= g.time;
      const viable = g.presented.findIndex(option => option.id === "repair" && g.p.hp < 45);
      q.select(Math.max(0, viable));
    }
    if (g.mode !== "play") break;
    g.keys = tick > 460 ? {[["a", "s", "d", "w"][Math.floor(tick / 120) % 4]]: true} : {};
    q.step(1 / 60);
    for (const mark of [10, 30, 60]) if (tick + 1 === mark * 60)
      milestones[mark] = {kills:g.kills, level:g.level, hp:g.p.hp};
  }
  return {firstCard:first, time:g.time, kills:g.kills, level:g.level, milestones};
}

function legacy(q, seed, removeRule = false) {
  const g = q.startModel(seed);
  if (removeRule) delete g.rules.waveFormationsVersion;
  for (let tick = 0; tick < 2700; tick++) {
    if (g.mode === "upgrade") q.select(0);
    if (g.mode !== "play") break;
    g.keys = tick > 400 ? {[["a", "s", "d", "w"][Math.floor(tick / 100) % 4]]:true} : {};
    q.step(1 / 60);
  }
  // Serialize the game state because each model has its own VM prototypes.
  return JSON.stringify(g);
}

async function main() {
  const desktop = {width:907, height:510};
  const before = await load(control, desktop);
  const after = await load(candidate, desktop);
  const mobile = await load(candidate, {width:390, height:844});
  const snapshots = {
    original: spawnAt(before, 0.266),
    surround1: spawnAt(after, 0.266),
    surround2: spawnAt(after, 0.87),
    scatter: spawnAt(after, 3.55),
    column: spawnAt(after, 6.13),
    pincer: spawnAt(after, 9.15),
    fan: spawnAt(after, 15.2),
    charge: spawnAt(after, 63.2),
    almostFull: spawnAt(after, 63.2, 92, 37),
    portrait: spawnAt(mobile, 0.266),
    late: spawnAt(after, 540.25),
  };
  assert(gap(...snapshots.original) < 0.001);
  assert(gap(...snapshots.surround1) > 3.12 && gap(...snapshots.surround2) > 3.12);
  assert(gap(snapshots.surround1[0], snapshots.surround2[0]) > 1.4);
  assert(gap(...snapshots.scatter) > 1.5);
  assert(gap(...snapshots.column) < 0.001);
  assert(gap(...snapshots.pincer) > 3.12);
  assert(gap(...snapshots.fan) > 0.15 && gap(...snapshots.fan) < 0.5);
  const openingTimes = {surround1:0.266, surround2:0.87, scatter:3.55, column:6.13, pincer:9.15, fan:15.2};
  for (const [key, time] of Object.entries(openingTimes)) {
    assert.equal(snapshots[key].length, 2);
    assert.deepEqual(snapshots[key].map(({t,hp}) => [t,hp]), spawnAt(before, time).map(({t,hp}) => [t,hp]));
  }
  assert.equal(snapshots.almostFull.length, 1);
  assert(snapshots.portrait.every(enemy => Math.abs(enemy.x) >= 205 || Math.abs(enemy.y) >= 442));
  assert(snapshots.late.every(enemy => Math.abs(enemy.x) > 454 || Math.abs(enemy.y) > 261));
  const charge = spawnAt(after, 63.2).find(enemy => enemy.t === "lancer");
  assert(charge, "Strike wave has no existing-type lancer");
  const g = after.state();
  g.spawnTime = 999;
  const seen = {warn:false, charge:false};
  let aimedAt;
  for (let tick = 0; tick < 420; tick++) {
    after.step(1 / 60);
    const enemy = g.enemy.find(entry => entry.id === charge.id);
    if (enemy.warn > 0) {
      seen.warn = true;
      aimedAt = enemy.aim;
    }
    if (enemy.charge > 0) {
      seen.charge = true;
      assert.equal(enemy.chargeAngle, aimedAt);
      break;
    }
  }
  assert(seen.warn && seen.charge, "The lancer must run the actual warning and dash");
  const timings = [413, 92, 38191, 25919, 33838, 41757, 49676, 57595, 65514, 73433]
    .map(seed => ({seed, control:opening(before, seed), candidate:opening(after, seed)}));
  assert(timings.every(({candidate}) => candidate.firstCard >= 3.5 && candidate.firstCard <= 8));
  for (const seed of [413, 92, 38191]) assert.equal(legacy(after, seed, true), legacy(before, seed));
  const out = {status:"PASS", scope:"Packaged runtime, fixed ticks and actual warning/dash. Old-save comparison omits the new rule.",
    snapshots, seen, timings, legacyPairs:3};
  fs.writeFileSync(reportPath, JSON.stringify(out, null, 2) + "\n");
  console.log("PASS six patterns, 10 paired starts, 3 legacy replays and actual lancer dash");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
