"""Make deterministic archives and record actual combat equivalence between homes."""
from hashlib import sha256
import json
from pathlib import Path
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

SOURCE=Path(sys.argv[1])
DEST=Path(__file__).resolve().parent/"packages"
PAIRS=[("c1-cinematic","c1-standard"),("c2-cinematic","c2-e1"),("c3-cinematic","c3-e2"),
       ("c4-cinematic","c4-e3"),("final-candidate","candidate-cinematic"),("final-hangar","candidate-hangar")]
if (SOURCE/"growth-preview").is_dir():
    PAIRS.append(("growth-preview","growth-preview"))
DEST.mkdir(exist_ok=True)

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def pack(directory, output):
    with ZipFile(output,"x",ZIP_DEFLATED,compresslevel=9) as archive:
        for item in sorted(directory.rglob("*")):
            if not item.is_file(): continue
            header=ZipInfo(item.relative_to(directory).as_posix(),(2026,12,3,0,0,0))
            header.create_system=3
            header.external_attr=0o100644<<16
            archive.writestr(header,item.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)

def verify(file, root):
    manifest=json.loads((root/"round5-manifest.json").read_text())
    with ZipFile(file) as archive:
        assert archive.testzip() is None
        for name,value in manifest["files"].items():
            assert sha256(archive.read(name)).hexdigest()==value, name
        assert b"const QA = false;" in archive.read("src/game.js")
    return {"file":file.name,"bytes":file.stat().st_size,"sha256":digest(file),"build":manifest}

items=[]
for dir,name in PAIRS:
    root=SOURCE/dir
    file=DEST/f"lostship-v070-round5-{name}.zip"
    if not file.exists():
        pack(root,file)
    items.append(verify(file,root))

themed=[item for item in items if "-candidate-" in item["file"]]
assert len(themed)==2
gameplay=("src/game.js","src/persistence.js","src/balance.js","src/art-catalog.js")
for name in gameplay:
    assert themed[0]["build"]["files"][name]==themed[1]["build"]["files"][name],name
c0=DEST.parent.parent/"quality-round4/packages/lostship-v070-round4-l6-cinematic.zip"
assert digest(c0)=="a842eae61b70cb3692b29f48a4e9cc9790242549f14633e941d74518585fa624"
(DEST/"index.json").write_text(json.dumps({"c0":{"file":c0.name,"sha256":digest(c0)},
    "packages":items,"candidateIdenticalGameplay":list(gameplay)},indent=2)+"\n")
(DEST/"SHA256SUMS").write_text("".join(f"{row['sha256']}  {row['file']}\n" for row in items))
print({row["file"]:row["sha256"] for row in items})
