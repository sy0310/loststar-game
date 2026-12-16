(function (root) {
  "use strict";
  // RC3.6.3: the opening needs only the first star zone, the ship, enemies and
  // weapons. Later zones and the boss hulls finish loading in the background
  // while the first minutes play, so the start button is no longer held by them.
  // RC3.6.4: a resumed run waits only for the images its first frames draw (need),
  // and the background queue keeps retrying until every image has arrived.
  const catalog = root.SurvivorArtCatalog;
  const images = new Map();
  const flashes = new Map();
  const loading = new Map();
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

  async function decode(id) {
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
  // One request per image at a time, shared by the background queue and need().
  function loadOne(id) {
    if (images.has(id)) return Promise.resolve();
    if (!loading.has(id)) loading.set(id, decode(id).finally(() => loading.delete(id)));
    return loading.get(id);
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

  // One pass over the later images still missing, three at a time, earliest need first.
  // Resolves to how many still failed after their retries.
  async function pass() {
    const queue = Object.keys(catalog).filter(id => LATER(id) && !images.has(id))
      .sort((a, b) => rank(a) - rank(b));
    let failed = 0;
    await Promise.all([0, 1, 2].map(async () => {
      while (queue.length) {
        const id = queue.shift();
        try {
          await loadWithRetry(id, 4);
        } catch (error) {
          failed++;
        }
      }
    }));
    return failed;
  }

  // RC3.6.3 gave up after seven passes (about two minutes), so a zone or boss that failed
  // early stayed blank for the rest of the run. The queue now keeps going until everything
  // is in, pausing a little longer after each failed pass (10 s, 20 s, ... at most a minute).
  let later = null;
  function loadLater() {
    later ||= (async () => {
      for (let round = 1; ; round++) {
        const failed = await pass();
        if (!failed) return;
        console.warn("Lostship background art: " + failed + " images still missing, retrying");
        await wait(Math.min(60000, 10000 * round));
      }
    })();
    return later;
  }

  async function load() {
    await Promise.all(Object.keys(catalog).filter(id => !LATER(id)).map(loadOne));
    loadLater();
  }

  // Loads the given images now, a few tries each, and rejects if any is still missing,
  // so a resumed run can report it and retry instead of waiting on the whole queue.
  async function need(ids) {
    const results = await Promise.allSettled(
      ids.filter(id => catalog[id]).map(id => loadWithRetry(id, 3)));
    const failed = results.find(result => result.status === "rejected");
    if (failed) throw failed.reason;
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
    need,
    // True when every given image has arrived (ids not in the catalog are ignored).
    has: ids => ids.every(id => !catalog[id] || images.has(id)),
    // Resolves once every catalog image has arrived; the background queue keeps retrying.
    loadAll: () => loadLater(),
    draw,
    icon,
    frameAt,
    catalog,
    loaded: () => images.size,
    // Ids still loading in the background (for tests and diagnostics).
    pending: () => Object.keys(catalog).filter(id => !images.has(id)),
  };
})(window);
