/* Star-ring presentation reads the engine's wells, shots and accepted contacts. */
(function(root){
  "use strict";
  const equinox=root.SurvivorBuild.fu03Presentation==="equinox-gate";
  const TAU=Math.PI*2;
  const release=new WeakSet(), rings=new WeakSet(), bursts=new WeakSet();
  const paths=new WeakMap(), events=new WeakMap();
  const quiet=()=>root.SurvivorRC321.reducedMotion();
  const art=()=>root.SurvivorArt;
  const crystal=shot=>shot.source==="eventhorizon";
  const clamp=n=>Math.min(1,Math.max(0,n));
  const cold=equinox?"#62d9d4":"#d28aab";
  const edge=equinox?"#caffee":"#ffe2d7";
  const muted=equinox?"#5198a8":"#8d658b";
  const limits={launch:.13, hit:.115, turn:.183, deploy:.23, collapse:.33};

  function mark(game,type,x,y,angle,radius=0) {
    let notes=events.get(game);
    if(!notes){notes=[];events.set(game,notes);}
    notes.push({time:game.time,type,x,y,angle,radius});
    if(notes.length>72)notes.shift();
  }

  function contact(game,shot,enemy) {
    mark(game,"hit",enemy.x,enemy.y,Math.atan2(shot.vy,shot.vx));
  }

  function turn(game,shot,ring) {
    rings.add(ring);
    paths.delete(shot);
    mark(game,"turn",shot.x,shot.y,Math.atan2(shot.vy,shot.vx));
  }

  function blast(game,ring,burst,stage) {
    if(!stage)return;
    rings.add(ring);
    bursts.add(burst);
    mark(game,stage,ring.x,ring.y,0,ring.to);
  }

  function sample(shot,x,y) {
    if(!crystal(shot) || quiet())return;
    paths.set(shot,{x,y});
  }

  function drawCrystal(ctx,shot,point,angle,project) {
    const last=quiet()?null:paths.get(shot);
    if(last) {
      const prev=project(last.x,last.y);
      const dx=point.x-prev.x,dy=point.y-prev.y;
      const speed=Math.hypot(dx,dy);
      if(speed>=2&&speed<=22) {
        ctx.save();
        ctx.globalAlpha=.7;
        ctx.strokeStyle=cold;
        ctx.lineWidth=1.25;
        ctx.beginPath();
        ctx.moveTo(prev.x,prev.y);
        ctx.lineTo(point.x,point.y);
        ctx.stroke();
        ctx.restore();
      }
    }
    art().draw(ctx,"fu03_bolt",point.x,point.y,{angle:angle+Math.PI/2});
  }

  function node(ctx,point,heading,charged) {
    art().draw(ctx,"fu03_node",point.x,point.y,
      {angle:heading+Math.PI/2,frame:charged&&!quiet()?1:0});
  }

  function segments(ctx,point,radius,rotation,count,sweep,color,opacity,width) {
    if(radius<2||opacity<=0)return;
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath();
    for(let i=0;i<count;i++){
      const angle=rotation+TAU*i/count;
      ctx.moveTo(point.x+Math.cos(angle)*radius,point.y+Math.sin(angle)*radius);
      ctx.arc(point.x,point.y,radius,angle,angle+sweep);
    }
    ctx.stroke();
    ctx.restore();
  }

  function fields(ctx,game,project) {
    const still=quiet();
    const artSource=art();
    for(const well of game.wells) {
      if(!well.fused||well.t<=0)continue;
      const point=project(well.x,well.y);
      const age=well.max-well.t;
      const open=still?1:clamp(age/.22);
      const settle=still?1:clamp(well.t/.31);
      const deploy=.66+.34*open;
      const rotation=still?0:age*(equinox?.56:-.39);
      const radius=well.radius;
      // Three faint compass sectors mark the actual pull boundary under enemy sprites.
      segments(ctx,point,radius-1,rotation*.29,equinox?3:4,equinox?.25:.19,muted,.52,1);
      if(!still){
        // Spaced facets move inward; their paths terminate at the same aperture.
        const sectors=equinox?6:4;
        for(let i=0;i<sectors;i++){
          const progress=(age*.83+i/sectors)%1;
          const r=radius*(.92-.74*progress)*(.75+.25*settle);
          const a=rotation+(i*TAU)/sectors+(equinox?.10:-.32)*progress;
          artSource.draw(ctx,"fu03_vane",point.x+Math.cos(a)*r,point.y+Math.sin(a)*r,{
            angle:a-Math.PI/2,alpha:(.54-.28*progress)*open,scale:.81+progress*.13,
          });
        }
        if(settle<1)
          segments(ctx,point,radius*(.21+settle*.59),rotation,equinox?3:2,.46,cold,.49*settle,1.7);
      }
      artSource.draw(ctx,"fu03_ring",point.x,point.y,{
        angle:rotation,scale:.94*deploy*(.55+.45*settle),alpha:.95,
      });
      artSource.draw(ctx,"fu03_iris",point.x,point.y,{
        angle:-rotation*.66,scale:.74*(.6+.4*settle),frame:still?0:settle<.53?2:settle<1?1:0,
        alpha:still?.79:.94,
      });
    }
  }

  function marks(ctx,game,project) {
    const still=quiet();
    for(const item of events.get(game)||[]){
      const elapsed=(game.time-item.time)/limits[item.type];
      if(elapsed<0||elapsed>=1)continue;
      const point=project(item.x,item.y);
      if(item.type==="deploy"||item.type==="collapse"){
        const closes=item.type==="collapse";
        if(!still) {
          const radius=item.radius*(closes?.24+.73*elapsed:.63+.34*elapsed);
          segments(ctx,point,radius,equinox?-.35:.19,equinox?3:2,closes?.48:.34,cold,
                   (closes?.83:.43)*(1-elapsed),closes?2.4:1.2);
          if(closes && elapsed<.68)
            segments(ctx,point,radius*.51,equinox?1.04:-.44,equinox?3:2,.39,edge,
                     .83*(1-elapsed/.68),1.6);
        }
        art().draw(ctx,"fu03_nova",point.x,point.y,{
          scale:closes?1.02:.69,frame:still?0:Math.floor(elapsed*4),
          alpha:still?.59*(1-elapsed):closes?1-elapsed*elapsed:.87*(1-elapsed),
        });
      }else if(!still||item.type!=="launch"){
        const kind={launch:0,hit:1,turn:2}[item.type];
        art().draw(ctx,"fu03_contact",point.x,point.y,{
          angle:item.angle+Math.PI/2,frame:kind,
          scale:still?.59:.79+.08*elapsed,alpha:(1-elapsed)*(still?.48:1),
        });
      }
    }
  }

  root.SurvivorFU03={crystal,contact,turn,blast,sample,drawCrystal,node,fields,marks,
    launch:(game,shot,heading)=>mark(game,"launch",shot.x,shot.y,heading),
    hideArc:arc=>release.add(arc),isArc:arc=>release.has(arc),
    isRing:ring=>rings.has(ring),isBurst:burst=>bursts.has(burst)||burst.kind==="fusion_nova"};
})(globalThis);
