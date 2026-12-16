# R5.7 重力动效回归

G4 开发自测。以 PR #7 远端 86fe92f、本地 9070a23 后的 TapTap R5.6 双语竖屏 ZIP 为基线。手机进入整备选引力锚，开局遇敌时可看见从外向内的连续吸入，进化与融合也能辨认方向。图鉴、升级卡与起始武装预览需同步。保留原图集、边界、减少动态效果设置、平衡及存档。

核对 21 件武装普通及密集战斗、两组混装、旧档续关、交互、构建与平台回读。浏览器隔离场景用于检查实战绘制和判定，模拟结果与 TapTap 真机、主创签收分开记录。未提审，不改线上版本。

## 实测记录

- TapTap H5 中文 844604、英文 844603，文件大小、方向、版本和自测码回读一致。未绑定。源码补丁和生成包按本目录及 packages/SHA256SUMS 确认，Git 提交号只标识基线。
- 基于原 21 件武装隔离脚本，普通与密集场景各运行 6 秒，24 Hz 推进。Chromium 390×844 中文与 WebKit 360×640 英文各 46 场，包含两组混装。记录实际命中、格挡或维修及绘制调用。中文与 R5.6 同种子逐帧状态和事件摘要相同，仅三项重力及相关混装有绘制差异。游戏内减少动态效果开启后，三项重力共 6 场采样绘制摘要与旧版相同。
- 21 项预览逐帧解码有变化，重录引力锚 1 级、坍缩星核、星环奇点。候选录制所用绘制脚本与最终包相同。录像为隔离敌群，含高血量目标和进化前置，无音轨。中英文触控模拟通过整备预览播放、新开局、升级、暂停和恢复。中文模拟存档通过折射 5 次续关与 6 次拒绝。未执行 TapTap 真机复核、听感及主创验收。
- 在本目录执行 python3 package.py cn packages/lostship-taptap-r5.7-motion-cn.zip --check 复查。英文用 en 替换两处 cn。父包来自同级 r56-recovery/packages。运行脚本仅注入 QA 浏览器，不进入 ZIP。

## R5.7 复核

[重力新旧对照，左旧右新](evidence/gravity-before-after.mp4)依次展示引力锚、坍缩星核、星环奇点。每段 6 秒，使用同一测试敌群和输入。录制时固定了装备与敌人，未改动实际渲染和伤害代码。

[旧版读档报错](evidence/cn-before.png) · [中文续关](evidence/cn-home.png) · [英文续关](evidence/en-home.png)

复用 R5.6 的 verify.cjs 时，将新包解到 new-cn 和 new-en，旧包仍用 R5.5。重力回归使用 evidence/audit.cjs，依赖 @playwright/test、Chrome 和 WebKit。把两个候选解压后的 lostship-star-surge 目录分别放到临时目录的 site/cn、site/en，使 index.html 直接位于各自目录。以下命令在临时目录执行，设置脚本目录 EVIDENCE 为本页同级 evidence 的绝对路径。

```sh
node "$EVIDENCE/server.cjs" site 49257 &
server_pid=$!
VFX_PACKS=cn node "$EVIDENCE/audit.cjs" http://127.0.0.1:49257/ audit
VFX_PACKS=en VFX_ENGINE=webkit VFX_SIZES='[[360,640,2]]' node "$EVIDENCE/audit.cjs" http://127.0.0.1:49257/ narrow
node "$EVIDENCE/smoke.cjs"
kill "$server_pid"
```
