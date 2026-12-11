# Loststar RC3.6.1 全局美术协调与发行前收尾

候选 `0.7.0-rc3.6.1` 继承 RC3.6.0 `c6670cb`。本轮进入主创审核。经济倍率、人工听感、美术签收及实际宿主验收待确认。

- [可玩固定 ZIP](packages/lostship-v070-rc3.6.1.zip) · [SHA-256](packages/SHA256SUMS.txt)
- [交互审核页](review.html) · [人工听感与美术审核表](REVIEW.md)
- [运行时资产索引](evidence/runtime-inventory.json) · [原完整资产保护表](../quality-rc360-global/asset-registry.json)

## 美术与真实调用

- 五区合计十五个远景、中景、近景图层分开调色。远景保留暗部层次，中景的设施和残骸提高可见性，近景用较小幅度增强。沿用原像素纹理、视差速度、场景时间表、原地雷标记及攻击预警位置。 [深空](evidence/media/zone-deep.webp) · [残骸场](evidence/media/zone-salvage.webp) · [空间站](evidence/media/zone-station.webp) · [引力域](evidence/media/zone-gravity.webp) · [风暴域](evidence/media/zone-storm.webp)
- 核对九组舰上外挂、无人机、推进、炮台及各阶武器组合的实战条件帧。比对实际 Canvas 调用路径、射击数和伤害后，沿用这 21 件武器签收图。密战画面可继续分辨我方编队、敌方舰体、炮弹预警与背景设施，最终同屏协调由主创签收。 [混装截图](evidence/media/mounted.webp) · [密战截图](evidence/media/dense.webp) · [成对武装调用和输出](evidence/mixed-weapons.json)
- 发现布雷舰的追踪攻城弹分支调用玩家导弹旧图。将该分支换成较宽的赤色机械弹体，保留飞行轨迹、落点、爆炸判定、范围及时间。图源为既有的原创硬件图集。 [资产映射](art-map.json)
- 浏览器解码 263 个 Canvas 目录条目。51 个本轮及继承的重映射项目通过实际 Canvas 或可见 UI 路径记录；覆盖普通、访客、精英、Boss 攻击与损毁、环境、拾取、配件及整备。所运行场景无未知资产调用或 HTTP 资源错误。组合之外的罕见路径仍以原注册表和浏览器审查口径为准。 [已观测条件及路径](evidence/runtime-inventory.json)
- 固定包仅有 6 个已有成员改动，新增 16 个 PNG。固定包对照验证其他存量成员逐字节相等，包括签收武器、美术原稿之外的运行资产、音轨和数值表。 [打包校验](package.py)

## Boss 与有声实战

标准普通新档，种子 `157932`。真实浏览器以测试驾驶正常选卡和成长，通过四艘 Boss，15 分钟后选择继续并到达 15:25。获得两件进化并合成雷暴蜂群。下表时间是游戏时间；每个连续录像窗口按约 1× 节奏录制，未录窗口用测试驾驶推进。录像直接取自游戏 Canvas 和实时混音。

| Boss | 实际出场 | 首次出手 | 阶段转换 | 击毁、残骸入镜 | 有声连续实录 |
| --- | ---: | ---: | ---: | ---: | --- |
| 守卫舰 | 05:00.00 | 05:03.33 | 05:06.48 | 05:10.83 | [MP4](evidence/media/guardian.mp4) |
| 编织者 | 07:20.02 | 07:23.78 | 07:28.20 | 07:36.42 | [MP4](evidence/media/weaver.mp4) |
| 布雷方舟 | 10:50.02 | 10:53.95 | 10:54.13 | 10:58.05 | [MP4](evidence/media/ark.mp4) |
| 双相裁决舰 | 14:10.02 | 14:13.88，独立补录 | 14:16.43 | 14:21.65 | [普通局](evidence/media/judicator.mp4) · [开火补录](evidence/media/judicator-attack.mp4) |

普通局的双相裁决舰在开火前已被击毁。补录从 14:08.50 接入较低输出的隔离配置，由原时间表刷出裁决舰，保留原 Boss AI、预警、伤害和移动，在该配置真实记录 5 次出手，玩家随后失守。 [出场及解体事件](evidence/boss-events.json) · [裁决舰补录事件](evidence/judicator-attacks.json) · [贯穿整局的成长和选择](evidence/voyage.json)

