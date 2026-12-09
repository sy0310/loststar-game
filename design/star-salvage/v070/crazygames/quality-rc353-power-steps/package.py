"""Build RC3.5.3 candidates from the preserved RC3.4.9 archive."""
import argparse
import importlib.util
import json
from pathlib import Path
import re

ROOT = Path(__file__).parent
spec = importlib.util.spec_from_file_location("fixed", ROOT.parent / "quality-rc351-playability/package.py")
fixed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixed)

VARIANTS = "abc"
DESIGN = json.loads((ROOT / "design.json").read_text())

EDITS = [
    ('        r5Balance: "L7C2",', '        r5Balance: "L7C2",\n        rc353Trial: window.SurvivorBuild.rc353Trial,'),
    ('    return [version,rules.r5Balance,rules.r5Endless,rules.r5Growth].join("/");',
     '''    const identity=rules.rc353Trial ? "r5.3-steps-"+rules.rc353Trial : version;
    return [identity,rules.r5Balance,rules.r5Endless,rules.r5Growth].join("/");'''),
    ('      (rules.rc3Draft !== undefined && (rules.rc3Draft!==1',
     '''      (rules.rc353Trial !== undefined && (!["a","b","c"].includes(rules.rc353Trial) || rules.rc3Draft!==1)) ||
      (rules.rc3Draft !== undefined && (rules.rc3Draft!==1'''),
    ('    return Math.round(standard * (1 - round2WeakDiscount(level)));',
     '''    const tuning=stepStandard();
    const xp = tuning ? 1 - (1-tuning.xp)*clamp((g.time-48)/60,0,1)*clamp((610-g.time)/110,0,1) : 1;
    return Math.round(standard * (1 - round2WeakDiscount(level)) * xp);'''),
    ('      if (secondAt === undefined || game.time < secondAt + r5HiveDelay(game, route)) return null;',
     '''      const tuning=stepStandard(game);
      if (secondAt === undefined || game.time < secondAt + (tuning?.fusionDelay ?? r5HiveDelay(game, route))) return null;'''),
    ('    return base * (1-Math.pow(.78,rank))/.22;',
     '''    const tune = r5Open() && stepRules();
    const [initial,milestone,first] = tune?.endlessSteps || [1,0,0];
    return base * ((1-Math.pow(.78,rank))/.22 + (rank>0 ? first : 0) + (rank>=3 ? milestone : 0)) * initial;'''),
    ('''    if (!fusion || g.time<1050 || g.level%2!==0 || g.p.hp/g.p.maxhp<.39) return null;
    const near=EVO.some''',
     '''    const tuning=stepRules();
    if (!fusion || g.p.hp/g.p.maxhp<.39) return null;
    if (tuning) {
      const last=g.metrics.events.findLast(event=>event.kind==="r5Growth")?.time ?? 0;
      if (g.time<tuning.endlessAt || g.time-last<90) return null;
      const closing=EVO.flatMap(([weapon,partner])=>!g.evolved[weapon] && g.active[weapon]>=4 &&
        g.passive[partner]>=3 ? [weapon,partner] : []);
      if (ordinary.some(card=>closing.includes(card.id)) && !picks.some(card=>closing.includes(card.id)))
        return null;
      const ranks=Object.values(g.r5.upgrades).reduce((sum,rank)=>sum+rank,0);
      const lead=cards.find(card=>card.id==="r5Tune-"+fusion);
      const utility=cards.filter(card=>!card.id.startsWith("r5Tune-"));
      return (ranks%2===0 && lead) || utility[Math.floor(ranks/2)%utility.length] || cards[0];
    }
    if (g.time<1050 || g.level%2!==0) return null;
    const near=EVO.some'''),
    ('    const matching = hivePartner || round3EligibleSupport();',
     '''    const stepPartner = stepCachePartner(stepStandard());
    const matching = hivePartner || stepPartner || round3EligibleSupport();'''),
    ('matching === null || hivePartner && count>=2 ? -1', 'matching === null || (hivePartner || stepPartner) && count>=2 ? -1'),
    ('''      return picks;
    }
    const ordinary = available.filter((option) =>''',
     '''      const tuning=stepStandard();
      if (tuning && g.time >= 130 && g.time < 840 && g.p.hp/g.p.maxhp < tuning.triage)
        add({id:"repair",kind:"bonus",level:0});
      return picks;
    }
    const ordinary = available.filter((option) =>'''),
    ('        const defense = picks.length === 2 ? lateRecommendation(candidates) : null;',
     '''        const tuning=stepStandard();
        const underPressure=tuning && g.time>=70 && g.time<620 && g.p.hp/g.p.maxhp < tuning.triage &&
          !g.active.shield && !g.fused.ionbastion && !g.active.repairpod;
        const defense = picks.length === 2 ? lateRecommendation(candidates) ||
          (underPressure ? candidates.find(card=>card.id==="shield") ||
            candidates.find(card=>card.id==="repairpod" || card.id==="armor") : null) : null;'''),
    ('''    return picks;
  }
  function round2Label(chinese, english) {''',
     '''    stepSupply(ordinary,picks,excluded,stepStandard());
    return picks;
  }
  function round2Label(chinese, english) {'''),
    ('''    if (kind === "evo") return round2Label("进化已就绪", "Evolution ready");''',
     '''    const stepDetails=stepCard(option,activeRank);
    if (stepDetails) return stepDetails;
    if (kind === "evo") return round2Label("进化已就绪", "Evolution ready");'''),
    ('              B.sustain.repairPerSecond[option.level] +', '              stepRepair(option.level) +'),
    ('''    const lateHealth = assaultCombat()''', '''    const tuning=stepStandard();
    const hullScale=tuning ? type==="boss" ? tuning.bossHull : type==="elite" ? tuning.eliteHull :
      VISITORS[type] ? 1 : tuning.ordinaryHull : 1;
    const lateHealth = assaultCombat()'''),
    ('          (scale + lateHealth) *', '          (scale + lateHealth) * hullScale *'),
    ('''    if (lateRule("pace")) amount *= 1 - .14 * r5Pace() * clamp((g.time-450)/240,0,1);''',
     '''    if (lateRule("pace")) amount *= 1 - .14 * r5Pace() * clamp((g.time-450)/240,0,1);
    amount *= stepDamageScale(stepStandard(),g.time);'''),
    ('''        (evolved ? 4.5 : 12 - (activePower("shield") || 1) * 1.5) *''',
     '''        stepRecharge("shield",g.active.shield || 0,evolved ? 4.5 : 12 - (activePower("shield") || 1) * 1.5) *'''),
    ('    if (g.evolved[id]) r *= 0.8;', '    if (g.evolved[id]) r *= 0.8;\n    r *= stepTempo(id,g.active[id] || 0);'),
    ('''    return engineeringCombat()
      ? evolved
        ? B.sustain.orbit.evolvedBlade
        : B.sustain.orbit.blade''',
     '''    const gain=evolved ? 7*(stepRules()?.power || 0) : 7*stepTier("blade",3);
    return engineeringCombat()
      ? evolved
        ? B.sustain.orbit.evolvedBlade + gain
        : B.sustain.orbit.blade + gain'''),
    ('''      bounces: evolved ? 4 : Math.ceil((g.passive.refraction || 0) / 2),''',
     '''      bounces: evolved ? 4 + (stepRules()?.power >= 1 ? 1 : 0) :
        Math.ceil((g.passive.refraction || 0) / 2),'''),
    ('dist(enemy, g.p) < (starter ? 460 : 390))',
     'dist(enemy, g.p) < (starter ? 460 : 390) + 25*stepTier("prism",3))'),
    ('''            (evolved || fused ? 2.4 : 1.5) + 0.2 * passivePower("singularity");''',
     '''            (evolved || fused ? 2.4 : 1.5) + 0.2 * passivePower("singularity") +
            (evolved || fused ? .31*(stepRules()?.power || 0) : .18*stepTier("gravity",3));'''),
    ('''              passivePower("singularity") * 15,
            clock: 0,''',
     '''              passivePower("singularity") * 15 +
              (evolved || fused ? 22*(stepRules()?.power || 0) : 10*stepTier("gravity",2)+10*stepTier("gravity",4)),
            clock: 0,'''),
    ('          else\n            for (let index = 0; index < Math.ceil(level); index++) {\n              const offset = (index - (Math.ceil(level) - 1) / 2) * 9;',
     '''          else {
            const count=stepVolley("cannon",g.active.cannon,Math.ceil(level));
            for (let index = 0; index < count; index++) {
              const offset = (index - (count - 1) / 2) * 9;'''),
    ('''                405,
              );
            }
        },''',
     '''                405,
              );
            }
          }
        },'''),
    ('''            (evolved ? 340 : round3Starter("arc") ? 370 : 240) + capacitor * 18,''',
     '''            (evolved ? 340 : round3Starter("arc") ? 370 : 240) + capacitor * 18 +
              (evolved ? 32*(stepRules()?.power || 0) : 30*stepTier("arc",2)+15*stepTier("arc",4)),'''),
    ('''            evolved ? 0.18 : 0,''','''            evolved ? 0.18 + .06*(stepRules()?.power || 0) : 0,'''),
    ('''          const count = evolved ? 4 : Math.max(1, Math.ceil(level - 1));''',
     '''          const count = evolved ? 4 : stepVolley("missile",g.active.missile,Math.max(1,Math.ceil(level - 1)));'''),
    ('''            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);''',
     '''            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26) -
              (g.evolved.blade || g.fused.blastwheel ? .023*(stepRules()?.power || 0) : .024*stepTier("blade",3));'''),
    ('''blast(x, y, round3("routebalance") ? 59 : 44, 24, "#f4c57a", "blastwheel", {index, heading});''',
     '''blast(x, y, (round3("routebalance") ? 59 : 44) + 11*(stepRules()?.power || 0),
                24, "#f4c57a", "blastwheel", {index, heading});'''),
    ('''  function wave(dt) {
    if (runRules().runSeconds > 180) {''',
     '''  function wave(dt) {
    const tuning=stepStandard();
    if (runRules().runSeconds > 180) {'''),
    ('''        if (g.time < milestone.at || g.milestoneSeen.includes(key)) continue;''',
     '''        if (g.time < stepEliteTime(milestone,tuning) || g.milestoneSeen.includes(key)) continue;'''),
    ('''      const waveSize = followUp
        ?''',
     '''      const budget=stepBudget(tuning,g.time);
      const waveSize = tuning ? count + (g.time<120 ? 1 : 0)
        : followUp
        ?'''),
    ('''        (followUp?.intervalScale ?? 1) *''',
     '''        (followUp?.intervalScale ?? 1) / budget *'''),
    ('''      type = pool[Math.floor(rand() * pool.length)];''',
     '''      const tuning=stepStandard();
      const mix=tuning && stepBand(g.time)?.[2] ? pool.concat("skimmer","skimmer") : pool;
      type = mix[Math.floor(rand() * mix.length)];'''),
    ('''        B.sustain.repairPerSecond[g.active.repairpod] * dt''','''        stepRepair(g.active.repairpod) * dt'''),
    ('''      enemy.gravitySlow = 0;
      enemy.recovery''',
     '''      const tuning=stepStandard();
      if (tuning && !special && enemy.charge<=0)
        speed *= tuning.earlyChase + (1-tuning.earlyChase)*clamp((g.time-220)/400,0,1);
      enemy.gravitySlow = 0;
      enemy.recovery'''),
    ('''                  : enemy.t === "boss"
                    ? 0.7
                    : 0.4;
            enemy.fire =''',
     '''                  : enemy.t === "boss"
                    ? 0.7
                    : 0.4;
            if (tuning && enemy.t==="boss") enemy.warn += tuning.bossWarn;
            enemy.fire ='''),
    ('''        damageShip(
          enemy.t === "boss"''',
     '''        const beforeContact=g.p.hp;
        damageShip(
          enemy.t === "boss"'''),
    ('''        enemy.x -= Math.cos(heading) * 14;''',
     '''        if (tuning && !special && g.time<560 && g.p.hp<beforeContact && g.mode==="play") {
          const separation=dist(enemy,g.p);
          if (separation>0) {
            enemy.x += (enemy.x-g.p.x)/separation*tuning.separation;
            enemy.y += (enemy.y-g.p.y)/separation*tuning.separation;
          }
        }
        enemy.x -= Math.cos(heading) * 14;'''),
]


