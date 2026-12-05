  const gravityVortex = root.SurvivorBuild.gravityVisual === "vortex";
  const gravityCopper = {body:"#b1644c",rim:"#ffd099",glint:"#ffe6b8"};
  const gravityLilac = {body:"#7858a1",rim:"#e2b4fa",glint:"#f5d8ff"};

  function gravityPressureWave(ctx, size, phase, angle, alpha) {
    const radius = size * (.87 - .66 * phase);
    const strength = (.18 + .82 * Math.sin(phase * Math.PI)) * alpha;
    for (let sector = 0; sector < 4; sector++) {
      const start = angle + sector * tau / 4;
      const color = sector % 2 === 0 ? gravityCopper : gravityLilac;
      ctx.beginPath();
      ctx.arc(0, 0, radius, start, start + .88);
      ctx.lineWidth = 13 - phase * 5;
      ctx.globalAlpha = strength * .39;
      ctx.strokeStyle = color.body;
      ctx.stroke();
      ctx.lineWidth = 4.5 - phase * 1.5;
      ctx.globalAlpha = strength * .91;
      ctx.strokeStyle = color.rim;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3, radius - 5), start + .12, start + .64);
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = strength * .77;
      ctx.strokeStyle = color.glint;
      ctx.stroke();
    }
  }

  function gravityVortexArms(ctx, size, age, phase, fade, still) {
    const spin = still ? .25 : age * .92;
    for (let arm = 0; arm < 3; arm++) {
      const color = arm === 1 ? gravityLilac : gravityCopper;
      const heading = spin + arm * tau / 3;
      ctx.beginPath();
      for (let segment = 0; segment <= 15; segment++) {
        const depth = segment / 15;
        const radius = size * (.9 - .73 * depth);
        const angle = heading - 2.2 * depth ** 1.37;
        const x = Math.round(Math.cos(angle) * radius);
        const y = Math.round(Math.sin(angle) * radius);
        if (segment) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      const brightness = .68 + .22 * Math.sin(phase * Math.PI);
      ctx.lineWidth = 16;
      ctx.globalAlpha = fade * brightness * .43;
      ctx.strokeStyle = color.body;
      ctx.stroke();
      ctx.lineWidth = 5.4;
      ctx.globalAlpha = fade * brightness * .7;
      ctx.strokeStyle = color.rim;
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = fade * brightness * .59;
      ctx.strokeStyle = color.glint;
      ctx.stroke();

      for (let mote = 0; mote < 4; mote++) {
        const depth = (phase + mote / 4 + arm * .13) % 1;
        const radius = size * (.9 - .73 * depth);
        const angle = heading - 2.2 * depth ** 1.37 + (mote % 2 ? .04 : -.04);
        const x = Math.round(Math.cos(angle) * radius);
        const y = Math.round(Math.sin(angle) * radius);
        ctx.globalAlpha = fade * (.46 + .48 * Math.sin(depth * Math.PI));
        ctx.fillStyle = color.glint;
        ctx.fillRect(x - 2, y - 1, 4, 3);
        ctx.globalAlpha *= .71;
        ctx.fillStyle = color.rim;
        ctx.fillRect(x + 3, y + 1, 2, 2);
      }
    }
  }

  function gravity(ctx, point, well) {
    const age = well.max - well.t;
    const beat = Math.min(1, Math.max(0, 1 - well.clock / .3));
    const fade = Math.min(1, .55 + age * 9, well.t * 7);
    const still = reduced();
    const phase = still ? .46 : beat;
    const boundary = well.radius - 1;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.beginPath();
    ctx.arc(0, 0, well.radius, 0, tau);
    ctx.clip();

    // The sparse perimeter markers use the real radius and stay still as the field moves.
    ctx.strokeStyle = "#dcaca8";
    ctx.lineWidth = 1.65;
    ctx.globalAlpha = .69 * fade;
    ctx.beginPath();
    for (let sector = 0; sector < 8; sector++) {
      const start = sector * tau / 8 - .067;
      ctx.moveTo(Math.cos(start) * (boundary - 6), Math.sin(start) * (boundary - 6));
      ctx.lineTo(Math.cos(start) * boundary, Math.sin(start) * boundary);
      ctx.arc(0, 0, boundary, start, start + .134);
    }
    ctx.stroke();

    if (gravityVortex) {
      gravityVortexArms(ctx, boundary, age, phase, fade, still);
    } else {
      const roll = still ? .14 : age * .26;
      gravityPressureWave(ctx, boundary, (phase + .47) % 1, roll + .52, fade * .71);
      gravityPressureWave(ctx, boundary, phase, roll, fade);
    }

    // Short anchor response follows the current pulse clock.
    ctx.beginPath();
    const response = still ? .34 : Math.max(0, 1 - beat * 3.2);
    const radius = boundary * (.19 + .09 * (1 - response));
    for (let sector = 0; sector < 3; sector++) {
      const start = sector * tau / 3 + .24;
      ctx.moveTo(Math.cos(start) * radius, Math.sin(start) * radius);
      ctx.arc(0, 0, radius, start, start + 1.04);
    }
    ctx.lineWidth = 4;
    ctx.globalAlpha = fade * response * .68;
    ctx.strokeStyle = "#f2c595";
    ctx.stroke();
    ctx.restore();

    art().draw(ctx, "rc328_gravity", point.x, point.y, {
      angle:still?0:age*.42,frame:still?0:beat<.19?2:beat<.43?1:beat<.72?3:0,
      alpha:.96*fade,
    });
  }