正常启航、敌方蓄力、炮击、受击、融合与击毁均有非静音 AAC 原声片段，七段测得峰值 -11.8 至 -10.5 dBFS。受控定位到 `Nebula Groove` 曲尾后，观察到原播放器完成一次到 `Nebula Loop` 的交叉淡入淡出，暂停音乐归零，继续恢复单曲。真实人工听感仍待回执。 [开局](evidence/media/opening.mp4) · [无尽](evidence/media/endless.mp4) · [音轨和峰值](evidence/audio.json) · [播放状态](evidence/platform/host.json)

## 难度及经济实验

固定包默认标准。简单保留 RC3.6.0 的容错和配方供给，标准延续 C+，困难延续参考 B 的战斗设定。倍率仅在单局结算对本局实得零件统一取整；排行榜仍记录实际原始零件。整备、账户钱包与图鉴三档共享。成绩按难度、规则版本、流程阶段和整备条件隔离。简单继续排除在通用首页击杀最佳之外。每个档案有一个进行中航行，续玩沿用其开局难度和版本。历史 v1 航行保持 0%／100%／100%；新开航行进入 v2 榜。浏览器验证实收 120 零件分别入账 72／120／144，重复结算无重复收益。

| 难度 | RC3.6.1 候选 | 含失败的全样本期末每分钟入账中位数 | 三档同种子同策略均到 15 分钟时的每分钟入账中位数 |
| --- | ---: | ---: | ---: |
| 简单 | 60% | 88.95 | 88.33 |
| 标准 | 100% | 149.43 | 143.60 |
| 困难 | 120% | 152.81 | 169.73 |

样本为 8 类策略、16 组匹配记录每档，15 分钟共同可观测样本 7 组。10 分钟或 15 分钟的记账为假设在该节点主动返航的投影，实际结算由浏览器回归独立覆盖。与 RC3.6.0 的 48 局战斗、成长、结局原始零件记录逐字段相等，差异为规则版本标签。前序 RC3.6.0 标准与 C+ 的 16 对机制回归仍可查。结果只覆盖本轮模型，并不代表真实玩家收益或最优刷取效率。 [数据、检查点和策略分层](evidence/economy.json) · [C+ 原机制回归](../quality-rc360-global/evidence/model-regression.json)

## 平台与验收

| 项目 | 观察 |
| --- | --- |
| Chrome / Microsoft Edge | Chrome 158.0.8127.36 与官方签名 Edge 158.0.4370.61，覆盖 1280×720、821×462 和 390×844 模拟布局、启动、暂停、续玩、榜单、三档入账及图像解码。密战 Chrome、Edge 各 253 帧间隔，p95 均 16.8ms，超过 50／100／250ms 各 0 次。 |
| Playwright WebKit | 同三视口的交互和存储通过。 |
| macOS 原生 Safari 27.2 | 原生进程页面读回验证 263 项解码、实际 Canvas、开局、暂停和续玩保持困难。系统关闭 Remote Automation；原生 Safari 的可信声源手势和完整流程仍待验。 |
| 手机和独立低配 | 当前无实体设备，BLOCKED。Chromium 竖屏和跨域 iframe 的 4× CPU 节流为模拟开局探针；本机密战采样与真机长时验收分别记录。 |
| CrazyGames 宿主 | 本地跨域 sandbox iframe 的开局、音乐、暂停及恢复通过，实际 Developer Portal Preview 缺少可用权限，BLOCKED。固定 ZIP 为 22,491,958 字节，解包为 23,544,791 字节，在官方桌面 50 MB 上限以内，超过官方移动首页无 SDK 的 20 MB 初始下载门槛。实际首载口径和上架宿主待测。 |
| 人工验收 | 听感、主创同屏美术签收和真人试玩待回执。 |

[Chrome](evidence/platform/chrome.json) · [Edge](evidence/platform/edge.json) · [WebKit](evidence/platform/webkit.json) · [原生 Safari](evidence/platform/safari-native.json) · [跨域宿主和音频](evidence/platform/host.json) · [CrazyGames 技术要求](https://docs.crazygames.com/requirements/technical/) · [CrazyGames 测试说明](https://docs.crazygames.com/sdk/intro/)

本地试玩地址为 [127.0.0.1:46610](http://127.0.0.1:46610/)；下载也可解压到本地静态 HTTP 服务启动。候选在 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6) 审核，历史固定包保留。
