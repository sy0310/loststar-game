# 第二阶段界面实机验收

## 首页

电影版 C3A 将游戏标题、主行动、舰体和终极融合预览安排在独立区域。机库版 C3B 使用同一舰体资产、机库地面和实际起始武器。两版都保留开始、继续、整备和中英文切换。

- [电影版 · 821×462](screenshots/home-cinematic.png)
- [机库版 · 821×462](screenshots/home-hangar.png)

## 战斗 HUD

HUD 区分船体耐久和护盾状态，放大武器与配件图标。Boss 阶段沿用既有的半血阈值。低血量以船体面板状态呈现。

- [普通入口的战斗 HUD](screenshots/battle-hud.png)
- [Boss 第二阶段 · QA 实机](screenshots/boss-phase-2.png)

## 选卡

卡片使用运行时的武器、类别、配方与推荐状态。主炮齐射数量、导弹数量和基础伤害、电弧连锁上限、冷却、船体修复和回收范围由当前运行规则计算。精英奖励布局随可选卡数居中。

- [普通三选一卡 · 实际开局](screenshots/card-normal.png)
- [单张精英战利品 · QA 实机](screenshots/card-one.png)
- [两张奖励卡 · QA 实机](screenshots/card-two.png)
- [雷暴蜂群融合 · QA 实机](screenshots/card-fusion.png)

## 结算和飞船整备

结算显示实得零件、武装状态及下一局可尝试的现有配方。整备显示余额、可购买项目和到下一次强化的差额。

- [主动返航 · 实际开局](screenshots/result-withdrawn.png)
- [胜利 · QA 实机](screenshots/result-victory.png)
- [船体失守 · QA 实机](screenshots/result-defeat.png)
- [整备 · 普通入口](screenshots/refit.png)

## 验证

使用 Chromium 和 WebKit，在 821×462、1280×720、1920×1080、390×844、320×568 下分别检查两版首页的中英文，共 40 个组合。正常入口另外验证两版 821×462 的整备往返、一键开局、键盘选卡、刷新续局、暂停和主动返航。QA 截图通过临时浏览器上下文打开现有实机测试接口，使用真实卡池、结算函数和 Boss 阶段状态。

[浏览器脚本](browser.cjs) · [测试结果](results.json)

本轮卡片演示使用静态武器图标。图鉴解锁列表依赖后续图鉴数据。
