#!/usr/bin/env node
/* Actual-browser fixtures. Exported packages keep QA disabled. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const [previous, candidate, out] = process.argv.slice(2);
assert(previous && candidate && out, "Usage: <A01 URL> <full-art URL> <new-output>");
fs.mkdirSync(out);

const routes = [
  ["drone","lock","hunterswarm","arc","capacitor","chainstorm","thunderhive"],
  ["missile","cooler","meteorbarrage","blade","magnet","spiralsaw","blastwheel"],
  ["prism","refraction","kaleidoscope","gravity","singularity","collapse","eventhorizon"],
  ["cannon","lens","piercebeam","shield","armor","reactiveaegis","ionbastion"],
];
const regular = ["skimmer","wisp","ranger","tank","lancer","sentinel","minelayer","courier","watcher"];
const elites = ["hunter","raider","warden","reaver","hive"];
const bosses = ["core","weaver","ark","judicator"];
const stages = ["deep_space","salvage_field","ring_station","gravity_zone","storm_corridor"];

async function loadout(page, spec, rank, replay = false) {
  return page.evaluate(({ spec, rank, replay }) => {
    const q = SurvivorQA, g = q.startModel(95163);
    g.spawnTime = 9999;
    g.encounters.schedule = [];
    g.p.inv = 20;
    g.active = {};
    g.qaLabel = spec[6] + " · " + rank;
    const [a, pa, ea, b, pb, eb, id] = spec;
    const check = (ok, message) => { if (!ok) throw Error(message); };
    const learn = (key, level) => {
      for (let i = 0; i < level; i++) check(q.pick(key), "Missing upgrade: " + key);
    };
    const evolve = (weapon, partner, evolution) => {
      learn(weapon, 5);
      learn(partner, 5);
      check(q.reward(true) && q.pick(evolution), "Missing evolution: " + evolution);
    };
    if (rank === "basic") {
      learn(a, 1); learn(b, 1);
    } else {
      evolve(a, pa, ea); evolve(b, pb, eb);
    }
    if (replay) check(q.reward(true) && q.pick(id), "Missing fusion: " + id);
    const types = ["ranger", "tank", "skimmer", "wisp"];
    for (let i = 0; i < 18; i++) {
      const angle = (i + .25) * Math.PI / 9;
      const radius = [62, 86, 116, 150, 183, 212][i % 6];
      q.enemy(types[i % types.length], Math.cos(angle) * radius, Math.sin(angle) * radius, 10000);
    }
    if (rank === "card") check(q.reward(true), "No reward");
    if (!replay) return (g.presented || []).map((option) => option.id);
    if (id === "ionbastion") {
      g.p.inv = 0;
      g.p.shield = 1;
      q.forceDamage(10);
    }
    q.step(4);
    return { id, damage: g.metrics.damage, shots: g.metrics.shots, shields: g.metrics.shieldsBlocked,
      droneCount: q.orbits().drone.length, enemies: g.enemy.map(({ id, x, y, hp }) => [id,x,y,hp]) };
  }, { spec, rank, replay });
}

async function roster(page, kind, profiles, half = false) {
  return page.evaluate(({ kind, profiles, half }) => {
    const q = SurvivorQA, g = q.startModel(8152);
    g.active = {};
    g.spawnTime = 9999;
    g.encounters.schedule = [];
    g.p.inv = 120;
    g.qaLabel = half ? "Boss · phase 2" : kind;
    for (const [i, profile] of profiles.entries()) {
      const cols = kind === "regular" ? 5 : kind === "elite" ? 3 : 2;
      const x = (i % cols - (cols - 1)/2) * (kind === "regular" ? 114 : 245);
      const y = Math.floor(i/cols) * (kind === "regular" ? 155 : 222) - 115;
      q.enemy(kind === "regular" ? profile : kind, x, y, 1100, profile);
    }
    for (const [i,e] of g.enemy.entries()) {
      e.facing = 0;
      if (kind !== "regular") {
        e.fire = 0;
        if (half) e.hp = 500;
      }
      if (kind === "regular" && i % 2) e.facing = .05;
    }
    if (kind !== "regular") q.step(.20);
    q.runRender();
    return { actors: g.enemy.map((e) => ({ type:e.t, elite:e.eliteProfile, boss:e.bossProfile,
      hp:e.hp, warn:e.warn, phase: e.hp < e.maxhp/2 ? 2 : 1 })) };
  }, { kind, profiles, half });
}

async function biome(page, id, index) {
  return page.evaluate(({ id, index }) => {
    const q = SurvivorQA, g = q.startModel(592);
    g.spawnTime = 9999;
    g.encounters.schedule = [];
    g.active = {};
    g.time = index * 180 + 8;
    g.p.inv = 30;
    g.qaLabel = id;
    g.pickups = [
      { type:"xp", x:-44, y:82, value:2, t:25 },
      { type:"scrap", x:0, y:82, value:4, t:25 },
      { type:"heal", x:44, y:82, value:18, t:25 },
    ];
    g.hazards = [{ kind:"mine", stage:"fuse", x:125, y:-95, age:.1, radius:42, ttl:9 }];
    const art = SurvivorArt, draw = art.draw;
    const drawn = new Set();
    art.draw = (ctx, asset, ...args) => { drawn.add(asset); draw(ctx,asset,...args); };
    let anchor;
    try {
      q.runRender();
      const frame = art.catalog[id].frames[0];
      anchor = { x:frame.anchor[0], y:frame.anchor[1], w:frame.width, h:frame.height };
    } finally { art.draw = draw; }
    return { drawn: [...drawn], anchor };
  }, { id, index });
}

async function run(browser, url, label) {
  const context = await browser.newContext({ viewport:{width:1216,height:684} });
  const page = await context.newPage();
  const result = { label, url, errors:[], replays:[], selections:[], roster:[], stages:[] };
  page.on("pageerror", e=>result.errors.push(e.message));
  page.on("response", r=>{ if (r.status() >= 400) result.errors.push(r.status()+" "+r.url()); });
  await page.route("**/src/game.js", async route => {
    const response = await route.fetch();
    const text = await response.text();
    assert.equal(text.split("const QA = false;").length,2);
    await route.fulfill({ response, body:text.replace("const QA = false;", "const QA = true;") });
  });
  const shot = (name) => page.screenshot({ path:path.join(out, label+"-"+name+".png") });
  try {
    await page.goto(url);
    await page.waitForFunction(()=>SurvivorDemo?.ready());
    result.identity = await page.evaluate(()=>SurvivorBuild);
    await page.locator("#startBtn").click();
    await page.waitForFunction(()=>!SurvivorDemo.saving());
    for (const spec of routes) {
      const id=spec[6];
      result.replays.push(await loadout(page,spec,"fused",true));
      assert(result.replays.at(-1).damage[id] > 0, "No real fusion damage: "+id);
      for (const rank of ["basic","evolved"]) {
        await loadout(page,spec,rank);
        await page.waitForTimeout(1250);
        await shot(id+"-"+rank);
      }
      const shown=await loadout(page,spec,"card");
      const idx=shown.indexOf(id);
      assert(idx>=0, "Missing real card: "+id);
      await shot(id+"-card");
      await page.locator("#upgradeList [data-pick]").nth(idx).click();
      await page.waitForFunction((id)=>SurvivorDemo.state()?.fused[id],id);
      if (id==="ionbastion") await page.evaluate(()=>{
        const g=SurvivorQA.state();
        g.p.inv=0; g.p.shield=1;
        SurvivorQA.forceDamage(10);
      });
      await page.waitForFunction((id)=>SurvivorDemo.state()?.metrics.damage[id]>0,id,{timeout:10000});
      await shot(id+"-fused");
      result.selections.push(await page.evaluate((id)=>{
        const g=SurvivorDemo.state();
        return { id, events:g.metrics.events.filter(e=>e.kind==="evo"||e.kind==="fusion"),
          damage:g.metrics.damage[id], shields:g.metrics.shieldsBlocked };
      },id));
    }
    for (const [kind,profiles,half] of [["regular",regular,false],["elite",elites,false],
      ["boss",bosses,false],["boss",bosses,true]]) {
      const data=await roster(page,kind,profiles,half);
      await shot(kind+(half?"-phase-2":""));
      result.roster.push(data);
    }
    if(label==="full") for(const [index,id] of stages.entries()){
      const { drawn, anchor }=await biome(page,id,index);
      assert.equal(anchor.x,anchor.w/2,id+" has an off-center horizontal anchor");
      assert.equal(anchor.y,anchor.h/2,id+" has an off-center vertical anchor");
      for(const required of [id,id+"_debris","xp_crystal","scrap","heal_pickup","mine_marker"]) {
        assert(drawn.includes(required), "Missing draw call: "+required+" in "+id);
      }
      await shot(id);
      result.stages.push({id,drawn});
    }
    assert.deepEqual(result.errors,[]);
  } finally {
    await context.close();
  }
  return result;
}

(async()=>{
  const browser=await chromium.launch({ channel:"chrome" });
  try{
    const control=await run(browser,previous,"previous");
    const full=await run(browser,candidate,"full");
    assert.deepEqual(full.replays,control.replays);
    fs.writeFileSync(path.join(out,"four-board-checks.json"),JSON.stringify({
      status:"PASS", scope:"Browser rendering and legal QA fixtures, plus fixed-step damage and enemy state parity",control,full
    },null,2)+"\n");
    for(const r of full.replays) console.log("PASS",r.id,r.damage[r.id]);
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
