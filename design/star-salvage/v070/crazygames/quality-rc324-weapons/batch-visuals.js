/* Derived presentation events live outside the world, saved snapshots and RNG. */
(function (root) {
  "use strict";
  const TWO_PI=Math.PI*2;
  const memory=new WeakMap(), impacts=new WeakSet();
  const sprites=()=>root.SurvivorArt;
  const reducedMotion=()=>root.SurvivorRC321.reducedMotion();
  const baseMissile=game=>Boolean(game.active.missile && !game.evolved.missile && !game.fused.blastwheel);
  const baseBlade=game=>Boolean(game.active.blade && !game.evolved.blade && !game.fused.blastwheel);
  const baseShield=game=>Boolean(game.active.shield && !game.evolved.shield && !game.fused.ionbastion);
  function panel(game) {
    let data=memory.get(game);
    if (!data) {
      data={blade:[]};
      memory.set(game,data);
    }
    return data;
  }
  function age(game,stamp) {return stamp===undefined?Infinity:game.time-stamp;}
  function missileLaunch(game) {panel(game).missile=game.time;}
  function impact(effect) {impacts.add(effect);}
  function bladeHit(game,index) {panel(game).blade[index]=game.time;}
  function shieldEvent(game,event) {if (baseShield(game)) panel(game)[event]=game.time;}
  const rotate=(p,x,y,rad)=>({x:p.x+x*Math.cos(rad)-y*Math.sin(rad),y:p.y+x*Math.sin(rad)+y*Math.cos(rad)});

  function drawRack(ctx,game,alpha) {
    const live=age(game,panel(game).missile)<.16;
    const warning=(game.attackClock.missile || 0)<.24;
    // Right shoulder leaves the previously approved left-side coil and the center launch point intact.
    sprites().draw(ctx,"rc324_rack",12,-10,{alpha,frame:live?2:warning?1:0});
  }

  function drawMissile(ctx,game,shot,screen,heading) {
    const evolved=shot.evolvedAtLaunch ?? Boolean(game.evolved.missile);
    if (evolved) return false;
    const art=sprites(), hull=art.catalog.rc324_missile;
    const frame=hull.frames[0], angle=heading+Math.PI/2;
    for (const [x,y] of hull.anchors.nozzles) {
      const p=rotate(screen,(x-frame.anchor[0])*hull.drawScale,(y-frame.anchor[1])*hull.drawScale,angle);
      art.draw(ctx,"rc324_exhaust",p.x,p.y,{angle,scale:hull.anchors.nozzles.length===2?.56:.88,
        frame:reducedMotion()?0:Math.floor(game.time*24)%3});
    }
    art.draw(ctx,"rc324_missile",screen.x,screen.y,{angle});
    return true;
  }

  function drawImpact(ctx,effect,screen) {
    if (!impacts.has(effect)) return false;
    const elapsed=(effect.max-effect.t)*1000;
    sprites().draw(ctx,"rc324_impact",screen.x,screen.y,{
      scale:Math.min(1.35,effect.scale*.7),frame:reducedMotion()?1:sprites().frameAt("rc324_impact",elapsed),
      alpha:Math.min(1,effect.t/effect.max*1.5)
    });
    return true;
  }

  function drawBlade(ctx,game,player,radius,index,heading) {
    const art=sprites();
    const count=reducedMotion()?0:2;
    for (let trail=count;trail>=1;trail--) {
      const old=heading-trail*.14;
      art.draw(ctx,"rc324_blade",player.x+Math.cos(old)*radius,player.y+Math.sin(old)*radius,
        {angle:old,alpha:.16/trail});
    }
    art.draw(ctx,"rc324_blade",player.x+Math.cos(heading)*radius,player.y+Math.sin(heading)*radius,
      {angle:heading,frame:age(game,panel(game).blade[index])<.14?1:0});
  }

  function drawShield(ctx,game,screen,alpha) {
    const data=panel(game), active=game.p.shield>0;
    const lost=age(game,data.loss), rise=age(game,data.ready);
    const module=rotate(screen,0,15,game.facing);
    sprites().draw(ctx,"rc324_shield",module.x,module.y,{angle:game.facing,alpha,
      frame:lost<.18||rise<.22?2:active?1:0});
    if (!active && lost>=.22) return;
    const r=29+(active ? 0 : Math.min(7,lost*31));
    ctx.save();
    ctx.globalAlpha=active ? .72 : .66*(1-lost/.22);
    const a=root.SurvivorBuild.batchTwo==="A";
    // Empty interiors keep the hull, collision area and hostile objects readable.
    for (let layer=0;layer<2;layer++) {
      ctx.beginPath();
      if (a) {
        for (let edge=0;edge<6;edge++) {
          const start=(edge/6-.25)*TWO_PI, end=((edge+1)/6-.25)*TWO_PI;
          const ax=screen.x+Math.cos(start)*r,ay=screen.y+Math.sin(start)*r;
          const bx=screen.x+Math.cos(end)*r,by=screen.y+Math.sin(end)*r;
          ctx.moveTo(ax+(bx-ax)*.065,ay+(by-ay)*.065);
          ctx.lineTo(bx-(bx-ax)*.065,by-(by-ay)*.065);
        }
      } else {
        for (let sector=0;sector<4;sector++) {
          const start=sector*TWO_PI/4+.13;
          ctx.moveTo(screen.x+Math.cos(start)*r,screen.y+Math.sin(start)*r);
          ctx.arc(screen.x,screen.y,r,start,start+1.31);
        }
      }
      ctx.strokeStyle=layer?(rise<.22?"#e0fcff":"#8fe7fa"):"#254b83";
      ctx.lineWidth=layer?1:4;
      ctx.stroke();
    }
    ctx.fillStyle="#72dff0";
    const arcs=a?6:4;
    for (let i=0;i<arcs;i++) {
      const theta=(i/arcs-.25)*TWO_PI;
      ctx.fillRect(Math.round(screen.x+Math.cos(theta)*r)-1,Math.round(screen.y+Math.sin(theta)*r)-1,2,2);
    }
    ctx.restore();
  }

  root.SurvivorRC324={baseMissile,baseBlade,baseShield,missileLaunch,impact,bladeHit,shieldEvent,
    drawRack,drawMissile,drawImpact,drawBlade,drawShield};
})(globalThis);
