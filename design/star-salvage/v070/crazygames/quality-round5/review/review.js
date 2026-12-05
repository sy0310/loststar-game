"use strict";
const R=window.round5Evidence;
const names={thunderhive:"雷暴蜂群",blastwheel:"爆裂刃环",eventhorizon:"星环奇点",ionbastion:"星舰壁垒"};
const at=id=>document.getElementById(id);
function element(tag,text) {
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
}
function table(id,header,rows){
  if(!rows.length)return;
  const wrap=element("div"), table=element("table");
  wrap.className="tableWrap";
  const head=table.createTHead().insertRow();
  for(const val of header)head.append(element("th",val));
  const body=table.createTBody();
  for(const row of rows){
    const line=body.insertRow();
    for(const column of row)line.append(element("td",column??"—"));
  }
  wrap.append(table);at(id).append(wrap);
}
const fmt=(n,d)=>n+"/"+d;
for(const [title,result] of [
  ["G0 逐局复现",fmt(R.baseline.equal,480)],
  ["G1 候选筛选",fmt(R.done["g1-live"],540)],
  ["独立标准局",fmt(R.done["g4-standard"],480)],
  ["独立无尽局",fmt(R.done["g4-endless"],120)],
]){
  const tile=element("article");tile.append(element("strong",result),element("span",title));at("summary").append(tile);
}
table("standard",["规则","路线","普通档","标准达成","目标融合","融合中位秒","船体中位 %"],R.paths.map(x=>[
  x.arm,names[x.route],x.n,fmt(x.win,x.n),fmt(x.fusions,x.n),x.fusionMedian,x.hull]));
const small=x=>[x.arm,x.n,fmt(x.win,x.n),fmt(x.fusions,x.n),x.fusionMedian,x.hull];
table("baselines",["规则","局数","900 秒达成","目标融合","融合中位秒","船体中位 %"],(R.baselines||[]).map(small));
table("screen",["规则","局数","900 秒达成","目标融合","融合中位秒","船体中位 %"],R.screen.map(small));
table("hive",["规则","局数","900 秒达成","目标融合","融合中位秒","船体中位 %"],R.hive.map(small));
table("cross",["规则","选卡","走位","局数","900 秒达成","融合"],R.cross.map(x=>[x.arm,x.card,x.move,x.n,fmt(x.win,x.n),x.fusions]));
table("crossSame",["选卡","走位","局数","900 秒达成","融合"],
  (R.crossSame||[]).map(x=>[x.card,x.move,x.n,fmt(x.win,x.n),x.fusions]));
table("paired",["路线","配对数","达成900秒共同 / 仅L6 / 仅新 / 均失败","融合共同 / 仅L6 / 仅新 / 均失败"],
  R.paired?.map(x=>[names[x.route],x.n,x.win.join(" / "),x.fused.join(" / ")])||[]);
table("opening",["规则","选卡","局数","300 秒存活","存活者进化"],
  R.opening.map(x=>[x.arm,x.policy,x.n,fmt(x.alive,x.n),fmt(x.evo,x.alive)]));
table("openingRepair",["规则","选卡","局数","300 秒存活","存活者进化"],
  (R.openingRepairHoldout||[]).map(x=>[x.arm,x.policy,x.n,fmt(x.alive,x.n),fmt(x.evo,x.alive)]));
const period={early:"0–5分钟",middle:"5–10分钟",late:"10–15分钟",evolutionBefore:"进化前",evolutionAfter:"进化后",fusionBefore:"目标融合前",fusionAfter:"目标融合后"};
table("windows",["规则","路线","时间窗","样本","输出/秒","击杀/秒","受伤/秒","修复/秒","挡伤/秒","敌人数","控场数","船体%","护盾"],
  (R.windows||[]).flatMap(x=>Object.entries(period).filter(([k])=>x[k]?.n).map(([k,label])=>[x.arm,names[x.route],label,x[k].n,...x[k].values])));
const labels=["15 分钟","20 分钟","25 分钟","30 分钟","40 分钟","60 分钟"];
table("stages",["曲线","成长","局数",...labels],R.curves.map(x=>[x.curve,x.growth,x.n,...x.times]));
table("growthAccess",["成长","局数","实际取得强化",...labels],(R.growthAccess||[]).map(x=>[x.growth,x.n,x.adopted,...x.times]));
for(const entry of R.limits){
  const title=element("h3",names[entry.route]+" · "+entry.censored+" 局到测试上限"), chart=element("div");
  chart.className="chart";
  entry.times.forEach((n,i)=>{
    const row=element("div"), p=element("progress");
    row.className="chart-row";p.max=entry.n;p.value=n;p.setAttribute("aria-label",names[entry.route]+" "+labels[i]);
    row.append(element("span",labels[i]),p,element("span",fmt(n,entry.n)));chart.append(row);
  });
  at("limits").append(title,chart);
}
table("supplies",["路线","分钟","样本","零件中位数"],(R.supplies||[]).map(x=>[names[x.route],x.seconds/60,x.n,x.credits]));
table("live",["实机记录","档位","最新实跑秒","状态","p50 / p95 / p99 ms","超过 50 / 100 / 250ms"],Object.entries(R.live).map(([name,run])=>{
  const end=run.end || run.rows?.at(-1) || {};
  return [name,run.scope,Math.round(end.time || 0),run.status || "运行中",
    end.p50===undefined?"—":[end.p50,end.p95,end.p99].map(x=>x.toFixed(1)).join(" / "),
    end.over50===undefined?"—":[end.over50,end.over100,end.over250].join(" / ")];
}));
table("browsers",["检查","浏览器","状态","范围或阻塞"],Object.entries(R.checks).map(([name,run])=>[
  name,run.browser,run.status,run.error || run.scope]));
for(const item of R.images || []){
  const figure=element("figure"), img=element("img");
  img.src=item.href;img.alt=item.title;img.loading="lazy";
  figure.append(img,element("figcaption",item.title));at("fieldPictures").append(figure);
}
for(const item of R.media || []){
  const figure=element("figure"), video=element("video");
  video.src=item.href;video.controls=true;video.preload="metadata";
  figure.append(video,element("figcaption",item.title));at("videos").append(figure);
}
for(const item of R.files || []) {
  const p=element("p"), a=element("a",item.title);a.href=item.href;p.append(a);
  if(item.sha256) p.append(element("code",item.sha256));
  at("files").append(p);
}
