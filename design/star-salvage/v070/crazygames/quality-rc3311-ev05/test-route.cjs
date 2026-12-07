/* Fresh-browser runs, with native update substeps and production keyboard/card controls. */
const assert = require("node:assert/strict");
const { writeFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const core = "../../../../../prototypes/salvage-survivor-demo";
const { inputDirections, steer } = require(core + "/tests/capture-v065.cjs");
const { choose, pressure, routeScore, routes } = require(core + "/international/crazygames-round2-growth-probe.cjs");
const { aware, defense, select } = require(core + "/international/crazygames-round4-strategies.cjs");
const route = routes.find(row => row.id === "blastwheel");
const weapons = ["cannon","drone","arc","missile","blade","prism","gravity"];
const affinity = Object.fromEntries(routes.flatMap(row => row.actives.map((id,i) => [row.passives[i],id])));
const pilot = [choose,pressure,routeScore,steer,aware,defense,select].map(fn => fn.toString()).join("\n");
const [url, output] = process.argv.slice(2);
const seeds = (process.env.EV05_SEEDS || "413,601,1173,2927").split(",").map(Number);
const bladeFirst = process.env.EV05_BLADE_FIRST==="1";

async function run(browser, seed) {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(seed => {
      const fill = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = array => {
        if (array instanceof Uint32Array && array.length === 1) {
          array[0] = seed;
          return array;
        }
        return fill(array);
      };
    }, seed);
    await page.route("**/src/game.js", async request => {
      const response = await request.fetch();
      const source = await response.text();
      const body = source.replace("  if (QA)\n    window.SurvivorQA", "  if (true)\n    window.SurvivorQA")
        .replace('if (g && g.mode === "play") update(dt);', 'if (g && g.mode === "play" && !window.evHold) update(dt);');
      assert(body !== source && body.includes("!window.evHold"));
      await request.fulfill({response,body});
    });
    await page.goto(url, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => SurvivorDemo.ready());
    const runs = await page.evaluate(() => {
      window.evHold = true;
      return SurvivorDemo.profile().runs;
    });
    assert.equal(runs, 0);
    await page.locator("#startBtn").click();
    await page.waitForFunction(() => SurvivorDemo.state()?.mode === "play" && !SurvivorDemo.saving());
    await page.evaluate(({route,weapons,affinity,pilot,inputDirections,bladeFirst}) => {
      const g = SurvivorQA.state();
      const policy = new Function("weapons", "affinity", pilot + "\nreturn {move:aware,card:select}")(weapons,affinity);
      let direction = -1;
      let keys = [];
      let nextAt = 0;
      const decisions = [];
      let pending;
      const view = () => ({
        time:g.time, mode:g.mode, hp:g.p.hp, maxhp:g.p.maxhp, level:g.level, kills:g.kills,
        enemies:g.enemy.length, within125:g.enemy.filter(e=>Math.hypot(e.x-g.p.x,e.y-g.p.y)<125).length,
        active:{...g.active}, passive:{...g.passive}, evolved:{...g.evolved},
        fused:{...g.fused}, phase:g.r5.phase, threat:g.r5.tier, endless:{...g.r5.upgrades},
      });
      function advance() {
        if (pending && !SurvivorDemo.saving()) {
          pending.after = view();
          pending = null;
        }
        if (g.mode === "upgrade") {
          if (SurvivorDemo.saving()) return "wait";
          const focus = document.querySelector("[data-growth-route]");
          if (g.level >= 3 && !g.round2Focus && focus && [...focus.options].some(row=>row.value==="blade")) {
            focus.value = "blade";
            focus.dispatchEvent(new Event("change",{bubbles:true}));
            return "focus";
          }
          const cards = [...document.querySelectorAll("#upgradeList [data-pick]")];
          if (!cards.length) return "wait";
          const preferred = g.presented.findIndex(row=>row.id==="spiralsaw" || row.id==="blastwheel");
          const bladeCard = bladeFirst && !g.evolved.blade && !g.fused.blastwheel && g.p.hp/g.p.maxhp>.55
            ? g.presented.findIndex(row=>row.id==="blade" || (row.id==="magnet" && g.active.blade)
              || row.grants?.some(grant=>grant.id==="blade" || grant.id==="magnet")) : -1;
          const index = preferred>=0 ? preferred : bladeCard>=0 ? bladeCard : policy.card("dynamic",g,"mixed",()=>0,route);
          if (!cards[index] || cards[index].disabled) return "wait";
          pending = {...view(), reward:g.upgradeSource?.kind??"level", offered:g.presented.map(x=>x.id),
            chosen:g.presented[index].id, cardKind:g.presented[index].kind, grants:g.presented[index].grants};
          decisions.push(pending);
          cards[index].click();
          return "pick";
        }
        if (g.mode === "r5Gate") {
          if (SurvivorDemo.saving() || document.querySelector("#r5Continue").disabled) return "wait";
          document.querySelector("#r5Continue").click();
          return "gate";
        }
        if (g.mode !== "play") return g.mode;
        if (g.time >= nextAt) {
          direction = policy.move(g,direction,true,{width:1280,height:720,hudTop:105});
          const next = inputDirections[direction] || [];
          for (const key of keys.filter(key=>!next.includes(key))) window.dispatchEvent(new KeyboardEvent("keyup",{key}));
          for (const key of next) window.dispatchEvent(new KeyboardEvent("keydown",{key}));
          keys = next;
          nextAt = g.time+.35;
        }
        SurvivorQA.step(.35);
        return "step";
      }
      window.routeProbe = {view, advance, decisions};
    },{route,weapons,affinity,pilot,inputDirections,bladeFirst});
    const initial = await page.evaluate(() => routeProbe.view());
    assert.deepEqual(initial.active,{cannon:1});
    assert.deepEqual(initial.passive,{});
    const observations = [];
    let next = 0;
    let status;
    for (let batch = 0; batch < 2500; batch++) {
      status = await page.evaluate(() => {
        for (let i=0;i<36;i++) {
          const result = routeProbe.advance();
          if (result!=="step") return result;
          if (routeProbe.view().time>=1300) return "limit";
        }
        return "step";
      });
      const row = await page.evaluate(() => routeProbe.view());
      if (row.time>=next || status==="results" || status==="gate" || status==="limit") {
        observations.push(row);
        next = Math.floor(row.time/60+1)*60;
      }
      if (status==="results" || status==="limit") break;
      if (status==="wait") await new Promise(resolve=>setTimeout(resolve,25));
    }
    if (status==="results") await page.waitForFunction(() => !SurvivorDemo.saving());
    const final = await page.evaluate(() => {
      const g=SurvivorDemo.state();
      return {state:routeProbe.view(),decisions:routeProbe.decisions,
        milestones:g.metrics.events.filter(row=>["evo","fusion","bossDefeated"].includes(row.kind)),
        damage:g.metrics.damage, receipt:SurvivorDemo.store()?.lastResult?.reason};
    });
    assert(["results","limit"].includes(status), JSON.stringify(final.state));
    assert.deepEqual(errors,[]);
    console.log(seed,status,final.state.time,final.state.evolved,final.state.fused);
    return {seed,initial,status,observations,final};
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const report={url,bladeFirst,browser:browser.version(), method:"Fresh storage and default start, fixed seed, keyboard pilot and production rewards. Native engine substeps advance the clock faster than wall time. No equipment, position, health, XP or time injection.",calibration:"Route-directed growth with dynamic defense. EV05 and Blast Wheel are taken when legally offered. No general acquisition-rate inference.", runs:[]};
    for (const seed of seeds) {
      report.runs.push(await run(browser,seed));
      await writeFile(path.resolve(output),JSON.stringify(report,null,2)+"\n");
    }
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
