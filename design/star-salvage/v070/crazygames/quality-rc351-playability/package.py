"""Build isolated RC3.5.1 research packages from the RC3.4.9 fixed candidate."""
from hashlib import sha256
import argparse
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT=Path(__file__).parent
BASE=ROOT.parent/"quality-rc349-finish/packages/lostship-v070-rc3.4.9.zip"
BASE_SHA="ab31cbc5ce239b4647cad03601f99054f86eb828bf35f935ebf90997951c2993"
COMMON=('        r5Balance: "L7C2",','        r5Balance: "L7C2",\n        rc351Trial: window.SurvivorBuild.rc351Trial,')
EXPERIMENTS={
 "c1":[('        (followUp?.intervalScale ?? 1) *','''        (followUp?.intervalScale ?? 1) *
        (runRules().rc351Trial === "c1" && g.time >= 55 && g.time < 300
          ? 1 + .16 * clamp((g.time - 55) / 25, 0, 1) * clamp((300 - g.time) / 55, 0, 1) : 1) *''')],
 "c2":[],
 "c3":[('        const recommendation = defense || advice || round2Offer(ordinary, candidates, picks, picks.length);','''        let closeRecipe;
        if (runRules().rc351Trial === "c3" && g.time >= 125 && g.time < 900 &&
            picks.length === 2 && !advanced.length) {
          const close = EVO.filter(([weapon, support]) => !g.evolved[weapon] &&
            (g.active[weapon] || 0) >= 4 && (g.passive[support] || 0) >= 3)
            .map(([weapon,support]) => ({weapon,support,missing: 10 - g.active[weapon] - g.passive[support]}))
            .filter(pair => pair.missing > 0 && pair.missing <= 3)
            .sort((a,b) => a.missing-b.missing);
          const first = close[0];
          if (first) closeRecipe = candidates.find(card => !excluded.includes(card.id) &&
            (card.id === first.weapon || card.id === first.support));
        }
        const recommendation = defense || advice || closeRecipe || round2Offer(ordinary, candidates, picks, picks.length);''')],
 "c4":[('      const recoveryRecall = pickup.type === "xp" && round3Recovery();','''      const recoveryRecall = pickup.type === "xp" && (round3Recovery() ||
        (runRules().rc351Trial === "c4" && g.time >= 85 && g.time < 360 &&
          g.level <= 5 + Math.floor(g.time / 33) && !Object.keys(g.fused).length));''')],
 "c5":[('        damageShip(\n          enemy.t === "boss"', '''        const beforeContact = g.p.hp;
        damageShip(
          enemy.t === "boss"'''),('        enemy.x -= Math.cos(heading) * 14;', '''        if (runRules().rc351Trial === "c5" && g.time >= 55 && g.time < 480 &&
            !special && g.mode === "play" && g.p.hp < beforeContact) {
          const ax = g.p.x - enemy.x, ay = g.p.y - enemy.y;
          const size = Math.hypot(ax, ay);
          if (size > 0) g.rc351Escape = { until: g.time + .44, x: ax / size, y: ay / size };
        }
        enemy.x -= Math.cos(heading) * 14;'''),
        ('      const speed=g.p.speed*(1+r5Amount(g.r5?.upgrades.r5Drive || 0,.025));','''      const escape = runRules().rc351Trial === "c5" && g.rc351Escape;
      const escaping = escape && escape.until > g.time && g.p.inv > .40 && dx * escape.x + dy * escape.y > 0;
      const speed=g.p.speed*(1+r5Amount(g.r5?.upgrades.r5Drive || 0,.025))*(escaping ? 1.18 : 1);''')],
}
HINT_BEFORE='''      if (["active","passive","evo","fusion"].includes(kind))
        card.insertAdjacentHTML("beforeend",recipe(id,data,kind==="evo" || kind==="fusion"));'''
