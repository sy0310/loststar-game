#!/usr/bin/env python3
"""Verify signed asset mapping and isolate preserved gameplay from visual differences."""
import argparse
import json
from collections import Counter
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from sources import HERE, compare, git_blob, load, read_sources, sha
from audit import PACKS

DENSITIES = ("ordinary", "dense")
COMPAT_MIX = ("mix-rings", "mix-escort")
WEAPON_SOUND = {
    "cannon": ("cannon",), "drone": ("drone",), "arc": ("arc",),
    "missile": ("missile",), "blade": ("blade",), "shield": ("shield",),
    "prism": ("prism",), "gravity": ("gravity",), "repairpod": (),
    "piercebeam": ("cannon",), "hunterswarm": ("drone",), "chainstorm": ("arc",),
    "meteorbarrage": ("missile",), "spiralsaw": ("blade",), "reactiveaegis": ("shield",),
    "kaleidoscope": ("prism",), "collapse": ("gravity",),
    "thunderhive": ("arc", "drone"), "blastwheel": ("blade",),
    "eventhorizon": ("gravity", "prism"), "ionbastion": ("cannon", "shield"),
}
SPECIAL = {"shield": "blocks", "repairpod": "repaired"}
RANDOM_AND_RULES = ("stateHash", "eventHash", "soundHash", "prepared")
def archive_reports(logs):
    reports = {}
    for path in sorted(logs):
        data = json.loads(path.read_text())
        assert not data["errors"], (path, data["errors"])
        assert data["trials"], path
        for key, trial in data["trials"].items():
            assert not trial.get("failure"), (path, key, trial.get("failure"))
        reports[data["target"]] = data
    return reports


def counts(trial):
    end = trial["state"]
    return {
        "damage": {key: round(value, 3) for key, value in end["damage"].items()},
        "shots": end["shots"], "blocks": end["blocks"], "repair": round(end["repaired"], 4),
        "cues": dict(Counter(cue for _, cue, _ in trial["sounds"])),
        "eventKinds": dict(Counter(event["kind"] for event in trial["events"])),
    }


def check_cues(row, trial):
    id = row["id"]
    if id in SPECIAL:
        assert trial["state"][SPECIAL[id]] > 0, id
    else:
        assert trial["state"]["damage"], id
    sound = {cue for _, cue, _ in trial["sounds"]}
    assert set(WEAPON_SOUND[id]) <= sound, (id, sound)
    assert trial["sound"]["peak"] > .01, (id, trial["sound"]["peak"])


def sprites_eq(left, right, only):
    for atlas in only:
        old, new = left["atlasDraws"].get(atlas), right["atlasDraws"].get(atlas)
        if not old or not new or (old["calls"], old["firstFrame"]) != (new["calls"], new["firstFrame"]):
            return False
        p0, path0, rect0, alpha0, blend0, matrix0 = old["sample"]
        p1, path1, rect1, alpha1, blend1, matrix1 = new["sample"]
        # Compare local position and rotation. The portrait safe margins shrink
        # the drawing canvas without scaling the world.
        dw = (left["logicalSize"][0] - right["logicalSize"][0]) / 2
        dh = (left["logicalSize"][1] - right["logicalSize"][1]) / 2
        close = lambda a,b: abs(a-b) < 1e-6
        axis = lambda a,b,d: close(a,b) or abs(a-b-d) <= 1
        if (path0, rect0, blend0, p0[0], p0[3], p0[5]) != (path1, rect1, blend1, p1[0], p1[3], p1[5]):
            return False
        if not (close(alpha0, alpha1) and close(p0[4],p1[4]) and close(p0[6],p1[6])):
            return False
        if not (axis(p0[1],p1[1],dw) and axis(p0[2],p1[2],dh)):
            return False
        if not all(close(a,b) for a,b in zip(matrix0[:4],matrix1[:4])):
            return False
        if not (axis(matrix0[4],matrix1[4],dw) and axis(matrix0[5],matrix1[5],dh)):
            return False
    return True


