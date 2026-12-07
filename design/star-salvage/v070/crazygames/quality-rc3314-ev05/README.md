# RC3.3.14 · EV05 实战重制

依据主创对 RC3.3.13 的 D/D 复审，两套造型与攻击均重新制作。B 的六档 UI 图标继续使用原签收版。本页中的 A/B 只用于选择新的实战方向。运行父包为 RC3.3.13 的 `8e7dc61`，审核记录在 `0d43327`。

[HTML 审核](http://127.0.0.1:46253/review/index.html) · [试玩 A](http://127.0.0.1:46252/) · [试玩 B](http://127.0.0.1:46254/) · [试玩原版](http://127.0.0.1:46255/) · [固定包 A](packages/lostship-v070-rc3.3.14-a.zip) · [固定包 B](packages/lostship-v070-rc3.3.14-b.zip) · [SHA-256](packages/SHA256SUMS) · [主创复审](../quality-rc3313-ev05/README.md)

## 两套实战方向

| 候选 | 实战造型 | 攻击动态 |
| --- | --- | --- |
| A 双翼斩镰 | 两片相对的宽弧刀翼、三段紫钢斜面、贯通承力骨架、镂空菱形轮毂。两处留空把刀翼和驱动核心分开。 | 实际切中时沿切向扫过一片宽弧亮刃，迅速收细并断成短痕，局部带少量金属屑。 |
| B 折锋裂刃 | 两片折角刀翼、阶梯刃口、内侧缺口和外露铜色撑杆。斜向壳体把折角刀翼连接起来。 | 实际切中处先闪出窄折线，随后拆成两段错开的切痕及离散碎屑。 |

两套使用独立 65×65 像素帧，按原世界尺度绘制到五个实际轨道位置。带透明边缘的刃体最大绘制半径（从精灵锚点到最外侧实像素）原版为 20.0、A 为 20.3、B 为 20.3 世界单位。亮度变化局限于驱动核心，真实转向由引擎提供。接触帧读取原引擎的实际坐标与切向。减弱动态采用静态驱动帧和低亮接触帧，省略轨道短尾。A/B 的图鉴预览由各自真实实机生成。

[透明精灵与命中帧](art/) · [签收图标与同帧刃体、命中点放大](review/media/ev05.png) · [像素制版](draw_redesign.py) · [绘制模块](ev05-visuals.js)

## 同条件实机

原版、A、B 各自在隔离场景布置满级旋刃护卫和回收磁场，再通过真实 Boss 击杀、合法奖励及点击取得磁旋收割阵。种子 601，敌阵、位移输入、浏览器一致。各录 11 秒，原引擎以 24Hz 采集游戏画布。对照上排为完整画布，下排为同一帧局部。GIF 为 20fps 原速，MP4 为 24fps。隔离演示与普通新档回归分别归档。

| 场景 | 原版、A、B 各自切中 | 各自伤害 | 爆破次数 |
| --- | ---: | ---: | ---: |
| 常规，6 架轨道目标与 1 架外侧参照 | 73 | 3193.75 | 0 |
| 密集，18 架轨道目标与 1 架外侧参照 | 222 | 9712.5 | 0 |

[常规 GIF](review/media/ev05.gif) · [常规全尺寸 GIF](review/media/ev05-full.gif) · [常规 MP4](review/media/ev05.mp4) · [密集 GIF](review/media/ev05-dense.gif) · [密集全尺寸 GIF](review/media/ev05-dense-full.gif) · [密集 MP4](review/media/ev05-dense.mp4) · [常规事件](review/tests/ev05-film-chrome.json) · [密集事件](review/tests/ev05-dense-chrome.json)

## 回归

- 两个固定包均保留 84 张签收图标和 `src/game.js` 的原字节。仅 EV05 两套图集、绘制模块、图鉴预览、资源目录及构建标记改动。原五刃半径 156、角速度 2.7 rad/s、单次伤害 43.75、单目标接触间隔 0.20 秒。[固定包身份](packages/identity.json) · [透明素材解码](review/tests/art-alpha.json)
- 13 组成长同种子配对覆盖 Lv1–Lv5、两档回收磁场、合法进化、合法融合、无尽强化。原版与两个候选状态一致。命中探针校验实际坐标和轨道角度，正常/减弱动态均通过。基础 Lv1、Lv5 与融合的战斗区域像素一致。[成长对照](review/tests/ev05-growth-parity-chrome.json) · [实战锚点](review/tests/ev05-probe-chrome.json) · [保护区域](review/tests/protected-pixels.json)
- Chrome 五档 821×462、907×510、1280×720、1920×1080 和 390×844 触屏模拟。Edge、Playwright WebKit 补验 821×462。覆盖合法选卡、HUD、暂停、结算、隐藏配方与各自预览播放。[Chrome](review/tests/ev05-ui-chrome.json) · [Edge](review/tests/ev05-ui-edge.json) · [WebKit](review/tests/ev05-ui-webkit.json)
- 21 组通用同种子运行状态一致。旧版待选卡档用 A 继续、刷新及结算。A 固定包另外走了 45.3 秒实际时钟新档并结算。审核页验证 A/B 选择、两项评级、GIF 解码、刷新和导出。[旧档](review/tests/base-ui-and-old-save.json) · [同种子](review/tests/parity-chrome.json) · [实时新档](review/tests/natural-chrome-a.json) · [审核页](review/tests/review-chrome.json)
- Chrome 在密集取景连续采样，顺序为原版、A、B、原版，各约 5.2 秒。帧间隔 p95 为 16.8 / 16.8 / 16.7 / 16.7 毫秒，三个长帧阈值 50、100、250 毫秒以上各为 0 帧。[性能](review/tests/ev05-perf-chrome.json)
- 原生 Safari、实体手机和人工听感尚未验证。EV04/EV05 到达时点、成长与难度继续列在综合平衡观察项，沿用历史普通新档数据。

## 本地复现

从仓库根目录运行。Playwright、Pillow、FFmpeg 依赖与前轮一致。

```sh
review_root=design/star-salvage/v070/crazygames/quality-rc3314-ev05
python3 "$review_root/draw_redesign.py"
python3 "$review_root/package.py" --verify
node "$review_root/test-redesign.cjs" film /tmp/ev05-normal http://127.0.0.1:46255/ http://127.0.0.1:46252/ http://127.0.0.1:46254/
EV05_DENSE=1 node "$review_root/test-redesign.cjs" film /tmp/ev05-dense http://127.0.0.1:46255/ http://127.0.0.1:46252/ http://127.0.0.1:46254/
node "$review_root/test-redesign.cjs" growth-parity /tmp/ev05-growth http://127.0.0.1:46255/ http://127.0.0.1:46252/ http://127.0.0.1:46254/
```
