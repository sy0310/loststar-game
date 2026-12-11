/* Thunder Hive presentation follows real formation nodes, shots and accepted chain segments. */
(function(root) {
  "use strict";
  const fork = root.SurvivorBuild.fu01Presentation === "capacitor-fork";
  const flights = new WeakMap();
  const links = new WeakMap();
  const contacts = new WeakMap();
  const TAU = 2*Math.PI;
  const reduced = () => root.SurvivorRC321.reducedMotion();
  const art = () => root.SurvivorArt;
  const equipped = game => !!game.fused.thunderhive;
  const isShot = shot => shot.kind === "hive";
  const muzzleTime = .115;

  function flight(game) {
    let formation = flights.get(game);
    if (!formation) {
      formation = { time:game.time, facing:game.facing, resting:game.facing, shots:[] };
      flights.set(game,formation);
    }
    return formation;
  }

  function launch(game,shot,nodes) {
    const index=nodes.findIndex(node=>node.x===shot.x&&node.y===shot.y);
    if (index>=0) flight(game).shots[index]={
      at:game.time, angle:Math.atan2(shot.vy,shot.vx)+Math.PI/2,
    };
  }

  function escort(ctx,game,point,index,still) {
    const formation=flight(game);
    const elapsed=Math.max(0,game.time-formation.time);
    const change=Math.atan2(Math.sin(game.facing-formation.facing),Math.cos(game.facing-formation.facing));
    const limit=TAU*elapsed/7;
    formation.facing+=Math.max(-limit,Math.min(limit,change));
    formation.time=game.time;
    const body=still?formation.resting:formation.facing;
    const shot=formation.shots[index];
    const turret=shot?.angle??body;
    const age=shot?game.time-shot.at:Infinity;
    const flash=age>=0&&age<muzzleTime;
    const pending=!!shot&&!still&&(game.attackClock.drone||0)<.075&&!flash;
    const frame=flash?(age<.045?2:1):pending?1:0;
    art().draw(ctx,"fu01_escort",point.x,point.y,{angle:body,frame:still?0:frame});
    art().draw(ctx,"fu01_turret",point.x,point.y,{angle:turret,frame:still?0:frame});
    if (flash) art().draw(ctx,"fu01_muzzle",point.x,point.y,{
      angle:turret,frame:still?1:Math.min(2,Math.floor(age*26)),alpha:still?.52:1-age*3.4,
    });
  }

  function bolt(ctx,point,heading,shot) {
    art().draw(ctx,"fu01_bolt",point.x,point.y,{
      angle:heading+Math.PI/2, frame:reduced()?0:(shot.t>3.08?1:0),
    });
  }

  function hub(ctx,point,game) {
    art().draw(ctx,"fu01_relay",point.x,point.y,{angle:reduced()?0:game.facing});
  }

  function drawArc(ctx,arc,project) {
    const index=links.get(arc);
    if (index===undefined) return false;
    const start=project(arc.x1,arc.y1), end=project(arc.x2,arc.y2);
    const dx=end.x-start.x,dy=end.y-start.y;
    const length=Math.hypot(dx,dy)||1;
    const still=reduced();
    const opacity=Math.min(1, Math.max(0,arc.t/.22));
    const count=Math.max(2,Math.min(7,Math.ceil(length/24)));
    const points=[start];
    for(let i=1;i<count;i++){
      const r=i/count;
      const bend=(i%2===index%2?1:-1)*(fork?5:3.5)*Math.min(1,length/28);
      points.push({x:Math.round(start.x+dx*r-dy/length*bend),y:Math.round(start.y+dy*r+dx/length*bend)});
    }
    points.push(end);
    ctx.save();
    ctx.lineJoin="bevel";
    ctx.lineCap="butt";
    ctx.globalAlpha=opacity*(still?.69:1);
    ctx.beginPath();
    ctx.moveTo(start.x,start.y);
    for(const point of points.slice(1)) ctx.lineTo(point.x,point.y);
    ctx.strokeStyle=fork?"#7454a7":"#286a83";
    ctx.lineWidth=fork?3.8:4.5;
    ctx.stroke();
    ctx.strokeStyle=fork?"#c8a1ee":"#73d6eb";
    ctx.lineWidth=2;
    ctx.stroke();
    ctx.strokeStyle=fork?"#ffe2ac":"#fff4d1";
    ctx.lineWidth=1;
    ctx.stroke();
    ctx.restore();

    art().draw(ctx,"fu01_contact",end.x,end.y,{
      angle:Math.atan2(dy,dx)+Math.PI/2,frame:still?1:Math.min(3,Math.floor((1-opacity)*4)),
      alpha:opacity*(still?.75:.95),scale:fork?1:.84,
    });
    return true;
  }

  function contact(game,shot,enemy) {
    let marks=contacts.get(game);
    if(!marks) {
      marks=[];
      contacts.set(game,marks);
    }
    if(marks.length===36) marks.shift();
    marks.push({x:shot.x,y:shot.y,angle:Math.atan2(shot.vy,shot.vx)+Math.PI/2,at:game.time,target:enemy.id});
  }

  function drawContacts(ctx,game,project) {
    const still=reduced();
    for(const mark of contacts.get(game)||[]){
      const progress=(game.time-mark.at)/.16;
      if(progress<0||progress>=1) continue;
      const point=project(mark.x,mark.y);
      art().draw(ctx,"fu01_contact",point.x,point.y,{
        angle:mark.angle,frame:still?1:Math.floor(progress*4),alpha:(1-progress)*(still?.56:1),scale:fork?1.14:.97,
      });
    }
  }

  root.SurvivorFU01={equipped,isShot,launch,escort,bolt,hub,drawArc,contact,drawContacts,
    link:(arc,index)=>links.set(arc,index)};
})(globalThis);
