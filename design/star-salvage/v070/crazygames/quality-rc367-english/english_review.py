"""Shared display-only patches for the 2026-12-16 English review."""
from hashlib import sha256
from io import BytesIO
import json
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

CHANGED = {"index.html", "round5-manifest.json", "src/english.js",
           "src/international-i18n.js", "src/game.js", "src/rc3-ui.js"}


def swap(s, old, new, count=1):
    if s.count(old) != count:
        raise ValueError(f"Expected {count} matches of {old!r}, got {s.count(old)}")
    return s.replace(old, new)


def patch(files):
    lang = files["src/international-i18n.js"].decode()
    lang = swap(lang, 'const complete = {', '''const complete = {
      "结算上局，开始15分钟": "Bank last run · Start a new run",
      "结算上局，开始新版": "Bank last run · Start a new run",
      "占1武器槽": "Uses 1 weapon slot",''')
    lang = swap(lang, '.replace(/ {2,}/g, " ");', '''.replace(/ {2,}/g, " ")
      .replace(/, ([A-Z])([a-z]+)(?= [a-z])/g, (_, first, rest) => ", " + first.toLowerCase() + rest);''')
    files["src/international-i18n.js"] = lang.encode()
    words = files["src/english.js"].decode()
    assert '"零件": "Parts"' in words
    files["src/english.js"] = swap(words, '"结算上局": "Collect last run"', '"结算上局": "Bank last run"').encode()

    game = files["src/game.js"].decode()
    # Older saves without step tuning still need a rate once the duplicate is gone.
    game = swap(game, '    if (!tuning) return null;', '    if (!tuning && option.id !== "repairpod") return null;')
    game = swap(game, 'repair+" hull/sec"', '"Repairs "+repair+" hull/sec"')
    game = swap(game, '''"占1武器槽 · 每秒修复 " +
              stepRepair(option.level) +
              " 船体"''', '"占1武器槽"')
    game = swap(game, ' scrap pickup range', ' parts pickup range')
    game = swap(game, '+8 scrap this run', '+8 parts this run')
    files["src/game.js"] = game.encode()

    ui = files["src/rc3-ui.js"].decode()
    ui = swap(ui, '"零件","Scrap"', '"零件","Parts"', 2)
    ui = swap(ui, ')+(mode ? " · "+bilingual(...mode.label) : "");',
              ''')+(mode && (game.r5?.phase==="endless" || game.rules.rc360Difficulty!=="standard")
        ? " · "+bilingual(...mode.label) : "");''')
    files["src/rc3-ui.js"] = ui.encode()


def digest(data):
    return sha256(data).hexdigest()


def build(source, expected, prefix, previous, version, styles):
    assert digest(source.read_bytes()) == expected
    with ZipFile(source) as z:
        assert z.testzip() is None and len(set(z.namelist())) == len(z.namelist())
        assert all(name.startswith(prefix) for name in z.namelist())
        parent = {name[len(prefix):]: z.read(name) for name in z.namelist()}
    files = parent.copy()
    patch(files)
    manifest = json.loads(files["round5-manifest.json"])
    html = files["index.html"].decode()
    embedded = re.search(r'window\.SurvivorBuild = (\{[^\n]+\});', html)[1]
    display = json.loads(embedded)
    for obj in (display, manifest):
        assert obj["version"] == previous
        obj.update(version=version, parentSha256=expected)
        if not prefix:
            obj["review"] = "RC3.6.7 Basic Launch"
    html = swap(html, embedded, json.dumps(display, separators=(",", ":")))
    if styles:
        if not prefix: html = swap(html, 'Recover scrap,', 'Recover parts,')
        link = '<link rel="stylesheet" href="./src/recovery.css">'
        html = swap(html, link, link+'<link rel="stylesheet" href="./src/compact-upgrades.css">')
        assert html.rindex('rel="stylesheet"') < html.index('src/compact-upgrades.css')
        files["src/compact-upgrades.css"] = styles.read_bytes()
    files["index.html"] = html.encode()
    manifest["files"] = {k: digest(v) for k,v in sorted(files.items()) if k != "round5-manifest.json"}
    files["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2)+"\n").encode()
    assert display["difficultyConfig"] == manifest["difficultyConfig"] == json.loads(parent["round5-manifest.json"])["difficultyConfig"]
    changed = {k for k in files if files[k] != parent.get(k)}
    assert changed == CHANGED | ({"src/compact-upgrades.css"} if styles else set()), changed
    buf = BytesIO()
    with ZipFile(buf, "w", ZIP_DEFLATED) as z:
        for name, data in sorted(files.items()):
            info = ZipInfo(prefix+name, (2026,12,16,0,0,0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    result = buf.getvalue()
    assert max(len(result), sum(map(len,files.values()))) <= (20_000_000 if prefix else 18_000_000)
    return result


def output(target, data, check):
    if not check:
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(data)
    assert target.read_bytes() == data, target
    print(digest(data), target.name, len(data))
