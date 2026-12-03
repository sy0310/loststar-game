const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const artwork = path.resolve(__dirname, "../../../design/star-salvage/v070/crazygames/quality-round2/combat");

function replace(source, anchor, replacement) {
  assert.equal(source.split(anchor).length, 2, "Expected one round 2 combat anchor: " + anchor.slice(0, 96));
  return source.replace(anchor, () => replacement);
}

function installCombatAssets(catalog, target) {
  const { entries } = JSON.parse(fs.readFileSync(path.join(artwork, "manifest.json")));
  const destination = path.join(target, "assets/round2-combat");
  fs.mkdirSync(destination, { recursive: true });
  for (const [id, entry] of Object.entries(entries)) {
    const { replaces, layers, nativeSha256, ...runtime } = entry;
    const name = id + "@2x.png";
    const bytes = fs.readFileSync(path.join(artwork, "runtime", name));
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), runtime.sha256, id);
    runtime.src = "./assets/round2-combat/" + name;
    if (replaces) {
      const original = catalog[replaces];
      assert(original, "Expected legacy actor " + replaces);
      assert.deepEqual(original.nativeSize, runtime.nativeSize);
      assert.deepEqual(original.frames[0].anchor, runtime.frames[0].anchor);
      catalog[replaces] = { ...original, src: runtime.src, sha256: runtime.sha256 };
    } else {
      assert(!catalog[id], "Duplicate asset " + id);
      catalog[id] = runtime;
    }
    fs.writeFileSync(path.join(destination, name), bytes);
  }
}

