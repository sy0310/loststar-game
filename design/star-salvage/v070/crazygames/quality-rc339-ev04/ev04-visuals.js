/* EV04 draws only real accepted launches, flight samples and original blast events. */
(function (root) {
  "use strict";
  const heavy = root.SurvivorBuild.ev04Visual === "armored";
  const flight = new WeakMap();
  const launchMarks = new WeakMap();
  const rings = new WeakSet();
  const detonation = new WeakMap();
  const art = () => root.SurvivorArt;
  const still = () => root.SurvivorRC321.reducedMotion();
  const clamp = n => Math.min(1,Math.max(0,n));
  const TAU = Math.PI * 2;

  function isEV04(shot) {
    return shot.kind === "missile" && (shot.evolvedAtLaunch === true || flight.has(shot));
  }

  function launch(game,shot) {
    flight.set(shot,{points:[], sampledAt:game.time});
    let marks=launchMarks.get(game);
    if (!marks) {
      marks=[];
      launchMarks.set(game,marks);
    }
    if (marks.length>=8) marks.shift();
    marks.push({x:shot.x,y:shot.y,time:game.time,bearing:Math.atan2(shot.vy,shot.vx)});
  }

  function sample(game,shot) {
    if (!isEV04(shot)) return;
    let trace=flight.get(shot);
    if (!trace) {
      trace={points:[],sampledAt:game.time-.03};
      flight.set(shot,trace);
    }
    if (game.time-trace.sampledAt<.024) return;
    trace.sampledAt=game.time;
    if (trace.points.length>=8) trace.points.shift();
    trace.points.push({x:shot.x,y:shot.y,time:game.time,bearing:Math.atan2(shot.vy,shot.vx)});
  }

  function missile(ctx,game,shot,point,bearing,project) {
    if (!isEV04(shot)) return false;
    const quiet=still();
    const nozzle=heavy?16.45:17.3;
    if (!quiet) {
      const trail=flight.get(shot)?.points || [];
      ctx.save();
      for (const mark of trail) {
        const age=game.time-mark.time;
        if (age<.025||age>.23) continue;
        const p=project(mark.x-Math.cos(mark.bearing)*nozzle,mark.y-Math.sin(mark.bearing)*nozzle);
        ctx.globalAlpha=(1-age/.23)*(heavy?.68:.48);
        ctx.fillStyle=heavy?"#ac5547":"#c77961";
        ctx.fillRect(p.x-1,p.y-1,age<.11?3:2,age<.11?3:2);
        if (age<.095) {
          ctx.fillStyle="#ffd494";
          ctx.fillRect(p.x,p.y,1,2);
        }
      }
      ctx.restore();
    }
    const angle=bearing+Math.PI/2;
    art().draw(ctx,"ev04_plume",point.x-Math.cos(bearing)*nozzle,
      point.y-Math.sin(bearing)*nozzle,{
        angle, frame:quiet?0:Math.floor(game.time*25)%3, alpha:quiet?.57:.95,
      });
    art().draw(ctx,"ev04_body",point.x,point.y,{angle});
    return true;
  }

  function flashes(ctx,game,project) {
    const quiet=still();
    for (const event of launchMarks.get(game)||[]) {
      const age=(game.time-event.time)/.1;
      if (age<0||age>=1) continue;
      const point=project(event.x,event.y);
      art().draw(ctx,"ev04_launch",point.x,point.y,{
        angle:event.bearing+Math.PI/2,frame:quiet?0:Math.floor(age*3),alpha:(1-age)*(quiet?.55:.94),
      });
    }
  }

  function contact(ring,burst,radius) {
    if (ring) rings.add(ring);
    if (burst) detonation.set(burst,radius);
  }

  function drawRing(ctx,effect,point) {
    if (!rings.has(effect)) return false;
    const age=clamp(1-effect.t/effect.max), quiet=still();
    const rim=Math.max(0,effect.to*(quiet?.55:Math.min(1,age*1.12))-2);
    if (rim<=0) return true;
    ctx.save();
    ctx.globalAlpha=(1-age)*(quiet?.24:.7);
    ctx.strokeStyle=heavy?"#e08565":"#f0b278";
    ctx.lineWidth=heavy?3:2;
    ctx.beginPath();
    if (heavy&&!quiet) {
      for (let i=0;i<7;i++) {
        const from=i*TAU/7+.13;
        ctx.moveTo(point.x+Math.cos(from)*rim,point.y+Math.sin(from)*rim);
        ctx.arc(point.x,point.y,rim,from,from+.59);
      }
    } else {
      ctx.arc(point.x,point.y,rim,0,TAU);
    }
    ctx.stroke();
    if (!quiet) {
      ctx.globalAlpha=(1-age)*.51;
      ctx.strokeStyle="#fff0bd";
      ctx.lineWidth=1;
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  function drawImpact(ctx,effect,point) {
    const radius=detonation.get(effect);
    if (!radius) return false;
    const quiet=still(), age=clamp(1-effect.t/effect.max);
    art().draw(ctx,"ev04_impact",point.x,point.y,{
      frame:quiet?2:Math.min(5,Math.floor(age*6)),
      scale:radius/68*(heavy?1.28:1.12),alpha:(1-age*.66)*(quiet?.55:1),
    });
    return true;
  }

  root.SurvivorEV04={launch,sample,missile,flashes,contact,drawRing,drawImpact};
})(globalThis);
