/* RC3.3.18 presentation. The engine still owns the well, blast and all damage. */
(function (root) {
  "use strict";
  const legacyArcs = new WeakSet();
  const legacyRings = new WeakSet();
  const legacyBursts = new WeakSet();
  const starts = new WeakMap();
  const endings = new WeakMap();
  const TAU = 2 * Math.PI;
  const TIER = TAU / 3;
  const FRONT = -Math.PI / 2;
  const OPEN_TIME = .24;
  const END_TIME = .27;
  const clamp = value => Math.max(0, Math.min(1, value));
  const motion = () => !root.SurvivorRC321.reducedMotion();
  const active = well => well.evolved && !well.fused;
  const alloys = ["#c88371", "#9878c9", "#d09577"];
  const tints = ["#ffd0a3", "#e9caff", "#ffe1b9"];

  function clipDisk(ctx, point, radius) {
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.clip();
  }

  function strokeArc(ctx, radius, at, length, color, width, alpha) {
    if (radius <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, radius, at - length / 2, at + length / 2);
    ctx.stroke();
  }

  function boundary(ctx, radius, strength) {
    ctx.globalAlpha = strength;
    ctx.lineWidth = 1.65;
    ctx.strokeStyle = "#dfb5a3";
    ctx.beginPath();
    const edge = radius - 1;
    for (let i = 0; i < 12; i++) {
      const angle = i * TAU / 12 - .025;
      const inside = edge - (i % 4 === 0 ? 11 : 5);
      ctx.moveTo(Math.cos(angle) * inside, Math.sin(angle) * inside);
      ctx.lineTo(Math.cos(angle) * edge, Math.sin(angle) * edge);
      ctx.arc(0, 0, edge, angle, angle + .05);
    }
    ctx.stroke();
  }

  function deployment(ctx, point, radius, age, movable) {
    // The brief amber brackets come from the actual smaller, initial blast radius.
    clipDisk(ctx, point, radius);
    const fade = movable ? 1 - age * .68 : .69;
    for (let jaw = 0; jaw < 3; jaw++) {
      const angle = FRONT + jaw * TIER;
      strokeArc(ctx, radius - 4, angle, .25, "#d28e6f", 5, fade * .54);
      strokeArc(ctx, radius - 2, angle, .20, "#ffe0a9", 2, fade * .95);
      strokeArc(ctx, radius * .92, angle, .11, "#f9b983", 2, fade * .80);
    }
    ctx.restore();
  }

  function pressure(ctx, radius, phase, weight, twist, particles) {
    const reach = radius * (.93 - .69 * phase);
    for (let jaw = 0; jaw < 3; jaw++) {
      const angle = FRONT + jaw * TIER + twist;
      strokeArc(ctx, reach, angle, .94, alloys[jaw], 12 - phase * 5, weight * .30);
      strokeArc(ctx, reach, angle, .86, alloys[jaw], 3.4, weight * .82);
      strokeArc(ctx, reach - 5, angle, .58, tints[jaw], 1.8, weight * .84);
      const chevron = reach - 12;
      root.SurvivorArt.draw(ctx, "ev08_flow", Math.cos(angle) * chevron, Math.sin(angle) * chevron, {
        angle: angle - Math.PI / 2, frame: jaw % 2, alpha: weight * .95,
      });
      if (!particles) continue;
      for (let chip = 0; chip < 3; chip++) {
        const advance = (phase * .78 + chip * .25 + jaw * .11) % 1;
        const depth = radius * (.91 - advance * .75);
        const heading = angle + (chip - 1) * .245;
        ctx.globalAlpha = weight * .73 * Math.sin(Math.PI * advance);
        ctx.fillStyle = tints[jaw];
        const x = Math.round(Math.cos(heading) * depth);
        const y = Math.round(Math.sin(heading) * depth);
        ctx.fillRect(x, y, chip === 1 ? 3 : 2, 2);
      }
    }
  }

  function wellField(ctx, game, point, well) {
    const moving = motion();
    const elapsed = well.max - well.t;
    const phase = clamp(1 - well.clock / .3);
    const isOpening = elapsed < OPEN_TIME;
    const birth = starts.get(well);
    const rimStrength = isOpening && moving ? .86 : .72;
    clipDisk(ctx, point, well.radius);
    boundary(ctx, well.radius, rimStrength);
    if (!isOpening || !moving) {
      pressure(ctx, well.radius, moving ? phase : .38, .91, 0, moving);
      pressure(ctx, well.radius, moving ? (phase + .43) % 1 : .60, .60, .27, false);
    }
    const frame = moving ? (well.t < .15 ? 4 : isOpening ? Math.floor(elapsed * 9) : 2 + Number(phase < .22)) : 2;
    root.SurvivorArt.draw(ctx, "ev08_core", 0, 0, { frame });
    ctx.restore();
    if (birth && game.time - birth.at < OPEN_TIME) {
      deployment(ctx, point, birth.radius, clamp((game.time - birth.at) / OPEN_TIME), moving);
    }
  }

  function implosion(ctx, origin, end, age, moving) {
    clipDisk(ctx, origin, end.radius);
    if (moving) {
      boundary(ctx, end.radius, .59 * Math.max(0, 1 - age * 2.65));
      // Three broad shutters snap toward the real center before the short afterimage.
      const contraction = clamp(age / .62);
      const reach = end.radius * (.80 - .69 * (1 - (1 - contraction) ** 1.75));
      for (let jaw = 0; jaw < 3; jaw++) {
        const angle = FRONT + jaw * TIER;
        strokeArc(ctx, reach, angle, .46 - contraction * .16, alloys[jaw], 10, .47 * (1 - contraction));
        strokeArc(ctx, reach, angle, .39 - contraction * .12, tints[jaw], 3, .92 * (1 - contraction));
      }
    }
    root.SurvivorArt.draw(ctx, "ev08_seal", 0, 0, {
      frame: moving ? Math.min(4, Math.floor(age * 5)) : 1,
      alpha: moving ? .99 - age * .75 : .69,
    });
    ctx.restore();
  }

  function fields(ctx, game, toScreen) {
    for (const well of game.wells || []) {
      if (active(well)) wellField(ctx, game, toScreen(well.x, well.y), well);
    }
    const marks = endings.get(game);
    if (!marks) return;
    const moving = motion();
    for (const end of marks) {
      const age = (game.time - end.at) / END_TIME;
      if (age < 1) implosion(ctx, toScreen(end.x, end.y), end, age, moving);
    }
  }

  function centerMarks(ctx, game, toScreen) {
    const art = root.SurvivorArt;
    const moving = motion();
    for (const well of game.wells || []) {
      if (!active(well)) continue;
      const point = toScreen(well.x, well.y);
      const frame = moving ? (well.t < .15 ? 2 : well.clock > .25 ? 1 : 0) : 0;
      art.draw(ctx, "ev08_focus", point.x, point.y, { frame });
    }
    for (const end of endings.get(game) || []) {
      const age = (game.time - end.at) / END_TIME;
      if (age > .78) continue;
      const point = toScreen(end.x, end.y);
      art.draw(ctx, "ev08_focus", point.x, point.y, {
        frame: moving ? (age < .24 ? 3 : 4) : 2,
        alpha: moving ? 1 - age : .65,
      });
    }
  }

  root.SurvivorEV08 = {
    active, fields, centerMarks,
    recordEnd(game, well, visual) {
      if (!active(well)) return;
      legacyBursts.add(visual);
      let marks = endings.get(game);
      if (!marks) {
        marks = [];
        endings.set(game, marks);
      }
      while (marks[0] && game.time - marks[0].at >= END_TIME) marks.shift();
      marks.push({ x: well.x, y: well.y, radius: well.radius, at: game.time });
    },
    hideCast(game, ring, burst) {
      legacyRings.add(ring);
      legacyBursts.add(burst);
      const well = game.wells.at(-1);
      const terminal = endings.get(game)?.at(-1);
      if (terminal?.at === game.time && terminal.x === ring.x && terminal.y === ring.y && terminal.radius === ring.to) return;
      if (well && active(well) && well.born === game.time && well.x === ring.x && well.y === ring.y)
        starts.set(well, { radius: ring.to, at: game.time });
    },
    markArc: arc => legacyArcs.add(arc),
    isArc: arc => legacyArcs.has(arc),
    isRing: ring => legacyRings.has(ring),
    isBurst: burst => legacyBursts.has(burst),
  };
})(globalThis);
