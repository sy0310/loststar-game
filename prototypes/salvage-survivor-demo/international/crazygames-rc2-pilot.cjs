/* Offline controller only. Neither the fixed package nor the candidate imports it. */
const { aware } = require("./crazygames-round4-strategies.cjs");
const { inputDirections } = require("../tests/capture-v065.cjs");

const visitor = enemy => enemy.t === "courier" || enemy.t === "watcher";
const special = enemy => enemy.t === "elite" || enemy.t === "boss" || visitor(enemy);

function chase(g, enemy, balance, time, arms = []) {
  const assault = g.rules.combatVersion >= 3;
  const clock = g.r5.phase === "endless" && g.rules.r5Growth === "EG2R" ? Math.min(3600,time) : time;
  const {lateSpeedAfter,lateSpeedScale} = balance.assault;
  const carve = g.r5.phase === "endless" && arms.includes("T1") && !special(enemy)
    ? Math.max(0,clock - 1350) * lateSpeedScale * .55 : 0;
  return (1 + Math.min(300,time) / 1000) *
    (assault ? 1 + Math.max(0,clock - lateSpeedAfter)*lateSpeedScale - carve : 1);
}

function velocity(g, enemy, balance, view, time, arms, gap, slow, charge, recovery, warn) {
  let heading = Math.atan2(g.p.y-enemy.y,g.p.x-enemy.x);
  if ((["ranger","sentinel","watcher"].includes(enemy.t) || enemy.eliteProfile === "warden") &&
      gap < (enemy.t === "watcher" ? 130 : 175)) heading += Math.PI;
  else if (enemy.t === "minelayer" || enemy.t === "courier")
    heading += gap < 145 ? Math.PI*.65 : Math.sin(time+enemy.phase)*.35;
  else if (enemy.t === "wisp") heading += Math.sin(time*2.5+enemy.phase)*.5;
  let speed = enemy.speed * chase(g,enemy,balance,time,arms) * (1-slow);
  if (recovery > 0 && charge <= 0) speed *= .4;
  if (special(enemy) && gap > Math.min(view.width,view.height)*.38) speed *= 4;
  if (charge > 0) { heading = enemy.chargeAngle; speed = 350; }
  if (warn > 0) speed *= .35;
  return {x:Math.cos(heading)*speed,y:Math.sin(heading)*speed};
}

function trajectory(g, enemy, balance, view, samples, coarse, arms) {
  let x=enemy.x, y=enemy.y, t=0;
  let delay = enemy.disabled || 0;
  if (visitor(enemy)) delay = Math.max(delay,1.6-(enemy.arrivalAge||0));
  if (coarse) {
    x = Math.round(x/6)*6; y = Math.round(y/6)*6;
    delay = Math.round(delay*5)/5;
  }
  const body = {...enemy,x,y};
  const wells=g.wells || [];
  return samples.map(horizon => {
    while (t < horizon-1e-7) {
      const dt = Math.min(coarse ? .14 : .09,horizon-t);
      if (t+dt <= delay) { t+=dt; continue; }
      const begin = Math.max(t,delay);
      const moving = t+dt-begin;
      let slow = t===0 ? enemy.gravitySlow || 0 : 0;
      for (const well of wells) {
        if (well.t <= t) continue;
        const dx=well.x-body.x, dy=well.y-body.y, gap=Math.hypot(dx,dy);
        if (gap >= well.radius) continue;
        const elastic = enemy.t==="elite" || enemy.t==="boss";
        slow=Math.max(slow,elastic?.08:well.fused?.71:.35);
        if (!gap) continue;
        const pull=Math.min(gap,moving*(elastic?18:well.evolved||well.fused?115:75));
        body.x+=dx/gap*pull; body.y+=dy/gap*pull;
      }
      const gap = Math.hypot(g.p.x-body.x,g.p.y-body.y);
      const charge = Math.max(0,(enemy.charge||0)-begin);
      const recovery = Math.max(0,(enemy.recovery||0)-begin);
      const screenX = body.x-g.camera.x+view.width/2, screenY = body.y-g.camera.y+view.height/2;
      const visible = !special(enemy) || (screenX>15 && screenX<view.width-15 && screenY>215 && screenY<view.height-30);
      const warn = visible && gap<380 ? Math.max(0,(enemy.warn||0)-begin) : 0;
      const v=velocity(g,body,balance,view,g.time+begin,arms,gap,slow,charge,recovery,warn);
      body.x+=v.x*moving; body.y+=v.y*moving;
      t+=dt;
    }
    return {x:body.x,y:body.y};
  });
}

function control(job,balance,fallback) {
  if (job.pilot==="V0") return fallback;
  const coarse = job.pilot==="V2";
  return (g,previous,view) => {
    if (g.r5.phase!=="endless") return fallback(g,previous,view);
    const samples = coarse ? [.18,.36] : [.18,.36,.59];
    const rank=g.r5.upgrades.r5Drive || 0;
    const shipSpeed=g.p.speed*(1+.025*(1-Math.pow(.78,rank))/.22);
    const direction=aware(g,previous,true,view,{
      samples,shipSpeed,enemy:enemy=>trajectory(g,enemy,balance,view,samples,coarse,job.arms)
    });
    const keys=Object.fromEntries((inputDirections[direction]||[]).map(key=>[key,true]));
    return {direction,interval:coarse?.62:.35,keys};
  };
}

module.exports = { chase, control, trajectory, velocity };
