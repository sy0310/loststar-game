# 第四阶段 · 后期平衡收敛

[Draft PR #6](https://github.com/sy0310/loststar-game/pull/6) · 运行基线 `5365079` · 证据基线 `9096008`

本轮在独立的 CrazyGames 横屏包中验证 300–900 秒。原始测试先做同种子配对，逐击记录伤害、修复和护盾拦截。对照四种选卡策略与两套走位，再单独筛选 L1–L5 及组合 L6。独立验证使用另一批 60 个种子，每条路线至少 60 局，首五分钟沿用 80% 存活、60% 存活者进化的门槛，目标融合门槛为 60%。每路线 30% 通关率是内部收敛参考。

浏览器长测、资源及存档回归、逐路线实录使用有明确身份的候选包。手机、两位独立评审、人工听感、十人盲测和主创美术签收另行记录。

## 试玩与证据

- [HTML 审核页](review/index.html)
- [电影版固定 ZIP](packages/lostship-v070-round4-l6-cinematic.zip) · [机库版固定 ZIP](packages/lostship-v070-round4-l6-hangar.zip) · [SHA-256](packages/SHA256SUMS)
- [后期死亡分析](evidence/deaths.md) · [四路线平衡](evidence/balance.md) · [实机回归和长帧](evidence/regression.md)
- [三融合 1080p 完整原声战斗](evidence/round4-combat-1080p.webm) · [零改装普通新档实机](evidence/ordinary.json)

解压任选一个固定包，用仓库的预览服务从独立目录启动。电影版是正式验证对象。机库版沿用阶段二 C3B 的首页和守卫者 B 方向，单独保留给主创审核。

```sh
node prototypes/salvage-survivor-demo/serve.cjs --root /path/to/unpacked-build --port 45864
```

新版规则只写入新档。续存沿用原存档中的规则，并保留其选卡和战斗随机流。完成 900 秒的普通实机记录来自同一个候选包；长帧与八段卡片预览分别采用明确标注的合法预装夹具。预览中的攻击、碰撞和命中均由游戏引擎运行。
