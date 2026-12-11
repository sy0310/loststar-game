/* A separate wave layout for new CrazyGames runs. The original wave timer owns spawn budgets. */
const assert = require("node:assert/strict");

function replace(source, anchor, replacement) {
  assert.equal(source.split(anchor).length, 2, "Expected one wave anchor: " + anchor.slice(0, 100));
  return source.replace(anchor, () => replacement);
}

const formationRuntime = `  const openingFormations = ["surround", "scatter", "column", "pincer", "surround", "fan"];
  const regularFormations = ["scatter", "charge", "pincer", "fan", "surround", "column", "scatter", "pincer"];

  function formationForWave(opening) {
    if (runRules().waveFormationsVersion !== 1) return null;
    const elapsed = opening ? g.time : g.time - B.onboarding.opening.until;
    const pattern = opening ? openingFormations : regularFormations;
    const phase = Math.max(0, Math.floor(elapsed / (opening ? 3 : 5)));
    const step = Math.floor(elapsed / (opening ? B.onboarding.opening.interval : 0.65));
    const kind = pattern[phase % pattern.length];
    return {
      kind: kind === "charge" && g.time < 60 ? "fan" : kind,
      // Successive phases point at different flanks without consuming combat random draws.
      bearing: phase * 2.39996323,
      step,
    };
  }

  function placeFormationEnemy(enemy, { plan, index, count }, halfWidth, halfHeight) {
    const { kind, step } = plan;
    let heading = plan.bearing;
    let depth = 0;
    switch (kind) {
      case "surround":
        heading += step % 2 * T / 4 + index * T / count;
        break;
      case "scatter":
        heading += step * 0.61 + (index + (index % 2 ? 0.23 : -0.18)) * T / count;
        depth = (index % 3 - 1) * 12;
        break;
      case "pincer":
        heading += index % 2 * Math.PI + (Math.floor(index / 2) - 0.25) * 0.20;
        depth = Math.floor(index / 2) * 14;
        break;
      case "column":
        depth = index * enemy.radius * 2;
        break;
      case "fan":
        heading += (index - (count - 1) / 2) * 0.26;
        depth = Math.abs(index - (count - 1) / 2) * 8;
        break;
      case "charge":
        heading += (index % 2 ? -1 : 1) * Math.ceil(index / 2) * 0.23;
        depth = index === 0 ? -16 : 14 + Math.ceil(index / 2) * 12;
        break;
    }
    const dx = Math.cos(heading);
    const dy = Math.sin(heading);
    const edge = Math.min(halfWidth / Math.abs(dx), halfHeight / Math.abs(dy));
    const arrival = cgDesktop() ? clamp((180 - g.time) / 60, 0, 1) : 0;
    const near = Math.hypot(dx * halfWidth, dy * halfHeight);
    const reach = edge + (Math.min(near, edge) - edge) * arrival + depth;
    const centerX = g.camera.x + (g.p.x - g.camera.x) * arrival;
    const centerY = g.camera.y + (g.p.y - g.camera.y) * arrival;
    enemy.x = centerX + dx * reach;
    enemy.y = centerY + dy * reach;
  }

  function spawnEnemy(`;

function reviseGame(game) {
  game = replace(game, "        onboardingVersion: B.onboarding.version,",
    "        onboardingVersion: B.onboarding.version,\n        waveFormationsVersion: 1,");
  game = replace(game, "  function spawnEnemy(", formationRuntime);
  game = replace(game, "      type = pool[Math.floor(rand() * pool.length)];",
    `      type = pool[Math.floor(rand() * pool.length)];
      const entry = stream?.formation;
      if (entry?.plan.kind === "charge" && entry.index === 0 && pool.includes("lancer") &&
          !g.enemy.some(enemy => enemy.t === "lancer" && enemy.hp > 0)) type = "lancer";`);
  game = replace(game, "    if (stream) {\n      const offset = stream.index",
    "    if (stream?.side !== undefined) {\n      const offset = stream.index");
  game = replace(game, "    if (showcaseCombat() && [\"boss\", \"elite\"].includes(type)) {",
    `    if (stream?.formation) placeFormationEnemy(enemy, stream.formation, ex, ey);
    if (showcaseCombat() && ["boss", "elite"].includes(type)) {`);
  game = replace(game, `      const side = Math.floor(g.time / opening.streamSeconds) % 4;
      for (let index = 0; index < opening.count; index++) {
        const type = opening.pool[Math.floor(rand() * opening.pool.length)];
        spawnEnemy(type, 1, "hunter", "core", {side, index});
      }`, `      const side = Math.floor(g.time / opening.streamSeconds) % 4;
      const plan = formationForWave(true);
      const placed = Math.min(opening.count, B.maxEnemies - 2 - g.enemy.length);
      for (let index = 0; index < opening.count; index++) {
        const type = opening.pool[Math.floor(rand() * opening.pool.length)];
        const formation = plan ? {plan, index, count: placed} : null;
        spawnEnemy(type, 1, "hunter", "core", {side, index, formation});
      }`);
  game = replace(game, "      for (let index = 0; index < waveSize; index++) spawnEnemy();",
    `      const plan = formationForWave(false);
      const placed = plan ? Math.min(waveSize, B.maxEnemies - 2 - g.enemy.length) : waveSize;
      for (let index = 0; index < placed; index++) {
        if (plan) spawnEnemy(undefined, 1, "hunter", "core", {formation: {plan, index, count: placed}});
        else spawnEnemy();
      }`);
  game = replace(game, `      (rules.onboardingVersion !== undefined &&
        (rules.onboardingVersion !== 1 || rules.combatVersion !== 8)) ||`,
    `      (rules.onboardingVersion !== undefined &&
        (rules.onboardingVersion !== 1 || rules.combatVersion !== 8)) ||
      (rules.waveFormationsVersion !== undefined &&
        (rules.waveFormationsVersion !== 1 || rules.onboardingVersion !== 1)) ||`);
  game = replace(game, "    delete g.rules.onboardingVersion;",
    "    delete g.rules.onboardingVersion;\n    delete g.rules.waveFormationsVersion;");
  return game;
}

module.exports = { reviseGame };
