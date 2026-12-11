/* Store compositions made from the actual RC title treatment and bundled art. */
const { chromium }=require("@playwright/test");
const fs=require("node:fs/promises");
const assert=require("node:assert/strict");
const path=require("node:path");
const {createHash}=require("node:crypto");
const [bundle,out]=process.argv.slice(2);
assert(bundle&&out,"Usage: <unpacked RC> <output directory>");

async function main(){
  await fs.mkdir(out,{recursive:true});
  const art="assets/a01/";
  const names=[art+"deep_space@2x.png",art+"hangar@2x.png"];
  const bitmaps=await Promise.all(names.map(name=>fs.readFile(path.join(bundle,name))));
  const [space,ship]=bitmaps.map(x=>"data:image/png;base64,"+x.toString("base64"));
  const build=JSON.parse(await fs.readFile(path.join(bundle,"round5-manifest.json"),"utf8"));
  const sha=data=>createHash("sha256").update(data).digest("hex");
  const proof={scope:"Store cover composition using bundled RC art; not a gameplay capture",version:build.version,
    source:build.files["src/game.js"],assets:Object.fromEntries(names.map((name,i)=>[name,sha(bitmaps[i])])),covers:[]};
  const browser=await chromium.launch({channel:"chrome"});
  try {
    for(const [kind,width,height] of [["landscape",1920,1080],["portrait",800,1200],["square",800,800]]){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
      await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>
        *{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden}body{color:#f7f4e8;background:#0b132b;
        font-family:"Arial Black",Arial,sans-serif}main{height:100%;isolation:isolate;position:relative;overflow:hidden}
        .space,.glow,.line,.ship,.title{position:absolute}.space{inset:0;width:100%;height:100%;object-fit:cover;opacity:.85}
        .glow{inset:0;background:linear-gradient(124deg,#091122 10%,#09112263 55%,transparent 77%),radial-gradient(ellipse at 76% 35%,#48518a70,transparent 52%)}
        .line{width:117%;height:61%;left:0;top:20%;border-radius:50%;border-bottom:2px solid #abd9f02b;border-top:2px solid #abd9f02b;
        transform:rotate(-21deg);box-shadow:0 52px 96px -65px #7e85fb9e}
        .ship{width:66%;right:-10%;top:3%;object-fit:contain;max-height:104%;image-rendering:pixelated;filter:drop-shadow(0 0 32px #7e80ea64)}
        .title{left:8%;top:37%;z-index:1;text-shadow:0 .07em .2em #090815;line-height:.85;transform:skewX(-7deg);font-weight:950}
        h1{margin:0;font-size:8.7vw;letter-spacing:-.071em}span{display:block;color:#ffcd81;font-size:4.6vw;letter-spacing:.105em;margin:.34em 0 0 .04em;white-space:nowrap}
        @media (max-aspect-ratio:1/1){.glow{background:linear-gradient(1deg,#091122,#0e173640 64%,transparent),radial-gradient(ellipse at 59% 49%,#5a4e955a,transparent 62%)}
        .ship{width:101%;max-height:71%;left:4%;top:1%}.line{width:145%;left:-12%;top:12%;height:56%}.title{left:9%;top:68%}
        h1{font-size:15vw}span{font-size:8vw}}
        @media (max-aspect-ratio:3/4){.ship{top:9%;width:110%;left:-1%}.title{top:69%}}
        </style><main><img class="space" src="${space}" alt=""><div class="glow"></div><div class="line"></div>
        <img class="ship" src="${ship}" alt=""><div class="title"><h1>LOSTSHIP</h1><span>STAR SURGE</span></div></main></html>`);
      await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
      const file=`cover-${kind}.png`;
      const shot=await page.screenshot({path:path.join(out,file)});
      proof.covers.push({file,width,height,sha256:sha(shot)});
      await page.close();
    }
  } finally { await browser.close(); }
  await fs.writeFile(path.join(out,"covers.json"),JSON.stringify(proof,null,2)+"\n");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
