/* EV01 uses live cooldown, existing beams and actual damage events. No simulation writes. */
(function (root) {
  "use strict";
  const events = new WeakMap();
  const legacyMuzzles = new WeakSet();
  const art = () => root.SurvivorArt;
  const reduced = () => root.SurvivorRC321.reducedMotion();
  const muzzle = 34;

  function equipped(game) {
    return game.evolved.cannon === "piercebeam" && !game.fused.ionbastion;
  }

  function mountFrame(game, cooldown) {
    if (reduced()) return 0;
    if (game.beams.some(beam => beam.source === "piercebeam" && beam.t > .094)) return 3;
    const charge = 1 - Math.min(1, Math.max(0, (game.attackClock.cannon ?? cooldown) / cooldown));
    return charge >= .72 ? 2 : charge >= .34 ? 1 : 0;
  }

  function drawMount(ctx, game, point, alpha, cooldown, asset) {
    art().draw(ctx, asset, point.x, point.y - 1, {
      angle:game.aim + Math.PI / 2, frame:mountFrame(game, cooldown), alpha,
    });
  }

  function turret(ctx, game, point, alpha, cooldown) {
    drawMount(ctx, game, point, alpha, cooldown, "ev01_turret");
  }

  function breech(ctx, game, point, alpha, cooldown) {
    drawMount(ctx, game, point, alpha, cooldown, "ev01_breech");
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
    if (!still) {
      stroke(ctx, origin, 0, length, 0, "#155675", 14);
      stroke(ctx, origin, 0, length, 0, "#5bd9ff", 2 + 7 * life);
      if (life > .44) {
        // Short flashes stay beside the existing beam axis. There is no target-to-target path.
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = "#d8faff";
        const offset = (1 - life) * 31;
        for (let start = origin + 17 + offset, n = 0; start + 16 < length; start += 89, n++) {
          const side = n % 2 === 0 ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(start, 1.5 * side);
          ctx.lineTo(start + 5, 5 * side);
          ctx.lineTo(start + 9, 2.7 * side);
          ctx.lineTo(start + 16, 4 * side);
          ctx.stroke();
        }
      }
    }
    stroke(ctx, origin, 0, length, 0, "#f5fcff", still ? 3 : 2.5 + 2 * life);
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

  root.SurvivorEV01={equipped,breech,turret,beam,hit,hits,
    hideOldMuzzle:effect=>legacyMuzzles.add(effect),
    oldMuzzleHidden:effect=>legacyMuzzles.has(effect),
  };
})(globalThis);
