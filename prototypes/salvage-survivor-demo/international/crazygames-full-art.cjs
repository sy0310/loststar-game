/* Presentation changes for the full four-board review candidate. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function swap(source, before, after) {
  assert.equal(source.split(before).length, 2, "Unexpected visual anchor: " + before.slice(0, 90));
  return source.replace(before, () => after);
}

function reviseGame(game) {
  const backdropStart = game.indexOf("    const backdrop = window.SurvivorArt.catalog.deep_space;");
  const stars = game.indexOf("    for (let layer = 0; layer < 3; layer++) {", backdropStart);
  assert(backdropStart >= 0 && stars > backdropStart);
  game = game.slice(0, backdropStart) + `    const art = window.SurvivorArt;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const skies = ["deep_space", "salvage_field", "ring_station", "gravity_zone", "storm_corridor"];
    const second = g?.time || 0;
    const index = Math.min(4, Math.floor(second / 180));
    const blend = reduced || index === 0 ? 1 : Math.min(1, (second - index * 180) / 2.5);
    function drawStage(id, alpha) {
      const sky = art.catalog[id];
      const scale = Math.max((VW + 32) / sky.nativeSize[0], (VH + 32) / sky.nativeSize[1]);
      art.draw(ctx, id, VW / 2 + (reduced ? 0 : Math.sin(ox / 950) * 8),
        VH / 2 + (reduced ? 0 : Math.sin(oy / 1200) * 10), { scale, alpha });
      const debris = id + "_debris";
      const dimensions = art.catalog[debris].nativeSize;
      const debrisScale = Math.max((VW + 90) / dimensions[0], (VH + 90) / dimensions[1]);
      art.draw(ctx, debris, VW / 2 + (reduced ? 0 : Math.sin(ox / 750) * 36),
        VH / 2 + (reduced ? 0 : Math.sin(oy / 900) * 31), { scale: debrisScale, alpha: alpha * .35 });
    }
    if (blend < 1) drawStage(skies[index - 1], 1);
    drawStage(skies[index], blend);
` + game.slice(stars);
  game = swap(game, "(((ox * depth) % spacing) + spacing) % spacing,",
    "reduced ? 0 : (((ox * depth) % spacing) + spacing) % spacing,");
  game = swap(game, "(((oy * depth) % spacing) + spacing) % spacing;",
    "reduced ? 0 : (((oy * depth) % spacing) + spacing) % spacing;");
  const pickup = game.indexOf('      if (recoveryCombat() && pickup.type === "heal") {');
  const hazards = game.indexOf("    drawHazards();", pickup);
  assert(pickup >= 0 && hazards > pickup);
  game = game.slice(0, pickup) + `      const id = pickup.type === "xp" ? "xp_crystal" : pickup.type === "heal" ? "heal_pickup" : "scrap";
      art.draw(ctx, id, point.x, point.y, { scale: pickup.type === "heal" ? 1 : 0.6 });
    }
` + game.slice(hazards);
  game = swap(game, '            "thruster",\n            (x - body.center[0]) * bodyScale,',
    '            enemy.t === "courier" ? "thruster" : "hostile_thruster",\n            (x - body.center[0]) * bodyScale,');
  game = swap(game, 'frame: art.frameAt("thruster", g.time * 1000, true),\n              scale: (enemy.charge',
    'frame: art.frameAt(enemy.t === "courier" ? "thruster" : "hostile_thruster", g.time * 1000, true),\n              scale: (enemy.charge');
  game = swap(game, 'assaultCombat() && ["elite", "boss"].includes(enemy.t) ? 0.28 : 0.8,',
    'assaultCombat() && ["elite", "boss"].includes(enemy.t) ? 0.28 : 0.36,');
  game = swap(game, `      if (
        showcaseCombat() &&
        enemy.t === "boss" &&
        enemy.hp < enemy.maxhp / 2
      ) {`, `      const chargeAtlas = artId + "_charge";
      if (art.catalog[chargeAtlas] && (enemy.warn > 0 || enemy.charge > 0 ||
          (enemy.t === "boss" && enemy.hp < enemy.maxhp / 2))) {
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        art.draw(ctx, chargeAtlas, point.x, point.y, {
          angle: heading, scale: bodyScale,
          frame: still ? 2 : art.frameAt(chargeAtlas, g.time * 1000, true),
          alpha: enemy.warn > 0 ? 1 : .65,
        });
      }
      if (
        showcaseCombat() &&
        enemy.t === "boss" &&
        enemy.hp < enemy.maxhp / 2
      ) {`);
  game = swap(game, 'kind === "dash" ? "#73d9e8" : kind === "mine" ? "#bd9ce9" : "#efad72";',
    'kind === "dash" ? "#ff926a" : kind === "mine" ? "#ff8e9d" : "#ffbe7e";');
  game = swap(game, `        ctx.fillStyle = hazard.parcel ? "#b88858" : "#705785";
        ctx.fillRect(-7, -6, 14, 12);
        ctx.fillStyle = hazard.parcel ? "#f4d590" : "#ceb8e7";
        ctx.fillRect(-5, -4, 10, 2);
        ctx.fillRect(-1, -5, 2, 11);`, `        window.SurvivorArt.draw(ctx, "mine_marker", 0, 0, {
          scale: hazard.parcel ? .94 : .76,
          alpha: danger ? 1 : .77,
        });`);
  const warpStart = game.indexOf("      const p=toScreen(a.x,a.y),t=(g.time-a.time)/0.42;");
  const warpEnd = game.indexOf("\n    }\n    ctx.restore();", warpStart);
  assert(warpStart >= 0 && warpEnd > warpStart);
  game = game.slice(0, warpStart) + `      const p = toScreen(a.x, a.y), elapsed = g.time - a.time;
      const art = window.SurvivorArt;
      art.draw(ctx, "warp_entry", p.x, p.y, {
        frame: art.frameAt("warp_entry", elapsed * 1000),
        scale: Math.min(2, (a.r + 13) / 16), alpha: .8 * (1 - elapsed / .42),
      });` + game.slice(warpEnd);
  game = swap(game, '    burst(x, y, "explosion", Math.min(2.4, radius / 24));',
    '    burst(x, y, source === "blastwheel" ? "blastwheel_ignition" : "explosion", Math.min(2.4, radius / 24));');
  game = swap(game, '        shot.kind === "missile" ? "missile_body" : "pulse",',
    '        shot.kind === "missile" ? (shot.evolvedAtLaunch ? "evolved_missile" : "missile_body") : "pulse",');
  game = swap(game, '        art.draw(ctx, "prism_crystal", point.x, point.y, {\n          angle: heading',
    '        art.draw(ctx, shot.source === "eventhorizon" ? "fused_prism" : "prism_crystal", point.x, point.y, {\n          angle: heading');
  const startOrbit = game.indexOf("  function drawOrbitals() {");
  const endOrbit = game.indexOf("  function releaseInput() {", startOrbit);
  assert(startOrbit >= 0 && endOrbit > startOrbit);
  const orbit = game.slice(startOrbit, endOrbit);
  const transformed = orbit
    .replace('art.draw(ctx, "prism_crystal", point.x, point.y, {', 'art.draw(ctx, g.fused.eventhorizon ? "fused_prism" : "prism_crystal", point.x, point.y, {')
    .replaceAll('"blade_body",', 'g.fused.blastwheel ? "blastwheel_blade" : g.evolved.blade ? "evolved_blade" : "blade_body",');
  assert.notEqual(orbit, transformed);
  game = game.slice(0, startOrbit) + transformed + game.slice(endOrbit);
  game = swap(game, '    const point = toScreen(g.p.x,g.p.y);',
    `    const point = toScreen(g.p.x,g.p.y);
    const art = window.SurvivorArt;
    art.draw(ctx, shield ? "shield_break" : "hit", point.x, point.y, {
      frame: art.frameAt(shield ? "shield_break" : "hit", age * 1000),
      alpha: .9 * clamp(1 - age / .3, 0, 1), scale: shield ? 1.75 : 1.5,
    });`);
  game = swap(game, '    $("shieldLabel").textContent = g.p.shield ? "护盾就绪" : "";',
    `    const shieldOn = !!g.p.shield;
    const shieldInstalled = shieldOn || Boolean(g.active.shield || g.evolved.shield || g.fused.ionbastion);
    const shieldStatus = $("cgShieldStatus");
    shieldStatus.hidden = !shieldInstalled;
    shieldStatus.classList.toggle("charged", shieldOn);
    $("shieldLabel").textContent = shieldOn ? "护盾就绪" : shieldInstalled ? "护盾充能中" : "";`);
  return game;
}

function reviseHtml(html) {
  html = swap(html, 'cg-rhythm">', 'cg-rhythm cg-full-art">');
  html = swap(html, '          <span id="waveTip">来敌接近</span><span id="shieldLabel"></span>',
    '          <span id="waveTip">来敌接近</span>');
  html = swap(html, '<div class="meter"><span id="hpFill"></span></div>',
    '<div class="meter"><span id="hpFill"></span></div><div id="cgShieldStatus" hidden><span id="shieldLabel"></span></div>');
  html = swap(html, '        <div class="subtitle" id="resultState">战绩回顾</div>\n        <h2 id="resultTitle">本局结束</h2>',
    '        <header class="cg-result-banner"><div class="subtitle" id="resultState">战绩回顾</div>\n        <h2 id="resultTitle">本局结束</h2></header>');
  const icons = {
    "./assets/weapons/blastwheel@2x.png": "blastwheel",
    "./assets/v061/eventhorizon@2x.png": "eventhorizon",
    "./assets/v065/weapons/ionbastion@2x.png": "ionbastion",
  };
  for (const [asset, id] of Object.entries(icons)) html = swap(html, asset, "./assets/a01/" + id + "@2x.png");
  return html;
}

function reviseLocale(js) {
  return swap(js, '      "融合": "FUSE",', '      "融合": "FUSE",\n      "护盾充能中": "Shield recharging",');
}

function reviseAudio(js) {
  return swap(swap(js,
    "    master.gain.value = config.master;",
    "    const reviewMakeup = Math.pow(10, 2 / 20);\n    master.gain.value = config.master * reviewMakeup;"),
    "[master, next.master],", "[master, next.master * reviewMakeup],");
}

module.exports={ reviseGame, reviseHtml, reviseLocale, reviseAudio,
  css: fs.readFileSync(path.join(__dirname, "crazygames-full-art.css"), "utf8") };
