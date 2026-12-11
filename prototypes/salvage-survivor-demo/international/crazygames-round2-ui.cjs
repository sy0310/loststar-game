const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const stylesheet = fs.readFileSync(
  path.join(__dirname, "crazygames-round2-ui.css"),
  "utf8",
);

function replace(source, anchor, replacement) {
  assert.equal(source.split(anchor).length, 2, "Expected one round 2 UI anchor: " + anchor.slice(0, 96));
  return source.replace(anchor, () => replacement);
}

function label(chinese, english) {
  return '<span data-i18n-skip><span class="r2-zh" lang="zh-CN">' + chinese +
    '</span><span class="r2-en" lang="en">' + english + '</span></span>';
}

function reviseHtml(html, home) {
  html = replace(html, 'cg-rhythm cg-full-art"', 'cg-rhythm cg-full-art cg-round2-ui r2-' + home + '"');
  const startBlock = /(<section class="overlay" id="start" [^>]+>)([\s\S]*?)(<\/section>)/;
  assert.match(html, startBlock);
  html = html.replace(startBlock, (_, start, content, end) => {
    const art = content.match(/<div class="intro-art">([\s\S]*?)\n        <\/div>/);
    const visual = art?.[1].match(/<div class="a01-ship-visual" [\s\S]*?<\/div><span class="intro-star/);
    const fusion = art?.[1].match(/<div class="cg-fusion-preview">[\s\S]*$/);
    assert(art && visual && fusion, "Expected the full-art ship and fusion images");
    const ship = visual[0].replace('<span class="intro-star', "");
    const controls = content.match(/<button id="continueBtn"[\s\S]*?<button id="dockBtn"[\s\S]*?<\/button>/);
    const footer = content.match(/<p class="small" id="recordText"[\s\S]*?<\/span>/);
    assert(controls && footer, "Expected the saved run, start, and refit actions");
    return start + `
      <div class="r2-masthead">
        <span aria-hidden="true" class="r2-brand-mark"></span>
        ${label("失物号", "LOSTSHIP")}
      </div>
      <div class="r2-home-layout">
        <div class="r2-launch">
          <h1>星海突进</h1>
          <p class="r2-home-copy">${label(
            "驾驶失物号突围。回收残骸，进化武装，在星海中坚持十五分钟。",
            "Pilot Lostship through the blockade. Recover scrap, evolve your weapons and survive fifteen minutes.",
          )}</p>
          <div class="r2-home-actions">${controls[0]}</div>
        </div>
        <div class="r2-showpiece">
          <div class="r2-bay" aria-hidden="true"><span></span><span></span></div>
          ${ship}
          ${home === "hangar" ? `<div class="r2-starter">
            ${label("起始武器", "Starting weapon")}<span id="r2StarterWeapon"></span>
          </div>` : ""}
        </div>
        ${fusion[0]}
      </div>
      <div class="r2-home-footer">${footer[0]}</div>
      ` + end;
  });
  html = replace(html, '<span class="mini-label">失物号</span', '<span class="mini-label"><span class="r2-hull-symbol" aria-hidden="true"></span>' + label("船体", "HULL") + '</span');
  html = replace(html, '<span id="shieldLabel"></span>', '<span class="r2-shield-symbol" aria-hidden="true"></span><span id="shieldLabel"></span>');
  html = replace(html, '<span id="bossName">星海守卫者</span>', '<span id="bossName">星海守卫者</span><span id="r2BossPhase" hidden></span>');

  html = replace(html, '<div class="build" id="resultBuild"></div>', `
        <div class="r2-result-loadout" id="r2ResultLoadout">
          <h3>${label("本局武装", "Run loadout")}</h3>
          <div class="build" id="resultBuild"></div>
        </div>`);
  html = replace(html, '<p class="small" id="resultEncounters" hidden></p>', `
        <p class="small" id="resultEncounters" hidden></p>
        <p class="r2-result-route" id="r2ResultRoute" hidden></p>`);
  return html;
}

const runtime = `  function round2Label(chinese, english) {
    return '<span data-i18n-skip><span class="r2-zh" lang="zh-CN">' + chinese +
      '</span><span class="r2-en" lang="en">' + english + '</span></span>';
  }
  function round2OptionDetails(option) {
    const { id, level, kind } = option;
    const cardPower = (type, rank) => newProgression()
      ? B.progression[type + "Power"][rank]
      : rank;
    const activeRank = kind === "active" ? cardPower("active", level) : 0;
    if (kind === "evo") return round2Label("进化已就绪", "Evolution ready");
    if (kind === "fusion") return round2Label("合并后空出 1 格", "Frees 1 weapon slot");
    if (id === "cannon") return round2Label("每轮齐射 " + Math.ceil(activeRank) + " 发", Math.ceil(activeRank) + " per volley");
    if (id === "missile") {
      const count = Math.max(1, Math.ceil(activeRank - 1));
      return round2Label("每轮 " + count + " 枚 · 单枚基础伤害 " + (23 + 12 * activeRank), count + " per volley · " + (23 + 12 * activeRank) + " base damage each");
    }
    if (id === "arc") {
      const targets = Math.ceil(Math.min(B.maxChainTargets, 4, activeRank + passivePower("capacitor")));
      return round2Label("最多连锁 " + targets + " 次", "Up to " + targets + " links");
    }
    if (id === "cooler") {
      const reduction = Math.round(1150 * cardPower("passive", level)) / 100;
      return round2Label("冷却 −" + reduction + "%（受最短间隔限制）", "−" + reduction + "% cooldown, subject to minimum");
    }
    if (id === "magnet") {
      const range = cardPower("passive", level) * 55;
      return round2Label("零件吸附范围 +" + range, "+" + range + " scrap pickup range");
    }
    if (id === "armor") {
      const gain = (level - (g.passive.armor || 0)) * (newProgression() ? 5 : 12);
      return round2Label("船体上限 +" + gain, "+" + gain + " max hull");
    }
    if (id === "repair") {
      const recovered = repairLabel(Math.min(g.p.maxhp - g.p.hp, upgradeRepairAmount()));
      return round2Label("目前可修复 " + recovered + " 船体", "Restores " + recovered + " hull now");
    }
    if (id === "reserveShield") return round2Label("充满 1 层护盾", "Charges 1 shield layer");
    if (id === "salvage") return round2Label("本局结算 +8 零件", "+8 scrap this run");
    return "";
  }
  function round2DecorateCards() {
    const list = $("upgradeList");
    list.dataset.count = g.presented.length;
    for (const [index, card] of [...list.querySelectorAll("[data-pick]")].entries()) {
      const option = g.presented[index];
      card.dataset.kind = option.kind;
      if (option.recipeRecommended) card.dataset.recommended = "recipe";
      else if (option.firepowerRecommended) card.dataset.recommended = "firepower";
      if (option.kind === "active" || option.kind === "passive") {
        const maximum = option.kind === "active" ? activeMaximum() : passiveMaximum();
        if (option.level === maximum) card.dataset.reachesMax = "true";
      }
      const heading = card.querySelector("h3");
      if (card.dataset.recommended) {
        const recommended = document.createElement("span");
        recommended.className = "r2-card-recommendation";
        recommended.innerHTML = option.recipeRecommended
          ? round2Label("配方推荐", "Recipe pick")
          : round2Label("增加即时火力", "Adds firepower");
        card.append(recommended);
      }
      const stat = round2OptionDetails(option);
      if (stat) {
        const detail = document.createElement("span");
        detail.className = "r2-option-stat";
        detail.innerHTML = stat;
        heading.parentElement.append(detail);
      }
      if (cgDesktop()) {
        const key = document.createElement("kbd");
        key.className = "r2-option-key";
        key.setAttribute("aria-hidden", "true");
        key.textContent = index + 1;
        card.append(key);
      }
    }
  }
`;

function reviseGame(game) {
  game = replace(game, "  function renderUpgrades(reuse = false) {", runtime + "  function renderUpgrades(reuse = false) {");
  game = replace(game, "    updateRerollButton();\n    $(\"upgradeBuild\").textContent =", "    round2DecorateCards();\n    updateRerollButton();\n    $(\"upgradeBuild\").textContent =");
  game = replace(game, '    $("bossBar").hidden = !special || g.mode === "results";', `    $("bossBar").hidden = !special || g.mode === "results";
    const phase = $("r2BossPhase");
    const phasedBoss = special?.t === "boss" && showcaseCombat();
    const phaseNumber = phasedBoss && special.hp < special.maxhp / 2 ? 2 : 1;
    phase.hidden = !phasedBoss;
    if (phasedBoss && phase.dataset.phase !== String(phaseNumber)) {
      phase.dataset.phase = phaseNumber;
      phase.innerHTML = phaseNumber === 2
        ? round2Label("第二阶段", "PHASE 2")
        : round2Label("第一阶段", "PHASE 1");
    }`);
  game = replace(game, 'bossSpec(special).name +\n              (special.hp < special.maxhp / 2 ? " · 第二阶段" : "")', 'bossSpec(special).name');
  game = replace(game, '  async function finish(victory) {', '  async function finish(victory, withdrawn = false) {');
  game = replace(game, '      victory: !!victory,\n      bossKilled:', '      victory: !!victory,\n      ...(withdrawn ? { withdrawn: true } : {}),\n      bossKilled:');
  game = replace(game, '  $("leaveBtn").onclick = () => finish(false);', '  $("leaveBtn").onclick = () => finish(false, true);');
  game = replace(game, '    $("results").hidden = false;', `    $("results").hidden = false;
    $("results").dataset.outcome = summary.victory ? "victory" : summary.withdrawn ? "withdrawn" : "defeat";`);
  game = replace(game, '    $("resultState").textContent = committed ? "本局已归档" : "结算等待保存";', `    $("resultState").innerHTML = !committed
      ? round2Label("结算等待保存", "Waiting to save")
      : summary.victory
        ? round2Label("航程完成", "Run complete")
        : summary.withdrawn
          ? round2Label("主动返航", "Voluntary return")
          : round2Label("船体失守", "Hull lost");`);
  game = replace(game, '    $("resultDesc").textContent = summary.victory', `    if (summary.withdrawn)
      $("resultTitle").innerHTML = round2Label("返回机库", "Back to the hangar");
    $("resultDesc").textContent = summary.victory`);
  game = replace(game, '    $("resultBuild").innerHTML = weapons', '    $("r2ResultLoadout").hidden = weapons.length === 0;\n    $("resultBuild").innerHTML = weapons');
  game = replace(game, `      .map(
        (id) =>
          '<span class="result-weapon">' +
          pixelIcon(id, 25) +
          NAMES[id] +
          "</span>",
      )`, `      .map((id) => {
        const fused = Boolean(summary.fused[id]);
        const evolved = Object.values(summary.evolved).includes(id);
        const kind = fused ? "fusion" : evolved ? "evo" : "normal";
        const status = fused ? round2Label("融合", "Fusion")
          : evolved ? round2Label("进化", "EVO") : "";
        return '<span class="result-weapon" data-kind="' + kind + '">' +
          pixelIcon(id, 25) + NAMES[id] +
          (status ? '<small>' + status + '</small>' : "") + '</span>';
      })`);
  game = replace(game, '    $("retryBtn").disabled = !committed;', `    const nextPath = FUSION.find(([a, b, id]) =>
      !summary.fused[id] && (summary.active[a] || summary.active[b]),
    );
    const route = $("r2ResultRoute");
    route.hidden = !nextPath;
    route.replaceChildren();
    if (nextPath) {
      const [a, b, id] = nextPath;
      const aEvolved = EVO.find(([weapon]) => weapon === a)[2];
      const bEvolved = EVO.find(([weapon]) => weapon === b)[2];
      route.innerHTML = round2Label("下局可尝试", "Try next run");
      route.append(" · " + NAMES[aEvolved] + " + " + NAMES[bEvolved] + " → " + NAMES[id]);
    }
    $("retryBtn").disabled = !committed;`);
  game = replace(game, '    $("recordText").textContent =', `    const starter = $("r2StarterWeapon");
    if (starter) {
      const weapon = profile.launchPlan?.weapon || "cannon";
      starter.innerHTML = pixelIcon(weapon, 27) + "<strong>" + NAMES[weapon] + "</strong>";
    }
    $("recordText").textContent =`);
  return game;
}

function applyUi({ game, html, css }, { home = "cinematic" } = {}) {
  assert(["cinematic", "hangar"].includes(home));
  return { game: reviseGame(game), html: reviseHtml(html, home), css: css + "\n" + stylesheet };
}

module.exports = { applyUi };
