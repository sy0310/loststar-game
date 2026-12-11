/* The engine supplies orbit geometry and accepted contact points. */
(function (root) {
  "use strict";
  const sweeping = root.SurvivorBuild.ev05Visual === "crescent";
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
      const from=heading-(sweeping?.21:.17);
      const to=heading-.076;
      ctx.save();
      ctx.globalAlpha=sweeping?.42:.33;
      ctx.strokeStyle=sweeping?"#a875e9":"#b68bb2";
      ctx.lineWidth=sweeping?2:3;
      ctx.beginPath();
      ctx.arc(x,y,radius,from,to);
      ctx.stroke();
      ctx.restore();
    }
    art.draw(ctx,"ev05_blade",x+Math.cos(heading)*radius,y+Math.sin(heading)*radius,{
      angle:heading,frame:quiet?0:age<.043?2:age<.093?1:0,
    });
  }

  function drawContacts(ctx,game,project) {
    if (!equipped(game)) return;
    const quiet=reduced();
    for (const hit of hits.get(game)??[]) {
      const age=game.time-hit.time;
      const duration=quiet?.075:sweeping?.135:.157;
      if (age<0||age>=duration) continue;
      const point=project(hit.x,hit.y);
      root.SurvivorArt.draw(ctx,"ev05_hit",point.x,point.y,{
        angle:hit.angle,frame:quiet?1:Math.floor(age/duration*4),
        alpha:(1-age/duration)*(quiet?.57:.92),
      });
    }
  }

  root.SurvivorEV05={equipped,contact,drawBlade,drawContacts};
})(globalThis);
