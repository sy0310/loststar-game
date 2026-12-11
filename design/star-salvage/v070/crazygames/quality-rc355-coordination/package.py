"""Build the C+ candidate by applying an auditable patch to the signed C reference."""
import argparse
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).parent
PARENT = ROOT.parent / "quality-rc353-power-steps/packages/lostship-rc3.5.3-c.zip"
PARENT_SHA = "be41c13baafc549daaf3b9296890d0eafb612f13704e85fbe99cc6830c10b71c"
spec = importlib.util.spec_from_file_location("fixed", ROOT.parent / "quality-rc351-playability/package.py")
fixed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixed)

HELPERS = """  function coordination(game = g) {
    return runRules(game).rc355Tune === 1 && game?.r5?.phase === "standard";
  }

  function waveRefill(tuning, time, band, budget) {
    if (!coordination() || band[2] || time < 200) return budget;
    const previous = stepBand(band[0] - 0.01);
    const lastBudget = previous[4] * tuning.release;
    const ramp = clamp((time - band[0]) / 16, 0, 1);
    return lastBudget + (budget - lastBudget) * ramp;
  }

  function waveIntervalScale(time) {
    const interval = time < 180 ? B.assault.earlySpawnScale : 1;
    if (!coordination()) return interval;
    const opening = 1 + (B.assault.earlySpawnScale - 1) * clamp((196 - time) / 24, 0, 1);
    // Whole formations still arrive together. Offset the batch-size changes in the cadence.
    const batch = time > 420 ? 1 + .20 * clamp((440 - time) / 20, 0, 1) :
      time > 240 ? 1 + .25 * clamp((260 - time) / 20, 0, 1) : 1;
    return opening * batch;
  }

  function contactClearance(tuning, time) {
    if (!coordination()) return time < 560 ? tuning.separation : 0;
    const opening = 1 - clamp((time - 88) / 82, 0, 1);
    return tuning.separation * clamp((660 - time) / 120, 0, 1) + 4 * opening;
  }

  function defenceGap(hull) {
    const shield = Boolean(g.active.shield || g.fused.ionbastion);
    const repair = Boolean(g.active.repairpod);
    return coordination() && g.time >= 46 && g.time < 740 &&
      ((!shield && !repair && hull < .75) || ((!shield || !repair) && hull < .60));
  }

  function coordinationCard(option) {
    if (!option) return "";
    if (option.id === "repair") return round2Label("本次升级改为紧急修复", "Trade this pick for hull repair");
    if (["shield","armor","repairpod"].includes(option.id) &&
        (option.defenseRecommended || g.p.hp < g.p.maxhp*.7))
      return round2Label("补足持续防护", "Strengthen lasting defence");
    if (option.rc353Supply) return round2Label("适配当前武装", "Builds on your loadout");
    if (option.kind === "active" && growthFirearms.includes(option.id) &&
        g.active[option.id] && [2,3,5].includes(option.level))
      return round2Label("武器关键等级", "Weapon breakpoint");
    return "";
  }
"""

