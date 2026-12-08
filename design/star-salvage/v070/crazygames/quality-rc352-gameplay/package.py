"""Isolate two mechanism trials from the immutable RC3.4.9 game."""
import argparse
import importlib.util
import json
import re
from pathlib import Path

ROOT=Path(__file__).parent
spec=importlib.util.spec_from_file_location("fixed_build",ROOT.parent/"quality-rc351-playability/package.py")
fixed=importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixed)

RULE='        r5Balance: "L7C2",'
AFTER_LEVEL_PICK='''    return picks;
  }
  function round2Label(chinese, english) {'''
TRIALS={
    "d2-triage": (
        '''      return picks;
    }
    const ordinary = available.filter((option) =>''',
        '''      if (runRules().rc352Trial === "d2-triage" && g.time >= 180 && g.time < 840 &&
          g.p.hp / g.p.maxhp < .65) add({ id: "repair", kind: "bonus", level: 0, rc352Triage: true });
      return picks;
    }
    const ordinary = available.filter((option) =>'''),
    "d3-pair": (
        AFTER_LEVEL_PICK,
        '''    if (runRules().rc352Trial === "d3-pair" && !g.upgradeSource &&
        g.time >= 150 && g.time < 720 && picks.length === 3 &&
        (picks[2].kind === "active" || picks[2].kind === "passive") &&
        !picks[2].defenseRecommended && !picks[2].firepowerRecommended) {
      // An installed weapon can justify one early partner option in the existing choice.
      const committed = EVO.filter(([weapon, support]) =>
        !g.evolved[weapon] && (g.active[weapon] || 0) >= 3 && (g.passive[support] || 0) < 3)
        .sort(([a, p], [b, q]) => (g.active[b] - g.active[a]) ||
          (g.passive[q] || 0) - (g.passive[p] || 0));
      const pair = committed.find(([, support]) => !excluded.includes(support) &&
        ordinary.some(card => card.id === support) && !picks.some(card => card.id === support));
      if (pair) picks[2] = {...ordinary.find(card => card.id === pair[1]), rc352Partner: true};
    }
    return picks;
  }
  function round2Label(chinese, english) {'''),
    "d3-bridge": (
        AFTER_LEVEL_PICK,
        '''    if (runRules().rc352Trial === "d3-bridge" && !g.upgradeSource &&
        g.time >= 180 && g.time < 750 && picks.length === 3 &&
        (picks[2].kind === "active" || picks[2].kind === "passive") &&
        !picks[2].defenseRecommended && !picks[2].firepowerRecommended) {
      const paths = FUSION.flatMap(([a, b, fusion]) => {
        if (g.fused[fusion] || Boolean(g.evolved[a]) === Boolean(g.evolved[b])) return [];
        const weapon = g.evolved[a] ? b : a;
        const [, support] = EVO.find(([id]) => id === weapon);
        return [{weapon, support, rank: g.active[weapon] || 0}];
      }).sort((a, b) => b.rank - a.rank);
      for (const {weapon, support, rank} of paths) {
        const id = rank < 2 ? weapon : (g.passive[support] || 0) < 2 ? support : null;
        if (!id || excluded.includes(id) || picks.some(card => card.id === id)) continue;
        const match = ordinary.find(card => card.id === id);
        if (match) {
          picks[2] = {...match, rc352Partner: true};
          break;
        }
      }
    }
    return picks;
  }
  function round2Label(chinese, english) {'''),
}


def assemble(parent,variant):
    game=parent["src/game.js"].decode()
    edits=[(RULE,RULE+'\n        rc352Trial: window.SurvivorBuild.rc352Trial,'),TRIALS[variant]]
    for before,after in edits:
        game=fixed.swap(game,before,after)
    recovered=game
    for before,after in reversed(edits):
        recovered=fixed.swap(recovered,after,before)
    assert recovered.encode()==parent["src/game.js"]
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=f"0.7.0-rc3.5.2-{variant}",review="RC3.5.2 experiment",
                    rc352Trial=variant,parentSha256=fixed.BASE_SHA)
    identity={key:value for key,value in manifest.items() if key!="files"}
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
        parent["index.html"].decode())
    assert count==1
    changes={"src/game.js":game.encode(),"index.html":index.encode()}
    manifest["files"].update({name:fixed.digest(data) for name,data in changes.items()})
    changes["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**changes}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("variant",choices=TRIALS)
    cli.add_argument("target",type=Path)
    mode=cli.add_mutually_exclusive_group()
    mode.add_argument("--stage",action="store_true")
    mode.add_argument("--check",action="store_true")
    args=cli.parse_args()
    assert fixed.digest(fixed.BASE.read_bytes())==fixed.BASE_SHA
    original=fixed.members(fixed.BASE)
    members=assemble(original,args.variant)
    assert {name for name in members if members[name]!=original[name]}=={
        "index.html","src/game.js","round5-manifest.json"}
    if args.stage:
        for name,data in members.items():
            file=args.target/name
            file.parent.mkdir(parents=True,exist_ok=True)
            file.write_bytes(data)
    else:
        if not args.check:
            fixed.write_zip(args.target,members)
        assert fixed.members(args.target)==members
        print(fixed.digest(args.target.read_bytes()),args.target.name)


if __name__=="__main__":
    main()
