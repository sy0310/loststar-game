/* The chain links already exist in the engine; only their presentation is recorded here. */
(function (root) {
  "use strict";
  const banks = new WeakMap();
  const links = new WeakMap();
  const paired = root.SurvivorBuild.ev03Visual === "capacitor";
  const TAU = Math.PI * 2;
  const art = () => root.SurvivorArt;
  const still = () => root.SurvivorRC321.reducedMotion();
  const clamp = value => Math.min(1, Math.max(0, value));

  function equipped(game) {
    return game.evolved.arc === "chainstorm" && !game.fused.thunderhive;
  }

  function turnBearing(state, time) {
    const turn = state.turn;
    if (!turn || still()) return state.bearing;
    const t = clamp((time - turn.time) / turn.duration);
    return turn.from + turn.delta * t * t * (3 - 2*t);
  }

  function offset(point, dx, dy, angle) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return { x: point.x + dx*cos - dy*sin, y: point.y + dx*sin + dy*cos };
  }

  function origin(game, point) {
    return offset(point, -18.5, 4, game.facing);
  }

  function record(game, bolt, index, targetId) {
    if (index === 0) {
      let state = banks.get(game);
      if (!state || state.targetId !== targetId) {
        // Use the firing-time world bearing, never a moving point during cooldown.
        const base = origin(game, {x:bolt.x1, y:bolt.y1});
        const goal = Math.atan2(bolt.y2 - base.y, bolt.x2 - base.x);
        const from = state ? turnBearing(state, game.time) : goal;
        const delta = Math.atan2(Math.sin(goal - from), Math.cos(goal - from));
        state = {
          targetId, bearing: from + delta,
          turn: state && Math.abs(delta) > .001
            ? {from, delta, time:game.time, duration:.1 + .025*Math.abs(delta)}
            : null,
        };
        banks.set(game, state);
      }
      state.firedAt = game.time;
    }
    links.set(bolt, {index});
  }

  function mount(game, point) {
    const base = origin(game, point);
    const state = banks.get(game);
    const bearing = state ? turnBearing(state, game.time) : game.facing - Math.PI/2;
    return {
      origin:base, bearing,
      tip:offset(base, paired ? 15.4 : 16.5, 0, bearing),
    };
  }

  function hardware(ctx, game, point, _project, alpha) {
    const event = banks.get(game);
    const age = event ? game.time-event.firedAt : Infinity;
    const quiet = still();
    const firing = age >= 0 && age < .14;
    const device = mount(game, point);
    const angle = device.bearing + Math.PI/2;
    const frame = quiet ? 0 : firing ? 2 : game.attackClock.arc < .19 ? 1 : 0;
    art().draw(ctx, "ev03_saddle", device.origin.x, device.origin.y, {angle:game.facing, alpha});
    art().draw(ctx, "ev03_emitter", device.origin.x, device.origin.y, {angle, alpha, frame});
    if (firing) art().draw(ctx, "ev03_contact", device.tip.x, device.tip.y, {
      angle, frame:quiet ? 0 : Math.min(2,Math.floor(age*20)), scale:.57, alpha:alpha*(quiet?.55:1-age*3),
    });
  }

  function vertex(start, dx, dy, length, steps, phase, index, step, offsetScale=1) {
    const fraction = step/steps;
    const sign = (step+index)%2 ? 1 : -1;
    const band = 2.7 + (step*7+index*3)%3;
    const flicker = Math.sin(step*2.12+phase+index)*1.45;
    const span = (step===0 || step===steps) ? 0 : (sign*band+flicker)*Math.min(1,length/42)*offsetScale;
    return {x:Math.round(start.x+dx*fraction-dy/length*span), y:Math.round(start.y+dy*fraction+dx/length*span)};
  }

  function trace(ctx, start, end, dx, dy, length, steps, phase, index, offsetScale, lead) {
    ctx.beginPath();
    ctx.moveTo(lead?.x ?? start.x, lead?.y ?? start.y);
    if (lead) ctx.lineTo(start.x, start.y);
    for (let step = 1; step < steps; step++) {
      const point = vertex(start,dx,dy,length,steps,phase,index,step,offsetScale);
      ctx.lineTo(point.x,point.y);
    }
    ctx.lineTo(end.x,end.y);
  }

  function drawArc(ctx, game, bolt, project) {
    const link = links.get(bolt);
    if (!link) return false;
    const end = project(bolt.x2, bolt.y2);
    const device = link.index === 0 ? mount(game, project(game.p.x, game.p.y)) : null;
    const leadLength = device ? Math.min(7, Math.hypot(end.x - device.tip.x, end.y - device.tip.y) * .26) : 0;
    // The short throat follows the visibly turning electrode. The leg still ends at
    // the real target in the same render frame, including throughout a change of aim.
    const start = device
      ? offset(device.tip, leadLength, 0, device.bearing)
      : project(bolt.x1, bolt.y1);
    const dx = end.x-start.x, dy = end.y-start.y, length = Math.hypot(dx,dy) || 1;
    const quiet = still(), age = .22-bolt.t, alpha = clamp(bolt.t/.22);
    const steps = Math.max(2,Math.min(10,Math.ceil(length/(paired?15:18))));
    const phase = quiet ? 0 : Math.floor(age*32) % 7;
    ctx.save();
    ctx.lineJoin = "bevel";
    ctx.globalAlpha = alpha;
    trace(ctx,start,end,dx,dy,length,steps,phase,link.index,1,device?.tip);
    ctx.strokeStyle = paired ? "#554a95" : "#234b88";
    ctx.lineWidth = paired ? 4 : 5;
    ctx.stroke();
    ctx.strokeStyle = paired ? "#aaabef" : "#52c5ef";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "#e6f9ff";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (paired && !quiet && length > 32) {
      trace(ctx,start,end,dx,dy,length,steps,phase,link.index,-.64,device?.tip);
      ctx.globalAlpha = alpha*.79;
      ctx.strokeStyle = "#91a9fa";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (!quiet && length > 25) {
      const travel = clamp((age-.014*link.index)/.122);
      if (travel>0 && travel<1) {
        const along=travel*steps, step=Math.floor(along), fraction=along-step;
        const from=vertex(start,dx,dy,length,steps,phase,link.index,step);
        const to=vertex(start,dx,dy,length,steps,phase,link.index,step+1);
        const x = Math.round(from.x+(to.x-from.x)*fraction);
        const y = Math.round(from.y+(to.y-from.y)*fraction);
        ctx.globalAlpha = Math.min(1,alpha*1.36);
        ctx.fillStyle = paired ? "#e0dbff" : "#e6fcff";
        ctx.fillRect(x-1,y-1,3,3);
      }
    }
    ctx.restore();
    art().draw(ctx, "ev03_contact", end.x,end.y,{
      frame:quiet?0:Math.min(3,Math.max(0,Math.floor(age*22))), alpha:quiet?alpha*.56:alpha,
      angle:Math.atan2(dy,dx)+TAU/4, scale:paired?.78:.84,
    });
    return true;
  }

  root.SurvivorEV03 = { equipped, record, hardware, drawArc };
})(globalThis);
