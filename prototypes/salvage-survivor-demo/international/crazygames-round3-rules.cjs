/* Versioned experiments built from the exact C3A review runtime. */
const assert = require("node:assert/strict");

const split = ["rng"];
const guarded = [...split, "guard"];
const focused = [...guarded, "target"];
const paired = [...focused, "pair"];
const combined = [...paired, "second", "fusion", "recovery"];
const earned = [...combined, "earned"];
const arms = {
  legacy: [],
  rng: split,
  p7: guarded,
  focus: focused,
  pair: paired,
  second: [...paired, "second"],
  fusion: [...paired, "fusion"],
  recovery: [...paired, "recovery"],
  combined,
  earned,
  routebalance: [...earned, "routebalance"],
};

function swap(source, before, after) {
  assert.equal(source.split(before).length, 2, "Round 3 runtime anchor: " + before.slice(0, 110));
  return source.replace(before, () => after);
}

const helpers = `  const round3Arms = ${JSON.stringify(arms)};
  function round3(feature, game = g) {
    return round3Arms[runRules(game).round3Growth]?.includes(feature) === true;
  }
  function round3Starter(weapon) {
    return runRules().round3Starter === 1 && g.launchWeapon === weapon &&
      g.active[weapon] > 0 && !g.evolved[weapon] && g.level < 4 && g.time < 60;
  }
  function decorativeRange(minimum, maximum) {
    if (!round3("rng")) return rr(minimum, maximum);
    g.visualSeed = (Math.imul(g.visualSeed, 1664525) + 1013904223) >>> 0;
    return minimum + (maximum - minimum) * (g.visualSeed / 4294967296);
  }
  function round3Route(game = g) {
    const focus = game.round2Focus || game.buildFocus;
    return FUSION.find(([a, b, id]) => !game.fused[id] && (a === focus || b === focus));
  }
  function round3PairedOffer(candidates, game = g) {
    if (!round3("pair", game) || !game.round2Focus) return null;
    const route = round3Route(game);
    if (!route) return null;
    const arms = route.slice(0, 2);
    const useful = arms.filter(id => growthFirearms.includes(id));
    for (const id of useful) {
      if (!game.active[id]) {
        const acquire = candidates.find(option => option.kind === "active" && option.id === id);
        if (acquire) return acquire;
      }
    }
    const partners = arms.flatMap(id => {
      if (game.evolved[id] || !game.active[id]) return [];
      const [, passive] = EVO.find(([weapon]) => weapon === id);
      const rank = game.active[id], support = game.passive[passive] || 0;
      return candidates.flatMap(option => {
        if (option.id === id && option.kind === "active")
          return [{option, score: rank < 3 && growthFirearms.includes(id) ? 30 - rank : 10 + rank + support}];
        if (option.id === passive && option.kind === "passive" && rank >= 3)
          return [{option, score: 10 + rank + support + (support < rank ? 1 : 0)}];
        return [];
      });
    });
    return partners.sort((a, b) => b.score - a.score)[0]?.option || null;
  }
  function round3SecondReady(game = g) {
    if (!round3("second", game)) return null;
    for (const [a, b, fusion] of FUSION) {
      if (game.fused[fusion] || Boolean(game.evolved[a]) === Boolean(game.evolved[b])) continue;
      const missing = game.evolved[a] ? b : a;
      const [, support, result] = EVO.find(([weapon]) => weapon === missing);
      if (game.active[missing] === activeMaximum(game) && game.passive[support] === passiveMaximum(game))
        return result;
    }
    return null;
  }
  function round3EvoReady(game = g, earnedLevel = false) {
    if (!round3("earned", game)) return null;
    if (earnedLevel && !game.bossRewards.ids.length) return null;
    const route = round3Route(game);
    const ready = EVO.filter(([weapon, support]) => !game.evolved[weapon] &&
      game.active[weapon] === activeMaximum(game) && game.passive[support] === passiveMaximum(game));
    const target = ready.find(([weapon]) => route?.slice(0, 2).includes(weapon));
    return (target || ready[0])?.[2] || null;
  }
  function round3FusionReady(game = g, earnedLevel = false) {
    if (!round3("fusion", game)) return null;
    const active = FUSION.filter(([a, b, id]) => game.evolved[a] && game.evolved[b] && !game.fused[id]);
    const focused = round3Route(game);
    const route = active.includes(focused) ? focused : active[0];
    if (!route) return null;
    if (earnedLevel) {
      if (!game.bossRewards.ids.length) return null;
      const [a, b] = route;
      const secondAt = game.metrics.events.findLast(event => event.kind === "evo" &&
        (event.id === game.evolved[a] || event.id === game.evolved[b]))?.time;
      if (secondAt === undefined || game.time < secondAt + 20) return null;
    }
    return route[2];
  }
  function round3Recovery() {
    return round3("recovery") && g.time >= 28 && g.time < 420 &&
      !Object.keys(g.fused).length && g.kills * 60 < g.time * 65 &&
      g.level <= 5 + Math.floor(g.time / 32);
  }
`;

