// Runs the RC3.6.4 resume code cut from a built game.js, with stubbed storage, DOM and art.
// Usage: node resume_test.cjs <unpacked package dir>
const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path"), assert = require("node:assert/strict");
const dir = process.argv[2];
const read = name => fs.readFileSync(path.join(dir, name), "utf8");
const cut = (source, start, end) => {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return source.slice(a, b);
};
const scene = name => ["far", "mid", "decor"].map(layer => "r2_scene_" + name + "_" + layer);
const bossArt = (visual, pods) => [visual + "_hull", visual + "_core", visual + "_fire", pods, pods + "_lit"];

const game = read("src/game.js");
const code = [
  cut(game, "  const showcaseCombat = ", "  const recoveryCombat = "),
  cut(game, "  const bossSpec = ", "  const newProgression = "),
  cut(game, "  const r5Open = ", "  const r5Text="),
  cut(game, "  function r5StageIndex(seconds) {", "  function r5NextTier("),
  cut(game, "  const worldScenes = ", "  const worldMotion = "),
  cut(game, "  function worldScene(game) {", "  function background() {"),
  cut(game, "  const worldBossArt = {", "  const r3Impacts = new WeakMap();"),
  cut(game, "  let retryResume = false;", "  function applyStored(record) {"),
  cut(game, "  async function resumeArt(game) {", "  function updateAudioSettings() {"),
  cut(game, "  async function retrySaving() {", "  async function initialize() {"),
].join("\n");
assert.ok(!game.includes("SurvivorArt.loadAll"), "resuming no longer waits for every image");
const stubs = `
  var B = window.SurvivorBalance, ready = true, actionBusy = false, pendingWrite = Promise.resolve(),
    storeView = null, profile = {}, g = null, seed = 0, runId = null, runRevision = 0, runDetached = false,
    lastCheckpointTime = 0, lastFrame = 0, calls = { save: 0, resume: 0 };
  function unlockAudio() {}
  function applyStored(record) { storeView = record; profile = { ...record.profile }; }
  function showResults() { throw Error("no results screen expected"); }
  function validateSnapshot(snapshot) { if (!snapshot?.game) throw Error("bad save"); return snapshot; }
  function runRules(game = g) { return game.rules; }
  function newProgression() { return true; }
  function notify() {}
  function releaseInput() {}
  function renderUpgrades() {}
  function setMode(mode) { g.mode = mode; }
  function r5ShowGate() {}
  function hideAll() {}
  function updateHud() {}
  function updateRerollButton() {}
  function refreshPerks() {}
  function pause() {}
  async function saveCheckpoint() { calls.save++; return true; }
  async function finish() {}
  async function initialize() {}
`;

// Stub DOM, storage holding one saved run, and art that can be told which images will not load.
const elements = {};
const $ = id => (elements[id] ||= (() => {
  const classes = new Set();
  return { textContent: "", hidden: false, disabled: false,
    classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) } };
})());
const rules = { combatVersion: 8 };
const save = { id: "run-1", revision: 4, snapshot: null };
const storage = {
  read: async () => ({ record: { active: save, profile: {}, lastResult: null } }),
  resume: async () => {
    ctx.calls.resume++;
    save.revision++;
    return { record: { active: save, profile: {} } };
  },
  close() {},
};
const arrived = new Set(scene("deep")), broken = new Set(), waits = [];
const art = {
  has: ids => ids.every(id => arrived.has(id)),
  need: async ids => {
    waits.push({ ids, status: $("saveStatus").textContent, continueDisabled: $("continueBtn").disabled });
    const missing = ids.find(id => broken.has(id));
    if (missing) throw Error("404 " + missing);
    ids.forEach(id => arrived.add(id));
  },
};
const ctx = { $, storage, SurvivorArt: art, console: { warn() {} }, Promise, Error, Object, Array, Set, Map, JSON,
  Math, structuredClone, performance };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(read("src/balance.js"), ctx);
vm.runInContext(read("src/art-catalog.js"), ctx);
vm.runInContext(stubs, ctx);
vm.runInContext(code, ctx);
const call = source => vm.runInContext(source, ctx);
const runArt = snapshot => [...call("runArt")(snapshot)];
const at = (time, more = {}) => ({ time, mode: "pause", rules, enemy: [], ...more });
const boss = (bossProfile, hp = 40) => ({ t: "boss", hp, bossProfile });

