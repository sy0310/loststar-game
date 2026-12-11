"use strict";
const key = "lostship-rc326-review";
const motion = document.querySelector("#motion");
const composition = document.querySelector("#composition");
const blade = document.querySelector("#blade");
const mix = document.querySelector("#mix");
const notice = document.querySelector("#notice");
const mixNotice = document.querySelector("#mix-notice");

function restore() {
  try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; }
  catch { return {}; }
}
const record = restore();

function save(status) {
  try {
    localStorage.setItem(key,JSON.stringify(record));
    status.textContent = "本项已保存至当前浏览器。";
  } catch {
    status.textContent = "本项已保存在当前页面。请在离开前导出。";
  }
}
function fill(form, values) {
  for (const [name,value] of Object.entries(values || {})) {
    if (form.elements[name]) form.elements[name].value = value;
  }
}
function fields(form) {
  return Object.fromEntries([...new FormData(form)].map(([name,value])=>[name,value.trim()]));
}
function openMix() {
  const {candidate} = record.motion;
  document.querySelector("#mix-shot").src = "media/six-"+candidate+".png";
  document.querySelector("#mix-caption").textContent = "当前选定 RC3.2.6 "+candidate.toUpperCase()+"。请确认旋刃、弹道和护盾在六武器同时出场时的可读性。";
  composition.reset();
  fill(composition,record.composition);
  blade.hidden = true;
  mix.hidden = false;
  document.querySelector("#mix-heading").focus();
}
function openBlade() {
  mix.hidden = true;
  blade.hidden = false;
  motion.querySelector("select").focus();
}

fill(motion,record.motion);
motion.querySelector("[data-export]").hidden = !record.motion;
motion.addEventListener("submit",event=>{
  event.preventDefault();
  const result = fields(motion);
  if (result.grade !== "A" || result.candidate !== record.motion?.candidate) delete record.composition;
  record.motion = result;
  save(notice);
  motion.querySelector("[data-export]").hidden = false;
  if (result.grade === "A") openMix();
});
composition.addEventListener("submit",event=>{
  event.preventDefault();
  if (record.motion?.grade !== "A") return;
  record.composition = fields(composition);
  save(mixNotice);
});
document.querySelector("#back").addEventListener("click",openBlade);
for (const button of document.querySelectorAll("[data-export]")) button.addEventListener("click",()=>{
  const data = JSON.stringify({build:"RC3.2.6",...record},null,2)+"\n";
  const url = URL.createObjectURL(new Blob([data],{type:"application/json"}));
  Object.assign(document.createElement("a"),{href:url,download:"lostship-rc326-review.json"}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
if (record.motion?.grade === "A" && ["a","b"].includes(record.motion.candidate)) openMix();
