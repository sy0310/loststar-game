/* Paint Hunter Swarm from actual nodes, accepted launches and confirmed damage. */
(function (root) {
  "use strict";
  const launches = new WeakMap();
  const contacts = new WeakMap();
  const launchedShots = new WeakSet();
  const muzzleSeconds = .105;
  const lockSeconds = .17;
  const impactSeconds = .16;
  const art = () => root.SurvivorArt;
  const reduced = () => root.SurvivorRC321.reducedMotion();

  function equipped(game) {
    return game.evolved.drone === "hunterswarm" && !game.fused.thunderhive;
  }

  function isShot(shot) {
    return shot.kind === "drone" && (launchedShots.has(shot) || shot.evolvedAtLaunch === true);
  }

  function launch(game, shot, target, nodes) {
    launchedShots.add(shot);
    const index = nodes.findIndex(node => node.x === shot.x && node.y === shot.y);
    if (index < 0) return;
    let bank = launches.get(game);
    if (!bank) {
      bank = [];
      launches.set(game, bank);
    }
    bank[index] = {time: game.time, direction: Math.atan2(shot.vy, shot.vx), target};
  }

  function exhaust(ctx, point, angle, game, index, still, firing) {
    const drift = still ? 0 : (Math.floor(game.time * 23) + index) % 3;
    ctx.save();
    ctx.translate(Math.round(point.x), Math.round(point.y));
    ctx.rotate(angle);
    for (const side of [-1, 1]) {
      const x = side * 11;
      ctx.fillStyle = "#345d80";
      ctx.fillRect(x - 2, 22, 4, 5 + drift);
      ctx.fillStyle = "#64c0e0";
      ctx.fillRect(x - 1, 22, 2, 4 + drift);
      ctx.fillStyle = "#ceeff9";
      ctx.fillRect(x, 23, 1, 2);
      if (firing && !still) ctx.fillRect(x, 28 + drift, 1, 2);
    }
    ctx.restore();
  }

  function escort(ctx, game, point, node, index, still) {
    const event = launches.get(game)?.[index];
    const age = event ? game.time - event.time : Infinity;
    const patrol = node.heading - Math.PI / 2;
    const turn = event ? Math.atan2(Math.sin(patrol - event.direction), Math.cos(patrol - event.direction)) : 0;
    const fraction = Math.max(0, Math.min(1, (age - .135) / .215));
    const angle = (event ? event.direction + turn * fraction : patrol) + Math.PI / 2;
    const firing = age >= 0 && age < muzzleSeconds;
    const flash = firing ? Math.min(2, Math.floor(age / (muzzleSeconds / 3))) : 2;
    exhaust(ctx, point, angle, game, index, still, firing);
    art().draw(ctx, "ev02_hunter", point.x, point.y, {
      angle, frame: still || age >= .185 ? 0 : flash === 0 ? 2 : 1,
    });
    if (firing) art().draw(ctx, "ev02_flash", point.x, point.y, {
      angle, frame: still ? 1 : flash, alpha: still ? .55 : 1,
    });
  }

  function bolt(ctx, point, heading, shot) {
    const still = reduced();
    const fresh = shot.t > 3.02;
    ctx.save();
    ctx.translate(Math.round(point.x), Math.round(point.y));
    ctx.rotate(heading);
    ctx.fillStyle = "#bf704d";
    ctx.fillRect(-10, -2, 14, 4);
    ctx.fillStyle = "#ffbf72";
    ctx.fillRect(-7, -1, 13, 2);
    ctx.fillStyle = "#fff4d7";
    ctx.fillRect(-1, -1, 6, 2);
    if (!still) {
      ctx.fillStyle = "#d78953";
      ctx.fillRect(-15, 0, 4, 1);
      if (fresh) ctx.fillRect(-19, 0, 2, 1);
    }
    ctx.restore();
  }

  function contact(game, shot, enemy) {
    let records = contacts.get(game);
    if (!records) {
      records = [];
      contacts.set(game, records);
    }
    if (records.length >= 24) records.shift();
    records.push({
      x: enemy.x, y: enemy.y, time: game.time, direction: Math.atan2(shot.vy, shot.vx),
    });
  }

  function targetLocks(ctx, game, project) {
    const seen = new Set();
    for (const event of launches.get(game) || []) {
      if (!event || event.target.hp <= 0 || seen.has(event.target)) continue;
      const age = game.time - event.time;
      if (age < 0 || age >= lockSeconds) continue;
      seen.add(event.target);
      const point = project(event.target.x, event.target.y);
      const frame = age < .045 ? 0 : age < .115 ? 1 : 2;
      art().draw(ctx, "ev02_lock", point.x, point.y, {
        frame, alpha: frame === 2 ? .68 * (lockSeconds - age) / .055 : .9,
      });
    }
  }

  function hits(ctx, game, project) {
    const still = reduced();
    if (!still) targetLocks(ctx, game, project);
    for (const mark of contacts.get(game) || []) {
      const progress = (game.time - mark.time) / impactSeconds;
      if (progress < 0 || progress >= 1) continue;
      const point = project(mark.x, mark.y);
      art().draw(ctx, "ev02_impact", point.x, point.y, {
        angle: mark.direction, frame: still ? 0 : Math.floor(progress * 4),
        alpha: (1 - progress) * (still ? .55 : 1),
      });
    }
  }

  root.SurvivorEV02 = {equipped, isShot, launch, escort, bolt, contact, hits};
})(globalThis);
