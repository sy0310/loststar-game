"use strict";
const storage="lostship-rc327-weapon-review";
const weapons=[
  {no:"W07", id:"prism", name:"折跃棱镜", form:["双叉单晶","三棱折射架"], action:"攻击动态",
    note:"对照轨道节点、实际晶弹路径与命中反馈，观察单晶和三棱结构在战斗中是否容易区分。"},
  {no:"W08", id:"gravity", name:"引力锚", form:["三爪约束环","四角引力笼"], action:"技能动态",
    note:"观察实际引力中心、范围边缘以及卷入的敌机。"},
  {no:"W09", id:"repairpod", name:"自动维修舱", form:["方舱双臂","环舱双臂"], action:"修复动态",
    note:"观察受损后原有的持续修复，注意机械臂和舰体局部传输反馈。"},
];
const grades=["A","B","C","D"];
const confirmed={W07:{choice:"A",ui:"A",shape:"A",motion:"B",notes:""}};
const queue=weapons.filter(({no})=>!confirmed[no]);
const stage=document.querySelector("#item");
const notice=document.querySelector("#notice");

function restore() {
  try {
    const saved=JSON.parse(localStorage.getItem(storage)||"{}");
    return Object.fromEntries(weapons.filter(({no})=>["A","B"].includes(saved?.[no]?.choice) &&
      ["ui","shape","motion"].every(key=>grades.includes(saved[no][key]))).map(({no})=>[no,saved[no]]));
  } catch { return {}; }
}
const localReviews=restore();
const records={...localReviews,...confirmed};
let current=queue.findIndex(({no})=>!records[no]);
if(current<0) current=queue.length;

function exportResults() {
  const payload=JSON.stringify({build:"RC3.2.7",weapons:records},null,2)+"\n";
  const url=URL.createObjectURL(new Blob([payload],{type:"application/json"}));
  Object.assign(document.createElement("a"),{href:url,download:"lostship-rc327-review.json"}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function render(focus=false) {
  const wp=queue[current];
  const fragment=document.querySelector(wp?"#weapon":"#complete").content.cloneNode(true);
  const get=selector=>fragment.querySelector(selector);
  const heading=get("h2");
  const previous=get("[data-previous]");
  if(current>0) {
    previous.hidden=false;
    previous.onclick=()=>{current--;render(true);};
  }
  const exportButton=get("[data-export]");
  exportButton.hidden=!Object.keys(records).length;
  exportButton.onclick=exportResults;
  if(wp) {
    heading.textContent=wp.no+" "+wp.name;
    get("[data-step]").textContent=`第 ${weapons.indexOf(wp)+1} 项 / 共 ${weapons.length} 项`;
    get("[data-observe]").textContent=wp.note;
    get("[data-art]").innerHTML=["a","b"].map((tag,index)=>{
      const path=`art/${wp.id}/${tag}/`;
      return `<figure><a href="${path}128.png"><img src="${path}128.png" width="128" height="128" alt="造型 ${tag.toUpperCase()} 的透明 UI 图标"></a>
        <figcaption>${tag.toUpperCase()} · ${wp.form[index]}</figcaption><nav aria-label="透明原图">
        ${[16,24,32,64,96,128].map(size=>`<a href="${path}${size}.png">${size}px</a>`).join("")}
        <a href="../art/native/${tag}/${wp.id}-0.png">战斗精灵</a></nav></figure>`;
    }).join("");
    get("[data-static]").src=get("[data-static-link]").href=`media/${wp.id}.png`;
    get("[data-gif]").src=`media/${wp.id}.gif`;
    get("[data-film]").href=get("[data-full-film]").href=`media/${wp.id}.mp4`;
    get("[data-motion-label]").textContent=wp.action;
    const form=get("form");
    for(const select of form.querySelectorAll("[data-grade]"))
      select.replaceChildren(new Option("请选择",""),...grades.map(grade=>new Option(grade,grade)));
    for(const [name,value] of Object.entries(records[wp.no]||{})) form.elements[name].value=value;
    form.onsubmit=event=>{
      event.preventDefault();
      const review=Object.fromEntries([...new FormData(form)].map(([name,value])=>[name,value.trim()]));
      records[wp.no]=localReviews[wp.no]=review;
      try {
        localStorage.setItem(storage,JSON.stringify(localReviews));
        notice.textContent=wp.no+" 已保存到当前浏览器。";
      } catch {
        notice.textContent=wp.no+" 已保存在当前页面。请在关闭前导出。";
      }
      current++;
      render(true);
    };
  } else {
    for(const wp of weapons) {
      const row=document.createElement("li");
      const result=records[wp.no];
      row.textContent=`${wp.no} ${wp.name} · ${result.choice} · UI ${result.ui} / 造型 ${result.shape} / 动态 ${result.motion}`;
      get("[data-summary]").append(row);
    }
  }
  stage.replaceChildren(fragment);
  if(focus) {
    heading.focus({preventScroll:true});
    stage.scrollIntoView({block:"start"});
  }
}
render();
