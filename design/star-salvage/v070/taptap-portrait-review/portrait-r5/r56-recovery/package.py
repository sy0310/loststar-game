"""TapTap R5.6 portrait recovery build from verified R5.5 archives."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
def swap(text, old, new):
    assert text.count(old)==1, old
    return text.replace(old,new)

PARENT_DIR = HERE.parent / "r55-ui" / "packages"
PARENTS = {
    "cn": (PARENT_DIR / "lostship-taptap-r5.5-ui-cn.zip",
           "fc916479de22515195ae26825463377a2a095b6890d551ca2d7208c3902c306a"),
    "en": (PARENT_DIR / "lostship-taptap-r5.5-ui-en.zip",
           "908baeed124cd5fe17c593e8acff43ff253ab16febadbc2823e1e2dc347d1ae6"),
}
ROOT = "lostship-star-surge/"
STYLE_SOURCE = HERE / "recovery.css"
STYLE = "src/recovery.css"
LAST_LINK = '<link rel="stylesheet" href="./src/rc365-ui.css">\n'
NEW_LINK = '    <link rel="stylesheet" href="./src/recovery.css">\n'
PARENT_VERSION = "0.7.0-rc3.6.5-taptap.4-portrait-r5.5-ui-"
VERSION = "0.7.0-rc3.6.6-taptap.4-portrait-r5.6-recovery-"
GROWTH_BYTES = 20000
CHANGED = ["index.html", "round5-manifest.json", "src/game.js", STYLE]

def digest(data):
    return sha256(data).hexdigest()


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names) and all(name.startswith(ROOT) for name in names)
        return {name[len(ROOT):]: source.read(name) for name in names}


def build(parent, lang):
    assert STYLE not in parent
    payload = dict(parent)
    payload[STYLE] = STYLE_SOURCE.read_bytes()

    version = VERSION + lang
    html = swap(parent["index.html"].decode(), '"version":"' + PARENT_VERSION + lang + '"',
                '"version":"' + version + '"')

    html = swap(html, LAST_LINK, LAST_LINK + NEW_LINK)
    assert html.rindex('rel="stylesheet"') == html.index(NEW_LINK) + len("    <link ")
    assert html.index(NEW_LINK) < html.index("</head>")
    title = '航行难度' if lang == 'cn' else 'Difficulty'
    close = '关闭提示' if lang == 'cn' else 'Dismiss'
    html = swap(html, 'for="rc360Difficulty"', 'id="flightLabel"')
    html = swap(html, 'id="rc360Description"></span>', 'id="rc360Description" aria-live="polite"></span>'
                f'<div id="flightModes" role="group" aria-label="{title}" aria-describedby="rc360Description">'
                + ''.join(f'<button type="button" value="{key}"></button>' for key in ('easy','standard','hard')) + '</div>')
    html = swap(html, 'id="retrySaveBtn"', f'id="dismissSave" aria-label="{close}">×</button><button id="retrySaveBtn"')
    payload["index.html"] = html.encode()
    game = parent['src/game.js'].decode()
    key = '  function fireCrystal(origin, target, damage, source) {'
    game = swap(game, key, '  const evolvedBounces = game => 4 + (stepRules(game)?.power >= 1 ? 1 : 0);\n'+key)
    game = swap(game,'bounces: evolved ? 4 + (stepRules()?.power >= 1 ? 1 : 0) :','bounces: evolved ? evolvedBounces(g) :')
    game = swap(game,'shot.bounces > 4 ||','shot.bounces > evolvedBounces(game) ||')
    key = '    for (const option of select.options || [])'
    game = swap(game,key,'''    for (const button of $("flightModes").children) {
      button.textContent = difficultyLabel(button.value);
      button.setAttribute("aria-pressed", String(button.value === selectedDifficulty()));
    }
'''+key)
    key = '  $("rc360Difficulty").onchange = renderDifficulty;'
    game = swap(game,key,key+'''
  $("flightModes").onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    $("rc360Difficulty").value = button.value;
    renderDifficulty();
  };
  $("dismissSave").onclick = () => $("saveBar").classList.add("dismissed");''')
    key = '    $("saveBar").classList.add("error");'
    game = swap(game,key,key+'\n    $("saveBar").classList.remove("dismissed");')
    game = swap(game,'  $("continueBtn").onclick = resumeSavedRun;', '''  $("continueBtn").onclick = async () => {
    if (!ready && !$("retrySaveBtn").disabled) await retrySaving();
    if (ready && storeView?.active) await resumeSavedRun();
  };''')
    payload['src/game.js'] = game.encode()


    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["version"] == PARENT_VERSION + lang
    manifest["version"] = version
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()

    shown = json.loads(re.search(r"window\.SurvivorBuild = (\{[^\n]+\});", html).group(1))
    assert shown["version"] == version

    assert manifest["difficultyConfig"] == json.loads(parent["round5-manifest.json"])["difficultyConfig"]
    changed = sorted(name for name in payload if payload[name] != parent.get(name))
    assert changed == CHANGED, changed
    return payload


def write_zip(path, payload):
    with ZipFile(path, "w", ZIP_DEFLATED) as target:
        for name, data in sorted(payload.items()):
            info = ZipInfo(ROOT + name, (2026, 12, 14, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            target.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("lang", choices=sorted(PARENTS))
    cli.add_argument("target", type=Path)
    cli.add_argument("--check", action="store_true")
    args = cli.parse_args()
    path, expected = PARENTS[args.lang]
    assert digest(path.read_bytes()) == expected
    payload = build(archive(path), args.lang)
    if not args.check:
        args.target.parent.mkdir(parents=True, exist_ok=True)
        write_zip(args.target, payload)
    assert archive(args.target) == payload
    assert args.target.stat().st_size <= path.stat().st_size + GROWTH_BYTES
    print(digest(args.target.read_bytes()), args.target.name, args.target.stat().st_size,
          sum(map(len, payload.values())), len(payload))


if __name__ == "__main__":
    main()
