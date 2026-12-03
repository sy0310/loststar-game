/* Additional render passes on the existing boss atlases and confirmed hit positions. */
const { swap } = require("./crazygames-round3-rules.cjs");
const { discoveries } = require("./crazygames-round3-archive.cjs");

const previewRoutes = {
  piercebeam: "ionbastion", reactiveaegis: "ionbastion",
  hunterswarm: "thunderhive", chainstorm: "thunderhive",
  meteorbarrage: "blastwheel", spiralsaw: "blastwheel",
  kaleidoscope: "eventhorizon", collapse: "eventhorizon",
};

const layers = `  const r3Mechanics = {
    r2_boss_guardian_a: { metal:"#d4a179", lamp:"#ffda99", pods:[[-22,3,8,16],[22,3,8,16]], kind:"rail" },
    r2_boss_weaver: { metal:"#ae7db2", lamp:"#ffc7ee", pods:[[-30,3,9,12],[30,3,9,12]], kind:"spool" },
    r2_boss_ark: { metal:"#b49361", lamp:"#ffe488", pods:[[-34,11,12,16],[34,11,12,16]], kind:"bay" },
    r2_boss_judicator: { metal:"#b97175", lamp:"#ffd8a1", pods:[[-29,-3,7,20],[29,-3,7,20]], kind:"gun" },
  };
  const r3Impacts = new WeakMap();
  const r3ImpactPalette = {
    piercebeam:"#8df5ff", hunterswarm:"#eed18c", chainstorm:"#d5a5ff", meteorbarrage:"#ffad67",
    spiralsaw:"#ffd6a6", reactiveaegis:"#abecff", kaleidoscope:"#86dcea", collapse:"#c3b0ff",
    thunderhive:"#ffbc61", blastwheel:"#ff9268", eventhorizon:"#bdadff", ionbastion:"#9cf7ff",
  };
  function r3Impact(enemy, source, actual) {
    if (!Object.hasOwn(r3ImpactPalette, source) || actual <= 0) return;
    let hits = r3Impacts.get(g);
    if (!hits) {
      hits = [];
      r3Impacts.set(g, hits);
    }
    const prior = hits.find(hit => hit.target === enemy && hit.source === source);
    if (prior && g.time - prior.time < .09) return;
    hits.push({ target:enemy, source, x:enemy.x, y:enemy.y, time:g.time });
    if (hits.length > 16) hits.shift();
  }
  function r3DrawImpacts() {
    const hits = r3Impacts.get(g);
    if (!hits) return;
    for (let i = hits.length - 1; i >= 0; i--) {
      const hit = hits[i];
      const age = (g.time - hit.time) / .21;
      if (age >= 1) {
        hits.splice(i, 1);
        continue;
      }
      const point = toScreen(hit.x, hit.y);
      if (point.x < -20 || point.x > VW + 20 || point.y < -20 || point.y > VH + 20) continue;
      const reach = worldMotion.matches ? 8 : 5 + age * 12;
      ctx.save();
      ctx.globalAlpha = .88 * (1 - age);
      ctx.strokeStyle = r3ImpactPalette[hit.source];
      ctx.lineWidth = 1.5;
      ctx.translate(Math.round(point.x), Math.round(point.y));
      ctx.rotate(hit.source === "eventhorizon" ? age * .7 : Math.PI / 4);
      ctx.beginPath();
      if (hit.source === "eventhorizon" || hit.source === "reactiveaegis") {
        ctx.ellipse(0, 0, reach, reach * .75, 0, 0, T);
      } else {
        for (const sign of [-1, 1]) {
          ctx.moveTo(sign * reach, 0);
          ctx.lineTo(sign * reach * .58, 0);
          ctx.moveTo(0, sign * reach);
          ctx.lineTo(0, sign * reach * .58);
        }
      }
      ctx.stroke();
      ctx.fillStyle = "#fff1cf";
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
  }
  function r3BossMechanics(visual, enemy, point, heading, scale, state) {
    const spec = r3Mechanics[visual];
    if (!spec) return;
    const reduced = worldMotion.matches;
    const second = enemy.hp < enemy.maxhp * .5;
    const fireAge = g.time - (state?.fire ?? -10);
    const phaseAge = g.time - (state?.phase ?? -10);
    const recoil = !reduced && fireAge < .24 ? 3 * (1 - fireAge / .24) : 0;
    const release = second ? 3 + (!reduced && phaseAge < .5 ? 4 * Math.sin(phaseAge * Math.PI / .5) : 0) : 0;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(heading);
    ctx.scale(scale,scale);
    for (const [x, y, width, length] of spec.pods) {
      const shift = Math.sign(x);
      ctx.save();
      ctx.translate(Math.round(x + shift * release), Math.round(y + recoil));
      ctx.fillStyle = "#211c2a";
      ctx.fillRect(-width / 2 - 1, -length / 2 - 1, width + 2, length + 2);
      ctx.fillStyle = "#53404a";
      ctx.fillRect(-width / 2, -length / 2, width, length);
      ctx.fillStyle = spec.metal;
      ctx.fillRect(-width / 2, -length / 2, 2, length - 2);
      ctx.fillRect(-width / 2, length / 2 - 1, width, 1);
      ctx.fillStyle = spec.lamp;
      ctx.globalAlpha = enemy.warn > 0 || fireAge < .18 ? 1 : second ? .76 : .35;
      switch (spec.kind) {
        case "rail": ctx.fillRect(-1, -length / 2, 2, length - 2); break;
        case "spool":
          for (let vent = -4; vent <= 4; vent += 4) ctx.fillRect(-2, vent, 5, 1);
          break;
        case "bay": ctx.fillRect(-3, second ? -5 : 0, 6, second ? 6 : 2); break;
        case "gun":
          ctx.fillRect(-2, -length / 2 + 1, 1, length - 4);
          ctx.fillRect(1, -length / 2 + 1, 1, length - 4);
          break;
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function r3BossFragments(art, wreck, point, age) {
    if (worldMotion.matches) return;
    const progress = age / wreck.duration;
    const scale = wreck.id.includes("guardian") ? 1.1 : 1.45;
    const spec = r3Mechanics[wreck.id];
    if (!spec) return;
    const outward = 10 + progress * 38;
    const root = wreck.angle + Math.PI / 2;
    for (const side of [-1, 1]) {
      const heading = root + side * 1.12;
      const x = point.x + side * Math.cos(root) * outward + Math.cos(heading) * 9;
      const y = point.y + side * Math.sin(root) * outward + Math.sin(heading) * 9;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(wreck.angle + side * progress * 2.6);
      ctx.globalAlpha = (1 - progress) * .86;
      ctx.fillStyle = "#30232d";
      ctx.fillRect(-6 * scale,-9 * scale,12 * scale,18 * scale);
      ctx.fillStyle = spec.metal;
      ctx.fillRect(-5 * scale,-9 * scale,9 * scale,3 * scale);
      ctx.fillRect(-6 * scale,-5 * scale,2 * scale,10 * scale);
      ctx.fillStyle = spec.lamp;
      ctx.fillRect(1,-3,2,3);
      ctx.restore();
    }
    art.draw(ctx, wreck.id + "_core", point.x, point.y, {
      scale: scale * (1 - progress * .45), angle:wreck.angle, frame:4, alpha:Math.max(0, .8 - progress * 1.25),
    });
  }
`;

