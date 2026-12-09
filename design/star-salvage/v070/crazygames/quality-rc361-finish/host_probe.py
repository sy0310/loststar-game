"""Same-origin Safari probe and separate-origin embed shell for local compatibility."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path

TEST = r"""<!doctype html><meta charset="utf-8"><title>RC3.6.1 native Safari audit</title>
<style>body{margin:0;background:#132236;color:white;font:14px system-ui}iframe{width:100%;height:92vh;border:0}</style>
<p id="status">RC3.6.1 · native Safari test page</p><iframe id="build" src="/index.html?lang=en" allow="autoplay"></iframe>
<script>
const shell=document.querySelector("#build"), out={ua:navigator.userAgent,test:"native-browser DOM, view and current run checkpoint"};
const until=(predicate,wait=18000)=>new Promise((done,fail)=>{
 const started=Date.now();
 const id=setInterval(()=>{
   try{const x=predicate();if(x){clearInterval(id);done(x);return;}}
   catch(error){clearInterval(id);fail(error);return;}
   if(Date.now()-started>wait){clearInterval(id);fail(new Error("state timeout"));}
 },60);
});
const report=async message=>{
 document.querySelector("#status").textContent=message;
 await fetch("/rc361-report",{method:"POST",body:JSON.stringify(out)});
};
(async()=>{
 try{
  const current=()=>shell.contentWindow;
  await until(()=>current().SurvivorDemo?.ready());
  let frame=current(), dom=frame.document;
  out.build=frame.SurvivorBuild.version;
  out.loaded=frame.SurvivorArt.loaded();
  out.defaultDifficulty=dom.querySelector("#rc360Difficulty").value;
  const selected=dom.querySelector("#rc360Difficulty");
  selected.value="hard";selected.dispatchEvent(new frame.Event("change",{bubbles:true}));
  dom.querySelector("#startBtn").click();
  await until(()=>frame.SurvivorDemo.state()?.time>2);
  out.start=frame.SurvivorDemo.state().time;
  const canvas=dom.querySelector("#game");
  out.canvas=[canvas.width,canvas.height];
  out.sample=[...canvas.getContext("2d").getImageData(0,0,1,1).data];
  dom.querySelector("#pauseBtn").click();
  await until(()=>frame.SurvivorDemo.state()?.mode==="pause"&&!frame.SurvivorDemo.saving());
  out.pause=dom.querySelector("#rc3PausePhase").innerText;
  shell.src="/index.html?lang=en&nativeResume=1";
  await until(()=>shell.contentWindow.location.search.includes("nativeResume")&&shell.contentWindow.SurvivorDemo?.ready());
  frame=current();dom=frame.document;
  const resume=dom.querySelector("#continueBtn");
  if(resume.hidden)throw Error("checkpoint missing");
  out.resumeControl=resume.innerText;
  resume.click();
  await until(()=>frame.SurvivorDemo.state()?.mode==="play"&&!frame.SurvivorDemo.saving());
  out.resumed=frame.SurvivorDemo.state().time;
  if(!out.pause.includes("Hard")||!out.resumeControl.includes("Hard")||out.resumed<2)throw Error("difficulty or clock lost on reload");
  out.audio=frame.SurvivorAudio.inspect().contextState;
  out.pass=true;
  await report("RC3.6.1 native Safari checks passed");
 }catch(error){out.pass=false;out.error=String(error);await report(out.error);}
})();
</script>"""

FRAME = """<!doctype html><meta charset="utf-8"><title>Local host proxy</title><style>
body{margin:0;background:#131e30}iframe{width:100vw;height:100vh;border:0;display:block}
</style><iframe title="Game frame" allow="autoplay; fullscreen" allowfullscreen
sandbox="allow-scripts allow-same-origin allow-pointer-lock" src="http://127.0.0.1:46610/?lang=en"></iframe>"""


class Probe(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path in ("/safari","/frame"):
            data=(TEST if self.path=="/safari" else FRAME).encode()
            self.send_response(200)
            self.send_header("Content-Type","text/html; charset=utf-8")
            self.send_header("Content-Length",str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()

    def do_POST(self):
        if self.path!="/rc361-report":
            self.send_error(404)
            return
        size=int(self.headers.get("Content-Length","0"))
        if not 0<size<16384:
            self.send_error(400)
            return
        report=json.loads(self.rfile.read(size))
        self.server.report.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
        self.send_response(204)
        self.end_headers()

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("package_root",type=Path)
    cli.add_argument("report",type=Path)
    cli.add_argument("--port",type=int,default=46612)
    args=cli.parse_args()
    with ThreadingHTTPServer(("127.0.0.1",args.port),partial(Probe,directory=args.package_root)) as server:
        server.report=args.report
        server.serve_forever()

if __name__=="__main__":
    main()
