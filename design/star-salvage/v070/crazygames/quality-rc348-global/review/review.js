"use strict";
const media="media/";
const iconIds="cannon drone arc missile blade shield prism gravity repairpod piercebeam hunterswarm chainstorm meteorbarrage spiralsaw reactiveaegis kaleidoscope collapse thunderhive blastwheel eventhorizon ionbastion".split(" ");
const names="脉冲主炮 护航无人机 电弧线圈 震荡导弹 旋刃护卫 离子护盾 折跃棱镜 引力锚 自动维修舱 贯星轨炮 猎手蜂群 星链雷网 彗星弹幕 磁旋收割阵 反应壁垒 万花星阵 坍缩星核 雷暴蜂群 爆裂刃环 星环奇点 星舰壁垒".split(" ");
const sizes=[16,24,32,64,96,128];
const table=document.createElement("table");
table.innerHTML="<thead><tr><th>武器</th>"+sizes.map(px=>"<th>"+px+" px</th>").join("")+"</tr></thead><tbody>"+
  iconIds.map((id,i)=>"<tr><th scope=\"row\">"+names[i]+"</th>"+sizes.map(px=>
    '<td><img loading="lazy" width="'+px+'" height="'+px+'" alt="'+names[i]+'" src="icons/'+id+'-'+px+'.png"></td>').join("")+"</tr>").join("")+"</tbody>";
document.querySelector("#icon-grid").append(table);
function addScenes(where, scenes) {
  for(const [id,label] of scenes) {
    const article=document.createElement("article");
    article.innerHTML="<h3>"+label+"</h3>"+'<div class="duo">'+[1280,821].map(px=>
      '<figure><img loading="lazy" alt="'+label+' · '+px+'" src="'+media+id+'-'+px+'.gif">'+
      '<figcaption>'+px+' px · <a href="'+media+id+'-'+px+'.png">静帧</a> · <a href="'+media+id+'-'+px+'.mp4">MP4</a></figcaption></figure>'
    ).join("")+"</div>";
    document.querySelector(where).append(article);
  }
}
addScenes("#crystal-scenes",[["prism","W07 折跃棱镜"],["crown","EV07 万花星阵"],["singularity","FU03 星环奇点"]]);
addScenes("#battle-scenes",[
  ["starterA","基础武器 · 火力与支援"],["starterB","基础武器 · 近身和控制"],
  ["evolvedA","进化武器 · 火力"],["evolvedB","进化武器 · 近身和控制"],
  ["gold","雷暴蜂群＋星舰壁垒"],["orbit","爆裂刃环＋星环奇点"],
  ["boss","三融合＋自动维修舱 · Boss 二阶段"],["mixedBuild","基础、进化、融合 · 满六槽"]
]);
const keys={crystal:"FU03 晶体",field:"FU03 向心与坍缩",hud:"HUD 装备识别",
            blast:"FU02 密集切削爆破",readability:"Boss 与密集战斗辨识",overall:"综合签收"};
const container=document.querySelector("#grades");
for(const [key,name] of Object.entries(keys)){
  const label=document.createElement("label");
  const select=document.createElement("select");
  select.name=key;
  select.required=true;
  for(const value of ["","A","B","C","D"])select.add(new Option(value||"请选择",value));
  label.append(name,select);
  container.append(label);
}
const form=document.querySelector("#rating");
const key="loststar-review-rc348";
const msg=document.querySelector("#message");
let cached;
try {cached=JSON.parse(localStorage.getItem(key));} catch {}
for(const [name,value] of Object.entries(cached?.scores||{})){
  if(form.elements.namedItem(name))form.elements.namedItem(name).value=value;
}
if(cached)form.elements.notes.value=cached.notes||"";
function ratings(){
  const {notes,...scores}=Object.fromEntries(new FormData(form));
  return {build:"0.7.0-rc3.4.8",scores,notes};
}
form.addEventListener("submit",event=>{
  event.preventDefault();
  try {
    localStorage.setItem(key,JSON.stringify(ratings()));
    msg.textContent="已保存到当前浏览器。";
  } catch {
    msg.textContent="当前浏览器无法保存本地记录，可导出 JSON。";
  }
});
document.querySelector("#export").addEventListener("click",()=>{
  if(!form.reportValidity())return;
  const blob=new Blob([JSON.stringify(ratings(),null,2)+"\n"],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download="loststar-rc348-review.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
