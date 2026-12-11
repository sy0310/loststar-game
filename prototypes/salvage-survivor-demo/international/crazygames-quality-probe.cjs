#!/usr/bin/env node
/* v0.7.0 Q1 unit-model replay. No real rendering, audio, storage or player metrics.
   QA is enabled only in memory; never use this script to create a game package.
   Run from any directory: node international/crazygames-quality-probe.cjs [output.json]
*/
function clone(v){
  if(v===null||typeof v!=="object")return v;
  if(v instanceof Set)return new Set([...v].map(clone));
  if(v instanceof Map)return new Map([...v].map(([k,x])=>[clone(k),clone(x)]));
  if(Array.isArray(v))return v.map(clone);
  return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,clone(x)]));
}
function unique(source,before,after){
  if(source.split(before).length!==2)throw Error("Unexpected anchor: "+before);
  return source.replace(before,()=>after);
}
async function runProbe(raw,layout,quality,rhythm){
  const input={
    html:unique(raw.html,"<body>",'<body class="crazygames">'),
    game:unique(unique(raw.game,'const QA = new URLSearchParams(location.search).has("qa");','const QA = false;'),'if (["escape", "p"].includes(key))','if (key === "p")'),
    css:raw.css
  };
  const variants={A:layout(input,"A"),B:layout(input,"B"),C:layout(input,"C")};
  variants.BQ=quality(variants.B);variants.CQ=quality(variants.C);
  variants.BQ2=rhythm(variants.BQ);variants.CQ2=rhythm(variants.CQ);
  // Spawn-radius hypotheses (model only, not a release change). Cap only ordinary
  // spawn x reach. If later used in wide presentation, in-view arrivals need a
  // readable warp warning; this probe does not prove that visual quality.
  for(const id of ["BQ","CQ"]){
    for(const cap of [280,330]){
      variants[id+"-"+cap]={...variants[id],game:unique(variants[id].game,"ex = VW / 2 + 30,",
        "ex = cgDesktop() && !special ? Math.min(VW / 2 + 30, "+cap+") : VW / 2 + 30,")};
    }
  }
  async function model(id,width,height){
    const elements=new Map(),listeners=new Map(),audioEvents={};
    const ctx=new Proxy({}, {get:(t,k)=>t[k]||(()=>{}),set:(t,k,v)=>(t[k]=v,true)});
    function element(key){
      if(!elements.has(key))elements.set(key,{style:{},classList:{add(){},remove(){},toggle(){}},
        hidden:true,textContent:"",innerHTML:"",addEventListener(){},querySelectorAll(){return[]},setAttribute(){},
        getContext:()=>ctx,getBoundingClientRect:()=>({width,height,left:0,top:0}),setPointerCapture(){}});
      return elements.get(key);
    }
    const scope={
      console:{log(){},error(){},warn(){}},structuredClone:clone,
      URLSearchParams:class{has(){return true}},crypto:{getRandomValues:a=>a.fill(413)},
      performance:{now:()=>0},location:{search:"?qa=1"},requestAnimationFrame:()=>1,
      addEventListener:(name,fn)=>listeners.set(name,fn),
      matchMedia:q=>({matches:q.includes("min-width")}),
      document:{getElementById:element,querySelector:element,addEventListener(){},hidden:false},
      SurvivorBuild:{version:"unit",commit:"MODEL_ONLY",dirty:true},
      SurvivorAudio:{play:id=>{audioEvents[id]=(audioEvents[id]||0)+1},setState(){},inspect:()=>({settings:{music:.5,sfx:.7,muted:false}}),configure(){},unlock:async()=>{}},
      SurvivorArt:{icon:()=>"",draw(){},frameAt:()=>0,load:async()=>{},loaded:()=>74,catalog:{}},
      SurvivorPersistence:{create:async()=>({read:async()=>({record:{
        schema:1,revision:0,profile:{credits:0,best:0,runs:0,hull:0,gun:0},active:null,receipts:[],lastResult:null
      }}),subscribe(){}})}
    };
    scope.window=scope;
    const evaluate=source=>new Function("scope","with(scope){"+source+"\n}")(scope);
    evaluate(raw.art);scope.SurvivorArt.catalog=scope.SurvivorArtCatalog;
    evaluate(raw.balance);
    evaluate(unique(variants[id].game,"const QA = false;","const QA = true;"));
    for(let i=0;i<10;i++)await Promise.resolve();
    if(!scope.SurvivorDemo.ready())throw Error("Model init: "+element("saveStatus").textContent);
    return {q:scope.SurvivorQA,scope,listeners,audioEvents};
  }
  function press(m,key,extra={}){
    let prevented=false;
    m.listeners.get("keydown")({key,target:{tagName:"BODY"},preventDefault(){prevented=true},...extra});
    return prevented;
  }
  const m=await model("BQ",680,510),g=m.q.startModel(413);
  m.q.level();
  if(g.mode!=="upgrade")throw Error("No upgrade");
  const before=JSON.stringify(m.q.snapshot());
  const denied=[{repeat:true},{ctrlKey:true},{shiftKey:true},{target:{tagName:"INPUT"}},{target:{isContentEditable:true}}];
  for(const extra of denied){
    press(m,"1",extra);
    if(JSON.stringify(m.q.snapshot())!==before)throw Error("Blocked input changed snapshot");
  }
  if(!press(m,"1")||g.mode!=="play")throw Error("Key choice not applied");
  const after=JSON.stringify(m.q.snapshot());
  press(m,"1",{repeat:true});
  if(JSON.stringify(m.q.snapshot())!==after)throw Error("Repeat changed snapshot");
  async function replay(id,seed,cap=60,strategy="first") {
    const width=id.startsWith("B")?680:id.startsWith("C")?907:480,height=510;
    const ms=await model(id,width,height),q=ms.q,g=q.startModel(seed);
    const marks=[10,20,30,60,120,180,300],observed={},dirs=["a","s","d","w"];
    let first=null,picks=0,it=0;
    while(g.time<cap&&["play","upgrade"].includes(g.mode)){
      if(++it>cap*20)throw Error("Stalled "+id);
      if(g.mode==="upgrade"){
        if(first===null)first=g.time;
        picks++;
        let index=0;
        if(strategy==="thunder"){
          const targets=["arc","drone","capacitor","lock","chainstorm","hunterswarm","thunderhive"];
          const options=g.presented;
          const repair=options.findIndex(o=>o.id==="repair");
          const special=options.findIndex(o=>o.id==="thunderhive"||(["evo","fusion"].includes(o.kind)&&targets.includes(o.id)));
          const upgrade=options.findIndex(o=>targets.includes(o.id)||o.grants?.some(grant=>targets.includes(grant.id)));
          if(g.p.hp/g.p.maxhp<.4&&repair>=0)index=repair;else if(special>=0)index=special;else if(upgrade>=0)index=upgrade;
        }
        if(id.includes("Q")){
          if(!press(ms,String(index+1)))throw Error("Key not accepted");
        } else if(!q.select(index))throw Error("Pick failed");
        continue;
      }
      g.keys={[dirs[Math.floor(g.time/1.3)%4]]:true};
      q.step(.25);
      for(const mark of marks)if(mark<=cap&&g.time>=mark&&!observed[mark]){
        observed[mark]={level:g.level,kills:g.kills,enemies:g.enemy.filter(e=>e.hp>0).length,
          onScreen:g.enemy.filter(e=>e.hp>0&&Math.abs(e.x-g.camera.x)<=width/2&&e.y-g.camera.y>=-height*.51&&e.y-g.camera.y<=height*.49).length,
          hp:Math.round(g.p.hp)};
      }
    }
    return {id,seed,strategy,cap,firstUpgrade:first===null?null:+first.toFixed(2),picks,
      survival:+g.time.toFixed(2),level:g.level,kills:g.kills,credits:g.credits,observed,
      firstEvolution:g.metrics.events.find(e=>e.kind==="evo")?.time??null,
      firstFusion:g.metrics.events.find(e=>e.kind==="fusion")?.time??null,
      firstElite:g.metrics.events.find(e=>e.kind==="elite")?.time??null,
      audioEvents:ms.audioEvents,snapshot:JSON.stringify(q.snapshot())};
  }
  const seeds=[413,92,38191],ids=["A","B","C","BQ","CQ","BQ-280","BQ-330","CQ-280","CQ-330","BQ2","CQ2"],results=[];
  for(const seed of seeds)for(const id of ids)results.push(await replay(id,seed));
  const equality=[];
  for(const seed of seeds)for(const id of ["B","C"]){
    const a=results.find(r=>r.seed===seed&&r.id===id),b=results.find(r=>r.seed===seed&&r.id===id+"Q");
    equality.push({seed,layout:id,equal:a.snapshot===b.snapshot});
    if(a.snapshot!==b.snapshot||JSON.stringify(a.audioEvents)!==JSON.stringify(b.audioEvents))throw Error("Q1 model or audio dispatch changed "+id+" "+seed);
  }
  const rhythmEquality=[];
  for(const seed of seeds)for(const id of ["BQ","CQ"]){
    const a=results.find(r=>r.seed===seed&&r.id===id+"-280"),b=results.find(r=>r.seed===seed&&r.id===id+"2");
    rhythmEquality.push({seed,layout:id,equal:a.snapshot===b.snapshot});
    if(a.snapshot!==b.snapshot)throw Error("Q2 early runtime differs from 280 probe");
  }
  const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
  const summary=ids.map(id=>{
    const rows=results.filter(r=>r.id===id),complete=rows.filter(r=>r.survival>=60).length;
    return {id,complete,firstUpgrade:median(rows.map(r=>r.firstUpgrade??999)),
      level:median(rows.map(r=>r.level)),kills:median(rows.map(r=>r.kills)),credits:median(rows.map(r=>r.credits)),
      onScreen30:median(rows.map(r=>r.observed[30]?.onScreen??0)),hp60:median(rows.map(r=>r.observed[60]?.hp??0))};
  });
  const extended=[];
  for(const seed of seeds)for(const id of ["A","BQ","CQ","BQ2","CQ2"])extended.push(await replay(id,seed,300));
  for(const seed of seeds)for(const id of ["A","BQ2","CQ2"])extended.push(await replay(id,seed,300,"thunder"));
  const extendedSummary=[];
  for(const strategy of ["first","thunder"])for(const id of ["A","BQ","CQ","BQ2","CQ2"]){
    const rows=extended.filter(r=>r.id===id&&r.strategy===strategy);if(!rows.length)continue;
    extendedSummary.push({id,strategy,complete:rows.filter(r=>r.survival>=300).length,runs:rows.length,
      survival:median(rows.map(r=>r.survival)),level:median(rows.map(r=>r.level)),kills:median(rows.map(r=>r.kills)),
      evolved:rows.filter(r=>r.firstEvolution!==null).length,fused:rows.filter(r=>r.firstFusion!==null).length,
      firstEvolutionTimes:rows.map(r=>r.firstEvolution),firstFusionTimes:rows.map(r=>r.firstFusion)});
  }
  return {scope:"MODEL_ONLY_60S_AND_300S_FIXED_SEEDS_NOT_PLAYER_OR_RENDER_TEST",seeds,
    keyboard:{blocked:denied.length,accepted:1,postPickRepeatIgnored:true},equality,rhythmEquality,summary,extendedSummary,
    rows:results.map(({snapshot,...rest})=>rest),extended:extended.map(({snapshot,...rest})=>rest)};
}
module.exports={runProbe};
if(require.main===module){
  const fs=require("node:fs"),path=require("node:path"),root=path.resolve(__dirname,"..");
  const read=p=>fs.readFileSync(path.join(root,p),"utf8");
  const raw={html:read("index.html"),game:read("src/game.js"),balance:read("src/balance.js"),art:read("src/art-catalog.js"),css:read("international/locale.css")};
  runProbe(raw,require("./crazygames-layout-lab.cjs").rewriteLayout,require("./crazygames-quality-layer.cjs").rewriteQuality,require("./crazygames-quality-layer.cjs").rewriteRhythm)
    .then(report=>{const output=process.argv[2];if(output)fs.writeFileSync(output,JSON.stringify(report,null,2)+"\n",{flag:"wx"});console.log(JSON.stringify({summary:report.summary,extendedSummary:report.extendedSummary},null,2));})
    .catch(e=>{console.error(e);process.exitCode=1;});
}
