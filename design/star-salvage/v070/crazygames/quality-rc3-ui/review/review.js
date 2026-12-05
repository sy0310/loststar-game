"use strict";
const modules=[
  ["卡片与字体","旧版、机械 A、能源 B、综合","旧版:rc2-cards","机械 A:visual-a-cards","能源 B:visual-b-cards","综合:desktop-cards","821×462:small-cards","1920×1080 中文:zh-cards"],
  ["D0–D2 配方状态","隔离状态，使用生产界面渲染","旧版公开关系:rc2-cards","D0 空框:fixture-d0","D1 实际拥有搭档:fixture-d1","D2 满级充能:fixture-d2-pause","已知配方实时等级:fixture-known-ranks"],
  ["D3–D4 高级装备","隔离装备，实际产出卡与选卡事务","RC2 进化:rc2-evolution","RC2 融合:rc2-fusion","进化可选:fixture-d3-evo","进化取得:fixture-d4-evo","融合可选:fixture-d3-fusion","融合取得:fixture-d4-fusion"],
  ["暂停","同一逻辑按视口重新布局","RC2:rc2-pause","机械 A:visual-a-pause","能源 B:visual-b-pause","综合桌面:desktop-pause","综合触控视口:mobile-pause"],
  ["战斗仪表","船体、计时、击落、等级及小图标","旧版:rc2-hud","综合:desktop-hud","触控视口:mobile-hud"],
  ["飞船整备","原高精度舰体与实际强化","旧版:rc2-dock","综合:desktop-dock","触控视口:mobile-dock"],
  ["起始武器","免费主炮和六种预约","旧版:rc2-launch","综合:desktop-launch","触控视口:mobile-launch"],
  ["武装图鉴","新档与三项已记录发现","旧版:rc2-archive","新档:desktop-archive","三个已发现项:fixture-partial-archive","十二项展示检查:fixture-full-archive"],
  ["精英战利品与无尽强化","隔离复现真实合法卡池","RC2 强化:rc2-endless","精英战利品:fixture-d3-evo","真实强化选卡:fixture-endless-options"],
  ["突破封锁","15 分钟原规则与新版表现","RC2:rc2-gate","RC3:fixture-gate"],
  ["结算及纪录","同局返航、实际装备与记录","RC2 结算:rc2-result","RC3 结算:fixture-result","RC2 纪录:rc2-board","RC3 纪录:fixture-board"],
  ["电影版首页","原始舰体及场景，更新联动入口","旧版:rc2-home","综合:desktop-home","中文:zh-home"],
];
const $=id=>document.getElementById(id);
const key="lostship.rc3.review";
let notes={};
try {notes=JSON.parse(localStorage.getItem(key)||"{}");}catch{}
function el(tag,attrs={},...children) {
  const node=document.createElement(tag);
  for (const [name,value] of Object.entries(attrs)) node.setAttribute(name,value);
  node.append(...children);
  return node;
}
function imageButton(url,name,pixel=false) {
  const thumbnail=el("img",{src:url,alt:name,loading:"lazy"});
  const button=el("button",{type:"button","aria-label":"放大 "+name},thumbnail);
  button.onclick=()=>{
    $("zoom").src=url;$("zoom").alt=name;$("zoom").classList.toggle("pixel",pixel);
    $("zoom-label").textContent=name;$("detail").showModal();
  };
  return button;
}
for(const [title,scope,...views] of modules) {
  const card=el("article",{},el("h3",{},title),el("p",{},scope));
  const pictures=el("div",{class:"views"});
  for (const view of views) {
    const [caption,file]=view.split(":");
    pictures.append(el("figure",{},imageButton("media/"+file+".png",caption),el("figcaption",{},caption)));
  }
  const grade=el("select",{"aria-label":title+" 审核等级"},...["未填写","A","B","C","D"].map(value=>el("option",{value},value)));
  const note=el("input",{placeholder:"填写局部修改或认可意见","aria-label":title+" 审核意见"});
  grade.value=notes[title]?.grade || "未填写";
  note.value=notes[title]?.note || "";
  grade.onchange=note.oninput=()=>{
    notes[title]={grade:grade.value,note:note.value};
    try {localStorage.setItem(key,JSON.stringify(notes));}catch{}
  };
  card.append(pictures,el("div",{class:"review-input"},grade,note));
  $("modules").append(card);
}
for(const [title,file] of [["桌面键盘与鼠标","desktop"],["触控模拟","mobile"],["精密机械 A","visual-a"],["高级能源 B","visual-b"],["配方及存档事务，隔离实机","fixture"]]){
  $("films").append(el("figure",{},el("video",{src:"media/"+file+".webm",controls:"",preload:"none"}),
    el("figcaption",{},title)));
}
for(const [title,file] of [["正常新档 15 分钟全程原声","ordinary-real-time"],["普通实机突破封锁","ordinary-gate"]]){
  $("films").append(el("figure",{},el("video",{src:"media/"+file+".mp4",controls:"",preload:"none"}),
    el("figcaption",{},title)));
}
const category={all:"全部",active:"主动",passive:"配件",evo:"进化",fusion:"融合",support:"功能",endless:"无尽强化"};
$("group").replaceChildren(...Object.entries(category).map(([value,text])=>el("option",{value},text)));
Promise.all(["../art/generated/index.json","rc2-icons.json"].map(url=>fetch(url).then(response=>response.json())))
  .then(([assetInfo,originals])=>{
    const render=()=>{
      const group=$("group").value;
      const icons=assetInfo.icons.filter(record=>group==="all"||group===record.group);
      $("gallery").replaceChildren(...icons.map(item=>{
        const old=originals.find(record=>record.id===item.id);
        const pieces=["32","64"].map(size=>el("figure",{},imageButton("../art/generated/"+item.files[size].path,
          item.id+" "+size+"px",true),el("figcaption",{},size+"px")));
        if(old) pieces.unshift(el("figure",{},imageButton(old.path,item.id+" RC2",true),el("figcaption",{},"RC2")));
        return el("article",{},el("h3",{},item.id),el("div",{class:"icons"},...pieces));
      }));
    };
    $("group").onchange=render;
    render();
    $("parts").replaceChildren(...Object.keys(assetInfo.parts).map(name=>el("figure",{},
      imageButton("../art/generated/"+name,name,true),el("figcaption",{},name))));
  });
$("export").onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({candidate:"0.7.0-rc3",notes},null,2)],{type:"application/json"}));
  const anchor=el("a",{href:url,download:"lostship-rc3-review.json"});
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