def normalize_labels(trial, offset):
    groups = []
    for sample in trial["labelSamples"]:
        groups.append([
            ([args[0] if str(args[0]).isdigit() else "<localized>", args[1] - offset[0], args[2] - offset[1]],
             alpha, font, color)
            for args, alpha, font, color in sample
        ])
    return groups


def verified_runtime(scratch, rows, originals):
    prior = archive_reports((scratch / "regression").glob("*.json"))
    historical = archive_reports(scratch.glob("final/historical-*/*.json"))
    current = archive_reports(scratch.glob("final/current/*.json"))["signed21-cn"]
    mixed = archive_reports(scratch.glob("final/current-mixed/*.json"))["signed21-cn"]
    current_en = prior["signed21-en"]
    matched = archive_reports(scratch.glob("matched/*.json"))["signed21-cn"]
    contact = archive_reports(scratch.glob("contact/*.json"))
    contact_matched = archive_reports(scratch.glob("contact-matched/*.json"))["signed21-cn"]
    webkit = archive_reports(scratch.glob("webkit/*.json"))
    assert len(historical) == 13
    assert set(webkit) == {"signed21-cn", "signed21-en"}
    check_count = 0
    for build, after in (("cn", current), ("en", current_en)):
        baseline = prior["previous-" + build]["trials"]
        combined = {**after["trials"], **(mixed["trials"] if build == "cn" else {})}
        assert combined.keys() == baseline.keys(), (build, combined.keys() ^ baseline.keys())
        for key, trial in combined.items():
            assert all(baseline[key][field] == trial[field] for field in RANDOM_AND_RULES), (build, key)
            check_count += 1
    for row in rows:
        id = row["id"]
        ref = historical[row["site"]]
        signoff_files = originals[row["site"]]
        proof = row["runtime"] = {}
        for src in ("originalFilm", "signedArchiveFilm", "approvalRecord"):
            row[src + "Sha256"] = sha(git_blob(row[src]))
        row["matchedIconFiles"] = len(row["members"]["icons"])
        assert all(row["files"][kind][entry]["signed"] == row["files"][kind][entry]["candidate-" + mode]
                   for kind in row["files"] for entry in row["files"][kind] for mode in ("cn", "en")), id
        assert len(set(row["audioEngine"].values())) == 1, id
        assert ref["icons"][id] == current["icons"][id] == current_en["icons"][id], id
        row["actualIconMapping"] = ref["icons"][id]
        row["smallIconsRestored"] = [Path(asset).name
            for asset, checks in row["files"]["icons"].items() if checks["signed"] != checks["previous-cn"]]
        art = {key for key, value in ref["catalog"].items()
               if value.get("src", "").removeprefix("./") in row["members"]["battleArt"]}
        assert art, id
        assert all(ref["catalog"][key] == current["catalog"][key] == current_en["catalog"][key]
                   for key in art), (id, art)
        row["registeredBattleAtlases"] = sorted(art)
        for crowd in DENSITIES:
            key = f"{id}-{crowd}"
            initial, after, same_rules = ref["trials"][key], current["trials"][key], matched["trials"][key]
            bonus = {}
            if id == "blastwheel":
                old_blast = contact[row["site"]]["trials"][key]
                match_blast = contact_matched["trials"][key]
                new_blast = contact["signed21-cn"]["trials"][key]
                assert old_blast["eventHash"] == match_blast["eventHash"]
                assert old_blast["stateHash"] == match_blast["stateHash"]
                bonus["contactCentresHistoricalRules"] = sum(e["kind"] == "blast" for e in old_blast["events"])
                bonus["contactCentresCandidateRules"] = sum(e["kind"] == "blast" for e in new_blast["events"])
            else:
                assert initial["eventHash"] == same_rules["eventHash"], key
            assert initial["stateHash"] == same_rules["stateHash"], key
            assert initial["soundHash"] == same_rules["soundHash"], key
            assert initial["geometrySamples"] == same_rules["geometrySamples"], key
            observed = art & (set(initial["atlasDraws"]) | set(same_rules["atlasDraws"]))
            assert sprites_eq(initial, same_rules, observed), (key,observed)
            offset = tuple((a-b)/2 for a,b in zip(initial["logicalSize"],same_rules["logicalSize"]))
            old_labels = normalize_labels(initial,offset)
            new_labels = normalize_labels(same_rules,(0,0))
            assert [len(s) for s in old_labels] == [len(s) for s in new_labels], key
            for left, right in zip(old_labels,new_labels):
                for (a,*style_a),(b,*style_b) in zip(left,right):
                    assert a[0] == b[0] and style_a == style_b, (key,a,b)
                    assert all(abs(x-y) <= 1 for x,y in zip(a[1:],b[1:])), (key,a,b)
            check_cues(row, initial)
            check_cues(row, after)
            proof[crowd] = {
                "signed": counts(initial), "portraitWithCurrentRules": counts(after),
                "legacyRulesMatchingStateEventsAndSound": True,
                "legacyRulesMatchingEffectGeometryAndHitLabels": True,
                "atlasesObserved": sorted(observed),
                "knownTuningChangesCueTiming": initial["soundHash"] != after["soundHash"],
                "audioPcmSha256": {"signed": initial["sound"]["pcmSha256"],
                                    "candidate": after["sound"]["pcmSha256"]},
                "peak": {"signed": initial["sound"]["peak"], "candidate": after["sound"]["peak"]},
                "file": f"media/{key}.mp4", **bonus
            }
        row["reviewStatus"] = "已恢复"
        row["soundStatus"] = "一致"
        for tag, member in (("small", f"assets/rc32/{id}-24.png"), ("display", f"assets/rc32/{id}-96.png")):
            filename = HERE / "icons" / f"{id}-{tag}.png"
            filename.parent.mkdir(exist_ok=True)
            filename.write_bytes(signoff_files[member])
        if len(row["smallIconsRestored"]) > 1:
            (HERE / "icons" / f"{id}-previous.png").write_bytes(
                (scratch / "site/previous-cn" / f"assets/rc32/{id}-24.png").read_bytes())
    return {"signedWeaponCount": len(rows), "signedPackages": len(historical),
            "pairedHistoricalRules": len(rows) * 2, "unchangedCurrentRules": check_count,
            "webkitIsolatedTrials": sum(len(r["trials"]) for r in webkit.values()),
            "status": "PENDING_CREATOR_REVIEW", "rows": rows}


