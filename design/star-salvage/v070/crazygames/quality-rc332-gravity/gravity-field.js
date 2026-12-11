  function gravity(ctx, point, well) {
    const age = well.max - well.t;
    const beat = Math.min(1, Math.max(0, 1 - well.clock / .3));
    const fade = Math.min(1, .55 + age * 9, well.t * 7);
    const still = reduced();
    const boundary = well.radius - 1;
    ctx.save();
    ctx.translate(point.x, point.y);

    // Fixed ticks sit just inside the actual pull radius while the inner field moves.
    ctx.strokeStyle = "#c29cab";
    ctx.lineWidth = 1;
    ctx.globalAlpha = .72 * fade;
    ctx.beginPath();
    for (let sector = 0; sector < 8; sector++) {
      const angle = sector * tau / 8;
      const leading = angle - .075;
      ctx.moveTo(Math.cos(leading) * (boundary - 5), Math.sin(leading) * (boundary - 5));
      ctx.lineTo(Math.cos(leading) * boundary, Math.sin(leading) * boundary);
      ctx.arc(0, 0, boundary, leading, angle + .075);
    }
    ctx.stroke();

    // Concave folds move radially inward within each well's existing damage beat.
    const phase = still ? .48 : beat;
    const strength = (.22 + .75 * Math.sin(phase * Math.PI)) * fade;
    const radius = boundary * (.83 - .66 * phase);
    const spread = boundary * (.137 - .06 * phase);
    for (let sector = 0; sector < 6; sector++) {
      const heading = sector * tau / 6 + (still ? 0 : age * .32 + phase * .27);
      const bronze = sector % 2 === 0;
      ctx.save();
      ctx.rotate(heading);
      ctx.beginPath();
      ctx.moveTo(radius + 4, -spread);
      ctx.quadraticCurveTo(radius - 7, -spread * .67, radius - 7, -spread * .11);
      ctx.quadraticCurveTo(radius - 7, spread * .5, radius + 1, spread);
      ctx.lineWidth = 3;
      ctx.globalAlpha = strength * .66;
      ctx.strokeStyle = bronze ? "#733f3d" : "#524169";
      ctx.stroke();
      ctx.lineWidth = 1.3;
      ctx.globalAlpha = strength;
      ctx.strokeStyle = bronze ? "#e9ae77" : "#c7a4e0";
      ctx.stroke();
      ctx.fillStyle = bronze ? "#f4d7a9" : "#e2c9ed";
      ctx.fillRect(Math.round(radius - 8), Math.round(-spread * .11), 3, 2);
      ctx.globalAlpha = strength * .56;
      ctx.fillRect(Math.round(radius + 8), Math.round(-spread * .44), 2, 1);
      ctx.restore();
    }
    ctx.restore();

    art().draw(ctx, "rc328_gravity", point.x, point.y, {
      angle:still?0:age*.42,frame:still?0:beat<.19?2:beat<.43?1:beat<.72?3:0,
      alpha:.96*fade,
    });
  }
