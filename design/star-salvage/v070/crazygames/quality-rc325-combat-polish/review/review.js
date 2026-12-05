"use strict";
const storageKey = "lostship-rc325-re-review";
const items = [
  {
    number: "W05", id: "blade", title: "旋刃护卫", motion: "攻击动态",
    note: "看成对镰形刃、菱形轮毂和青色能源芯是否与图标一致。观察高速环绕时的轮廓，以及实际接触点的短促火花。",
  },
  {
    number: "W06", id: "shield", title: "离子护盾", motion: "防护动态",
    note: "看舰载发生器的 X 型夹臂、青色核心与四道护弧。对照格挡和回充，留意舰体与来敌是否仍清楚。",
  },
];
const grades = ["A","B","C","D"];
const mount = document.querySelector("#item");
const notice = document.querySelector("#notice");

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    return Object.fromEntries(items.filter(item => grades.includes(saved?.[item.number]?.shape) &&
      grades.includes(saved?.[item.number]?.motion)).map(item => [item.number,saved[item.number]]));
  } catch {
    return {};
  }
}

const records = restore();
const firstPending = items.findIndex(item => !records[item.number]);
let current = firstPending < 0 ? items.length : firstPending;

function exportRecords() {
  const blob = new Blob([JSON.stringify({build:"RC3.2.5",weapons:records},null,2)+"\n"], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"),{href:url,download:"lostship-rc325-review.json"});
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  notice.textContent = "已导出复审记录。";
}

function render(focus = false) {
  const item = items[current];
  const frame = document.querySelector(item ? "#weapon" : "#complete").content.cloneNode(true);
  const find = selector => frame.querySelector(selector);
  const heading = find("h2");
  const previous = find("[data-previous]");
  if (current > 0) {
    previous.hidden = false;
    previous.addEventListener("click",()=>{current--;render(true);});
  }
  if (item) {
    const {number,id,title,motion,note} = item;
    const media = "media/"+id;
    const asset = "../art/native/"+id+"-0.png";
    const ui = "../art/reference/"+id+".png";
    find("[data-progress]").textContent = `第 ${current+1} 项 / 共 ${items.length} 项`;
    heading.textContent = number+" "+title;
    find("[data-description]").textContent = note;
    for (const [anchor,image,url] of [
      ["locked","icon",ui], ["native","native",asset], ["board","still",media+".png"],
    ]) {
      find(`a[data-${anchor}]`).href = url;
      find(`img[data-${image}]`).src = url;
    }
    find("[data-gif]").src = media+".gif";
    find("[data-clip]").href = media+".mp4";
    find("[data-motion-label] span").textContent = motion;
    const form = find("form");
    for (const name of ["shape","motion"]) {
      const select = form.elements[name];
      select.replaceChildren(new Option("请选择评级",""), ...grades.map(grade=>new Option(grade,grade)));
      select.value = records[number]?.[name] || "";
    }
    form.elements.notes.value = records[number]?.notes || "";
    form.addEventListener("submit", event => {
      event.preventDefault();
      const data = new FormData(form);
      records[number] = {shape:data.get("shape"), motion:data.get("motion"), notes:data.get("notes").trim()};
      try {
        localStorage.setItem(storageKey,JSON.stringify(records));
        notice.textContent = `${number} 的意见已保存到当前浏览器。`;
      } catch {
        notice.textContent = `${number} 的意见已保存在当前页面。请在离开前导出。`;
      }
      current++;
      render(true);
    });
  } else {
    const summary = find("[data-summary]");
    for (const entry of items) {
      const record = records[entry.number];
      const row = document.createElement("li");
      row.textContent = `${entry.number} ${entry.title} · 实战造型 ${record.shape} · ${entry.motion} ${record.motion}`;
      summary.append(row);
    }
    find("#export").addEventListener("click",exportRecords);
  }
  mount.replaceChildren(frame);
  if (focus) {
    heading.focus({preventScroll:true});
    mount.scrollIntoView({block:"start"});
  }
}
render();
