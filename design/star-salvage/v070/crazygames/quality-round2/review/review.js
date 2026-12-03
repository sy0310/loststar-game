"use strict";

const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const panel = (id) => document.getElementById(id);
function link(href, text) {
  const element = node("a", text);
  element.href = href;
  return element;
}

function figures(id, entries, medium = "image") {
  const content = panel(id);
  content.replaceChildren();
  for (const entry of entries) {
    const figure = node("figure");
    const caption = node("figcaption", entry.label);
    if (medium === "video") {
      const video = node("video");
      video.src = entry.src;
      video.preload = "metadata";
      video.controls = true;
      video.playsInline = true;
      video.setAttribute("aria-label", entry.label);
      figure.append(video);
    } else {
      const anchor = link(entry.src);
      const image = node("img");
      image.src = entry.src;
      image.alt = entry.label;
      image.loading = "lazy";
      anchor.append(image);
      figure.append(anchor);
    }
    figure.append(caption);
    content.append(figure);
  }
  if (!entries.length) content.append(node("p", "待补实际证据。"));
}

function table(id, labels, rows) {
  const wrap = node("div", null, "table-scroll");
  const grid = node("table");
  const headerRow = node("tr");
  for (const label of labels) {
    const column = node("th", label);
    column.scope = "col";
    headerRow.append(column);
  }
  grid.createTHead().append(headerRow);
  const body = grid.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const value of row) {
      const cell = line.insertCell();
      if (typeof value === "string") cell.textContent = value;
      else cell.append(value);
    }
  }
  wrap.append(grid);
  panel(id).append(wrap);
}

function status(value) {
  const element = node("span", value, "status");
  element.dataset.value = value;
  return element;
}

function reviewChoice(key, label) {
  const select = node("select");
  select.setAttribute("aria-label", label + " · 主创评级");
  for (const [value, text] of [["", "待审核"], ["A", "A · 可保留"], ["B", "B · 局部优化"],
    ["C", "C · 重新制作"], ["D", "D · 更换方向"]]) {
    const choice = node("option", text);
    choice.value = value;
    select.append(choice);
  }
  try { select.value = localStorage.getItem("lostship-v070-round2-grade:" + key) || ""; } catch {}
  select.addEventListener("change", () => {
    try { localStorage.setItem("lostship-v070-round2-grade:" + key, select.value); } catch {}
  });
  return select;
}

function render(data, assets, concepts) {
  for (const build of data.builds) {
    const card = node("article", null, "card");
    card.append(node("strong", build.label), node("p", build.scope), link(build.url, "打开试玩"));
    panel("build-list").append(card);
  }
  const buttons = panel("capture-controls");
  data.captures.forEach((group, index) => {
    const button = node("button", group.label);
    button.type = "button";
    button.setAttribute("aria-pressed", String(index === 0));
    button.addEventListener("click", () => {
      for (const item of buttons.children) item.setAttribute("aria-pressed", String(item === button));
      figures("capture-list", group.entries);
    });
    buttons.append(button);
  });
  figures("capture-list", data.captures[0]?.entries || []);
  figures("video-list", data.videos, "video");
  figures("concept-list", concepts.files.map((entry) => ({
    label: entry.title + " · " + entry.width + " × " + entry.height,
    src: "../../art-direction/concepts/" + entry.filename,
  })));
  figures("asset-list", Object.keys(assets.entries).map((id) => ({
    label: data.assetLabels?.[id] || id,
    src: "../combat/native/" + id + ".png",
  })));
  figures("world-list", data.world);
  for (const chart of data.charts) {
    const box = node("div", null, "metric-box");
    const chartBody = node("div", null, "chart");
    for (const { label, value } of chart.rows) {
      const row = node("div", null, "bar");
      const track = node("span", null, "track");
      const fill = node("span");
      fill.style.width = Math.min(100, value / chart.max * 100) + "%";
      track.append(fill);
      row.append(node("span", label), track, node("span", value + chart.unit));
      chartBody.append(row);
    }
    box.append(node("strong", chart.label), chartBody);
    panel("metric-list").append(box);
  }
  const reports = node("ul");
  for (const report of data.reports) {
    const item = node("li");
    item.append(link(report.href, report.label));
    reports.append(item);
  }
  panel("report-list").append(reports);
  table("package-list", ["构建", "压缩包", "SHA-256"], data.packages.map((row) => [
    row.label, link(row.href, row.file), node("code", row.sha256),
  ]));
  const assessments = data.gates.map((row) => ({ ...row, select: reviewChoice(row.id, row.label) }));
  table("gate-list", ["项目", "验证", "自评", "证据及待确认", "主创评级"], assessments.map((row) => [
    row.label, status(row.status), row.grade || "待人工审核", row.evidence, row.select,
  ]));
  panel("export").addEventListener("click", () => {
    const records = assessments.map(({ id, label, select }) => ({ id, label, grade: select.value || null }));
    const blob = new Blob([JSON.stringify({ build: data.sourceCommit, records }, null, 2) + "\n"],
      { type: "application/json" });
    const source = URL.createObjectURL(blob);
    const anchor = link(source);
    anchor.download = "lostship-round2-review.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(source), 2000);
  });
}

async function load(href) {
  const response = await fetch(href);
  if (!response.ok) throw Error(response.status + " " + href);
  return response.json();
}
Promise.all([
  load("evidence.json"),
  load("../combat/manifest.json"),
  load("../../art-direction/concept-manifest.json"),
]).then((sources) => render(...sources)).catch((error) => {
  panel("error").hidden = false;
  panel("error").textContent = "证据数据载入失败。请通过审核页的本地 HTTP 地址打开。 " + error.message;
});
