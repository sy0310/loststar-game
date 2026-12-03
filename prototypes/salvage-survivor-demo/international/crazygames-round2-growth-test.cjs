#!/usr/bin/env node
/* Edge-case fixtures for the candidate logic and compatibility. Gameplay samples use the probe. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createModel } = require("../tests/model-harness.cjs");
const { reviseGame, reviseLocale } = require("./crazygames-round2-growth.cjs");
const pilot = require("./crazygames-round2-growth-pilot.cjs");

const [basePath, p1Path, output] = process.argv.slice(2);
assert(basePath && p1Path && output, "Usage: <P0 V03 directory> <P1 V03 directory> <output.json>");
const read = (dir, file) => fs.readFileSync(path.join(dir, "src", file), "utf8");
const files = (dir) => Object.fromEntries(["game.js", "balance.js", "art-catalog.js"].map(file => [file, read(dir, file)]));
const base = files(basePath);
const p1 = files(p1Path);
const checks = {};
const plain = value => JSON.parse(JSON.stringify(value));
function source(arm, reusedP1 = false) {
  if (arm === "P0") return base;
  if (arm === "P1") return p1;
  if (arm === "P7") return { ...base, "game.js": pilot.reviseGame(base["game.js"]) };
  return { ...base, "game.js": reviseGame((reusedP1 ? p1 : base)["game.js"], { arm }) };
}

async function boot(arm, diagnostics = false) {
  const input = source(arm);
  if (diagnostics) input["game.js"] = input["game.js"].replace("      runRender: render,", "      modelParticle: particle,\n      runRender: render,");
  input["game.js"] = input["game.js"].replace("const QA = false;", "const QA = true;");
  const model = await createModel(input, { width: 907, height: 510 });
  return model.SurvivorQA;
}

function configure(q, { active, passive, focus, hp = 100, level = 9 }) {
  const game = q.startModel(413);
  game.level = level;
  game.active = active;
  game.passive = passive || {};
  game.buildFocus = focus;
  game.p.hp = hp;
  q.refreshUpgrades();
  return game;
}

function assertLegal(q, game) {
  assert(game.presented.length > 0 && game.presented.length <= 3);
  assert.equal(new Set(game.presented.map(o => o.id)).size, game.presented.length);
  for (const option of game.presented) if (["active", "passive", "evo", "fusion"].includes(option.kind))
    assert(q.options().some(o => o.kind === option.kind && o.id === option.id && o.level === option.level));
  q.validate(q.snapshot());
}

async function replay(control, useCandidate, seed) {
  const q = await boot(useCandidate ? "P3" : control);
  const game = q.startModel(seed);
  if (useCandidate) {
    delete game.rules.round2Growth;
    if (control === "P1") game.rules.recipeOffersVersion = 1;
  }
  const steps = ["d", "s", "a", "w"];
  const rewards = [];
  while (game.time < 120 && ["play", "upgrade"].includes(game.mode)) {
    if (game.mode === "upgrade") {
      rewards.push(plain(game.presented));
      assert(q.select(0));
    } else {
      game.keys = { [steps[Math.floor(game.time / 1.3) % 4]]: true };
      q.step(.45);
    }
  }
  const snapshot = q.snapshot();
  q.validate(snapshot);
  return { snapshot: plain(snapshot), rewards };
}

function openingWithReservation(q, seed, weapon) {
  const game = q.startModel(seed, { launchPlan: { weapon, paid: 200 } });
  assert.deepEqual(plain(game.active), { [weapon]: 1 });
  const movement = ["d", "s", "a", "w"];
  let firstDamage = null;
  let firstUpgrade = null;
  let firstOffers = null;
  while (game.time < 60-1e-6 && ["play", "upgrade"].includes(game.mode)) {
    if (game.mode === "upgrade") {
      if (firstUpgrade === null) {
        firstUpgrade = game.time;
        firstOffers = plain(game.presented);
      }
      const index = game.presented.findIndex(option => option.kind === "active" &&
        !["shield", "repairpod"].includes(option.id));
      assert(q.select(Math.max(0,index)));
    } else {
      game.keys = { [movement[Math.floor(game.time/1.3)%4]]: true };
      q.step(Math.min(.45,60-game.time));
      if (firstDamage === null && Object.values(game.metrics.damage).some(value=>value>0)) firstDamage = game.time;
    }
  }
  return { weapon, seed, firstDamage, firstUpgrade, firstOffers,
    end:game.time, killed:game.kills, level:game.level, hp:game.p.hp };
}

async function main() {
  const q = await boot("P3");
  const p0 = await boot("P0");
  for (const seed of [413, 92, 38191]) {
    for (const control of ["P0", "P1"])
      assert.deepEqual(await replay(control, true, seed), await replay(control, false, seed));
    const game = q.startModel(seed);
    const baseline = p0.startModel(seed);
    q.level();
    p0.level();
    assert.deepEqual(plain(game.presented), plain(baseline.presented));
  }
  checks.openingPreservedAndP0P1ReplayParity = true;
  const alternateStarters = [];
  for (const seed of [413, 92, 38191]) {
    for (const weapon of ["drone", "arc", "missile", "blade", "prism", "gravity"]) {
      const control = openingWithReservation(p0, seed, weapon);
      const candidate = openingWithReservation(q, seed, weapon);
      assert.equal(candidate.firstDamage, control.firstDamage);
      assert.equal(candidate.firstUpgrade, control.firstUpgrade);
      assert.deepEqual(candidate.firstOffers, control.firstOffers);
      alternateStarters.push({ seed, weapon, control, candidate });
    }
  }
  checks.legalReservationOpeningParity = alternateStarters;
  assert.equal(source("P3")["game.js"], source("P3", true)["game.js"]);
  assert.equal(reviseLocale(read(basePath,"international-i18n.js")),reviseLocale(read(p1Path,"international-i18n.js")));
  checks.builderAcceptsEitherControlSource = true;

  let g = configure(q, { active:{ cannon:1 } });
  assert(!g.presented.some(o => o.recipeRecommended));
  assert(q.pick("lens"));
  assert.equal(g.buildFocus, undefined);
  assert(q.pick("repairpod"));
  assert.equal(g.buildFocus, undefined);
  assert(q.pick("drone"));
  assert.equal(g.buildFocus, "drone");
  assert(q.pick("arc"));
  assert.equal(g.buildFocus, "arc");
  assert(q.pick("drone"));
  assert.equal(g.buildFocus, "drone");
  checks.noInferredRouteOnStarterUtilityAndSubsequentFocusSwitch = true;

  g = configure(q, { active:{ drone:3, cannon:2, arc:2 }, passive:{ lock:1, capacitor:2 }, focus:"drone" });
  assertLegal(q, g);
  assert(g.presented.some(o => o.recipeRecommended && ["drone", "lock"].includes(o.id)));
  const previous = g.presented.map(o => o.id);
  const rerolls = g.rerollsRemaining;
  await q.reroll();
  assertLegal(q, g);
  assert.equal(g.rerollsRemaining, rerolls - 1);
  assert(g.presented.every(o => !previous.includes(o.id)));
  checks.multipleWeaponsRecipeAndFreshReroll = true;

  g = configure(q, { active:{ cannon:2, drone:3 }, focus:"drone", hp:32 });
  assert.equal(g.presented[0].id, "repair");
  assert.equal(g.presented[1].id, "repairpod");
  assertLegal(q, g);
  checks.lowHullGetsPriority = true;

  g = configure(q,{ active:{ cannon:5, drone:3, arc:2, shield:1, blade:1, repairpod:1 },
    passive:{ lens:5, capacitor:1, armor:1, magnet:1, cooler:1, refraction:1 },focus:"drone" });
  assertLegal(q,g);
  assert(g.presented.every(o => o.id !== "lock" && (!o.recipeRecommended || o.id !== "drone")));
  assert(g.presented.every(o =>o.kind!=="active"||g.active[o.id]));
  checks.noBlockedWeaponOrSupportRecommendation = true;

  g = configure(q,{ active:{ cannon:5, shield:5, drone:3 }, passive:{ lens:5, armor:5 },focus:"cannon" });
  assert(!g.presented.some(o => o.kind === "evo" || o.recipeRecommended));
  g.evolved={cannon:"piercebeam"};
  q.refreshUpgrades();
  assertLegal(q,g);
  assert(!g.presented.some(o=>["cannon","lens"].includes(o.id)));
  g.evolved={};
  g.fused={ionbastion:true};
  delete g.active.cannon;
  delete g.active.shield;
  q.refreshUpgrades();
  assertLegal(q,g);
  assert(!g.presented.some(o=>["cannon","shield","ionbastion"].includes(o.id)));
  checks.maxRanksEvolvedAndConsumedComponents = true;

  const p2 = await boot("P2");
  g=configure(p2,{active:{cannon:2,drone:2},focus:"drone"});
  assertLegal(p2,g);
  assert(!g.presented.some(o=>o.recipeRecommended));
  assert(g.presented.some(o=>o.kind==="active"&&!["shield","repairpod"].includes(o.id)));
  checks.firepowerOnlyArm = true;

  const p4 = await boot("P4");
  g=configure(p4,{active:{cannon:2,drone:3,missile:3},passive:{lock:1,cooler:1},focus:"drone"});
  const before=plain(g.presented);
  assert(p4.setGrowthRoute("missile"));
  assert.deepEqual(plain(g.presented),before);
  assert(p4.setGrowthRoute("drone"));
  assert.equal(p4.validate(p4.snapshot()).game.round2Focus, "drone");
  assert(!p4.setGrowthRoute("repairpod"));
  assert(p4.setGrowthRoute(""));
  assert.equal(g.round2Focus,undefined);
  checks.explicitRouteSwitchAndPersistence = true;

  const p5 = await boot("P5");
  const weak = p5.startModel(413);
  const thresholds = Array.from({length:24},(_,i)=>i+2);
  const baseXP=thresholds.map(level=>{ p0.startModel(413); for(let i=1;i<level;i++) p0.level(); return p0.state().xpNext; });
  const weakXP=thresholds.map(level=>p5.growthLevelXP(level));
  assert(weakXP.every((v,i)=>i===0||v>=weakXP[i-1]));
  assert(weakXP.every((v,i)=>i>=4&&i<=8?v<baseXP[i]:v===baseXP[i]));
  weak.active={cannon:3,drone:2};
  assert.deepEqual(thresholds.map(level=>p5.growthLevelXP(level)),baseXP);
  checks.xpDiscountLimitedToWeakSixThroughTen={baseXP,weakXP};

  const p6 = await boot("P6");
  g=p6.startModel(413);
  assert.deepEqual(plain(p6.growthBossRoll(false)),{advancedRoll:false});
  assert.equal(g.round2Misses,undefined);
  g.active={cannon:5};g.passive={lens:5};
  assert.deepEqual(plain(p6.growthBossRoll(false)),{advancedRoll:false});
  assert.deepEqual(plain(p6.growthBossRoll(false)),{advancedRoll:false});
  assert.equal(p6.validate(p6.snapshot()).game.round2Misses,2);
  assert.deepEqual(plain(p6.growthBossRoll(false)),{advancedRoll:true,round2Pity:true});
  assert.equal(g.round2Misses,0);
  p6.growthBossRoll(false);
  assert.deepEqual(plain(p6.growthBossRoll(true)),{advancedRoll:true});
  assert.equal(g.round2Misses,0);
  g.active={cannon:5,shield:5,drone:5};g.passive={lens:5,armor:5,lock:5};
  g.evolved={cannon:"piercebeam",shield:"reactiveaegis"};
  g.round2Misses=2;
  assert.deepEqual(plain(p6.growthBossRoll(false)),{advancedRoll:false});
  checks.pityOnlyOnThirdEligibleMissNoFusionOverride = true;

  const invalid = p6.snapshot();
  invalid.game.rules.round2Growth = "bogus";
  assert.throws(()=>p6.validate(invalid));
  invalid.game.rules.round2Growth = "P6";
  invalid.game.round2Misses = 3;
  assert.throws(()=>p6.validate(invalid));
  invalid.game.round2Misses = 2;
  invalid.game.rules.recipeOffersVersion = 1;
  assert.throws(()=>p6.validate(invalid));
  checks.malformedOrMixedRuleMarkersRejected = true;

  const p7 = await boot("P7");
  const lowFirepower = { active:{ cannon:2,shield:2 }, passive:{ armor:1 }, focus:"shield" };
  const controlPilot = configure(q,lowFirepower);
  const example = configure(p7,structuredClone(lowFirepower));
  assert.equal(example.rules.round2Growth,"P7");
  let defensiveControlCard = false;
  let legalUnflaggedUtility = false;
  for (let i=0; i<12; i++) {
    defensiveControlCard ||= controlPilot.presented.some(o=>o.recipeRecommended && o.id==="shield");
    legalUnflaggedUtility ||= example.presented.some(o=>o.id==="shield" && !o.recipeRecommended);
    assert(example.presented.every(o=>!o.recipeRecommended || o.kind==="active" && o.id==="cannon"));
    assertLegal(p7,example);
    q.refreshUpgrades();
    p7.refreshUpgrades();
  }
  assert(defensiveControlCard && legalUnflaggedUtility);
  const established={active:{cannon:2,drone:3,shield:1},passive:{lock:1},focus:"drone"};
  assert.deepEqual(plain(configure(p7,structuredClone(established)).presented),plain(configure(q,established).presented));
  const repair=configure(p7,{...structuredClone(lowFirepower),hp:32});
  assert.equal(repair.presented[0].id,"repair");
  const resumed=configure(p7,structuredClone(lowFirepower));
  resumed.rules.round2Growth="P3";
  configure(q,structuredClone(lowFirepower));
  p7.refreshUpgrades();q.refreshUpgrades();
  // The first option generation already used the P7 rule; use a loaded P3 rule
  // before any selections to compare subsequent deterministic offers.
  const persistedP3=plain(q.snapshot());
  assert.equal(p7.validate(persistedP3).game.rules.round2Growth,"P3");
  assert.deepEqual(plain(resumed.presented),plain(q.state().presented));
  checks.pilotP7LowFirepowerFilter = { defensiveControlCard,legalUnflaggedUtility,stableNormalFirepower:true,preservedRepair:true,preservedP3Rule:true };

  const rng = await boot("P0",true);
  rng.startModel(413);
  const prior = rng.snapshot().seed;
  rng.level();
  const control = rng.state().presented.map(o=>o.id);
  rng.startModel(413);
  rng.modelParticle(0,0,"#f00",1);
  const after = rng.snapshot().seed;
  const expected = Array.from({length:4}).reduce(seed=>(Math.imul(seed,1664525)+1013904223)>>>0,prior);
  assert.equal(after,expected);
  rng.level();
  const changed=rng.state().presented.map(o=>o.id);
  assert.notDeepEqual(changed,control);
  checks.visualParticleSharesGameplayRNG={seed:413,prior,after,control:[...control],changed:[...changed],calls:4};
  fs.writeFileSync(output,JSON.stringify(checks,null,2)+"\n");
  console.log(Object.keys(checks).length+" growth fixture checks passed");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
