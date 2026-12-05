  function gravity(ctx,point,well) {
    const age=well.max-well.t;
    const beat=Math.min(1,Math.max(0,1-well.clock/.3));
    const fade=Math.min(1,.55+age*9,well.t*7);
    const still=reduced();
    const edge=well.radius-1;
    ctx.save();
    ctx.translate(point.x,point.y);
    ctx.strokeStyle="#af89c7";
    ctx.lineWidth=1;
    ctx.globalAlpha=.61*fade;
    ctx.beginPath();
    for(let i=0;i<12;i++) {
      const angle=i*tau/12;
      ctx.moveTo(Math.cos(angle-.068)*edge,Math.sin(angle-.068)*edge);
      ctx.arc(0,0,edge,angle-.068,angle+.068);
    }
    ctx.stroke();

    // Six open pressure fronts move towards the real well on its existing pulse clock.
    const phase=still?.44:beat;
    const brightness=(.34+.59*Math.sin(phase*Math.PI))*fade;
    const reach=edge*(.91-.57*phase);
    for(let i=0;i<6;i++) {
      const heading=i*tau/6+(still?0:age*.42)+phase*.48;
      ctx.save();
      ctx.rotate(heading);
      ctx.globalAlpha=brightness;
      ctx.strokeStyle=i%2===0?"#e5a778":"#c6a0e5";
      ctx.beginPath();
      ctx.moveTo(Math.round(reach+edge*.058),-10);
      ctx.lineTo(Math.round(reach),-3);
      ctx.lineTo(Math.round(reach-edge*.032),2);
      ctx.lineTo(Math.round(reach+edge*.026),8);
      ctx.stroke();
      ctx.fillStyle="#f1c7a1";
      ctx.fillRect(Math.round(reach-edge*.09),0,3,2);
      ctx.restore();
    }
    ctx.restore();
    art().draw(ctx,"rc328_gravity",point.x,point.y,{
      angle:still?0:age*.42,frame:still?0:beat<.19?2:beat<.43?1:beat<.72?3:0,
      alpha:.96*fade,
    });
  }