const previews = `  const r3PreviewRoutes = ${JSON.stringify(previewRoutes)};
  function r3CardPreviews() {
    const area = $("r3CardPreviews");
    area.replaceChildren();
    const options = g.presented.filter(({kind}) => kind === "fusion" || kind === "evo");
    area.hidden = !options.length;
    if (!options.length) return;
    for (const {id, kind} of options) {
      const isFusion = kind === "fusion";
      const route = isFusion ? id : r3PreviewRoutes[id];
      if (!route) continue;
      const details = document.createElement("details");
      const title = document.createElement("summary");
      title.innerHTML = round2Label("实战预览", "In-game preview") + " · " + NAMES[id];
      details.append(title);
      details.addEventListener("toggle", () => {
        if (!details.open) {
          details.querySelector("video")?.pause();
          return;
        }
        if (details.querySelector("video")) return;
        const video = document.createElement("video");
        video.controls = true;
        video.muted = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = "./assets/r3-preview/" + route + "-" + kind + ".mp4";
        video.setAttribute("aria-label", NAMES[id]);
        const note = document.createElement("small");
        note.innerHTML = isFusion ? round2Label("融合实战 · 静音", "Actual fusion combat · muted")
          : round2Label("同路线双进化实战 · 静音", "Both evolutions in combat · muted");
        details.append(video, note);
      });
      area.append(details);
    }
  }
`;

function reviseGame(source) {
  source = swap(source, "  const worldBossStates = new WeakMap();", layers + "  const worldBossStates = new WeakMap();");
  source = swap(source, "    const core = visual + \"_core\";", "    r3BossMechanics(visual, enemy, point, heading, scale, state);\n    const core = visual + \"_core\";");
  source = swap(source, "      const id = wreck.id + \"_wreck\";\n      const point = toScreen(wreck.x, wreck.y);",
    "      const id = wreck.id + \"_wreck\";\n      const point = toScreen(wreck.x, wreck.y);\n      r3BossFragments(art, wreck, point, age);");
  source = swap(source, "    enemy.hp -= damage;", "    enemy.hp -= damage;\n    r3Impact(enemy, source, actual);");
  source = swap(source, "    drawWorldBossWrecks(art);", "    drawWorldBossWrecks(art);\n    r3DrawImpacts();");
  source = swap(source, "  function renderUpgrades(reuse = false) {", previews + "  function renderUpgrades(reuse = false) {");
  return swap(source, "    round2DecorateCards();", "    round2DecorateCards();\n    r3CardPreviews();");
}

function reviseMarkup(html) {
  return swap(html, '<div class="upgrade-list" id="upgradeList"></div>',
    '<div class="upgrade-list" id="upgradeList"></div><div id="r3CardPreviews" hidden></div>');
}

const previewFiles = discoveries.fusion.flatMap(route => ["evo", "fusion"].map(kind => route + "-" + kind + ".mp4"));
module.exports = { reviseGame, reviseMarkup, previewFiles };
