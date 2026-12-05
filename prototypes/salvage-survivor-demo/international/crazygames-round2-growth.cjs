/* Optional CrazyGames growth experiments. The saved rules select behavior per run. */
const assert = require("node:assert/strict");
const p1 = require("./crazygames-progression-layer.cjs");

const arms = ["P2", "P3", "P4", "P5", "P6"];

function swap(source, before, after) {
  assert.equal(source.split(before).length, 2, "Unexpected growth anchor: " + before.slice(0, 80));
  return source.replace(before, () => after);
}

function reviseGame(source, { arm } = {}) {
  assert(arms.includes(arm), "Unknown round-two growth arm: " + arm);
  let game = source.includes("        recipeOffersVersion: 1,") ? source : p1.reviseGame(source);
  game = swap(game, "        recipeOffersVersion: 1,", `        round2Growth: "${arm}",`);
  game = swap(game, '  function rollEliteLoot() {', `  const growthFirearms = ["cannon", "drone", "arc", "prism", "gravity", "missile", "blade"];
  function round2Firepower(candidates, game = g) {
    const weaponCount = growthFirearms.filter(id => game.active[id]).length;
    let best = null;
    let bestScore = -Infinity;
    for (const option of candidates) {
      if (option.kind !== "active" || !growthFirearms.includes(option.id)) continue;
      const rank = game.active[option.id] || 0;
      const score = rank === 0 ? (weaponCount < 2 ? 10 : 3) : rank < 3 ? 12 : 7;
      if (score > bestScore || (score === bestScore && option.id === game.buildFocus)) {
        best = option;
        bestScore = score;
      }
    }
    return best;
  }
  function round2Recipe(ordinary, candidates, game = g) {
    // The starter cannon becomes an inferred commitment only after an upgrade.
    const focus = game.round2Focus || game.buildFocus;
    const fusion = FUSION.find(([a, b, id]) => (a === focus || b === focus) && !game.fused[id]);
    if (!fusion) return null;
    const partner = fusion[0] === focus ? fusion[1] : fusion[0];
    const weaponCount = growthFirearms.filter(id => game.active[id]).length + Object.keys(game.fused).length;
    const branches = [focus, partner].flatMap((id) => {
      const pair = EVO.find(([weapon]) => weapon === id);
      if (!pair || game.evolved[id] || (!game.active[id] && !game.round2Focus)) return [];
      const [weapon, support] = pair;
      const rank = game.active[weapon] || 0;
      const supportRank = game.passive[support] || 0;
      const needsWeapon = rank < activeMaximum(game);
      const needsSupport = supportRank < passiveMaximum(game);
      if ((needsWeapon && !ordinary.some(o => o.id === weapon)) ||
          (needsSupport && !ordinary.some(o => o.id === support))) return [];
      const weaponCard = candidates.find(o => o.id === weapon);
      const supportCard = candidates.find(o => o.id === support);
      // While firepower is underdeveloped, buying utility is rarely the best next step.
      if (rank < 3 || (weaponCount < 2 && rank < activeMaximum(game)))
        return weaponCard ? [weaponCard] : [];
      return (supportRank <= rank ? [supportCard, weaponCard] : [weaponCard, supportCard]).filter(Boolean);
    });
    return branches[0] || null;
  }
  function round2Offer(ordinary, candidates, picks, slot) {
    const arm = runRules().round2Growth;
    if (!arm || g.level <= 2) return null;
    const hasFirepower = picks.some(o => o.kind === "active" && growthFirearms.includes(o.id));
    if (slot === 1 && !hasFirepower)
      return round2Firepower(candidates);
    if (slot !== 2) return null;
    if (!hasFirepower) {
      const item = round2Firepower(candidates);
      if (item) return item;
    }
    return arm === "P2" ? null : round2Recipe(ordinary, candidates);
  }
  function round2WeakDiscount(level) {
    if (runRules().round2Growth !== "P5" || level < 6 || level > 10) return 0;
    const guns = growthFirearms.map(id => g.active[id] || 0);
    const firepower = guns.reduce((sum, rank) => sum + rank, 0);
    if (firepower >= 5 || Object.keys(g.fused).length) return 0;
    return [0.04, 0.07, 0.08, 0.07, 0.05][level - 6];
  }
  function round2RouteCanSelect(id) {
    return runRules().round2Growth === "P4" && g.mode === "upgrade" &&
      (id === "" || FUSION.some(([a, , fusion]) => a === id && !g.fused[fusion]));
  }
  function setRound2Route(id) {
    if (!round2RouteCanSelect(id)) return false;
    if (id) g.round2Focus = id;
    else delete g.round2Focus;
    void saveCheckpoint();
    return true;
  }
  function round2BossRoll(randomRoll) {
    if (runRules().round2Growth !== "P6") return { advancedRoll: randomRoll };
    const eligibleEvolutions = EVO.filter(([weapon, support]) =>
      g.active[weapon] === activeMaximum() && g.passive[support] === passiveMaximum() && !g.evolved[weapon]);
    const alreadyFusion = FUSION.some(([a, b, id]) => g.evolved[a] && g.evolved[b] && !g.fused[id]);
    if (!eligibleEvolutions.length || alreadyFusion) return { advancedRoll: randomRoll };
    const pityEvolution = !randomRoll && (g.round2Misses || 0) >= 2;
    g.round2Misses = randomRoll || pityEvolution ? 0 : (g.round2Misses || 0) + 1;
    return pityEvolution ? { advancedRoll: true, round2Pity: true } : { advancedRoll: randomRoll };
  }
  function rollEliteLoot() {`);
  game = swap(game, "    return Math.round(base * (scale - (scale - 1.4) * middle));",
    "    const standard = base * (scale - (scale - 1.4) * middle);\n    return Math.round(standard * (1 - round2WeakDiscount(level)));" );
  game = swap(game, `        const chosen = picks.length === 2 && remaining.includes(guided)
          ? guided
          : candidates[index];
        add(chosen === guided ? { ...chosen, recipeRecommended: true } : chosen);`, `        const recommendation = round2Offer(ordinary, candidates, picks, picks.length);
        const chosen = recommendation || (picks.length === 2 && remaining.includes(guided) ? guided : candidates[index]);
        const round2Fire = recommendation?.kind === "active" && growthFirearms.includes(recommendation.id)
          && !picks.some(o => o.kind === "active" && growthFirearms.includes(o.id));
        add(chosen === guided || (recommendation && !round2Fire)
          ? { ...chosen, recipeRecommended: true }
          : recommendation && round2Fire
            ? { ...chosen, firepowerRecommended: true }
            : chosen);`);
  game = swap(game, '(runRules().recipeOffersVersion !== 1 || EVO.some(([id]) => id === option.id)))',
    '((!runRules().round2Growth && runRules().recipeOffersVersion !== 1) || EVO.some(([id]) => id === option.id)))');
  game = swap(game, '      if (pair && g.active[pair[0]]) g.buildFocus = pair[0];',
    '      if (pair && g.active[pair[0]] && (!runRules().round2Growth || g.buildFocus || g.active[pair[0]] > 1)) g.buildFocus = pair[0];');
  game = swap(game, '      advancedRoll: rand() < B.progression.bossAdvancedChance,',
    '      ...round2BossRoll(rand() < B.progression.bossAdvancedChance),');
  game = swap(game, '        (rules.recipeOffersVersion !== 1 || rules.combatVersion !== 8 || rules.progressionVersion !== 2)) ||',
    `        (rules.recipeOffersVersion !== 1 || rules.combatVersion !== 8 || rules.progressionVersion !== 2)) ||
      (rules.round2Growth !== undefined &&
        (!${JSON.stringify(arms)}.includes(rules.round2Growth) || rules.recipeOffersVersion !== undefined ||
          rules.combatVersion !== 8 || rules.progressionVersion !== 2)) ||
      (game.round2Focus !== undefined &&
        (rules.round2Growth !== "P4" || !FUSION.some(([a]) => a === game.round2Focus))) ||
      (game.round2Misses !== undefined &&
        (rules.round2Growth !== "P6" || ![0, 1, 2].includes(game.round2Misses))) ||`);
  game = swap(game, `          (option.recipeRecommended ? ' <span class="cg-recipe-pick">配方推荐</span>' : "") +`,
    `          (option.recipeRecommended ? ' <span class="cg-recipe-pick">配方推荐</span>' : "") +
          (option.firepowerRecommended ? ' <span class="cg-fire-pick">即时火力</span>' : "") +`);
  game = swap(game, '    const cgRoute=cgDesktop()?routeProgress(g,EVO,FUSION,NAMES,activeMaximum(),passiveMaximum()):null;',
    `    if (runRules().round2Growth === "P4") {
      const routes = FUSION.filter(([, , id]) => !g.fused[id]);
      if (routes.length) {
        const choices = routes.map(([a, , id]) => '<option value="' + a + '"' +
          (g.round2Focus === a ? ' selected' : '') + '>' + NAMES[id] + '</option>');
        $("upgradeList").innerHTML += '<label class="cg-growth-route"><span>下次推荐目标</span>' +
          '<select data-growth-route><option value="">自由探索</option>' + choices.join("") + '</select></label>';
      }
    }
    const cgRoute=cgDesktop()?routeProgress(g,EVO,FUSION,NAMES,activeMaximum(),passiveMaximum()):null;`);
  game = swap(game, '  $("upgradeList").onclick = (event) => {',
    `  $("upgradeList").onchange = (event) => {
    const input = event.target.closest("[data-growth-route]");
    if (input) setRound2Route(input.value);
  };
  $("upgradeList").onclick = (event) => {`);
  game = swap(game, '    delete g.rules.onboardingVersion;',
    '    delete g.rules.onboardingVersion;\n    delete g.rules.round2Growth;\n    delete g.round2Focus;\n    delete g.round2Misses;');
  game = swap(game, '      reroll: () => rerollOptions(true),',
    '      reroll: () => rerollOptions(true),\n      setGrowthRoute: setRound2Route,\n      growthBossRoll: round2BossRoll,\n      growthLevelXP: levelXP,');
  return game;
}

function reviseLocale(js) {
  let locale = js.includes('"配方推荐": "Recipe pick"') ? js : p1.reviseLocale(js);
  locale = swap(locale, '      "配方推荐": "Recipe pick",',
    '      "配方推荐": "Recipe pick",\n      "即时火力": "Firepower",\n      "下次推荐目标": "Next offer focus",\n      "自由探索": "Explore freely",');
  return locale;
}

const css = p1.css + `
body.cg-full-art #upgradeList .cg-fire-pick {
  display: inline-block;
  padding: 1px 4px;
  border: 1px solid #b58d54;
  border-radius: 3px;
  color: #fff1d4;
  background: #4b3420;
}
body.cg-full-art #upgradeList .cg-growth-route {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
body.cg-full-art #upgradeList .cg-growth-route select {
  max-width: 55%;
  color: #f0f5ff;
  background: #141c37;
  border: 1px solid #675985;
  border-radius: 4px;
  padding: 4px 6px;
}
`;
module.exports = { reviseGame, reviseLocale, css };
