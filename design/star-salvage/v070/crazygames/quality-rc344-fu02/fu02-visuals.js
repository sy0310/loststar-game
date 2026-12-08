/* Blastwheel art follows the engine's orbit and accepted blade contacts. */
(function (root) {
  "use strict";
  const rings = new WeakSet();
  const bursts = new WeakMap();
  const recent = new WeakMap();
  const reduced = () => root.SurvivorRC321.reducedMotion();
  const art = () => root.SurvivorArt;
  const fronts = [[0, "#f7854e", 1], [5, "#ffcf7a", .76]];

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
        frame: reduced() ? 0 : age < .052 ? 2 : age < .12 ? 1 : 0,
      });
  }

  function drawImpact(ctx, effect, point) {
    const hit = bursts.get(effect);
    if (!hit) return false;
    const age = effect.max - effect.t;
    const quiet = reduced();
    if (quiet) {
      if (age < .124) art().draw(ctx, "fu02_ignition", point.x, point.y,
        {angle: hit.heading, frame: 0, alpha: .54, scale: .72});
      return true;
    }
    if (age < .083) {
      const frame = age < .035 ? 0 : age < .061 ? 1 : 2;
      art().draw(ctx, "fu02_cut", point.x, point.y,
        {angle: hit.heading, frame, alpha: [.96, .8, .43][frame]});
    }
    if (age >= .029 && age < .2) {
      const elapsed = (age - .029) / .171;
      const frame = Math.min(4, Math.floor(elapsed * 5));
      art().draw(ctx, "fu02_ignition", point.x, point.y, {
        angle: hit.heading, frame, alpha: frame < 2 ? 1 : .93 - elapsed * .59,
      });
    }
    if (age >= .054 && age < .208) {
      const progress = (age - .054) / .154;
      const radius = hit.radius * (.31 + .66 * progress);
      const fade = (1 - progress) * (.64 + progress * .16);
      ctx.save();
      // Paired fronts break apart as they move outward from the same blast center.
      for (const [offset, tint, strength] of fronts) {
        const reach = Math.max(1, radius - offset);
        ctx.strokeStyle = tint;
        ctx.lineWidth = offset === 0 && progress < .35 ? 2 : 1;
        ctx.globalAlpha = fade * strength;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const axis = hit.heading + i * Math.PI * 2 / 3 + .21 + progress * .12;
          const start = axis + offset * .028;
          const sweep = (i === 0 ? .76 : .51) - progress * .17;
          ctx.moveTo(point.x + reach * Math.cos(start), point.y + reach * Math.sin(start));
          ctx.arc(point.x, point.y, reach, start, start + sweep);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    return true;
  }

  root.SurvivorFU02 = {impact, blade, drawImpact, isRing: ring => rings.has(ring)};
})(globalThis);
