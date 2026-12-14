(function (root) {
  "use strict";
  // RC3.6.3: the opening needs only the first star zone, the ship, enemies and
  // weapons. Later zones and the boss hulls finish loading in the background
  // while the first minutes play, so the start button is no longer held by them.
  const catalog = root.SurvivorArtCatalog;
  const images = new Map();
  const flashes = new Map();
  const LATER = id =>
    /^r2_scene_(salvage|station|gravity|storm)_/.test(id) ||
    /^r[26]_boss_/.test(id) ||
    (catalog[id].kind === "background" && catalog[id].src.includes("/a01/"));
  // Earliest need first: first boss and the zone that starts at 3:00.
  const PRIORITY = [/^r2_boss_guardian_a_/, /^r6_boss_rail/, /^r2_scene_salvage_/, /^r2_scene_station_/,
    /^r2_boss_weaver_/, /^r6_boss_spool/, /^r2_scene_gravity_/, /^r2_boss_ark_/, /^r6_boss_bay/,
    /^r2_scene_storm_/, /^r2_boss_judicator_/, /^r6_boss_gun/, /^r2_boss_guardian_b_/];
  const rank = id => {
    const index = PRIORITY.findIndex(pattern => pattern.test(id));
    return index < 0 ? PRIORITY.length : index;
  };
  // The far star fields were drawn very dark (average luminance about 10 of 255).
  // They are lifted once at load, so drawing cost per frame stays the same.
  const FAR_LIFT = { gain: 0.6, floor: "rgba(26, 34, 58, 1)", floorAlpha: 0.45 };

  function lifted(image) {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = FAR_LIFT.gain;
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = FAR_LIFT.floorAlpha;
    ctx.fillStyle = FAR_LIFT.floor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Keep the original transparency.
    ctx.globalCompositeOperation = "destination-in";
    ctx.globalAlpha = 1;
    ctx.drawImage(image, 0, 0);
    return canvas;
  }

  async function loadOne(id) {
    const entry = catalog[id];
    const image = new Image();
    image.src = entry.src;
    await image.decode();
    if (
      image.naturalWidth !== entry.nativeSize[0] * 2 ||
      image.naturalHeight !== entry.nativeSize[1] * 2
    ) {
      throw Error("素材尺寸不符 " + id);
    }
    images.set(id, /^r2_scene_\w+_far$/.test(id) ? lifted(image) : image);
    if (entry.kind === "actor") {
      const white = document.createElement("canvas");
      white.width = image.width;
      white.height = image.height;
      const ctx = white.getContext("2d");
      ctx.drawImage(image, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = "#fff5df";
      ctx.fillRect(0, 0, white.width, white.height);
      flashes.set(id, white);
    }
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function loadWithRetry(id, tries) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await loadOne(id);
      } catch (error) {
        if (attempt >= tries) throw error;
        await wait(1500 * attempt);
      }
    }
  }

  let later = null;
  function loadLater() {
    if (later) return later;
    const ids = Object.keys(catalog).filter(id => LATER(id) && !images.has(id))
      .sort((a, b) => rank(a) - rank(b));
    later = (async () => {
      // Three at a time, so the first boss and the next zone arrive first.
      const queue = [...ids];
      const failures = [];
      await Promise.all([0, 1, 2].map(async () => {
        while (queue.length) {
          const id = queue.shift();
          try {
            await loadWithRetry(id, 4);
          } catch (error) {
            failures.push(id);
          }
        }
      }));
      if (failures.length) {
        later = null;
        throw Error("素材没加载完整，点重新加载再试一次");
      }
    })();
    return later;
  }

  async function load() {
    await Promise.all(Object.keys(catalog).filter(id => !LATER(id)).map(loadOne));
    const keepTrying = rounds => loadLater().catch(error => {
      console.warn("Lostship background art", error);
      if (rounds > 0) setTimeout(() => keepTrying(rounds - 1), 10000);
    });
    keepTrying(6);
  }

  function frameAt(id, elapsedMs, loop = false) {
    const frames = catalog[id]?.frames || [];
    const duration =
      catalog[id]?.durationMs ||
      frames.reduce((sum, frame) => sum + (frame.durationMs || 65), 0);
    let remaining = loop && duration ? elapsedMs % duration : elapsedMs;
    for (let index = 0; index < frames.length; index++) {
      remaining -= frames[index].durationMs || 65;
      if (remaining < 0) return index;
    }
    return Math.max(0, frames.length - 1);
  }
  function draw(ctx, id, x, y, options = {}) {
    const entry = catalog[id],
      image = images.get(id);
    if (!entry || !image) return;
    const frameIndex = options.frame ?? 0;
    const frame = entry.frames[frameIndex % entry.frames.length];
    const scale = options.scale ?? entry.drawScale ?? 2;
    const anchor = options.anchor ?? frame.anchor;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (options.angle) ctx.rotate(options.angle);
    if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
    const args = [
      frame.x * 2,
      frame.y * 2,
      frame.width * 2,
      frame.height * 2,
      -anchor[0] * scale,
      -anchor[1] * scale,
      frame.width * scale,
      frame.height * scale,
    ];
    ctx.drawImage(image, ...args);
    if (options.flash && flashes.has(id)) {
      ctx.globalAlpha = options.flashAlpha ?? 0.8;
      ctx.drawImage(flashes.get(id), ...args);
    }
    ctx.restore();
  }

  function icon(id, size = 32) {
    const entry = catalog[id] || catalog.armor;
    return (
      '<img src="' +
      entry.src +
      '" width="' +
      size +
      '" height="' +
      size +
      '" alt="" aria-hidden="true">'
    );
  }

  root.SurvivorArt = {
    load,
    // Resolves once every catalog image is decoded; used before resuming a saved run.
    loadAll: async () => {
      await loadLater();
    },
    draw,
    icon,
    frameAt,
    catalog,
    loaded: () => images.size,
    // Ids still loading in the background (for tests and diagnostics).
    pending: () => Object.keys(catalog).filter(id => !images.has(id)),
  };
})(window);
