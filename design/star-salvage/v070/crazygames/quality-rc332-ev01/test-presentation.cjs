/* Measure the actual atlas layers and draw paths in the served game, separate from gameplay replay. */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("@playwright/test");

async function sample(browser,url,still=false){
  const page=await browser.newPage({reducedMotion:still?"reduce":"no-preference"});
  try {
    await page.goto(url);
    await page.waitForFunction(()=>SurvivorDemo?.ready()&&!SurvivorDemo.saving());
    return await page.evaluate(()=>{
      const art=SurvivorArt, weapon=SurvivorEV01;
      const canvas=Object.assign(document.createElement("canvas"),{width:176,height:176});
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      ctx.imageSmoothingEnabled=false;
      const point={x:88,y:88};
      const pixels=()=>ctx.getImageData(0,0,176,176).data;
      const poses=[];
      for(const aim of [-Math.PI/2,-Math.PI/4,0,Math.PI/2]){
        for(const facing of [0,Math.PI/3]){
          const game={aim,attackClock:{cannon:.04},beams:[],time:14};
          const hull=()=>art.draw(ctx,"player",point.x,point.y,{angle:facing,alpha:1});
          ctx.clearRect(0,0,176,176);
          hull();
          const plain=pixels();
          ctx.clearRect(0,0,176,176);
          weapon.breech?.(ctx,game,point,1,.34);
          hull();
          weapon.turret(ctx,game,point,1,.34);
          const mounted=pixels();
          let solidHull=0, covered=0;
          for(let i=0;i<plain.length;i+=4){
            if(plain[i+3]<250) continue;
            solidHull++;
            if(plain[i]!==mounted[i]||plain[i+1]!==mounted[i+1]||plain[i+2]!==mounted[i+2]) covered++;
          }
          poses.push({aim,facing,solidHull,covered});
        }
      }

      const strokes=[];
      let points=[];
      const proxy=new Proxy(ctx,{get(target,key){
        if(key==="beginPath") return ()=>{points=[];target.beginPath();};
        if(key==="moveTo"||key==="lineTo") return (x,y)=>{points.push([x,y]);target[key](x,y);};
        if(key==="stroke") return ()=>{strokes.push(points);target.stroke();};
        const value=target[key];
        return typeof value==="function"?value.bind(target):value;
      },set(target,key,value){target[key]=value;return true;}});
      // Use independent draw arguments. Normal integration is covered by the paired gameplay replay.
      weapon.beam(proxy,{t:.14},{x:0,y:88},{x:660,y:88});
      const marks=[];
      const original=art.draw;
      art.draw=function(canvas,id,x,y,opts){
        if(id==="ev01_contact") marks.push([x,y]);
        return original.call(this,canvas,id,x,y,opts);
      };
      try {
        const g={time:1,aim:0};
        weapon.hits(ctx,g,(x,y)=>({x,y}));
        const emptyBeforeHit=marks.length===0;
        weapon.hit(g,{x:120,y:32});
        weapon.hit(g,{x:181,y:32});
        weapon.hits(ctx,g,(x,y)=>({x,y}));
        return {poses,strokes,emptyBeforeHit,marks};
      } finally {art.draw=original;}
    });
  } finally {await page.close();}
}

async function main(){
  const [old,revision,output]=process.argv.slice(2);
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const before=await sample(browser,old);
    const after=await sample(browser,revision);
    const reduced=await sample(browser,revision,true);
    assert.deepEqual(after.poses.map(row=>row.solidHull),before.poses.map(row=>row.solidHull));
    assert(after.poses.every((row,i)=>row.covered<before.poses[i].covered),"Silhouette did not improve in each pose");
    const coveredBefore=before.poses.reduce((sum,row)=>sum+row.covered,0);
    const coveredAfter=after.poses.reduce((sum,row)=>sum+row.covered,0);
    const reduction=1-coveredAfter/coveredBefore;
    assert(reduction>.55);
    const flashes=after.strokes.filter(path=>path.length===4);
    assert(flashes.length>=6&&flashes.length<=8);
    assert(flashes.every(path=>path.every(([x,y])=>x>34&&x<660&&Math.abs(y)<=5)&&path[3][0]-path[0][0]===16));
    assert(after.strokes.some(path=>path.length===2&&path[1][0]===660&&path[0][1]===0&&path[1][1]===0));
    assert.equal(reduced.strokes.length,1);
    for(const result of [after,reduced]){
      assert(result.emptyBeforeHit);
      assert.deepEqual(result.marks,[[120,32],[181,32]]);
    }
    await fs.writeFile(output,JSON.stringify({aggregate:{coveredBefore,coveredAfter,reduction},before,after,reduced},null,2)+"\n");
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
