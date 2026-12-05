"use strict";
const data=window.roundFour;
const node=id=>document.getElementById(id);
const make=(tag,value)=>{
  const el=document.createElement(tag);
  if(value!==undefined) el.textContent=value;
  return el;
};
const routes={thunderhive:"雷暴蜂群",blastwheel:"爆裂刃环",eventhorizon:"星环奇点",ionbastion:"星舰壁垒"};
const strategies={routeOnly:"纯路线",defenseMix:"混合防御",dynamic:"按血量动态",postFusion:"融合后补防",mixed:"原混合"};
const fmt=(n,d)=>d ? n+"/"+d+" · "+(100*n/d).toFixed(1)+"%" : "—";

function table(id,head,rows) {
  const wrap=make("div"), tab=make("table");
  wrap.className="tableWrap";
  const header=tab.createTHead().insertRow();
  for(const v of head) header.append(make("th",v));
  const body=tab.createTBody();
  for(const row of rows) {
    const line=body.insertRow();
    for(const v of row) line.append(make("td",v??"—"));
  }
  wrap.append(tab);
  node(id).append(wrap);
}

node("status").textContent=data.status;
node("opening").textContent=data.opening;
node("fingerprint").textContent=data.deaths;
const bal=data.models;
table("balances",["规则","选卡与走位","路线","目标融合","通关","融合后通关","船体中位 %"],
  bal.independent.map(x=>[x.arm,strategies[x.strategy]+" / "+(x.movement==="aware"?"避险":"原走位"),routes[x.route],
                         fmt(x.fused,x.n),fmt(x.wins,x.n),fmt(x.targetWins,x.n),x.hullMedian]));
table("strategies",["策略","走位","路线","融合","通关","每分钟失血"],bal.strategies.map(x=>[
  strategies[x.strategy],x.movement,routes[x.route],fmt(x.fused,x.n),fmt(x.wins,x.n),x.damageTakenPerMinuteMedian]));
table("pilot",["规则","策略","路线","融合","通关","船体中位 %"],bal.pilot.map(x=>[
  x.arm,strategies[x.strategy],routes[x.route],fmt(x.fused,x.n),fmt(x.wins,x.n),x.hullMedian]));
table("paired",["路线","配对局数","routebalance 融合 / support 融合","routebalance 通关 / support 通关","切换规则新增 / 失去通关"],
  bal.priorPairs.map(x=>[routes[x.route],x.n,x.fromFusion+" / "+x.toFusion,x.fromWins+" / "+x.toWins,x.gained+" / "+x.lost]));
table("technical",["验收项","状态","观察"],data.checks);
table("frames",["运行","时长","帧间隔 p95","最大","＞50ms","＞100ms","＞250ms"],data.frames);
for(const item of data.clips){
  const figure=make("figure"), clip=make("video");
  clip.src="../previews/"+item.file; clip.controls=true; clip.preload="none"; clip.playsInline=true;
  clip.poster="../previews/posters/"+item.file.replace(/\.mp4$/,".png");
  figure.append(clip,make("figcaption",routes[item.id]+" · "+(item.kind==="evo"?"双武器进化":"融合")));
  node("clips").append(figure);
}
for(const {label,href} of data.longrun) {
  const p=make("p"), a=make("a",label);
  a.href=href; p.append(a); node("longrun").append(p);
}
