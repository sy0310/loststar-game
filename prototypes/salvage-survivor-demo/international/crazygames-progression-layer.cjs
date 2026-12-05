/* An isolated draft experiment. Only newly created runs opt in. */
const assert = require("node:assert/strict");

function swap(source, before, after) {
  assert.equal(source.split(before).length, 2, "Unexpected upgrade anchor: " + before.slice(0, 85));
  return source.replace(before, () => after);
}

function reviseGame(game, { guideEliteLoot = false, lateXpScale = 1.4 } = {}) {
  game = swap(game, "        progressionVersion: 2,\n      },",
    "        progressionVersion: 2,\n        recipeOffersVersion: 1,\n      },");
  if (lateXpScale !== null) {
    assert(Number.isFinite(lateXpScale) && lateXpScale > 1 && lateXpScale <= 1.7);
    game = swap(game, "    return Math.round(base * scale);",
      `    const middle = runRules().recipeOffersVersion === 1
      ? Math.max(0, Math.min(1, (level - 10) / 4, (24 - level) / 6))
      : 0;
    return Math.round(base * (scale - (scale - ${lateXpScale}) * middle));`);
  }
  game = swap(game, '  function rollEliteLoot() {', `  function guidedRecipeOffer(ordinary, excluded = [], game = g) {
    if (runRules(game).recipeOffersVersion !== 1 || !game.active[game.buildFocus]) return null;
    const pick = (weapon) => {
      const pair = EVO.find(([id]) => id === weapon);
      if (!pair || game.evolved[weapon]) return null;
      const [id, support] = pair;
      const ranks = [
        { id, rank: game.active[id] || 0, max: activeMaximum(game) },
        { id: support, rank: game.passive[support] || 0, max: passiveMaximum(game) },
      ];
      const missing = ranks.filter(({ rank, max }) => rank < max);
      if (missing.some(({ id }) => !ordinary.some((option) => option.id === id))) return null;
      const next = ranks[0].rank < Math.min(3, ranks[0].max) && !excluded.includes(id)
        ? missing.find((item) => item.id === id)
        : missing.sort((a, b) => a.rank - b.rank).find((item) => !excluded.includes(item.id));
      if (!next) return null;
      return {
        committed: Boolean(game.active[weapon]),
        needed: missing.reduce((sum, item) => sum + item.max - item.rank, 0),
        offer: ordinary.find((option) => option.id === next.id),
      };
    };
    const focus = game.buildFocus;
    const fusion = FUSION.find(([a, b, id]) => (a === focus || b === focus) && !game.fused[id]);
    const other = fusion ? pick(fusion[0] === focus ? fusion[1] : fusion[0]) : null;
    const next = pick(focus);
    if (!next || (other?.committed && other.needed < next.needed)) return other?.offer ?? null;
    return next.offer;
  }
  function rollEliteLoot() {`);
  game = swap(game, `      const remaining = ordinary.filter(
        (option) => !picks.some((pick) => pick.id === option.id),
      );
      while (picks.length < 3 && remaining.length) {`, `      const remaining = ordinary.filter(
        (option) => !picks.some((pick) => pick.id === option.id),
      );
      const guided = guidedRecipeOffer(ordinary, excluded);
      while (picks.length < 3 && remaining.length) {`);
  game = swap(game, `        const chosen = candidates[index];
        add(chosen);
        remaining.splice(remaining.indexOf(chosen), 1);`, `        // Use the existing random draw for each slot, even when the last slot
        // supplies a missing recipe component. The other offers stay weighted.
        const chosen = picks.length === 2 && remaining.includes(guided)
          ? guided
          : candidates[index];
        add(chosen === guided ? { ...chosen, recipeRecommended: true } : chosen);
        remaining.splice(remaining.indexOf(chosen), 1);`);
  if (guideEliteLoot) game = swap(game, `    const grants = [];
    for (let count = 0; count < levels && eligible.length; count++) {
      const index = Math.floor(rand() * eligible.length);
      const option = eligible[index];`, `    const guided = guidedRecipeOffer(availableUpgrades());
    const priority = eligible.indexOf(eligible.find((option) => option.id === guided?.id));
    const grants = [];
    for (let count = 0; count < levels && eligible.length; count++) {
      const drawn = Math.floor(rand() * eligible.length);
      const index = count === 0 && priority !== -1 ? priority : drawn;
      const option = eligible[index];`);
  game = swap(game, '    if (option.kind === "active") g.buildFocus = option.id;', `    if (option.kind === "active" &&
        (runRules().recipeOffersVersion !== 1 || EVO.some(([id]) => id === option.id)))
      g.buildFocus = option.id;`);
  game = swap(game, `      (rules.progressionVersion !== undefined &&
        rules.progressionVersion !== 2) ||`, `      (rules.progressionVersion !== undefined &&
        rules.progressionVersion !== 2) ||
      (rules.recipeOffersVersion !== undefined &&
        (rules.recipeOffersVersion !== 1 || rules.combatVersion !== 8 || rules.progressionVersion !== 2)) ||`);
  game = swap(game, `          type +
          "</span><h3>" +
          name +`, `          type +
          (option.recipeRecommended ? ' <span class="cg-recipe-pick">配方推荐</span>' : "") +
          "</span><h3>" +
          name +`);
  return game;
}

function reviseLocale(js) {
  return swap(js, '      "融合": "FUSE",', '      "融合": "FUSE",\n      "配方推荐": "Recipe pick",');
}

const css = `
body.cg-full-art #upgradeList .cg-recipe-pick {
  display: inline-block;
  padding: 1px 4px;
  border: 1px solid #746fa3;
  border-radius: 3px;
  color: #e3d8ff;
  background: #342953;
}
`;

module.exports = { reviseGame, reviseLocale, css };
