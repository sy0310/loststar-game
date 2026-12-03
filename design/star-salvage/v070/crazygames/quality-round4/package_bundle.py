"""Freeze the two stage-four review builds under their existing version names."""
import json
import sys
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(sys.argv[1])
DEST=Path(__file__).resolve().parent/"packages"
PACKAGES=(("candidate","cinematic"),("hangar","hangar"))

def pack(source,dest):
    with ZipFile(dest,"x",ZIP_DEFLATED,compresslevel=9) as archive:
        for asset in sorted(source.rglob("*")):
            if not asset.is_file() or asset.name==".DS_Store":
                continue
            entry=ZipInfo(asset.relative_to(source).as_posix(),(2026,12,3,0,0,0))
            entry.create_system=3
            entry.external_attr=0o100644<<16
            archive.writestr(entry,asset.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)

def evidence(dest):
    with ZipFile(dest) as archive:
        assert archive.testzip() is None
        manifest=json.loads(archive.read("round4-manifest.json"))
        assert not manifest["dirty"]
        for name,expected in manifest["files"].items():
            assert sha256(archive.read(name)).hexdigest()==expected,name
    return {"file":dest.name,"bytes":dest.stat().st_size,
            "sha256":sha256(dest.read_bytes()).hexdigest(),"build":manifest}

if __name__=="__main__":
    verify="--verify" in sys.argv
    packages=[]
    for folder,variant in PACKAGES:
        dest=DEST/f"lostship-v070-round4-l6-{variant}.zip"
        if not verify:
            pack(ROOT/folder,dest)
        packages.append(evidence(dest))
    sums="".join(item["sha256"]+"  "+item["file"]+"\n" for item in packages)
    if verify:
        assert (DEST/"SHA256SUMS").read_text()==sums
        assert json.loads((DEST/"index.json").read_text())==packages
        print(sums,end="")
    else:
        (DEST/"SHA256SUMS").write_text(sums)
        (DEST/"index.json").write_text(json.dumps(packages,indent=2)+"\n")
