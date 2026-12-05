"use strict";
const element = id => document.getElementById(id);
const number = value => Number.isFinite(value) ? Number(value.toFixed(2)).toLocaleString("zh-CN") : "—";

function addRows(id, rows) {
  for (const row of rows) {
    const tr = document.createElement("tr");
    for (const item of row) {
      const td = document.createElement("td");
      td.textContent = item ?? "—";
      tr.append(td);
    }
    element(id).append(tr);
  }
}

function addLinks(id, files) {
  for (const [name, src] of files) {
    const li = document.createElement("li");
    const anchor = document.createElement("a");
    anchor.textContent = name;
    anchor.href = src;
    li.append(anchor);
    element(id).append(li);
  }
}

function addMedia(id, files) {
  for (const [title, src] of files) {
    const figured = document.createElement("figure");
    const caption = document.createElement("figcaption");
    const photo = src.endsWith(".png");
    const media = document.createElement(photo ? "img" : "video");
    if (photo) {
      media.loading = "lazy";
      media.alt = title;
    } else {
      media.controls = true;
      media.preload = "none";
      media.playsInline = true;
    }
    media.src = src;
    caption.textContent = title;
    figured.append(media,caption);
    element(id).append(figured);
  }
}

fetch("report.json")
  .then(response => {
    if (!response.ok) throw Error("审核数据尚未载入");
    return response.json();
  })
  .then(data => {
    element("identity").textContent = data.identity;
    for (const [name, status, detail] of data.checks) {
      const item = document.createElement("li");
      const flag = document.createElement("b");
      flag.textContent = status;
      item.dataset.status = status;
      item.append(flag, name + " · " + detail);
      element("checks").append(item);
    }
    addRows("holdout", data.holdout);
    addRows("routes", data.routes);
    addRows("support-holdout", data.supportHoldout || []);
    addRows("support-routes", data.supportRoutes || []);
    addRows("starters", data.starters);
    addRows("performance", data.performance.map(row=>[row[0],...row.slice(1).map(number)]));
    addMedia("boss-clips",data.boss);
    addMedia("fusion-clips",data.fusions);
    addMedia("live-clips",data.live);
    addMedia("player-shots",data.playerShots);
    addLinks("growth-files",data.growthFiles);
    addLinks("performance-files",data.performanceFiles);
    for (const line of data.pending) {
      const item = document.createElement("li");
      item.textContent = line;
      element("pending").append(item);
    }
  })
  .catch(error => { element("identity").textContent = error.message; });
