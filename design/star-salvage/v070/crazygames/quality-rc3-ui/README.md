# 《失物号》v0.7.0 RC3 像素界面与武装探索

审核基线 `fc6e9d7`，本轮固定包源码 `55bbbb3`。RC3 是供主创签收的独立 CrazyGames 候选。原 RC2 电影版仍是 Basic Launch 首选归档。

| 入口 | 用途 | 固定文件 |
| --- | --- | --- |
| [综合 45954](http://127.0.0.1:45954/) | 机械版界面与隐藏探索新档规则 | [RC3 综合 ZIP](packages/lostship-v070-rc3.zip) |
| [视觉 A 45951](http://127.0.0.1:45951/) | 精密机械，保留 RC2 卡池和定向对照 | [Visual A ZIP](packages/lostship-v070-rc3-visual-a.zip) |
| [视觉 B 45952](http://127.0.0.1:45952/) | 能源节点与紫晶界面，使用相同机制 | [Visual B ZIP](packages/lostship-v070-rc3-visual-b.zip) |
| [探索 45953](http://127.0.0.1:45953/) | 隐藏探索与新档规则，沿用对照外观 | [Discovery ZIP](packages/lostship-v070-rc3-discovery.zip) |
| [RC2 电影版 45915](http://127.0.0.1:45915/) | 原始冻结对照 | [RC2 交接目录](../quality-rc2/basic-launch/README.md) |

[可交互 HTML 审核 45935](http://127.0.0.1:45935/review/) · [SHA-256 与构建身份](packages/index.json) · [验收与自评](evidence/acceptance.md) · [成长对照](evidence/growth.md) · [固定包普通新档全程原声](review/media/ordinary-real-time.mp4) · [固定包 CI](https://github.com/sy0310/loststar-game/actions/runs/47365813684)

## G0–G6 实施索引

| 阶段 | 实施与证据 |
| --- | --- |
| G0 | [RC2 界面问题核查](evidence/rc2-audit.md)。所有样本以实际固定包为基线 |
| G1 | [视觉规范、像素网格、字体与许可](ART.md) · [装备 PNG 及文件摘要](art/generated/index.json) · [可重复生成脚本](art/forge.py) |
| G2 | [实际界面与动态对照](review/index.html)。主炮、配件、进化、融合、暂停及战斗 HUD 进入两套视觉候选 |
| G3 | [D0–D4 状态、规则与兼容](DISCOVERY.md)。恢复普通随机选择，保留合法刷新、旧在途卡和旧分组 |
| G4 | 图鉴、整备、起始武器、强化、阶段胜利、结算和排行榜接入综合包，详见 [审核清单](evidence/acceptance.md) |
| G5 | [浏览器、尺寸、存档等原始测试](evidence/) · [成长模型](evidence/growth.md) |
| G6 | [四份固定包](packages/) · [面向主创的审核页面](review/index.html) |

## 复现

在 `packages` 下通过 `shasum -a 256 -c SHA256SUMS` 核对。每份 ZIP 解到新目录，在包含 `index.html` 的目录运行 `python3 -m http.server 45954`。其他候选用表内各自端口，参加初次体验者使用独立浏览器配置。审核页以本目录为静态服务根运行在 45935。

构建通过 `prototypes/salvage-survivor-demo/international/crazygames-rc3-build.cjs <新目录> <候选>` 从固定 RC2 ZIP 派生。使用构建 SHA 检出运行，`package.py --verify` 可验证二进制、公用素材与历史包一致性。

原始验证入口位于 `prototypes/salvage-survivor-demo/international/`。浏览器使用 `crazygames-rc3-browser.cjs <RC2 URL> <RC3 URL> <输出目录> <matrix|fixture|legacy|edge|webkit>`。成长使用 `crazygames-rc3-model.cjs final <RC2解包目录> <视觉A解包目录> <RC3解包目录> <输出NDJSON>`。原声实跑使用 `RC_GROWTH_PILOT=1 R5_GATE_CAPTURE=1 node crazygames-round5-live.cjs <RC3 URL> <新输出目录> ionbastion 721222113 901 ordinary video`。浏览器录制使用项目 Playwright 依赖。
