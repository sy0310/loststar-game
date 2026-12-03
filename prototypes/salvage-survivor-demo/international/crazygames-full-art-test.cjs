#!/usr/bin/env node
/* Actual-browser fixtures. Exported packages keep QA disabled. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const { steer, inputDirections } = require("../tests/capture-v065.cjs");

const [previous, candidate, out, flag] = process.argv.slice(2);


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
    } else if (rank === "maxed") {
      learn(a, 5); learn(b, 5);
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
    g.mode = "pause";
    g.p.inv = 0;
    g.qaLabel = id;
    g.pickups = [
      { type:"xp", x:-44, y:82, value:2, t:25 },
      { type:"scrap", x:0, y:82, value:4, t:25 },
      { type:"heal", x:44, y:82, value:18, t:25 },
    ];
    g.hazards = [{ kind:"mine", stage:"fuse", x:125, y:-95, age:.1, radius:42, duration:6, fuse:.6 }];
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

async function enableQa(page) {
  await page.route("**/src/game.js", async route => {
    const response = await route.fetch();
    const text = await response.text();
    assert.equal(text.split("const QA = false;").length,2);
    await route.fulfill({ response, body:text.replace("const QA = false;", "const QA = true;") });
  });
}

async function endurance(browser, url, realtime = false) {
  const context = await browser.newContext({viewport:{width:1216,height:684}});
  try {
    const page = await context.newPage();
    await enableQa(page);
    await page.goto(url);
    await page.waitForFunction(()=>SurvivorDemo?.ready());
    await page.evaluate(({ steerSource, directions, recipes, realtime }) => {
      const steer = (0,eval)("("+steerSource+")");
      const q=SurvivorQA;
      const g=q.startModel(92,{ hull:3, gun:3, engineering:{version:1,thrusters:6,salvage:6,plating:6} });
      g.active={};
      g.qaLabel = realtime ? "900 s live · legal prebuilt equipment" : "900 s fixed-step · legal prebuilt equipment";
      for (const [a, pa, ea, b, pb, eb, id] of recipes) {
        for (const [weapon, passive, evolved] of [[a,pa,ea],[b,pb,eb]]) {
          for (let i=0;i<5;i++) if (!q.pick(weapon)||!q.pick(passive)) throw Error("Invalid equipment");
          if (!q.reward(true)||!q.pick(evolved)) throw Error("Invalid evolution");
        }
        if (!q.reward(true)||!q.pick(id)) throw Error("Invalid fusion");
      }
      let direction=-1;
      if (realtime) {
        const intervals = [];
        let previous;
        const observe = (now) => {
          if (previous !== undefined) intervals.push(now - previous);
          previous = now;
          if (g.mode !== "results") requestAnimationFrame(observe);
        };
        requestAnimationFrame(observe);
        const timer = setInterval(() => {
          if (g.mode === "results") {
            clearInterval(timer);
            return;
          }
          if (g.mode === "upgrade") {
            const index = Math.max(0, g.presented.findIndex(item => item.id === "repair"));
            if (!q.select(index)) throw Error("Stale automated QA choice");
          }
          direction = steer(g, direction, true);
          g.keys = Object.fromEntries(directions[direction].map(key => [key, true]));
        }, 100);
        window.artReviewRealtime = (summarizeFrames) => {
          const ordered = summarizeFrames ? [...intervals].sort((a, b) => a - b) : [];
          const quantile = (p) => ordered[Math.floor((ordered.length - 1) * p)];
          return {
            time: g.time, mode: g.mode, elapsedMs: performance.now(), hp: g.p.hp, kills: g.kills, level: g.level,
            bossKilled: g.bossKilled, credits: g.credits, ships: g.enemy.length,
            heapBytes: performance.memory?.usedJSHeapSize ?? null, audio: SurvivorAudio.inspect(),
            frames: intervals.length,
            ...(summarizeFrames && { p50: quantile(.5), p95: quantile(.95), p99: quantile(.99), max: ordered.at(-1) }),
          };
        };
        return;
      }
      window.artReviewAdvance=()=>{
        const until=g.time+18;
        const selected=[];
        while (g.time<until && ["play","upgrade"].includes(g.mode)) {
          if (g.mode==="upgrade") {
            const index=Math.max(0,g.presented.findIndex(item=>item.id==="repair"));
            selected.push(g.presented[index].id);
            if (!q.select(index)) throw Error("Stale choice");
          }
          direction=steer(g,direction,true);
          g.keys=Object.fromEntries(directions[direction].map(key=>[key,true]));
          q.step(.25);
        }
        return {time:g.time,mode:g.mode,hp:g.p.hp,kills:g.kills,bossKilled:g.bossKilled,
          credits:g.credits,level:g.level,selected};
      };
    }, {steerSource:steer.toString(), directions:inputDirections, recipes:[routes[3],routes[0],routes[2]], realtime });
    if (realtime) {
      const build = await page.evaluate(() => SurvivorBuild);
      const result = { build, scope: "Real RAF for 900 game seconds, legal prebuilt fusions and refits, actual AI waves, no damage bypass", rows: [] };
      const save = () => fs.writeFileSync(path.join(out, "realtime.json"), JSON.stringify(result, null, 2) + "\n");
      for (const mark of [10, 30, 60, 180, 300, 600, 900]) {
        await page.waitForFunction((seconds) => {
          const g = SurvivorDemo.state();
          return g.time >= seconds || g.mode === "results";
        }, mark, {timeout: 420000, polling: 500});
        const row = await page.evaluate(() => artReviewRealtime(false));
        result.rows.push(row);
        await page.screenshot({ path: path.join(out, "live-" + mark + ".png") });
        save();
        if (row.mode === "results") break;
      }
      result.end = await page.evaluate(() => artReviewRealtime(true));
      result.status = result.end.time === 900 && result.end.mode === "results" && result.end.hp > 0 && result.end.bossKilled
        ? "PASS" : "FAIL";
      save();
      assert.equal(result.status, "PASS");
      return;
    }
    const rows=[];
    for (let index=0;index<55;index++) {
      const row=await page.evaluate(()=>artReviewAdvance());
      rows.push(row);
      if (row.mode==="results" || row.time>=900) break;
    }
    const end=rows.at(-1);
    assert.equal(end.mode,"results");
    assert.equal(end.time,900);
    assert(end.hp>0 && end.bossKilled);
    const result=await page.locator("#resultTitle").textContent();
    const build=await page.evaluate(()=>SurvivorBuild);
    await page.screenshot({ path:path.join(out,"endurance.png") });
    fs.writeFileSync(path.join(out,"endurance.json"),JSON.stringify({
      scope:"Accelerated fixed-step actual package, legal preset three fusions and refits, normal wave schedule, no damage bypass",
      build,rows,end,result
    },null,2)+"\n");
  } finally { await context.close(); }
}

