#!/usr/bin/env python3
"""Generate the static reviewer page and PR-readable per-weapon index."""
import json
from html import escape

from sources import HERE, PINNED

ROOT = f"https://github.com/sy0310/loststar-game/blob/{PINNED}/"
FEATURES = [
    "炮口和后坐、脉冲弹道、真实命中",
    "三机轨道、枪口与锁定方向、弹丸和接触火花",
    "线圈聚能、电弧跳链及各段落点",
    "导弹舱、投射轨迹、尾焰和实际爆破",
    "旋转刃阵、接触切光、粒子衰减",
    "护盾发生器、挡击、反应与再充能",
    "晶体发射、独立折射碎片和实际命中",
    "双层向心压力波、真实锚心、作用半径和吸附",
    "维修舱体、机械臂与绿色修复脉冲、生命实际回补",
    "双导轨后坐、蓝白贯穿束和多目标电火花",
    "四机稳定编队、独立炮塔、齐射和命中",
    "双舱机体、四段真实跳链、攻击方向保持",
    "四发齐射、推进尾焰和命中爆破",
    "双翼斩镰、接触斩光、命中短闪",
    "四弧导能盾、实际格挡、反应与回充",
    "折光星冠、多棱折射和命中转向",
    "引力中心、吸附、坍缩和视觉边界",
    "六机稳定编队、真实弹丸命中起链与金色跳链",
    "重爆刃切光、接触点点火、成对冲击弧",
    "暮影浑仪、晶体节点、出射与折射、向心收束",
    "圣盾堡垒炮、金白贯穿、冷青反击和回充",
]
TUNING = {
    "W01":"C+ 等级突破增加弹丸数量与攻击频次。",
    "W02":"C+ 射击冷却改变发射间隔。",
    "W03":"C+ 射速及索敌半径改变实际跳链触发频次。",
    "W04":"C+ 等级突破改变齐射弹数和发射间隔。",
    "W05":"C+ 攻击半径与接触间隔使重叠敌群的实际切光增减。",
    "W06":"C+ 护盾再充能与当前受击节奏影响下一次挡击。",
    "W07":"C+ 索敌半径及攻击间隔影响出射节奏。",
    "W08":"C+ 真实引力半径和持续时间改变覆盖区域。",
    "W09":"C+ 修复速率影响绿光出现次数和修复文字。原定稿的维修脉冲本身静音。",
    "EV01":"C+ 冷却改变真实贯穿频次。",
    "EV02":"C+ 冷却改变齐射频次，四机结构和射击动作沿用定稿。",
    "EV03":"C+ 索敌半径、短暂停敌时长和射速保留现行数值。",
    "EV04":"C+ 冷却改变齐射频次。",
    "EV05":"C+ 轨道半径和同一目标的接触间隔保持现行值。",
    "EV06":"C+ 回充与受击节奏影响实际挡击和反击次数。",
    "EV07":"C+ 实际反弹次数及射击间隔影响可见折射路径。",
    "EV08":"C+ 作用范围和吸附持续时间按现行规则。",
    "FU01":"C+ 发射频次影响实际金链出现次数。",
    "FU02":"C+ 轨道、爆破作用半径和接触间隔保留现行值。",
    "FU03":"C+ 实际作用面积、吸附时间和出射节奏仍用现行规则。主创旧版特效参考见原审核记录。",
    "FU04":"C+ 炮击与回充间隔保留，真实反击次数随实际格挡变化。",
}
INTRO = """以 13 个主创已签收固定游戏包及对应历史实战影片做唯一美术对照。中英文 TapTap 候选保留现行竖屏界面和 C+ 战斗规则。下方并排影片每段 11 秒，左侧为重新运行原签收 ZIP，右侧为返修固定包，两侧使用同一初始敌群和输入。原审批录像另附。"""
SOUND = """视频左声道为定稿、右声道为候选。两侧使用各自固定包内的原 Web Audio 音效引擎，按实战触发顺序离线输出。演示保留游戏音效，音乐设为零。21 份历史审核原片均无音轨。原定稿音效以固定游戏包实际触发为准。"""
BASIS = """并排影片保留各自真实数值和战斗画面。右侧保留目前竖屏的安全边距、舰体涂装与场景资源。另以逐件历史规则复跑候选，只用于核对触发节奏、弹道、图集、尺寸、冷却与音效在等输入下的一致性。"""
CHANGES = """所有 21 件恢复原 16px 图标档位。EV05 和 FU01–FU04 恢复实际显示的 24／32px 原定稿小图标。FU02、FU03 恢复定稿的图鉴影片，上一轮已恢复的冲击弧、收束轨迹和晶体图集继续沿用。战斗浮字恢复原定稿的逐次命中显示、阴影、颜色及衰减。"""
LIMITS = """现阶段为浏览器隔离实战、触控模拟和旧档复验结果。窄屏在密集命中时可能重现原定稿的数字重叠；观察时留意主舰与敌弹。人工听感、TapTap 宿主和实体设备复验以及最终美术签收待进行。"""


