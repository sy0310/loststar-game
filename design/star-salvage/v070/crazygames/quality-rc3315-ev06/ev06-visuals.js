/* Pure presentation for the real shield charge, consumption and reaction hits. */
(function (root) {
  "use strict";
  const state = new WeakMap();
  const reactions = new WeakMap();
  const art = () => root.SurvivorArt;
  const reduce = () => root.SurvivorRC321.reducedMotion();

  function equipped(game) {
    return game.evolved.shield === "reactiveaegis" && !game.fused.ionbastion;
  }

  function recordReady(game) {
    if (equipped(game)) state.set(game,{ready:game.time});
  }

  function recordBlock(game,ring) {
    if (!equipped(game)) return;
    state.set(game,{loss:game.time,cooldown:game.p.shieldCooldown});
    if (ring) reactions.set(ring,game.facing);
  }

  function draw(ctx,game,point,alpha) {
    const quiet=reduce();
    const event=state.get(game);
    const age=game.time-(event?.ready??-Infinity);
    const lost=game.time-(event?.loss??-Infinity);
    const online=game.p.shield>0;
    const cooldown=game.p.shieldCooldown || 0;
    const near=event?.cooldown>0?cooldown/event.cooldown<.26:cooldown<.7;
    const angle=game.facing;
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const artFrame=online?(age<.20&&!quiet?2:1):!quiet&&(lost<.11||near)?2:0;
    for (const side of [-1,1]) {
      const x=18*side,y=9;
      art().draw(ctx,"ev06_generator",point.x+x*cos-y*sin,point.y+x*sin+y*cos,{
        angle:angle+side*.1,alpha:alpha*.91,frame:artFrame,
      });
    }
    if (online || lost<.15&&!quiet) {
      art().draw(ctx,"ev06_field",point.x,point.y,{
        angle,frame:online?(age<.18&&!quiet?1:0):2,
        alpha:online?(quiet?.64:age<.18?1:.84):.70*(1-lost/.15),
      });
    }
  }

  function drawReaction(ctx,ring,point) {
    const angle=reactions.get(ring);
    if (angle===undefined) return false;
    const progress=Math.max(0,Math.min(1,1-ring.t/ring.max));
    const quiet=reduce();
    if (progress>=.33) {
      art().draw(ctx,"ev06_pulse",point.x,point.y,{
        angle,frame:quiet?1:Math.min(3,Math.floor((progress-.33)*6)),
        scale:ring.to/112*(quiet?.65:progress),
        alpha:quiet?.38*(1-progress):.94*Math.pow(1-progress,.63),
      });
    }
    return true;
  }

  function drawImpact(ctx,point,age) {
    const quiet=reduce();
    art().draw(ctx,"ev06_impact",point.x,point.y,{
      frame:quiet?1:Math.min(2,Math.floor(age*3)),
      alpha:(1-age)*(quiet?.52:.93),
    });
  }

  root.SurvivorEV06={equipped,recordReady,recordBlock,draw,drawReaction,drawImpact};
})(globalThis);
