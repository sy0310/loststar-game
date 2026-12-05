# RC3.2.6 旋刃攻击动态复审

依据 [主创复审记录](../quality-rc325-combat-polish/README.md#主创逐项复审记录) `72b020a`。W05 旋刃护卫的攻击动态为第二批唯一的 B。提交两个独立的国际横屏 H5 候选，保留已签收的六武器图标 B/B/A/A/B/B、W05 造型及 W01–W04/W06 的动作。W07–W09 等 W05 和六武器综合确认后启动。

[打开逐项审核](http://127.0.0.1:46035/review/index.html) · [试玩 A](http://127.0.0.1:46034/) · [试玩 B](http://127.0.0.1:46036/) · [固定 ZIP 与 SHA-256](packages/SHA256SUMS)

## 动作诊断与候选

RC3.2.5 同一航向角同时用于绕舰位置和刃身朝向，刀刃每转身一次就是完成一圈轨道；后方重绘的整把暗刃也容易读成另一个刀影。命中表现已经锚定实际坐标，但每个刃位只保存最近一个命中，多靶同一更新时先入列的切光会被覆盖。以上是制作者诊断，主创当时未指定动作问题。

| 候选 | 表现 |
| --- | --- |
| A · 姿态与轨迹 | 让同一张签收精灵在环绕时拥有独立朝向相位，用四个短像素表示轨迹。接触事件和原 150ms 切光节奏沿用。 |
| B · 连续切光 | 沿用原姿态与残影；每个刃位最多同时保留三个真实接触点。切光沿切线展开，持续上限 190ms。 |

两个候选都通过已有 W05 命中事件触发。刀刃中心仍使用原半径与 `time × 2.7` 的绕舰公式，碰撞坐标、伤害、冷却、随机数、存档及武器规则继承。减少动态模式沿用原朝向，省略轨迹及切光。战斗精灵、效果图集和 UI 图标均按原始字节继承。[视觉模块](blade-motion.js)

[实战静帧](review/media/blade.png) · [完整 1× 对照录像](review/media/orbit.mp4) · [局部 3× 对照录像](review/media/contact.mp4) · [环绕 GIF](review/media/orbit.gif) · [切光 GIF](review/media/contact.gif)

三个运行包从同一模拟时间开始，8 艘合法 skimmer 通过测试入口布置到原轨道，按游戏实际更新与画布绘制逐帧捕获。每路连续 9 秒、每秒 30 帧。实拍的原生内部画布裁切为 432×432，不改变模拟速度。局部视图为最近邻 3×，隔离 QA 剪辑为静音。每路发生 64 次真实接触、累计 1344 伤害，时间、序号、坐标及航向完全一致。[原始事件](review/tests/blade-replay.json)

复审页先显示 W05 这一项，实机动图后是候选、评级和意见。只有实际提交 A 才进入所选候选对应的六武器画面与综合确认。本机保存，支持回改与导出 JSON。

## 主创签收 · 2026-12-05 05:29 UTC

审核对象：`4ba656b3e204215d1d24fcde7ae4e9f21253a354`。主创原文：“RC3.2.6 W05 最终复审：选择方案 B；攻击动态 A；补充意见：”。

W05 攻击动态锁定方案 B（连续切光），评级 A，无补充意见。第二批累计 **9/9 A**，首批历史 **8/8 A** 继续有效。六件武器独立图标、造型及动态均通过。六武器固定图标组合 B/B/A/A/B/B，W05 动态采用本轮 B；以 RC3.2.6 B 固定包及 SHA-256 为下一阶段美术保护基准，A 仅作历史对照。

唯一剩余的人工门槛为六武器综合同屏确认：[选定 B 的实际画面](review/media/six-b.png)。按主创规定只呈现本项实机证据并紧跟独立评级及补充意见，不再要求重审 W05 或其他已签收项。W07–W09 待综合确认后启动。保持 Draft、不合并、不发布；当前仅记录签收，不修改游戏包。

## 固定包与回归

| 候选 | 固定包 | SHA-256 |
| --- | --- | --- |
| A | [RC3.2.6 A](packages/lostship-v070-rc3.2.6-a.zip) | `d509197b45caba35d822c0835540d8f3807b90871655b016c605abf37413b28b` |
| B | [RC3.2.6 B](packages/lostship-v070-rc3.2.6-b.zip) | `015ac6a85b2be28bcf62e794f337d2f2af9edde1ac04146f3052e21b1cc9f076` |

每个固定包有 456 个父包条目逐字节相同。仅加载入口、版本清单和 W05 的 Lv1 真实预览更新，并新增同一渲染模块。包校验要求改动路径与以上条目严格一致，`src/game.js`、战斗精灵、36 张图标、原护盾模块及其他武器预览均在逐字节保护范围内。[身份清单](packages/identity.json)

- **战斗与存档。** 3 个种子 × 6 种构筑，18 组在原版/A/B 完全一致，覆盖单装、多武器、进化与融合。导弹、护盾各三张同状态画面的战斗区域在两版上逐像素相同。 [同种子状态](review/tests/parity-chrome.json) · [图像比较](review/tests/unchanged-pixels.json)
- **普通新档。** 以正常页面启动 B，种子 601。约第 4.1 秒实际选到旋刃，第 97.0 秒完成结算。 [战斗](review/media/ordinary-fight.png) · [结算](review/media/ordinary-result.png) · [运行记录](review/tests/natural-chrome-b.json)
- **界面与旧档。** Chrome 的 A/B 各五档视口及 Edge、WebKit 的 821×462，验证八处界面、隐藏配方、预览解码及真实旧档续玩、剩余刷新和结算。 [Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json)
- **局部性能。** Chrome 1280×720，37–38 敌同屏。原版 → A → B → 原版，各采约 5.8 秒。帧间隔 p95 依次为 16.8/16.7/16.8/16.7ms，A/B 绘制 p95 均约 1.0ms，四段均无大于 50/100/250ms 的帧。 [原始帧样本](review/tests/perf-chrome.json)
- **审核页。** 验证单项显示、评级区贴在动图下方、A 解锁后才呈现匹配候选的六武器证据、改选后清空过期综合意见、刷新、导出与触控模拟布局。 [交互验收](review/tests/review-html.json)

W05 动态方案 B 已签收，六武器综合画面仍待确认。原生 Safari、真实手机与人工听感本轮缺少设备或参与，列为 BLOCKED。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc326-blade-motion
harness=design/star-salvage/v070/crazygames/quality-rc324-weapons/browser.cjs
python3 "$root/package.py" --verify
node "$root/replay.cjs" "$old_url" "$a_url" "$b_url" "$evidence"
node "$harness" "$old_url" "$a_url" "$b_url" "$evidence" capture
python3 "$root/verify_stills.py" "$evidence"
sh "$root/make_motion.sh" "$evidence"
node "$harness" "$old_url" "$a_url" "$b_url" "$evidence" parity
node "$root/test-review.cjs" "$review_url" "$evidence/review-html.json"
```

需要 Playwright、Pillow、可显示中文的字体及 ffmpeg。恢复预览可用固定 ZIP 解压后通过标准 HTTP 静态服务。开发继续使用 Draft PR #6。
