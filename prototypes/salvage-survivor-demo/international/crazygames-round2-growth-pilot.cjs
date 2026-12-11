/* Optional P7 follow-up. The frozen P3 transform remains byte-for-byte reproducible. */
const assert = require("node:assert/strict");
const base = require("./crazygames-round2-growth.cjs");

function applyToP3(source) {
  let game = source;
  const changes = [
    ['        round2Growth: "P3",', '        round2Growth: "P7",'],
    ['!["P2","P3","P4","P5","P6"].includes(rules.round2Growth)',
      '!["P2","P3","P4","P5","P6","P7"].includes(rules.round2Growth)'],
    ['    return arm === "P2" ? null : round2Recipe(ordinary, candidates);',
      `    if (arm === "P2") return null;
    const underarmed = arm === "P7" && !Object.keys(g.fused).length &&
      growthFirearms.filter(id => g.active[id]).length < 2;
    const recipeCandidates = underarmed
      ? candidates.filter(option => option.kind === "active" && growthFirearms.includes(option.id))
      : candidates;
    return round2Recipe(ordinary, recipeCandidates);`],
  ];
  for (const [before, after] of changes) {
    assert.equal(game.split(before).length, 2, "Unexpected P7 anchor: " + before);
    game = game.replace(before, () => after);
  }
  return game;
}

function reviseGame(source) {
  return applyToP3(base.reviseGame(source, { arm: "P3" }));
}

module.exports = { ...base, reviseGame, applyToP3 };