EDITS = [
    ('  function stepBand(time) {', HELPERS + '\n  function stepBand(time) {'),
    ('        rc353Trial: window.SurvivorBuild.rc353Trial,',
     '''        rc353Trial: window.SurvivorBuild.rc353Trial,
        rc355Tune: window.SurvivorBuild.rc355Tune,'''),
    ('    const identity=rules.rc353Trial ? "r5.3-steps-"+rules.rc353Trial : version;',
     '''    const identity=rules.rc355Tune===1 ? "r5.3.5-c-plus" :
      rules.rc353Trial ? "r5.3-steps-"+rules.rc353Trial : version;'''),
    ('      (rules.rc353Trial !== undefined &&',
     '''      (rules.rc355Tune !== undefined && (rules.rc355Tune!==1 || rules.rc353Trial!=="c")) ||
      (rules.rc353Trial !== undefined &&'''),
    ('    return (start + (end - start) * order) * (release ? tuning.release : tuning.pressure);',
     '''    const budget = (start + (end - start) * order) * (release ? tuning.release : tuning.pressure);
    return waveRefill(tuning, time, band, budget);'''),
    ('(assaultCombat() && g.time < 180 ? B.assault.earlySpawnScale : 1) *',
     '(assaultCombat() ? waveIntervalScale(g.time) : 1) *'),
    ('''    if (g.time >= tuning.bridgeAt) for (const {weapon, support, rank, fit} of compatible) {''',
     '''    if (coordination()) {
      const nearlyReady = EVO.filter(([weapon, support]) =>
        g.active[weapon] >= 4 && !g.evolved[weapon] && g.passive[support] >= 3)
        .sort(([a,p], [b,q]) => g.active[b]+g.passive[q]-g.active[a]-g.passive[p]);
      for (const [weapon, support] of nearlyReady) {
        const offer = find(support) || find(weapon);
        if (!offer) continue;
        picks[2] = {...offer, rc353Supply:true};
        return;
      }
    }
    if (g.time >= tuning.bridgeAt) for (const {weapon, support, rank, fit} of compatible) {'''),
    ('''    const repairThreshold = r5Balance() ? .39 : lateRule("recommend") ? .60 : .35;''',
     '''    const earlyTriage = coordination() && g.time >= 100 && !g.upgradeSource;
    const repairThreshold = earlyTriage ? .39 + .07 * clamp((320 - g.time)/100,0,1)
      : r5Balance() ? .39 : lateRule("recommend") ? .60 : .35;'''),
    ('''      if (tuning && g.time >= 130 && g.time < 840 && g.p.hp/g.p.maxhp < tuning.triage)''',
     '''      if (tuning && g.time >= (coordination() ? 98 : 130) &&
          g.time < 840 && g.p.hp/g.p.maxhp < tuning.triage)'''),
    ('''        const underPressure=tuning && g.time>=70 && g.time<620 && g.p.hp/g.p.maxhp < tuning.triage &&
          !g.active.shield && !g.fused.ionbastion && !g.active.repairpod;
        const defense = picks.length === 2 ? lateRecommendation(candidates) ||
          (underPressure ? candidates.find(card=>card.id==="shield") ||
            candidates.find(card=>card.id==="repairpod" || card.id==="armor") : null) : null;''',
     '''        const underPressure=tuning && g.time>=70 && g.time<620 && g.p.hp/g.p.maxhp < tuning.triage &&
          !g.active.shield && !g.fused.ionbastion && !g.active.repairpod;
        const hasDefence = picks.some(o => ["shield","armor","repairpod"].includes(o.id));
        const needsDefence = coordination() ? !hasDefence && defenceGap(g.p.hp/g.p.maxhp) && !advanced.length :
          underPressure;
        const shielded = coordination() && (g.active.shield || g.fused.ionbastion);
        const defenceTarget = shielded ? "repairpod" : "shield";
        const defense = picks.length === 2 ? lateRecommendation(candidates) ||
          (needsDefence ? candidates.find(card=>card.id===defenceTarget) ||
            candidates.find(card=>card.id==="repairpod" || card.id==="armor") : null) : null;'''),
    ('''    window.SurvivorRC3?.cards($("upgradeList"),rc3Data());
    r3CardPreviews();''',
     '''    window.SurvivorRC3?.cards($("upgradeList"),rc3Data());
    if(coordination()) for(const card of $("upgradeList").querySelectorAll("[data-pick]")){
      const tip=coordinationCard(g.presented[Number(card.dataset.pick)]);
      const type=card.querySelector(".type-label");
      if (tip && type) type.insertAdjacentHTML("afterbegin",
        '<small class="rc355-tip" style="display:block;color:#bce8ef;font-size:11px;line-height:1.2;margin-bottom:3px">'+tip+'</small>');
    }
    r3CardPreviews();'''),
    ('''        if (tuning && !special && g.time<560 && g.p.hp<beforeContact && g.mode==="play") {
          const separation=dist(enemy,g.p);
          if (separation>0) {
            enemy.x += (enemy.x-g.p.x)/separation*tuning.separation;
            enemy.y += (enemy.y-g.p.y)/separation*tuning.separation;
          }
        }''',
     '''        if (tuning && !special && g.p.hp<beforeContact && g.mode==="play") {
          const separation=dist(enemy,g.p);
          const clearance=contactClearance(tuning,g.time);
          if (separation>0 && clearance>0) {
            enemy.x += (enemy.x-g.p.x)/separation*clearance;
            enemy.y += (enemy.y-g.p.y)/separation*clearance;
            if (coordination() && enemy.charge<=0 && g.time<170)
              enemy.recovery = Math.max(enemy.recovery || 0, .20 * (1-clamp((g.time-88)/82,0,1)));
          }
        }'''),
]


def build(parent):
    original = parent["src/game.js"]
    source = original.decode()
    for old, new in EDITS:
        source = fixed.swap(source, old, new)
    reversed_source = source
    for old, new in reversed(EDITS):
        reversed_source = fixed.swap(reversed_source, new, old)
    assert reversed_source.encode() == original

    manifest = json.loads(parent["round5-manifest.json"])
    manifest.update(version="0.7.0-rc3.5.5-c-plus", review="RC3.5.5 independent",
                    rc355Tune=1, parentSha256=PARENT_SHA,
                    researchBase="fe6960cdaffda5c94bc6b698c748be9ba5f27ef4",
                    ruleSource=fixed.digest(source.encode()))
    identity = {k:v for k,v in manifest.items() if k != "files"}
    index, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity,separators=(",",":")) + ";",
        parent["index.html"].decode())
    assert count == 1
    changes = {"src/game.js":source.encode(),"index.html":index.encode()}
    manifest["files"].update({name:fixed.digest(data) for name,data in changes.items()})
    changes["round5-manifest.json"] = (json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**changes}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("target",type=Path)
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--stage",action="store_true")
    mode.add_argument("--check",action="store_true")
    args = cli.parse_args()
    assert fixed.digest(PARENT.read_bytes()) == PARENT_SHA
    parent = fixed.members(PARENT)
    candidate = build(parent)
    assert parent.keys() == candidate.keys()
    assert {k for k in parent if parent[k]!=candidate[k]} == {"src/game.js","index.html","round5-manifest.json"}
    if args.stage:
        for name, data in candidate.items():
            path = args.target/name
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
        return
    if not args.check:
        fixed.write_zip(args.target,candidate)
    assert fixed.members(args.target)==candidate
    print(fixed.digest(args.target.read_bytes()),args.target.name)


if __name__=="__main__":
    main()
