"use strict";

const data = window.RCReview;
function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function renderLinks(id, label, files) {
  if (!files.length) return;
  const container = document.getElementById(id);
  container.append(element("h3", label));
  const list = document.createElement("ul");
  for (const file of files) {
    const item = document.createElement("li");
    const link = element("a", file.label);
    link.href = file.path;
    item.append(link);
    if (file.note) item.append(document.createTextNode(" · " + file.note));
    list.append(item);
  }
  container.append(list);
}

if (data) {
  for (const row of data.metrics) {
    const metric = document.createElement("div");
    metric.append(element("dt", row.label), element("dd", row.value));
    document.getElementById("metrics").append(metric);
  }
  document.getElementById("economy").textContent = data.economy;
  renderLinks("live", "完整实机", data.live);
  renderLinks("performance", "性能和复测", data.performance);
  renderLinks("releaseMedia", "封面和真实预览", data.release);
}
