# RC3.3.7 · EV03 星链雷网

以已签收的 RC3.3.6 与 W03 A 电弧线圈为基线。两套独立可玩候选覆盖透明 UI 图标、独立俯视发射器、链路与命中反馈、同种子实际游戏对照。验收对象为原合法进化及原四跳电链。

[审核 EV03](http://127.0.0.1:46183/review/index.html) · [试玩 A](http://127.0.0.1:46182/) · [试玩 B](http://127.0.0.1:46184/) · [基线试玩](http://127.0.0.1:46185/)

- **A · 串级线圈**。沿 W03 A 的紫钢装甲与铜制线圈发展为前后两段绕组、隔离耦合件及三叉开口电极。俯视机体沿用较窄的串级结构。冷蓝电链的亮点依次沿原路径前移，各真实命中点出现冷白火花。
- **B · 双舱电容**。把双铜绕组叠在两舱机壳中，用粗母排连接到宽口电极。俯视结构更宽、更短。淡紫双脊是同一段实际电链的视觉层，沿同一端点汇合。

各版提供 16 / 24 / 32 / 64 / 96 / 128 px 真透明图标，以及俯视待机、充能、放电、发射器底座与命中帧。图标使用 W03 A 签收图作 ImageGen 参考，再经透明提取、像素边缘量化及各尺寸制版。俯视帧和链路单独制作。两版把原首段的视觉起点接到发射器出口，后续段沿原游戏的坐标连接。[透明原图与图集](art/) · [母图生成记录](art/source/prompts.txt) · [透明素材解码](review/tests/art-alpha.json) · [制版脚本](draw_art.py) · [表现层](ev03-visuals.js)

## 实机对照

[原版与 A/B 静帧](review/media/ev03.png) · [11 秒连续实机 GIF](review/media/ev03.gif) · [辅助 MP4](review/media/ev03.mp4)

同种子、同输入。上排为完整 1280×720 战斗画面，下排为同帧链路近景。源画面以 24 帧/秒隔离实机采集，GIF 以 12 帧/秒呈现。录像包含充能、实际四段跳链、换目标、主舰移动与命中，声音静音。三版在 11 秒内均完成 16 轮放电，每轮 4 段。前置等级由夹具布置，经原 Boss 击杀、合法奖励池和实际点击获得进化，普通新档另验。

## 回归

- **合法进化与链路**。满级 W03 电弧线圈加满级电容后才能从原 Boss 奖励取得星链雷网。两种运动设置均检查真实节点的串行连接、四个实际受击目标和短时停敌。原版、A、B 逐帧保持命中、短时停敌、目标坐标、计时及两套随机数一致。无有效目标时不绘制放电。[合法进化、无目标、基础电弧、融合与减少动态](review/tests/ev03-probe-chrome.json) · [连续实机事件](review/tests/ev03-film-chrome.json)
- **签收保护**。66 张原高精度 UI 图标、EV01 和 EV02 的独立表现与原图鉴预览逐字节一致。基础武器、EV01、EV02、雷暴蜂群、折跃棱镜和引力锚的 23 组固定区域实机画面像素一致，另复查 21 组已有同种子状态。[包体差异](packages/identity.json) · [画面比较](review/tests/protected-pixels.json) · [EV01](review/tests/ev01-protected.json) · [EV02](review/tests/ev02-protected.json) · [同种子通用回归](review/tests/parity-chrome.json)
- **固定包 UI、旧档与新档**。Chrome 五档视口含 390×844 触控模拟，Edge 和 Playwright WebKit 各确认 821×462。覆盖 Boss 选卡、HUD、暂停、结算、图鉴及新实际预览。原待选卡存档分别在 A、B 续玩、刷新及结算。两版普通新档都从默认武器开局，经正常战斗、选卡和返航，实测约 18 / 39 秒。[Chrome](review/tests/ev03-ui-chrome.json) · [Edge](review/tests/ev03-ui-edge.json) · [WebKit](review/tests/ev03-ui-webkit.json) · [旧档](review/tests/base-ui-and-old-save.json) · [新档 A](review/tests/natural-chrome-a.json) · [新档 B](review/tests/natural-chrome-b.json)
- **短时性能**。Chrome 1280×720、24 敌，按基线、A、B、基线各采样 5.2 秒。帧间隔 p95 为 16.7 / 16.7 / 16.7 / 16.8 毫秒，超过 50、100、250 毫秒的帧数均为 0。[帧时间](review/tests/ev03-perf-chrome.json)
- **审核单**。EV03 候选 A/B，可单独给 UI 图标、实战造型、攻击动态评 A/B/C/D，支持意见和 JSON 导出。[审核项验证](review/tests/review-chrome.json)

[固定 ZIP A](packages/lostship-v070-rc3.3.7-a.zip) · [固定 ZIP B](packages/lostship-v070-rc3.3.7-b.zip) · [SHA-256](packages/SHA256SUMS) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

交付停在 EV03 人工审核。实体手机、原生 Safari 和人工听感仍待验证。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc337-ev03
python3 "$root/draw_art.py"
python3 "$root/package.py" --workprint "$workprints"
node "$root/test-ev03.cjs" "$old_url" "$a_url" "$b_url" "$probe" probe
node "$root/test-ev03.cjs" "$old_url" "$a_url" "$b_url" "$shots" film
sh "$root/make_motion.sh" "$shots" "$old_unpacked" "$probe" "$broad" "$ev01" "$ev02"
python3 "$root/package.py"
python3 "$root/package.py" --verify
```

`broad` 取 RC3.2 通用探针 `locked` 的基础武器截图，并对折跃棱镜与引力锚复用相同采集。EV01/EV02 用之前的同件探针并启用 `EV_SIGNED_BASE=1`。媒体需中文字体、Pillow 和 ffmpeg，浏览器需 Playwright。