def main(scratch):
    rows, originals = read_sources(scratch)
    identity = json.loads((HERE / "candidate/identity.json").read_text())
    final_files = {mode: load(HERE / "candidate" / item["file"], item["sha256"])
                   for mode,item in identity.items()}
    packs = {f"candidate-{mode}": files for mode,files in final_files.items()}
    for mode in ("cn","en"):
        packs[f"r52-{mode}"] = load(*PACKS["r52-" + mode])
        p = json.loads((HERE.parent / "candidate/identity.json").read_text())[mode]
        packs[f"previous-{mode}"] = load(HERE.parent / "candidate" / p["file"], p["sha256"])
    compare(rows, originals, packs)
    result = verified_runtime(scratch, rows, originals)
    dest = HERE / "evidence"
    (dest / "matrix.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    with ZipFile(dest / "browser-raw.zip","w",ZIP_DEFLATED,compresslevel=7) as bundle:
        for folder in ("final", "regression", "matched", "contact", "contact-matched", "webkit", "ui-regression"):
            for path in sorted((scratch / folder).rglob("*.json")):
                bundle.write(path, path.relative_to(scratch))
        bundle.write(scratch / "matched-rules.json", "matched-rules.json")
    for field in ("signedWeaponCount","signedPackages","pairedHistoricalRules","unchangedCurrentRules","webkitIsolatedTrials"):
        print(field,result[field])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scratch", type=Path)
    main(parser.parse_args().scratch)
