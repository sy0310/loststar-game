/* Check the render-only phase timings, contact anchor and maximum shock reach. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

let quiet = false;
const sprites = [];
const arcs = [];
const context = {
  save(){},restore(){},beginPath(){},moveTo(){},stroke(){},
  arc(x,y,radius,start,end){arcs.push({x,y,radius,start,end});},
};
const env = {
  SurvivorRC321:{reducedMotion:()=>quiet},
  SurvivorArt:{draw(_ctx,id,x,y,options){sprites.push({id,x,y,options});}},
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"fu02-visuals.js"),"utf8"),env);
const effect = env.SurvivorFU02;
const ring = {to:59};
const burst = {max:.32,t:.32};
const point = {x:360,y:300};
const game = {time:1200};
assert.equal(effect.drawImpact(context,burst,point),false);
assert.equal(effect.isRing(ring),false);
effect.impact(game,ring,burst,3,Math.PI/2);
assert(effect.isRing(ring));

function splash(age,names,frames){
  sprites.length=0;
  arcs.length=0;
  burst.t=burst.max-age;
  assert(effect.drawImpact(context,burst,point));
  assert.deepEqual(sprites.map(row=>row.id),names.map(id=>"fu02_"+id));
  assert.deepEqual(sprites.map(row=>row.options.frame),frames);
  assert(sprites.every(row=>row.x===point.x&&row.y===point.y));
  assert(arcs.every(row=>row.x===point.x&&row.y===point.y&&row.radius<=ring.to&&row.end-row.start<.8));
}
splash(0,["cut"],[0]);
assert.equal(arcs.length,0);
splash(.055,["cut","ignition"],[1,0]);
assert.equal(arcs.length,6);
splash(.078,["cut","ignition"],[2,1]);
splash(.179,["ignition"],[4]);
splash(.207,[],[]);
assert.equal(arcs.length,6);
splash(.215,[],[]);
assert.equal(arcs.length,0);
sprites.length=0;
effect.blade(context,game,point,156,3,0);
assert.deepEqual([sprites[0].x,sprites[0].y,sprites[0].options.frame],[516,300,2]);
quiet=true;
splash(.078,["ignition"],[0]);
assert.equal(arcs.length,0);
sprites.length=0;
effect.blade(context,game,point,156,3,0);
assert.equal(sprites[0].options.frame,0);
console.log("FU02 cut → core → shock and sparks, true center, capped reach, reduced motion: PASS");
