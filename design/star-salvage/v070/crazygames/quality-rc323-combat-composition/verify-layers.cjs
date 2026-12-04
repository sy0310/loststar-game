/* Lock each approved primitive and test that combined combat changes only its layer. */
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const [before,after]=process.argv.slice(2);
const source=root=>fs.readFileSync(path.join(root,"src/rc321-visuals.js"),"utf8");
const read=(root,file)=>fs.readFileSync(path.join(root,file));
const oldRender=read(before,"src/game.js").toString();
const newRender=read(after,"src/game.js").toString();
assert.equal(newRender.replace("    window.SurvivorRC321.drawCombatLayers(ctx, g, toScreen, drawShip);",
  "    drawShip();\n    // Overlay only the tagged base discharge so its first segment remains visible across the hull.\n    for (const arc of g.arcs) window.SurvivorRC321.drawArc(ctx, g, arc, toScreen);"),oldRender);
assert.deepEqual(read(before,"src/rc3-ui.js"),read(after,"src/rc3-ui.js"));
assert.deepEqual(read(before,"src/art-catalog.js"),read(after,"src/art-catalog.js"));

function evaluate(code,active,angle,age,advanced=false) {
  const calls=[];
  const context=vm.createContext({matchMedia:()=>({matches:false}),
    document:{body:{classList:{contains:()=>false}}},
    SurvivorArt:{draw:(_, ...args)=>calls.push(["draw",...args])}});
  vm.runInContext(code,context);
  const ctx=new Proxy({},{
    get:(_,key)=>(...args)=>calls.push([key,...args]),
    set:(_,key,value)=>{calls.push(["style",key,value]);return true;}
  });
  const v=context.SurvivorRC321;
  const game={p:{x:10,y:20},active,facing:angle,time:12,
    evolved:advanced?{drone:"hunterswarm"}:{},fused:{}};
  const unrelated={x1:0,y1:0,x2:20,y2:20,t:.21};
  const base={x1:10,y1:20,x2:70,y2:18,t:.22-age};
  const next={x1:70,y1:18,x2:100,y2:81,t:.22-age};
  game.arcs=[unrelated,base,next];
  v.arc(game,base,true);v.arc(game,next,false);game.time+=age;
  const project=(x,y)=>({x:x+180,y:y+100});
  const drawShip=()=>calls.push(["ship"]);
  if(v.drawCombatLayers) v.drawCombatLayers(ctx,game,project,drawShip);
  else {drawShip();for(const arc of game.arcs) v.drawArc(ctx,game,arc,project);}
  return JSON.parse(JSON.stringify(calls));
}
const oldCode=source(before),newCode=source(after);
const count={untouched:0,combined:0};
for(const angle of [-1.2,0,2.1]) for(const age of [0,.04,.09,.125,.185]){
  for(const [active,advanced] of [[{arc:1},false],[{arc:3,cannon:2},false],
      [{arc:3,drone:3},false],[{cannon:2,drone:3},false],[{cannon:2,drone:3,arc:3},true]]){
    assert.deepEqual(evaluate(newCode,active,angle,age,advanced),evaluate(oldCode,active,angle,age,advanced));
    count.untouched++;
  }
  const loadout={cannon:2,drone:3,arc:3};
  const old=evaluate(oldCode,loadout,angle,age),current=evaluate(newCode,loadout,angle,age);
  const serial=items=>items.map(value=>JSON.stringify(value)).sort();
  assert.deepEqual(serial(old),serial(current),"Only the original draw commands may be reordered");
  assert.equal(old[0][0],"ship");
  const hull=current.findIndex(row=>row[0]==="ship"), start=current.findIndex(row=>row[0]==="beginPath");
  assert(start>=0&&start<hull);
  const open=current.filter(row=>row[0]==="beginPath");
  assert.equal(open.length,2);
  assert(current.lastIndexOf(open[1])>hull);
  const spark=current.findIndex(row=>row[0]==="draw"&&row[4]?.scale===.69);
  assert(spark>hull);
  count.combined++;
}
console.log(JSON.stringify({unchangedCompositionCases:count.untouched,layerOnlyCases:count.combined,
  approvedUI:"byte-identical",approvedCatalog:"byte-identical",gameDiff:"one render-only call"},null,2));
