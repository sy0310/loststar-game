const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"fu04-visuals.js"),"utf8");
for(const fu04Presentation of ["starplate-rail","sanctum-bulwark"]){
  let reduced=false;
  const sprites=[],arcs=[],strokes=[];
  const ctx={
    save(){},restore(){},translate(){},rotate(){},beginPath(){},stroke(){},
    moveTo(x,y){this.anchor=[x,y];},lineTo(x,y){strokes.push([this.anchor,[x,y],this.strokeStyle]);},
    arc(x,y,r){arcs.push({x,y,r});},
  };
  const env={
    SurvivorBuild:{fu04Presentation},
    SurvivorRC321:{reducedMotion:()=>reduced},
    SurvivorArt:{draw(_ctx,id,x,y,o){sprites.push({id,x,y,angle:o.angle,frame:o.frame});}},
  };
  vm.runInNewContext(source,env);
  const fx=env.SurvivorFU04;
  const point={x:200,y:190},game={time:98,facing:0,aim:-.7,p:{shield:0},fused:{ionbastion:true}};
  fx.shield(ctx,game,point,1);
  assert(sprites.length===2&&sprites.every(e=>e.id==="fu04_emitter"&&e.frame===0));
  assert.equal(arcs.length,0);
  game.p.shield=1;
  fx.recharged(game);
  sprites.length=0;
  fx.shield(ctx,game,point,1);
  assert(sprites.length===2&&sprites.every(e=>e.frame===2));
  assert(arcs.some(a=>a.x===point.x&&a.y===point.y));
  const ring={t:.25,max:.35,to:112};
  assert.equal(fx.drawReaction(ctx,ring,point),false);
  fx.block(game,ring);
  arcs.length=0;
  assert(fx.drawReaction(ctx,ring,point));
  assert(arcs.every(a=>a.x===point.x&&a.y===point.y&&a.r<112));
  const normal={t:.26}, counter={t:.26};
  fx.fired(game,normal,.55,false);
  fx.fired(game,counter,.73,true);
  sprites.length=0;
  fx.barrel(ctx,game,point,1);
  assert.deepEqual(sprites[0],{id:"fu04_barrel",x:200,y:190,angle:.73+Math.PI/2,frame:2});
  game.time+=.15;
  game.aim=-1.3;
  fx.barrel(ctx,game,point,1);
  assert.equal(sprites[1].angle,sprites[0].angle);
  fx.beam(ctx,normal,{x:0,y:0},{x:660,y:0});
  const ordinary=strokes[0][2];strokes.length=0;
  fx.beam(ctx,counter,{x:0,y:0},{x:660,y:0});
  assert.notEqual(strokes[0][2],ordinary);
  assert(strokes.filter(s=>s[1][1]===0).every(s=>s[1][0]===660));
  reduced=true;
  fx.barrel(ctx,game,point,1);
  assert.equal(sprites.at(-1).frame,0);
}
console.log("FU04 shield states, reaction origin, true beam extent and held aim: PASS");
