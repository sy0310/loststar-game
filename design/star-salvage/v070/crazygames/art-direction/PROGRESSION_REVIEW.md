# 首五分钟构筑优化

[试玩 V03 配方候选](http://127.0.0.1:45743/) · [上一版 V03](http://127.0.0.1:45733/) · [审核页](review/full/index.html#progression) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

## 诊断和候选

上一版 300 秒普通档选了 16 次升级，部分选项与正在培养的武器无关，两个精英奖励都未补齐目标配方。精英奖励需要主动和配件各 Lv5，再走原有的 75% 高级选项判定。双进化仍须分别完成，之后从精英或 Boss 奖励选择融合。

新候选 `65b18f3` 给新局加配方推荐。首张升级仍沿用原随机池。玩家用选卡确定培养方向后，至多一个普通选项补当前配方，优先把攻击武器练到三级或补更接近完成的组件。其余选项继续加权随机。刷新有其他可选组件时切换推荐；缺少槽位的配方不会获得强制推荐。

中段经验只调新局的升级曲线。当前等级 1–10 的下一等级经验相同，11–23 逐步放宽再收回，24 起回到上一版。两条曲线均单调。武器和敌方数值、融合配方、三次刷新、精英奖励概率、装备槽及旧在途对局继续使用原来口径。对照包的素材、音频和底层平衡文件逐字节相同。

## 验证

- [36 次固定步长模型](evidence/progression-model.json)使用实际玩法代码。三种固定种子和三种策略对照原版、只加推荐、推荐加经验曲线、再加精英奖励偏置。选择推荐加经验曲线的候选，精英战利品仍沿用原抽取。
- [浏览器验证](evidence/progression-browser.json)覆盖 Chrome、WebKit 的 907×510、1216×684 和 390×844。旧局、中英文推荐位、新局首次升级、刷新恢复及选择后装备升级使用真实页面和 IndexedDB。保存中的已展示卡不会因新版本而重抽。
- [四融合威力回归](evidence/progression-fusion-parity.json)以同种子、同装备的受控输入，复核伤害、弹数和敌方血量、位置一致。
- [固定 V03 ZIP](review/progression/lostship-v070-progression-v03.zip)根入口为 `index.html`。[包体校验](evidence/progression-package.json) · [既有逻辑回归](evidence/progression-regression.log)
- [真实浏览器普通档数据](evidence/progression-natural.json)单独记录。固定种子，使用可见鼠标操作与三选一。它用于验证实际入口和推荐流程。固定步长模型用于对比策略。

## 五分钟固定步长对照

| 方案 | 存活到 300 秒 | 出现进化 | 出现融合 |
| --- | ---: | ---: | ---: |
| 上一版 | 5/9 | 0/9 | 0/9 |
| 仅配方推荐 | 6/9 | 1/9 | 0/9 |
| 配方推荐＋经验曲线 | 6/9 | 2/9 | 0/9 |
| 配方推荐＋经验曲线＋精英奖励偏置 | 6/9 | 2/9 | 0/9 |

选中的候选在种子 413 的两种策略中，分别于 157.45 秒和 232.78 秒达成猎手蜂群、星链雷网。两次进化来自同一种子。跟配方与雷暴优先的等级中位数分别由 13 降至 7 和 9，说明部分路线的击杀和经验增长仍弱。精英奖励偏置没有增加进化样本，且雷网比所选方案更晚出现，故候选沿用原战利品抽取。

## 普通浏览器实机对照

同用种子 413 与相同的走位、选卡策略，使用各版本的实际鼠标和按钮。走位会随各自敌情变化。两个新档都在 300 秒见到首个 Boss。

| 版本 | 首张卡 | 300 秒等级 | 300 秒击落 | 300 秒前结果 |
| --- | ---: | ---: | ---: | --- |
| 上一版 | 5.03 秒 | 9 | 370 | 8 次选卡，未进化 |
| 配方候选 | 4.72 秒 | 19 | 1,737 | 18 次选卡，3:51.66 进化为猎手蜂群 |

本轮实机候选选中了 11 次推荐。两局都未在五分钟内融合。单一同种子浏览器样本用于确认提示、实际选卡与精英进化流程，多路线和真人走位仍需复验。

[猎手蜂群实际进化卡](review/progression/candidate-evolution-card.png) · [候选 1080p 开局原声](review/progression/opening.mp4) · [候选 300 秒](review/progression/candidate-battle-300.png) · [上一版 300 秒](review/progression/previous-battle-300.png)

## 复现

```sh
node prototypes/salvage-survivor-demo/international/crazygames-art-lab.cjs "$LAYOUT_LAB" "$NEW_OUTPUT" --progression
node prototypes/salvage-survivor-demo/serve.cjs --root "$NEW_OUTPUT/V03" --port 45743
node prototypes/salvage-survivor-demo/international/crazygames-progression-probe.cjs "$BASELINE_PACKAGE/V03" "$MODEL_JSON"
node prototypes/salvage-survivor-demo/international/crazygames-progression-browser.cjs "$BASELINE_URL" "$CANDIDATE_URL" "$EVIDENCE_DIR"
```
