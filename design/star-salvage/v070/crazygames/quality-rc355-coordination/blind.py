"""Present C, C+ and B+ under neutral labels using the existing review form."""
import argparse
from contextlib import ExitStack
from functools import partial
import importlib.util
import json
from pathlib import Path
import secrets
from tempfile import TemporaryDirectory
from threading import Thread

ROOT=Path(__file__).parent
OLD=ROOT.parent/"quality-rc351-playability/blind"
spec=importlib.util.spec_from_file_location("blind",OLD/"serve.py")
blind=importlib.util.module_from_spec(spec)
spec.loader.exec_module(blind)
PACKAGES={
    "c":ROOT.parent/"quality-rc353-power-steps/packages/lostship-rc3.5.3-c.zip",
    "cplus":ROOT/"packages/lostship-rc3.5.5-c-plus.zip",
    "plus":ROOT.parent/"quality-rc354-tuning/packages/lostship-rc3.5.4-b-plus.zip",
}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--port",type=int,default=46570)
    args=cli.parse_args()
    order=list(PACKAGES)
    secrets.SystemRandom().shuffle(order)
    with TemporaryDirectory(prefix="loststar-355-blind-") as directory, ExitStack() as cleanup:
        work=Path(directory)
        positions=[]
        for i,arm in enumerate(order,1):
            target=work/f"flight-{i}"
            blind.unpack(PACKAGES[arm],target)
            port=args.port+i
            server=blind.TrialServer(("127.0.0.1",port),partial(blind.QuietFiles,directory=target))
            cleanup.callback(server.server_close)
            cleanup.callback(server.shutdown)
            Thread(target=server.serve_forever,daemon=True).start()
            positions.append({"id":f"Flight {i}","url":f"http://127.0.0.1:{port}/"})
        lobby=work/"lobby"
        lobby.mkdir()
        page=(OLD/"index.html").read_text()
        page=page.replace("/*POSITIONS*/[]",json.dumps(positions),1)
        page=page.replace("rc351-blind-sessions","rc355-blind-sessions",1)
        page=page.replace("死亡原因、卡住或愿意继续的时点","首次明显变强、3–5 分钟压力、下一次回潮、失败或重开的时点",1)
        (lobby/"index.html").write_text(page)
        print(f"Lobby http://127.0.0.1:{args.port}/",flush=True)
        print("Facilitator only: "+", ".join(f"Flight {i} -> {a}" for i,a in enumerate(order,1)),flush=True)
        with blind.TrialServer(("127.0.0.1",args.port),partial(blind.QuietFiles,directory=lobby)) as server:
            server.serve_forever()


if __name__=="__main__":
    main()
