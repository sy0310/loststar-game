/* Hunter Swarm paints the existing nodes, successful shots and confirmed impacts. */
(function (root) {
  "use strict";
  const plated = root.SurvivorBuild.ev02Visual === "plated";
  const launches = new WeakMap();
  const contacts = new WeakMap();
  const launchedShots = new WeakSet();
  const art = () => root.SurvivorArt;
  const reduced = () => root.SurvivorRC321.reducedMotion();

  function equipped(game) {
    return game.evolved.drone === "hunterswarm" && !game.fused.thunderhive;
  }

  function isShot(shot) {
    return shot.kind === "drone" && (launchedShots.has(shot) || shot.evolvedAtLaunch === true);
  }

  function launch(game, shot, target, nodes) {
    launchedShots.add(shot);
    const index=nodes.findIndex(node=>node.x===shot.x&&node.y===shot.y);
    if(index<0) return;
    let bank=launches.get(game);
    if(!bank) {
      bank=[];
      launches.set(game,bank);
    }
    bank[index]={time:game.time,direction:Math.atan2(shot.vy,shot.vx),target};
  }

  function exhaust(ctx, point, angle, game, index, still) {
    const drift=still?0:(Math.floor(game.time*23)+index)%3;
    ctx.save();
    ctx.translate(Math.round(point.x),Math.round(point.y));
    ctx.rotate(angle);
    for(const side of [-1,1]){
      const x=side*(plated?10:9);
      ctx.globalAlpha=.68;
      ctx.fillStyle="#2d769b";
      ctx.fillRect(x-2,22,4,6+drift);
      ctx.fillStyle=plated?"#8cceeb":"#6fdafe";
      ctx.fillRect(x-1,21,2,6);
      ctx.fillStyle="#e1fcff";
      ctx.fillRect(x,22,1,3);
      if(!still) ctx.fillRect(x,28+drift,1,2);
    }
    ctx.restore();
  }

  function escort(ctx,game,point,node,index,still) {
    const event=launches.get(game)?.[index];
    const age=event?game.time-event.time:Infinity;
    const patrol=node.heading-Math.PI/2;
    const turn=event?Math.atan2(Math.sin(patrol-event.direction),Math.cos(patrol-event.direction)):0;
    const fraction=Math.max(0,Math.min(1,(age-.13)/.24));
    const angle=(event?event.direction+turn*fraction:patrol)+Math.PI/2;
    const firing=age>=0&&age<.085;
    exhaust(ctx,point,angle,game,index,still);
    art().draw(ctx,"ev02_hunter",point.x,point.y,{
      angle,frame:still?0:firing?2:age<.19?1:0,
    });
    if(firing) art().draw(ctx,"ev02_flash",point.x,point.y,{
      angle,frame:still?0:Math.min(2,Math.floor(age*36)),alpha:still?.6:.95,
    });
  }

  function bolt(ctx,point,heading,shot) {
    const still=reduced();
    ctx.save();
    ctx.translate(Math.round(point.x),Math.round(point.y));
    ctx.rotate(heading);
    ctx.fillStyle=plated?"#db965d":"#386d9b";
    ctx.fillRect(-9,-2,14,4);
    ctx.fillStyle=plated?"#ffe0a2":"#9deaff";
    ctx.fillRect(-4,-1,9,2);
    ctx.fillStyle="#f6fdff";
    ctx.fillRect(2,-1,4,2);
    if(!still) {
      ctx.globalAlpha=.55;
      ctx.fillStyle=plated?"#eab17b":"#63cbe5";
      ctx.fillRect(-13,0,3,1);
      if(shot.t<3.12) ctx.fillRect(-18,0,2,1);
    }
    ctx.restore();
  }

  function contact(game,shot,enemy) {
    let records=contacts.get(game);
    if(!records){
      records=[];
      contacts.set(game,records);
    }
    if(records.length>=24) records.shift();
    records.push({
      x:enemy.x,y:enemy.y,time:game.time,direction:Math.atan2(shot.vy,shot.vx),
    });
  }

  function hits(ctx,game,project) {
    const still=reduced();
    if(plated&&!still){
      const seen=new Set();
      for(const event of launches.get(game)||[]){
        const age=event?game.time-event.time:Infinity;
        if(age<0||age>.125||event.target.hp<=0||seen.has(event.target)) continue;
        seen.add(event.target);
        const point=project(event.target.x,event.target.y);
        const size=12;
        ctx.save();
        ctx.translate(Math.round(point.x),Math.round(point.y));
        ctx.strokeStyle="#f4c379";
        ctx.lineWidth=1;
        ctx.globalAlpha=.64*(1-age/.15);
        ctx.beginPath();
        for(const side of [-1,1]){
          ctx.moveTo(-size,side*(size-5));
          ctx.lineTo(-size,side*size);
          ctx.lineTo(-size+5,side*size);
          ctx.moveTo(size,side*(size-5));
          ctx.lineTo(size,side*size);
          ctx.lineTo(size-5,side*size);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    for(const mark of contacts.get(game)||[]){
      const progress=(game.time-mark.time)/.14;
      if(progress<0||progress>=1) continue;
      const point=project(mark.x,mark.y);
      art().draw(ctx,"ev02_impact",point.x,point.y,{
        angle:mark.direction,frame:still?0:Math.floor(progress*4),alpha:(1-progress)*(still?.55:1),
      });
    }
  }

  root.SurvivorEV02={equipped,isShot,launch,escort,bolt,contact,hits};
})(globalThis);
