/* Verify renderer commands for the three approved effects against the frozen parent. */
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

function evaluate(source) {
  const commands=[];
  const context=vm.createContext({matchMedia:()=>({matches:false}),
    document:{body:{classList:{contains:()=>false}}},
    SurvivorArt:{
      draw:(_, ...args)=>commands.push(["draw",...args]),
      catalog:{rc321_drone:{anchors:{muzzle:[15,5],nozzles:[[6,21],[23,21]]},drawScale:1.06}}
    }});
  vm.runInContext(source,context);
  const v=context.SurvivorRC321;
  const checked=[];
  const ctx=new Proxy({},{
    get:(_obj,key)=>(...args)=>commands.push([key,...args]),
    set:(_obj,key,value)=>{commands.push(["style",key,value]);return true;}
  });
  const point=(x,y)=>({x:x+150,y:y+90});
  for(const facing of [0,.6,-2.1]) for (const age of [0,.07,.18,.41,.7]) {
    const game={p:{x:10,y:20},active:{cannon:2,arc:2,drone:2},evolved:{},fused:{},
      facing,aim:-.2,time:10,attackClock:{cannon:.1,arc:.12}};
    const drones=[{x:28,y:-10,heading:1},{x:-10,y:4,heading:2}];
    v.shot(game,{kind:"pulse",vx:1,vy:2},null);
    v.shot(game,{kind:"drone",x:drones[0].x,y:drones[0].y,vx:3,vy:5},drones);
    const bolts=[{x1:10,y1:20,x2:60,y2:18,t:.22-Math.min(.19,age)},
      {x1:60,y1:18,x2:90,y2:77,t:.22-Math.min(.19,age)}];
    v.arc(game,bolts[0],true);v.arc(game,bolts[1],false);
    game.time+=age;
    v.drawCannon(ctx,game,point(10,20),1,false);
    for (const [i,node] of drones.entries()) v.drawDrone(ctx,game,point(node.x,node.y),node,i,false);
    for (const bolt of bolts) v.drawArc(ctx,game,bolt,point);
    checked.push(...commands.splice(0));
  }
  return JSON.parse(JSON.stringify(checked));
}
const [oldRoot,newRoot]=process.argv.slice(2);
const read=(root,file)=>fs.readFileSync(path.join(root,file));
assert.deepEqual(read(oldRoot,"src/game.js"),read(newRoot,"src/game.js"));
const source="src/rc321-visuals.js";
const expected=evaluate(read(oldRoot,source).toString());
const actual=evaluate(read(newRoot,source).toString());
assert.deepEqual(actual,expected);
const checkNames=["rc321_cannon","rc321_drone","rc321_nozzle","rc321_spark"];
for(const id of checkNames) {
  const asset=`assets/rc321/${id}@2x.png`;
  assert.deepEqual(read(oldRoot,asset),read(newRoot,asset));
}
console.log(JSON.stringify({gameBytes:"identical",commands:actual.length,lockedAtlases:checkNames,
  directions:3,timings:5,pathScope:"cannon, drone, primary and subsequent arc links"},null,2));
