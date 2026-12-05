/* Discovery writes use the same checkpoint/settlement transaction as credits. */
const { swap } = require("./crazygames-round3-rules.cjs");

const discoveries = {
  evo: ["piercebeam", "hunterswarm", "chainstorm", "meteorbarrage", "spiralsaw", "reactiveaegis", "kaleidoscope", "collapse"],
  fusion: ["thunderhive", "blastwheel", "eventhorizon", "ionbastion"],
};

function reviseStore(source) {
  source = swap(source, "  function validateProfile(profile) {", `  const discoveryIds = ${JSON.stringify(discoveries)};
  const knownDiscovery = id => Object.values(discoveryIds).some(list => list.includes(id));
  function discover(profile, kind, id, runId, time) {
    if (!discoveryIds[kind]?.includes(id)) return false;
    profile.discoveries ??= { version: 1, items: {} };
    if (Object.hasOwn(profile.discoveries.items, id)) return false;
    profile.discoveries.items[id] = {
      runId, time: Number.isFinite(time) && time >= 0 ? Math.min(900, time) : null,
    };
    return true;
  }
  function checkpointDiscoveries(profile, id, snapshot) {
    let changed = false;
    for (const event of snapshot?.game?.metrics?.events || [])
      if (discover(profile, event.kind, event.id, id, event.time)) changed = true;
    return changed;
  }
  function receiptDiscoveries(profile, receipt) {
    if (typeof receipt.id !== "string" || !receipt.id) return false;
    let changed = false;
    for (const id of Object.values(receipt.evolved || {}))
      if (discover(profile, "evo", id, receipt.id, null)) changed = true;
    for (const id of Object.keys(receipt.fused || {}).filter(id => receipt.fused[id]))
      if (discover(profile, "fusion", id, receipt.id, null)) changed = true;
    return changed;
  }
  function validateProfile(profile) {`);
  source = swap(source, "    return profile;", `    const archive = profile.discoveries;
    if (archive !== undefined &&
      (!archive || archive.version !== 1 || !archive.items ||
        typeof archive.items !== "object" || Array.isArray(archive.items) ||
        Object.entries(archive.items).some(([id, item]) =>
          !knownDiscovery(id) || !item || typeof item.runId !== "string" ||
          !item.runId || (item.time !== null &&
            (!Number.isFinite(item.time) || item.time < 0 || item.time > 900)))))
      throw Error("武装图鉴字段无效，原始数据已保留");
    return profile;`);
  source = swap(source, "      read: () => transaction(() => ({ write: false })),", `      read: () => transaction(record => {
        if (qa) return { write: false };
        let changed = false;
        for (const receipt of record.receipts)
          if (receiptDiscoveries(record.profile, receipt)) changed = true;
        if (record.active && checkpointDiscoveries(record.profile, record.active.id, record.active.snapshot))
          changed = true;
        return { write: changed };
      }),`);
  source = swap(source, "          record.active.snapshot = structuredClone(snapshot);", `          if (!qa) checkpointDiscoveries(record.profile, id, snapshot);
          record.active.snapshot = structuredClone(snapshot);`);
  return swap(source, "          const receipt = { id, ...structuredClone(summary) };", `          const receipt = { id, ...structuredClone(summary) };
          if (!qa) {
            checkpointDiscoveries(record.profile, id, record.active.snapshot);
            receiptDiscoveries(record.profile, receipt);
          }`);
}

