/* Late-only gameplay experiments. Saves own their rule selection. */
const assert = require("node:assert/strict");
const { swap } = require("./crazygames-round3-rules.cjs");

const flags = {
  L1: ["recommend"],
  L2: ["intercept"],
  L3: ["push"],
  L4: ["gravity"],
  L5: ["pace"],
  L6: ["recommend","intercept","push","gravity","pace"],
};

const code = `
  const lateFlags = ${JSON.stringify(flags)};
  function lateRule(feature, game = g) {
    return game?.time >= 300 && lateFlags[runRules(game).lateBalance]?.includes(feature) === true;
  }
  function lateRecommendation(candidates) {
    if (!lateRule("recommend")) return null;
    const hull = g.p.hp / g.p.maxhp;
    const guard = !!(g.active.shield || g.fused.ionbastion);
    const score = {
      repairpod: 54 + (g.active.repairpod ? 6 : 0),
      shield: g.fused.ionbastion ? 0 : guard ? 42 : 63,
      armor: 37 + (guard ? 14 : 0) + (hull < .60 ? 6 : 0),
    };
    return candidates.filter(option=>score[option.id]>0)
      .sort((a,b)=>score[b.id]-score[a.id])[0] || null;
  }
  function lateIntercept(dt) {
    g.attackClock.hiveIntercept = Math.max(0, (g.attackClock.hiveIntercept || 0) - dt);
    if (g.attackClock.hiveIntercept) return;
    let chosen = -1, soonest = .43;
    for (let i=0;i<g.enemyShots.length;i++) {
      const shot = g.enemyShots[i];
      if (shot.t<=0 || shot.kind==="siege") continue;
      const x=shot.x-g.p.x, y=shot.y-g.p.y;
      if (x*x+y*y>108*108) continue;
      const speed=shot.vx*shot.vx+shot.vy*shot.vy;
      const arrival=-(x*shot.vx+y*shot.vy)/(speed||1);
      if (arrival<=0 || arrival>=soonest) continue;
      const dx=x+shot.vx*arrival, dy=y+shot.vy*arrival;
      if (dx*dx+dy*dy>31*31) continue;
      chosen=i;
      soonest=arrival;
    }
    if (chosen===-1) {
      let threat, nearest=96;
      for (const enemy of g.enemy) {
        if (enemy.hp<=0 || enemy.t==="boss" || enemy.disabled>.08) continue;
        const distance=dist(enemy,g.p);
        if (distance<nearest) { threat=enemy; nearest=distance; }
      }
      if (!threat) return;
      const nodes=droneNodes();
      const origin=nodes.reduce((near,node)=>dist(node,threat)<dist(near,threat)?node:near,nodes[0]);
      if (g.arcs.length<B.maxArcs) g.arcs.push({x1:origin.x,y1:origin.y,x2:threat.x,y2:threat.y,t:.17,color:"#73d9e8",core:"#edfaff"});
      threat.disabled=Math.max(threat.disabled||0,threat.t==="elite"?.13:.27);
      g.attackClock.hiveIntercept=.78;
      g.metrics.hiveIntercepts=(g.metrics.hiveIntercepts||0)+1;
      return;
    }
    const [shot]=g.enemyShots.splice(chosen,1);
    const node=droneNodes().reduce((near,point)=>dist(point,shot)<dist(near,shot)?point:near,g.p);
    if (g.arcs.length < B.maxArcs)
      g.arcs.push({x1:node.x,y1:node.y,x2:shot.x,y2:shot.y,t:.18,color:"#73d9e8",core:"#edfaff"});
    ring(shot.x,shot.y,17,"#73d9e8",.17);
    g.attackClock.hiveIntercept=.78;
    g.metrics.hiveIntercepts=(g.metrics.hiveIntercepts||0)+1;
  }
  function lateBladePush(enemy) {
    if (enemy.hp<=0 || enemy.t==="boss") return;
    const distance=dist(enemy,g.p)||1;
    const elite=enemy.t==="elite";
    const push=elite?11:33;
    enemy.x+=(enemy.x-g.p.x)/distance*push;
    enemy.y+=(enemy.y-g.p.y)/distance*push;
    if (!elite && enemy.charge>0) {
      enemy.charge=0;
      enemy.recovery=Math.max(enemy.recovery||0,.38);
    }
    enemy.disabled=Math.max(enemy.disabled||0,elite?.075:.21);
    g.metrics.bladePushes=(g.metrics.bladePushes||0)+1;
  }
  function lateWellSpeed(shot,dt) {
    for (const well of g.wells) {
      if (!well.fused || well.t<=0) continue;
      const dx=shot.x-well.x,dy=shot.y-well.y;
      if (dx*dx+dy*dy<well.radius*well.radius) {
        g.metrics.gravityShotSeconds=(g.metrics.gravityShotSeconds||0)+dt;
        return .54;
      }
    }
    return 1;
  }
`;

