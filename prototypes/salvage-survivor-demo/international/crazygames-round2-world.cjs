/* Render original round 2 environments and boss art without replacing gameplay actor geometry. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "../../../design/star-salvage/v070/crazygames/quality-round2/art/world");
const assetHash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

function installWorldAssets(catalog, targetDir) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const destination = path.join(targetDir, "assets", "round2-world");
  fs.mkdirSync(destination, { recursive: true });
  for (const [id, entry] of Object.entries(manifest)) {
    const filename = id + "@2x.png";
    const bytes = fs.readFileSync(path.join(root, "runtime", filename));
    assert.equal(assetHash(bytes), entry.sha256, filename);
    fs.writeFileSync(path.join(destination, filename), bytes);
    const { sourceSha256, ...runtime } = entry;
    catalog[id] = { ...runtime, src: "./assets/round2-world/" + filename };
  }
  return Object.keys(manifest);
}

function swap(source, before, after) {
  assert.equal(source.split(before).length, 2, "Unexpected round 2 world anchor: " + before.slice(0, 80));
  return source.replace(before, () => after);
}

function replaceRange(source, first, last, contents) {
  const start = source.indexOf(first);
  const end = source.indexOf(last, start + first.length);
  assert(start >= 0 && end > start, "Missing round 2 world range: " + first);
  return source.slice(0, start) + contents + source.slice(end);
}

const sceneRuntime = `  const worldScenes = ["deep", "salvage", "station", "gravity", "storm"];
  const worldLayers = [["far", .035], ["mid", .125], ["decor", .23]];
  const worldMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function drawWorldTile(art, id, depth, alpha, camera, center, size) {
    const offset = (axis, period) => {
      const value = center[axis] - (worldMotion.matches ? 0 : camera[axis] * depth);
      return ((value % period) + period) % period - period;
    };
    const xStart = offset("x", size.width), yStart = offset("y", size.height);
    for (let x = xStart; x - size.width / 2 < VW; x += size.width) {
      if (x + size.width / 2 <= 0) continue;
      for (let y = yStart; y - size.height / 2 < VH; y += size.height) {
        if (y + size.height / 2 <= 0) continue;
        art.draw(ctx, id, x, y, { scale: size.scale, alpha });
      }
    }
  }
  function background() {
    const art = window.SurvivorArt;
    const camera = g?.camera || {x: 0, y: 0};
    const second = g?.time || 0;
    const index = Math.min(worldScenes.length - 1, Math.floor(second / 180));
    const linear = worldMotion.matches || index === 0 ? 1 : clamp((second - index * 180) / 2.5, 0, 1);
    const blend = linear * linear * (3 - 2 * linear);
    const [width,height] = art.catalog.r2_scene_deep_far.nativeSize;
    // Tiling uses an integer destination period in both directions so there is no fractional seam.
    const scale = Math.ceil(Math.max(VW / width, VH / height) * 40) / 40;
    const size = {width: width * scale, height: height * scale, scale};
    const center = {x: VW / 2, y: VH / 2};
    ctx.fillStyle = "#0b1024";
    ctx.fillRect(0, 0, VW, VH);
    function sceneLayer(scene, layer, depth, alpha) {
      drawWorldTile(art, "r2_scene_" + scene + "_" + layer, depth, alpha, camera, center, size);
    }
    if (blend < 1)
      sceneLayer(worldScenes[index - 1], "far", worldLayers[0][1], 1);
    sceneLayer(worldScenes[index], "far", worldLayers[0][1], blend);
    if (blend < 1) {
      for (const [layer, depth] of worldLayers.slice(1))
        sceneLayer(worldScenes[index - 1], layer, depth, 1 - blend);
    }
    for (const [layer, depth] of worldLayers.slice(1))
      sceneLayer(worldScenes[index], layer, depth, blend);
  }
`;

function bossRuntime(guardian) {
  return `  const worldBossArt = {
    boss: "r2_boss_guardian_${guardian.toLowerCase()}",
    boss_weaver: "r2_boss_weaver",
    boss_ark: "r2_boss_ark",
    boss_judicator: "r2_boss_judicator",
  };
  const worldBossStates = new WeakMap();
  const worldBossWrecks = new WeakMap();
  function worldBossSignal(enemy, signal) {
    if (enemy.t !== "boss") return;
    const state = worldBossStates.get(enemy) || {};
    state[signal] = g.time;
    if (signal === "fire") state.fireAim = enemy.aim;
    worldBossStates.set(enemy, state);
  }
  function worldBossWreck(enemy) {
    if (enemy.t !== "boss") return;
    const id = worldBossArt[actorId(enemy)];
    if (!id) return;
    const entry = window.SurvivorArt.catalog[id + "_wreck"];
    const wrecks = worldBossWrecks.get(g) || [];
    wrecks.push({ id, x: enemy.x, y: enemy.y, time: g.time, angle: enemyPose(enemy), duration: entry.durationMs / 1000 });
    worldBossWrecks.set(g, wrecks);
  }
  function drawWorldBossWrecks(art) {
    const wrecks = worldBossWrecks.get(g);
    if (!wrecks) return;
    for (let i = wrecks.length - 1; i >= 0; i--) {
      const wreck = wrecks[i], age = g.time - wreck.time;
      if (age >= wreck.duration) {
        wrecks.splice(i, 1);
        continue;
      }
      const id = wreck.id + "_wreck";
      const point = toScreen(wreck.x, wreck.y);
      art.draw(ctx, id, point.x, point.y, {
        angle: wreck.angle, scale: 1, frame: worldMotion.matches ? 2 : art.frameAt(id, age * 1000),
        alpha: 1 - age / wreck.duration,
      });
    }
  }
  function drawWorldBoss(art, visual, enemy, point, heading, bodyScale) {
    const state = worldBossStates.get(enemy);
    const reduced = worldMotion.matches;
    const flash = enemy.flash > 0;
    const radius = worldBossArt.boss === visual ? 39 : 50;
    const scale = bodyScale / 2;
    if (state?.arrival !== undefined && state.firstVisible === undefined &&
        point.x >= 0 && point.x <= VW && point.y >= 0 && point.y <= VH)
      state.firstVisible = g.time;
    const arrival = g.time - (state?.firstVisible ?? -1);
    const phase = g.time - (state?.phase ?? -1);
    if (!reduced && (arrival < .52 || phase < .4)) {
      const entrance = arrival < .52;
      const progress = entrance ? arrival / .52 : phase / .4;
      ctx.save();
      ctx.strokeStyle = entrance ? "#d59768" : "#db8990";
      ctx.globalAlpha = .58 * (1 - progress);
      ctx.setLineDash(entrance ? [5, 8] : [2, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, (radius + progress * 12) * scale,
        (radius * .66 + progress * 10) * scale, heading, 0, T);
      ctx.stroke();
      ctx.restore();
    }
    const layers = ["_hull", "_armor", "_modules"];
    for (const layer of layers) {
      art.draw(ctx, visual + layer, point.x, point.y, {
        angle: heading, scale, flash, flashAlpha: .26,
      });
    }
    const core = visual + "_core";
    const phaseTwo = enemy.hp < enemy.maxhp / 2;
    const coreFrame = enemy.warn > 0
      ? (reduced ? 4 : art.frameAt(core, (1 - clamp(enemy.warn, 0, 1)) * 425))
      : phaseTwo ? (reduced ? 4 : 2 + Math.floor(g.time * 7) % 3) : reduced ? 1 : 0;
    art.draw(ctx, core, point.x, point.y, { angle: heading, scale, frame: coreFrame });
    const firing = g.time - (state?.fire ?? -1);
    if (firing < .225) {
      const muzzle = visual + "_fire";
      const guardian = worldBossArt.boss === visual;
      const beam = guardian && g.hazards.find((hazard) =>
        hazard.kind === "beam" && hazard.owner === enemy.id && hazard.age < .225);
      const origin = beam ? toScreen(beam.x, beam.y) : point;
      const launchAngle = guardian ? (beam?.heading ?? state.fireAim) + Math.PI / 2 : heading;
      // The Guardian fires from its original center port while its hull turns toward the aim.
      // Recenter the source flash from its nose-painted position so it meets the real beam.
      const originOffset = guardian ? 34 * scale : 0;
      art.draw(ctx, muzzle, origin.x - Math.sin(launchAngle) * originOffset,
        origin.y + Math.cos(launchAngle) * originOffset, {
          angle: launchAngle, scale, frame: reduced ? 2 : art.frameAt(muzzle, firing * 1000),
        });
    }
  }
`;
}

function applyWorld({ game, html, css }, { guardian = "A" } = {}) {
  assert(["A", "B"].includes(guardian), "Guardian visual must be A or B");
  game = replaceRange(game, "  function background() {", "  function drawShip() {", sceneRuntime + bossRuntime(guardian));
  game = swap(game, "    g.enemy.push(enemy);", '    g.enemy.push(enemy);\n    worldBossSignal(enemy, "arrival");');
  game = swap(game, "    enemy.flash = 0.09;", `    enemy.flash = 0.09;
    if (enemy.hp > 0 && enemy.hp < enemy.maxhp / 2 && enemy.hp + damage >= enemy.maxhp / 2)
      worldBossSignal(enemy, "phase");`);
  game = swap(game, "  function killEnemy(enemy) {", "  function killEnemy(enemy) {\n    worldBossWreck(enemy);");
  game = swap(game, "  function enemyFire(enemy) {", '  function enemyFire(enemy) {\n    worldBossSignal(enemy, "fire");');
  game = swap(game, "      art.draw(ctx, artId, point.x, point.y, {", `      const worldVisual = worldBossArt[artId];
      if (worldVisual) drawWorldBoss(art, worldVisual, enemy, point, heading, bodyScale);
      else art.draw(ctx, artId, point.x, point.y, {`);
  game = swap(game, "      if (art.catalog[chargeAtlas] && (enemy.warn > 0 || enemy.charge > 0 ||", "      if (!worldVisual && art.catalog[chargeAtlas] && (enemy.warn > 0 || enemy.charge > 0 ||");
  game = swap(game, `      if (
        showcaseCombat() &&
        enemy.t === "boss" &&
        enemy.hp < enemy.maxhp / 2
      ) {
        const core = toScreen(enemy.x, enemy.y);`, `      if (
        !worldVisual &&
        showcaseCombat() &&
        enemy.t === "boss" &&
        enemy.hp < enemy.maxhp / 2
      ) {
        const core = toScreen(enemy.x, enemy.y);`);
  game = swap(game, "    for (const effect of g.bursts) {", "    drawWorldBossWrecks(art);\n    for (const effect of g.bursts) {");
  return { game, html, css };
}

module.exports = { applyWorld, installWorldAssets };