function reviseGame(source) {
  source = swap(source, '["start", "upgrade", "pause", "results", "dock", "launchPicker"]',
    '["start", "upgrade", "pause", "results", "dock", "launchPicker", "r3Archive"]');
  source = swap(source, '  let dockReturn = "start";', `  function discoveredWeapons() {
    return profile.discoveries?.items || {};
  }
  function showArchive(from) {
    const archive = discoveredWeapons();
    hideAll();
    $("r3Archive").hidden = false;
    $("r3ArchiveCount").textContent = Object.keys(archive).length + " / " + (EVO.length + FUSION.length);
    $("r3ArchiveClose").onclick = () => from === "results"
      ? showResults(storeView?.lastResult)
      : showDock(dockReturn);
    for (const [container, list] of [["r3Evolutions", EVO], ["r3Fusions", FUSION]]) {
      $(container).innerHTML = list.map(([weapon, partner, id]) => {
        const isFusion = container === "r3Fusions";
        const item = archive[id];
        const icon = pixelIcon(id, 32);
        const status = !item ? round2Label("待发现", "Undiscovered")
          : item.time === null ? round2Label("已发现", "Discovered")
          : round2Label("首获", "First obtained") + " " + fmt(item.time);
        const ingredients = isFusion
          ? [weapon, partner].map(base => NAMES[EVO.find(([arm]) => arm === base)[2]]).join(" + ")
          : NAMES[weapon] + " Lv" + B.activeMaxLevel + " + " + NAMES[partner] + " Lv" + B.passiveMaxLevel;
        return '<li class="r3-archive-item" data-found="' + Boolean(item) + '">' + icon +
          '<div><strong>' + NAMES[id] + '</strong><span>' + ingredients + '</span></div><small>' + status + '</small></li>';
      }).join("");
    }
    $("r3ArchiveClose").focus();
  }
  let dockReturn = "start";`);
  source = swap(source, '    const nextPath = FUSION.find(([a, b, id]) =>\n      !summary.fused[id] && (summary.active[a] || summary.active[b]),\n    );',
    `    const archive = discoveredWeapons();
    const remaining = FUSION.filter(([, , id]) => !archive[id] && !summary.fused[id]);
    const nextPath = remaining.find(([a, b]) => summary.active[a] || summary.active[b]) || remaining[0];`);
  source = swap(source, '      route.append(" · " + NAMES[aEvolved] + " + " + NAMES[bEvolved] + " → " + NAMES[id]);',
    `      route.append(" · " + NAMES[aEvolved] + " + " + NAMES[bEvolved] + " → " + NAMES[id]);
      const recipe = document.createElement("span");
      recipe.className = "r3-route-hint";
      const pair = [a, b].map(weapon => {
        const [, support] = EVO.find(([base]) => base === weapon);
        return NAMES[weapon] + " + " + NAMES[support];
      });
      recipe.textContent = pair.join(" / ");
      route.append(recipe);`);
  source = swap(source, '    $("retryBtn").disabled = !committed;', '    $("r3ResultArchive").disabled = !committed;\n    $("retryBtn").disabled = !committed;');
  return swap(source, '  $("resultDockBtn").onclick = () => showDock("results");', `  $("resultDockBtn").onclick = () => showDock("results");
  $("r3DockArchive").onclick = () => showArchive("dock");
  $("r3ResultArchive").onclick = () => showArchive("results");`);
}

function reviseMarkup(html) {
  html = swap(html, '        <button id="closeDockBtn" class="primary">返回</button>', `        <div class="r3-action-row">
          <button id="r3DockArchive" class="secondary">${label("武装图鉴", "Weapon archive")}</button>
          <button id="closeDockBtn" class="primary">返回</button>
        </div>`);
  html = swap(html, '        <button id="resultDockBtn" class="secondary">工程与起始武装</button>', `        <div class="r3-action-row">
          <button id="resultDockBtn" class="secondary">工程与起始武装</button>
          <button id="r3ResultArchive" class="secondary">${label("武装图鉴", "Weapon archive")}</button>
        </div>`);
  return swap(html, '      <section class="overlay" id="results"', `      <section class="overlay dock-overlay" id="r3Archive" aria-labelledby="r3ArchiveTitle" hidden>
        <header class="r3-archive-head">
          <h2 id="r3ArchiveTitle">${label("武装图鉴", "Weapon archive")}</h2>
          <b id="r3ArchiveCount">0 / 12</b>
        </header>
        <h3>${label("进化", "Evolutions")}</h3><ul id="r3Evolutions" class="r3-archive-list"></ul>
        <h3>${label("融合", "Fusions")}</h3><ul id="r3Fusions" class="r3-archive-list"></ul>
        <button id="r3ArchiveClose" class="primary">${label("返回", "Back")}</button>
      </section>
      <section class="overlay" id="results"`);
}

function label(zh, en) {
  return '<span data-i18n-skip><span class="r2-zh" lang="zh-CN">' + zh +
    '</span><span class="r2-en" lang="en">' + en + '</span></span>';
}

module.exports = { reviseStore, reviseGame, reviseMarkup, discoveries, label };
