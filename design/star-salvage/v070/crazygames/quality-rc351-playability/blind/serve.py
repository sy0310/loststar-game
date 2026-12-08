"""Serve neutral labels from separate local origins without writing to fixed packages."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile
import json
import secrets

HERE=Path(__file__).parent
ROOT=HERE.parent
BASE=ROOT.parent/"quality-rc349-finish/packages/lostship-v070-rc3.4.9.zip"


class QuietFiles(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


class TrialServer(ThreadingHTTPServer):
    # Art loading starts many parallel requests on a fresh browser origin.
    request_queue_size=128


def unpack(package,target):
    with ZipFile(package) as archive:
        for item in archive.infolist():
            if item.is_dir():
                continue
            name=Path(item.filename)
            if name.is_absolute() or ".." in name.parts:
                raise ValueError("Unexpected candidate path")
            file=target/name
            file.parent.mkdir(parents=True,exist_ok=True)
            file.write_bytes(archive.read(item))
    index=target/"index.html"
    source=index.read_text()
    stamp="<style>#buildStamp{display:none!important}</style>"
    assert source.count("</head>")==1
    index.write_text(source.replace("</head>",stamp+"</head>"))


def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument("--port",type=int,default=46430)
    parser.add_argument("variants",choices=["c1","c2","c3","c4","c5"],nargs="+")
    args=parser.parse_args()
    variants=["base",*dict.fromkeys(args.variants)]
    secrets.SystemRandom().shuffle(variants)
    with TemporaryDirectory(prefix="loststar-blind-") as folder:
        work=Path(folder)
        lobby=work/"lobby"
        lobby.mkdir()
        page=(HERE/"index.html").read_text()
        positions=[{"id":f"Flight {i+1}","url":f"http://127.0.0.1:{args.port+i+1}/"} for i in range(len(variants))]
        (lobby/"index.html").write_text(page.replace("/*POSITIONS*/[]",json.dumps(positions),1))
        servers=[]
        try:
            for i,arm in enumerate(variants):
                target=work/str(i)
                package=BASE if arm=="base" else ROOT/"packages"/f"lostship-rc3.5.1-{arm}.zip"
                unpack(package,target)
                serve=TrialServer(("127.0.0.1",args.port+i+1),partial(QuietFiles,directory=target))
                Thread(target=serve.serve_forever,daemon=True).start()
                servers.append(serve)
            print(f"Lobby http://127.0.0.1:{args.port}/",flush=True)
            print("Facilitator only: "+", ".join(f"Flight {i+1} -> {arm}" for i,arm in enumerate(variants)),flush=True)
            serve=TrialServer(("127.0.0.1",args.port),partial(QuietFiles,directory=lobby))
            serve.serve_forever()
        finally:
            for server in servers:
                server.shutdown()
                server.server_close()


if __name__=="__main__":
    main()
