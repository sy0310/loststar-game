"use strict";
const key="lostship-rc347-fusions-review";
const form=document.querySelector("#review");
const notice=document.querySelector("#notice");
const download=document.querySelector("#export");
const grades=["A","B","C","D"];
let result=null;
try {
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved&&grades.includes(saved.grade)){
    result=saved;
    form.elements.grade.value=saved.grade;
    form.elements.notes.value=saved.notes;
    download.hidden=false;
  }
} catch {}

form.addEventListener("submit",event=>{
  event.preventDefault();
  const grade=form.elements.grade.value;
  if(!grades.includes(grade))return;
  result={grade,notes:form.elements.notes.value.trim()};
  try {
    localStorage.setItem(key,JSON.stringify(result));
    notice.textContent="综合审核已保存到当前浏览器。";
  } catch {
    notice.textContent="请在关闭页面前导出这次审核。";
  }
  download.hidden=false;
});

download.addEventListener("click",()=>{
  const data={review:"RC3.4.7",game:"0.7.0-rc3.4.6-b",scope:"fusion-mixed",...result};
  const blob=new Blob([JSON.stringify(data,null,2)+"\n"],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  Object.assign(document.createElement("a"),{href:url,download:"lostship-rc347-fusions-review.json"}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
