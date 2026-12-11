"""Build an opening-only polish candidate from the immutable RC3.5.3 B ZIP."""
import argparse
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).parent
PARENT = ROOT.parent / "quality-rc353-power-steps/packages/lostship-rc3.5.3-b.zip"
PARENT_SHA = "f86a5f5b679c28b8d9df44183d5114cfe7af359ebd3495f244f09414b7c31acb"
spec = importlib.util.spec_from_file_location("fixed", ROOT.parent / "quality-rc351-playability/package.py")
fixed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixed)

HELPERS = """  function stepPlus(game = g) {
    return runRules(game).rc354Tune === 1 && game?.r5?.phase === "standard" &&
      game.time < 180;
  }

  function stepPlusWeight(game = g) {
    return stepPlus(game) ? clamp((180 - game.time) / 60, 0, 1) : 0;
  }

  function stepPlusCard(option) {
    if (!option) return "";
    const hull = g.p.hp/g.p.maxhp;
    if (option.id === "repair") return round2Label("放弃本次装备强化", "Trade this upgrade for repairs");
    if (hull < .73 && ["shield", "armor", "repairpod"].includes(option.id))
      return round2Label("可补船体防护", "Cover your defences");
    if (option.rc353Supply) return round2Label("适配当前装备", "Fits your loadout");
    if (option.kind === "active" && growthFirearms.includes(option.id)) {
      if (g.active[option.id] && [2,3,5].includes(option.level))
        return round2Label("武器关键等级", "Weapon breakpoint");
      if (!g.active[option.id] && growthFirearms.filter(id=>g.active[id]).length===1)
        return round2Label("扩充攻击覆盖", "Broader attack coverage");
    }
    return "";
  }
"""

EDITS = [
    ('  function stepBand(time) {', HELPERS + '\n  function stepBand(time) {'),
    ('        rc353Trial: window.SurvivorBuild.rc353Trial,',
     '''        rc353Trial: window.SurvivorBuild.rc353Trial,
        rc354Tune: window.SurvivorBuild.rc354Tune,'''),
    ('''    const identity=rules.rc353Trial ? "r5.3-steps-"+rules.rc353Trial : version;''',
     '''    const identity=rules.rc354Tune===1 ? "r5.3.4-b-plus" :
      rules.rc353Trial ? "r5.3-steps-"+rules.rc353Trial : version;'''),
    ('''      (rules.rc353Trial !== undefined &&''',
     '''      (rules.rc354Tune !== undefined && (rules.rc354Tune!==1 || rules.rc353Trial!=="b")) ||
      (rules.rc353Trial !== undefined &&'''),
    ('''    if (!tuning || g.time < tuning.supportAt || g.time >= 760 || g.upgradeSource ||''',
     '''    const opening = stepPlus();
    if (!tuning || g.time < (opening ? 79 : tuning.supportAt) || g.time >= 760 || g.upgradeSource ||'''),
    ('''    if (g.time >= tuning.bridgeAt) for (const {weapon, support, rank, fit} of compatible) {''',
     '''    if (g.time >= (opening ? 156 : tuning.bridgeAt)) for (const {weapon, support, rank, fit} of compatible) {'''),
    ('''    const repairThreshold = r5Balance() ? .39 : lateRule("recommend") ? .60 : .35;''',
     '''    const earlyRepair = stepPlus() && g.time>=105 && !g.upgradeSource;
    const repairThreshold = earlyRepair ? .47 : r5Balance() ? .39 : lateRule("recommend") ? .60 : .35;'''),
    ('''      if (tuning && g.time >= 130 && g.time < 840 && g.p.hp/g.p.maxhp < tuning.triage)''',
     '''      const opening=stepPlus();
      if (tuning && g.time >= (opening ? 114 : 130) && g.time < 840 &&
          g.p.hp/g.p.maxhp < (opening ? .69 : tuning.triage))'''),
    ('''        const underPressure=tuning && g.time>=70 && g.time<620 && g.p.hp/g.p.maxhp < tuning.triage &&
          !g.active.shield && !g.fused.ionbastion && !g.active.repairpod;''',
     '''        const opening=stepPlus();
        const underPressure=tuning && g.time>=(opening ? 41 : 70) && g.time<620 &&
          g.p.hp/g.p.maxhp < (opening ? .73 : tuning.triage) &&
          !g.active.shield && !g.fused.ionbastion && !g.active.repairpod &&
          (!opening || !picks.some(o=>["shield","armor","repair","repairpod"].includes(o.id)));'''),
    ('''    window.SurvivorRC3?.cards($("upgradeList"),rc3Data());
    r3CardPreviews();''',
     '''    window.SurvivorRC3?.cards($("upgradeList"),rc3Data());
    if(stepPlus()) for(const card of $("upgradeList").querySelectorAll("[data-pick]")){
      const tip=stepPlusCard(g.presented[Number(card.dataset.pick)]);
      const type=card.querySelector(".type-label");
      if (tip && type) type.insertAdjacentHTML("afterbegin",
        '<small class="rc354-tip" style="display:block;color:#bce8ef;font-size:11px;line-height:1.2;margin-bottom:3px">'+tip+'</small>');
    }
    r3CardPreviews();'''),
    ('''    return Math.round(standard * (1 - round2WeakDiscount(level)) * xp);''',
     '''    const openingXp = 1 - .027 * stepPlusWeight() * clamp((g.time-42)/25,0,1);
    return Math.round(standard * (1 - round2WeakDiscount(level)) * xp * openingXp);'''),
    ('''    amount *= stepDamageScale(stepStandard(),g.time);''',
     '''    amount *= stepDamageScale(stepStandard(),g.time) * (1 - .105 * stepPlusWeight());'''),
    ('''        speed *= tuning.earlyChase + (1-tuning.earlyChase)*clamp((g.time-220)/400,0,1);''',
     '''        speed *= tuning.earlyChase + (1-tuning.earlyChase)*clamp((g.time-220)/400,0,1) -
          .035*stepPlusWeight();'''),
    ('''            enemy.x += (enemy.x-g.p.x)/separation*tuning.separation;
            enemy.y += (enemy.y-g.p.y)/separation*tuning.separation;''',
     '''            const opening=stepPlusWeight();
            const escape=tuning.separation+7*opening;
            enemy.x += (enemy.x-g.p.x)/separation*escape;
            enemy.y += (enemy.y-g.p.y)/separation*escape;
            if(opening && enemy.charge<=0)
              enemy.recovery=Math.max(enemy.recovery || 0,.24*opening);'''),
]


