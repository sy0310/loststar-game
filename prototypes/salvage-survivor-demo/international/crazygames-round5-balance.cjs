/* Each experimental policy is owned by the run's saved rules. */
const assert = require("node:assert/strict");
const {swap} = require("./crazygames-round3-rules.cjs");

const arms = {
  S1: {defense:true},
  S2: {recipe:true},
  S3: {defense:true,recipe:true,mixed:true},
  L7A:{defense:true,recipe:true,mixed:true},
  L7B:{defense:true,recipe:true,mixed:true,pace:.35},
  L7C:{defense:true,recipe:true,mixed:true,pace:.35,hive:true},
  L7C2:{defense:true,recipe:true,mixed:true,pace:.35,hive:true,hiveCache:true},
  L7O1:{defense:true,recipe:true,mixed:true,pace:.35,hive:true,hiveCache:true,openingCache:true},
  L7O2:{defense:true,recipe:true,mixed:true,pace:.35,hive:true,hiveCache:true,openingCache:true,openingRank:true},
  L7O3:{defense:true,recipe:true,mixed:true,pace:.35,hive:true,hiveCache:true,focusedCache:true},
  L7D:{defense:true,recipe:true,mixed:true,pace:.35,hive:true,sustain:true},
  L7P:{defense:true,recipe:true,mixed:true,pace:.35,hive:true,pressure:true},
};

