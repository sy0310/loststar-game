/* Presentation-only feedback for the locked third-batch loadout. */
(function (root) {
  "use strict";
  const prior = root.SurvivorRC327;
  const gravityWells = game => game.wells || [];
  const repaired = new WeakMap();
  const traces = new WeakMap();
  const opticalEvents = new WeakMap();
  const art = () => root.SurvivorArt;
  const reduced = () => root.SurvivorRC321.reducedMotion();
  const tau = 2*Math.PI;

  function optical(game, kind, x, y, angle) {
    let list = opticalEvents.get(game);
    if (!list) {
      list=[];
      opticalEvents.set(game,list);
    }
    list.push({kind,x,y,angle,time:game.time});
    if (list.length>24) list.shift();
  }

  function launched(game,shot,heading) {
    traces.set(shot,{points:[{x:shot.x,y:shot.y}],time:game.time});
    optical(game,"launch",shot.x,shot.y,heading);
  }

  function onPrismHit(game,enemy) {
    optical(game,"hit",enemy.x,enemy.y,0);
  }

  function crystal(ctx,game,shot,point,heading,toScreen) {
    let trace=traces.get(shot);
    const still=reduced();
    if (!still) {
      if (!trace) {
        trace={points:[{x:shot.x,y:shot.y}],time:game.time};
        traces.set(shot,trace);
      }
      if (trace.time!==game.time) {
        trace.points.push({x:shot.x,y:shot.y});
        trace.time=game.time;
        if (trace.points.length>4) trace.points.shift();
      }
      ctx.save();
      ctx.lineWidth=1;
      for(let idx=1;idx<trace.points.length;idx++) {
        const a=toScreen(trace.points[idx-1].x,trace.points[idx-1].y);
        const b=toScreen(trace.points[idx].x,trace.points[idx].y);
        if (Math.hypot(a.x-b.x,a.y-b.y)>26) continue;
        ctx.globalAlpha=.29+.16*idx;
        ctx.strokeStyle=idx===trace.points.length-1?"#ff9cde":"#9c72bf";
        ctx.beginPath();
        ctx.moveTo(a.x,a.y);
        ctx.lineTo(b.x,b.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    art().draw(ctx,"rc327_crystal",point.x,point.y,{
      angle:heading+Math.PI/2,frame:still?0:Math.floor(game.time*18)%2,
    });
  }

  function prismHits(ctx,game,toScreen) {
    const events=opticalEvents.get(game);
    if (!events) return;
    const still=reduced();
    ctx.save();
    for(const effect of events) {
      const firing=effect.kind==="launch";
      const age=(game.time-effect.time)/(firing?.12:.205);
      if(age<0||age>=1) continue;
      const point=toScreen(effect.x,effect.y);
      ctx.save();
      ctx.translate(point.x,point.y);
      const spread=still?5:3+age*13;
      ctx.rotate(firing?effect.angle:Math.PI/6);
      ctx.globalAlpha=.88*(1-age);
      ctx.strokeStyle=firing?"#f9d5ef":"#e581d8";
      ctx.lineWidth=1;
      ctx.beginPath();
      if(firing) {
        // At the actual orb exit: two short opening wings and a forward edge.
        ctx.moveTo(-3,-spread*.5);
        ctx.lineTo(2,-2);
        ctx.lineTo(spread,0);
        ctx.lineTo(2,2);
        ctx.lineTo(-3,spread*.5);
      } else {
        // Triangular breakup with open edges. The enemy body remains visible between facets.
        for(let i=0;i<3;i++) {
          const a=i*tau/3;
          ctx.moveTo(Math.cos(a)*spread*.55,Math.sin(a)*spread*.55);
          ctx.lineTo(Math.cos(a+.16)*spread,Math.sin(a+.16)*spread);
          ctx.lineTo(Math.cos(a+.4)*spread*.72,Math.sin(a+.4)*spread*.72);
        }
      }
      ctx.stroke();
      ctx.fillStyle="#ffddf4";
      if(age<.43) ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    ctx.restore();
  }

  function gravity(ctx,point,well) {
    const age=well.max-well.t;
    const beat=Math.min(1,Math.max(0,1-well.clock/.3));
    const fade=Math.min(1,.55+age*9,well.t*7);
    const still=reduced();
    const edge=well.radius-1;
    ctx.save();
    ctx.translate(point.x,point.y);
    ctx.strokeStyle="#9a82cd";
    ctx.lineWidth=1;
    ctx.globalAlpha=.53*fade;
    ctx.beginPath();
    for(let index=0;index<12;index++) {
      const angle=index*tau/12;
      ctx.moveTo(Math.cos(angle)*edge,Math.sin(angle)*edge);
      ctx.arc(0,0,edge,angle,angle+.105);
    }
    ctx.stroke();

    if(!still) for(let i=0;i<9;i++) {
      const angle=i*tau/9+age*.58;
      const reach=edge*(.91-beat*.56);
      const x=Math.round(Math.cos(angle)*reach),y=Math.round(Math.sin(angle)*reach);
      ctx.globalAlpha=Math.sin(beat*Math.PI)*fade*.55;
      ctx.strokeStyle=i%3===0?"#efab83":"#bd99e9";
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(Math.round(Math.cos(angle+.095)*(reach+edge*.056)),
        Math.round(Math.sin(angle+.095)*(reach+edge*.056)));
      ctx.stroke();
      ctx.fillStyle="#ebcafa";
      ctx.fillRect(x,y,2,1);
    }
    ctx.restore();
    art().draw(ctx,"rc328_gravity",point.x,point.y,{
      angle:still?0:age*.42,frame:still?0:beat<.19?2:beat<.43?1:beat<.72?3:0,
      alpha:.96*fade,
    });
  }

  function baseGravityFields(ctx,game,toScreen) {
    for(const well of gravityWells(game)) {
      if(!well.evolved&&!well.fused) gravity(ctx,toScreen(well.x,well.y),well);
    }
  }

  function onRepair(game) {
    const state=repaired.get(game);
    if(!state||game.time-state.last>.085) repaired.set(game,{start:game.time,last:game.time});
    else state.last=game.time;
  }

  function repair(ctx,game) {
    const state=repaired.get(game);
    const elapsed=state?game.time-state.last:Infinity;
    const active=elapsed<.085&&game.p.hp<game.p.maxhp;
    const still=reduced();
    const phase=active?(still?.55:((game.time-state.start)*2.8)%1):0;
    const frame=active?(phase<.22?1:phase<.62?2:3):!still&&elapsed<.24?3:0;
    art().draw(ctx,"rc328_repairpod",-24,15,{frame});
    if(!active) return;
    ctx.save();
    ctx.lineWidth=1;
    for(const [dy,target] of [[-3,-9],[3,5]]) {
      const sourceX=-8, sourceY=15+dy;
      const elbowX=dy<0?-10:-5, elbowY=12;
      ctx.globalAlpha=.36;
      ctx.strokeStyle="#4fa389";
      ctx.beginPath();
      ctx.moveTo(sourceX,sourceY);
      ctx.lineTo(elbowX,elbowY);
      ctx.lineTo(target,elbowY);
      ctx.stroke();
      const travel=dy<0?phase:(phase+.34)%1;
      const x=Math.round(travel<.33?sourceX+(elbowX-sourceX)*travel/.33:elbowX+(target-elbowX)*(travel-.33)/.67);
      const y=Math.round(travel<.33?sourceY+(elbowY-sourceY)*travel/.33:elbowY);
      ctx.globalAlpha=.92;
      ctx.fillStyle="#aef7ce";
      ctx.fillRect(x,y,2,1);
      if(travel>.8) {
        ctx.fillStyle="#d4ffe7";
        ctx.fillRect(target,12,1,2);
      }
    }
    ctx.restore();
  }

  Object.assign(prior,{onPrismHit,prismHits,onRepair,repair});
  root.SurvivorRC328={launched,crystal,baseGravityFields};
})(globalThis);
