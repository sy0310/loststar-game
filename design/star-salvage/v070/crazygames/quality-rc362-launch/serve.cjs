/* Test-only static host using the repository's byte-range handling and warm-cache headers. */
const fs = require("node:fs");
const path = require("node:path");
const {createRequire} = require("node:module");
const base = path.resolve(__dirname, "../../../../../prototypes/salvage-survivor-demo/serve.cjs");
const original = fs.readFileSync(base, "utf8");
const source = original
  .replace('  ".png": "image/png",', '  ".png": "image/png",\n  ".webp": "image/webp",\n  ".woff2": "font/woff2",')
  .replace('"Cache-Control": "no-cache",', '"Cache-Control": file.endsWith(".html") ? "no-store" : "public, max-age=86400",');
if (source === original) throw Error("Static host cache instrumentation was not applied");
new Function("require", "__dirname", source)(createRequire(base), path.dirname(base));