def build(parent, variant):
    source = parent["src/game.js"].decode()
    rules = "  const RC353 = " + json.dumps(DESIGN, separators=(",", ":")) + ";\n" + (ROOT / "rules.js").read_text()
    anchor = "  const playSound = (id, options) => window.SurvivorAudio?.play(id, options);"
    edits = [(anchor, rules + "\n" + anchor), *EDITS]
    for old,new in edits:
        count=2 if old == '          (scale + lateHealth) *' else 1
        assert source.count(old)==count, (old,source.count(old))
        source=source.replace(old,new)
    reverse=source
    for old,new in reversed(edits):
        reverse=reverse.replace(new,old)
    assert reverse.encode()==parent["src/game.js"]

    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=f"0.7.0-rc3.5.3-{variant}",review="RC3.5.3 independent",
        rc353Trial=variant,parentSha256=fixed.BASE_SHA,
        gameplayBase="a42491cc1aabe09bd66007dae0e9fab067d246ff",
        researchBase="239a44fe0f74b10042a58e43af9b63341d19b3b1",ruleSource=fixed.digest(source.encode()))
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
    cli.add_argument("arm",choices=VARIANTS)
    cli.add_argument("target",type=Path)
    mode=cli.add_mutually_exclusive_group()
    mode.add_argument("--stage",action="store_true")
    mode.add_argument("--check",action="store_true")
    args=cli.parse_args()
    assert fixed.digest(fixed.BASE.read_bytes())==fixed.BASE_SHA
    parent=fixed.members(fixed.BASE)
    candidate=build(parent,args.arm)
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
