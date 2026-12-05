const {swap}=require("./crazygames-round3-rules.cjs");
const label=(zh,en)=>`<span data-i18n-skip><span class="r2-zh" lang="zh-CN">${zh}</span><span class="r2-en" lang="en">${en}</span></span>`;
const option=(id,zh,en)=>`<option value="${id}" data-zh="${zh}" data-en="${en}">${zh}</option>`;

function markup(html) {
  const edit=(from,to)=>{html=swap(html,from,to);};
  edit('</head>','<link rel="stylesheet" href="./src/round5.css" /></head>');
  edit('        <div id="xpWrap">','        <div id="r5Threat" hidden></div>\n        <div id="xpWrap">');
  edit('<button id="dockBtn" class="secondary">飞船整备</button></div>',
    '<button id="dockBtn" class="secondary">飞船整备</button><button id="r5Records" class="darkbtn">'+label("航行纪录","Voyage records")+'</button></div>');
  edit('<button id="retryBtn" class="primary">再挑战一次',
    '<button id="r5ResultRecords" class="secondary">'+label("航行纪录","Voyage records")+'</button><button id="retryBtn" class="primary">再挑战一次');
  edit('      <section class="overlay" id="results"',`
      <section class="overlay r5-panel" id="r5Gate" aria-labelledby="r5GateTitle" hidden>
        <header><p class="subtitle">${label("标准航行已完成","Standard voyage complete")}</p>
          <h2 id="r5GateTitle">${label("突破封锁","Blockade broken")}</h2></header>
        <p class="small">${label("航时 · 击落 · 零件","Time · Kills · Scrap")}</p>
        <p id="r5GateNumbers" class="r5-figures"></p>
        <p id="r5GateBuild" class="r5-build"></p>
        <p id="r5GateBest" class="small"></p>
        <p>${label("带着当前武装继续航行。敌方威胁将持续增强。","Carry your current loadout forward as enemy threats escalate.")}</p>
        <div class="r5-actions">
          <button id="r5Continue" class="primary">${label("继续挑战无尽星海","Continue into endless")}</button>
          <button id="r5Return" class="secondary">${label("安全返航","Return safely")}</button>
        </div>
      </section>
      <section class="overlay r5-panel" id="r5BoardScreen" aria-labelledby="r5BoardTitle" hidden>
        <header><p class="subtitle">${label("本设备个人纪录","Personal records on this device")}</p>
          <h2 id="r5BoardTitle">${label("航行纪录","Voyage records")}</h2></header>
        <div class="r5-filters">
          <label>${label("模式","Mode")}<select id="r5BoardMode">${option("standard","标准","Standard")}${option("endless","无尽","Endless")}</select></label>
          <label>${label("构筑条件","Refits")}<select id="r5BoardBracket">${option("zero","零改装","No refits")}${option("refitted","整备","Refitted")}${option("reserved","预约起始武器","Reserved starter")}${option("refitted-reserved","整备与预约","Refit + reservation")}${option("unknown","历史未分类","Legacy")}</select></label>
          <label>${label("规则","Rules")}<select id="r5BoardRule"></select></label>
          <label>${label("实际融合","Actual fusion")}<select id="r5BoardRoute">${option("all","全部","All")}${option("none","无融合","No fusion")}${option("thunderhive","雷暴蜂群","Thunder Hive")}${option("blastwheel","爆裂刃环","Blastwheel")}${option("eventhorizon","星环奇点","Event Horizon")}${option("ionbastion","星舰壁垒","Ion Bastion")}</select></label>
        </div>
        <p class="r5-figures">${label("最佳","Best")} <b id="r5Best"></b></p>
        <div class="r5-score-wrap"><table>
          <thead><tr><th>${label("航时","Time")}</th><th>${label("击落","Kills")}</th><th>${label("等级","Level")}</th><th>Boss</th><th>${label("威胁","Threat")}</th><th>${label("融合","Fusion")}</th><th>${label("装配","Loadout")}</th><th>${label("结果 · 日期 · 起始","Result · Date · Starter")}</th></tr></thead>
          <tbody id="r5Scores"></tbody></table></div>
        <p id="r5NoRecord" class="small">${label("完成一局后，这里会记录实际航行成绩。","Your completed voyages will appear here.")}</p>
        <button id="r5BoardBack" class="primary">${label("返回","Back")}</button>
      </section>
      <section class="overlay" id="results"`);
  return html;
}
module.exports={markup};
