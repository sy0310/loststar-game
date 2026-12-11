#!/usr/bin/env python3
"""Consolidate same-seed combat comparisons from runtime runs."""
import argparse
import json
import subprocess
import zipfile
from pathlib import Path

from audit import sha

TARGETED = {"blastwheel", "eventhorizon", "mix-rings"}
REAL_DAMAGE = {
    "cannon": "pulse", "hunterswarm": "drone", "thunderhive": "thunderhive",
    "mix-escort": "ionbastion", "mix-rings": "eventhorizon",
}
GROUPS = ("full-cn", "full-en", "signed-reference", "historical-completion", "final-views",
          "final-motion", "final-webkit", "final-paint")


def read(path):
    return json.loads(path.read_text())


def activities(weapon, trial):
    events = trial["events"]
    state = trial["state"]
    if weapon in {"shield", "reactiveaegis", "ionbastion", "mix-escort"}:
        assert state["blocks"] > 0, f"{weapon}: no actual shield block"
    if weapon == "repairpod":
        assert state["repaired"] > 0, "Repair pod did not restore hull"
    elif weapon != "shield":
        expected = REAL_DAMAGE.get(weapon, weapon)
        assert state["damage"].get(expected, 0) > 0, f"{weapon}: no actual damage"
    chains = [item for item in events if item["kind"] == "chain"]
    blasts = [item for item in events if item["kind"] == "blast"]
    pulls = [item for item in events if item["kind"] == "pull"]
    rails = [item for item in events if item["kind"] == "rail"]
    hits = [item for item in events if item["kind"] == "hive-hit"]
    for item in pulls:
        assert 0 < item["pull"] <= item["distance"] < item["radius"]
    if weapon in {"arc", "chainstorm", "thunderhive", "mix-escort"}:
        assert chains, f"{weapon}: no chain traced"
    if weapon in {"thunderhive", "mix-escort"}:
        first = [item for item in chains if item["source"] == "thunderhive" and item["index"] == 0]
        assert first and all(
            any(hit["time"] == item["time"] and hit["target"] == item["hit"] and
                [hit["x"], hit["y"]] == item["from"] for hit in hits)
            for item in first)
    if weapon in {"kaleidoscope", "eventhorizon", "mix-rings"}:
        assert state["refractions"] > 0, f"{weapon}: no legitimate refraction triggered"
    if weapon in {"gravity", "collapse", "eventhorizon", "mix-rings"}:
        assert pulls, f"{weapon}: no pull traced"
    if weapon in {"eventhorizon", "mix-rings"}:
        closed = [item for item in blasts if item["presentation"] == "collapse"]
        assert closed and all(
            any(other["presentation"] == "deploy" and other["x"] == item["x"] and other["y"] == item["y"]
                and other["time"] < item["time"] for other in blasts)
            for item in closed)
    if weapon == "blastwheel":
        assert blasts and all(item["presentation"]["index"] in range(8) for item in blasts)
    if weapon in {"ionbastion", "mix-escort"}:
        assert any(item["kind"]=="recharge" for item in events)
        assert any(item["counter"] for item in rails) and any(not item["counter"] for item in rails)
    return {"damage": state["damage"], "blocks": state["blocks"], "repair": state["repaired"],
            "refractions":state["refractions"], "chains":len(chains), "pulses":len(blasts),
            "pulls":len(pulls), "railShots":len(rails),
            "atlasFiles": len({item["sample"][1] for item in trial["atlasDraws"].values()})}


def decoded_frames(path):
    return subprocess.check_output(
        ("ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-f", "framemd5", "-"))


