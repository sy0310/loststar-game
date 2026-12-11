"""Start explicit CPU load around one browser trial and record its lifetime."""

from datetime import datetime, timezone
from multiprocessing import Event, Process
from pathlib import Path
import json
import subprocess
import sys


def burn(until):
    value=3
    while not until.is_set():
        for _ in range(20_000):
            value = (value*1664525+1013904223) & 0xffffffff


def now():
    return datetime.now(timezone.utc).isoformat()


def main(out, command):
    stop=Event()
    workers=[Process(target=burn,args=(stop,)) for _ in range(4)]
    for process in workers:
        process.start()
    note={'workers':len(workers),'started':now()}
    try:
        note['exit']=subprocess.call(command)
    finally:
        stop.set()
        for process in workers:
            process.join(3)
            if process.is_alive():
                process.terminate()
                process.join()
        note['stopped']=now()
        out.write_text(json.dumps(note,indent=2)+'\n')
    return note['exit']


if __name__=='__main__':
    sys.exit(main(Path(sys.argv[1]),sys.argv[2:]))
