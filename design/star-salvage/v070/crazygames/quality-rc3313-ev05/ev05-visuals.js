/* The engine supplies orbit geometry and accepted contact points. */
(function (root) {
  "use strict";
  const hits = new WeakMap();
  const recent = new WeakMap();
  const reduced = () => root.SurvivorRC321.reducedMotion();

  function equipped(game) {
    return game.evolved.blade === "spiralsaw" && !game.fused.blastwheel;
  }

  function contact(game,index,x,y,angle) {
    let track=hits.get(game);
    if (!track) {
      track=[];
      hits.set(game,track);
      recent.set(game,[]);
    }
    const time=game.time;
    recent.get(game)[index]=time;
    if (track.length>=36) track.shift();
    track.push({x,y,angle,time});
  }

  function drawBlade(ctx,game,x,y,radius,index,heading) {
    const art=root.SurvivorArt;
    const quiet=reduced();
    const age=game.time-(recent.get(game)?.[index]??-Infinity);
    if (!quiet) {
      // Trace the preceding arc of the same orbit, only one short wake per blade.
      const from=heading-.136;
      const to=heading-.077;
      ctx.save();
      ctx.globalAlpha=age<.038?.54:.31;
      ctx.strokeStyle=age<.038?"#d7afe2":"#9379ad";
      ctx.lineWidth=1.5;
      ctx.beginPath();
      ctx.arc(x,y,radius,from,to);
      ctx.stroke();
      ctx.restore();
    }
    art.draw(ctx,"ev05_blade",x+Math.cos(heading)*radius,y+Math.sin(heading)*radius,{
      angle:heading,frame:quiet?0:age<.037?2:age<.072?1:0,
    });
  }

  function drawContacts(ctx,game,project) {
    if (!equipped(game)) return;
    const quiet=reduced();
    const duration=quiet?.059:.138;
    for (const hit of hits.get(game)??[]) {
      const age=game.time-hit.time;
      if (age<0||age>=duration) continue;
      const point=project(hit.x,hit.y);
      root.SurvivorArt.draw(ctx,"ev05_hit",point.x,point.y,{
        angle:hit.angle,frame:quiet?1:age<.035?0:age<.071?1:age<.106?2:3,
        alpha:quiet?.52:age<.035?1:Math.max(0,(duration-age)/.103),
      });
    }
  }

  root.SurvivorEV05={equipped,contact,drawBlade,drawContacts};
})(globalThis);