def compare(group, before, after, full, runs):
    assert before["size"] == after["size"]
    assert before["engine"] == after["engine"]
    assert before["runtime"]["locale"] == after["runtime"]["locale"]
    assert list(before["trials"]) == list(after["trials"])
    assert not before["errors"] and not after["errors"], (before["errors"], after["errors"])
    rows = []
    for key, trial in after["trials"].items():
        old = before["trials"][key]
        assert not trial.get("failure") and not old.get("failure"), (key, trial.get("failure"), old.get("failure"))
        name, density = key.rsplit("-",1)
        assert old["stateHash"] == trial["stateHash"], f"{group}: changed battle at {key}"
        assert old["eventHash"] == trial["eventHash"], f"{group}: changed events at {key}"
        assert old["prepared"] == trial["prepared"], f"{group}: changed legal path at {key}"
        draw_differs = old["renderHash"] != trial["renderHash"]
        pixels_match = None
        if full and draw_differs:
            folder = runs / group / "films"
            suffix = "-390-844-1-chromium-normal-violet"
            pixels_match = decoded_frames(folder / (before["target"] + suffix) / (key + ".mp4")) == decoded_frames(
                folder / (after["target"] + suffix) / (key + ".mp4"))
        if draw_differs and name not in TARGETED:
            assert old["atlasDraws"] == trial["atlasDraws"] and old["geometrySamples"] == trial["geometrySamples"], (
                f"{group}: unrelated atlas or geometry changed at {key}")
            if full:
                assert pixels_match, f"{group}: unrelated rendered pixels changed at {key}"
        if full and name in TARGETED and density == "dense":
            assert pixels_match is False, f"{group}: missing visible correction at {key}"
        row = {"weapon": name, "density": density, "phase":group, "viewport": after["size"],
               "engine": after["engine"],"motion": after["quiet"],
               "frameCount": trial["inputs"]["frames"], "actualBattleMatches": True,
               "drawFingerprintChanged": draw_differs, "decodedPixelsMatch": pixels_match}
        if full:
            row.update(activities(name, trial))
        if name == "blastwheel":
            row["ignitionSamples"] = [src["atlasDraws"].get("fu02_ignition",{}).get("calls",0) for src in (old,trial)]
        if name == "eventhorizon":
            row["wellArcSegments"] = [sum(arcs for arcs, _ in src["geometrySamples"]) for src in (old,trial)]
        rows.append(row)
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runs",type=Path,required=True)
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--earlier",type=Path)
    args=parser.parse_args()
    comparisons = {}
    diagnostics = {}
    paths = {}
    for group in GROUPS:
        available={}
        for file in sorted((args.runs/group).glob("*.json")):
            if file.name.startswith("."):
                continue
            run=read(file)
            paths[f"{group}/{file.name}"]=file
            lookup=(tuple(run["size"]),run["engine"],run["quiet"],run["target"])
            available[lookup]=run
            diagnostics[f"{group}/{file.name}"]={
                "build":run["runtime"]["build"],"viewport":run["size"], "mode":run["quiet"],
                "palette":run["paint"], "trials":len(run["trials"]),
                "failures":{key:trial["failure"] for key,trial in run["trials"].items() if trial.get("failure")},
                "errors":run["errors"],
            }
        for lookup, original in available.items():
            if not original["target"].startswith("r52-"):
                continue
            candidate=available.get((*lookup[:-1],original["target"].replace("r52-","vfx2-")))
            if candidate:
                comparisons[f"{group}/{original['target']}/{'x'.join(map(str, original['size']))}/{original['quiet']}"] = compare(
                    group,original,candidate,group.startswith("full-"),args.runs)
    for channel in ("cn","en"):
        key=f"full-{channel}/r52-{channel}/390x844x1/normal"
        assert len(comparisons[key])==46, key
    args.out.mkdir(parents=True,exist_ok=True)
    results={"status":"PENDING_CREATOR_VFX_REVIEW","comparisons":comparisons,"diagnostics":diagnostics}
    (args.out/"matrix.json").write_text(json.dumps(results,ensure_ascii=False,indent=2)+"\n")
    if args.earlier:
        for group in ("historical","compat","viewport","paint","quiet","webkit","contacts"):
            for file in (args.earlier/group).glob("*.json"):
                if not file.name.startswith("."):
                    paths[f"diagnostic-before-final/{group}/{file.name}"]=file
    with zipfile.ZipFile(args.out/"runtime-traces.zip","w",zipfile.ZIP_DEFLATED,compresslevel=8) as bundle:
        for name,file in sorted(paths.items()):
            bundle.write(file,name)
    print(f"{len(comparisons)} paired suites and {sum(map(len,comparisons.values()))} same-state simulations")
    print("Trace archive audit SHA-256:",sha((args.out/"runtime-traces.zip").read_bytes()))


if __name__ == "__main__":
    main()
