/* A storefront illustration assembled from original sprites in the fixed ZIP. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {chromium}=require("@playwright/test");
const [root,out]=process.argv.slice(2);
assert(root&&out);
const files={space:"assets/a01/deep_space@2x.png",ship:"assets/a01/v03-hull@2x.png",
  ring:"assets/a01/eventhorizon_ring@2x.png",blade:"assets/a01/blastwheel_blade@2x.png",
  drone:"assets/a01/hive_drone@2x.png",enemy:"assets/round2-combat/r2_actor_skimmer@2x.png"};
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");

async function main(){
  const images=Object.fromEntries(await Promise.all(Object.entries(files).map(async([name,file])=>{
    const bytes=await fs.readFile(path.join(root,file));
    return [name,{uri:"data:image/png;base64,"+bytes.toString("base64"),sha256:sha(bytes),file}];
  })));
  const build=JSON.parse(await fs.readFile(path.join(root,"round5-manifest.json")));
  const img=(asset,classes)=>`<img class="${classes}" src="${images[asset].uri}" alt="">`;
  const browser=await chromium.launch({channel:"chrome"});
  const outputs=[];
  try{
    for(const [name,width,height] of [["landscape",1920,1080],["portrait",800,1200],["square",800,800]]){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
      await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8">
      <style>
      *{box-sizing:border-box}body{margin:0;background:#080e1c;color:#fffbf0;font:900 16px Arial,sans-serif}
      main{width:100vw;height:100vh;position:relative;isolation:isolate;overflow:hidden}
      img,.shade,.battle,.title{position:absolute}.space,.shade{inset:0;width:100%;height:100%}
      .space{object-fit:cover;filter:saturate(1.18) brightness(.77)}
      .shade{background:radial-gradient(ellipse at 72% 45%,#21477390,transparent 59%),linear-gradient(96deg,#071024 12%,#11172aa1 38%,transparent 75%)}
      .battle{width:67%;aspect-ratio:1;left:37%;top:50%;transform:translateY(-50%)}
      .battle img{image-rendering:pixelated}
      .ring{width:83%;left:7%;top:7%;opacity:.82;transform:rotate(-22deg);filter:drop-shadow(0 0 20px #5d94f6)}
      .ship{width:36%;left:31%;top:31%;transform:rotate(28deg);filter:drop-shadow(0 12px 0 #112036) drop-shadow(0 0 21px #43d1df)}
      .blade{width:19%;filter:drop-shadow(0 0 12px #ff8a52)}
      .b1{left:14%;top:35%;transform:rotate(-48deg)}.b2{left:66%;top:25%;transform:rotate(64deg)}
      .b3{left:56%;top:67%;transform:rotate(136deg)}
      .drone{width:13%;filter:drop-shadow(0 0 11px #dbd392)}
      .d1{left:35%;top:20%;transform:rotate(30deg)}.d2{left:19%;top:59%;transform:rotate(-68deg)}
      .enemy{width:10%;opacity:.8;filter:drop-shadow(0 0 12px #ef584d)}
      .e1{left:78%;top:44%;transform:rotate(-110deg)}.e2{left:68%;top:8%;transform:rotate(160deg)}
      .e3{left:57%;top:82%;transform:rotate(26deg)}
      .title{z-index:1;left:6.5%;top:42%;text-shadow:0 .085em 0 #13112b,0 .11em .21em #0b111b}
      h1{letter-spacing:-.067em;font-size:9.1vw;line-height:.88;margin:0;font-weight:950}
      .title span{color:#ffcc83;display:block;font-size:4.5vw;letter-spacing:.16em;margin:.47em 0 0 .07em}
      @media(max-aspect-ratio:1/1){
        .battle{width:114%;left:-7%;top:38%}
        .shade{background:radial-gradient(ellipse at 50% 34%,#224776aa,transparent 65%),linear-gradient(0deg,#081126 4%,#0e1b35bf 23%,transparent 58%)}
        .title{left:50%;top:72%;transform:translateX(-50%);text-align:center;white-space:nowrap}
        h1{font-size:18vw}.title span{font-size:8vw;margin:.52em 0 0 .16em}
      }
      @media(max-aspect-ratio:3/4){.battle{width:132%;left:-16%;top:39%}.title{top:73%}}
      </style>
      <main>${img("space","space")}<div class="shade"></div><div class="battle">
      ${img("ring","ring")}${img("enemy","enemy e1")}${img("enemy","enemy e2")}${img("enemy","enemy e3")}
      ${img("blade","blade b1")}${img("blade","blade b2")}${img("blade","blade b3")}
      ${img("drone","drone d1")}${img("drone","drone d2")}${img("ship","ship")}
      </div><div class="title"><h1>LOSTSHIP</h1><span>STAR SURGE</span></div></main>`);
      await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode())));
      const file=`battle-cover-${name}.png`;
      const bytes=await page.screenshot({path:path.join(out,file)});
      outputs.push({file,width,height,sha256:sha(bytes)});
      await page.close();
    }
  } finally { await browser.close(); }
  await fs.writeFile(path.join(out,"covers.json"),JSON.stringify({version:build.version,runtime:build.files["src/game.js"],
    scope:"Battle key art from the bundled original sprites",assets:Object.values(images).map(({file,sha256})=>({file,sha256})),outputs},null,2)+"\n");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
