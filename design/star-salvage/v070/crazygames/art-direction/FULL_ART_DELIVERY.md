# v0.7.0 四张设计板实机复查

当前候选源码 `a5666dc`。本轮补齐首批 A01 切片之外可落地的游戏画面，并把设计板里的示意机制留在设计记录中。V03 用作镜头对照，V01 和 V02 一并构建供主创选择。

[本机完整审阅页](http://127.0.0.1:45710/review/full/) · [V01](http://127.0.0.1:45731/) · [V02](http://127.0.0.1:45732/) · [V03](http://127.0.0.1:45733/) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

## 设计板逐项对照

| 设计板 | 实际接入 | 核验 |
| --- | --- | --- |
| A01 主舰与终极融合 | 三档俯视主舰和独立首页斜视图继续使用。补齐爆裂刃环、星环奇点、星舰壁垒的基础与进化武器图标、融合图标、刃环／奇点双层／炮塔挂载、弹道和命中帧。雷暴蜂群维持六架蜂机。 | 同一配方分别展示基础、进化、融合选卡、实战共 16 个状态。浏览器按真实按钮完成四次融合。固定步长下四融合的伤害、弹数、敌军血量和位置均与首批 A01 逐项相等。 |
| A02 敌方阵容 | 9 个普通／访客机型、5 个精英、4 个 Boss 全部重绘。暖色敌方反应堆与尾焰、青白玩家和访客识别分开。精英、Boss 和监视者在真实攻击预警或半血阶段显示独立充能层。 | 同机位对照三个阵容及 Boss 二阶段。旧飞船中心、喷口、炮口、俯视方向和多圈碰撞数据完整保留。攻击仍由原有各 profile 控制。 |
| A03 星域与战场道具 | 五段场景从 0、180、360、540、720 秒衔接。深空层、星点层与残片层独立绘制。经验晶体、零件、修理箱、地雷、真实引力井与跃迁入场分别呈现。 | Canvas 记录确认五段均绘制实际背景、残片、三种拾取物和地雷。暗背景与危险层分开，减少动态效果偏好下背景与残片静止。 |
| A04 界面、特效与声音 | 首页四融合预览、血量／真实盾状态、武器配件栏、三种选卡颜色、结算和整备。炮口、受击、爆炸、盾破、跃迁及融合命中使用相应帧。两首原曲和原音效结构继续使用，候选总混音在限幅器前提高 2 dB。 | 横竖屏中英文复测、普通档结算、实际 1080p 游戏混音，另用 Chromium 和 WebKit 验证声音的播放、切换、静音、暂停和限幅。 |

A03 中可破坏箱、可进入的传送门、场景伤害或碰撞，以及 A04 刷新币、盾掉落、S 评价为概念提案，实际玩法仍使用当前规则。五段场景只改变渲染。真实奖励、键位、碰撞、配方及掉落口径取自现有运行代码。

## 素材与包

新增或重绘 91 项原生绘制或图集。游戏累计解码 107 个画面资源。透明层、2× 最近邻导出、原资产来源及碰撞锚点见清单。三个固定包均验过根入口、ZIP 完整性与 SHA-256，并用不同端口隔离本机存档。

[原生素材和分层](production/additional/) · [实际构建验证](evidence/full-art-assets.json) · [四融合和敌方对照](evidence/full-four-board-checks.json) · [审阅页](review/full/index.html)

## 性能、普通局与待验

[运行记录](evidence/full-art-runs.json) · [浏览器矩阵](evidence/full-art-browser.json) · [音频检查](evidence/full-art-audio.json) · [性能记录](evidence/full-art-performance.json)

Chrome 和 WebKit 共通过 56 组候选包检查，含 CrazyGames 八个横屏容器、竖屏触控模拟、资源恢复与减少动态效果。两引擎 38 项音频检查通过。30 敌、30 秒、1920×1080 的同机对照均约 60 fps，首批 p95 16.7 ms，本轮 p95 16.8 ms。两段 1080p 原声的峰值分别为 −13.6 与 −12.9 dBFS。

普通 V03 从首页开局，5.24 秒首选卡，300.12 秒达到 1,352 击落、502 零件，期间未进化或融合。另一次正常开局在 105.13 秒主动结算并重开成功，记录在同一候选。两次是独立的新档与普通输入操作，结果用于走通真实入口。另用同一包的隔离 QA 档合法预装三种融合及满整备，以固定步长走完 900 秒、击退 Boss 并进入胜利结算。此处用于验收实际结算路径。[十五分钟 QA 数据](evidence/full-art-endurance.json)受控档证明四条融合的装备、表现和对敌伤害，普通档用于观察首分钟、五分钟和结算。本轮画面和声音候选沿用 CQ2 的既有节奏。现阶段仍需要主创选舰体、确认材质与听感，并复查手机真机、低配 Chromebook、Edge、高刷新率、无讲解的新玩家和实际融合到达时间。待上述审核后再冻结发行候选和平台封面。

## 复现

从有原送审 ZIP 的机器运行，先用既有布局生成脚本产生 CQ2，再构建独立候选。

```sh
python3 design/star-salvage/v070/crazygames/art-direction/production/verify_additional.py
node prototypes/salvage-survivor-demo/international/crazygames-layout-lab.cjs "$UNPACKED" "$LAB" --quality
node prototypes/salvage-survivor-demo/international/crazygames-art-lab.cjs "$LAB" "$NEW_OUTPUT" --full-art
node prototypes/salvage-survivor-demo/serve.cjs --root "$NEW_OUTPUT/V03" --port 45733
```

浏览器回归命令为 `crazygames-art-smoke.cjs <证据目录> <V01 URL> <V02 URL> <V03 URL> --full`。四融合、同机位敌方阵列和五段场景的受控对照使用 `crazygames-full-art-test.cjs <首批 A01 URL> <新候选 URL> <证据目录>`。脚本只在隔离浏览器页面临时打开 QA。
