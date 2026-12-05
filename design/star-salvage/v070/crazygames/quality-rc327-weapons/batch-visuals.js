/* Presentation only; use the equipped state, existing world anchors, and real skill events. */
(function (root) {
  "use strict";
  const TAU = Math.PI*2;
  const second = root.SurvivorBuild.batchThree === "B";
  const repaired = new WeakMap();
  const opticalHits = new WeakMap();
  const art = () => root.SurvivorArt;
  const reduced = () => root.SurvivorRC321.reducedMotion();
  const basePrism = game => game.active.prism && !game.evolved.prism && !game.fused.eventhorizon;

  function node(ctx, point, heading, energized) {
    art().draw(ctx,"rc327_prism",point.x,point.y,{angle:heading,frame:energized?1:0});
  }

  function crystal(ctx, point, heading, time) {
    if (!reduced()) {
      ctx.save();
      ctx.translate(point.x,point.y);
      ctx.rotate(heading);
      ctx.fillStyle = second ? "#ffd198" : "#ef90d7";
      ctx.globalAlpha = .54;
      ctx.fillRect(-14,second?-3:-1,7,1);
      ctx.fillRect(-11,second?3:1,5,1);
      ctx.restore();
    }
    art().draw(ctx,"rc327_crystal",point.x,point.y,{angle:heading+Math.PI/2,frame:reduced()?0:Math.floor(time*18)%2});
  }

  function onPrismHit(game, enemy) {
    let hits = opticalHits.get(game);
    if (!hits) {
      hits = [];
      opticalHits.set(game,hits);
    }
    hits.push({x:enemy.x,y:enemy.y,time:game.time});
    if (hits.length > 10) hits.shift();
  }

  function prismHits(ctx, game, toScreen) {
    const hits = opticalHits.get(game);
    if (!hits) return;
    ctx.save();
    for (const hit of hits) {
      const age = (game.time-hit.time)/.16;
      if (age >= 1) continue;
      const point = toScreen(hit.x,hit.y);
      const distance = reduced()?6:5+10*age;
      ctx.globalAlpha = .84*(1-age);
      ctx.fillStyle = second ? "#ffbb8f" : "#f393e0";
      const rays = second?3:4;
      for (let ray=0;ray<rays;ray++) {
        const direction = ray*TAU/rays+Math.PI/4;
        const x = Math.round(point.x+Math.cos(direction)*distance);
        const y = Math.round(point.y+Math.sin(direction)*distance);
        ctx.fillRect(x,y,2,2);
      }
    }
    ctx.restore();
  }

  function gravity(ctx, point, well) {
    const age = well.max-well.t;
    const pulse = (1 - Math.min(.3,Math.max(0,well.clock))/.3);
    const opacity = Math.min(1,age*12,well.t*7);
    const stable = reduced();
    const radius = well.radius;
    ctx.save();
    ctx.translate(point.x,point.y);
    ctx.globalAlpha = .60*opacity;
    ctx.strokeStyle = second ? "#a78cdf" : "#b39ae8";
    ctx.lineWidth = 1;
    const sections = second ? 4 : 3;
    ctx.beginPath();
    for (let arm=0;arm<sections;arm++) {
      const sector=TAU/sections;
      const start=arm*sector+.14;
      ctx.moveTo(Math.cos(start)*radius,Math.sin(start)*radius);
      ctx.arc(0,0,radius,start,start+sector-.28);
    }
    ctx.stroke();
    ctx.globalAlpha = (.41-.23*pulse)*opacity;
    ctx.strokeStyle = second ? "#d6a0dd" : "#c6a1f3";
    const reach = radius*(stable?.69:.88-pulse*.55);
    ctx.beginPath();
    for (let arm=0;arm<sections;arm++) {
      const sector=TAU/sections;
      const start=arm*sector+.44;
      ctx.moveTo(Math.cos(start)*reach,Math.sin(start)*reach);
      ctx.arc(0,0,reach,start,start+sector-.88);
    }
    ctx.stroke();
    ctx.restore();
    art().draw(ctx,"rc327_gravity",point.x,point.y,{
      angle:stable?0:age*(second?-.65:.9),frame:stable?1:pulse>.70?2:pulse>.36?1:0,
      alpha:.78*opacity,
    });
  }

  function onRepair(game) { repaired.set(game,game.time); }

  function repair(ctx, game) {
    const pumping = game.time-(repaired.get(game)??-20) < .085 && game.p.hp < game.p.maxhp;
    const still = reduced();
    const cycle = Math.floor(game.time*13)%2;
    art().draw(ctx,"rc327_repairpod",-24,15,{frame:pumping?1+(still?0:cycle):0});
    if (!pumping) return;
    ctx.save();
    ctx.strokeStyle = second ? "#74e0c2" : "#a5edb8";
    ctx.lineWidth = 1;
    ctx.globalAlpha = still?.56:.43+cycle*.22;
    for (const sign of [-1,1]) {
      const y = 15+sign*3;
      const target = sign === -1 ? -9 : 5;
      ctx.beginPath();
      ctx.moveTo(-14,y);
      ctx.lineTo(-11,12);
      ctx.lineTo(target,12);
      ctx.stroke();
      ctx.fillStyle = "#e0ffe8";
      const travel = still?1:(game.time*5)%1;
      ctx.fillRect(Math.round(-11+(target+11)*travel),11,2,2);
    }
    ctx.restore();
  }

  root.SurvivorRC327 = {basePrism,node,crystal,onPrismHit,prismHits,gravity,onRepair,repair};
})(globalThis);