function reviseGame(game, { arm = "combined", starter = true, leanSave = false } = {}) {
  assert(Object.hasOwn(arms, arm), "Unknown round 3 experimental arm");
  game = swap(game, "  function particle(x, y, color, n = 5, power = 90) {", helpers +
    "  function particle(x, y, color, n = 5, power = 90) {");
  game = swap(game, "      const a = rr(0, T),\n        v = rr(power * 0.25, power);",
    "      const a = decorativeRange(0, T),\n        v = decorativeRange(power * 0.25, power);");
  game = swap(game, "        t: rr(0.2, 0.65),", "        t: decorativeRange(0.2, 0.65),");
  game = swap(game, "        size: rr(1, 4),", "        size: decorativeRange(1, 4),");
  game = swap(game, "        x: enemy.x + rr(-6, 6),", "        x: enemy.x + decorativeRange(-6, 6),");
  game = swap(game, '        round2Growth: "P3",', `        round2Growth: "P3",
        round3Growth: ${JSON.stringify(arm)},${starter ? "\n        round3Starter: 1," : ""}`);
  game = swap(game, "    Object.assign(g, {\n      persisted: false,",
    "    if (round3(\"rng\")) g.visualSeed = (seed ^ 0x9e3779b9) >>> 0;\n    Object.assign(g, {\n      persisted: false,");
  game = swap(game, '    return arm === "P2" ? null : round2Recipe(ordinary, candidates);',
    `    if (arm === "P2") return null;
    const underarmed = round3("guard") && !Object.keys(g.fused).length &&
      growthFirearms.filter(id => g.active[id]).length < 2;
    const legal = underarmed
      ? candidates.filter(option => option.kind === "active" && growthFirearms.includes(option.id))
      : candidates;
    return round3PairedOffer(legal) || round2Recipe(ordinary, legal);`);
  game = swap(game, '    return runRules().round2Growth === "P4" && g.mode === "upgrade" &&',
    '    return (runRules().round2Growth === "P4" || round3("target")) && g.mode === "upgrade" &&');
  game = swap(game, '    if (runRules().round2Growth === "P4") {',
    '    if (runRules().round2Growth === "P4" || round3("target")) {');
  game = swap(game, '        (rules.round2Growth !== "P4" || !FUSION.some(([a]) => a === game.round2Focus))) ||',
    `        ((rules.round2Growth !== "P4" && !round3("target", game)) ||
          !FUSION.some(([a]) => a === game.round2Focus))) ||
      (rules.round3Growth !== undefined &&
        (!Object.hasOwn(round3Arms, rules.round3Growth) || rules.round2Growth !== "P3")) ||
      (rules.round3Starter !== undefined && (rules.round3Starter !== 1 || !rules.round3Growth)) ||
      (round3("rng", game) &&
        (!Number.isSafeInteger(game.visualSeed) || game.visualSeed < 0 || game.visualSeed > 4294967295)) ||`);
  game = swap(game, '    if (runRules().round2Growth !== "P6") return { advancedRoll: randomRoll };',
    `    if (round3SecondReady() || round3EvoReady() || round3FusionReady()) return { advancedRoll: true };
    if (runRules().round2Growth !== "P6") return { advancedRoll: randomRoll };`);
  game = swap(game, "    for (const [id, passive, evolution] of EVO) {\n      if (\n        advancedAllowed &&",
    "    const levelEvolution = !game.upgradeSource ? round3EvoReady(game, true) : null;\n" +
    "    for (const [id, passive, evolution] of EVO) {\n      if (\n        (advancedAllowed || levelEvolution === evolution) &&");
  game = swap(game, "    for (const [a, b, id] of FUSION) {\n      if (id === \"ionbastion\"",
    "    const levelFusion = !game.upgradeSource ? round3FusionReady(game, true) : null;\n" +
    "    for (const [a, b, id] of FUSION) {\n      if (id === \"ionbastion\"");
  game = swap(game, "      if (\n        advancedAllowed &&\n        game.active[a] === activeMaximum(game)",
    "      if (\n        (advancedAllowed || levelFusion === id) &&\n        game.active[a] === activeMaximum(game)");
  game = swap(game, `    const picks = newProgression()
      ? advanced.length
        ? [advanced[Math.floor(rand() * advanced.length)]]
        : []
      : advanced.slice(0, 2);`, `    let picks;
    if (newProgression() && advanced.length) {
      const rolled = advanced[Math.floor(rand() * advanced.length)];
      const preferred = round3FusionReady(g, !g.upgradeSource) || round3SecondReady() ||
        round3EvoReady(g, !g.upgradeSource);
      picks = [advanced.find(option => option.id === preferred) || rolled];
    } else {
      picks = newProgression() ? [] : advanced.slice(0, 2);
    }`);
  game = swap(game, '      if (pickup.type === "xp" && onboardingRun() && g.time < B.onboarding.recall.until) {\n        const recall = B.onboarding.recall;\n        const delay = g.time < recall.earlyUntil ? recall.earlyAfter : recall.lateAfter;',
    `      const recoveryRecall = pickup.type === "xp" && round3Recovery();
      if (pickup.type === "xp" && onboardingRun() && (g.time < B.onboarding.recall.until || recoveryRecall)) {
        const recall = B.onboarding.recall;
        const delay = g.time < recall.earlyUntil ? recall.earlyAfter : recoveryRecall ? 3 : recall.lateAfter;`);
  game = swap(game, '  function prismArray(dt, fused) {\n    const evolved = !!g.evolved.prism;',
    `  function prismArray(dt, fused) {
    const evolved = !!g.evolved.prism;
    const starter = round3Starter("prism");`);
  game = swap(game, '      cooldown("prism", fused ? 1.2 : evolved ? 1.45 : 1.9),',
    '      cooldown("prism", fused ? 1.2 : evolved ? 1.45 : starter ? 0.85 : 1.9),');
  game = swap(game, 'enemy.hp > 0 && dist(enemy, g.p) < 390)', 'enemy.hp > 0 && dist(enemy, g.p) < (starter ? 460 : 390))');
  game = swap(game, '        cooldown("arc", evolved ? 0.8 : 1.42 - (level - 1) * 0.16),',
    '        cooldown("arc", evolved ? 0.8 : round3Starter("arc") ? 0.88 : 1.42 - (level - 1) * 0.16),');
  game = swap(game, '            (evolved ? 340 : 240) + capacitor * 18,',
    '            (evolved ? 340 : round3Starter("arc") ? 370 : 240) + capacitor * 18,');
  game = swap(game, "    if (g.active.blade || g.fused.blastwheel) {\n      const level", `    if (round3Starter("blade")) {
      const target = closest(player.x, player.y, 390);
      if (target && dist(player, target) > bladeRadius() + target.radius + 11) {
        clock("bladeStarter", dt, 0.94, () => {
          const heading = angle(player, target);
          const reach = bladeRadius();
          fireBullet(player.x + Math.cos(heading) * reach, player.y + Math.sin(heading) * reach,
            target, "shard", 22, 480, { source: "blade" });
          playSound("blade", { strength: 0.65 });
        });
      }
    }
    if (g.active.blade || g.fused.blastwheel) {
      const level`);
  game = swap(game, 'cooldown("prism", fused ? 1.2 : evolved ? 1.45 : starter ? 0.85 : 1.9)',
    'cooldown("prism", fused ? (round3("routebalance") ? .96 : 1.2) : evolved ? 1.45 : starter ? 0.85 : 1.9)');
  game = swap(game, '          ["boss", "elite"].includes(enemy.t) ? 0.08 : 0.35,',
    '          ["boss", "elite"].includes(enemy.t) ? 0.08 : well.fused && round3("routebalance") ? .58 : .35,');
  game = swap(game, '              blast(x, y, 44, 24, "#f4c57a", "blastwheel");',
    '              blast(x, y, round3("routebalance") ? 59 : 44, 24, "#f4c57a", "blastwheel");');
  game = swap(game, '            g.fused.thunderhive ? 230 : 145,\n            enemy,',
    '            g.fused.thunderhive ? (round3("routebalance") ? 275 : 230) : 145,\n            enemy,');
  game = swap(game, '    delete g.rules.onboardingVersion;', '    delete g.rules.onboardingVersion;\n' +
    '    delete g.rules.round3Growth;\n    delete g.rules.round3Starter;\n    delete g.visualSeed;');
  game = swap(game, '      snapshot: captureSnapshot,', '      snapshot: captureSnapshot,\n      round3Particle: particle,\n      round3Decoration: decorativeRange,');
  if (leanSave) {
    game = swap(game, '    const game = structuredClone(g);\n    game.pickups = game.pickups.filter((pickup) => pickup.t > 0);',
      `    const game = structuredClone({
      ...g, pickups: g.pickups.filter(pickup => pickup.t > 0),
      particles: [], texts: [], arcs: [], rings: [], beams: [], bursts: [],
    });`);
    game = swap(game, `    for (const field of [
      "particles",
      "texts",
      "arcs",
      "rings",
      "beams",
      "bursts",
    ])
      game[field] = [];
    return { schema: 1, seed, game };`, "    return { schema: 1, seed, game };");
  }
  return game;
}

module.exports = { arms, reviseGame, swap };
