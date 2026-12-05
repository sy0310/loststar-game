/* Isolated combat hypotheses compiled against the pinned RC1 package. */
const assert = require("node:assert/strict");
const { swap } = require("./crazygames-round3-rules.cjs");

const chaseFactor = "Math.max(0, rcChaseClock() - B.assault.lateSpeedAfter) *\n              B.assault.lateSpeedScale";
const ordinary = 'enemy.t !== "elite" && enemy.t !== "boss" && !VISITORS[enemy.t]';

function contactRules(source, arms) {
  assert(arms.every(arm => ["T1", "T2", "T3"].includes(arm)));
  if (arms.includes("T1")) {
    source = swap(source, chaseFactor, `(${chaseFactor} -
              ((r5Open() && ${ordinary}) ? Math.max(0, rcChaseClock() - 1350) * B.assault.lateSpeedScale * .55 : 0))`);
  }
  if (arms.includes("T2")) {
    source = swap(source, "    updateEnemies(dt);", `    if (r5Open() && g.time >= 1350) rc2CrowdSpace(dt);
    updateEnemies(dt);`);
    source = swap(source, "  function updateEnemies(dt) {", `  function rc2CrowdSpace(dt) {
    const nearby = g.enemy.filter(enemy => enemy.hp > 0 && ${ordinary} && enemy.disabled <= 0 &&
      !(enemy.charge > 0) && Math.abs(enemy.x - g.p.x) < 230 && Math.abs(enemy.y - g.p.y) < 230);
    const shifts = nearby.map(() => ({x:0, y:0}));
    for (let i = 0; i < nearby.length; i++) {
      const a = nearby[i];
      for (let j = i + 1; j < nearby.length; j++) {
        const b = nearby[j];
        const dx = b.x - a.x, dy = b.y - a.y, spacing = (a.radius + b.radius) * .66;
        if (dx * dx + dy * dy >= spacing * spacing) continue;
        const distance = Math.hypot(dx, dy);
        const move = Math.min(spacing - distance, 18 * dt);
        const x = distance ? dx / distance * move : move;
        const y = distance ? dy / distance * move : 0;
        shifts[i].x -= x; shifts[i].y -= y;
        shifts[j].x += x; shifts[j].y += y;
      }
    }
    for (let i = 0; i < nearby.length; i++) {
      const move = shifts[i];
      const distance = Math.hypot(move.x,move.y);
      if (!distance) continue;
      const limit = Math.min(1, 23 * dt / distance);
      nearby[i].x += move.x * limit;
      nearby[i].y += move.y * limit;
    }
  }
  function updateEnemies(dt) {`);
  }
  if (arms.includes("T3")) {
    source = swap(source, '        damageShip(\n          enemy.t === "boss"', `        const priorShipDamage = g.metrics.shipDamage;
        damageShip(
          enemy.t === "boss"`);
    source = swap(source, "        enemy.y -= Math.sin(heading) * 14;", `        enemy.y -= Math.sin(heading) * 14;
        if (r5Open() && g.time >= 1350 && ${ordinary} && g.metrics.shipDamage > priorShipDamage) {
          const dx = enemy.x - g.p.x, dy = enemy.y - g.p.y;
          const distance = Math.hypot(dx,dy);
          enemy.x += distance ? 14 * dx / distance : -14 * Math.cos(heading);
          enemy.y += distance ? 14 * dy / distance : -14 * Math.sin(heading);
        }`);
  }
  return source;
}

function measureContact(source) {
  source = swap(source, "  function updateEnemies(dt) {", `  const rc2Contacts = new WeakMap();
  function rc2Touch(enemy) {
    let record = rc2Contacts.get(g);
    if (!record) { record = {byMinute:{}, last:new WeakMap()}; rc2Contacts.set(g,record); }
    const minute = Math.floor(g.time / 60);
    const row = record.byMinute[minute] ||= {attempts:0, episodes:0, immuneAttempts:0, chargeAttempts:0};
    row.attempts++;
    row.immuneAttempts += Number(g.p.inv>0);
    row.chargeAttempts += Number(enemy.charge>0);
    if (g.time - (record.last.get(enemy) ?? -100) > .12) row.episodes++;
    record.last.set(enemy,g.time);
  }
  function updateEnemies(dt) {`);
  return swap(swap(source, '        damageShip(\n          enemy.t === "boss"', '        rc2Touch(enemy);\n        damageShip(\n          enemy.t === "boss"'),
    "      start: reset,", "      rc2Contacts:()=>rc2Contacts.get(g)?.byMinute||{},\n      start: reset,");
}

module.exports = { contactRules, measureContact };
