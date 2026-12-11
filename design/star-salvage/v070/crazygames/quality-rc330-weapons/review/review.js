"use strict";
const key="lostship-rc330-repairpod-review";
const form=document.querySelector("#motion");
const notice=document.querySelector("#notice");
const exporter=document.querySelector("#export");

function restored(){
  try {
    const review=JSON.parse(localStorage.getItem(key)||"null");
    if(["A","B"].includes(review?.choice)&&["A","B","C","D"].includes(review.motion)) return review;
  } catch {}
  return null;
}
let record=restored();
if(record){
  for(const field of ["choice","motion","notes"]) form.elements[field].value=record[field]||"";
  exporter.hidden=false;
}
form.addEventListener("submit",event=>{
  event.preventDefault();
  record=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
  try {
    localStorage.setItem(key,JSON.stringify(record));
    notice.textContent="W09 复审意见已保存到当前浏览器。";
  } catch {
    notice.textContent="W09 复审意见已保存到当前页面，请在关闭前导出。";
  }
  exporter.hidden=false;
});
exporter.addEventListener("click",()=>{
  const data=JSON.stringify({build:"RC3.2.10",weapons:{W09:record}},null,2)+"\n";
  const url=URL.createObjectURL(new Blob([data],{type:"application/json"}));
  Object.assign(document.createElement("a"),{href:url,download:"lostship-rc330-w09-review.json"}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
