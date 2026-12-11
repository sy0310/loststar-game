# CrazyGames v0.7.0 专项 · G1 竞品及规则核查（2026-12-03）

**状态：公开页面样本 20/20 已核查（15 核心、5 邻近）；实际逐分钟试玩 0/20，未通过 G1 完整验收。** 本报告只从官方公开游戏页提取玩法、控制、方向（有披露时）、评分等，不将描述当作实际试玩或平台 KPI。评分是检索页面当时的显示值，统计范围与票量不同，不用于跨游戏排名。公开可玩页面不证明 Full Launch。

## 规则（官方文档）
- [发布流程](https://docs.crazygames.com/)：[FAQ](https://docs.crazygames.com/faq/)：初次 QA 评估技术、原创、好玩程度；Basic Launch 真实玩家测试 7–21 天，至少 7 天且 500 plays 后结束，未满 500 第 21 天结束；重新提交需显著改进。区分初次拒审与 Basic KPI 不佳。
- [Basic Launch 指标](https://docs.crazygames.com/resources/basic-launch-metrics/)：2026-11-23 起新开/重启 Basic Launch 增加 CTR。优秀表现参考均非固定过审线：平均时长 10 分钟以上、D1 10–15%、1 分钟转化 80%+、CTR 同类 Basic 前 20%；启动建议 10 秒以内、体积 20 MB 以下。
- [技术](https://docs.crazygames.com/requirements/technical/)：总文件 250 MB、1500 文件；无 SDK 的 Basic 下载不超过 50 MB，移动首页资格 20 MB。Chrome/Edge；Safari 不良可被禁用，4 GB Chromebook 不良可被禁用。竖屏加填充可接受，不把横屏当作强制要求。移动触控仅在支持移动端时必须。
- [Gameplay](https://docs.crazygames.com/requirements/gameplay/)：DPR1 关键桌面容器 821×462、907×510、1077×606、1216×684，1280×720、1366×768、1536×864、1920×1080；英文本地化、可读性、高刷新率物理一致；禁止自建全屏按钮、外部导流；PEGI12。Full 阶段新用户直接进玩法或最多 1 次点击。
- [质量](https://docs.crazygames.com/requirements/quality/)：目标清楚，玩法内引导、即时反馈、节奏、原创、设备适配、画风与音效一致。
- [封面/视频](https://docs.crazygames.com/requirements/game-covers/)：1920×1080、800×1200、800×800 三封面；16:9、2:3 两种 1080p 预览视频，15–20 秒、≤50 MB、无声，首帧用封面，禁止黑边、促销文字、默认光标和快进；像素画风可以保留，但不可输出模糊、低清成品。
- [官方封面实验](https://docs.crazygames.com/resources/artwork-experiments/)：平台内 A/B 需要已发布 Full Launch；本项目当前只能先本地盲测，不假称平台 CTR 实验。

## 20 款样本
| ID | 游戏/来源 | 分组 | 页面评分（快照） | 页面有据可查的内容 | 可借鉴而非照搬 |
|---|---|---|---:|---|---|
| A01 | [Swarm Survivor](https://www.crazygames.com/game/swarm-survivor-ygx) | 直接竞品·太空自动攻击 | 9.1 | 8+武器、支援技能、10–15分钟火力成长 | 早期快速获得多种火力；突出自己已有的终极融合，而非再做同质武器。 |
| A02 | [Space Survivors: Bug Swarm](https://www.crazygames.com/game/space-survivors-bug-swarm) | 直接竞品·太空割草 | 9.1 | 6星球、10分钟、5级武器+搭档进化、双方向支持 | 清晰进化配方、不同星域和关卡目标。 |
| A03 | [Void Scrappers](https://www.crazygames.com/game/void-scrappers) | 直接竞品·太空割草 | 9.2 | 收集废料、解锁角色和武器、局外属性成长 | 失败后的资源用途、新飞船构筑差异。 |
| A04 | [Hyperspace: Quantum Fracture](https://www.crazygames.com/game/hyperspace---quantum-fracture-fez) | 直接竞品·科幻弹幕 | 8.7 | 自动射击、敌方激光舰、多类威胁、双方向 | 强化精英攻击预警与躲避反馈。 |
| A05 | [Swarm Overload](https://www.crazygames.com/game/swarm-overload) | 核心竞品·融合 | 8.9 | 5地图、进化、连锁清屏、随机事件、永久树、数字选卡 | 用差异化攻击行为突出融合，不只是伤害倍率。 |
| A06 | [Last Lantern](https://www.crazygames.com/game/last-lantern) | 核心竞品·融合 | 9.4 | 35武器、觉醒后双武器融合、6英雄、多模式 | 已有4终极融合是可用卖点但不是独占机制；将路线图和触发条件做清楚。 |
| A07 | [Shadow Survivors](https://www.crazygames.com/game/shadow-survivors) | 核心竞品·进化 | 9.2 | 10英雄、5地图、9武器进化、永久升级 | 让初始武器和最终构筑有差异。 |
| A08 | [Laser Survivor](https://www.crazygames.com/game/laser-survivor) | 核心竞品·像素割草 | 9.1 | 5英雄、5地图、10主动+10被动、任务 | 保持像素风一致；目标与解锁清晰。 |
| A09 | [Hordewalkers](https://www.crazygames.com/game/hordewalkers) | 核心竞品·自动战斗 | 9.3 | 独特英雄、10分钟、Boss、成就解锁 | 首局目标清晰；每次出战有目标。 |
| A10 | [Endless Waves Survival](https://www.crazygames.com/game/endless-waves-survival) | 核心竞品·割草 | 9.7 | 多角色、无尽敌潮、战利品解锁道具 | 复玩构筑与跨局奖励。 |
| A11 | [Survival Ops](https://www.crazygames.com/game/survival-ops) | 核心竞品·俯视肉鸽 | 9.2 | 60+技能、英雄、随机地图、永久成长、1–3选卡 | 键盘操作闭环；区别于单纯堆内容。 |
| A12 | [Tiny Ranger](https://www.crazygames.com/game/tiny-ranger) | 核心竞品·成长 | 9.1 | 伙伴、关卡Boss、营地、装备 | 把飞船整备页变成清晰可达的下局目标。 |
| A13 | [Survivor: Space Battle](https://www.crazygames.com/game/survivor-space-battle) | 核心竞品·竖屏对照 | 9.2 | 竖屏、生存、武器制作 | 竖屏可以上线，横屏不是充分或必要条件。 |
| A14 | [10 Minutes Till Dawn](https://www.crazygames.com/game/10-minutes-till-dawn) | 核心竞品·桌面弹幕 | 9.5 | 10分钟目标、手动射击 | 目标可一眼理解；键盘鼠标操作优先。 |
| A15 | [Hero Battle - Fantasy Arena](https://www.crazygames.com/game/hero-battle---fantasy-arena) | 核心竞品·生存 | 8.2 | 多英雄、Boss、成就与榜单 | 高分不是唯一成功口径；研究挑战与成就结构。 |
| B01 | [Gun Hero: Cat Survival](https://www.crazygames.com/game/gun-hero-cat-survival) | 邻近·武器合并 | 9.0 | 合并枪械、增强火力 | 构筑变化应能直接看见。 |
| B02 | [Zombie Drive Survivor](https://www.crazygames.com/game/zombie-drive-survivor) | 邻近·载具割草 | 8.6 | 车辆解锁、关卡/无尽、数字键升级 | 不同飞船构筑和操作反馈；长期模式后置。 |
| B03 | [Rift Trooper](https://www.crazygames.com/game/rift-trooper) | 邻近·融合防御 | 8.9 | 卡牌融合、建筑、永久武器库、周榜 | 组合机制表达与局外升级路径。 |
| B04 | [Beacon Under Siege](https://www.crazygames.com/game/beacon-under-siege) | 邻近·波次射击 | 9.4 | 武器切换、战术打击、波次升级、明确防守目标 | 阶段目标、强敌预警、不同武器行为。 |
| B05 | [Reckon Days](https://www.crazygames.com/game/reckon-days-tou) | 邻近·增量防御 | 9.0 | 20秒波次、多个升级方向、自动资源 | 短周期目标与增量反馈；不引入闲置玩法。 |

## 结论（待试玩验证）
1. A01–04 是太空题材最直接参照；A05–08 是武器融合、进化和像素完成度参照。A13 为竖屏负对照，不能把宽度限制等同拒审。
2. 现有九种主动、八种辅助、八条进化、四条终极融合并不缺机制。融合在 A05/A06 已有同类成功实例，必须用原创武器行为、飞船挂载外观、配方可读性形成辨识度。
3. 候选差距是桌面画幅/可读性、鼠标键盘操作、早期实际战斗反馈、融合到达时间、复玩目标；不是马上添加大量地图/英雄。
4. 15 分钟原模式保留，短期不引入联网、付费、新广告、复杂社交或改微信备案内容。

## G1 未完成：20 款实测
同一 907×510 DPR1 容器，使用全新进度、同一测试者流程，逐款记录进入可操作、首次击杀/升级/关键选择、30s/60s/120s/180s/300s 截图、精英/进化时间、退出理由、下一局动机、输入方式和 FPS/明显卡顿。若首次死亡早于5分钟，记录死亡与重开，不用伪造满5分钟。每条原始录像和时间日志注明日期/浏览器/URL；没有可玩访问标 BLOCKED。至少核心 15 款都实测后复核优先级，邻近 5 款可聚焦独特机制。只使用页面和自录证据，不复制竞品素材。

## 状态
网页调研完成；真实试玩、原始拒审回执与真实平台数据缺失。G2/G3 可并行做不影响正式包的可逆实验，但不能以本报告判定拒审原因或宣布最终设计定稿。
