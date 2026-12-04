const { choose, pressure, routeScore } = require("./crazygames-round2-growth-probe.cjs");
const { steer } = require("../tests/capture-v065.cjs");

function defense(option, g) {
  const hull = g.p.hp / g.p.maxhp;
  const values = {
    repair: hull < .95 ? 15 + (1 - hull) * 90 : 0,
    repairpod: g.active.repairpod ? 40 : 55,
    armor: 30,
    shield: g.fused.ionbastion ? 10 : g.active.shield ? 24 : 44,
    reserveShield: g.p.shield ? 0 : 28 + (1 - hull) * 32,
    reactiveaegis: 60,
  };
  if (option.grants)
    return option.grants.reduce((sum, item) => sum + (values[item.id] || 0) * .6, 0);
  return values[option.id] || 0;
}

function select(strategy, g, policy, random, route) {
  if (strategy === "postFusion" && !g.fused[route.id]) return choose(g, policy, random, route);
  const health = g.p.hp / g.p.maxhp;
  let best = -Infinity;
  let index = 0;
  for (const [i, option] of g.presented.entries()) {
    const target = routeScore(option,g,route);
    const urgency = strategy === "dynamic"
      ? health < .28 ? 2.9 : health < .62 ? 1.65 : .62
      : strategy === "postFusion" ? 1.65 : strategy === "defenseMix" ? .92 : 0;
    const defensive = g.time >= 75 ? defense(option,g) * urgency : 0;
    const after = strategy === "postFusion" && g.time < 280 ? .65 : 1;
    const score = target + pressure(option,g) * after + defensive +
      (option.recipeRecommended && strategy !== "routeOnly" ? 5 : 0);
    if (score > best) { best = score; index = i; }
  }
  return index;
}

