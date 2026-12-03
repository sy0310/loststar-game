/* Single-variable follow-up: use earned elite cache ranks for an owned weapon's partner. */
const { reviseGame, swap } = require("./crazygames-round3-rules.cjs");
const supportFlags = ["support"];

function reviseSupport(base, options = {}) {
  let source = reviseGame(base,{...options,arm:"routebalance"});
  source = swap(source,'        round3Growth: "routebalance",',
    '        round3Growth: "routebalance",\n        round3Support: 1,');
  source = swap(source,'      (rules.round3Starter !== undefined && (rules.round3Starter !== 1 || !rules.round3Growth)) ||',
    '      (rules.round3Starter !== undefined && (rules.round3Starter !== 1 || !rules.round3Growth)) ||\n' +
    '      (rules.round3Support !== undefined && (rules.round3Support !== 1 || rules.round3Growth !== "routebalance")) ||');
  source = swap(source,"    delete g.rules.round3Starter;","    delete g.rules.round3Starter;\n    delete g.rules.round3Support;");
  source = swap(source,"  function rollEliteLoot() {",`  function round3EligibleSupport(game = g) {
    if (runRules(game).round3Support !== 1 || game.round2Focus ||
      Object.keys(game.evolved).length || Object.keys(game.fused).length) return null;
    const supports = EVO.filter(([weapon, support]) => game.active[weapon] === activeMaximum(game) &&
      (game.passive[support] || Object.keys(game.passive).length < runRules(game).passiveSlots) &&
      (game.passive[support] || 0) < passiveMaximum(game));
    return supports.sort((a,b) => (game.passive[b[1]] || 0) - (game.passive[a[1]] || 0))[0]?.[1] || null;
  }
  function rollEliteLoot() {`);
  source = swap(source,'    const levels = 1 + Math.floor(rand() * B.recovery.rewardLevels[1]);\n    const eligible',
    '    const levels = 1 + Math.floor(rand() * B.recovery.rewardLevels[1]);\n    const matching = round3EligibleSupport();\n    const eligible');
  source = swap(source,'        g[option.kind][option.id] > 0,\n    );\n    const grants = [];',
    '        (g[option.kind][option.id] > 0 || option.id === matching),\n    );\n    const grants = [];');
  source = swap(source, '      const index = Math.floor(rand() * eligible.length);\n      const option = eligible[index];',
    '      const randomIndex = Math.floor(rand() * eligible.length);\n' +
    '      const matchingIndex = matching === null ? -1 : eligible.findIndex(option => option.id === matching);\n' +
    '      const index = matchingIndex >= 0 ? matchingIndex : randomIndex;\n      const option = eligible[index];');
  source = swap(source, '          from: g[option.kind][option.id],\n          level: g[option.kind][option.id],',
    '          from: g[option.kind][option.id] || 0,\n          level: g[option.kind][option.id] || 0,');
  source = swap(source,'          grant.from >= 1 &&','          (grant.from >= 1 || (grant.from === 0 && grant.kind === "passive" &&\n' +
    '            runRules(game).round3Support === 1 && Object.keys(game.passive).length < runRules(game).passiveSlots &&\n' +
    '            EVO.some(([weapon, support]) => support === grant.id && game.active[weapon] === activeMaximum(game)))) &&');
  source = swap(source,'          game[grant.kind][grant.id] === grant.from &&','          (game[grant.kind][grant.id] || 0) === grant.from &&');
  source = swap(source,'            \'<span class="type-label">随机强化 · 已抽出</span><h3>装载全部强化</h3>\' +',
    '            \'<span class="type-label">精英战利品 · 已抽出</span><h3>装载全部强化</h3>\' +');
  return source;
}

module.exports = { reviseSupport, supportFlags };
