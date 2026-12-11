/* Reuse the normal Chrome recorder, capturing only the first accepted Endless upgrade. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createRequire}=require("node:module");
const recorder=path.resolve(__dirname,"../quality-rc351-playability/full-run.cjs");
let source=fs.readFileSync(recorder,"utf8");
function insert(before,after){
  assert.equal(source.split(before).length,2,before);
  source=source.replace(before,after);
}
insert('  traceOnly:process.env.RC351_TRACE_ONLY==="1",','  traceOnly:true,\n  tunedAt:null,');
insert('        if(capture.followHints && g.level%2===0){',`        if(g.r5?.phase==="endless"){
          const growth=g.presented.findIndex(option=>option.kind==="r5Growth");
          if(growth>=0){
            selected=growth;
            if(capture.tunedAt===null){
              capture.tunedAt=g.time;
              capture.traceOnly=false;
              await capture.begin(out);
              for(let frameIndex=0;frameIndex<9;frameIndex++)await frame();
            }
          }
        }
        if(capture.followHints && g.level%2===0){`);
insert('if(g.mode==="results"||g.time>=max-1e-8)break;',
  'if(g.mode==="results"||g.time>=max-1e-8||(capture.tunedAt!==null&&g.time>=capture.tunedAt+32))break;');
insert("swap('    assert.deepEqual(errors,[]);'",`swap('assert(final.time>=max-.001||final.mode==="results");',
 'assert(final.time>=max-.001||final.mode==="results"||capture.tunedAt!==null);');
swap('    assert.deepEqual(errors,[]);'`);
insert('continuous:true,followHints:this.followHints,','continuous:true,firstEndlessCard:this.tunedAt,followHints:this.followHints,');
new Function("require","__dirname",source)(createRequire(recorder),path.dirname(recorder));
