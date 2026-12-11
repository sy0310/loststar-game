/* The rail, shield and counterattack all follow accepted simulation events. */
(function(root){
  "use strict";
  const wide=root.SurvivorBuild.fu04Presentation==="sanctum-bulwark";
  const TAU=2*Math.PI;
  const rounds=new WeakMap(), reactions=new WeakMap(), ships=new WeakMap();
  const muted=new WeakSet();
  const art=()=>root.SurvivorArt;
  const still=()=>root.SurvivorRC321.reducedMotion();
  const equipped=game=>!!game.fused.ionbastion;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const normal=wide?["#744520","#ffbd65","#fff3ce"]:["#244778","#65bfff","#e8faff"];
  const reply=wide?["#428980","#a4f7e3","#fff8df"]:["#4c77a8","#91e9ff","#fff4ca"];

  function ship(game){
    let entry=ships.get(game);
    if(!entry){entry={aim:game.aim,at:-Infinity,ready:-Infinity,hits:[]};ships.set(game,entry);}
    return entry;
  }

  function fired(game,beam,angle,counter) {
    rounds.set(beam,!!counter);
    const use=ship(game);
    use.aim=angle;
    use.at=game.time;
    use.counter=!!counter;
  }

  function hit(game,enemy,heading,counter){
    const events=ship(game).hits;
    events.push({x:enemy.x,y:enemy.y,heading,counter,at:game.time});
    if(events.length>48)events.shift();
  }

  function block(game,ring) {
    if(equipped(game))reactions.set(ring,game.facing);
  }

  function recharged(game){
    if(equipped(game))ship(game).ready=game.time;
  }

  function barrel(ctx,game,point,opacity){
    const use=ship(game);
    const heading=use.aim??game.aim??0;
    const shot=game.time-use.at;
    art().draw(ctx,"fu04_barrel",point.x,point.y,{
      angle:heading+Math.PI/2,alpha:opacity,
      frame:still()?0:shot<.064?(use.counter?2:1):0,
    });
  }

  function arc(ctx,x,y,radius,heading,sweep,tone,width,opacity){
    ctx.strokeStyle=tone;
    ctx.lineWidth=width;
    ctx.globalAlpha=opacity;
    ctx.beginPath();
    ctx.arc(x,y,radius,heading,heading+sweep);
    ctx.stroke();
  }

  function shield(ctx,game,point,opacity){
    const active=game.p.shield>0;
    const heading=game.facing, quiet=still();
    const age=game.time-ship(game).ready;
    const ready=age>=0&&age<.16&&!quiet;
    const c=Math.cos(heading),s=Math.sin(heading);
    for(const side of [-1,1]){
      const x=side*(wide?22:20),y=3;
      art().draw(ctx,"fu04_emitter",point.x+x*c-y*s,point.y+x*s+y*c,{
        angle:heading+side*(wide?.14:.3),alpha:opacity,frame:active?(ready?2:1):0,
      });
    }
    if(!active)return;
    ctx.save();
    const count=wide?4:3;
    const paint=wide?"#78dacb":"#83c9ff";
    for(let i=0;i<count;i++){
      const axis=heading+i*TAU/count+(wide?.16:-.85);
      arc(ctx,point.x,point.y,wide?46:43,axis,wide?.49:.65,paint,ready?2:1.35,quiet?.43:.64);
      if(ready)arc(ctx,point.x,point.y,44+age*22,axis+.06,.35,"#effff4",1.6,.8*(1-age/.16));
    }
    ctx.restore();
  }

  function drawReaction(ctx,ring,point){
    const direction=reactions.get(ring);
    if(direction===undefined)return false;
    const weight=clamp(ring.t/ring.max), travel=1-weight, quiet=still();
    const radius=(ring.to-2)*(quiet?.51:.29+.7*travel);
    const accent=wide?"#78e6d5":"#9de3ff";
    ctx.save();
    const count=wide?4:3;
    for(let i=0;i<count;i++){
      const axis=direction+i*TAU/count+(wide?.1:-.2);
      arc(ctx,point.x,point.y,radius,axis,wide?.57:.65,accent,quiet?1.2:2.5,.76*weight);
      if(!quiet)arc(ctx,point.x,point.y,Math.max(1,radius-7),axis+.15,.32,"#edfcff",1.2,.56*weight);
    }
    ctx.restore();
    if(!quiet&&travel<.41)art().draw(ctx,"fu04_spark",point.x,point.y,{
      angle:direction,frame:2,alpha:(1-travel/.41)*.72,scale:1.1,
    });
    return true;
  }

  function stroke(ctx,x1,y1,x2,y2,tint,width){
    ctx.strokeStyle=tint;
    ctx.lineWidth=width;
    ctx.beginPath();
    ctx.moveTo(x1,y1);
    ctx.lineTo(x2,y2);
    ctx.stroke();
  }

  function beam(ctx,actual,start,end){
    const counter=rounds.get(actual)??false;
    const life=clamp(actual.t/.26), quiet=still();
    const dx=end.x-start.x,dy=end.y-start.y,length=Math.hypot(dx,dy);
    const muzzle=wide?26:33;
    if(length<=muzzle)return;
    const tint=counter?reply:normal;
    ctx.save();
    ctx.translate(start.x,start.y);
    ctx.rotate(Math.atan2(dy,dx));
    ctx.globalAlpha=(.30+.70*life)*(quiet?.58:1);
    if(!quiet){
      stroke(ctx,muzzle,0,length,0,tint[0],counter?11:9);
      stroke(ctx,muzzle,0,length,0,tint[1],counter?6:4.8);
      if(counter&&life>.5){
        for(const side of [-1,1])
          stroke(ctx,muzzle+5,side*6,muzzle+50,side*6,tint[1],1.3);
      }
    }
    stroke(ctx,muzzle,0,length,0,tint[2],quiet?2.6:1.8+life*1.9);
    if(!quiet&&life>.56)art().draw(ctx,"fu04_spark",muzzle+2,0,{
      angle:Math.PI/2,frame:counter?2:0,alpha:life*.86,scale:counter?1.08:.93,
    });
    ctx.restore();
  }

  function marks(ctx,game,project){
    if(!equipped(game))return;
    const quiet=still();
    for(const item of ship(game).hits){
      const age=(game.time-item.at)/.143;
      if(age<0||age>=1)continue;
      const point=project(item.x,item.y);
      art().draw(ctx,"fu04_spark",point.x,point.y,{
        angle:item.heading+Math.PI/2,frame:item.counter?2:1,
        scale:quiet?.59:.76+.09*age,alpha:(1-age)*(quiet?.52:.91),
      });
    }
  }

  root.SurvivorFU04={equipped,fired,hit,block,recharged,barrel,shield,drawReaction,beam,marks,
    hideMuzzle:burst=>muted.add(burst),isMuzzle:burst=>muted.has(burst)};
})(globalThis);
