# RC3.2.5 旋刃与离子护盾复审候选

以 [RC3.2.4 主创签收](../quality-rc324-weapons/README.md#主创第二批审核--2026-12-05-0209-utc) 为准，审核提交 `30ec607`。本轮处理 W05 旋刃护卫与 W06 离子护盾的造型、动态四项 B，制作桌面横屏混合试玩包。导弹选签收的 A，旋刃与护盾选已签收的 B 版图标。六武器图标组合为 **B/B/A/A/B/B**。

[逐项复审](http://127.0.0.1:46025/review/index.html) · [本地试玩](http://127.0.0.1:46024/) · [固定 ZIP](packages/lostship-v070-rc3.2.5-abb.zip) · [SHA-256](packages/SHA256SUMS) · [构建条目清单](packages/identity.json)

## 精修项

| 复审顺序 | 实战造型 | 实际动态 | 对照 |
| --- | --- | --- | --- |
| W05 旋刃护卫 | 独立的 41×37 顶视像素网格。两枚镰形刃有打开的负空间，轮毂使用菱形钢甲、紫色内侧与青色芯。绘制尺寸约 23×21。 | 残影缩为一层。每次真实命中使对应轮毂和刃缘短暂亮起，同时在接触中心留下三帧像素切光；切光的世界锚点随镜头移动。原轨道、半径、2.7 弧度／秒及伤害逻辑沿用。 | [静帧](review/media/blade.png) · [GIF](review/media/blade.gif) · [MP4](review/media/blade.mp4) |
| W06 离子护盾 | 独立的 33×33 X 型俯视发生器与 75×75 四段外缘。发生器跟随原舰体坐标，四道护弧之间留出标记槽，屏障中心保持通透。 | 基础护盾真实格挡时，原中央裂闪改为外缘三帧断裂；冷却最后 174ms 逐段显示充能，实际可用后才显示完整护弧。原格挡次数、冷却、船体、回充和进化护盾反馈保留。 | [静帧](review/media/shield.png) · [GIF](review/media/shield.gif) · [MP4](review/media/shield.mp4) |

本轮精灵在 [原生像素源文件](draw_sprites.py) 中逐像素制版，输出 [透明原帧](art/native/) 与 [运行图集](art/sheets/)。通过签收的斜视原图直接保留；中小尺寸继续使用已签收的各自制版。旋刃和护盾图鉴预览及旋刃预约预览使用 [当轮单武器实机录像](art/previews/)；护盾按原规则通过游戏中获得，预约列表保持原范围。

复审页每次显示一件武器。透明原图、实战图、动图后立即提供对应两项 A/B/C/D 与意见。填写两项后提交，才进入下一件。单项保存至本机浏览器，可回改，完成后可导出两件 JSON。W05 → W06 → 记录与可选六武器对照。[网页入口](review/index.html) · [六武器同屏证据](review/media/six.png)

## 主创逐项复审记录

审核基准：`fc63e2ca56e8c109ec458b881ff80e522a1a48d5` 的 RC3.2.5 固定混合包。已签收的图标 B/B/A/A/B/B 及 W01–W04 造型与动作继续保护。

| 项目 | 实战造型 | 攻击／防护动态 | 补充意见 |
| --- | --- | --- | --- |
| W05 旋刃护卫（B 版，2026-12-05 03:08 UTC） | A · 锁定 | B · 待精修 | 无 |
| W06 离子护盾（B 版，2026-12-05 03:09 UTC） | A · 锁定 | A · 锁定 | 无 |

主创原文：
- “RC3.2.5 W05 旋刃护卫复审：实战造型 A；攻击动态 B；补充意见：”
- “RC3.2.5 W06 离子护盾复审：实战造型 A；防护动态 A；补充意见：”

第二批累计 **8/9 A、1/9 B、0 C/D**。W04 与 W06 全部定稿，W05 图标及实战造型定稿；唯一未签收项为 W05 攻击动态。

### 下一轮唯一 B：W05 旋刃攻击动态

建议内部候选名 RC3.2.6（非发布版本）。主创未指定具体动态问题，以下为制作者诊断及精修建议，不是额外用户决定：

- 以 RC3.2.5 为保护基准；全部 36 张已签收 UI 图标、W01–W04 造型与动作、W06 造型与防护动态、W05 已签收的静态战斗精灵及轮廓原样保留。
- 先核查实际游戏中的绕舰运动、旋刃姿态、自身旋转与轨道运动的区别、拖影、真实接触帧与击中反馈。在不修改既有武器行为的前提下，改善运动连续性、刀刃可读性、切割感及连续命中反馈。仅改变必要表现层；不改轨道、转速公式、判定半径、实际接触点、冷却、伤害、随机数、存档及成长规则。
- 建议提供原版与两种局部动态候选（例如姿态/残影优化、接触/切光优化；经诊断决定实际方案），使用相同条件、真实运行包、足够长的连续攻击实录，同时给原生实际尺度与局部近邻放大视图。不凭空添加命中或模拟攻击冒充实机。
- 验证 W05 已签收静态造型与其他武器已签收资源、动作、图标一致；复用同种子、旧档、UI、进化/融合和性能回归。更新 W05 实战预览，保留 W06 及其他已通过的预览。历史包及证据保留，提交同一 Draft PR #6；未验证项标 BLOCKED，不合并、不发布。
- **逐项审核：** 只展示 W05 攻击动态的新旧实机图及动图，紧接本项 A/B/C/D 评分、修改意见与单项提交入口；不要求重审已通过的造型或 W06。该项通过后再展示混合六武器综合效果，按原约定确认后启动 W07–W09。

当前仅更新签收记录及下一轮建议，RC3.2.6 素材、构建及测试尚未实施。

## 固定包与验证范围

`0.7.0-rc3.2.5` ZIP 的 SHA-256 为 `d8cbc3d1a3be0202bdbaa59a2175e2eb64c4a3c1ee3d0b3046428c11a61e50a1`。固定包以 RC3.2.4 B 为基底，导弹签收资源逐字节选用 A。静态校验逐一比对全部 36 张已签收 UI 图、首批动作模块和 W01–W04 预览；从 RC3.2.4 B 继承 436 个逐字节相同的条目。路径、压缩包完整性及清单由 `package.py --verify` 校验。

静帧来自真实运行包、同种子、同模拟时间的隔离 QA。双轨 GIF/MP4 为同布置下的独立实时录制，各轨轻微相位差属于录制时序。实战短片为静音。本地原生 Safari、手机硬件和人工听感在本轮缺席，列为 BLOCKED。主创本轮逐件复审已完成，唯一未签收项为 W05 攻击动态。W07–W09 待该项通过及六武器混合确认后继续。

## 实机回归

| 检查 | 结果与证据 |
| --- | --- |
| 普通新档 | Chrome 正常开局，种子 601。首次选卡约第 4.0 秒获得旋刃，第 10.5 秒获得护盾，约第 75.8 秒结算。 [战斗](review/media/ordinary-fight.png) · [结算](review/media/ordinary-result.png) · [记录](review/tests/natural-chrome-a.json) |
| 同种子状态 | 3 个种子 × 6 个构筑，每组比较 RC3.2.4 B、RC3.2.5 和 RC3.2.4 A，18 组完全一致。覆盖三个单装、六武器、进化和融合，包含轨道、投射物、伤害、护盾、计时/计分、存档快照和规则随机数。 [记录](review/tests/parity-chrome.json) |
| 实际战斗画面 | 导弹 A 的待机、出弹及命中战斗区与签收包逐像素一致。隔离 QA 中，旋刃确实命中，基础护盾格挡一次、船体保持 100/100，经过原冷却后实际恢复。 [导弹像素比对](review/tests/frozen-missile-pixel.json) · [战斗状态](review/tests/capture-chrome.json) · [录像结果](review/tests/film-chrome-a.json) |
| 八处 UI 与旧档 | Chrome 五档视口，包括 390×844 触控模拟。Edge 和 WebKit 各跑 821×462 与三个实际图鉴预览。用 RC3.2.4 B 的真实待选卡旧档刷新到 RC3.2.5，保留原 run ID、选项和刷新次数并继续到结算。 [Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json) |
| 六武器压力 | 1280×720 Chrome，37–38 个在屏敌人。本机隔离采样，旧 B → 混合候选 → 旧 A → 旧 B，各约 5.8 秒。帧间隔 p95 均 16.7ms，候选绘制 p95 1.1ms，四段超过 50/100/250ms 的帧均为 0。 [完整帧样本](review/tests/perf-chrome.json) |
| 逐件复审页 | 测试一屏只有一件，表单位于图与动图之后，空评级无法提交，提交后推进，刷新可继续，返回可修改，最终 JSON 可导出。 [交互检查](review/tests/review-html.json) |

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc325-combat-polish
prior=design/star-salvage/v070/crazygames/quality-rc324-weapons
python3 "$root/package.py" --verify
node "$prior/browser.cjs" "$rc324_b_url" "$rc325_url" "$rc324_a_url" "$evidence" parity
node "$prior/browser.cjs" "$rc324_b_url" "$rc325_url" "$rc324_a_url" "$evidence" ui
node "$root/test-review.cjs" "$review_url" "$evidence/review-html.json"
python3 "$root/make_evidence.py" "$evidence"
sh "$root/make_motion.sh" "$rc324_film_directory" "$evidence"
```

复用浏览器脚本中的 `old` 表示 RC3.2.4 B，`a` 表示 RC3.2.5，`b` 表示 RC3.2.4 A。浏览器需要 Playwright。制作原生 PNG 需要 Pillow，录屏转码需要 ffmpeg。精修范围为国际 H5 稿件，继续同一个 Draft PR #6。
