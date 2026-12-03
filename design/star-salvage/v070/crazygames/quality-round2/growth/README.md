# 第二阶段成长实验

## 对照与实验开关

| 方案 | 新档规则 | 改动变量 |
| --- | --- | --- |
| P0 | 完整美术 V03 的原成长 | 原选卡、原经验、精英高级奖励 75% |
| P1 | 上轮配方 V03 | 配方推荐、11–23 级经验，沿用 75% |
| P2 | `round2Growth: P2` | 基于 P0，普通卡池优先补一个有效攻击卡位 |
| P3 | `round2Growth: P3` | 基于 P2，有即时攻击选项后才考虑合法配方组件 |
| P4 | `round2Growth: P4` | 基于 P3，可在选卡时选择下次推荐目标或切回自由探索 |
| P5 | `round2Growth: P5` | 基于 P3，6–10 级且有效武器总等级低于 5 时，经验阈值微调 4%–8% |
| P6 | `round2Growth: P6` | 基于 P3，达到进化双满条件后，连续两次精英奖励未掷出高级奖励，第三次合格奖励触发一次保底。已可融合时沿用原抽取 |

P2–P6 只在新开的对应实验局写入规则。已有 P0、P1 快照的卡池、当前选项、经验和战利品继续按快照规则运行。P2–P6 保留首张选卡和低血修复优先，所有推荐从当前合法选项中挑出。P4 切换推荐目标在下次生成普通选项时生效。

## 可复现模型

回放采用真实打包的 `game.js`、`balance.js`、`art-catalog.js`。固定 907×510、1/60 秒更新、普通新档、无整备与预装配、无重抽。每次选择真实卡池里的索引。弱走位用定时方向键，其他策略使用同一避险和拾取算法。随机选卡由独立选卡随机序列驱动。配方策略可见推荐标签时优先其卡，控制无标签时使用同一个即时收益评分。900 秒四条路线另按目标武器、配件与进化排序。不同种子和策略分别记账，提前死亡的样本保留终局值，固定时间指标只用到达该点的样本。

探索组从固定的 413、92、38191 起步，补齐到 30 个种子。每个方案使用五种策略。验证组另取 60 个未参与调参的种子。耐力模型使用第三组种子。具体种子和执行组合由脚本写入结果，固定时间点、所有升级与合法选项、掉落和选择结果等收录于逐局数据。

`firstFire` 按 0.45 秒采样并包含主炮 `pulse` 指标。先启动的 300 秒探索批次保留了原字段，主炮并未计入当时的第一发筛选，所以开火结论使用单独的 10 秒同种子补测。早期探索的 `largestDamageGap` 表示击杀间隔，随后运行将击杀与伤害间隔分列。

```sh
P0=/absolute/path/to/full-review-candidates/V03
P1=/absolute/path/to/progression-candidates/V03
PROBE=prototypes/salvage-survivor-demo/international/crazygames-round2-growth-probe.cjs
FIXTURES=prototypes/salvage-survivor-demo/international/crazygames-round2-growth-test.cjs
node "$FIXTURES" "$P0" "$P1" /tmp/lostship-growth-fixtures.json
GROWTH_ARMS=P0,P1,P2,P3,P4,P5,P6 node "$PROBE" "$P0" "$P1" /tmp/lostship-growth-explore.json
GROWTH_CAP=10 GROWTH_ARMS=P0,P1,P2,P3,P4,P5,P6 node "$PROBE" "$P0" "$P1" /tmp/lostship-growth-opening.json
GROWTH_SET=validation GROWTH_ARMS=P0,P3 node "$PROBE" "$P0" "$P1" /tmp/lostship-growth-validation.json
GROWTH_SET=endurance GROWTH_ARMS=P3 node "$PROBE" "$P0" "$P1" /tmp/lostship-growth-endurance.json
```

| 源文件 | SHA-256 |
| --- | --- |
| P0 `game.js` | `f4c5dedf1543640b3d6809555cd201da44a044b1054d2dbe37b69655ee30fe25` |
| P1 `game.js` | `b89c55c20728a9e5a1f5716a514160a7bb055a0432dedf4d082fce50637a0a62` |
| 两版 `balance.js` | `d634e0d522d2585664a7c7b446d1053d0f5a2c6a0ca70276d5b9c20561ffd92e` |
| 两版 `art-catalog.js` | `b74530a577c589fa3bc6b520ac89c0080ce9e6cdf4d2c2ac324cdb4280cb9a9e` |

## 规则与随机数

13 组确定性检查覆盖旧档、首卡、多个有效武器、目标切换、刷新、低血修复、满槽、已满级等待战利品、已进化、融合消耗、弱势经验和精英保底。P0、P1 各用 413、92、38191 同步重放至死亡或 120 秒，候选对照的快照和选项相同。[规则测试数据](rule-fixtures.json)

P0 的粒子在模拟更新阶段调用 `rr()`，与选卡共用 `rand()`。受控插入单个粒子会调用四次 `rand()`。种子 413 下一次抽卡的 ID 从 `lens/singularity/lock` 变为 `prism/cannon/lock`。成长实验保留现有随机流。相同种子、相同操作并且迄今产生同样状态时可逐步对照，不同选择导致实战状态或粒子数量变化后，后续随机事件可能分叉。浏览器帧率差异和渲染负载属于单独实测。

## 正常入口与开局补测

Chrome 和 Playwright WebKit 均通过三个 907×510 生产脚本检查。种子 413 的 P0、P1 已保存选卡切换到 P3 后，原规则、原选项、键盘选择保持正常。P4 新档在真实下拉列表选中星环奇点后可以重载续玩，保留目标与当前选项。模型靶场的 QA 入口在浏览器中没有打开。Playwright WebKit 的结果限于本次宿主。[浏览器测试数据](browser-checks.json)

10 秒补测覆盖 P0–P6 各 150 局，共 1,050 个开局。七组首次主炮开火均采样于 0.90 秒，首张选卡中位数 4.27 秒，P10–P90 为 3.88–5.15 秒。10 秒击杀中位数 22、等级中位数 2，各组相同。该结果覆盖默认主炮开局。[10 秒逐局数据](opening-10s.ndjson.gz)
