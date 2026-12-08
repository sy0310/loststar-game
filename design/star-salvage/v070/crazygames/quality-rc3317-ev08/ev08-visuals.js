/* Collapse Core renders the authoritative gravity well. It never writes world state. */
(function (root) {
  "use strict";
  const ram = root.SurvivorBuild.ev08Presentation === "three-ram-core";
  const legacyArcs = new WeakSet();
  const legacyRings = new WeakSet();
  const legacyBursts = new WeakSet();
  const endings = new WeakMap();
  const tau = Math.PI * 2;
  const step = tau / (ram ? 3 : 4);
  const sectors = ram ? 3 : 4;
  const clamp = value => Math.max(0, Math.min(1, value));
  const motion = () => !root.SurvivorRC321.reducedMotion();
  const active = well => well.evolved && !well.fused;
  const rim = ["#d39876", "#c4a1de"];
  const backing = ["#79496b", "#655092"];
  const crest = ["#ffcfaa", "#edd0ff"];

  function circleClip(ctx, x, y, radius) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, tau);
    ctx.clip();
  }

  function boundary(ctx, radius, strength) {
    ctx.globalAlpha = strength;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#ddb0a5";
    ctx.beginPath();
    const edge = radius - 1;
    for (let i = 0; i < 12; i++) {
      const angle = i * tau / 12 - .023;
      const inside = edge - (i % 3 === 0 ? 12 : 6);
      ctx.moveTo(Math.cos(angle) * inside, Math.sin(angle) * inside);
      ctx.lineTo(Math.cos(angle) * edge, Math.sin(angle) * edge);
      ctx.arc(0, 0, edge, angle, angle + .046);
    }
    ctx.stroke();
  }

  function pressure(ctx, radius, phase, weight, heading, terminal) {
    // The lagged inner front stays separate and both fronts travel inwards.
    const reach = radius * (.94 - (.76 * phase));
    const width = (ram ? 12 : 9) - phase * 5;
    ctx.lineCap = "butt";
    for (let i = 0; i < sectors; i++) {
      const side = i % 2;
      const start = heading + i * step;
      const length = ram ? .88 : i % 2 === 0 ? .62 : .40;
      ctx.beginPath();
      ctx.arc(0, 0, reach, start - length / 2, start + length / 2);
      ctx.lineWidth = width;
      ctx.strokeStyle = backing[side];
      ctx.globalAlpha = weight * (terminal ? .52 : .36);
      ctx.stroke();
      ctx.lineWidth = terminal ? 3.1 : 2.4;
      ctx.strokeStyle = rim[side];
      ctx.globalAlpha = weight * (terminal ? .79 : .65);
      ctx.stroke();

      const front = reach - 5;
      ctx.beginPath();
      ctx.arc(0, 0, front, start - length * .31, start + length * .31);
      ctx.strokeStyle = crest[side];
      ctx.lineWidth = 1.3;
      ctx.globalAlpha = weight * .77;
      ctx.stroke();

      if (!terminal) {
        const next = front - 7;
        root.SurvivorArt.draw(ctx, "ev08_flow", Math.cos(start) * next, Math.sin(start) * next, {
          angle: start - Math.PI / 2, frame: side, alpha: weight * .94,
        });
      }
    }
  }

  function wellField(ctx, point, well) {
    const moving = motion();
    const age = well.max - well.t;
    const phase = clamp(1 - well.clock / .3);
    const last = clamp(1 - well.t / .32);
    const fade = clamp(.63 + age * 5);
    const facing = ram ? Math.PI / 6 : 0;
    const front = moving ? phase : .41;
    const delayed = moving ? (phase + .51) % 1 : .69;
    circleClip(ctx, point.x, point.y, well.radius);
    boundary(ctx, well.radius, .68 * fade);
    pressure(ctx, well.radius, front, fade * .94, facing, false);
    pressure(ctx, well.radius, delayed, fade * .55, facing + (ram ? .38 : .56), false);
    const frame = last > .62 ? 3 : !moving ? 1 : phase < .23 ? 2 : phase < .59 ? 1 : 0;
    root.SurvivorArt.draw(ctx, "ev08_core", 0, 0, {
      frame, angle: facing * .2, alpha: fade,
    });
    ctx.restore();
  }

  function fields(ctx, game, toScreen) {
    for (const well of game.wells || []) {
      if (active(well)) wellField(ctx, toScreen(well.x, well.y), well);
    }
    const marks = endings.get(game);
    if (!marks) return;
    const moving = motion();
    for (const end of marks) {
      const age = clamp((game.time - end.at) / .27);
      if (age === 1) continue;
      const point = toScreen(end.x, end.y);
      circleClip(ctx, point.x, point.y, end.radius);
      boundary(ctx, end.radius, (.58 - age * .50));
      if (moving) {
        pressure(ctx, end.radius, .36 + age * .64, 1 - age, ram ? Math.PI / 6 : 0, true);
      }
      root.SurvivorArt.draw(ctx, "ev08_seal", 0, 0, {
        frame: moving ? Math.floor(age * 5) : 1, alpha: 1 - age * .75,
      });
      ctx.restore();
    }
  }

  function centerMarks(ctx, game, toScreen) {
    const art = root.SurvivorArt;
    for (const well of game.wells || []) {
      if (!active(well)) continue;
      const point = toScreen(well.x, well.y);
      const frame = well.t < .24 ? 2 : well.clock > .248 ? 1 : 0;
      art.draw(ctx, "ev08_focus", point.x, point.y, { frame });
    }
    for (const end of endings.get(game) || []) {
      const age = clamp((game.time - end.at) / .27);
      if (age > .82) continue;
      const point = toScreen(end.x, end.y);
      art.draw(ctx, "ev08_focus", point.x, point.y, { frame: 2, alpha: 1 - age });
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
      while (marks[0] && game.time - marks[0].at >= .27) marks.shift();
      marks.push({ x: well.x, y: well.y, radius: well.radius, at: game.time });
    },
    hideCast(ring, burst) {
      legacyRings.add(ring);
      legacyBursts.add(burst);
    },
    markArc: arc => legacyArcs.add(arc),
    isArc: arc => legacyArcs.has(arc),
    isRing: ring => legacyRings.has(ring),
    isBurst: burst => legacyBursts.has(burst),
  };
})(globalThis);
