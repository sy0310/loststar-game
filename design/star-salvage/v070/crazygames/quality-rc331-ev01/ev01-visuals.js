/* EV01 uses live cooldown, existing beams and actual damage events. No simulation writes. */
(function (root) {
  "use strict";
  const segmented = root.SurvivorBuild.ev01Visual === "segmented";
  const events = new WeakMap();
  const legacyMuzzles = new WeakSet();
  const art = () => root.SurvivorArt;
  const reduced = () => root.SurvivorRC321.reducedMotion();
  const muzzle = segmented ? 28 : 33;
  const variant = segmented ? {
    sheath:"#594487", body:"#a093f4", plasma:"#e2d4ff", core:"#fff1ee",
  } : {
    sheath:"#155675", body:"#53d5f6", plasma:"#a3f0ff", core:"#fff5e6",
  };

  function equipped(game) {
    return game.evolved.cannon === "piercebeam" && !game.fused.ionbastion;
  }

  function turret(ctx, game, point, alpha, cooldown) {
    const still = reduced();
    const flash = game.beams.some(beam => beam.source === "piercebeam" && beam.t > .094);
    const charge = 1 - Math.min(1,Math.max(0,(game.attackClock.cannon ?? cooldown)/cooldown));
    const frame = still ? 0 : flash ? 3 : charge >= .72 ? 2 : charge >= .34 ? 1 : 0;
    art().draw(ctx,"ev01_turret",point.x,point.y-1,{
      angle:game.aim+Math.PI/2,frame,alpha,
    });
  }

  function stroke(ctx, x1, y1, x2, y2, color, width) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath();
    ctx.moveTo(x1,y1);
    ctx.lineTo(x2,y2);
    ctx.stroke();
  }

  function beam(ctx, actual, start, end) {
    const dx=end.x-start.x, dy=end.y-start.y, length=Math.hypot(dx,dy);
    if(length<=muzzle) return;
    const still=reduced();
    const life=Math.min(1,actual.t/.16);
    const origin=muzzle+(still?0:(1-life)*2);
    ctx.save();
    ctx.translate(start.x,start.y);
    ctx.rotate(Math.atan2(dy,dx));
    ctx.globalAlpha=(.34+.66*life)*(still?.66:1);
    if(!still) {
      stroke(ctx,origin,0,length,0,variant.sheath,segmented?17:16);
      stroke(ctx,origin,0,length,0,variant.body,segmented?9*life+2:7*life+2);
      if(segmented) {
        for(let step=34;step<length-8;step+=58) {
          const rise=3+5*life;
          stroke(ctx,step+8,-rise,step+1,-rise*.48,variant.plasma,2);
          stroke(ctx,step+8,rise,step+1,rise*.48,variant.plasma,2);
        }
      } else {
        stroke(ctx,origin,-2,length,-1,variant.plasma,1.6);
        stroke(ctx,origin,2,length,1,variant.plasma,1.6);
      }
    }
    stroke(ctx,origin,0,length,0,variant.core,still?3:2.5+2*life);
    if(!still&&life>.43) {
      art().draw(ctx,"ev01_contact",origin+1,0,{
        frame:Math.min(2,Math.floor((1-life)*5)),alpha:.83*life,scale:.9,
      });
    }
    ctx.restore();
  }

  function hit(game, enemy) {
    let marks=events.get(game);
    if(!marks) {
      marks=[];
      events.set(game,marks);
    }
    if(marks.length>=32) marks.shift();
    marks.push({x:enemy.x,y:enemy.y,time:game.time,aim:game.aim});
  }

  function hits(ctx,game,project) {
    const marks=events.get(game);
    if(!marks) return;
    const still=reduced();
    for(const mark of marks) {
      const age=(game.time-mark.time)/.16;
      if(age<0||age>=1) continue;
      const point=project(mark.x,mark.y);
      art().draw(ctx,"ev01_contact",point.x,point.y,{
        angle:mark.aim,frame:still?0:Math.min(3,Math.floor(age*4)),alpha:(1-age)*(still?.55:1),
      });
    }
  }

  root.SurvivorEV01={equipped,turret,beam,hit,hits,
    hideOldMuzzle:effect=>legacyMuzzles.add(effect),
    oldMuzzleHidden:effect=>legacyMuzzles.has(effect),
  };
})(globalThis);
