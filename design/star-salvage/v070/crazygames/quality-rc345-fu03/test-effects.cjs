/* Independently check presentation anchors and real trajectory sampling. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"fu03-visuals.js"),"utf8");

for(const fu03Presentation of ["equinox-gate","penumbra-armillary"]){
  let still=false;
  const sprites=[],segments=[],arcs=[];
  const ctx={save(){},restore(){},beginPath(){},stroke(){},
    moveTo(x,y){this.start=[x,y];},
    lineTo(x,y){segments.push([this.start,[x,y]]);},
    arc(x,y,radius){arcs.push({x,y,radius});},
  };
  const runtime={
    SurvivorBuild:{fu03Presentation},
    SurvivorRC321:{reducedMotion:()=>still},
    SurvivorArt:{draw(_ctx,id,x,y,options){sprites.push({id,x,y,options});}},
  };
  vm.runInNewContext(source,runtime);
  const fx=runtime.SurvivorFU03;
  const project=(x,y)=>({x:x+320,y:y+240});
  const well={x:30,y:-30,radius:179,t:2.1,max:2.8,fused:true};
  const game={time:100,wells:[well,{...well,x:400,fused:false}]};
  fx.fields(ctx,game,project);
  assert(sprites.filter(s=>s.id==="fu03_vane").every(s=>Math.hypot(s.x-350,s.y-210)<well.radius));
  assert(sprites.some(s=>s.id==="fu03_iris"&&s.x===350&&s.y===210));
  assert(arcs.every(a=>a.x===350&&a.y===210&&a.radius<=well.radius));
  still=true;
  sprites.length=0;
  fx.fields(ctx,game,project);
  assert.deepEqual(sprites.map(s=>s.id),["fu03_ring","fu03_iris"]);
  still=false;
  sprites.length=0;
  const shot={x:17,y:66,vx:520,vy:0,source:"eventhorizon"};
  const point=project(shot.x,shot.y);
  fx.sample(shot,7,66);
  fx.drawCrystal(ctx,shot,point,0,project);
  assert.deepEqual(segments,[ [[327,306],[337,306]] ]);
  const ring={};
  fx.turn(game,shot,ring);
  assert(fx.isRing(ring));
  fx.drawCrystal(ctx,shot,point,0,project);
  assert.equal(segments.length,1,"a real turn breaks the previous sampled segment");
  const blast={x:well.x,y:well.y,to:well.radius}, burst={};
  fx.blast(game,blast,burst,"collapse");
  assert(fx.isRing(blast)&&fx.isBurst(burst));
  sprites.length=0;arcs.length=0;
  game.time+=.19;
  fx.marks(ctx,game,project);
  assert(sprites.some(s=>s.id==="fu03_nova"&&s.x===350&&s.y===210));
  assert(arcs.every(a=>a.x===350&&a.y===210&&a.radius<well.radius));
  assert.equal(fx.isBurst({kind:"explosion"}),false);
}
console.log("FU03 real well center, boundary, sampled flight, refraction break and collapse: PASS");
