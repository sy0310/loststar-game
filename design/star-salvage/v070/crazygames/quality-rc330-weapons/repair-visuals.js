/* W09 presentation. Existing positive recovery events are the only animation entry. */
(function (root) {
  "use strict";
  const optic = root.SurvivorRC327;
  const mechanical = root.SurvivorBuild.repairVisual === "mechanical";
  const sessions=new WeakMap();
  const art=()=>root.SurvivorArt;
  const anchors=[{x:-9,y:12},{x:5,y:12}];
  const lerp=(from,to,t)=>from+(to-from)*t;

  function recovered(game) {
    const state=sessions.get(game);
    if (!state||game.time-state.last>.086) sessions.set(game,{start:game.time,last:game.time});
    else state.last=game.time;
  }

  function pod(ctx,frame,clipArms=false) {
    if (clipArms) {
      ctx.save();
      ctx.beginPath();
      // Keep the authored shell, right cheek, and battery, then replace arm overlays only.
      ctx.rect(-48,0,34,40);
      ctx.clip();
    }
    art().draw(ctx,"rc328_repairpod",-24,15,{frame});
    if (clipArms) ctx.restore();
  }

  function segment(ctx,a,b,lit) {
    const dx=b.x-a.x,dy=b.y-a.y;
    const length=Math.hypot(dx,dy);
    art().draw(ctx,"rc330_link",(a.x+b.x)/2,(a.y+b.y)/2,{
      angle:Math.atan2(dy,dx),scale:Math.max(.41,(length+3)/19),frame:lit?1:0,
    });
  }

  function act(ctx,game,state,active,still,elapsed) {
    const age=game.time-state.start;
    const engaged=still?1:Math.min(1,age/.22);
    const extension=active?engaged:Math.max(0,1-elapsed/.26)*engaged;
    pod(ctx,active?1:0,true);
    for (let i=0;i<anchors.length;i++) {
      const target=anchors[i], side=i===0?-1:1;
      const joint={x:-17,y:15+side*5};
      const elbow={x:lerp(-13,i===0?-14:-9,extension),y:lerp(15+side*6,i===0?5:26,extension)};
      const tip={x:lerp(-8,target.x,extension),y:lerp(15+side*4,target.y,extension)};
      const beat=still?.14:(age*1.9+i*.20)%1;
      const welding=active&&extension>.88&&beat<.39;
      segment(ctx,joint,elbow,welding);
      segment(ctx,elbow,tip,welding);
      const heading=Math.atan2(tip.y-elbow.y,tip.x-elbow.x);
      art().draw(ctx,"rc330_clamp",tip.x,tip.y,{angle:heading,frame:welding?1:0});
      if(welding) {
        art().draw(ctx,"rc330_spark",target.x,target.y,{
          frame:still?1:Math.min(3,Math.floor(beat*9)),alpha:.96-beat,
        });
      }
    }
  }

  function pulse(ctx,game,state,still) {
    pod(ctx,1);
    const age=game.time-state.start;
    for(let i=0;i<anchors.length;i++) {
      const target=anchors[i];
      const source={x:-14,y:15+(i?4:-4)};
      const phase=still?.82:(age*1.85+i*.21)%1;
      const heading=Math.atan2(target.y-source.y,target.x-source.x);
      const travel=Math.min(1,phase/.78);
      if (phase<.83) art().draw(ctx,"rc330_dose",lerp(source.x,target.x,travel),
        lerp(source.y,target.y,travel),{angle:heading,frame:i,alpha:.84});
      if (phase>.52) art().draw(ctx,"rc330_patch",target.x,target.y,{
        frame:still?1:Math.min(3,Math.floor((phase-.52)*8)),alpha:.9-(phase-.52)*.7,
      });
    }
  }

  function repair(ctx,game) {
    const state=sessions.get(game);
    const elapsed=state?game.time-state.last:Infinity;
    const still=root.SurvivorRC321.reducedMotion();
    const active=elapsed<.085&&game.p.hp<game.p.maxhp;
    if (mechanical&&state&&(active||!still&&elapsed<.26)) {
      act(ctx,game,state,active,still,elapsed);
    } else if (!mechanical&&active) {
      pulse(ctx,game,state,still);
    } else {
      pod(ctx,0);
    }
  }

  Object.assign(optic,{onRepair:recovered,repair});
})(globalThis);