(async () => {
  // 1. What a save needs: its zone, the zone it is fading out of, and a boss on the field.
  assert.deepEqual(runArt(at(11)), scene("deep"));
  assert.deepEqual(runArt(at(181)), [...scene("salvage"), ...scene("deep")], "2.5 s cross-fade at 3:00");
  assert.deepEqual(runArt(at(200)), scene("salvage"));
  assert.deepEqual(runArt(at(750)), scene("storm"), "storm zone from 12:00");
  assert.deepEqual(runArt(at(900, { r5: { phase: "gate" } })), scene("storm"), "15:00 gate");
  assert.deepEqual(runArt(at(1000, { r5: { phase: "endless" } })), scene("storm"));
  assert.deepEqual(runArt(at(1300, { r5: { phase: "endless" } })), scene("deep"), "endless zones switch without a fade");
  assert.deepEqual(runArt(at(400, { enemy: [boss("weaver"), boss("ark", 0), { t: "hunter", hp: 9 }] })),
    [...scene("station"), ...bossArt("r2_boss_weaver", "r6_boss_spool")], "only the live boss");
  assert.deepEqual(runArt(at(170, { enemy: [boss(undefined)] })).slice(3), bossArt("r2_boss_guardian_a", "r6_boss_rail"));
  assert.deepEqual(runArt(at(100, { rules: { combatVersion: 3 }, enemy: [boss("judicator")] })).slice(3),
    bossArt("r2_boss_guardian_a", "r6_boss_rail"), "older combat versions draw every boss as the guardian");
  for (const profile of ["core", "weaver", "ark", "judicator"])
    for (const id of runArt(at(800, { enemy: [boss(profile)] })))
      assert.ok(ctx.SurvivorArtCatalog[id], "catalog has " + id);

  // 2. A first-zone save resumes at once while a storm image is broken: no waiting, no request.
  broken.add("r2_scene_storm_far");
  save.snapshot = { schema: 1, seed: 7, game: at(11) };
  await call("resumeSavedRun()");
  assert.equal(call("g").time, 11);
  assert.equal(ctx.calls.resume, 1);
  assert.equal(waits.length, 0);
  assert.equal($("saveStatus").textContent, "已保存");

  // 3. A 3:20 save while the salvage zone will not load: the bar says it is loading, then reports
  //    the failure with a 重试续关 button; the run is not resumed and Continue works again.
  call("g = null");
  broken.add("r2_scene_salvage_mid");
  save.snapshot = { schema: 1, seed: 7, game: at(200) };
  await call("resumeSavedRun()");
  assert.deepEqual([...waits.at(-1).ids], scene("salvage"));
  assert.equal(waits.at(-1).status, "正在载入本局素材…");
  assert.equal(waits.at(-1).continueDisabled, true, "Continue is disabled while waiting");
  assert.equal(call("g"), null);
  assert.equal(ctx.calls.resume, 1, "storage is not touched when the art fails");
  assert.equal($("saveStatus").textContent, "本局素材没加载完整，点重试续关再试一次");
  assert.ok($("saveBar").classList.contains("error"));
  assert.equal($("retrySaveBtn").hidden, false);
  assert.equal($("retrySaveBtn").textContent, "重试续关");
  assert.equal($("continueBtn").disabled, false);

  // 4. The image comes back: the retry button resumes the run (RC3.6.3 tried to save and did nothing).
  broken.clear();
  await call("retrySaving()");
  assert.equal(call("g").time, 200);
  assert.equal(ctx.calls.resume, 2);
  assert.equal(ctx.calls.save, 0);
  assert.equal($("saveStatus").textContent, "已保存");
  assert.equal($("retrySaveBtn").hidden, true);
  assert.equal($("retrySaveBtn").textContent, "重试保存");

  // 5. A later save error retries the save again, not the resume.
  call('storageWarning(Error("保存未完成，请重试"))');
  assert.equal($("retrySaveBtn").textContent, "重试保存");
  await call("retrySaving()");
  assert.equal(ctx.calls.save, 1);
  assert.equal(ctx.calls.resume, 2);

  // 6. English players get the same messages through the presentation dictionary.
  const words = { window: {} };
  words.window = words;
  vm.runInNewContext(read("src/english.js"), words);
  const english = vm.runInNewContext("const dictionary = SurvivorEnglish, han = /[\\u3400-\\u9fff]+/g, " +
    "containsHan = /[\\u3400-\\u9fff]/, missing = new Set();\n" +
    cut(read("src/international-i18n.js"), "  function english(source) {", "  function text(source) {") + "\nenglish",
    { SurvivorEnglish: words.SurvivorEnglish });
  assert.equal(english("正在载入本局素材…"), "Loading this run's assets…");
  assert.equal(english("本局素材没加载完整，点重试续关再试一次"),
    "Some assets for this run failed to load, tap Retry Resume to try again");
  assert.equal(english("重试续关"), "Retry Resume");
  assert.equal(english("重试保存"), "Retry Save");
  console.log("resume_test PASS");
})().catch(error => { console.error(error); process.exit(1); });
