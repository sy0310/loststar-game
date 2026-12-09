#!/usr/bin/env python3
"""Build the isolated portrait-R2 candidate from the archived TapTap .4 bytes.

The exact .4 distribution ZIP is preferred when supplied. Otherwise reconstruct
the UI from the archived reference and use the pinned RC3.6.2 mother for omitted
audio/legacy assets. Never claim reconstructed bytes equal the official .4 ZIP.
"""
import argparse, hashlib, json, re, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REF = HERE.parent / "runtime-ui-reference.zip"
MOTHER = HERE.parent.parent / "crazygames/quality-rc362-launch/packages/lostship-v070-rc3.6.2.zip"
BASE = "0.7.0-rc3.6.2-taptap.4"
VERSION = BASE + "-portrait-r2"
BASE_ZIP_SHA = "954f7fd13cd82de45a792d5e256c3a7e5029cde4a6a052ed1a4951d63f4d7d73"
CSS_PATH = "src/taptap-portrait-r2.css"
PINNED = {
    "src/game.js": "0de76e6aa4a306ea4b66293b376bd93d5fe16765e5b7de4b30ae92521c1ab425",
    "src/rc3-ui.js": "ff2788585732350ca4f4eb8489265f941bf24e8668df69e97cb63314e777c01b",
    "src/taptap-mobile.js": "054614662729595a80a9e86f8b817895bc9145fcd4ba933dbf8ca63ea65bdea1",
}
def sha(b):
    return hashlib.sha256(b).hexdigest()
def read_zip(path):
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if not n.endswith("/")]
        assert len(names) == len(set(names)), "duplicate ZIP members"
        assert all(not n.startswith("/") and ".." not in Path(n).parts for n in names)
        return {n:z.read(n) for n in names}
def digest_from(v):
    if isinstance(v, str) and re.fullmatch(r"[a-f0-9]{64}",v):
        return v
    if isinstance(v, dict):
        return v.get("sha256")
    return None
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--original", type=Path, help="optional exact .4 fixed ZIP")
    p.add_argument("--reference", type=Path, default=REF)
    p.add_argument("--mother", type=Path, default=MOTHER)
    p.add_argument("--out", type=Path, default=HERE/"lostship-taptap-portrait-r2.zip")
    p.add_argument("--baseline-out", type=Path, help="optional reconstructed baseline ZIP for browser comparison")
    args=p.parse_args()
    if args.original:
        assert sha(args.original.read_bytes()) == BASE_ZIP_SHA, "wrong original .4 package"
        files=read_zip(args.original)
        origin="exact archived .4 fixed package"
    else:
        files=read_zip(args.mother)
        archive=read_zip(args.reference)
        for prefix in ("shared/","taptap-4/"):
            for name, b in archive.items():
                if name.startswith(prefix):
                    files[name[len(prefix):]]=b
        origin="reconstructed .4 UI + pinned no-SDK RC3.6.2 mother"
    manifest=json.loads(files["round5-manifest.json"])
    assert manifest["version"] == BASE, "wrong UI baseline"
    mismatches=[]
    for name, val in manifest.get("files",{}).items():
        expected=digest_from(val)
        if expected and name!="round5-manifest.json":
            if name not in files or sha(files[name])!=expected:
                mismatches.append(name)
    assert not mismatches, "baseline manifest mismatch: " + repr(mismatches)
    for name, expected in PINNED.items():
        assert sha(files[name])==expected, "protected file changed: "+name
    original=dict(files)
    if args.baseline_out:
        args.baseline_out.parent.mkdir(parents=True,exist_ok=True)
        with zipfile.ZipFile(args.baseline_out,"w",compression=zipfile.ZIP_DEFLATED) as z:
            for name,b in sorted(original.items()):
                z.writestr(name,b)
        with zipfile.ZipFile(args.baseline_out) as z:
            assert z.testzip() is None
    html=files["index.html"].decode("utf-8")
    assert html.count("</head>")==1 and 'src/taptap-home.css' in html
    assert BASE in html, "version marker not found"
    html=html.replace(BASE, VERSION).replace("</head>",'  <link rel="stylesheet" href="./'+CSS_PATH+'">\n  </head>',1)
    files["index.html"]=html.encode("utf-8")
    files[CSS_PATH]=(HERE/"taptap-portrait-r2.css").read_bytes()
    manifest["version"]=VERSION
    manifest["portraitReview"]={"baseline":BASE,"origin":origin,"official":False,"scope":"portrait CSS only"}
    for name in ("index.html",CSS_PATH):
        val=manifest.get("files",{}).get(name)
        if isinstance(val,dict):
            manifest["files"][name]={**val,"sha256":sha(files[name])}
            if "size" in val: manifest["files"][name]["size"]=len(files[name])
        else:
            manifest.setdefault("files",{})[name]=sha(files[name])
    for name,val in manifest["files"].items():
        expected=digest_from(val)
        if expected and name!="round5-manifest.json":
            assert name in files and sha(files[name])==expected, "candidate manifest mismatch: "+name
    assert all(files[name]==data for name,data in original.items() if name.startswith("assets/")), "asset bytes changed"
    files["round5-manifest.json"]=(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n").encode("utf-8")
    changed=sorted(n for n in files if original.get(n)!=files[n])
    assert changed==sorted(["index.html","round5-manifest.json",CSS_PATH]), changed
    args.out.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(args.out,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for name,b in sorted(files.items()):
            info=zipfile.ZipInfo(name,date_time=(2026,12,9,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            info.external_attr=0o100644<<16
            z.writestr(info,b)
    with zipfile.ZipFile(args.out) as z:
        assert z.testzip() is None
    report={"version":VERSION,"origin":origin,"files":len(files),"changed":changed,
        "protected":{n:sha(files[n]) for n in PINNED},
        "packageSha256":sha(args.out.read_bytes()),
        "browserTests":"NOT RUN by build.py","officialRelease":False}
    args.out.with_suffix(".json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=="__main__": main()
