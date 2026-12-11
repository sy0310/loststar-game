/* Check effect confinement independently from the browser's combat event parity. */
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = readFileSync(path.join(__dirname,"fu02-visuals.js"),"utf8");
for (const fu02Presentation of ["twin-charge","breach-cleaver"]) {
  let quiet = false;
  const sprites = [];
  const arcs = [];
  const context = {
    save(){},restore(){},beginPath(){},moveTo(){},stroke(){},
    arc(x,y,radius,start,end){arcs.push({x,y,radius,start,end});},
  };
  const env = {
    SurvivorBuild:{fu02Presentation},
    SurvivorRC321:{reducedMotion:()=>quiet},
    SurvivorArt:{draw(_ctx,id,x,y,options){sprites.push({id,x,y,options});}},
  };
  vm.runInNewContext(source,env);
  const effect = env.SurvivorFU02;
  const ring = {to:59};
  const burst = {max:.2,t:.12};
  const point = {x:360,y:300};
  assert.equal(effect.drawImpact(context,burst,point),false);
  assert.equal(effect.isRing(ring),false);
  const game = {time:1200};
  effect.impact(game,ring,burst,3,Math.PI/2);
  assert(effect.isRing(ring));
  assert(effect.drawImpact(context,burst,point));
  assert.equal(arcs.length,3);
  assert(arcs.every(row=>row.x===point.x&&row.y===point.y&&row.radius<=ring.to&&row.end-row.start<.8));
  assert.deepEqual(sprites.map(row=>row.id),["fu02_cut","fu02_ignition"]);
  sprites.length=0;
  arcs.length=0;
  quiet=true;
  assert(effect.drawImpact(context,burst,point));
  assert.deepEqual(sprites.map(row=>row.id),["fu02_ignition"]);
  assert.equal(arcs.length,0);
  sprites.length=0;
  effect.blade(context,game,point,156,3,0);
  assert.deepEqual([sprites[0].x,sprites[0].y,sprites[0].options.frame],[516,300,0]);
}
console.log("FU02 blast radius, anchor, distinct effects and reduced motion: PASS");
