#!/usr/bin/env node
/* Build isolated A01 visual candidates on the verified CrazyGames CQ2 control. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const production = path.resolve(__dirname, "../../../design/star-salvage/v070/crazygames/art-direction/production");
const variants = ["V01", "V02", "V03"];
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex");

function replaceOnce(source, anchor, replacement) {
  assert.equal(source.split(anchor).length, 2, "Missing or ambiguous anchor: " + anchor.slice(0, 85));
  return source.replace(anchor, () => replacement);
}

function rewriteGame(game) {
  game = replaceOnce(game, '    const frame = window.SurvivorArt.frameAt("thruster", g.time * 1000, true);',
    '    const shipScale = actor.drawScale;\n    const frame = window.SurvivorArt.frameAt("thruster", g.time * 1000, true);');
  game = replaceOnce(game, "(x - actor.center[0]) * 2,\n        (y - actor.center[1]) * 2,",
    "(x - actor.center[0]) * shipScale,\n        (y - actor.center[1]) * shipScale,");
  const hull = `    window.SurvivorArt.draw(ctx, "player", position.x, position.y, {
      angle: g.facing,
      alpha: g.p.inv > 0 && Math.floor(g.time * 18) % 2 ? 0.6 : 1,
    });`;
  game = replaceOnce(game, hull, `    const alpha = g.p.inv > 0 && Math.floor(g.time * 18) % 2 ? 0.6 : 1;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const art = window.SurvivorArt;
    art.draw(ctx, "player", position.x, position.y, { angle: g.facing, alpha });
    art.draw(ctx, "a01_core", position.x, position.y, {
      angle: g.facing,
      alpha,
      frame: reducedMotion ? 0 : art.frameAt("a01_core", g.time * 1000, true),
    });`);
  game = replaceOnce(game, '          : 29;\n      ctx.strokeStyle = g.evolved.shield', `          : 29;
      art.draw(ctx, "a01_shield", position.x, position.y, {
        scale: radius / (64 * 11 / 24),
        frame: reducedMotion ? 0 : art.frameAt("a01_shield", g.time * 1000, true),
        alpha: 0.85,
      });
      ctx.strokeStyle = g.evolved.shield`);
  const from = game.indexOf("    for (const arc of g.arcs) {");
  const to = game.indexOf("    for (const effect of g.rings) {", from);
  assert(from >= 0 && to > from, "Missing arc render loop");
  game = game.slice(0, from) + `    for (const arc of g.arcs) {
      const start = toScreen(arc.x1, arc.y1);
      const end = toScreen(arc.x2, arc.y2);
      const opacity = clamp(arc.t / 0.22, 0, 1);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const advanced = Boolean(arc.width || g.evolved.arc || g.fused.thunderhive);
      const fused = Boolean(g.fused.thunderhive);
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.hypot(dx, dy) || 1;
      const steps = Math.max(2, Math.min(8, Math.ceil(length / 27)));
      const age = (0.22 - arc.t) * 1000;
      const phase = reduced ? 0 : Math.floor(age / 40);
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      for (let i = 1; i < steps; i++) {
        const across = ((i + phase) % 2 ? 1 : -1) * (advanced ? 6 : 3);
        ctx.lineTo(
          Math.round(start.x + dx * i / steps - dy / length * across),
          Math.round(start.y + dy * i / steps + dx / length * across),
        );
      }
      ctx.lineTo(end.x, end.y);
      ctx.lineJoin = "bevel";
      ctx.strokeStyle = fused ? "#6a2ee6" : advanced ? "#7644b4" : "#145376";
      ctx.lineWidth = advanced ? 6 : 4;
      ctx.stroke();
      ctx.strokeStyle = fused ? "#ffb347" : advanced ? "#ba7af0" : "#14d8fa";
      ctx.lineWidth = advanced ? 3 : 2;
      ctx.stroke();
      ctx.strokeStyle = fused ? "#fff3df" : "#b7f6ff";
      ctx.lineWidth = 1;
      ctx.stroke();
      const hit = advanced ? "a01_hive_hit" : "a01_arc_hit";
      art.draw(ctx, hit, end.x, end.y, {
        frame: reduced ? 1 : art.frameAt(hit, age),
        scale: fused ? 0.88 : 0.7,
        alpha: opacity,
      });
      ctx.restore();
    }
` + game.slice(to);
  return game;
}

const heroCss = `
/* A01 art overlay on the Q1 markup. */
body.cg-quality #start > .intro-art {
  height: auto;
  min-width: 0;
  background:
    linear-gradient(136deg, #090c1cc7, #30224f4d 58%, #161527ba),
    url('../assets/v062/space/deep_space@2x.png') 54% 64% / cover;
  border-color: #8275b5;
}
body.cg-quality .a01-ship-visual {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: clamp(88px, 18vh, 144px);
  flex: none;
  overflow: hidden;
  pointer-events: none;
}
body.cg-quality .a01-ship-visual > img {
  display: block;
  width: min(100%, 216px);
  height: calc(100% - 16px);
  min-height: 0;
  object-fit: contain;
  image-rendering: pixelated;
  filter: drop-shadow(0 5px 0 #09071c88) drop-shadow(0 0 8px #458ef043);
}
@media (prefers-reduced-motion: reduce) {
  body.cg-quality .a01-ship-visual > img { filter: none; }
}
@media (min-width:800px) and (min-aspect-ratio:5/4) {
  body.cg-quality #start > h1 {
    color: #fff3df;
    font-size: clamp(36px,5vw,86px);
    text-shadow: 0 3px #604091, 0 0 35px #9f67ef4d;
  }
  body.cg-quality #start > .intro-art {
    padding: clamp(8px, 2vh, 24px);
    box-shadow: inset 0 0 38px #0c132c99, 0 0 22px #7952ce20;
  }
  body.cg-quality .a01-ship-visual { height: clamp(104px, 29vh, 330px); }
  body.cg-quality .a01-ship-visual > img { width: min(100%, 400px); }
  body.cg-quality #start .primary {
    background: linear-gradient(100deg,#ffe3af,#ffb96a);
    color:#251a36;
  }
  body.cg-quality #upgrade {
    top: 50%; bottom: auto;
    width: min(calc(100% - 24px), 960px);
    max-height: calc(100% - 24px);
    padding: clamp(10px, 2.8vh, 30px);
    transform: translate(-50%,-50%);
    box-shadow: 0 0 0 9999px #080b1785, inset 0 0 42px #3431514f;
    border-color: #927ab9;
  }
  body.cg-quality #upgrade .up-title { color:#fff3df; }
  body.cg-quality #upgradeList .skill h3 { font-size: clamp(14px,1.6vw,21px); }
  body.cg-quality #upgradeList .skill p { font-size: clamp(11px,1.05vw,14px); }
  body.cg-quality #upgradeList .skill .ico { width: 48px; height: 48px; }
}
body.cg-quality #upgradeList .skill {
  background: linear-gradient(148deg,#23233f,#11182c);
  border-color: #627da1;
}
body.cg-quality #upgradeList .skill.evolution {
  background: linear-gradient(148deg,#4a3242,#211c31);
  border-color: #ffb347;
}
body.cg-quality #upgradeList .skill.fusion {
  background: linear-gradient(148deg,#48276b,#211635);
  border-color: #ba7af0;
}
body.cg-quality #upgradeList .skill .ico {
  background: radial-gradient(ellipse,#303658,#111729);
}
`;

function build(lab, out, fullArt, progressionTest) {
  const manifest = JSON.parse(fs.readFileSync(path.join(lab, "layout-lab-manifest.json")));
  const control = manifest.variants.find(({ id }) => id === "CQ2");
  assert(control && manifest.qualityLayer === "Q1+Q2", "Build the quality lab first");
  for (const [file, spec] of Object.entries(control.files)) {
    assert.equal(hash(fs.readFileSync(path.join(lab, control.id, file))), spec.sha256, "Changed control asset: " + file);
  }
  const { entries } = JSON.parse(fs.readFileSync(path.join(production, "manifest.json")));
  const additional = fullArt ? require("./crazygames-full-art.cjs") : null;
  const progression = progressionTest ? require("./crazygames-progression-layer.cjs") : null;
  const additionalRoot = path.join(production, "additional");
  const extra = fullArt ? JSON.parse(fs.readFileSync(path.join(additionalRoot, "manifest.json"))).entries : {};
  const source = path.join(lab, control.id);
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: __dirname, encoding: "utf8" }).trim();
  const version = progression ? "0.7.0-progression-review.1" : fullArt ? "0.7.0-full-art-review.2" : "0.7.0-a01-review-home.1";
  const report = { version, commit, control: manifest.source, variants: [] };
  fs.mkdirSync(out);
  for (const variant of variants) {
    const id = variant.toLowerCase();
    const target = path.join(out, variant);
    fs.cpSync(source, target, { recursive: true, errorOnExist: true, force: false });
    const assets = path.join(target, "assets/a01");
    fs.mkdirSync(assets);
    const read = (file) => fs.readFileSync(path.join(target, file), "utf8");
    const write = (file, contents) => fs.writeFileSync(path.join(target, file), contents);
    const catalog = JSON.parse(read("src/art-catalog.js").trim().replace(/^window\.SurvivorArtCatalog = /, "").replace(/;$/, ""));
    const original = catalog.player;
    const hull = entries[id + "-hull"];
    const sizeRatio = hull.nativeSize[0] / original.nativeSize[0];
    function install(asset, key, kind, additionalAsset = false) {
      const { nativeSize, frames, sha256 } = (additionalAsset ? extra : entries)[asset];
      const filename = asset + "@2x.png";
      const data = fs.readFileSync(path.join(additionalAsset ? additionalRoot : production, "runtime", filename));
      assert.equal(hash(data), sha256, filename);
      fs.writeFileSync(path.join(assets, filename), data);
      if (key) {
        const { durationMs, ...previous } = catalog[key] || {};
        catalog[key] = { ...previous, nativeSize, frames, sha256,
          kind: kind || previous.kind, src: "./assets/a01/" + filename };
      }
    }
    install(id + "-hull", "player");
    Object.assign(catalog.player, {
      drawScale: hull.geometry.drawScale,
      center: original.center.map((v) => v * sizeRatio),
      collisionCenter: original.collisionCenter.map((v) => v * sizeRatio),
      exhaustAnchors: original.exhaustAnchors.map((pair) => pair.map((v) => v * sizeRatio)),
      collisionRadius: original.collisionRadius,
    });
    install(id + "-core", "a01_core", "atlas");
    catalog.a01_core.drawScale = catalog.player.drawScale;
    for (const key of ["thruster", "cannon", "arc", "drone", "chainstorm", "hunterswarm", "thunderhive",
      "drone_body", "hunter_drone", "hive_drone", "thunder_relay"]) install(key, key);
    install("shield-field", "a01_shield", "atlas");
    install("arc-hit", "a01_arc_hit", "atlas");
    install("hive-hit", "a01_hive_hit", "atlas");
    install("hangar");
    for (const [id, spec] of Object.entries(extra)) install(id, id, spec.kind, true);
    const file = "src/game.js";
    let game = rewriteGame(read(file));
    if (additional) game = additional.reviseGame(game);
    if (progression) game = progression.reviseGame(game);
    write(file, game);
    write("src/art-catalog.js", "window.SurvivorArtCatalog = " + JSON.stringify(catalog, null, 2) + ";\n");
    write("src/art.js", replaceOnce(read("src/art.js"), "const scale = options.scale ?? 2;",
      "const scale = options.scale ?? entry.drawScale ?? 2;"));
    write("src/locale.css", read("src/locale.css") + heroCss + (additional?.css || "") + (progression?.css || ""));
    if (additional) {
      const locale = additional.reviseLocale(read("src/international-i18n.js"));
      write("src/international-i18n.js", progression ? progression.reviseLocale(locale) : locale);
      write("src/audio-engine.js", additional.reviseAudio(read("src/audio-engine.js")));
    }
    const identity = { ...manifest.source, version: report.version + "." + id, commit,
      artCount: Object.keys(catalog).length,
      baselineCommit: manifest.source.commit,
      dirty: Boolean(execFileSync("git", ["status", "--porcelain", "--untracked-files=no"],
        { cwd: __dirname, encoding: "utf8" }).trim()) };
    let html = replaceOnce(read("index.html"),
      read("index.html").match(/window\.SurvivorBuild\s*=\s*\{[^;]+\};/)[0],
      "window.SurvivorBuild = " + JSON.stringify(identity) + ";");
    const visual = html.match(/<div class="intro-orbit"><\/div>\s*<img\s+src="\.\/assets\/actors\/player@2x\.png"[^>]*\/>/)[0];
    html = replaceOnce(html, visual,
      '<div class="a01-ship-visual" aria-hidden="true">' +
      visual.replace("./assets/actors/player@2x.png", "./assets/a01/hangar@2x.png") + "</div>");
    html = replaceOnce(html, "./assets/weapons/thunderhive@2x.png", "./assets/a01/thunderhive@2x.png");
    write("index.html", additional ? additional.reviseHtml(html) : html);
    const files = {};
    for (const file of fs.readdirSync(target, { recursive: true }).sort()) {
      const location = path.join(target, file);
      if (fs.statSync(location).isFile()) {
        const data = fs.readFileSync(location);
        files[file] = { bytes: data.length, sha256: hash(data) };
      }
    }
    report.variants.push({ id: variant, files, geometry: hull.geometry });
  }
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(report, null, 2) + "\n");
  console.log("Built", ...variants, "in", out);
}

if (require.main === module) {
  const [lab, out, flag] = process.argv.slice(2);
  if (!lab || !out || (flag && !["--full-art", "--progression"].includes(flag))) {
    throw Error("Usage: <quality-lab> <new-art-lab-output> [--full-art|--progression]");
  }
  build(path.resolve(lab), path.resolve(out), Boolean(flag), flag === "--progression");
}
module.exports = { rewriteGame };
