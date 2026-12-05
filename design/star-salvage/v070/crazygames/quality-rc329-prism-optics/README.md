# RC3.2.9 折跃棱镜攻击动态复审

主创复审基准为 RC3.2.8 `4e3c268`。W07 攻击动态评级 **D**，原因是晶链与闪电的视觉语言冲突。W07 A 版图标和实战主体已有签收。此轮以两套离散光学表现重做 W07 基础攻击动态，W08、W09 仍沿用 RC3.2.8 各自的待评版本。

[单项复审](http://127.0.0.1:46065/review/index.html) · [试玩 A](http://127.0.0.1:46064/) · [试玩 B](http://127.0.0.1:46066/) · [固定包 SHA-256](packages/SHA256SUMS)

## 原因与新方案

原版晶弹出射会写入一条从舰体到棱镜节点的装饰，随后进入闪电渲染分支。多节点充能另有节点互连。两版候选都在表现层屏蔽这两种基础棱镜连线。原装饰对象依旧按既有顺序进入数组并遵守容量上限，以保持其余武器的效果配额与时序。W03 电弧与进化、融合分支沿用基线。

| 候选 | 实际表现 |
| --- | --- |
| A · 分离折射碎片 | 出射点展开短三向棱面，晶弹沿原轨道采样留下少量分离棱片，命中时由真实接触点向外散开。 |
| B · 短促棱镜脉冲 | 出射处展开一对局部透镜瓣，飞行以明亮晶弹为主，真实接触点出现四段锐利的几何切光。 |

两套效果由独立的透明像素帧构成。发射光只在实际出射点，尾迹取真实晶弹采样位置，命中效果源于游戏伤害事件。减弱动态设置下保留晶弹及静态短反馈。[制版脚本](draw_sprites.py) · [原生特效源帧](art/raw/) · [表现层代码](prism-optics.js)

## 运行证据

[原版 / A / B 相同时间的实战静帧](review/media/prism.png) · [对照 GIF](review/media/prism.gif) · [8 秒 MP4](review/media/prism.mp4) · [W03 与双节点 W07 同时出手](review/media/mixed-prism.png)

三轨录像是相同种子与模拟时点下的真实 Canvas 采集。隔离 QA 按合法武装布置目标，跟随原规则运行，每路 24fps、8 秒，静音供美术复审。

- **单装 W07**。三版各 4 枚晶弹、240 总伤害，出射和命中采样帧一致。引力、维修、六件保护组合及两种合法混装的夹具状态一致。[逐事件记录](review/tests/capture-chrome.json)
- **W03 与双节点 W07 同场**。基线在一轮齐射中绘制两条 W07 发射连线以及两条节点连线，A/B 两项绘制计数均为 0。三个版本实际仍是两枚晶弹、三条真实 W03 电弧、同一批实际伤害及原装饰对象数量。[实际渲染分支](review/tests/optics-chrome.json)
- **已批准资源与画面**。固定包只改开机加载、构建清单、绘制挂钩及 W07 Lv1 预览，新增 W07 表现模块与三张动画图集。签收图标、W07 主体、W03 独立动作以及 W08/W09 原有素材和预览沿用原字节。保护区域的 W07 待机、W01–W06 原有单装、六件同装以及 W08/W09 画面像素相同。[画面对照](review/tests/paired-pixels.json)
- **规则与桌面回归**。21 组同种子状态一致。Chrome 五档（含 390×844 触控仿真）、Edge 和 WebKit 821×462，通过适用 UI、预览与旧档续玩结算。[同种子状态](review/tests/parity-chrome.json) · [Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json)
- **普通首局**。固定候选 A、种子 601，正常选卡取得折跃棱镜，约 69.8 秒完成结算。 [战斗](review/media/ordinary.png) · [结算](review/media/ordinary-result.png) · [新档轨迹](review/tests/natural-chrome-a.json)
- **混装帧时**。Chromium 1280×720，37–38 敌，各隔离采样约 5.2 秒。基线、A、B、基线帧间隔 p95 为 16.7/16.7/16.7/16.8 毫秒，大于 50/100/250 毫秒的帧均为 0。 [原始数据](review/tests/perf-chrome.json)
- **单件复审**。页面为 W07 攻击动态提供方案选择、A/B/C/D 及可选修改意见。评分本机保存，刷新后可继续，可导出 JSON。[交互验收](review/tests/review-html.json)

## 主创复审记录 · 2026-12-05 20:19 UTC

审核对象为固定提交 `9d9b41e3b1dbf343e8ff45787ef5696afe68e3a4` 的 RC3.2.9 A/B 候选。主创原文：“RC3.2.9 W07 折跃棱镜复审：选择方案 A；攻击动态 B；补充意见：”。

- W07 动态选定 A（分离折射碎片）作为进一步局部精修的方向，评级 B，尚未签收；B 候选保留为历史对照。已签收 A 版 UI 和实战主体保持不变。
- 保留此前明确要求：基础棱镜不得恢复与 W03 电弧冲突的闪电式连线或节点互连。原技能逻辑、发射、命中及伤害保持不变。
- 本轮补充意见为空，具体精修点尚未指定。建议先完成 W08/W09 已交付返修素材的逐件复审，再集中处理剩余未通过项；W08/W09 沿用 RC3.2.8 的实战素材，不因 W07 的返修而重新制作。
- 第三批尚未全部签收。下一项 W08 引力锚（RC3.2.8 返修、RC3.2.9 原样继承）：仅审核实战造型和技能动态，原 A 版 UI 不再重复评级；之后 W09。严格逐件直接展示实际图像、动图和紧邻的单项审核入口。
- 当前仅更新签收记录，不改固定包或游戏资产。继续 Draft PR #6，不合并、不发布。

## W08 引力锚逐件复审 · 2026-12-05 20:40 UTC

审核对象为 RC3.2.8 固定提交 `4e3c26887a9e56327f37df83660e1d7e99a6b8c1` 的 W08 返工素材，RC3.2.9 原样继承。主创原文：“RC3.2.8 W08 引力锚复审：实战造型 A；技能动态 B；补充意见：”。

- W08 的 A 版六档 UI 和 RC3.2.8 新版 59×59 实战机械锚主体正式锁定，不再重绘。技能动态评级 B，尚未签收。
- 主创本轮未指定具体精修点。制作者可考虑增强向心收束与实际半径边界的可读性，并检查首次触发的蓝色连线是否与 W03 电弧的视觉语言混淆；以上为建议，不是新增主创决定。保留真实聚怪、实际作用半径、脉冲节奏、命中伤害及其他规则。
- 第三批当前累计 5 项 A、2 项 B、2 项待复审（W09 实战造型、修复动态）。W07 的 A 动态方向仍为 B；W08 仅动态待精修；下一件复审 RC3.2.8 的 W09。三件剩余事项统一汇总后再实施。
- 已通过项不重复评级，仍按单件图片、真实动图、紧邻单项审核入口呈现。当前仅更新记录，不修改游戏资产或固定包。

## 固定包

| 候选 | ZIP | SHA-256 |
| --- | --- | --- |
| A | [RC3.2.9 A](packages/lostship-v070-rc3.2.9-a.zip) | `95f461ab6d89e89822ed4b5e1be7a0b73722c02dd7a3c0151788e6b1c9fa6d21` |
| B | [RC3.2.9 B](packages/lostship-v070-rc3.2.9-b.zip) | `8eaeeb2620b7e50eccec7870a03ebc1cbff5a7aac3c24c1c546c03cb23308e3c` |

[构建身份与实际差异](packages/identity.json)。原生 Safari、实体手机与人工听感仍为 BLOCKED。W07/W08 的动态均为 B，W08 新版实战造型已签收；W09 两项返修待复审。继续使用 Draft PR #6。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc329-prism-optics
harness=design/star-salvage/v070/crazygames/quality-rc327-weapons/browser.cjs
python3 "$root/draw_sprites.py"
python3 "$root/package.py" --verify
node "$harness" "$old_url" "$a_url" "$b_url" "$evidence" capture
node "$harness" "$old_url" "$a_url" "$b_url" "$evidence" locked
node "$root/test-optics.cjs" "$old_url" "$a_url" "$b_url" "$evidence"
sh "$root/make_motion.sh" "$evidence"
node "$root/test-review.cjs" "$review_url" "$evidence/review-html.json"
```

需要 Playwright、Pillow、可显示中文的字体和 ffmpeg。正常新档、UI 及独立性能采样使用共用浏览器脚本。候选解压后从 HTTP 入口运行。
