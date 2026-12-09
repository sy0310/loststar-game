"""Verify paired combat against RC3.6.0 and report only the payout policy change."""
import argparse
import gzip
import json
from pathlib import Path
from statistics import median

HERE = Path(__file__).resolve().parent
MODES = ("easy", "standard", "hard")
CHECKPOINTS = (60, 180, 300, 600, 900)
POLICY = json.loads((HERE / "difficulty.json").read_text())


def rows(raw):
    entries = [json.loads(line) for line in raw.splitlines()]
    keyed = {(row["seed"], row["profile"], row["policy"]): row for row in entries}
    assert len(keyed) == len(entries) == 16
    return keyed


def parts_stats(samples, current, previous):
    if not samples:
        return {"n": 0}
    return {
        "n": len(samples),
        "rawPartsPerMinute": round(median(parts * 60 / seconds for parts, seconds in samples), 2),
        "candidatePartsPerMinute": round(median((parts * current // 100) * 60 / seconds for parts, seconds in samples), 2),
        "priorPartsPerMinute": round(median((parts * previous // 100) * 60 / seconds for parts, seconds in samples), 2),
    }


def run(source):
    archive = HERE / "evidence"
    pairs = {}
    for mode in MODES:
        target = archive / f"model-{mode}.ndjson.gz"
        if source:
            raw = (source / f"{mode}.ndjson").read_bytes()
            target.write_bytes(gzip.compress(raw, mtime=0))
        else:
            raw = gzip.decompress(target.read_bytes())
        observed = rows(raw)
        historical = rows(gzip.decompress((HERE.parent / "quality-rc360-global" / "evidence" /
                                           f"model-{mode}.ndjson.gz").read_bytes()))
        assert observed.keys() == historical.keys()
        for key, value in observed.items():
            earlier = historical[key]
            assert value["rule"].replace("r6.0-v2-", "r6.0-v1-") == earlier["rule"]
            assert {k: v for k, v in value.items() if k != "rule"} == {
                k: v for k, v in earlier.items() if k != "rule"
            }, key
        pairs[mode] = observed

    common = set.intersection(*(set(group) for group in pairs.values()))
    assert all(len(group) == len(common) == 16 for group in pairs.values())
    stages = {
        t: sorted(key for key in common if all(str(t) in group[key]["milestones"] for group in pairs.values()))
        for t in CHECKPOINTS
    }
    result = {"matchedCombat": sum(map(len, pairs.values())), "commonSeedStrategies": len(common),
              "source": "Real game update loop, seeded model driver. Checkpoint rewards are projections.",
              "byDifficulty": {}}
    for mode, group in pairs.items():
        current = POLICY["modes"][mode]["rewardPercent"]
        previous = next(iter(POLICY["legacyRewards"].values()))[mode]

        def stats(samples):
            return parts_stats(samples, current, previous)

        final = [(row["credits"], row["end"]) for row in group.values()]
        result["byDifficulty"][mode] = {
            "candidatePercent": current,
            "priorPercent": previous,
            "allRunsAtEnd": stats(final),
            "atEndByStrategy": {name: stats([(row["credits"], row["end"])
                                             for row in group.values() if row["profile"] == name])
                                for name in sorted({row["profile"] for row in group.values()})},
            "sharedSurvivors": {str(t): stats([(group[key]["milestones"][str(t)]["credits"], t)
                                             for key in cohort]) for t, cohort in stages.items()},
            "milestoneCoverage": {str(t): sum(str(t) in row["milestones"] for row in group.values())
                                  for t in CHECKPOINTS},
        }
    serialized = json.dumps(result, indent=2, ensure_ascii=False) + "\n"
    report = archive / "economy.json"
    if source:
        report.write_text(serialized)
    else:
        assert report.read_text() == serialized
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record-models", type=Path)
    args = parser.parse_args()
    print(json.dumps(run(args.record_models), indent=2))
