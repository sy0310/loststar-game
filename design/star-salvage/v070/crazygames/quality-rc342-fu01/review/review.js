"use strict";

const form = document.querySelector("#rating");
const motion = document.querySelector("#motion");
const notes = document.querySelector("#notes");
const status = document.querySelector("#status");
const storageKey = "loststar-rc342-fu01-motion";
const grades = ["A", "B", "C", "D"];

try {
  const draft = JSON.parse(localStorage.getItem(storageKey));
  if (draft && typeof draft.notes === "string") {
    motion.value = grades.includes(draft.motion) ? draft.motion : "";
    notes.value = draft.notes;
  }
} catch {
  status.textContent = "当前浏览器无法恢复本地草稿。";
}

form.addEventListener("input", () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify({motion: motion.value, notes: notes.value}));
    status.textContent = "草稿已保存到此浏览器。";
  } catch {
    status.textContent = "本地草稿不可用，仍可导出记录。";
  }
});

form.addEventListener("submit", event => {
  event.preventDefault();
  if (!grades.includes(motion.value)) return;
  const record = {build: "0.7.0-rc3.4.2-b", weapon: "FU01", motion: motion.value, notes: notes.value.trim()};
  const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2) + "\n"],
    {type: "application/json"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "loststar-rc342-fu01-review.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  status.textContent = "已导出攻击与连锁动态复审记录。";
});