function tune(game, arm) {
  assert(Object.hasOwn(flags,arm),"Unknown late arm: "+arm);
  game=swap(game,'        round3Support: 1,', '        round3Support: 1,\n        lateBalance: '+JSON.stringify(arm)+',');
  game=swap(game,'  function round3EligibleSupport(game = g) {',code+'  function round3EligibleSupport(game = g) {');
  game=swap(game,'      (rules.round3Support !== undefined && (rules.round3Support !== 1 || rules.round3Growth !== "routebalance")) ||',
    '      (rules.round3Support !== undefined && (rules.round3Support !== 1 || rules.round3Growth !== "routebalance")) ||\n'+
    '      (rules.lateBalance !== undefined && (!Object.hasOwn(lateFlags,rules.lateBalance) || rules.round3Support !== 1)) ||');
  game=swap(game,'    delete g.rules.round3Support;','    delete g.rules.round3Support;\n    delete g.rules.lateBalance;');
  game=swap(game,'    if (runRules().runSeconds > 180 && g.p.hp / g.p.maxhp < 0.35) {',
    '    const repairThreshold = lateRule("recommend") ? .60 : .35;\n    if (runRules().runSeconds > 180 && g.p.hp / g.p.maxhp < repairThreshold) {');
  game=swap(game,'        const recommendation = round2Offer(ordinary, candidates, picks, picks.length);',
    '        const defense = picks.length === 2 ? lateRecommendation(candidates) : null;\n'+
    '        const recommendation = defense || round2Offer(ordinary, candidates, picks, picks.length);');
  game=swap(game,'        add(chosen === guided || (recommendation && !round2Fire)',
    '        add(defense ? {...defense, defenseRecommended:true}\n          : chosen === guided || (recommendation && !round2Fire)');
  game=swap(game,'    if (g.active.drone || g.fused.thunderhive) {','    if (g.fused.thunderhive && lateRule("intercept")) lateIntercept(dt);\n    if (g.active.drone || g.fused.thunderhive) {');
  game=swap(game,'            if (g.fused.blastwheel)\n              blast(x, y,',
    '            if (g.fused.blastwheel && lateRule("push")) lateBladePush(enemy);\n            if (g.fused.blastwheel)\n              blast(x, y,');
  game=swap(game,'          ["boss", "elite"].includes(enemy.t) ? 0.08 : well.fused && round3("routebalance") ? .58 : .35,',
    '          ["boss", "elite"].includes(enemy.t) ? 0.08 : well.fused && lateRule("gravity") ? .71 : well.fused && round3("routebalance") ? .58 : .35,');
  game=swap(game,'      shot.x += shot.vx * dt;\n      shot.y += shot.vy * dt;\n      shot.t -= dt;\n      if (\n        shot.kind === "siege"',
    '      const travelScale = g.fused.eventhorizon && lateRule("gravity") ? lateWellSpeed(shot,dt) : 1;\n'+
    '      shot.x += shot.vx * dt * travelScale;\n      shot.y += shot.vy * dt * travelScale;\n      shot.t -= dt;\n      if (\n        shot.kind === "siege"');
  game=swap(game,'    if (assaultCombat()) amount *= 1 + Math.max(0, g.time - 300) / 1800;',
    '    if (assaultCombat()) amount *= 1 + Math.max(0, g.time - 300) / 1800;\n'+
    '    if (lateRule("pace")) amount *= 1 - .14 * clamp((g.time-450)/240,0,1);');
  game=swap(game,'        (followUp?.intervalScale ?? 1);',
    '        (followUp?.intervalScale ?? 1) *\n        (lateRule("pace") ? 1 + .15 * clamp((g.time-480)/225,0,1) : 1);');
  return game;
}

module.exports = {flags,tune};
