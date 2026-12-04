"""Freeze two icon-only review candidates from the approved RC3.1 ZIP."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import struct
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
PARENT = HERE.parent / "quality-rc31-ui/packages/lostship-v070-rc3.1.zip"
PARENT_SHA = "bf4f2bdfaee9dc7358b70b5968ee7a15e6d6256718da6ee5be53e81c29ac365b"
BASELINE = "86313fc"
OUT = HERE / "packages"
IDS = ("cannon", "drone", "arc")
SIZES = (16, 24, 32, 64, 96, 128)
VARIANTS = {"a": "lostship-v070-rc3.2-weapons.zip", "b": "lostship-v070-rc3.2-weapons-b.zip"}
CHANGED = {"index.html", "src/rc3-ui.js", "round5-manifest.json"}
JS_IDENTITY = re.compile(rb"window\.SurvivorBuild = (\{[^\n]+\});")


def digest(data):
    return sha256(data).hexdigest()


def replace_once(data, old, new):
    if data.count(old) != 1:
        raise ValueError(f"Expected one RC3.1 anchor: {old[:90]}")
    return data.replace(old, new)


def patch_ui(content):
    original = b'    const grid = size <= 32 ? 32 : 64;'
    routing = (HERE / "weapon-routing.js").read_bytes()
    content = replace_once(content, original, routing.rstrip() + b"\n" + original)
    marker = b"  const icon = (id,size=32) => {"
    setup = b"""  const rc32Weapons = new Set(window.SurvivorBuild.iconScope);
  const rc32File = (id,grid) => "./assets/rc32/"+id+"-"+grid+".png";
  const rc32CardGrid = () => matchMedia("(max-width:799px), (max-height:530px)").matches ? 64 :
    matchMedia("(min-height:800px)").matches ? 128 : 96;
  window.addEventListener("resize", () => {
    const grid = rc32CardGrid();
    for (const img of document.querySelectorAll("#upgradeList img[data-rc32-card]")) {
      img.setAttribute("src",rc32File(img.dataset.rc32Id,grid));
    }
  });
  const hud = document.getElementById("loadout");
  new MutationObserver(() => {
    for (const img of hud.querySelectorAll("img[data-rc32-id]")) {
      img.setAttribute("src",rc32File(img.dataset.rc32Id,16));
    }
  }).observe(hud,{childList:true});
"""
    content = replace_once(content, marker, setup + marker)
    # The custom property is consumed from src/rc31.css, so its relative URL starts there.
    content = replace_once(content, b'url("./assets/a01/', b'url("../assets/a01/')
    old = b"          icon(id,64)+'<strong>'+label(data,id)+'</strong></button></li>';"
    new = b"          icon(id,rc32Weapons.has(id) ? 32 : 64)+'<strong>'+label(data,id)+'</strong></button></li>';"
    return replace_once(content, old, new)


def png_entries(variant, art):
    images = {}
    for weapon in IDS:
        for size in SIZES:
            file = HERE / "review/art" / weapon / variant / f"{size}.png"
            content = file.read_bytes()
            assert content[:8] == b"\x89PNG\r\n\x1a\n"
            assert struct.unpack(">IIBB", content[16:26]) == (size, size, 8, 6), file
            assert digest(content) == art[f"{weapon}/{variant}/{size}"]["sha256"], file
            images[f"assets/rc32/{weapon}-{size}.png"] = content
    return images


def payload(parent, variant, art):
    meta = json.loads(parent.read("round5-manifest.json"))
    meta.update(version="0.7.0-rc3.2" if variant == "a" else "0.7.0-rc3.2-b",
                review="RC3.2", baseline=BASELINE, parentSha256=PARENT_SHA,
                iconSet=variant.upper(), iconScope=list(IDS))
    identity = {key: value for key, value in meta.items() if key != "files"}
    # Inherit combat source identity from RC3.1 and independently pin revised artwork/UI.
    identity["iconSource"] = digest((HERE / "art-manifest.json").read_bytes() +
                                    (HERE / "weapon-routing.js").read_bytes() + Path(__file__).read_bytes())
    meta.update(identity)
    inputs = png_entries(variant, art)
    index = parent.read("index.html")
    inputs["index.html"] = JS_IDENTITY.sub(
        lambda _: b"window.SurvivorBuild = " + json.dumps(identity, separators=(",", ":")).encode() + b";",
        index, count=1)
    assert inputs["index.html"] != index
    inputs["src/rc3-ui.js"] = patch_ui(parent.read("src/rc3-ui.js"))
    meta["files"].update({name: digest(data) for name, data in sorted(inputs.items())})
    inputs["round5-manifest.json"] = (json.dumps(meta, indent=2) + "\n").encode()
    return inputs, identity


def write_bundle(parent, target, inputs):
    with ZipFile(target, "x", ZIP_DEFLATED, compresslevel=9) as output:
        for name in sorted(set(parent.namelist()) | set(inputs)):
            data = inputs[name] if name in inputs else parent.read(name)
            entry = ZipInfo(name, (2026, 12, 4, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            output.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def inspect(parent, target, inputs, identity):
    with ZipFile(target) as bundle:
        names = bundle.namelist()
        assert bundle.testzip() is None and len(names) == len(set(names))
        assert set(names) == set(parent.namelist()) | set(inputs)
        assert set(inputs) & set(parent.namelist()) == CHANGED
        for name in names:
            expected = inputs[name] if name in inputs else parent.read(name)
            assert bundle.read(name) == expected, name
        expanded = sum(info.file_size for info in bundle.infolist())
        assert expanded < 20_000_000
    return {"file": target.name, "sha256": digest(target.read_bytes()), "bytes": target.stat().st_size,
            "uncompressedBytes": expanded, "unchangedParentEntries": len(parent.namelist()) - len(CHANGED),
            "build": identity}


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--verify", action="store_true")
    cli.add_argument("--output", type=Path, default=OUT)
    args = cli.parse_args()
    assert digest(PARENT.read_bytes()) == PARENT_SHA
    samples = json.loads((HERE / "art-manifest.json").read_text(encoding="utf-8"))
    assert len(samples) == len(IDS) * len(SIZES) * len(VARIANTS)
    for weapon in IDS:
        for size in SIZES:
            assert samples[f"{weapon}/a/{size}"]["sha256"] != samples[f"{weapon}/b/{size}"]["sha256"]
    args.output.mkdir(parents=True, exist_ok=True)
    records = []
    with ZipFile(PARENT) as parent:
        for variant, name in VARIANTS.items():
            target = args.output / name
            inputs, identity = payload(parent, variant, samples)
            if not args.verify:
                write_bundle(parent, target, inputs)
            records.append(inspect(parent, target, inputs, identity))
    sums = "".join(f"{item['sha256']}  {item['file']}\n" for item in records)
    index = args.output / "identity.json"
    checksums = args.output / "SHA256SUMS"
    if args.verify:
        assert records == json.loads(index.read_text())
        assert sums == checksums.read_text()
    else:
        index.write_text(json.dumps(records, indent=2) + "\n")
        checksums.write_text(sums)
    print(sums, end="")


if __name__ == "__main__":
    main()
