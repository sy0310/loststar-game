/* The packaged combat loop drives the 14 regular, visitor and elite actor fixtures. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const { enableQa } = require("./crazygames-full-art-test.cjs");

const regular = ["skimmer", "wisp", "ranger", "tank", "lancer", "sentinel", "minelayer", "courier", "watcher"];
const elite = ["hunter", "raider", "warden", "reaver", "hive"];
const actors = [...regular.map(type => ({type, id: type})),
  ...elite.map(profile => ({type: "elite", profile, id: profile}))];

async function run(browser, url, output, side) {
  const context = await browser.newContext({ viewport: { width: 1216, height: 684 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const rows = [];
  try {
    await enableQa(page);
    await page.goto(url);
    await page.waitForFunction(() => SurvivorDemo?.ready());
    for (const actor of actors) {
      const equipped = await page.evaluate(({type, profile, id}) => {
        const q = SurvivorQA;
        const g = q.startModel(673141);
        g.time = 210;
        g.qaLabel = id + " · individual actor";
        g.active = {};
        g.spawnTime = 9999;
        g.encounters.schedule = [];
        g.p.inv = 20;
        const enemy = q.spawn(type, 1, profile || "hunter");
        Object.assign(enemy, {x: 173, y: -46, fire: 0.12});
        const initial = {x: enemy.x, y: enemy.y, speed: enemy.speed, radius: enemy.radius,
          hp: enemy.hp, barrier: enemy.barrier};
        const trace = [];
        for (let i = 0; i < 108 && g.mode === "play"; i++) {
          q.step(1 / 60);
          if (i % 6 === 0) trace.push({
            x: enemy.x, y: enemy.y, warn: enemy.warn, aim: enemy.aim, facing: enemy.facing,
            charge: enemy.charge, shots: g.enemyShots.length, hazards: g.hazards.map(hazard => hazard.kind),
          });
        }
        q.runRender();
        window.round2Roster = {g, enemy};
        return {initial, trace, attacks: Object.fromEntries(Object.entries(g.metrics.shots)
          .filter(([key]) => key.startsWith("hostile-")))};
      }, actor);
      await page.screenshot({path: path.join(output, side + "-" + actor.id + "-attack.png")});
      const impact = await page.evaluate(() => {
        const {g, enemy} = round2Roster, q = SurvivorQA;
        // Restore one clear line for the actual cannon; the enemy keeps its collision definition.
        g.enemy = [enemy];
        g.p.x = 0; g.p.y = 0;
        Object.assign(enemy, {x: 145, y: 0, speed: 0, charge: 0, fire: 999});
        g.active = {cannon: 1};
        g.attackClock.cannon = 0;
        const start = {hp: enemy.hp, barrier: enemy.barrier || 0};
        for (let i = 0; i < 192 && enemy.hp === start.hp && (enemy.barrier || 0) === start.barrier; i++)
          q.step(1 / 60);
        const hits = {hp: enemy.hp, barrier: enemy.barrier || 0, flash: enemy.flash,
          damage: {...g.metrics.damage}, shots: {...g.metrics.shots}};
        q.runRender();
        return {start, hits};
      });
      await page.screenshot({path: path.join(output, side + "-" + actor.id + "-impact.png")});
      const death = await page.evaluate(() => {
        const {g, enemy} = round2Roster, q = SurvivorQA;
        // Set the end-of-fight HP so the next real projectile demonstrates death in the same fixture.
        if (enemy.hp > 0) {
          enemy.hp = 1;
          enemy.barrier = 0;
          for (let i = 0; i < 166 && enemy.hp > 0; i++) q.step(1 / 60);
        }
        q.runRender();
        return {hp: enemy.hp, kills: g.kills, enemyStillActive: g.enemy.some(e => e.id === enemy.id && e.hp > 0),
          shots: g.metrics.shots.pulse || 0};
      });
      await page.screenshot({path: path.join(output, side + "-" + actor.id + "-death.png")});
      rows.push({id: actor.id, ...equipped, impact, death});
    }
    assert.deepEqual(errors, []);
    return {source: await page.evaluate(() => SurvivorBuild), rows};
  } finally {
    await context.close();
  }
}

async function main() {
  const [before, after, output] = process.argv.slice(2);
  assert(before && after && output, "Usage: <C0 URL> <C1A URL> <new-output>");
  fs.mkdirSync(output);
  const browser = await chromium.launch({channel: "chrome"});
  try {
    const control = await run(browser, before, output, "c0");
    const candidate = await run(browser, after, output, "c1a");
    assert.deepEqual(candidate.rows, control.rows);
    for (const row of candidate.rows) {
      assert(row.impact.hits.hp < row.impact.start.hp || row.impact.hits.barrier < row.impact.start.barrier, row.id + " untouched");
      assert(!row.death.enemyStillActive && row.death.kills === 1 && row.death.shots > 0, row.id + " not killed");
    }
    fs.writeFileSync(path.join(output, "actor-report.json"), JSON.stringify({status:"PASS",
      scope:"Identical browser fixtures; real actor motion, attack clock and cannon damage; death starts from 1 HP if necessary",
      control, candidate}, null, 2) + "\n");
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
