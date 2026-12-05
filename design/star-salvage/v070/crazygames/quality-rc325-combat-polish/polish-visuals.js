/* The two remaining weapon reviews use render-only memory and the existing hit events. */
(function (root) {
  "use strict";
  const batch = root.SurvivorRC324;
  const motion = () => root.SurvivorRC321.reducedMotion();
  const sprites = () => root.SurvivorArt;
  const bladeContacts = new WeakMap();
  const shields = new WeakMap();
  const shieldRings = new WeakSet();
  const since = (game, time) => time === undefined ? Infinity : game.time - time;

  function bladeHit(game, index, x, y, angle) {
    let contacts = bladeContacts.get(game);
    if (!contacts) {
      contacts = [];
      bladeContacts.set(game, contacts);
    }
    contacts[index] = {x, y, angle, time: game.time};
  }

  function drawBlade(ctx, game, player, radius, index, heading) {
    const still = motion();
    const hit = bladeContacts.get(game)?.[index];
    const elapsed = since(game, hit?.time);
    const x = player.x + Math.cos(heading) * radius;
    const y = player.y + Math.sin(heading) * radius;
    const art = sprites();
    if (!still) {
      const trailing = heading - .104;
      art.draw(ctx, "rc325_blade", player.x + Math.cos(trailing) * radius,
        player.y + Math.sin(trailing) * radius, { angle: trailing, frame: 2, alpha: .18 });
    }
    art.draw(ctx, "rc325_blade", x, y, { angle: heading, frame: elapsed < .088 ? 1 : 0 });
    if (!still && elapsed < .15) {
      const hitX = player.x + hit.x - game.p.x;
      const hitY = player.y + hit.y - game.p.y;
      art.draw(ctx, "rc325_shear", hitX, hitY, {
        angle: hit.angle, frame: art.frameAt("rc325_shear", elapsed * 1000),
        alpha: Math.min(1, (.15 - elapsed) * 11),
      });
    }
  }

  function shieldEvent(game, event) {
    if (!batch.baseShield(game)) return;
    let timeline = shields.get(game);
    if (!timeline) {
      timeline = {};
      shields.set(game, timeline);
    }
    timeline[event] = game.time;
  }

  function drawShield(ctx, game, screen, alpha) {
    const still = motion();
    const data = shields.get(game);
    const stable = game.p.shield > 0;
    const age = since(game, data?.loss);
    const restored = since(game, data?.ready);
    const art = sprites();
    const broken = !stable && !still && age < .162;
    const charging = !stable && !still && game.p.shieldCooldown > 0 && game.p.shieldCooldown <= .174;
    const pulse = stable && !still && restored < .12;
    const emitterFrame = broken || pulse ? 3 : stable ? 2 : charging ? 1 : 0;
    const moduleX = screen.x - 15 * Math.sin(game.facing);
    const moduleY = screen.y + 15 * Math.cos(game.facing);

    art.draw(ctx, "rc325_shield", moduleX, moduleY, {angle: game.facing, alpha, frame: emitterFrame});
    if (stable || broken || charging) {
      const frame = broken ? (age < .048 ? 1 : age < .098 ? 2 : 3)
        : charging ? 4 + Math.min(2, Math.floor((.174 - game.p.shieldCooldown) / .058)) : 0;
      const opacity = pulse ? 1 : broken ? 1 - age * 2.6 : charging ? .56 + (.174 - game.p.shieldCooldown)*2.15 : .84;
      art.draw(ctx, "rc325_field", screen.x, screen.y, {frame, alpha: opacity});
    }
  }

  function markShieldRing(game, ring) {
    if (batch.baseShield(game)) shieldRings.add(ring);
  }

  Object.assign(batch, {bladeHit, drawBlade, shieldEvent, drawShield, markShieldRing,
    isLocalShieldRing: ring => shieldRings.has(ring)});
})(globalThis);
