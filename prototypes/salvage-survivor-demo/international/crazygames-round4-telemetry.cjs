/* Test-only instrumentation. No RNG calls or game/save state additions. */
const { swap } = require("./crazygames-round3-rules.cjs");

function instrument(source) {
  source = swap(source, "  function damageShip(amount) {", `  const r4Audit = new WeakMap();
  const r4Provenance = new WeakMap();
  function r4Log(kind, fields) {
    if (!r4Audit.has(g)) r4Audit.set(g, []);
    r4Audit.get(g).push({kind, time:g.time, ...fields});
  }
  function r4Owner(entity) {
    return {actor:entity.t, id:entity.id, profile:entity.bossProfile || entity.eliteProfile || null};
  }
  function r4Attack(kind, object) {
    const detail = r4Provenance.get(object);
    const actor = detail?.actor;
    const source = kind === "collision" || kind === "mine" ? kind
      : actor === "boss" ? "boss" : actor === "elite" ? "elite"
      : kind === "projectile" ? "ordinaryProjectile" : "otherHazard";
    return {source, mechanism:kind === "projectile" ? object?.kind || "projectile" : kind, ...detail};
  }
  function damageShip(amount, context) {`);
  source = swap(source, "      g.metrics.shieldsBlocked++;", `      g.metrics.shieldsBlocked++;
      r4Log("block",{...context, incoming:amount, hp:g.p.hp, max:g.p.maxhp});`);
  source = swap(source, "    g.p.hp = Math.max(0, g.p.hp - damage);", `    const hpBefore = g.p.hp;
    g.p.hp = Math.max(0, g.p.hp - damage);
    r4Log("hit",{...context, incoming:amount, damage, lost:hpBefore-g.p.hp, hp:g.p.hp, max:g.p.maxhp, fatal:g.p.hp===0});`);
  source = swap(source, "  function enemyFire(enemy) {", `  function enemyFire(enemy) {
    const start = g.enemyShots.length, areas = g.hazards.length;
    r4EnemyFire(enemy);
    const owner = r4Owner(enemy);
    for (let j=start;j<g.enemyShots.length;j++) r4Provenance.set(g.enemyShots[j],owner);
    for (let j=areas;j<g.hazards.length;j++) r4Provenance.set(g.hazards[j],owner);
  }
  function r4EnemyFire(enemy) {`);
  source = swap(source, '          g.metrics.shots["hostile-boss-echo"] =', '          g.metrics.shots["hostile-boss-echo"] =');
  const echo = '              radius: 4,\n            });\n          }\n          g.metrics.shots["hostile-boss-echo"]';
  source = swap(source, echo, '              radius: 4,\n            });\n            r4Provenance.set(g.enemyShots.at(-1),r4Owner(enemy));\n          }\n          g.metrics.shots["hostile-boss-echo"]');
  source = swap(source, '        damageShip(shot.damage || 8);','        damageShip(shot.damage || 8,r4Attack("projectile",shot));');
  const origins = ['{ x: shot.destinationX, y: shot.destinationY }','{ x: shot.x, y: shot.y }'];
  for (const origin of origins)
    source = swap(source, 'siegeDetonations.push(' + origin + ');',
      'siegeDetonations.push({ ...' + origin + ', r4Owner:r4Provenance.get(shot) });');
  source = swap(source, '      if (dist(origin, g.p) < 32) damageShip(9);',
    '      if (origin.r4Owner) r4Provenance.set(origin,origin.r4Owner);\n      if (dist(origin, g.p) < 32) damageShip(9,r4Attack("siegeExplosion",origin));');
  source = swap(source, '      for (let index = 0; index < 6; index++)\n        hostileShot(origin, (index * T) / 6, 105, {',
    '      for (let index = 0; index < 6; index++) {\n        const priorCount = g.enemyShots.length;\n        hostileShot(origin, (index * T) / 6, 105, {');
  source = swap(source, '          damage: 8,\n        });\n    }\n    for (const pickup',
    '          damage: 8,\n        });\n        if (origin.r4Owner && g.enemyShots.length>priorCount) r4Provenance.set(g.enemyShots.at(-1),origin.r4Owner);\n      }\n    }\n    for (const pickup');
  if (source.split("damageShip(hazard.damage);").length !== 5) throw Error("Hazard call site drift");
  source = source.replaceAll("damageShip(hazard.damage);",'damageShip(hazard.damage,r4Attack(hazard.kind,hazard));');
  source = swap(source, '                : 6,\n        );\n        enemy.x -=','                : 6,\n          {...r4Attack("collision",enemy),...r4Owner(enemy)},\n        );\n        enemy.x -=');
  source = swap(source, '      g.metrics.repaired = (g.metrics.repaired || 0) + restored;',
    '      g.metrics.repaired = (g.metrics.repaired || 0) + restored;');
  // Passive repair is continuous. Record the exact amount per frame in a per-minute accumulator.
  source = swap(source, '  const r4Provenance = new WeakMap();','  const r4Provenance = new WeakMap();\n  const r4Regeneration = new WeakMap();');
  source = swap(source, '      g.repairShown += restored;', `      const minutes = r4Regeneration.get(g) || {};
      const minute = Math.floor(g.time/60);
      minutes[minute] = (minutes[minute] || 0) + restored;
      r4Regeneration.set(g,minutes);
      g.repairShown += restored;`);
  source = swap(source, '          g.p.hp += restored;\n          if (recoveryCombat())', '          g.p.hp += restored;\n          r4Log("heal",{source:"pickup",amount:restored,hp:g.p.hp,max:g.p.maxhp});\n          if (recoveryCombat())');
  source = swap(source, '      g.p.maxhp += increase;\n        g.p.hp += increase;', '      g.p.maxhp += increase;\n        g.p.hp += increase;\n        r4Log("capacity",{amount:increase});');
  source = swap(source, '    if (option.kind === "cache") {\n      for (const grant of option.grants)',
    '    if (repaired > 0) r4Log("heal",{source:"card",amount:Math.min(repaired,g.p.maxhp-g.p.hp)});\n    if (option.kind === "cache") {\n      for (const grant of option.grants)');
  return swap(source,'      start: reset,','      lateAudit:()=>({events:r4Audit.get(g)||[], regeneration:r4Regeneration.get(g)||{}}),\n      start: reset,');
}

module.exports = { instrument };