def link(path):
    return ROOT + path


def html_row(row, feature):
    weapon = row["id"]
    number = row["number"]
    directions = escape(TUNING[number])
    captions = []
    for crowd, name in (("ordinary", "普通敌群"), ("dense", "密集敌群")):
        media = row["runtime"][crowd]["file"]
        captions.append(f'''<figure><figcaption>{name} · 原定稿（左）／返修版（右）</figcaption>
          <video controls playsinline preload="none" aria-label="{number} {name}实战对照" src="{media}"></video>
          <a class="download" href="{media}">打开 {name} MP4</a></figure>''')
    previous = ""
    if len(row["smallIconsRestored"]) > 1:
        previous = f'<div><img src="icons/{weapon}-previous.png" width="48" height="48" alt="">返修前小图标</div>'
    gif = (f'<p><a href="media/{weapon}-dense.gif">直接查看密集战斗 GIF</a></p>'
           if (HERE / "media" / f"{weapon}-dense.gif").exists() else "")
    return f'''<article id="{number}">
      <h2>{number} {escape(row['name'])}</h2>
      <div class="icons">
        <div><img src="icons/{weapon}-display.png" width="96" height="96" alt="{escape(row['name'])}原定稿透明图标">原定稿与返修显示版</div>
        <div><img src="icons/{weapon}-small.png" width="48" height="48" alt="">恢复后小图标 2×</div>
        {previous}
      </div>
      <p><strong>已恢复</strong> {escape(feature)}已完成原定稿查验。音效设计与同条件触发一致。</p>
      <p><strong>仍有差异</strong> {directions}</p>
      <p class="origin"><a href="{link(row['archive'])}">原定稿固定包</a> ·
        <a href="{link(row['approvalRecord'])}">签收记录</a> ·
        <a href="{link(row['originalFilm'])}">原审核实战</a> ·
        <a href="{link(row['signedArchiveFilm'])}">签收包历史录像</a></p>
      <details><summary>原定稿身份与本轮核对</summary><p>{escape(row['version'])} · SHA-256 <code>{row['sha256']}</code></p>
        <p>6 档图标 · {len(row['registeredBattleAtlases'])} 项运行时图集配置 · 2 组同历史规则的攻击、反馈和音效触发。</p></details>
      {gif}<div class="clips">{''.join(captions)}</div>
    </article>'''


