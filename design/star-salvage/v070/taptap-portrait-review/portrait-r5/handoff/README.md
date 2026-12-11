# 《失物号》R5.2 · TapTap 双语言交付

[完整实机审核页](review.html) · [中文 H5 ZIP](packages/lostship-taptap-r5.2-cn.zip) · [英文 H5 ZIP](packages/lostship-taptap-r5.2-en.zip) · [SHA-256](packages/SHA256SUMS)

固定包沿用 R5.2 UI、插画、涂装和战斗。两版分别固定中文、英文，并移除语言切换。

## 版本与保护范围

审核基线 08d44a0c880611ae7d2b3d651abbe40ba2ba226f，打包源码 7000cc6db7fbfe396b79f96ab5f7cfec3d865b1b。英文图鉴将输出校准、矢量推进和修复增压统一为同名强化卡已经使用的 Weapon tuning、Vector drive 和 Repair tuning。

最终固定包与 R5.2 基线逐一比较，每包 512 项中的 510 项字节相同，差异为国际化和版本清单。所有既有 UI、美术、21 件武器、玩法和存档继续使用原文件。CrazyGames 两份原固定包均按历史 SHA-256 复核通过。

| 渠道 | 运行版本 | ZIP 大小 | 固定包 SHA-256 |
| --- | --- | ---: | --- |
| 国内中文 | 0.7.0-rc3.6.2-taptap.4-portrait-r5.2-review-cn | 17,473,394 B | 3c9f861ed6f56ace1f5a17902cddb806421aca585cbbd9a28e84ba0f3893957b |
| 国际英文候选 | 0.7.0-rc3.6.2-taptap.4-portrait-r5.2-review-en | 17,473,372 B | d40c62766ebdb1b3a50d0c8e186a50ad6c211f27adab4be3a2a2995d5fab153e |

两个包的 ZIP 入口为 lostship-star-surge/index.html。两包间仅入口 HTML 和版本清单不同。相反的 URL 参数、旧偏好、语言切换 API 均不能覆盖指定语言。[构建记录](packages/identity.json) · [与 R5.2 逐成员对照](evidence/r52-payload-diff.json)

