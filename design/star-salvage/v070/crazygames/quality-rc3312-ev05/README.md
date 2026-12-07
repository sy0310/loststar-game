# RC3.3.12 · EV05 分段重刃复审

主创在 `b9a25e4` 选定 B「分段重刃」，UI 图标评 A，实战造型与攻击动态评 B。以 RC3.3.11 B 固定包为父包。RC3.3.12 精修候选从正常开始进入横屏战斗，沿原规则取得进化。待主创复审实战造型与攻击动态。

[HTML 审核](http://127.0.0.1:46233/review/index.html) · [试玩精修版](http://127.0.0.1:46232/) · [试玩 RC3.3.11 B](http://127.0.0.1:46235/) · [固定 ZIP](packages/lostship-v070-rc3.3.12.zip) · [SHA-256](packages/SHA256SUMS) · [原审核](../quality-rc3311-ev05/README.md)

## 造型与切削

- **分段装甲。** 保持 45×61 原生画布、原锚点及 0.63 绘制倍率。三块紫钢刃面用明暗折面和深色接缝分开，厚刃有独立刃口和贯穿三段的深色承力骨架。用嵌入式青色轴承与铜色固定点弱化旧版难辨的中央结构。三帧只调整轴承亮度，刃体形状保持稳定。
- **真实切削。** 以引擎的实际接触坐标和原轨道角度驱动四帧效果，短暂切光沿真实切向出现，随后留下少量铜色碎屑。每枚刃沿同一轨道保留约 12 个世界单位的短尾。减弱动态保留五刃转动，省略尾迹、使用低亮短接触帧。该表现不触发伤害及随机数。

[两组精灵与动画帧](art/) · [像素材质及帧源文件](draw_revision.py) · [绘制模块](ev05-visuals.js)

## 同场景实机

两份包分别从隔离满级配方，经真实 Boss 击杀、奖励开卡及点击取得五刃。两个场景均为 1280×720 浏览器视口，种子 601，真实输入及原引擎固定步长。11 秒连续记录按 24Hz 运行取样，12fps 原速回放。近景与正常比例来自同一游戏帧，GIF / 预览为静音视觉证据。普通新档回归另列。

| 11 秒取景 | 在轨刃数 | 两版各自命中 | 两版各自总伤害 |
| --- | ---: | ---: | ---: |
| 原同状态场景，6 架轨道目标及 1 架外侧参照 | 5 | 73 | 3193.75 |
| 密集取景，18 架轨道目标及 1 架外侧参照 | 5 | 222 | 9712.5 |

两组都含五刃绕行、切中和主舰移动；两版轨道半径均为 156、角速度 2.7 rad/s、单次伤害 43.75。五刃实际接触与爆裂刃环的原八刃独立融合分支均经过检查。

[复审静帧](review/media/ev05.png) · [轻量 GIF](review/media/ev05.gif) · [完整 GIF](review/media/ev05-full.gif) · [密集场景 GIF](review/media/ev05-dense.gif) · [MP4](review/media/ev05.mp4) · [原版 HUD](review/media/old-viewport.png) · [精修 HUD](review/media/a-viewport.png) · [密集原版 HUD](review/media/dense-old-viewport.png) · [密集精修 HUD](review/media/dense-a-viewport.png) · [普通取景事件](review/tests/ev05-film-chrome.json) · [密集事件](review/tests/ev05-dense-chrome.json)

## 成长与规则回归

配对复验 13 种取景，每种运行 10 秒。基础 Lv1–Lv5、回收磁场 Lv3/Lv5、合法 EV05、合法爆裂刃环，以及两个无尽控制与两个合法校准均相同。基础逐级刃数为 2/3/4/4/4，进化五刃、融合八刃。回收磁场只有拾取效果，进化额外增加 65 拾取范围。无尽输出校准 +5%、专属融合校准 +7.5%。正常和减弱动态下，实际碰撞点及刃中心对照验证通过。基础 Lv1、Lv5 与融合三处战斗区域同状态像素无差异。

前轮 4 局定向普通新档的首次进化时间 2:39、5:48，另外两局未取得。该批记录继续保留作为综合平衡观察项。本轮复验相同成长阶段，样本数量和战斗规则沿用。固定包只更换 EV05 两个图集、表现脚本、资源目录、真实图鉴预览与构建标识。全部 84 张签收图标、游戏引擎文件、存档和其余资源逐字节一致。

[13 组成长配对](review/tests/ev05-growth-parity-chrome.json) · [保护区像素](review/tests/protected-pixels.json) · [真实锚点与减弱动态](review/tests/ev05-probe-chrome.json) · [前轮成长动图](../quality-rc3311-ev05/review/media/growth.gif) · [前轮普通新档](../quality-rc3311-ev05/review/tests/fresh-routes.json) · [固定包身份](packages/identity.json)

## 技术验收

- Chrome 五档 821×462、907×510、1280×720、1920×1080、390×844 触屏模拟，Edge 与 Playwright WebKit 复验 821×462。两版覆盖真实 Boss 奖励、图标解码、HUD、暂停、结算、图鉴、未知装备遮蔽与真实预览视频。[Chrome](review/tests/ev05-ui-chrome.json) · [Edge](review/tests/ev05-ui-edge.json) · [WebKit](review/tests/ev05-ui-webkit.json)
- 21 组通用同种子运行状态一致。旧版待选卡档沿原 run 续玩、刷新及结算。精修固定包另测 68.8 秒普通新档实时对战并结算，隔离五刃测试与普通新档分别记载。[旧档](review/tests/base-ui-and-old-save.json) · [同种子](review/tests/parity-chrome.json) · [真实时长新档](review/tests/natural-chrome.json)
- Chrome 密集场景按旧版、精修版、旧版各采样约 5.2 秒。帧间隔 p95 为 16.8 / 16.8 / 16.7 毫秒，绘制耗时 p95 为 0.8 / 1.2 / 0.9 毫秒，超过 50、100、250 毫秒的帧各为 0。审核页验证两项评级、GIF 解码、刷新恢复、JSON 导出与手机模拟宽度。[帧时间](review/tests/ev05-perf-chrome.json) · [审核页](review/tests/review-chrome.json) · [透明素材解码](review/tests/art-alpha.json)
- 原生 Safari、实体手机、人工听感尚未验证。

## 复现

从仓库根目录运行，依赖沿用 RC3.3.11 的 Playwright、Pillow 与 FFmpeg。

```sh
review_root=design/star-salvage/v070/crazygames/quality-rc3312-ev05
python3 "$review_root/draw_revision.py"
python3 "$review_root/package.py" --verify
node "$review_root/test-refine.cjs" film /tmp/ev05-refine http://127.0.0.1:46235/ http://127.0.0.1:46232/
EV05_DENSE=1 node "$review_root/test-refine.cjs" film /tmp/ev05-dense http://127.0.0.1:46235/ http://127.0.0.1:46232/
node "$review_root/test-refine.cjs" growth-parity /tmp/ev05-growth-parity http://127.0.0.1:46235/ http://127.0.0.1:46232/
node "$review_root/test-review.cjs" http://127.0.0.1:46233/review/index.html /tmp/ev05-review.json
```