function aware(g, previous, collect, view, forecast) {
  if (g.time < 300) return steer(g,previous,collect,view);
  const p = g.p;
  const health = p.hp/p.maxhp;
  const local = item => Math.abs(item.x-g.camera.x) < view.width*.53 &&
    Math.abs(item.y-g.camera.y) < view.height*.56;
  const enemies = g.enemy.filter(enemy => enemy.hp>0 && local(enemy) &&
    Math.abs(enemy.x-p.x)<330 && Math.abs(enemy.y-p.y)<330);
  const shots = g.enemyShots.filter(shot=>shot.t>0 && local(shot));
  const areas = g.hazards.filter(local);
  const samples = forecast?.samples || [.18,.36,.59];
  const shipSpeed = forecast ? forecast.shipSpeed : p.speed;
  let heal, scrap, opponent;
  let healD=240, scrapD=110, oppD=Infinity;
  for (const item of g.pickups) {
    if (item.t<=0 || !local(item)) continue;
    if (item.type!=="heal" && item.type!=="xp") continue;
    const d=Math.hypot(item.x-p.x,item.y-p.y);
    if (item.type==="heal" && d<healD) { heal=item; healD=d; }
    if (item.type==="xp" && d<scrapD && !item.magnetized) { scrap=item; scrapD=d; }
  }
  for (const enemy of enemies) {
    const d=Math.hypot(enemy.x-p.x,enemy.y-p.y);
    if (d<oppD) { opponent=enemy; oppD=d; }
  }
  const threats = enemies.map(enemy => {
    const heading=enemy.charge>0 ? enemy.chargeAngle : Math.atan2(p.y-enemy.y,p.x-enemy.x);
    const speed=enemy.charge>0?350:(enemy.speed||0)*(enemy.recovery>0?.52:1.12);
    return {vx:Math.cos(heading)*speed,vy:Math.sin(heading)*speed,enemy,
      positions:forecast?.enemy(enemy)};
  });
  let best=Infinity, direction=0;
  for (let i=0;i<9;i++) {
    const heading=i*Math.PI/4;
    const vx=i===8?0:Math.cos(heading)*shipSpeed, vy=i===8?0:Math.sin(heading)*shipSpeed;
    let risk=0;
    for (const [sample,dt] of samples.entries()) {
      const x=p.x+vx*dt,y=p.y+vy*dt;
      for (const {enemy,vx:evx,vy:evy,positions} of threats) {
        const gap=positions
          ? Math.hypot(x-positions[sample].x,y-positions[sample].y)-enemy.radius
          : Math.hypot(x-enemy.x-evx*dt,y-enemy.y-evy*dt)-enemy.radius;
        if (gap<19) risk+=2500+(19-gap)*28;
        else risk+=55*(40/Math.max(19,gap))**2;
      }
      for (const shot of shots) {
        if (shot.t<dt) continue;
        const rx=shot.x-p.x, ry=shot.y-p.y, dx=shot.vx-vx, dy=shot.vy-vy;
        const along=Math.min(dt,Math.max(0,-(rx*dx+ry*dy)/(dx*dx+dy*dy||1)));
        const gap=Math.hypot(rx+dx*along,ry+dy*along)-(shot.radius||3);
        if (gap<17) risk+=p.shield?720:2400;
        else risk+=20*(37/Math.max(17,gap))**2;
        if (shot.kind==="siege" && Math.hypot(x-shot.destinationX,y-shot.destinationY)<47) risk+=800;
      }
      for (const area of areas) {
        const d=Math.hypot(area.x-x,area.y-y);
        if (area.kind==="mine") {
          if (d<(area.radius||44)+25) risk+=area.stage==="fuse"?2300:1350;
          continue;
        }
        const age=area.age+dt;
        if (age>area.duration) continue;
        const a=area.heading||0, dx=x-area.x, dy=y-area.y;
        if (area.kind==="beam") {
          const sweep=a+(area.sweep||0)*age/area.duration;
          const forward=dx*Math.cos(sweep)+dy*Math.sin(sweep);
          if (forward>=-12 && forward<area.length+12 && Math.abs(-dx*Math.sin(sweep)+dy*Math.cos(sweep))<(area.width||10)/2+16)
            risk+=3000;
        } else if (area.kind==="pincer") {
          const travel=Math.max(0,Math.min(1,(age-area.warning)/(area.duration-area.warning)));
          const across=Math.abs(-dx*Math.sin(a)+dy*Math.cos(a));
          if (age>=area.warning-.15 && Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<140 &&
            Math.abs(across-(90-travel*56))<23) risk+=2800;
        } else if (area.kind==="shock" && Math.abs(d-area.radius*age/area.duration)<23 &&
          Math.abs(Math.atan2(Math.sin(Math.atan2(dy,dx)-area.opening),Math.cos(Math.atan2(dy,dx)-area.opening)))>.39)
          risk+=2600;
      }
    }
    const x=p.x+vx*.48, y=p.y+vy*.48;
    if (heal && health<.87) risk+=Math.hypot(x-heal.x,y-heal.y)*(1-health)*1.3;
    else if (scrap) risk+=Math.hypot(x-scrap.x,y-scrap.y)*.37;
    else if (opponent) {
      const optimum=g.fused.blastwheel?103:g.fused.thunderhive?182:g.fused.eventhorizon?208:165;
      risk+=Math.abs(Math.hypot(x-opponent.x,y-opponent.y)-optimum)*.42;
    }
    if (g.fused.eventhorizon) {
      // Stand outside the inside edge of an active well, where the prism has lanes to fire.
      for (const well of g.wells||[]) if (well.fused && well.t>.35) {
        const d=Math.hypot(x-well.x,y-well.y);
        risk+=d < well.radius*.6 ? (well.radius*.6-d)*.35 : 0;
      }
    }
    if(i===8) risk+=11;
    if(previous>=0 && previous<8 && i<8) risk+=(1-Math.cos((i-previous)*Math.PI/4))*5;
    if(risk<best) {best=risk; direction=i;}
  }
  return direction;
}

function controllers(job) {
  const hooks={};
  if (job.strategy) hooks.choose=(g,policy,random,route)=>select(job.strategy,g,policy,random,route);
  if (job.pilot==="aware") hooks.steer=aware;
  return hooks;
}
module.exports={controllers,aware,defense,select};
