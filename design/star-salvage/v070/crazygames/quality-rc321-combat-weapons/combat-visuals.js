/* Presentation state lives outside simulation, snapshots, and both RNG streams. */
(function (root) {
  "use strict";
  const shots = new WeakMap();
  const links = new WeakMap();
  const power = new WeakMap();
  const PI = Math.PI;
  const motion = root.matchMedia("(prefers-reduced-motion: reduce)");
  const reducedMotion = () => motion.matches || document.body.classList.contains("rc3-still");
  const clamp01 = n => Math.max(0, Math.min(1,n));
  const bearing = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
  const art = () => root.SurvivorArt;

  function panel(game) {
    let view = power.get(game);
    if (!view) {
      view = {drones:[]};
      power.set(game,view);
    }
    return view;
  }
  const cannonEquipped = game => Boolean(game.active.cannon && !game.evolved.cannon && !game.fused.ionbastion);
  const arcEquipped = game => Boolean(game.active.arc && !game.evolved.arc);

  function shot(game, bullet, nodes) {
    const direction = Math.atan2(bullet.vy,bullet.vx);
    if (bullet.kind==="pulse" && cannonEquipped(game)) {
      const view=panel(game);
      if (view.pulse?.time!==game.time) view.pulse={time:game.time};
    } else if (bullet.kind==="drone" && !game.evolved.drone && nodes) {
      const index = nodes.findIndex(node => node.x===bullet.x && node.y===bullet.y);
      if (index>=0) panel(game).drones[index]={time:game.time,direction};
      shots.set(bullet,true);
    }
  }

  function arc(game, bolt, first) {
    links.set(bolt,{first});
    if (first) panel(game).arc={time:game.time,target:{x:bolt.x2,y:bolt.y2}};
  }

  function screenOffset(point,x,y,angle) {
    const c=Math.cos(angle),s=Math.sin(angle);
    return {x:point.x+x*c-y*s,y:point.y+x*s+y*c};
  }

  function coilMount(game,point,project) {
    const base = screenOffset(point,-16,4,game.facing);
    const entry=panel(game).arc;
    const angle=entry && game.time-entry.time<.26 ? bearing(base,project(entry.target.x,entry.target.y)) : game.facing-PI/2;
    return {base,angle,tip:{x:base.x+Math.cos(angle)*8.5,y:base.y+Math.sin(angle)*8.5}};
  }

  function drawCannon(ctx,game,point,alpha,reduced) {
    const pulse=panel(game).pulse;
    const age=game.time-(pulse?.time ?? -1);
    const phase=age>=0 && age<.075 ? 2 : (game.attackClock.cannon || 0)<.16 ? 1 : 0;
    const direction=game.aim;
    art().draw(ctx,"rc321_cannon",point.x,point.y,{angle:direction+PI/2,alpha,frame:phase});
    if (phase===2) {
      // The central muzzle uses the same 15-world-pixel forward anchor as the live projectile.
      const tip={x:point.x+Math.cos(direction)*15,y:point.y+Math.sin(direction)*15};
      art().draw(ctx,"rc321_spark",tip.x,tip.y,{angle:direction+PI/2,scale:.8,frame:reduced?0:Number(age>.04),alpha});
    }
  }
  function drawCoil(ctx,game,point,project,alpha) {
    const mount=coilMount(game,point,project);
    const discharge=game.time-(panel(game).arc?.time ?? -1);
    const phase=discharge>=0 && discharge<.14 ? 2 : (game.attackClock.arc || 0)<.15 ? 1 : 0;
    art().draw(ctx,"rc321_arc",mount.base.x,mount.base.y,{angle:mount.angle+PI/2,alpha,frame:phase});
  }

  function drawDrone(ctx,game,point,node,index,reduced) {
    const event=panel(game).drones[index];
    const age=game.time-(event?.time ?? -1);
    const patrol=node.heading-PI/2;
    const swing=event ? Math.atan2(Math.sin(patrol-event.direction),Math.cos(patrol-event.direction)) : 0;
    const angle=(event ? event.direction+swing*clamp01((age-.22)/.45) : patrol)+PI/2;
    const firing=age>=0 && age<.1;
    const sprite=art();
    const hull=sprite.catalog.rc321_drone;
    const [mx,my]=hull.anchors.muzzle;
    for (const [x,y] of hull.anchors.nozzles) {
      const nozzle=screenOffset(point,(x-mx)*hull.drawScale,(y-my)*hull.drawScale,angle);
      sprite.draw(ctx,"rc321_nozzle",nozzle.x,nozzle.y,{angle,frame:reduced?0:(Math.floor(game.time*19)+index)%3,alpha:.74});
    }
    sprite.draw(ctx,"rc321_drone",point.x,point.y,{angle,frame:firing?2:event && age<.24?1:0});
    if (firing) sprite.draw(ctx,"rc321_spark",point.x,point.y,{angle,scale:.62,frame:reduced?0:Number(age>.055),alpha:.9});
  }

  function drawArc(ctx,game,bolt,project) {
    const link=links.get(bolt);
    if (!link) return false;
    const start=link.first
      ? coilMount(game,project(game.p.x,game.p.y),project).tip
      : project(bolt.x1,bolt.y1);
    const end=project(bolt.x2,bolt.y2);
    const dx=end.x-start.x,dy=end.y-start.y,r=Math.hypot(dx,dy) || 1;
    const steps=Math.max(2,Math.min(9,Math.ceil(r/19)));
    const age=.22-bolt.t,reduced=reducedMotion(),phase=reduced?0:Math.floor(age*37);
    const alpha=clamp01(bolt.t/.22);
    ctx.save();
    ctx.globalAlpha=alpha;
    ctx.beginPath();
    ctx.moveTo(start.x,start.y);
    for (let i=1;i<steps;i++) {
      const n=(i+phase)%4;
      const across=(n===0?-4:n===1?2:n===2?-2:4)*Math.min(1,r/48);
      ctx.lineTo(Math.round(start.x+dx*i/steps-dy/r*across),Math.round(start.y+dy*i/steps+dx/r*across));
    }
    ctx.lineTo(end.x,end.y);
    ctx.lineJoin="bevel";
    ctx.strokeStyle="#6144a3";ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle="#4bcdeb";ctx.lineWidth=2;ctx.stroke();
    ctx.strokeStyle="#e8efff";ctx.lineWidth=1;ctx.stroke();
    ctx.restore();
    art().draw(ctx,"rc321_spark",end.x,end.y,{scale:.82,alpha,frame:reduced?0:Math.min(2,Math.floor(age*14))});
    if (link.first) art().draw(ctx,"rc321_spark",start.x,start.y,{scale:.69,alpha,angle:bearing(start,end)+PI/2});
    return true;
  }

  root.SurvivorRC321={cannonEquipped,arcEquipped,shot,arc,drawCannon,drawCoil,drawDrone,drawArc,reducedMotion,
    hasArc:bolt=>links.has(bolt),
    droneTrail:bullet=>shots.has(bullet)};
})(globalThis);