const runtime = `
  const r5StandardArms = ${JSON.stringify(arms)};
  function r5Balance(game = g) {
    return r5StandardArms[runRules(game).r5Balance];
  }
  function r5RecordPressure() {
    if (!r5Balance() || g.time < 260) return;
    const window = g.r5Pressure ||= [];
    const period = Math.floor(g.time / 10);
    if (window.at(-1)?.period === period) return;
    window.push({period, damage:g.metrics.shipDamage, repaired:g.metrics.r5Repair || 0,
      blocked:g.metrics.shieldsBlocked, kills:g.kills});
    if (window.length > 7) window.shift();
  }
  function r5NearRecipe(candidates) {
    const tune = r5Balance(), route = round3Route();
    if (!tune?.recipe || !route || g.fused[route[2]]) return null;
    const members = route.slice(0,2);
    const evolved = members.some(id => g.evolved[id]);
    let best = null, bestScore = 0;
    for (const weapon of members) {
      if (g.evolved[weapon]) continue;
      const [, partner] = EVO.find(([id]) => id === weapon);
      const rank = g.active[weapon] || 0, support = g.passive[partner] || 0;
      const grace = tune.hive && route[2] === "thunderhive" && evolved ? 2 : 0;
      for (const card of candidates) {
        const target = card.id === weapon && card.kind === "active" ? "weapon"
          : card.id === partner && card.kind === "passive" ? "partner" : null;
        if (!target) continue;
        const remaining = 10 - rank - support;
        const qualified = (rank >= 4 && (target === "weapon" || support >= 3 - grace)) ||
          (evolved && (remaining <= 4 + grace || grace && target === "weapon"));
        if (!qualified) continue;
        const score = 16 - remaining + (target === "weapon" && rank < 5 ? 1 : 0);
        if (score > bestScore) { best = card; bestScore = score; }
      }
    }
    return best;
  }
  function r5Advice(candidates) {
    const tune = r5Balance();
    const focused = r5NearRecipe(candidates);
    if (!tune?.defense) return focused;
    const hull = g.p.hp / g.p.maxhp;
    const history = g.r5Pressure?.[0];
    const damage = history ? g.metrics.shipDamage - history.damage : 0;
    const repair = history ? (g.metrics.r5Repair || 0) - history.repaired : 0;
    const kills = history ? g.kills - history.kills : 0;
    const crowded = g.enemy.length >= 16 && kills < 42;
    const shield = Boolean(g.active.shield || g.fused.ionbastion);
    const pod = g.active.repairpod || 0, armor = g.passive.armor || 0;
    const deficit = damage - repair;
    const emergency = hull < .38;
    const pressure = hull < .57 || hull < .8 && deficit > g.p.maxhp * .23;
    if (!emergency && (focused || !pressure || tune.mixed && crowded && hull >= .55)) return focused;
    const last = g.r5LastDefense;
    const values = {
      repairpod: (pod < 3 ? 62 : 31) + (deficit > 24 ? 10 : 0),
      shield: g.fused.ionbastion ? 0 : shield ? 32 : 60,
      armor: (armor < 3 ? 44 : 23) + (shield ? 1 : 5),
    };
    return candidates.filter(card => values[card.id] > 0 && (emergency || card.id !== last))
      .sort((a,b) => values[b.id] - values[a.id])[0] || focused;
  }
  function r5RepairFactor() {
    if (!r5Balance()?.sustain || g.time < 540) return 1;
    const pod = g.active.repairpod || 0;
    return pod < 4 ? 1 : 1 - .10 * (pod - 3);
  }
  function r5Pace() { return r5Balance()?.pace ?? 1; }
  function r5HiveDelay(game, route) {
    return r5Balance(game)?.hive && route[2] === "thunderhive" && game.time >= 300 ? 12 : 20;
  }
  function r5HiveCache() {
    if (!r5Balance()?.hiveCache || g.time < 300 || g.fused.thunderhive ||
        round3Route()?.[2] !== "thunderhive" || Boolean(g.evolved.drone)===Boolean(g.evolved.arc)) return null;
    const weapon=g.evolved.drone?"arc":"drone";
    const [,partner]=EVO.find(([id])=>id===weapon);
    const rank=g.passive[partner] || 0;
    if (rank>=passiveMaximum() || (g.active[weapon] || 0)<4) return null;
    if (!rank && (g.active[weapon]!==activeMaximum() ||
        Object.keys(g.passive).length>=runRules().passiveSlots)) return null;
    return partner;
  }
  function r5OpeningPair() {
    if (g.time>=270 || g.round2Focus || Object.keys(g.evolved).length || Object.keys(g.fused).length)
      return null;
    const pairs=EVO.filter(([weapon,support])=>weapon!=="shield" && (g.active[weapon] || 0)>=3 &&
      (g.active[weapon]<activeMaximum() || (g.passive[support]||0)<passiveMaximum()));
    return pairs.sort((a,b)=>{
      const score=([weapon,support])=>(g.active[weapon] || 0)*2+(g.passive[support] || 0);
      return score(b)-score(a);
    })[0] || null;
  }
  function r5OpeningCache() {
    if (r5Balance()?.focusedCache && g.time<247 && g.round2Focus && !Object.keys(g.evolved).length) {
      const pair=EVO.find(([weapon])=>weapon===g.round2Focus && g.active[weapon]===activeMaximum());
      const support=pair?.[1];
      if (support && (g.passive[support]||0)<passiveMaximum() &&
          (g.passive[support] || Object.keys(g.passive).length<runRules().passiveSlots)) return support;
    }
    if (!r5Balance()?.openingCache) return null;
    const pair=r5OpeningPair();
    if (!pair) return null;
    const [weapon,support]=pair;
    if (g.active[weapon]<activeMaximum()) return weapon;
    if (g.passive[support] || Object.keys(g.passive).length<runRules().passiveSlots) return support;
    return null;
  }
  function r5OpeningOffer(candidates,slot) {
    if (!r5Balance()?.openingRank || slot!==2 || g.time<45 || g.p.hp/g.p.maxhp<.48) return null;
    const pair=r5OpeningPair();
    if (!pair) return null;
    const [weapon,support]=pair;
    const wanted=g.active[weapon]<activeMaximum() ? weapon : support;
    return candidates.find(card=>card.id===wanted) || null;
  }
`;

