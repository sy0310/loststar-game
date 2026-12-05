/* Renderer-only alternatives for the approved base blade sprite. */
(function (root) {
  "use strict";
  const batch = root.SurvivorRC324;
  const poseStudy = root.SurvivorBuild.bladeMotion === "pose";
  const contacts = new WeakMap();
  const markLifetime = poseStudy ? .15 : .19;

  function bladeHit(game, index, x, y, angle) {
    let byBlade = contacts.get(game);
    if (!byBlade) {
      byBlade = [];
      contacts.set(game, byBlade);
    }
    const hit = { x, y, angle, time:game.time };
    const previous = byBlade[index] || [];
    // Real contacts can happen on the same update. Keep distinct marks with a small fixed cap.
    byBlade[index] = poseStudy ? [hit] : [...previous.slice(-2), hit];
  }

  function orbitTrace(ctx, player, radius, heading) {
    ctx.save();
    for (let dot = 0; dot < 4; dot++) {
      const angle = heading - .055 - dot*.026;
      const x = Math.round(player.x + Math.cos(angle)*radius);
      const y = Math.round(player.y + Math.sin(angle)*radius);
      ctx.globalAlpha = .46 - dot*.09;
      ctx.fillStyle = dot < 2 ? "#71dbe9" : "#ae89e7";
      ctx.fillRect(x, y, dot === 0 ? 2 : 1, dot === 0 ? 2 : 1);
    }
    ctx.restore();
  }

  function contact(ctx, art, player, game, hit, elapsed) {
    const x = player.x + hit.x - game.p.x;
    const y = player.y + hit.y - game.p.y;
    // Match baseline timing in A. B opens tangentially at the contact then lets its pieces separate.
    const time = poseStudy ? elapsed : elapsed*.15/markLifetime;
    const angle = poseStudy ? hit.angle : hit.angle + Math.PI/2;
    art.draw(ctx, "rc325_shear", x, y, {
      angle, frame:art.frameAt("rc325_shear", time*1000),
      alpha:Math.min(1, (markLifetime-elapsed)*(poseStudy ? 11 : 12)),
      ...(poseStudy ? {} : {scale:.96}),
    });
    if (poseStudy || elapsed >= .135) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (.135-elapsed)*11);
    const tangent = hit.angle + Math.PI/2;
    const reach = 4 + elapsed*52;
    for (const sign of [-1,1]) {
      const dx = sign * Math.cos(tangent) * reach;
      const dy = sign * Math.sin(tangent) * reach;
      ctx.fillStyle = "#8defff";
      ctx.fillRect(Math.round(x+dx),Math.round(y+dy),2,2);
      ctx.fillStyle = "#c786fc";
      ctx.fillRect(Math.round(x+dx*.65+Math.cos(hit.angle)*4),
        Math.round(y+dy*.65+Math.sin(hit.angle)*4),1,1);
    }
    ctx.restore();
  }

  function drawBlade(ctx, game, player, radius, index, heading) {
    const reduced = root.SurvivorRC321.reducedMotion();
    const art = root.SurvivorArt;
    const hits = contacts.get(game)?.[index] || [];
    const lastHit = hits[hits.length-1];
    const hitAge = lastHit ? game.time-lastHit.time : Infinity;
    const x = player.x + Math.cos(heading) * radius;
    const y = player.y + Math.sin(heading) * radius;
    if (!reduced) {
      if (poseStudy) orbitTrace(ctx, player, radius, heading);
      else {
        const trailing = heading - .104;
        art.draw(ctx, "rc325_blade", player.x + Math.cos(trailing)*radius,
          player.y + Math.sin(trailing)*radius, {angle:trailing, frame:2, alpha:.18});
      }
    }
    // The extra phase is only the rendered sprite about its own anchor. Its center follows heading.
    const angle = poseStudy && !reduced ? heading + game.time*4.2 : heading;
    art.draw(ctx, "rc325_blade", x, y, {angle, frame:hitAge < .088 ? 1 : 0});
    if (!reduced) for (const hit of hits) {
      const elapsed = game.time-hit.time;
      if (elapsed >= 0 && elapsed < markLifetime) contact(ctx, art, player, game, hit, elapsed);
    }
  }

  Object.assign(batch, {drawBlade, bladeHit});
})(globalThis);