def build(parent):
    original = parent["src/game.js"]
    source = original.decode()
    for old, new in EDITS:
        source = fixed.swap(source, old, new)
    reverse = source
    for old, new in reversed(EDITS):
        reverse = fixed.swap(reverse, new, old)
    assert reverse.encode() == original

    manifest = json.loads(parent["round5-manifest.json"])
    manifest.update(version="0.7.0-rc3.5.4-b-plus", review="RC3.5.4 independent",
                    rc354Tune=1, parentSha256=PARENT_SHA,
                    researchBase="2d4ed68db4c193b2b63c3c400a9d235f2c2d86b9",
                    ruleSource=fixed.digest(source.encode()))
    identity={k:v for k,v in manifest.items() if k!="files"}
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
        parent["index.html"].decode())
    assert count==1
    changes={"src/game.js":source.encode(),"index.html":index.encode()}
    manifest["files"].update({name:fixed.digest(data) for name,data in changes.items()})
    changes["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**changes}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("target",type=Path)
    mode=cli.add_mutually_exclusive_group()
    mode.add_argument("--stage",action="store_true")
    mode.add_argument("--check",action="store_true")
    args=cli.parse_args()
    assert fixed.digest(PARENT.read_bytes())==PARENT_SHA
    parent=fixed.members(PARENT)
    candidate=build(parent)
    assert parent.keys()==candidate.keys()
    assert {k for k in parent if parent[k]!=candidate[k]}=={"src/game.js","index.html","round5-manifest.json"}
    if args.stage:
        for name,data in candidate.items():
            path=args.target/name
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
    else:
        if not args.check:
            fixed.write_zip(args.target,candidate)
        assert fixed.members(args.target)==candidate
        print(fixed.digest(args.target.read_bytes()),args.target.name)


if __name__=="__main__":
    main()