function standard(source, arm) {
  assert(Object.hasOwn(arms,arm),arm);
  const edit=(from,to)=>{source=swap(source,from,to);};
  edit('        lateBalance: "L6",','        lateBalance: "L6",\n        r5Balance: '+JSON.stringify(arm)+',');
  edit('  const lateFlags = ',runtime+'  const lateFlags = ');
  edit('  function lateRecommendation(candidates) {','  function lateRecommendation(candidates) {\n    if (r5Balance()) return null;');
  edit('    const repairThreshold = lateRule("recommend") ? .60 : .35;',
    '    const repairThreshold = r5Balance() ? .39 : lateRule("recommend") ? .60 : .35;');
  edit('        const recommendation = defense || round2Offer(ordinary, candidates, picks, picks.length);',
    `        const advice = g.time >= 300 && picks.length === 2 && r5Balance() ? r5Advice(candidates) : null;
        const recommendation = defense || advice || r5OpeningOffer(candidates,picks.length) ||
          round2Offer(ordinary, candidates, picks, picks.length);`);
  edit('        add(defense ? {...defense, defenseRecommended:true}',
    '        const advisedDefense = advice && ["repairpod","shield","armor"].includes(advice.id);\n        add(defense || advisedDefense ? {...(defense || advice), defenseRecommended:true}');
  edit('game.time < secondAt + 20','game.time < secondAt + r5HiveDelay(game, route)');
  edit('    const matching = round3EligibleSupport();',
    '    const shipPreference=r5HiveCache() || r5OpeningCache();\n    const matching = shipPreference || round3EligibleSupport();');
  edit('const matchingIndex = matching === null ? -1 : eligible.findIndex(option => option.id === matching);',
    'const matchingIndex = matching === null || shipPreference && count>=2 ? -1 : eligible.findIndex(option => option.id === matching);');
  edit('    const repaired = option.id === "repair" ? upgradeRepairAmount() : 0;',
    `    const repaired = option.id === "repair" ? upgradeRepairAmount() : 0;
    if (r5Balance()) {
      if (option.defenseRecommended) g.r5LastDefense = option.id;
      if (repaired) g.metrics.r5Repair = (g.metrics.r5Repair || 0) + Math.min(repaired,g.p.maxhp-g.p.hp);
    }`);
  edit('    g.time += dt;','    g.time += dt;\n    r5RecordPressure();');
  edit('B.sustain.repairPerSecond[g.active.repairpod] * dt,','B.sustain.repairPerSecond[g.active.repairpod] * dt * r5RepairFactor(),');
  edit('      g.metrics.repaired = (g.metrics.repaired || 0) + restored;',
    '      g.metrics.repaired = (g.metrics.repaired || 0) + restored;\n      if (r5Balance()) g.metrics.r5Repair = (g.metrics.r5Repair || 0) + restored;');
  edit('          g.p.hp += restored;\n          if (recoveryCombat())',
    '          g.p.hp += restored;\n          if (r5Balance()) g.metrics.r5Repair = (g.metrics.r5Repair || 0) + restored;\n          if (recoveryCombat())');
  edit('.14 * clamp((g.time-450)/240,0,1)','.14 * r5Pace() * clamp((g.time-450)/240,0,1)');
  edit('.15 * clamp((g.time-480)/225,0,1)','.15 * r5Pace() * clamp((g.time-480)/225,0,1)');
  edit('          enemy.fire -= dt;',`          enemy.fire -= dt * (r5Balance()?.pressure && g.time >= 660 &&
            enemy.t !== "boss" ? 1 + .22 * clamp((g.time-660)/120,0,1) : 1);`);
  edit('    const damage =\n      amount *','    const plate = g.engineering?.plating || 0;\n    const overlap = r5Balance()?.sustain && g.time >= 540 ? passivePower("armor") * plate * .002 : 0;\n    const damage =\n      amount * (1 + overlap) *');
  edit('      (rules.round3Support !== undefined',`      (rules.r5Balance !== undefined && (!Object.hasOwn(r5StandardArms,rules.r5Balance) || rules.lateBalance !== "L6")) ||
      (rules.round3Support !== undefined`);
  edit('    delete g.rules.lateBalance;', '    delete g.rules.lateBalance;\n    delete g.rules.r5Balance;\n    delete g.rules.r5Endless;\n    delete g.r5;');
  return source;
}

module.exports={standard,arms};
