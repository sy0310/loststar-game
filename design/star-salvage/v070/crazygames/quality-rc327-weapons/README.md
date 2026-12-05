# RC3.2.7 第三批基础武器

基于 [前六件最终签收](../quality-rc326-blade-motion/README.md#六武器综合最终签收--2026-12-05-0659-utc) `3f77cf2` 和 RC3.2.6 B 固定包。两个候选都加入 W07 折跃棱镜、W08 引力锚、W09 自动维修舱的全部表现，并继承签收的 W01–W06 图标、实战主体、动作与预览。本轮验收范围为国际横屏 H5 候选。

[逐件审核](http://127.0.0.1:46045/review/index.html) · [试玩 A](http://127.0.0.1:46044/) · [试玩 B](http://127.0.0.1:46046/) · [SHA-256](packages/SHA256SUMS)

## 新造型与实际能力

| 武器 | A | B | 实际行为与反馈 |
| --- | --- | --- | --- |
| W07 折跃棱镜 | 双叉机械单晶，桃红折射面与少量青色电接点 | 三棱镜阵列，紫钢框架与金色接头 | 在原轨道节点显现和充能。晶弹沿原发射点与原始路径可见，切光来自真实伤害事件。 |
| W08 引力锚 | 三爪约束环与铜色锁栓 | 四角铜紫机械引力笼与暗色中心 | 机械中心跟随实际的吸引落点。外缘使用实际作用半径，内部束环按原脉冲节拍收束，显示原有聚怪和伤害。 |
| W09 自动维修舱 | 方舱双机械臂与青绿电池 | 弧形环舱与开口双机械臂 | 左后位置跟随舰身。只有实际恢复发生时才亮起传输线，能源到达原有两处舰内锚点。实际恢复量、频率、上限沿用已有规则。 |

六张 UI 设计母图使用内置 ImageGen。每个方案从独立六格源图制成 16/24/32/64/96/128px 透明图标，36 张图均验证尺寸、二值透明边缘与 RGBA。实战俯视精灵在自己的网格上制版，包含棱镜节点与晶弹、引力核心的三个状态，以及维修舱待机与通电帧。[生成提示与制版记录](SOURCES.md) · [36 图来源与 SHA](art-manifest.json) · [俯视源帧](art/native/) · [图集清单](art/sheets/)

棱镜与引力锚沿用两个合法起始入口。三件均有实际武器 Lv1 图鉴预览，维修舱继续从游戏中取得，起始武器入口范围沿用基线。[实机预览源](art/previews/)

## 主创审核记录

审核基准为提交 `eca2491` 的 RC3.2.7 A/B 固定包。

| 武器 | 采用造型 | UI 图标 | 实战造型 | 技能动态 | 意见 |
| --- | --- | --- | --- | --- | --- |
| W07 折跃棱镜 | A | A · 锁定 | A · 锁定 | B · 待局部精修 | 无 |
| W08 引力锚 | A | A · 锁定 | C · 返工 | C · 返工 | 无 |
| W09 自动维修舱 | 待审 | 待审 | 待审 | 待审 | — |

W08 主创原始审核（2026-12-05 18:24 UTC）：“RC3.2.7 W08 引力锚审核：采用造型 A；UI图标 A；实战造型 C；技能动态 C；补充意见：”。锁定 A 版六档 UI 图标；实战造型与技能动态为 C，须返工而非局部精修。不得将 UI 图标改为 B 版或擅自重新生成。W07 攻击动态仍为 B，其图标和实战造型继续锁定。第三批目前已审核六项：3 A、1 B、2 C；W09 三项待审。

W08 返工建议（主创未填写具体意见，以下为制作者建议）：重新核对原引力中心及实际作用半径，按 A 图标的三爪约束环、铜质锁栓、紫钢环形机身与暗色核心独立绘制更有结构和材质的原生战斗精灵；重新设计真实聚怪、脉冲与命中动态，使吸引方向、中心与边界清楚可辨，保留真实敌机可读性。不得增加实际作用范围、改变聚怪、伤害、时序或其他玩法规则。W01–W06 及 W07 已签收素材继续保护。先完成 W09 单件审核，再汇总返修范围及新候选；不将 C 视为通过。

下一件为 W09 自动维修舱，图标、静帧、动图后紧跟该件独立方案和评级，不再重复 W07/W08。当前仅记录主创决定，尚未实施返工，也未修改历史固定包。

## 运行证据

- [W07 静帧](review/media/prism.png) · [动图](review/media/prism.gif) · [8 秒实机 MP4](review/media/prism.mp4)
- [W08 静帧](review/media/gravity.png) · [动图](review/media/gravity.gif) · [8 秒实机 MP4](review/media/gravity.mp4)
- [W09 静帧](review/media/repairpod.png) · [动图](review/media/repairpod.gif) · [8 秒实机 MP4](review/media/repairpod.mp4)
- [两组合法六槽混装](review/media/mixed.png)。前三件签收武器与本批三件同场，以及后三件签收武器与本批三件同场。两组合计覆盖九种基础武器。

三轨录像来自原包/A/B 实际 Canvas 的同模拟时点，每路连续 8 秒、24fps。夹具只提供位置、合法装备与一次真实受击，棱镜、聚怪及维修由游戏规则运行。录像采用原速演算与近邻裁切，静音用于动作审核。普通新档为独立证据。隔离夹具下三版同样记录到棱镜伤害 240、基础引力半径 92、引力伤害 712，以及最多 1.833 船体恢复。[实际事件与最终状态](review/tests/capture-chrome.json)

审核页按 **W07 → W08 → W09** 逐次呈现，图标、精灵、实际静帧与动图紧邻本项方案和三项评级。原交付页复用已确认的 W07 结果，从 W08 继续呈现；W08 本次审核已写入本报告，下一件在对话中直接审核 W09。单件提交后进入下一件，浏览器保存待审项的本机意见并支持回改，导出 JSON 包含已确认结果。三件签收后再单独确认合法构筑的综合效果。

## 固定包

| 候选 | ZIP | SHA-256 |
| --- | --- | --- |
| A | [RC3.2.7 A](packages/lostship-v070-rc3.2.7-a.zip) | `391918e716ad446ce13f06adc1ee09962b054f9345d7f610809ad1e1e4acf5f0` |
| B | [RC3.2.7 B](packages/lostship-v070-rc3.2.7-b.zip) | `ce92fee077667763852e4e1c6e201b8b8da4e81fd4dedcbd6e1efe1783b6408a` |

两包各有 454 个基线条目逐字节相同，包含前六件 UI 及其战斗资源、存档、平衡和随机数相关文件。每包只有两个旧预览与四个加载／视觉条目修改。维修舱预览与本批视觉资源为新增条目；战斗代码通过严格锚点仅接入绘制与真实事件。已签收六武器组合在同条件下，对比区域像素完全一致。[构建身份](packages/identity.json) · [签收组合像素比较](review/tests/approved-pixels.json)

## 验证

- **同种子和高级形态。** 三个种子、七种构筑，21 组完整快照在原版/A/B 中一致。覆盖三个单件、两组合法混装、进化与融合，以及真实投射、引力中心及维修状态。[状态](review/tests/parity-chrome.json)
- **八处 UI 与旧档。** Chrome 两包分别验证五档视口、Edge 和 WebKit 验证 821×462。实际点击覆盖选卡、HUD、暂停、图鉴列表、图鉴详情、起始选择、现有配方和回航结算。配方及起始选择按棱镜/引力锚的现有资格，维修舱显示于其余适用入口。RC3.2.6 B 待选卡旧档继续到新包，run ID、选卡和剩余刷新数保留并完成结算。[Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json)
- **普通新档。** 最终 A 种子 601 在实际选卡中取得棱镜和引力锚，约 45.9 秒返航。最终 B 种子 479 取得棱镜和维修舱，约 83.2 秒完成结算。两场合计取得三件，正常游戏无需隔离档。 [A 战斗](review/media/a-ordinary.png) · [B 战斗](review/media/b-ordinary.png) · [A 轨迹](review/tests/natural-chrome-a.json) · [B 轨迹](review/tests/natural-chrome-b.json)
- **实际选卡截图。** [A](review/media/a-cards.png) · [B](review/media/b-cards.png)
- **混装性能。** Chrome 1280×720，37–38 敌，每段隔离约 5.2 秒。原版、A、B、原版四段帧间隔 p95 均 16.7ms，绘制 p95 分别为 1.1/1.2/1.2/1.4ms。超过 50/100/250ms 的帧均为零。 [原始采样](review/tests/perf-chrome.json)
- **审核页。** 逐件画面、三项必填评级、重新打开续审、返回改评、导出和窄移动布局通过。[原始交互检查](review/tests/review-html.json) · [W08 接续检查](review/tests/review-w08-handoff.json)

本轮美术定稿待主创逐件签收。原生 Safari、实体手机和人工听感因设备及参与条件列为 BLOCKED。继续 Draft PR #6，保持开发候选状态。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc327-weapons
python3 "$root/draw_sprites.py"
python3 "$root/extract_icons.py"
python3 "$root/package.py" --verify
node "$root/browser.cjs" "$old_url" "$a_url" "$b_url" "$evidence" capture
sh "$root/make_motion.sh" "$evidence"
node "$root/browser.cjs" "$old_url" "$a_url" "$b_url" "$evidence" parity
node "$root/test-review.cjs" "$review_url" "$evidence/review-html.json"
```

需要 Playwright、Pillow、ffmpeg 与中文字体。候选解压后通过本地 HTTP 运行。完整浏览器矩阵用 `ui [chrome|edge|webkit]`，`RC327_EDGE` 指向桌面 Edge。短场景压力用 `perf` 单独运行。
