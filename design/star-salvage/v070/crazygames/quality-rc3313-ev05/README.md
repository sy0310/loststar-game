# RC3.3.13 · EV05 磁旋收割阵复审

主创复审 RC3.3.12 后选定分段重刃 B，UI 图标 A，实战造型与攻击动态均为 B。意见为“更帅气一些，现在这个形状有点太中规中矩了。”本轮只提交 EV05 精修，待主创确认实战造型及攻击动态。父包为 `bab2d0d` 的 RC3.3.12。

[HTML 审核](http://127.0.0.1:46243/review/index.html) · [试玩精修版](http://127.0.0.1:46242/) · [试玩 RC3.3.12 B](http://127.0.0.1:46245/) · [固定 ZIP](packages/lostship-v070-rc3.3.13.zip) · [SHA-256](packages/SHA256SUMS)

## 实战轮廓与命中

用长而前掠的尖钩作为主刃，缩短向后挑的次刃，在二者之间露出不等宽的承力节。分段紫钢、刃口斜面及嵌入式青色轴承保留 B 的识别特征。45×61 原生画布、绘制锚点与倍率沿用 RC3.3.12。静帧中段放大取自上方实际游戏帧，可检查大小刃的外轮廓和镂空轴承。

命中第一帧使用顺切向的短促斜光，第二帧收回至细亮刃口，随后只有少量分离的金属火花。四帧均由真实接触点触发并沿原角度绘制，约 138 毫秒内结束。暗尾迹沿原轨道约 9 个世界单位，仅连接单枚刃行进的短段。减弱动态保留五刃轨道，省略短尾，使用低亮接触帧。

[同帧静态对照与实战刃体放大](review/media/ev05.png) · [透明精灵和逐帧素材](art/) · [像素制版](draw_revision.py) · [绘制模块](ev05-visuals.js)

## 常规与密集实机

两版各在隔离场景布置满级旋刃护卫和回收磁场，经真实 Boss 击杀、合法奖励及点击升级获得 EV05。相同浏览器、种子 601、敌阵和位移输入，24Hz 逐帧采集 11 秒实际画布，GIF 为 20fps 原速播放，MP4 为 24fps。常规对照上排展示完整战斗画布、下排是同帧近景。密集场景沿用同样节拍。照片和影片均来自运行包。本轮录像是隔离演示；普通新档回归单列。

| 同条件 11 秒实机 | 刃数 | 两版各自切中 | 两版各自伤害 | 爆破 |
| --- | ---: | ---: | ---: | ---: |
| 常规，6 架轨道目标与 1 架外侧参照 | 5 | 73 | 3193.75 | 0 |
| 密集，18 架轨道目标与 1 架外侧参照 | 5 | 222 | 9712.5 | 0 |

[常规 GIF](review/media/ev05.gif) · [密集 GIF](review/media/ev05-dense.gif) · [常规全尺寸 GIF](review/media/ev05-full.gif) · [辅助 MP4](review/media/ev05.mp4) · [旧版 HUD](review/media/old-viewport.png) · [精修 HUD](review/media/a-viewport.png) · [实际选卡](review/media/a-card.png) · [常规事件](review/tests/ev05-film-chrome.json) · [密集事件](review/tests/ev05-dense-chrome.json)

## 回归与保护

- 固定 ZIP 中 84 张已签收图标与 `src/game.js` 逐字节一致。仅 EV05 两套图集、绘制模块、图鉴实际预览、资源目录及构建标记不同。五刃原半径 156、角速度 2.7 rad/s、每次 43.75 伤害、单目标接触冷却 0.20 秒。合法进化、融合、基准和减弱动态的命中与位置一致。[固定包](packages/identity.json) · [透明素材](review/tests/art-alpha.json) · [锚点探针](review/tests/ev05-probe-chrome.json)
- 对 13 种真实成长阶段做旧新两版同种子对照。覆盖 Lv1–Lv5、回收磁场等级、EV05、爆裂刃环以及无尽输出和融合校准。基础 Lv1、Lv5 和融合的三处战斗截图区域像素一致。前轮普通新档时间及成长资料继续保留。[成长配对](review/tests/ev05-growth-parity-chrome.json) · [保护区](review/tests/protected-pixels.json) · [历史新档](../quality-rc3311-ev05/review/tests/fresh-routes.json)
- Chrome 五档覆盖 821×462、907×510、1280×720、1920×1080、390×844 触屏模拟。Edge 和 Playwright WebKit 补验 821×462。验证合法选卡、HUD、暂停、结算、隐藏配方与预览视频解码。[Chrome](review/tests/ev05-ui-chrome.json) · [Edge](review/tests/ev05-ui-edge.json) · [WebKit](review/tests/ev05-ui-webkit.json)
- 21 组通用同种子一致。旧版待选卡档续玩、刷新和结算成功。精修固定包做 68.8 秒实际时钟普通新档并完成结算。[旧档](review/tests/base-ui-and-old-save.json) · [同种子](review/tests/parity-chrome.json) · [实时普通新档](review/tests/natural-chrome.json)
- Chrome 按旧版、精修、旧版顺序各做约 5.2 秒密集性能测试。帧间隔 p95 为 16.8 / 16.8 / 16.8 毫秒，超过 50、100、250 毫秒的帧均为 0。审核页验证常规、密集 GIF 解码，两项评级和 JSON 导出。[性能](review/tests/ev05-perf-chrome.json) · [审核页](review/tests/review-chrome.json)
- 原生 Safari、实体手机和人工听感尚未验证。

## 复现

从仓库根目录运行，使用 RC3.3.12 已用的 Playwright、Pillow 和 FFmpeg。

```sh
review_root=design/star-salvage/v070/crazygames/quality-rc3313-ev05
python3 "$review_root/draw_revision.py"
python3 "$review_root/package.py" --verify
node "$review_root/test-refine.cjs" film /tmp/ev05-rc3313 http://127.0.0.1:46245/ http://127.0.0.1:46242/
EV05_DENSE=1 node "$review_root/test-refine.cjs" film /tmp/ev05-rc3313-dense http://127.0.0.1:46245/ http://127.0.0.1:46242/
node "$review_root/test-refine.cjs" growth-parity /tmp/ev05-rc3313-growth http://127.0.0.1:46245/ http://127.0.0.1:46242/
```
