/* Record actual image draw calls from a normal seed while reusing the browser pilot. */
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const pilot=path.resolve(__dirname,"../quality-rc35-playability/live.cjs");
let source=fs.readFileSync(pilot,"utf8");
function insert(a,b){assert.equal(source.split(a).length,2,a);source=source.replace(a,b);}
insert('    await page.goto(url+"?lang=en");',`
    await page.addInitScript(()=>{
      const ctx=CanvasRenderingContext2D.prototype;
      const original=ctx.drawImage;
      const paths=new WeakMap();
      const draws={};
      ctx.drawImage=function(image,...args){
        if(this.canvas.id==="game" && image instanceof HTMLImageElement){
          let key=paths.get(image);
          if(!key){key=new URL(image.currentSrc||image.src,location.href).pathname;paths.set(image,key);}
          draws[key]=(draws[key]||0)+1;
        }
        return original.call(this,image,...args);
      };
      window.rc360Trace=draws;
    });
    await page.goto(url+"?lang=en");`);
insert('      await page.evaluate(delta=>SurvivorQA.step(delta),seconds);',
  '      await page.evaluate(delta=>{SurvivorQA.step(delta);SurvivorQA.runRender();},seconds);');
insert('g.mode==="results"||g.time>=max)', 'g.mode==="results"||g.time>=max-1e-8)');
insert('    assert.deepEqual(errors,[]);','    assert.deepEqual(errors,[]);\n'+
  '    await fs.writeFile(path.join(out,"actual-image-draws.json"),JSON.stringify(await page.evaluate(()=>window.rc360Trace),null,2)+"\\n");');
new Function("require","__dirname",source)(createRequire(pilot),path.dirname(pilot));
