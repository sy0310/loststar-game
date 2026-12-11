/* Blastwheel art follows the engine's orbit and accepted blade contacts. */
(function (root) {
  "use strict";
  const heavy = root.SurvivorBuild.fu02Presentation === "breach-cleaver";
  const rings = new WeakSet();
  const bursts = new WeakMap();
  const recent = new WeakMap();
  const reduced = () => root.SurvivorRC321.reducedMotion();
  const art = () => root.SurvivorArt;

  function impact(game, ring, burst, index, heading) {
    rings.add(ring);
    bursts.set(burst, {heading, radius: ring.to});
    let blades = recent.get(game);
    if (!blades) {
      blades = [];
      recent.set(game, blades);
    }
    blades[index] = game.time;
  }

  function blade(ctx, game, point, radius, index, heading) {
    const age = game.time - (recent.get(game)?.[index] ?? -Infinity);
    art().draw(ctx, "fu02_blade", point.x + Math.cos(heading) * radius,
      point.y + Math.sin(heading) * radius, {
        angle: heading,
        frame: reduced() ? 0 : age < .045 ? 2 : age < .105 ? 1 : 0,
      });
  }

  function drawImpact(ctx, effect, point) {
    const hit = bursts.get(effect);
    if (!hit) return false;
    const age = effect.max - effect.t;
    const quiet = reduced();
    if (quiet) {
      if (age < .124) art().draw(ctx, "fu02_ignition", point.x, point.y,
        {angle: hit.heading, frame: 1, alpha: .62, scale: .72});
      return true;
    }
    if (age < .082) art().draw(ctx, "fu02_cut", point.x, point.y,
      {angle: hit.heading, frame: age < .041 ? 0 : 1, alpha: age < .041 ? .88 : .52});
    if (age >= .025 && age < .169) {
      const elapsed = (age - .025) / .144;
      art().draw(ctx, "fu02_ignition", point.x, point.y, {
        angle: hit.heading, frame: Math.min(3, Math.floor(elapsed * 4)), alpha: .92 - elapsed * .57,
      });
    }
    if (age >= .05 && age < .202) {
      const progress = (age - .05) / .152;
      // Three local pressure fronts, confined to the actual blast radius.
      const radius = hit.radius * (.29 + .71 * progress);
      const spread = heavy ? .52 : .72;
      ctx.save();
      ctx.strokeStyle = heavy ? "#f28749" : "#f7bf70";
      ctx.lineWidth = progress < .31 ? 2 : 1;
      ctx.globalAlpha = (heavy ? .51 : .44) * (1 - progress);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const axis = hit.heading + i * Math.PI * 2 / 3 + (heavy ? .22 : -.13);
        ctx.moveTo(point.x + radius * Math.cos(axis), point.y + radius * Math.sin(axis));
        ctx.arc(point.x, point.y, radius, axis, axis + spread);
      }
      ctx.stroke();
      ctx.restore();
    }
    return true;
  }

  root.SurvivorFU02 = {impact, blade, drawImpact, isRing: ring => rings.has(ring)};
})(globalThis);
