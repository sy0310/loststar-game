# RC3.2.10 自动维修舱修复动态复审

主创此前对 W09 实战造型评 **B**、修复动态评 **D**，补充意见为「在更明显一点」。本轮以 RC3.2.9 A 固定包为基线，单独重做 W09 修复动作，保留已签收的 A 版 UI 和原有战斗待机主体。W09 造型、W07 攻击动态、W08 技能动态的 B 项仍待精修。

[单项复审](http://127.0.0.1:46075/review/index.html) · [试玩 A](http://127.0.0.1:46074/) · [试玩 B](http://127.0.0.1:46076/) · [固定包 SHA-256](packages/SHA256SUMS)

| 候选 | 实际修复动作 |
| --- | --- |
| A · 机械臂维修 | 两节关节臂从舱体伸出，夹头贴合原有船体维修点，实际回血期间出现短促焊花。恢复满血后，两臂收回。 |
| B · 修复能量脉冲 | 舱体在真实回血期间向原有维修点输送薄荷绿色能量。能量到达后短暂显示修复标记。 |

两版都通过游戏现有的正向回血事件触发。减弱动态模式保留定点接触反馈，省去伸缩和飞行。透明像素帧用于维修臂节、夹头、焊花、能量和接触标记，由源帧以最近邻方式打包。[透明像素源帧](art/raw/) · [图集及材质清单](art/sheets/) · [制版脚本](draw_sprites.py) · [表现实现](repair-visuals.js)

## 实机与回归

[原版 / A / B 同时点静帧](review/media/repairpod.png) · [实机 GIF](review/media/repairpod.gif) · [8 秒实机 MP4](review/media/repairpod.mp4)

三路画面取自运行包 Canvas，以同种子、同一真实受伤事件、每秒 24 帧采集，局部最近邻放大。录像是隔离 QA，静音供美术复审。普通新档证据单列。

- **真实回血**。Lv1 维修舱在原版及 A/B 均把船体值从约 98.6324 恢复至 100，实际修复 1.3676。逐帧对照中第 16 帧开始回血，第 147 帧满血。A 焊花和 B 能量传递均仅在真正修复时绘制。A 满血后只完成收臂。测试同时验证减弱动态和本来已满血的情况。[实际绘制记录](review/tests/repair-draw.json)
- **同种子状态**。七组捕获夹具、21 组运行状态在原版及 A/B 一致。内容包括 W09 单装、混装、密集战斗、真实伤害与恢复。固定包中 488 个原文件保持逐字节一致，包含 `src/game.js`、签收图标、维修舱主体、先前的 W07/W08 动画。[运行状态](review/tests/parity-chrome.json) · [场景事件](review/tests/capture-chrome.json) · [包文件差异](packages/identity.json)
- **保护帧**。比对 W01–W06 各自的待机与出手、W07、W08、原有组合及 W09 满血待机、满血收臂后画面，检查区域内像素一致。[逐组区域](review/tests/paired-pixels.json)
- **桌面与触控仿真**。Chrome 对两版检查 821×462、907×510、1280×720、1920×1080 和 390×844 触控视口，回归旧档续玩与结算。另用 Edge、Playwright WebKit 检查 A 版 821×462。所有新版 W09 预览都来自各自候选的运行包。[Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json)
- **普通新档**。固定 B 包以种子 479 开局，从实际选卡取得 W09，后续升至 Lv2，约 83.0 秒进入正常结算。 [实机战斗](review/media/ordinary.png) · [实机结算](review/media/ordinary-result.png) · [轨迹](review/tests/natural-chrome-b.json)
- **短时帧间隔**。Chrome 1280×720，37–38 敌，每段独立采样约 5.2 秒。以基线、A、B、基线顺序，帧间隔 p95 为 16.8 / 16.7 / 16.7 / 16.8 毫秒，各段大于 50、100、250 毫秒的帧均为 0。 [时间序列](review/tests/perf-chrome.json)
- **审核页**。仅提供 W09 修复动态的 A/B 选择及 A/B/C/D 评级。通过 Chrome 刷新恢复、JSON 下载、素材解码、表单必选和移动视口溢出检查。页面保存到当前浏览器，可导出意见。[交互记录](review/tests/review-chrome.json)

## 固定包

| 候选 | ZIP | SHA-256 |
| --- | --- | --- |
| A | [RC3.2.10 A](packages/lostship-v070-rc3.2.10-a.zip) | `d4308cf69c449cd41ad7bb843d97fb148d58719de76957b5761511611fd98bc4` |
| B | [RC3.2.10 B](packages/lostship-v070-rc3.2.10-b.zip) | `3f671c4e22bb8e0f5ac399994f67580bb95e362e28eec2ec8e002fc6da741666` |

原生 Safari、实体手机及人工听感仍为 BLOCKED。两版留在 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6) 等待主创选择及签收。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc330-weapons
harness=design/star-salvage/v070/crazygames/quality-rc327-weapons/browser.cjs
python3 "$root/draw_sprites.py"
python3 "$root/package.py" --verify
RC327_REPAIR_DAMAGE=2.6 node "$harness" "$old_url" "$a_url" "$b_url" "$evidence" capture
node "$harness" "$old_url" "$a_url" "$b_url" "$evidence" locked
node "$root/test-repair.cjs" "$old_url" "$a_url" "$b_url" "$evidence/repair-draw.json"
sh "$root/make_motion.sh" "$evidence"
node "$root/test-review.cjs" "$review_url" "$evidence/review-chrome.json"
```

制作脚本需要 Pillow、能显示中文的字体和 ffmpeg。浏览器回归需要 Playwright。候选须解压后从 HTTP 入口启动。
