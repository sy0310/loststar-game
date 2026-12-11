"use strict";
const key="lostship-rc3311-ev05-review";
const form=document.querySelector("#review");
const notice=document.querySelector("#notice");
const exporter=document.querySelector("#export");
const fields=["choice","icon","shape","motion","notes"];
const grades=["A","B","C","D"];

function valid(value){
  return ["A","B"].includes(value?.choice)&&["icon","shape","motion"].every(key=>grades.includes(value[key]));
}
function stored(){
  try {
    const entry=JSON.parse(localStorage.getItem(key)||"null");
    if(valid(entry)) return entry;
  } catch {}
  return null;
}

let result=stored();
if(result){
  for(const field of fields) form.elements[field].value=result[field]||"";
  exporter.hidden=false;
}

form.addEventListener("submit",event=>{
  event.preventDefault();
  const values=Object.fromEntries([...new FormData(form)].map(([field,value])=>[field,value.trim()]));
  if(!valid(values)) return;
  result=values;
  try {
    localStorage.setItem(key,JSON.stringify(result));
    notice.textContent="EV05 审核已保存到当前浏览器。";
  } catch {
    notice.textContent="EV05 审核已保存在当前页面，请在关闭前导出。";
  }
  exporter.hidden=false;
});

exporter.addEventListener("click",()=>{
  const payload={build:"RC3.3.11",weapons:{EV05:result}};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+"\n"],{type:"application/json"}));
  Object.assign(document.createElement("a"),{href:url,download:"lostship-rc3311-ev05-review.json"}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
