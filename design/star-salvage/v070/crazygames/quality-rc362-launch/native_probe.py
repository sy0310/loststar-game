"""Expose a readback page for native macOS Safari and trusted-gesture handoff."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path

PAGE = """<!doctype html><html lang="en"><meta charset="utf-8"><title>Lostship RC3.6.2 | Safari review</title>
<style>body{margin:0;background:#172333;color:white;font:14px system-ui}p{margin:8px 16px}iframe{width:100%;height:90vh;border:0}</style>
<p>Click Start in the game to test native audio. Click Pause, then Resume to test recovery.</p>
<p id="result" role="status">Waiting for assets.</p>
<iframe id="game" title="Lostship release candidate" src="/index.html" allow="autoplay"></iframe>
<script>
const frame=document.querySelector("#game");
const output=document.querySelector("#result");
const seen={ua:navigator.userAgent,loaded:null,gestures:[],music:[]};
let wired=false;
async function publish() {
  await fetch("/native-observation",{method:"POST",body:JSON.stringify(seen)});
}
setInterval(()=>{
  const game=frame.contentWindow;
  if (!game.SurvivorDemo?.ready()) return;
  if (!wired) {
    wired=true;
    seen.version=game.SurvivorBuild.version;
    seen.loaded=game.SurvivorArt.loaded();
    const canvas=game.document.querySelector("#game");
    seen.canvas=[canvas.width,canvas.height];
    output.textContent=seen.version+" · "+seen.loaded+" Canvas assets ready.";
    void publish();
    game.document.addEventListener("click", event=>{
      const id=event.target.closest("button")?.id;
      if (["startBtn","pauseBtn","resumeBtn"].includes(id)) {
        seen.gestures.push({id,trusted:event.isTrusted});
        void publish();
      }
    },true);
  }
  const audio=game.SurvivorAudio.inspect();
  const state=game.SurvivorDemo.state();
  const last=seen.music.at(-1);
  const now={mode:state?.mode??"title",context:audio.contextState,
    playing:audio.externalMusic.activeMedia,track:audio.externalMusic.activeTrack};
  if(JSON.stringify(now)!==JSON.stringify(last)) {
    seen.music.push(now);
    void publish();
  }
},200);
</script></html>"""


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?", 1)[0] != "/native":
            super().do_GET()
            return
        data = PAGE.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != "/native-observation":
            self.send_error(404)
            return
        size = int(self.headers.get("Content-Length", "0"))
        if not 0 < size <= 16384:
            self.send_error(400)
            return
        data = json.loads(self.rfile.read(size))
        self.server.output.write_text(json.dumps(data, indent=2) + "\n")
        self.send_response(204)
        self.end_headers()

    def log_message(self, msg, *args):
        if self.path.startswith("/native") or "error" in msg.lower():
            super().log_message(msg, *args)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--port", type=int, default=46622)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), partial(Handler, directory=args.bundle)) as server:
        server.output = args.output
        server.serve_forever()
