# v0.7.0 G0／G1 主舰与雷暴蜂群审核

候选源码 `3c8d34f8faf12e23c1f0af113e3ef9c2e11ef52c`。本轮交付三档 A01 构建给主创选择，G1 视觉签收待审。V03 用于主要录屏及页面前后对照，三档都可直接试玩。

[本机 HTML 审核页](http://127.0.0.1:45710/review/) · [仓库审核页](review/index.html) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6) · [验收数据索引](evidence/index.json)

| 版本 | 舰体原生尺寸 | 本机入口 | 固定包 |
| --- | ---: | --- | --- |
| 原送审 0.6.11 | 24×24 | [原包](http://127.0.0.1:45700/) | `add034cd587cc5f12a27631684219c88a666149b8ad6129bf9c37e7a250a2fd5` |
| V01 | 24×24 | [试玩 V01](http://127.0.0.1:45701/) | [V01 ZIP](review/packages/lostship-v070-a01-v01-home-fix.zip) |
| V02 | 32×32 | [试玩 V02](http://127.0.0.1:45702/) | [V02 ZIP](review/packages/lostship-v070-a01-v02-home-fix.zip) |
| V03 | 48×48 | [试玩 V03](http://127.0.0.1:45703/) | [V03 ZIP](review/packages/lostship-v070-a01-v03-home-fix.zip) |

每档使用独立本机端口。下载的 ZIP 解压后可用任意本地 HTTP 静态服务器启动，入口为根目录 `index.html`。三档各 104 文件，约 5.11 MB。[当前固定包 SHA-256](evidence/home-fix-packages.json) · [首批包构建清单](evidence/asset-and-package-checks.json)

## 开始界面遮挡修订

新运行提交 `e28b143`，三档本机试玩入口已更新。390×844 中旧飞船元素约 272 CSS 像素高，容器只有 160 像素。360×640 中图片约 256 像素高，容器只有 92 像素。新版本给飞船图、背景轨道及其阴影独立的限高展示区。包体逐文件对照仅有 `index.html` 和 `src/locale.css` 变化。Chrome 与 WebKit 共通过 32 组回归，每组检查中英文首页的图片边界、信息区与按钮命中，并复测开局和续玩。

[修复前后实机截图](review/index.html#home-fix) · [三档新版固定包摘要](evidence/home-fix-packages.json) · [首页中英文与操作回归](evidence/home-fix-browser.json)

下方原验收记录所列运行源码、截图和录屏对应首批 A01 构建。

## G0 原图和原送审包

- A01–A04 四张 1448×1086 原始 PNG 由仓库导入脚本校验并提交于 `cc965bf`。远端原图均返回 HTTP 200 / image/png，GitHub blob SHA 与原字节的 SHA-256 均与清单一致。[概念原图](concepts) · [原图清单](concept-manifest.json)
- 原送审 ZIP 为本机原件，5,084,900 字节，87 文件，运行提交 `da820754`。A 与 ZIP 中全部运行文件逐字节一致。B/C/BQ/CQ/BQ2/CQ2 均从同一原件构建，各自仅修改原实验设定的三个运行文件。[七方案文件清单](evidence/layout-package-manifest.json)
- A/B/C/BQ/CQ/BQ2/CQ2 在 Chromium 和 WebKit 共完成 112 组桌面检查、28 组竖屏视口检查。桌面每组覆盖首页、真实开局、首张升级、移动、暂停和刷新续档。竖屏矩阵使用桌面输入模拟。[桌面结果](evidence/g0-desktop-matrix.json) · [竖屏结果](evidence/g0-portrait-matrix.json)
- 浏览器主动取消部分 BGM 预读取或刷新时的 MP3 Range 请求。测试单独保存这些取消记录，并对两首曲目验证 HTTP 206、音频 MIME 和确切长度。录屏另外验证了实际游戏混音总线。[录屏轨道及电平](evidence/video.json)
- 57 组 Q1/Q2 实际逻辑模型重新运行，输出 SHA-256 为 `1a54709319fcec7f5b363eacba85dcac2215e4e7b462e58f68fe7f6f64340e2b`，与既有 JSON 逐字节相等。[57 组记录](../evidence/q2-model-20261203.json)

## G1 主舰、首页、战斗与选卡

- 新舰身按三个原生网格独立绘制，逐档增加装甲接缝、边缘与材质细节。舰身、反应堆、炮塔、双喷口、盾层分别绘制。反应堆 4 帧、喷焰 8 帧、护盾 4 帧、两类电击命中各 6 帧。斜视首页舰体由独立的甲板、侧面、炮塔和尾焰合成。旧深空战场底图继续用作实际背景。[24 项可再生 PNG、图集和分层验证](evidence/asset-and-package-checks.json) · [绘制源](production/draw_assets.py)
- 三档舰身均为 48×48 逻辑像素、朝上绘制，再按飞行方向旋转。双喷口相对舰心用原偏移 `[-7,22]`、`[5,22]`，炮塔保留独立瞄准、挂载偏移和发射函数。素材表半径仍为 7。战斗接触与敌弹的基础阈值分别为 12 和 10，碰撞代码另计入另一实体的半径。调试截图显示三圈，常规 ZIP 关闭 QA。[三档截图与碰撞热区](review/index.html#ships)
- 三档采用既有 CQ2 作为对照，沿用 Q1 的实际 UI 和选卡逻辑。对照回放中，接触阈值、敌弹阈值、舰体朝向、独立炮塔瞄准、发射速度、蜂机数量、敌人受伤位置与伤害逐项相同。V01／V02／V03 的同种子雷暴蜂群均为 6 架。3 秒受控回放每档和 CQ2 均记录雷暴连锁伤害 5,600、蜂机弹相关伤害 4,035.1。[原始规则回放](evidence/game-runs.json)
- 新雷暴路线含基础蜂机、电弧、双进化、融合独立图标，以及蜂机实体、中央中继器、紫金／青白电弧和真实命中点的粒子帧。原版与 V03 的原声实录也提供普通开局和升级选择。受控档的融合卡使用真实配方、精英奖励和实际按钮选取。[基础／进化／融合画面对照](review/index.html#fusion) · [1080p 录屏](review/index.html#recordings)
- Google Chrome 158 和 Playwright WebKit 对三档在 907×510、1216×684、1920×1080 做桌面检查，另对 V03 做两项竖屏触控模拟、资源失败重试和减少动态效果。24/24 通过；从 URL 加 `?qa=1` 仍无法开启 QA。既有逻辑测试全套及 12 组历史生产素材验证通过。[候选浏览器测试](evidence/g1-browser-smoke.json) · [模型套件](evidence/existing-model-suite.log) · [既有素材验证](evidence/existing-art-suite.log)

## 普通新档观察

以脚本通过真实页面操作鼠标及三选一。每次用独立新档和正常随机，样本只用于验证玩法路径和展示素材。

| 样本 | 首次升级 | 截止 | 结果 |
| --- | ---: | ---: | --- |
| 原送审 A | 3.98 秒 | 106.81 秒 | 船体耗尽，11 级、451 击杀、365 零件，随后重开成功 |
| CQ2 | 5.16 秒 | 300.15 秒 | 7 级、223 击杀；首次 Boss 已出现 |
| V03 | 5.11 秒 | 300.10 秒 | 10 级、378 击杀；首次 Boss 已出现 |

另一次 V03 普通新档真实获得 60 零件，经暂停主动结算并购买一级船体。重开的船体上限从 100 提高到 116。原包普通采样到战败，故其 120、180、300 秒没有自然截图。原包精英、Boss 与四融合仍有标为 QA 的实际画面。CQ2 和 V03 的五分钟普通档均未出现进化或融合，尚需独立验证真人配装的到达时间。[普通档及 QA 日志](evidence/game-runs.json)

## 性能与审核状态

[30 秒 30 敌机测试](evidence/performance.json) 使用同一台 Mac、真实 1920×1080 Chromium Canvas 帧和游戏音频。五组约 60 帧/秒，p50 均为 16.7 ms，p95 为 16.7–16.8 ms，p99 均为 16.8 ms。24 个候选浏览器用例从导航至开战为 0.32–2.00 秒。内存字段是 Chromium 的粗略量化结果。本轮仍待主创按三档画面对照确认材质与战场清晰度，并在实际玩家入口补做手机、低配 Chromebook、Edge、高刷新率、15 分钟通关和真人听感。内部五维盲测与独立主创验收仍待安排。

| 项目 | 状态 | 依据 |
| --- | --- | --- |
| G0 原文件、原包与七组实验 | PASS | 四张原图远端回读，原 ZIP 摘要及文件对照，140 组视口检查 |
| G1 独立 A01 素材接入、雷暴命中、碰撞与方向 | PASS · 内部 | 24 项 PNG／图集、24 项浏览器、同种子碰撞与规则对照 |
| G1 三档选择与视觉签收 | 待主创 | 审核页提供三档链接、碰撞标注和原声 |
| 普通玩家成长与融合到达时间 | 待验证 | 两组横屏普通档采样至 300 秒，均未进化／融合 |
| G2–G5 敌方、Boss、作战环境、其余融合、UI、音频和玩法全面升级 | 冻结 | 依任务书，G1 主创签收后进入 |
| CrazyGames 平台、微信备案、正式发布 | 检查范围为本机与 Draft PR | 目标提交为 `codex/crazygames-v070-relaunch` |

## 复现

使用原送审 ZIP 或按任务书从 `da820754` 标记重建。A01 构建脚本应从上面指定的运行提交执行，以保留同一候选身份。脚本接收的输出目录须为新目录。

```sh
unzip -q "$BASELINE_ZIP" -d "$UNPACKED"
node prototypes/salvage-survivor-demo/international/crazygames-layout-lab.cjs "$UNPACKED" "$LAB" --quality
node prototypes/salvage-survivor-demo/international/crazygames-art-lab.cjs "$LAB" "$A01"
node prototypes/salvage-survivor-demo/serve.cjs --root "$A01/V03" --port 45703
```

测试命令见[证据索引](evidence/index.json)。三档同包的每个运行文件摘要可从[构建清单](evidence/candidate-package-manifest.json)逐项比对；选卡与截图中的数值来自真实玩法。
