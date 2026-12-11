"use strict";
const form=document.querySelector("#decision");
const exportButton=document.querySelector("#export");
const notice=document.querySelector("#notice");
const storageKey="lostship-rc3319-evolution-review";
const grades=new Set(["A","B","C","D"]);
let result=null;
try {
  const stored=JSON.parse(localStorage.getItem(storageKey));
  if(grades.has(stored?.grade)) {
    result=stored;
    form.elements.grade.value=stored.grade;
    form.elements.notes.value=stored.notes;
    exportButton.hidden=false;
  }
} catch {}

form.addEventListener("submit",event=>{
  event.preventDefault();
  const fields=new FormData(form);
  const grade=fields.get("grade");
  if(!grades.has(grade)) return;
  result={grade,notes:fields.get("notes").trim()};
  try {
    localStorage.setItem(storageKey,JSON.stringify(result));
    notice.textContent="意见已保存到当前浏览器。";
  } catch {
    notice.textContent="请导出文件保存本次意见。";
  }
  exportButton.hidden=false;
});

exportButton.addEventListener("click",()=>{
  if(!result) return;
  const payload={version:"RC3.3.19",game:"0.7.0-rc3.3.18-a",review:"evolution-mixed",...result};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+"\n"],{type:"application/json"}));
  Object.assign(document.createElement("a"),{href:url,download:"lostship-rc3319-evolution-review.json"}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
