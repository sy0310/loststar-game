# RC3.3.15 · EV06 反应壁垒

主创已确认 EV05 签收 RC3.3.14 **A 双翼斩镰**。EV06 两个候选共同继承 `5f73401` 的 A 固定包。母版为签收的 W06 离子护盾 **B**，本轮停在 EV06 人工审核。A/B 分别涵盖 UI、实战造型及实际防护反馈。

[HTML 审核](http://127.0.0.1:46263/review/index.html) · [试玩 A](http://127.0.0.1:46262/) · [试玩 B](http://127.0.0.1:46264/) · [原版试玩](http://127.0.0.1:46265/) · [固定 ZIP A](packages/lostship-v070-rc3.3.15-a.zip) · [固定 ZIP B](packages/lostship-v070-rc3.3.15-b.zip) · [SHA-256](packages/SHA256SUMS)

## 两套实战方向

| 候选 | UI 与俯视精灵 | 防护与反应 |
| --- | --- | --- |
| A 六棱装甲盾 | 保留紫钢和青色输出端，改为分段厚装甲、独立侧置发生器和六面屏障。 | 充能完成时亮起六块分离的护板，格挡消耗后沿原反冲半径展开分段棱面。被反冲击中的敌人有短暂装甲亮纹。 |
| B 四弧导能盾 | 两块对扣的弧形导能支架、四节点与中央封闭驱动，呼应 W06 B 的四道护弧。 | 在线时以四道双层弧面围住主舰，消耗时弧面向外分段展开。实际命中时，敌机两侧出现短促青蓝散射。 |

六档透明 UI 图标独立制作和适配，母图来自内置 ImageGen，含源提示词。俯视发生器、在线/回充护场、反冲及受击反馈使用独立原生像素帧。舰体中心保持透明。冷却期间发生器还在，正常屏障熄灭。反冲动画读取引擎的原反冲环中心和半径，敌机反馈只响应引擎已经确认的伤害事件。低动态测试采用静态在线护场、减亮反冲及命中帧。

[图标总览](review/media/ev06-icons.png) · [透明原图与动画帧](art/) · [ImageGen 母图及提示词](art/source/) · [像素制版脚本](draw_art.py) · [实时表现模块](ev06-visuals.js)

## 真实防护与进化

原版、A、B 各自在隔离场景布置满级离子护盾和反应装甲，再通过真实 Boss 击杀、合法选卡取得反应壁垒。分别降低任一配方等级时，卡池拒绝该奖励。录像以种子 601、真实输入与实际敌弹更新记录 11 秒，24Hz 取样，20fps GIF 原速播放，MP4 为 24fps。上排为完整战斗画布，下排为同帧舰体近景。媒体为静音视觉审核。

| 11 秒场景 | 原版 | A | B |
| --- | ---: | ---: | ---: |
| 格挡敌弹 | 2 | 2 | 2 |
| 冷却期间船体受击 | 2 | 2 | 2 |
| 格挡后重新充满 | 2 | 2 | 2 |
| 反冲对实际有效目标的总伤害 | 522 | 522 | 522 |

每次成功格挡消耗一层护盾，独立进化反冲半径为 112 世界单位，仍由引擎加敌体半径判定。测试中的有效命中每次 58。当前满级反应装甲下，日志记载回充冷却 3.42 秒。普通 W06 在独立场景保留原 63 半径和原联动分支。星舰壁垒通过合法双进化融合取得，其原反冲与贯穿反击保持。

[同状态静帧](review/media/ev06.png) · [11 秒直接播放 GIF](review/media/ev06.gif) · [全尺寸 GIF](review/media/ev06-full.gif) · [辅助 MP4](review/media/ev06.mp4) · [A 实际选卡](review/media/a-card.png) · [B 实际选卡](review/media/b-card.png) · [A HUD](review/media/a-viewport.png) · [B HUD](review/media/b-viewport.png) · [实机事件](review/tests/ev06-film-chrome.json)

### 正常新档样本

以 A 的运行环境，空存档、默认主炮、实际按钮开局。自动驾驶使用正常输入及合法卡池，原引擎步进推进游戏时钟。种子 413 在 11:49 首次取得反应壁垒，12:38 取得星舰壁垒。种子 601 在 10:47 首次取得反应壁垒，11:48 取得融合。两局均进入无尽，观察截至约 21:40。该样本是合法路径复证。[逐次选卡与真实装备](review/tests/fresh-routes.json)

## 验证

- 固定包保护 84 张已签收 UI、选定 EV05 A 精灵和预览，以及其它签收资产。六处 `game.js` 插入或替换只触发绘制逻辑，严格反向恢复后与父包逐字节一致。无伤害、冷却、范围、成长、存档或随机数改动。[固定包身份](packages/identity.json) · [透明素材解码](review/tests/art-alpha.json)
- 三版本的真实格挡、回充、船体扣减、反冲锚点和逐帧游戏状态一致。正常/减弱动态、基础 W06、同场签收 EV05 A、合法星舰壁垒均复验。后面三组保护场景的战斗区域像素无差异。[玩法探针](review/tests/ev06-probe-chrome.json) · [保护区像素](review/tests/protected-pixels.json)
- Chrome 的五档 821×462、907×510、1280×720、1920×1080、390×844 触屏模拟与 Edge、Playwright WebKit 的 821×462 覆盖真实选卡、HUD、暂停、结算、隐藏配方及图鉴预览。[Chrome](review/tests/ev06-ui-chrome.json) · [Edge](review/tests/ev06-ui-edge.json) · [WebKit](review/tests/ev06-ui-webkit.json)
- 21 组通用同种子复验一致。A 用旧版待选卡档成功续玩、刷新和结算。A 固定包另走了 70.9 秒实时新档并完成结算。审核页验证方案选择、三项评级、GIF 解码和 JSON 导出。[旧档](review/tests/base-ui-and-old-save.json) · [同种子](review/tests/parity-chrome.json) · [实时新档](review/tests/natural-chrome-a.json) · [审核页](review/tests/review-chrome.json)
- Chrome 密集场景每段约 5.2 秒，顺序原版、A、B、原版。帧间隔 p95 为 16.7 / 16.8 / 16.7 / 16.8 毫秒，超过 50、100、250 毫秒的帧均为 0。[帧时间](review/tests/ev06-perf-chrome.json)
- 原生 Safari、实体手机与人工听感尚未验证。

## 本地复现

从仓库根目录运行，依赖沿用 Playwright、Pillow 与 FFmpeg。

```sh
review_root=design/star-salvage/v070/crazygames/quality-rc3315-ev06
python3 "$review_root/draw_art.py"
python3 "$review_root/package.py" --verify
node "$review_root/test-ev06.cjs" film /tmp/ev06-film http://127.0.0.1:46265/ http://127.0.0.1:46262/ http://127.0.0.1:46264/
node "$review_root/test-ev06.cjs" probe /tmp/ev06-probe http://127.0.0.1:46265/ http://127.0.0.1:46262/ http://127.0.0.1:46264/
EV06_SHIELD_FIRST=1 node "$review_root/test-route.cjs" http://127.0.0.1:46262/ /tmp/ev06-fresh.json
```