async function run(browser, url, label) {
  const context = await browser.newContext({ viewport:{width:1216,height:684} });
  const page = await context.newPage();
  const result = { label, url, errors:[], replays:[], selections:[], roster:[], stages:[] };
  page.on("pageerror", e=>result.errors.push(e.message));
  page.on("response", r=>{ if (r.status() >= 400) result.errors.push(r.status()+" "+r.url()); });
  await enableQa(page);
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
      const ranks = flag === "--weapons" ? ["basic", "maxed", "evolved"] : ["basic", "evolved"];
      for (const rank of ranks) {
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
    if(label==="full" && flag !== "--weapons") for(const [index,id] of stages.entries()){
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

async function main() {
  assert(previous && candidate && out, "Usage: <A01 URL> <full-art URL> <new-output> [--endurance|--realtime|--weapons]");
  fs.mkdirSync(out);
  const browser=await chromium.launch({ channel:"chrome" });
  try{
    if (flag === "--endurance" || flag === "--realtime") {
      await endurance(browser, candidate, flag === "--realtime");
      return;
    }
    const control=await run(browser,previous,"previous");
    const full=await run(browser,candidate,"full");
    assert.deepEqual(full.replays,control.replays);
    if (flag === "--weapons") assert.deepEqual(full.roster, control.roster);
    fs.writeFileSync(path.join(out,"four-board-checks.json"),JSON.stringify({
      status:"PASS", scope:"Browser rendering and legal QA fixtures, plus fixed-step damage and enemy state parity",control,full
    },null,2)+"\n");
    for(const r of full.replays) console.log("PASS",r.id,r.damage[r.id]);
  }finally{
    await browser.close();
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { routes, loadout, enableQa };