def main():
    result = json.loads((HERE / "evidence/matrix.json").read_text())
    rows = result["rows"]
    packages = json.loads((HERE / "candidate/identity.json").read_text())
    nav = " ".join(f'<a href="#{r["number"]}">{r["number"]} {escape(r["name"])}</a>' for r in rows)
    content = "\n".join(html_row(row, features) for row,features in zip(rows, FEATURES, strict=True))
    pack_links = " · ".join(
        f'<a href="candidate/{item["file"]}">{"中文" if mode=="cn" else "英文"}固定 ZIP</a>'
        for mode,item in packages.items())
    page = f'''<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>失物号 · 21 件武器原定稿一致性验收</title>
<style>
:root{{color-scheme:dark;background:#0b0b14;color:#efe9f5;font:16px/1.6 system-ui,sans-serif}}
body{{max-width:1050px;margin:auto;padding:clamp(14px,4vw,38px)}}
h1{{font-size:clamp(24px,4vw,40px);line-height:1.2}}h2{{margin:.15em 0 .65em}}
p{{max-width:76ch}} a{{color:#a8e7f2;overflow-wrap:anywhere}}a:focus-visible,summary:focus-visible{{outline:2px solid #fae1a4}}
nav{{display:flex;flex-wrap:wrap;gap:.55em 1.2em;margin:1em 0 2em}}
article{{border-top:1px solid #3c3b53;padding:1.3em 0 1.7em;scroll-margin:1em}}
.icons{{display:flex;flex-wrap:wrap;gap:.75em 1.5em;align-items:end;color:#d3c6dd;font-size:.85rem}}
.icons div{{display:grid;justify-items:center;gap:.4em}}.icons img{{image-rendering:pixelated;background:#191829;border:1px solid #303045}}
.clips{{display:grid;gap:1em;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:1em}}
figure{{margin:0;min-width:0}}figcaption{{padding:.35em 0;color:#ddd0e2}}
video{{display:block;width:100%;aspect-ratio:780 / 876;background:#11101d}}
summary{{cursor:pointer;color:#ffdba4}}code{{overflow-wrap:anywhere}} .download{{font-size:.85em}}
@media(max-width:700px){{.clips{{grid-template-columns:1fr}}}}
</style></head><body>
<header><h1>21 件武器原定稿一致性验收</h1>
<p>{INTRO}</p><p>{CHANGES}</p><p>{BASIS}</p><p>{SOUND}</p>
<p>{pack_links} · <a href="candidate/SHA256SUMS">SHA-256</a> · <a href="evidence/matrix.json">逐武器项目与证据</a></p>
<p>{LIMITS}</p></header>
<nav aria-label="武器索引">{nav}</nav>
{content}
</body></html>
'''
    (HERE / "review.html").write_text("\n".join(line.rstrip() for line in page.splitlines()) + "\n")
    title = "# R5.2 · 21 件武器原定稿一致性验收\n\n"
    packs = " · ".join(
        f"[{'中文' if mode=='cn' else '英文'}固定 ZIP](candidate/{item['file']})"
        for mode,item in packages.items())
    review = f"[完整审核页面](review.html) · {packs} · [SHA-256](candidate/SHA256SUMS)"
    table = [
        "| 武器 | 签收运行包 | 逐件结果 | 原定稿实战 | 普通并排 | 密集并排 |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for row, feature in zip(rows, FEATURES, strict=True):
        number, weapon = row["number"], row["id"]
        small = "，24／32px 图标已恢复" if len(row["smallIconsRestored"]) > 1 else ""
        table.append(f"| {number} {row['name']} | [{row['site'][2:]}]({link(row['archive'])}) | "
                     f"{feature}已核对{small}；音效一致。{TUNING[number]} | "
                     f"[原片]({link(row['originalFilm'])}) | [11 秒](media/{weapon}-ordinary.mp4) | "
                     f"[11 秒](media/{weapon}-dense.mp4) |")
    renderers = " · ".join([
        "[逐件资源、图集、声效和事件记录](evidence/matrix.json)",
        "[浏览器原始证据](evidence/browser-raw.zip)",
        "[42 段媒体校验](evidence/media.json)",
        "[原审核影片的时长／音轨](evidence/archive-media.json)",
    ])
    runtime = f"""## 回归口径

- 等历史规则的候选诊断 {result['pairedHistoricalRules']} 组。武器真实触发、战斗事件、炮口或特效图集、帧边界、参考几何和音效调用匹配。伤害浮字的样式、内容及逐帧不透明度保持一致，坐标按游戏内安全区居中后允许最多 1 像素的栅格舍入。
- 本轮返修前后用现行规则做 {result['unchangedCurrentRules']} 组同种子比较。攻击、冷却、弹道、命中、伤害、修复、战斗随机数、音效事件和合法取得记录一致，其中四融合分为两组合法混装。进化和融合由真实奖励卡领取，素材采集使用隔离敌群和装备前置。
- Chrome 在 390×844 采完 42 段，24Hz 推进、12fps 导出；WebKit 在 360×640（DPR 2）补 {result['webkitIsolatedTrials']} 个武器场景。两种引擎均读取原 R5.2 真实旧档并保持难度、涂装、同一局及单次结算；Chrome 另通过中英文触控、暂停、前后台音频恢复、资源失败重试及界面路径。
- 音色、衰减及混音由各固定包内完全相同的音效脚本生成。左右声道比较保留各自规则下的实际发射、命中及受击时间。维修舱的绿色维修脉冲在原定稿中无独立音效，两边均保留。
- 所有历史固定包、CrazyGames 版本和原 TapTap 自测包继续保留。候选独立留在 Draft PR #6。

{renderers}

{LIMITS}
"""
    (HERE / "README.md").write_text(title + INTRO + "\n\n" + review + "\n\n" + CHANGES + "\n\n" +
        BASIS + "\n\n" + SOUND + "\n\n## 逐件审核\n\n" + "\n".join(table) + "\n\n" + runtime)


if __name__ == "__main__":
    main()
