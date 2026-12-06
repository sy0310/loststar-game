"use strict";
const key="lostship-rc333-mixed-review";
const form=document.querySelector("#review");
const notice=document.querySelector("#notice");
const exporter=document.querySelector("#export");
const grades=["A","B","C","D"];

function stored(){
  try {
    const entry=JSON.parse(localStorage.getItem(key)||"null");
    if(grades.includes(entry?.grade)) return entry;
  } catch {}
  return null;
}

let result=stored();
if(result){
  form.elements.grade.value=result.grade;
  form.elements.notes.value=result.notes||"";
  exporter.hidden=false;
}

form.addEventListener("submit",event=>{
  event.preventDefault();
  const values=new FormData(form);
  if(!grades.includes(values.get("grade"))) return;
  result={grade:values.get("grade"),notes:values.get("notes").trim()};
  try {
    localStorage.setItem(key,JSON.stringify(result));
    notice.textContent="审核已保存到当前浏览器。";
  } catch {
    notice.textContent="审核已保存到当前页面，请在关闭前导出。";
  }
  exporter.hidden=false;
});

exporter.addEventListener("click",()=>{
  const payload={build:"0.7.0-rc3.2.13-a",review:"six-slot-composition",...result};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+"\n"],{type:"application/json"}));
  Object.assign(document.createElement("a"),{href:url,download:"lostship-rc333-mixed-review.json"}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
