const weapons={
  cannon:["W01","脉冲主炮","A 为单管炮口与舰载炮架。B 为开口双导轨与外露脉冲舱。"],
  drone:["W02","护航无人机","A 为前掠机首与独立推进翼。B 为双弧形矢量舱与中央机体。"],
  arc:["W03","电弧线圈","A 为横置铜绕组与叉式高压电极。B 为双立柱电极与带固定座的变压器。"],
  missile:["W04","震荡导弹"],blade:["W05","旋刃护卫"],shield:["W06","离子护盾"],
  prism:["W07","折跃棱镜"],gravity:["W08","引力锚"],repairpod:["W09","自动维修舱"]
};
const alternatives={rc31:"RC3.1 原版",a:"RC3.2 A · 首选",b:"RC3.2 B · 对照"};
const viewports={821:"821 × 462",907:"907 × 510",1280:"1280 × 720",1920:"1920 × 1080",390:"390 × 844 · 触控模拟"};
const common={cards:"普通升级卡",hud:"战斗 HUD",collection:"图鉴收藏网格"};
const other={starter:"起始武器",pause:"装备暂停",detail:"图鉴详情",recipe:"在役配方",results:"返航结算"};
const $=id=>document.getElementById(id);
const key="lostship-rc32-weapons-review-v1";
let reviews={};
try{reviews=JSON.parse(localStorage.getItem(key)||"{}");}catch{}
let weapon="cannon";
let boardSize=128;
const newStyles=["a","b"];

function options(select,values) {
  select.replaceChildren(...Object.entries(values).map(([id,label])=>new Option(label,id)));
}
function raw(weapon,style,size) {return "art/"+weapon+"/"+style+"/"+size+".png";}
function renderAssets() {
  boardSize=Number($("size").value);
  const scale=Number($("zoom").value), matte=$("matte").value;
  $("artworks").innerHTML=Object.entries(alternatives).map(([style,label])=>{
    const size=style==="rc31" ? (boardSize<=32?32:64) : boardSize;
    const url=raw(weapon,style,size);
    return '<figure><div class="artmatte '+matte+'"><a href="'+url+'"><img src="'+url+
      '" alt="'+label+' '+weapons[weapon][1]+'" width="'+size*scale+'" height="'+size*scale+'"></a></div>'+
      '<figcaption>'+label+' · '+size+' px · <a href="'+url+'">透明 PNG</a>'+
      (style==="rc31"?"":' · <a href="../sources/'+weapon+'-'+style+'.png">提取前原稿</a>')+'</figcaption></figure>';
  }).join("");
  $("scaled").innerHTML=Object.entries(alternatives).map(([style,label])=>
    '<figure><figcaption>'+label+' · 1× 识别尺寸</figcaption><div class="native">'+
    [16,24,32].map(size=>'<span><img alt="" src="'+raw(weapon,style,style==="rc31"?32:size)+'" width="'+size+
      '" height="'+size+'">'+size+' px</span>').join("")+'</div></figure>').join("");
}
function renderShots() {
  const viewport=$("viewport").value;
  const scene=$("scene").value;
  const detailed=["detail","recipe","known"].includes(scene);
  const label=$("scene").selectedOptions[0].textContent;
  $("scene-note").textContent=scene==="known"
    ? "先实际领取进化并刷新存档，再在图鉴打开已发现的配方。"
    : "三个固定包在同一布置中运行，点击画面查看原始截图。";
  $("screens").innerHTML=Object.entries(alternatives).map(([variant,title])=>{
    const url="evidence/"+variant+"-"+viewport+"-"+scene+(detailed?"-"+weapon:"")+".png";
    return '<figure><a href="'+url+'"><img src="'+url+'" alt="'+title+' · '+label+'"></a><figcaption>'+title+'</figcaption></figure>';
  }).join("");
}
function selectViewport() {
  const before=$("scene").value, narrow=["821","907"].includes($("viewport").value);
  const names={...common,...(narrow?other:{}),...($("viewport").value==="907"?{known:"已发现配方"}:{})};
  options($("scene"),names);
  if (names[before]) $("scene").value=before;
  renderShots();
}
function renderRatings() {
  $("ratings").replaceChildren();
  for (const style of newStyles) {
    const box=document.createElement("div");
    box.className="rating";
    box.innerHTML='<label>'+alternatives[style]+' <select><option value="">待签收</option>'+
      '<option value="A">A · 通过</option><option value="B">B · 局部精修</option>'+
      '<option value="C">C · 返工造型或材质</option><option value="D">D · 更换方向</option></select></label>'+
      '<label>补充修改意见<textarea></textarea></label>';
    const select=box.querySelector("select"), note=box.querySelector("textarea");
    const id=weapon+"-"+style, existing=reviews[id];
    select.value=existing?.grade||"";
    note.value=existing?.note||"";
    const persist=()=>{
      reviews[id]={grade:select.value,note:note.value,updated:new Date().toISOString()};
      try{localStorage.setItem(key,JSON.stringify(reviews));$("save-note").textContent="已保存";}
      catch{$("save-note").textContent="当前浏览器无法持久化，仍可导出本次记录。";}
    };
    select.onchange=persist;
    note.oninput=persist;
    $("ratings").append(box);
  }
}
function selectWeapon(id) {
  weapon=id;
  const [code,name,note]=weapons[id];
  const waiting=!note;
  $("weapon-id").textContent=code+" / "+id;
  $("weapon-title").textContent=name;
  $("weapon-note").textContent=note||"";
  $("pending").hidden=!waiting;
  $("inspector").hidden=waiting;
  $("save-note").textContent="";
  for (const button of $("weapons").querySelectorAll("button")) button.setAttribute("aria-current",String(button.value===id));
  if (!waiting) {renderAssets();renderShots();renderRatings();}
}
for (const [id,[code,name,note]] of Object.entries(weapons)) {
  const button=document.createElement("button");
  button.type="button";button.value=id;
  button.innerHTML=code+" "+name+"<small>"+(note?"可审核":"待启动")+"</small>";
  button.onclick=()=>selectWeapon(id);
  $("weapons").append(button);
}
options($("size"),{"16":"16 px","24":"24 px","32":"32 px","64":"64 px","96":"96 px","128":"128 px"});
$("size").value=String(boardSize);
if (innerWidth<960) $("zoom").value="1";
options($("viewport"),viewports);
$("viewport").value="821";
$("viewport").onchange=selectViewport;
$("scene").onchange=renderShots;
$("size").onchange=$("zoom").onchange=$("matte").onchange=renderAssets;
$("export").onclick=()=>{
  const content=JSON.stringify({candidate:"RC3.2",baseline:"86313fc",exported:new Date().toISOString(),reviews},null,2);
  const href=URL.createObjectURL(new Blob([content],{type:"application/json"}));
  const link=document.createElement("a");
  link.href=href;link.download="lostship-rc32-weapon-review.json";link.click();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
};
selectViewport();
selectWeapon("cannon");