## 验收记录

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 浏览器矩阵 | Chromium 与 WebKit 的双语包各覆盖三种竖屏和一组横屏，共 16 组。横屏确认竖屏样式作用域。 | [尺寸矩阵](evidence/browser-matrix.json) · [中文主流程](evidence/main-cn.json) · [英文主流程](evidence/main-en.json) |
| 触控、音频与存档 | 两版完成拖动、合法首卡、模拟切后台的音频恢复、刷新续局、返航只结算一次和主舰资源失败后的重试。 | [交互记录](evidence/mobile.json) |
| 难度及图鉴 | 实际切换开局难度和图鉴分类，覆盖未发现、无尽强化和续玩状态。英文测试逐屏扫描可见中文字。 | [中文](evidence/panels-cn.json) · [英文](evidence/panels-en.json) |
| 完整流程及分支 | 两份最终固定包均在 Chromium 用自动走位和虚拟时钟从普通新档通过游戏内 900 秒，进入无尽并主动返航。 最终包还复验隔离存档刷新、标准胜利、失败、无尽结算和无尽纪录。 | [中文后期](evidence/late-cn.json) · [英文后期](evidence/late-en.json) · [原版中文长程](evidence/r52-baseline-voyage-cn.json) · [原版英文长程](evidence/r52-baseline-voyage-en.json) |
| 平台预检 | 两份 H5 ZIP 通过官方 CLI 本地预检。 | [中文](evidence/h5-preflight-cn.json) · [英文](evidence/h5-preflight-en.json) |
| 实体设备及平台 | 依主创决定后续复验实体手机、宿主、实际锁屏与操作。当前交付两个 H5 固定包。 | [TapTap 国际常规分发说明](https://developer.taptap.io/docs/store/store-creategame/) |

英文 ZIP 为语言固定的 H5 候选。国际常规分发的公开文档使用 APK，后续将以项目实际开放的国际宿主测试入口为准。

## 390×844 实机截图

截图均为浏览器中的实际游戏，390×844 原比例 PNG。实体手机和 TapTap 客户端行为留待后续复验。 Boss 图来自最终固定包的普通新档。 突破封锁、无尽战斗及无尽结算图来自同一普通新档。标准胜利、失败和无尽纪录用最终固定包的隔离存档复验。

[中文最终包长程](evidence/fixed-voyage-cn.json) · [英文最终包长程](evidence/fixed-voyage-en.json)

### 首页与局外整备

| 界面 | 国内中文版 | 国际英文版 |
| --- | --- | --- |
| 首页 | [![国内中文 首页](screens/cn/01-home.png)](screens/cn/01-home.png) | [![国际英文 首页](screens/en/01-home.png)](screens/en/01-home.png) |
| 简单难度 | [![国内中文 简单难度](screens/cn/20-easy-difficulty.png)](screens/cn/20-easy-difficulty.png) | [![国际英文 简单难度](screens/en/20-easy-difficulty.png)](screens/en/20-easy-difficulty.png) |
| 困难难度 | [![国内中文 困难难度](screens/cn/21-hard-difficulty.png)](screens/cn/21-hard-difficulty.png) | [![国际英文 困难难度](screens/en/21-hard-difficulty.png)](screens/en/21-hard-difficulty.png) |
| 继续上次 | [![国内中文 继续上次](screens/cn/26-resume-home.png)](screens/cn/26-resume-home.png) | [![国际英文 继续上次](screens/en/26-resume-home.png)](screens/en/26-resume-home.png) |
| 飞船整备 | [![国内中文 飞船整备](screens/cn/05-refit.png)](screens/cn/05-refit.png) | [![国际英文 飞船整备](screens/en/05-refit.png)](screens/en/05-refit.png) |
| 整备里的起始武器入口 | [![国内中文 整备里的起始武器入口](screens/cn/15-refit-starting-weapon.png)](screens/cn/15-refit-starting-weapon.png) | [![国际英文 整备里的起始武器入口](screens/en/15-refit-starting-weapon.png)](screens/en/15-refit-starting-weapon.png) |
| 起始武器选择 | [![国内中文 起始武器选择](screens/cn/10-starter-picker.png)](screens/cn/10-starter-picker.png) | [![国际英文 起始武器选择](screens/en/10-starter-picker.png)](screens/en/10-starter-picker.png) |
| 涂装 | [![国内中文 涂装](screens/cn/13-paint.png)](screens/cn/13-paint.png) | [![国际英文 涂装](screens/en/13-paint.png)](screens/en/13-paint.png) |
| 涂装已装备 | [![国内中文 涂装已装备](screens/cn/14-paint-selected.png)](screens/cn/14-paint-selected.png) | [![国际英文 涂装已装备](screens/en/14-paint-selected.png)](screens/en/14-paint-selected.png) |

### 战斗、升级与暂停

| 界面 | 国内中文版 | 国际英文版 |
| --- | --- | --- |
| 普通战斗 HUD | [![国内中文 普通战斗 HUD](screens/cn/02-hud.png)](screens/cn/02-hud.png) | [![国际英文 普通战斗 HUD](screens/en/02-hud.png)](screens/en/02-hud.png) |
| 首次升级选卡 | [![国内中文 首次升级选卡](screens/cn/03-upgrade.png)](screens/cn/03-upgrade.png) | [![国际英文 首次升级选卡](screens/en/03-upgrade.png)](screens/en/03-upgrade.png) |
| 暂停 | [![国内中文 暂停](screens/cn/04-pause.png)](screens/cn/04-pause.png) | [![国际英文 暂停](screens/en/04-pause.png)](screens/en/04-pause.png) |
| 声音与显示 | [![国内中文 声音与显示](screens/cn/11-pause-audio.png)](screens/cn/11-pause-audio.png) | [![国际英文 声音与显示](screens/en/11-pause-audio.png)](screens/en/11-pause-audio.png) |
| Boss HUD | [![国内中文 Boss HUD](screens/cn/16-boss-hud.png)](screens/cn/16-boss-hud.png) | [![国际英文 Boss HUD](screens/en/16-boss-hud.png)](screens/en/16-boss-hud.png) |

### 图鉴

| 界面 | 国内中文版 | 国际英文版 |
| --- | --- | --- |
| 基础武装图鉴 | [![国内中文 基础武装图鉴](screens/cn/06-archive.png)](screens/cn/06-archive.png) | [![国际英文 基础武装图鉴](screens/en/06-archive.png)](screens/en/06-archive.png) |
| 装备详情 | [![国内中文 装备详情](screens/cn/07-equipment-detail.png)](screens/cn/07-equipment-detail.png) | [![国际英文 装备详情](screens/en/07-equipment-detail.png)](screens/en/07-equipment-detail.png) |
| 配件图鉴 | [![国内中文 配件图鉴](screens/cn/22-support-codex.png)](screens/cn/22-support-codex.png) | [![国际英文 配件图鉴](screens/en/22-support-codex.png)](screens/en/22-support-codex.png) |
| 未发现进化 | [![国内中文 未发现进化](screens/cn/23-locked-evolutions.png)](screens/cn/23-locked-evolutions.png) | [![国际英文 未发现进化](screens/en/23-locked-evolutions.png)](screens/en/23-locked-evolutions.png) |
| 未发现融合 | [![国内中文 未发现融合](screens/cn/24-locked-fusions.png)](screens/cn/24-locked-fusions.png) | [![国际英文 未发现融合](screens/en/24-locked-fusions.png)](screens/en/24-locked-fusions.png) |
| 无尽强化图鉴 | [![国内中文 无尽强化图鉴](screens/cn/25-endless-upgrades.png)](screens/cn/25-endless-upgrades.png) | [![国际英文 无尽强化图鉴](screens/en/25-endless-upgrades.png)](screens/en/25-endless-upgrades.png) |

### 结算、航行纪录与无尽

| 界面 | 国内中文版 | 国际英文版 |
| --- | --- | --- |
| 普通返航结算 | [![国内中文 普通返航结算](screens/cn/08-results.png)](screens/cn/08-results.png) | [![国际英文 普通返航结算](screens/en/08-results.png)](screens/en/08-results.png) |
| 结算更多入口 | [![国内中文 结算更多入口](screens/cn/12-results-more.png)](screens/cn/12-results-more.png) | [![国际英文 结算更多入口](screens/en/12-results-more.png)](screens/en/12-results-more.png) |
| 标准航行纪录 | [![国内中文 标准航行纪录](screens/cn/09-records.png)](screens/cn/09-records.png) | [![国际英文 标准航行纪录](screens/en/09-records.png)](screens/en/09-records.png) |
| 突破封锁 | [![国内中文 突破封锁](screens/cn/17-blockade-gate.png)](screens/cn/17-blockade-gate.png) | [![国际英文 突破封锁](screens/en/17-blockade-gate.png)](screens/en/17-blockade-gate.png) |
| 无尽战斗 HUD | [![国内中文 无尽战斗 HUD](screens/cn/18-endless-hud.png)](screens/cn/18-endless-hud.png) | [![国际英文 无尽战斗 HUD](screens/en/18-endless-hud.png)](screens/en/18-endless-hud.png) |
| 无尽结算 | [![国内中文 无尽结算](screens/cn/19-endless-results.png)](screens/cn/19-endless-results.png) | [![国际英文 无尽结算](screens/en/19-endless-results.png)](screens/en/19-endless-results.png) |
| 标准胜利结算 | [![国内中文 标准胜利结算](screens/cn/27-standard-victory.png)](screens/cn/27-standard-victory.png) | [![国际英文 标准胜利结算](screens/en/27-standard-victory.png)](screens/en/27-standard-victory.png) |
| 失败结算 | [![国内中文 失败结算](screens/cn/28-defeat.png)](screens/cn/28-defeat.png) | [![国际英文 失败结算](screens/en/28-defeat.png)](screens/en/28-defeat.png) |
| 无尽航行纪录 | [![国内中文 无尽航行纪录](screens/cn/29-endless-records.png)](screens/cn/29-endless-records.png) | [![国际英文 无尽航行纪录](screens/en/29-endless-records.png)](screens/en/29-endless-records.png) |

## 重现构建

依赖 Python 3 和 Pillow 11.3.0。在 portrait-r5 目录运行 python handoff/freeze.py --out <目录>。复验脚本位于 handoff 目录与 capture.cjs。
