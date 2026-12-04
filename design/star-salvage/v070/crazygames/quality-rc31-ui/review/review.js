const byId = id => document.getElementById(id);
const hud = {
  normal:"新档开局", full:"满装 HUD", "boss-1":"Boss 第一阶段",
  "boss-2":"Boss 第二阶段", endless:"无尽与 Boss 并发",
  "multi-hour":"1:02:05、无尽与三个 Boss"
};
const panels = {
  pause:"满装暂停", archive:"满图鉴", victory:"突破封锁",
  "victory-result":"胜利返航结算", defeat:"船体失守结算", return:"主动返航结算"
};
const exploration = {
  unknown:"D0 · 未知配方", "base-resonance":"D1 · 已装备配件",
  evolution:"D3 · 合法进化奖励", "unidentified-partner":"D0 · 未识别的融合搭档",
  "partner-lit":"D1 · 对应进化武器已取得", charged:"D2 · 双进化充能",
  "legal-fusion":"D3 · 合法融合奖励", "first-discovery":"D4 · 首次装配",
  "first-persisted":"D4 · 刷新后完整配方", "entered-endless":"从关口进入无尽"
};
const layouts = {
  821: {label:"821 × 462",scenes:{...hud,...panels,"ordinary-card":"普通新档 · 第一次升级"}},
  907: {label:"907 × 510",scenes:{"boss-2":hud["boss-2"],endless:hud.endless,"multi-hour":hud["multi-hour"],...panels}},
  1920: {label:"1920 × 1080",scenes:{"multi-hour":hud["multi-hour"],pause:panels.pause,archive:panels.archive,victory:panels.victory}},
  390: {label:"390 × 844 · 触控模拟",scenes:{"multi-hour":hud["multi-hour"],...panels}},
  exploration:{label:"907 × 510 · 隐藏探索",scenes:exploration}
};
const notes = {
  "multi-hour":"同一 62 分钟三 Boss 布置。计时、击落和暂停位于右侧，船体和装备位于左侧。",
  archive:"同样的 8 项进化和 4 项融合发现记录。在 RC3.1 点收藏格可展开已发现条目的真实配方与攻击预览。",
  "partner-lit":"第二把进化作为合法奖励出现时，已安装搭档亮起。融合产物保持隐藏。",
  charged:"暂停检查同一在役武器。两件进化达到融合条件时，连接线充能，未取得的融合产物仍是黑框。",
  "entered-endless":"使用实际 15 分钟关口的继续按钮进入无尽，沿用同一个存档。测试夹具推进了关口前的时间。"
};
const viewport = byId("viewport");
const scene = byId("scene");
for (const [key,value] of Object.entries(layouts)) viewport.add(new Option(value.label,key));
function render() {
  const key=scene.value;
  byId("caption").textContent=notes[key] || layouts[viewport.value].scenes[key]+"。点击画面查看原始截图。";
  for (const name of ["before","after"]) {
    const url="media/"+name+"-"+viewport.value+"-"+key+".png";
    byId(name+"-link").href=url;
    byId(name+"-shot").src=url;
  }
}
function selectViewport(defaultScene) {
  scene.replaceChildren();
  for (const [key,label] of Object.entries(layouts[viewport.value].scenes)) scene.add(new Option(label,key));
  if (layouts[viewport.value].scenes[defaultScene]) scene.value=defaultScene;
  render();
}
viewport.value="821";
selectViewport("multi-hour");
viewport.onchange=()=>selectViewport();
scene.onchange=render;
