#!/usr/bin/env node
// G3 experimental layout builder. Takes an unpacked CrazyGames v0.6.11 build;
// outputs three separate copies. NEVER submit the lab packages to a platform.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const desktopQuery = "(min-width: 800px) and (min-aspect-ratio: 5/4)";
function replaceOnce(s, before, after) {
  if(s.split(before).length!==2) throw Error("Expected exactly one anchor: "+before.slice(0,100));
  return s.replace(before,()=>after);
}
function rewriteLayout(input,variant) {
  if(variant==="A") return {...input};
  const ratio={B:"133.333333",C:"177.777778"}[variant];
  if(!ratio) throw Error("Unknown layout "+variant);
  const cls="cg-layout-"+variant.toLowerCase();
  const html=replaceOnce(input.html,'<body class="crazygames">','<body class="crazygames '+cls+'">');
  const game=replaceOnce(input.game,
    "    VW = Math.max(240, Math.round(rect.width));\n    VH = Math.max(300, Math.round(rect.height));",
    "    const desktopLayout = window.matchMedia(\""+desktopQuery+"\").matches && rect.height > 0;\n    VH = desktopLayout ? 510 : Math.max(300, Math.round(rect.height));\n    VW = desktopLayout ? Math.round(rect.width * VH / rect.height) : Math.max(240, Math.round(rect.width));");
  const css=input.css+`
/* Experimental CrazyGames desktop layout ${variant}. No change to portrait or core source. */
@media ${desktopQuery} {
  body.${cls} #app {
    width: min(100vw, ${ratio}vh);
    width: min(100vw, ${ratio}dvh);
  }
  body.${cls} #hud {
    left: 12px; right: auto; width: min(58%, 440px);
  }
  body.${cls} #bossBar {
    top: calc(var(--safe-top) + 12px);
    left: auto; right: 12px; width: min(34%, 320px);
  }
  body.${cls} #encounterNotice { top: calc(var(--safe-top) + 152px); }
  body.${cls} .mini-label { font-size: 11px; }
  body.${cls} .slot small { font-size: 9px; }
  body.${cls} .flight-note { font-size: 11px; }
  body.${cls} .overlay {
    width: min(100%, 620px); left: 50%; right: auto;
    transform: translateX(-50%); justify-content: safe center;
  }
  body.${cls} #upgrade { width: min(100%, 1000px); }
  body.${cls} #upgradeList {
    display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); align-items: stretch;
  }
  body.${cls} #upgradeList .skill {
    min-width: 0; min-height: 172px; display: flex; flex-direction: column;
    align-items: flex-start; gap: 6px; overflow-wrap: anywhere; text-align: left;
  }
  body.${cls} #upgradeList .skill h3 { padding-right: 0; font-size: 15px; }
  body.${cls} #upgradeList .skill .rank { position: static; margin-top: auto; font-size: 11px; }
}
`;
  return {html,game,css};
}

module.exports = { rewriteLayout };
if (require.main === module) {
  const [inputDir, outputDir, flag] = process.argv.slice(2);
  if (!inputDir || !outputDir || (flag !== undefined && flag !== "--quality") || process.argv.length > 5) {
    throw Error("Usage: node crazygames-layout-lab.cjs <unpacked-v0611-crazygames> <new-output-dir> [--quality]");
  }
  const src = path.resolve(inputDir);
  const dst = path.resolve(outputDir);
  if (src === dst || dst.startsWith(src + path.sep) || src.startsWith(dst + path.sep) || fs.existsSync(dst))
    throw Error("Output must be new, separate from the baseline directory");
  const rel = {html:"index.html",game:"src/game.js",css:"src/locale.css"};
  const input = Object.fromEntries(Object.entries(rel).map(([k,p])=>[k,fs.readFileSync(path.join(src,p),"utf8")]));
  // Refuse non-CrazyGames, dirty, or unknown builds; this is identity metadata,
  // not proof of original uploaded ZIP. Verify archive SHA separately.
  const raw = input.html.match(/window\.SurvivorBuild\s*=\s*(\{[^;]+\});/);
  const info = raw && JSON.parse(raw[1]);
  if (!info || info.version !== "0.6.11-crazygames.1" ||
      info.commit !== "da82075448ef6c6683bd1aaab2be61400ebcf984" || info.dirty !== false)
    throw Error("Expected clean frozen CrazyGames v0.6.11 from da820754");
  if (!input.game.includes("const QA = false;") || !input.html.includes('<body class="crazygames">'))
    throw Error("Expected actual exported CrazyGames runtime, not source/demo");
  function inventory(root, prefix = "") {
    const result = {};
    for (const ent of fs.readdirSync(path.join(root,prefix),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      const p = prefix ? prefix+"/"+ent.name : ent.name;
      if (ent.isSymbolicLink()) throw Error("Symlinks forbidden in lab: "+p);
      if (ent.isDirectory()) Object.assign(result,inventory(root,p));
      else if (ent.isFile()) {
        const data = fs.readFileSync(path.join(root,p));
        result[p] = { bytes:data.length,sha256:crypto.createHash("sha256").update(data).digest("hex") };
      } else throw Error("Unexpected file type "+p);
    }
    return result;
  }
  const baseline = inventory(src);
  if(Object.keys(baseline).length!==87) throw Error("Expected 87 baseline files; use a clean export directory");
  const variants = ["A","B","C"].map(id=>({id,files:rewriteLayout(input,id)}));
  if (flag === "--quality") {
    const { rewriteQuality, rewriteRhythm } = require("./crazygames-quality-layer.cjs");
    for (const id of ["B","C"]) variants.push({id:id+"Q",files:rewriteQuality(variants.find(v=>v.id===id).files)});
    for (const id of ["BQ","CQ"]) variants.push({id:id+"2",files:rewriteRhythm(variants.find(v=>v.id===id).files)});
  }
  const report = {status:"EXPERIMENT_ONLY_NOT_FOR_SUBMISSION",source:info,baseline,qualityLayer:flag==="--quality"?"Q1+Q2":null,variants:[]};
  fs.mkdirSync(dst,{recursive:true});
  for(const {id,files} of variants) {
    const target=path.join(dst,id);
    fs.cpSync(src,target,{recursive:true,errorOnExist:true,force:false});
    if(id!=="A") for(const [k,p] of Object.entries(rel)) fs.writeFileSync(path.join(target,p),files[k]);
    const after=inventory(target);
    const changed=Object.keys(baseline).filter(p=>!after[p]||baseline[p].sha256!==after[p].sha256).sort();
    const expected=id==="A"?[]:Object.values(rel).sort();
    if(JSON.stringify(changed)!==JSON.stringify(expected) || Object.keys(after).length!==Object.keys(baseline).length)
      throw Error("Unexpected runtime changes for "+id+": "+JSON.stringify(changed));
    report.variants.push({id,changed,files:after});
  }
  fs.writeFileSync(path.join(dst,"layout-lab-manifest.json"),JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({status:report.status,variants:report.variants.map(v=>({id:v.id,changed:v.changed})),output:dst},null,2));
}
