  function stepRules(game = g) {
    const key = runRules(game).rc353Trial;
    return key === "a" || key === "b" || key === "c" ? RC353[key] : null;
  }

  function stepStandard(game = g) {
    return game?.r5?.phase === "standard" ? stepRules(game) : null;
  }

  function stepBand(time) {
    return RC353.bands.find(([from, until]) => time >= from && time < until);
  }

  function stepBudget(tuning, time) {
    if (!tuning) return 1;
    const band = stepBand(time);
    if (!band) return 1;
    const [from, until, release, start, end] = band;
    const order = (time - from) / (until - from);
    return (start + (end - start) * order) * (release ? tuning.release : tuning.pressure);
  }

  const rc353BaseTempo = {
    cannon: [.0, 0, .09, .14, .15, .19],
    drone: [.0, 0, .09, .16, .17, .21],
    arc: [.0, .04, .10, .16, .17, .21],
    missile: [.0, .03, .10, .12, .19, .22],
    prism: [.0, .05, .14, .16, .22, .24],
    gravity: [.0, .04, .11, .18, .20, .25],
  };
  const rc353EvoTempo = {cannon:.15, drone:.19, arc:.21, missile:.21, prism:.18, gravity:.17};
  const rc353FusionTempo = {cannon:.22, drone:.25, prism:.24, gravity:.24};
  const rc353FusionWeapon = {cannon:"ionbastion", drone:"thunderhive", prism:"eventhorizon", gravity:"eventhorizon"};

  function stepTempo(id, rank, game = g) {
    const tuning = stepRules(game), table = rc353BaseTempo[id];
    if (!tuning || !table) return 1;
    const fused = game.fused[rc353FusionWeapon[id]];
    const factor = fused ? rc353FusionTempo[id] : game.evolved[id] ? rc353EvoTempo[id] : table[rank] || 0;
    return 1 - tuning.power * factor;
  }

  function stepTier(id, start, game = g) {
    const tuning = stepRules(game);
    if (!tuning) return 0;
    const rank = game.active[id] || 0;
    return rank >= start ? tuning.power : 0;
  }

  function stepVolley(id, rank, fallback, game = g) {
    const tuning = stepRules(game);
    if (!tuning) return fallback;
    if (id === "missile") return [0, 1, 2, 2, 3, 3][rank];
    return [0, 1, 2, 3, 3, tuning.power >= 1 ? 4 : 3][rank];
  }

  function stepRecharge(id, rank, base, game = g) {
    const tuning = stepRules(game);
    if (!tuning) return base;
    const bonus = game.fused.ionbastion ? 1.05 : game.evolved[id] ? .72 :
      rank >= 4 ? 1.25 : rank >= 2 ? .68 : 0;
    return Math.max(2.8, base - bonus * tuning.power);
  }

  function stepRepair(rank, game = g) {
    const base = B.sustain.repairPerSecond[rank];
    const tuning = stepRules(game);
    return tuning ? base + tuning.power * ([0, .035, .085, .11, .165, .19][rank] || 0) : base;
  }

  function stepDamageScale(tuning, time) {
    if (!tuning) return 1;
    if (time < 180) return tuning.earlyDamage;
    if (time < 540) return tuning.earlyDamage + (tuning.middleDamage - tuning.earlyDamage) * clamp((time - 180) / 120, 0, 1);
    return tuning.middleDamage + (tuning.lateDamage - tuning.middleDamage) * clamp((time - 540) / 240, 0, 1);
  }

  function stepEliteTime(milestone, tuning) {
    if (!tuning || milestone.type !== "elite") return milestone.at;
    return milestone.at === 140 ? tuning.eliteTimes[0] : milestone.at === 220 ? tuning.eliteTimes[1] : milestone.at;
  }

  function stepSupply(ordinary, picks, excluded, tuning) {
    if (!tuning || g.time < tuning.supportAt || g.time >= 760 || g.upgradeSource ||
        picks.length !== 3 || !["active", "passive"].includes(picks[2].kind) ||
        picks[2].defenseRecommended || picks[2].firepowerRecommended) return;
    const find = id => !excluded.includes(id) && !picks.some(card => card.id === id) &&
      ordinary.find(card => card.id === id);
    const compatible = FUSION.flatMap(([a, b, fusion]) => {
      if (g.fused[fusion] || Boolean(g.evolved[a]) === Boolean(g.evolved[b])) return [];
      const weapon = g.evolved[a] ? b : a;
      const [, support] = EVO.find(([id]) => id === weapon);
      return [{weapon, support, rank:g.active[weapon] || 0, fit:g.passive[support] || 0}];
    }).sort((a, b) => (b.rank + b.fit) - (a.rank + a.fit));
    if (g.time >= tuning.bridgeAt) for (const {weapon, support, rank, fit} of compatible) {
      const offer = rank <= fit && rank < 5 ? find(weapon) || find(support) : find(support) || find(weapon);
      if (offer) {
        picks[2] = {...offer, rc353Supply:true};
        return;
      }
    }
    const committed = EVO.filter(([weapon]) => g.active[weapon] >= 3 && !g.evolved[weapon])
      .sort(([a, p], [b, q]) => (g.active[b] + (g.passive[q] || 0)) - (g.active[a] + (g.passive[p] || 0)));
    for (const [weapon, support] of committed) {
      const offer = find(support) || (g.active[weapon] < 5 && find(weapon));
      if (!offer) continue;
      picks[2] = {...offer, rc353Supply:true};
      return;
    }
  }

  function stepCachePartner(tuning) {
    if (!tuning || g.time < tuning.supportAt || g.time >= 760) return null;
    const engaged = EVO.filter(([weapon, id]) => g.active[weapon] >= 3 && !g.evolved[weapon] &&
      g.passive[id] > 0 && g.passive[id] < 5);
    engaged.sort(([a,p], [b,q]) => (g.active[b] + g.passive[q]) - (g.active[a] + g.passive[p]));
    return engaged[0]?.[1] || null;
  }

  const rc353EvolvedLabels = {
    piercebeam:["贯穿射速提升","Faster piercing volleys"],
    hunterswarm:["四机协同齐射加快","Faster four-drone salvos"],
    chainstorm:["四段雷网 · 更快再击","Faster four-link strikes"],
    meteorbarrage:["四弹追踪 · 齐射加快","Four seekers, faster salvos"],
    spiralsaw:["五刃 · 切削间隔缩短","Five blades, faster cuts"],
    reactiveaegis:["破盾反击 · 护盾回充加快","Burst counter, faster recharge"],
    kaleidoscope:["六晶阵 · 折射齐射加快","Faster six-crystal volleys"],
    collapse:["引力场扩大 · 牵引更久","Larger, longer collapse field"],
    thunderhive:["六机 · 连锁齐射加快","Six drones, faster chain salvos"],
    blastwheel:["八刃 · 接触爆破范围增加","Eight blades, wider contact blast"],
    eventhorizon:["星环与坍缩循环加快","Faster ring and collapse cycle"],
    ionbastion:["轨炮加快 · 护盾更快再生","Faster rail and shield cycles"],
  };

  function stepCard(option, base) {
    const tuning = stepRules();
    if (!tuning) return null;
    const {id, kind, level} = option;
    if (rc353EvolvedLabels[id]) return round2Label(...rc353EvolvedLabels[id]);
    if (kind !== "active") return null;
    const seconds = stepTempo(id, level);
    const rate = Math.round((1 - seconds) * 100);
    const timing = rate ? round2Label("间隔 −" + rate + "%", "Interval −" + rate + "%") : "";
    const join = (specific) => [specific,timing].filter(Boolean).join(" · ");
    if (id === "cannon" || id === "missile") {
      const count = stepVolley(id,level,1);
      return join(round2Label("每轮 "+count+" 发",count+" per volley"));
    }
    if (id === "shield") {
      const time = stepRecharge(id,level,12-base*1.5).toFixed(1);
      return round2Label("基础回充 "+time+" 秒",time+"s base recharge");
    }
    if (id === "repairpod") {
      const repair = stepRepair(level).toFixed(2);
      return round2Label("每秒修复 "+repair,repair+" hull/sec");
    }
    if (id === "gravity") {
      const size = Math.round(85 + base*7 + passivePower("singularity")*15 +
        (level >= 4 ? 20 : level >= 2 ? 10 : 0)*tuning.power);
      return join(round2Label("引力半径 "+size,"Pull radius "+size));
    }
    if (id === "prism") return join(round2Label(level+" 晶体节点",level+" crystal emitters"));
    if (id === "drone") return join(round2Label(Math.ceil(base)+" 架副机",Math.ceil(base)+" drones"));
    if (id === "arc") return join(round2Label(Math.ceil(Math.min(4,base+passivePower("capacitor")))+" 段连锁","Up to "+Math.ceil(Math.min(4,base+passivePower("capacitor")))+" links"));
    if (id === "blade") {
      const radius = Math.round(B.sustain.orbit.blade + (level >= 3 ? 7*tuning.power : 0));
      return round2Label(Math.ceil(base+1)+" 刃 · 攻击半径 "+radius,Math.ceil(base+1)+" blades · radius "+radius);
    }
    return null;
  }
