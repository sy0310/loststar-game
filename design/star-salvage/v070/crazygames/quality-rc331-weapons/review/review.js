"use strict";
const weapons=[
  {no:"W07",id:"prism",name:"折跃棱镜",fields:{motion:"攻击动态"},
    observe:"留意晶弹的亮面与尖端方向，尤其是命中前的独立飞行、命中时分开的碎晶。"},
  {no:"W08",id:"gravity",name:"引力锚",fields:{motion:"技能动态"},
    observe:"看弧纹是否从实际作用边界内向引力中心收拢，敌机和真实伤害脉冲是否仍容易辨认。"},
  {no:"W09",id:"repairpod",name:"自动维修舱",fields:{shape:"实战造型"},
    observe:"只评战斗中的舱体。看嵌入式电池、双臂根部和与舰体相接的挂载座是否清楚。"},
];
const grades=["A","B","C","D"];
const storage="lostship-rc331-weapon-review";
const stage=document.querySelector("#item");
const notice=document.querySelector("#notice");

function restore(){
  try {return JSON.parse(localStorage.getItem(storage)||"{}")||{};}
  catch {return {};}
}
const records=restore();
function valid(item){
  return Object.keys(item.fields).every(field=>grades.includes(records[item.no]?.[field]));
}
function allApproved(){
  return weapons.every(item=>Object.keys(item.fields).every(field=>records[item.no]?.[field]==="A"));
}
let current=weapons.findIndex(item=>!valid(item));
if(current<0) current=weapons.length;

function save(message){
  try {
    localStorage.setItem(storage,JSON.stringify(records));
    notice.textContent=message+"已保存到当前浏览器。";
  } catch {
    notice.textContent=message+"已保存在当前页面，请离开前导出。";
  }
}
function exportResult(){
  const url=URL.createObjectURL(new Blob([JSON.stringify({build:"RC3.2.11",reviews:records},null,2)+"\n"],
    {type:"application/json"}));
  Object.assign(document.createElement("a"),{href:url,download:"lostship-rc331-review.json"}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function loadForm(form,fields,record){
  const scores=form.querySelector("[data-scores]");
  for(const [key,title] of Object.entries(fields)){
    const label=document.createElement("label");
    label.textContent=title;
    const select=Object.assign(document.createElement("select"),{name:key,required:true});
    select.append(new Option("请选择",""),...grades.map(grade=>new Option(grade,grade)));
    select.value=record?.[key]||"";
    label.append(select);
    scores.append(label);
  }
  form.elements.notes.value=record?.notes||"";
}
const values=form=>Object.fromEntries([...new FormData(form)].map(([field,value])=>[field,value.trim()]));

function render(focus=false,mixed=false){
  const wp=weapons[current];
  const fragment=document.querySelector(wp?"#weapon":mixed?"#mixed":"#complete").content.cloneNode(true);
  const get=selector=>fragment.querySelector(selector);
  const heading=get("h2");
  const back=get("[data-previous]");
  if(back&&current>0){
    back.hidden=false;
    back.onclick=()=>{current--;render(true);};
  }
  const exporter=get("[data-export]");
  exporter.hidden=!weapons.some(valid);
  exporter.onclick=exportResult;
  if(wp){
    heading.textContent=wp.no+" "+wp.name;
    get("[data-step]").textContent=`第 ${current+1} 项 / 共 ${weapons.length} 项`;
    get("[data-observe]").textContent=wp.observe;
    get("[data-static]").src=get("[data-static-link]").href=`media/${wp.id}.png`;
    get("[data-gif]").src=`media/${wp.id}.gif`;
    get("[data-clip]").href=get("[data-full-film]").href=`media/${wp.id}.mp4`;
    const form=get("form");
    loadForm(form,wp.fields,records[wp.no]);
    form.onsubmit=event=>{
      event.preventDefault();
      records[wp.no]=values(form);
      if(!allApproved()) delete records.composition;
      save(wp.no);
      current++;
      render(true);
    };
  } else if(mixed) {
    const form=get("form");
    loadForm(form,{grade:"混装综合效果"},records.composition);
    form.onsubmit=event=>{
      event.preventDefault();
      records.composition=values(form);
      save("混装结果");
    };
    get("[data-back]").onclick=()=>render(true);
  } else {
    for(const weapon of weapons){
      const row=document.createElement("li");
      row.textContent=weapon.no+" "+weapon.name+" · "+Object.entries(weapon.fields)
        .map(([key,value])=>value+" "+records[weapon.no][key]).join(" / ");
      get("[data-summary]").append(row);
    }
    const next=get("[data-mixed]");
    next.hidden=!allApproved();
    next.onclick=()=>{if(allApproved()) render(true,true);};
  }
  stage.replaceChildren(fragment);
  if(focus){
    heading.focus({preventScroll:true});
    stage.scrollIntoView({block:"start"});
  }
}
render();