function applyCombat({ game, html, css }) {
  game = replace(game, '    const frame = window.SurvivorArt.frameAt("thruster", g.time * 1000, true);',
    '    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;\n    const frame = reducedMotion ? 2 : window.SurvivorArt.frameAt("r2_exhaust", g.time * 1000, true);');
  game = replace(game, '        "thruster",\n        (x - actor.center[0])',
    '        "r2_exhaust",\n        (x - actor.center[0])');
  game = replace(game, '    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;\n    const art = window.SurvivorArt;',
    '    const art = window.SurvivorArt;');
  game = replace(game, '    if (engineeringCombat()) {\n      ctx.save();\n      ctx.translate(position.x, position.y);',
    `    // These plates follow the hull. Weapon origin and hitboxes use the original coordinates.
    ctx.save();
    ctx.translate(position.x, position.y);
    ctx.rotate(g.facing);
    const boltOn = (asset, x, y, scale = .75) => art.draw(ctx, asset, x, y, { scale, alpha });
    boltOn("r2_hull_armor", 0, 0, 1);
    if (g.active.missile || g.evolved.missile || g.fused.blastwheel)
      boltOn("r2_missile_rack", -12, 1);
    if (g.active.drone || g.evolved.drone || g.fused.thunderhive)
      boltOn("r2_drone_uplink", 12, 1);
    if (g.active.prism || g.evolved.prism || g.fused.eventhorizon)
      boltOn("r2_prism_socket", -12, 12);
    if (g.active.blade || g.evolved.blade || g.fused.blastwheel)
      boltOn("r2_edge_drive", 12, 12);
    ctx.restore();
    if (engineeringCombat()) {
      ctx.save();
      ctx.translate(position.x, position.y);`);
  game = replace(game, '      bastion ? "bastion_mount" : "cannon",',
    '      bastion ? "bastion_mount" : g.active.cannon >= 3 || g.evolved.cannon ? "r2_rail_turret" : "cannon",');
  game = replace(game, 'shot.kind === "missile" ? (shot.evolvedAtLaunch ? "evolved_missile" : "missile_body") : "pulse",',
    `shot.kind === "missile"
          ? (shot.evolvedAtLaunch ? "evolved_missile" : "missile_body")
          : shot.kind === "hive" ? "r2_hive_bolt"
          : shot.kind === "drone" ? "r2_drone_bolt"
          : "r2_coil_bolt",`);
  game = replace(game,
    '      const hit = advanced ? "a01_hive_hit" : "a01_arc_hit";',
    `      if (fused && !reduced && length >= 24) {
        const px = -dy / length, py = dx / length;
        ctx.strokeStyle = "#d5aeff";
        ctx.lineWidth = 1;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(end.x - dx / length * 19, end.y - dy / length * 19);
          ctx.lineTo(end.x + px * side * 9 - dx / length * 7, end.y + py * side * 9 - dy / length * 7);
          ctx.lineTo(end.x, end.y);
          ctx.stroke();
        }
      }
      const hit = advanced ? "a01_hive_hit" : "a01_arc_hit";`);
  game = replace(game, `      const frame = art.frameAt(effect.kind, (effect.max - effect.t) * 1000);
      art.draw(ctx, effect.kind, point.x, point.y, {
        frame,
        scale: effect.scale,`,
    `      const id = effect.kind === "hit" ? "r2_impact" : effect.kind === "explosion" ? "r2_detonation" : effect.kind;
      const replacement = id !== effect.kind;
      const age = replacement ? (1 - effect.t / effect.max) * art.catalog[id].durationMs : (effect.max - effect.t) * 1000;
      art.draw(ctx, id, point.x, point.y, {
        frame: art.frameAt(id, age),
        scale: effect.scale * (replacement ? 0.78 : 1),`);
  game = replace(game, '      const id = effect.kind === "fusion" ? "fusion_nova" : "evolution_corona";',
    '      const id = effect.kind === "fusion" ? "r2_fusion" : "r2_evolution";');
  game = replace(game, `          frame: art.frameAt(id, (effect.max - effect.t) * 1000),
          scale: 2.4,`,
    '          frame: art.frameAt(id, (1 - effect.t / effect.max) * art.catalog[id].durationMs),\n          scale: 2,');
  game = replace(game, `        } else ctx.fillRect(-7, -3, 11, 6);
        ctx.fillStyle = "#fff0ce";
        ctx.fillRect(-2, -1, 7, 2);`,
    `        } else {
          art.draw(ctx, "r2_hostile_lance", 0, 0, { angle: Math.PI / 2, scale: 0.68 });
        }`);
  game = replace(game, '        art.draw(ctx, "threat", point.x, point.y, {',
    '        art.draw(ctx, "r2_hostile_bolt", point.x, point.y, {');
  game = replace(game, `    art.draw(ctx, shield ? "shield_break" : "hit", point.x, point.y, {
      frame: art.frameAt(shield ? "shield_break" : "hit", age * 1000),
      alpha: .9 * clamp(1 - age / .3, 0, 1), scale: shield ? 1.75 : 1.5,`,
    `    const id = shield ? "r2_shield_fracture" : "r2_impact";
    art.draw(ctx, id, point.x, point.y, {
      frame: art.frameAt(id, age / .28 * art.catalog[id].durationMs),
      alpha: .9 * clamp(1 - age / .3, 0, 1), scale: shield ? 1.52 : 0.97,`);
  game = replace(game, '    if (!shield) { ctx.globalAlpha *= 0.55; ctx.lineWidth=5; ctx.strokeRect(3,3,VW-6,VH-6); }',
    '    if (!shield) { ctx.globalAlpha *= 0.35; ctx.lineWidth=3; ctx.strokeRect(2,2,VW-4,VH-4); }');
  return { game, html, css };
}

function reviseAudio(source) {
  source = replace(source, `        const replaceable = [...voices.values()].find(
          (voice) =>
            group === "sfx" &&
            voice.group === "sfx" &&
            voice.priority < (options.priority || 0),
        );`, `        let replaceable;
        if (group === "sfx") {
          for (const voice of voices.values()) {
            if (voice.group === "sfx" && voice.priority < (options.priority || 0) &&
                (!replaceable || voice.priority < replaceable.priority)) replaceable = voice;
          }
        }`);
  source = replace(source, '      const createdBefore = nextVoice;',
    '      const crowdGain = priority === 0 && count("sfx") >= 10 ? 0.74 : 1;\n      const createdBefore = nextVoice;');
  return replace(source, "          volume * gain,", "          volume * gain * crowdGain,");
}

module.exports = { installCombatAssets, applyCombat, reviseAudio };