HINT_AFTER=HINT_BEFORE+'''
      if (data.game.rules.rc351Trial === "c2") {
        const game = data.game;
        const guns = Object.keys(game.active).filter(key=>key!=="shield" && key!=="repairpod").length + Object.keys(game.fused).length;
        let text = "";
        if (game.p.hp/game.p.maxhp < .55 && ["repair","shield","armor"].includes(id)) {
          text = bilingual("可补当前防护","Supports current defence");
        } else if (guns < 2 && kind === "active" && id !== "shield" && id !== "repairpod") {
          text = bilingual("可补当前火力","Adds needed firepower");
        } else {
          const known = data.evo.find(([weapon,support,result])=> data.known[result] &&
            !game.evolved[weapon] && (id===weapon || id===support));
          if (known && (kind==="active"||kind==="passive")) {
            const a = game.active[known[0]] || 0, b = game.passive[known[1]] || 0;
            text = bilingual("已知进化 "+a+"/"+data.maxActive+" · "+b+"/"+data.maxPassive,
              "Known evolution "+a+"/"+data.maxActive+" · "+b+"/"+data.maxPassive);
          }
        }
        if (text && type) type.insertAdjacentHTML("afterbegin",
          '<small class="rc351-tip" style="display:block;color:#bce8ef;font-size:11px;line-height:1.2;margin-bottom:3px">'+text+'</small>');
      }'''


def digest(data):
    return sha256(data).hexdigest()


def members(path):
    with ZipFile(path) as archive:
        names=archive.namelist()
        assert len(names)==len(set(names)) and all(not s.startswith("/") and ".." not in Path(s).parts for s in names)
        return {n:archive.read(n) for n in names}


def swap(source,before,after):
    assert source.count(before)==1,before
    return source.replace(before,after,1)


def assemble(parent,variant):
    version=f"0.7.0-rc3.5.1-{variant}"
    game=parent["src/game.js"].decode()
    changes=[COMMON,*EXPERIMENTS[variant]]
    for a,b in changes:
        game=swap(game,a,b)
    inverse=game
    for a,b in reversed(changes):
        inverse=swap(inverse,b,a)
    assert inverse.encode()==parent["src/game.js"]
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=version,review="RC3.5.1 experimental",rc351Trial=variant,parentSha256=BASE_SHA)
    identity={k:v for k,v in manifest.items() if k!="files"}
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
                        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
                        parent["index.html"].decode())
    assert count==1
    changes={"src/game.js":game.encode(),"index.html":index.encode()}
    if variant=="c2":
        changes["src/rc3-ui.js"]=swap(parent["src/rc3-ui.js"].decode(),HINT_BEFORE,HINT_AFTER).encode()
    manifest["files"].update({name:digest(data) for name,data in changes.items()})
    changes["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**changes}


def write_zip(path,files):
    path.parent.mkdir(parents=True,exist_ok=True)
    with ZipFile(path,"w") as archive:
        for name,data in sorted(files.items()):
            row=ZipInfo(name,date_time=(2026,12,8,0,0,0))
            row.external_attr=0o100644<<16
            archive.writestr(row,data,compress_type=ZIP_DEFLATED,compresslevel=6)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("variant",choices=EXPERIMENTS)
    cli.add_argument("target",type=Path)
    mode=cli.add_mutually_exclusive_group()
    mode.add_argument("--stage",action="store_true")
    mode.add_argument("--check",action="store_true")
    args=cli.parse_args()
    assert digest(BASE.read_bytes())==BASE_SHA
    parent=members(BASE)
    files=assemble(parent,args.variant)
    scope={"src/game.js","index.html","round5-manifest.json"}
    if args.variant=="c2":
        scope.add("src/rc3-ui.js")
    assert {key for key in files if files[key]!=parent[key]}==scope
    if args.stage:
        for key,value in files.items():
            path=args.target/key
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(value)
    else:
        if not args.check:
            write_zip(args.target,files)
        assert members(args.target)==files
        print(digest(args.target.read_bytes()),args.target.name)


if __name__=="__main__":
    main()
