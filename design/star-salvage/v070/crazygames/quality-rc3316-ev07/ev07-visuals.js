/* EV07 keeps all presentation state private. Simulation owns shots, nodes, and hits. */
(function (root) {
  "use strict";
  const crown = root.SurvivorBuild.ev07Presentation === "refracting-crown";
  const releaseArcs = new WeakSet();
  const redirectRings = new WeakSet();
  const paths = new WeakMap();
  const gameMarks = new WeakMap();
  const limits = { launch: .144, hit: .204, turn: .232 };
  const isCrystal = shot => shot.source === "kaleidoscope";
  const reduced = () => root.SurvivorRC321.reducedMotion();
  const headingOf = shot => Math.atan2(shot.vy, shot.vx);

  function mark(game, kind, shot, heading) {
    let marks = gameMarks.get(game);
    if (!marks) {
      marks = [];
      gameMarks.set(game, marks);
    }
    marks.push({ kind, x: shot.x, y: shot.y, heading, time: game.time });
    if (marks.length > 120) marks.shift();
  }

  function launched(game, shot, heading) {
    if (isCrystal(shot)) mark(game, "launch", shot, heading);
  }

  function sample(game, shot, previousX, previousY) {
    if (!isCrystal(shot) || reduced()) return;
    let path = paths.get(shot);
    if (!path) {
      path = [];
      paths.set(shot, path);
    }
    const preceding = path.at(-1);
    if (preceding && Math.hypot(preceding.x - previousX, preceding.y - previousY) < 6) return;
    path.push({ x: previousX, y: previousY, heading: headingOf(shot), time: game.time });
    if (path.length > 4) path.shift();
  }

  function node(ctx, point, heading, energized, time) {
    const frame = energized ? reduced() ? 1 : 1 + Math.floor(time * 18) % 2 : 0;
    root.SurvivorArt.draw(ctx, "ev07_node", point.x, point.y, {
      angle: heading + Math.PI / 2, frame,
    });
  }

  function crystal(ctx, game, shot, point, heading, toScreen) {
    const art = root.SurvivorArt;
    const still = reduced();
    const path = still ? [] : paths.get(shot) || [];
    for (let i = Math.max(0, path.length - (crown ? 3 : 2)); i < path.length; i++) {
      const item = path[i];
      const age = game.time - item.time;
      const traveled = Math.hypot(shot.x - item.x, shot.y - item.y);
      if (age > .10 || traveled < 8 || traveled > 45) continue;
      const previous = toScreen(item.x, item.y);
      art.draw(ctx, "ev07_shard", previous.x, previous.y, {
        angle: item.heading + Math.PI / 2, frame: i % 2, alpha: .90 - age * 5,
      });
    }
    art.draw(ctx, "ev07_crystal", point.x, point.y, {
      angle: heading + Math.PI / 2, frame: still ? 0 : Math.floor(game.time * 20) % 2,
    });
  }

  function drawMarks(ctx, game, toScreen) {
    const marks = gameMarks.get(game);
    if (!marks) return;
    const still = reduced();
    for (const item of marks) {
      const age = (game.time - item.time) / limits[item.kind];
      if (age >= 1 || age < 0 || (still && item.kind === "launch")) continue;
      const point = toScreen(item.x, item.y);
      root.SurvivorArt.draw(ctx, "ev07_" + item.kind, point.x, point.y, {
        angle: item.heading + Math.PI / 2, frame: still ? 1 : Math.floor(age * 4),
        alpha: Math.min(1, 1.25 - age),
      });
    }
  }

  root.SurvivorEV07 = {
    equipped: game => game.evolved.prism === "kaleidoscope" && !game.fused.eventhorizon,
    isCrystal, launched, sample, node, crystal, drawMarks,
    hit: (game, shot) => mark(game, "hit", shot, headingOf(shot)),
    turn(game, shot, ring) {
      if (ring) redirectRings.add(ring);
      mark(game, "turn", shot, headingOf(shot));
    },
    markReleaseArc: arc => releaseArcs.add(arc),
    isLegacyArc: arc => releaseArcs.has(arc),
    isLegacyRing: ring => redirectRings.has(ring),
  };
})(globalThis);
