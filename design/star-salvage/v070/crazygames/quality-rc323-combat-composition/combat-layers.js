  function drawOrigin(ctx,start,alpha,angle) {
    art().draw(ctx,"rc321_spark",start.x,start.y,{scale:.69,alpha,angle});
  }

  function drawCombatLayers(ctx,game,project,drawShip) {
    const combined=cannonEquipped(game) && arcEquipped(game) && game.active.drone &&
      !game.evolved.drone && !game.fused.thunderhive;
    if (!combined || !game.arcs.some(bolt=>links.get(bolt)?.first)) {
      drawShip();
      for (const bolt of game.arcs) drawArc(ctx,game,bolt,project);
      return;
    }

    // Alpha in the original hull naturally masks a crossing discharge.
    // Keep the electrode spark visible at its original position over the hull.
    const foregroundOrigins=[];
    for (const bolt of game.arcs) {
      if (links.get(bolt)?.first) drawArc(ctx,game,bolt,project,foregroundOrigins);
    }
    drawShip();
    for (const bolt of game.arcs) {
      if (!links.get(bolt)?.first) drawArc(ctx,game,bolt,project);
    }
    for (const origin of foregroundOrigins) drawOrigin(ctx,...origin);
  }
