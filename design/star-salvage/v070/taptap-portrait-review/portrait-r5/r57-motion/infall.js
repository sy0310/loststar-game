  // Time comes exclusively from the live well. Pause, resume and slow time stay in sync.
  function infall(ctx, point, well) {
    const age = well.max - well.t;
    const fade = Math.min(1, age * 9, well.t * 6);
    const count = well.fused ? 18 : well.evolved ? 15 : 10;
    const span = well.radius - 5;
    const inner = Math.min(19, span * .16);
    const tint = well.fused ? "#ff9fc8" : well.evolved ? "#ffa970" : "#c3a1ff";
    ctx.save();
    ctx.translate(point.x, point.y);
    // Keep the pink fusion aperture visible even when its outer vanes are off screen.
    if (well.fused) {
      for (let wave = 0; wave < 2; wave++) {
        const phase = (age / 1.08 + wave * .5) % 1;
        const radius = 20 + (span - 20) * (1 - phase);
        ctx.strokeStyle = tint;
        ctx.globalAlpha = fade * .74 * Math.sin(Math.PI * phase);
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const heading = i * Math.PI / 3 + age * .55 + wave * .3;
          ctx.moveTo(Math.cos(heading)*radius, Math.sin(heading)*radius);
          ctx.arc(0, 0, radius, heading, heading + .32);
        }
        ctx.stroke();
      }
    }
    // A bright leading pixel and a curved, progressively dimmer tail. The same
    // parcel travels from the rim to the aperture without a damage-clock reset.
    for (let i = 0; i < count; i++) {
      const p = (age / (.86 + .07 * (i % 4)) + i * .618034) % 1;
      const strength = fade * Math.min(1, p * 7, (1 - p) * 9);
      const base = i * 2.39996 + age * .23;
      for (let k = 6; k >= 0; k--) {
        const u = p - k * .023;
        if (u < 0) continue;
        const radius = inner + (span - inner) * (1 - .55*u - .45*u*u);
        const angle = base + (.54 + .84*u)*u;
        const size = k === 0 ? 4 : k < 4 ? 3 : 2;
        const x = Math.round(Math.cos(angle) * radius), y = Math.round(Math.sin(angle) * radius);
        ctx.fillStyle = k ? tint : i%2 ? "#fff0cf" : "#f6e8ff";
        ctx.globalAlpha = strength * (1 - k/7);
        ctx.fillRect(x - (size>>1), y - (size>>1), size, size);
      }
    }
    ctx.restore();
  }
