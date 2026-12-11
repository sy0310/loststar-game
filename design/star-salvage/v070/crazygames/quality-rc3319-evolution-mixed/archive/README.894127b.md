# RC3.3.19 · 八件进化武器综合实战审核

依据主创确认的八件单项签收，直接运行 `3f30ea3` 的 `0.7.0-rc3.3.18-a` 固定游戏，保留原始游戏 ZIP 字节。RC3.3.19 是本轮审核包版本。审核包内的原游戏 SHA-256 为 `12488295912c5256040701c69154735db146df1fa02c16d00050773c9f6e887d`。本轮待主创综合审核。

[综合审核表](http://127.0.0.1:46305/review/index.html) · [本地试玩签收游戏](http://127.0.0.1:46304/) · [八件签收图标总览](review/media/icons.png)

## 综合场景

| 场景 | 实际装配 | 真人审核素材 |
| --- | --- | --- |
| 远距贯穿与晶片分流 | 贯星轨炮、猎手蜂群、星链雷网、万花星阵 | [双视口同帧](review/media/line-stills.png) · [连续 GIF](review/media/line.gif) · [原尺寸 MP4](review/media/line.mp4) |
| 近身环切与护盾反冲 | 彗星弹幕、磁旋收割阵、反应壁垒、坍缩星核 | [双视口同帧](review/media/guard-stills.png) · [连续 GIF](review/media/guard.gif) · [原尺寸 MP4](review/media/guard.mp4) |
| 六槽 Boss 二阶段与密集敌群 | 猎手蜂群、星链雷网、磁旋收割阵、反应壁垒、万花星阵、坍缩星核 | [双视口同帧](review/media/boss-stills.png) · [连续 GIF](review/media/boss.gif) · [原尺寸 MP4](review/media/boss.mp4) |

三组各为 **11 秒连续原速游戏画面**。同组宽屏 1280×720 与紧凑 821×462 的 264 帧战斗状态、命中归因、装配和随机数逐帧一致。两种视口的武器 HUD 图标均正常解码、可见且位于视口内。暂停装备的 ID 与实际武装相符。普通新档独立运行约 42.58 秒后完成结算。[三组事件、选卡和图标](review/tests/mixed-chrome.json) · [实时普通开局](review/tests/ordinary-chrome.json) · [普通结算截图](review/media/ordinary-result.png)

### 采集口径

每组通过标准入口开新档。隔离 QA 为每件准备对应满阶基础武器与配件。首件用引擎真实 Boss 奖励取得，其后用原 XP 升级事件和合法进化卡逐一取得，实际点击及回执均保留。测试为 4、4、6 个武器槽，每组进化原配件数相同。猎手蜂群的引擎伤害记在 `drone`，采集同时确认四机与实际进化弹丸。三组均记录到每件已装备进化的实际伤害。

阵位、部分敌机起始血量、定点增援、精确来弹与录制起点为隔离布置。世界推进、敌群运动、Boss 跨过半血、伤害、牵引、受击与格挡均经原引擎。录制从真实浏览器视口逐帧取样，画面带完整 HUD，源 24 fps，GIF 15 fps，静音。上述场景用于可读性对照和界面验收。 [分组定义](scenes.json) · [逐帧一](review/tests/line-trace.json) · [逐帧二](review/tests/guard-trace.json) · [逐帧三](review/tests/boss-trace.json)

- **远距组** 起始 18 敌，战斗中定点补充三批。实际记录 166 次晶片折射。约 0.75 秒青蓝长束、短紫链与独立粉晶可分别识别，附近平行的伤害数字和舰载小枪口在紧凑尺寸更难读。约 2.04 秒敌机聚合时，粉晶和无人机命中点会叠在伤害数字旁。[远距对照](review/media/line-stills.png)
- **近身组** 起始 27 敌，战斗中定点补充两批。实际格挡 2 次，首次格挡约 0.42 秒，复充约 3.83 秒。舰体上的青蓝护场与偏离舰体的铜紫引力中心容易区分。约 3.29 秒右侧导弹冲击环和引力弧同处一侧，短时间内可能都被看作橙铜范围提示。[近身对照](review/media/guard-stills.png)
- **Boss 组** 起始 38 敌，包含预置在半血以上的方舟 Boss。约 0.42 秒实际命中进入二阶段，敌弹峰值 31 枚，结尾 Boss 仍在场。约 1.29 秒坍缩位置的粒子、伤害数字与敌群挤在一起，小敌机轮廓短暂被盖住。约 5.25 秒青蓝护场、紫刃、离散粉晶与远离舰体的引力弧仍可辨认。紧凑 HUD 六枚图标均在视口内，HUD 使用 16 px 签收源图且维持等比。相邻的紫色小图需要配合暂停名称复核。[Boss 同帧](review/media/boss-stills.png) · [HUD 尺寸](review/tests/boss-hud-chrome.json)

## 验收边界

102 张签收 UI 图标及全部精灵、技能与参数来自原 ZIP，未作二次编辑。两视口的配对录像用同一标准规则。Playwright WebKit 复核六槽 Boss 布置、进化选卡、图标、阶段与格挡，Chrome 为本轮采集基准。原生 Edge 当前宿主缺少可用可执行文件，原生 Safari、实体手机、人工听感本轮未复验。上述美术观察留待综合评级。 [WebKit](review/tests/boss-probe-webkit.json) · [审核表验证](review/tests/review-chrome.json) · [媒体 SHA-256 与时长](review/tests/media.json)

[下载综合审核 ZIP](packages/lostship-v070-rc3.3.19-evolution-review.zip) · [包 SHA-256](packages/SHA256SUMS)

ZIP 解包后可打开 `review/index.html` 观看审核材料，游戏原 ZIP 位于 `game/`。本地试玩端口 46304 指向原游戏。开发复现从独立游戏地址运行 `capture-mixed.cjs <URL> <输出目录> film`，随后运行 `make_media.py <输出目录> <原游戏解包目录>`。

请在同屏辨识、UI 对应、画面协调、技能区分、遮挡和亮度方面评定综合 A/B/C/D。[打开综合审核表](http://127.0.0.1:46305/review/index.html)
