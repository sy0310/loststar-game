/* Verify rendered discharge geometry during a real-target-driven aim transition. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
let reduced=false;
const draws=[],paths=[];
const scope=vm.createContext({
  SurvivorBuild:{ev03Visual:"capacitor"},
  SurvivorRC321:{reducedMotion:()=>reduced},
  SurvivorArt:{draw(_ctx,id,x,y,options){draws.push({id,x,y,options});}},
});
vm.runInContext(fs.readFileSync(process.argv[2]||path.join(__dirname,"ev03-visuals.js"),"utf8"),scope);
const moduleEV=scope.SurvivorEV03;
const ctx={
  save(){},restore(){},stroke(){},fillRect(){},
  beginPath(){paths.push([]);},moveTo(x,y){paths.at(-1).push([x,y]);},
  lineTo(x,y){paths.at(-1).push([x,y]);},
};
const project=(x,y)=>({x,y});
const up=Math.PI/2;
const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
const game={p:{x:0,y:0},facing:0,time:1,attackClock:{arc:.3},evolved:{arc:"chainstorm"},fused:{}};
const first={x1:0,y1:0,x2:-132,y2:-26,t:.21};

function emitter(){
  draws.length=0;
  moduleEV.hardware(ctx,game,game.p,project,1);
  return draws.find(row=>row.id==="ev03_emitter");
}

moduleEV.record(game,first,0,90);
const initial=emitter().options.angle;
game.p={x:80,y:140};
game.facing=1.8;
game.time=2;
moduleEV.record(game,{...first,x1:80,y1:140,x2:-160,y2:50},0,90);
assert.equal(emitter().options.angle,initial);
game.time=3;
assert.equal(emitter().options.angle,initial);

const next={x1:80,y1:140,x2:180,y2:220,t:.21};
moduleEV.record(game,next,0,92);
assert.equal(emitter().options.angle,initial);
game.time=3.06;
const moving=emitter();
assert.notEqual(moving.options.angle,initial);
paths.length=0;
assert(moduleEV.drawArc(ctx,game,next,project));
const lines=paths.filter(row=>row.length>1);
assert(lines.length>=1);
for(const points of lines){
  const [tip,throat]=points;
  const angle=moving.options.angle-up;
  assert(Math.abs(tip[0]-(moving.x+15.4*Math.cos(angle)))<1e-8);
  assert(Math.abs(tip[1]-(moving.y+15.4*Math.sin(angle)))<1e-8);
  const firstAxis=Math.atan2(throat[1]-tip[1],throat[0]-tip[0]);
  assert(Math.abs(wrap(firstAxis-angle))<1e-8);
  assert.deepEqual(points.at(-1),[next.x2,next.y2]);
}
const leg={x1:next.x2,y1:next.y2,x2:241,y2:250,t:.21};
moduleEV.record(game,leg,1,93);
paths.length=0;
assert(moduleEV.drawArc(ctx,game,leg,project));
assert.deepEqual(paths[0][0],[leg.x1,leg.y1]);
assert.deepEqual(paths[0].at(-1),[leg.x2,leg.y2]);
assert.equal(moduleEV.drawArc(ctx,game,{...leg},project),false);
assert.equal(moduleEV.equipped({...game,fused:{thunderhive:true}}),false);

reduced=true;
const settled=emitter().options.angle;
assert.notEqual(settled,moving.options.angle);
game.time=8;
assert.equal(emitter().options.angle,settled);
console.log(JSON.stringify({holdWhenSameTarget:true,shortestArcStable:true,muzzleAxisConnected:true,
  realEndpointRetained:true,otherArcsExcluded:true,reducedMotionRetainsHeading:true},null,2));
