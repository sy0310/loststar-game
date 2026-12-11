# RC3.3.5 · EV02 猎手蜂群姿态返工

依据 `4bc1d79` 的主创 D/D 复审。目标是四机继续沿原轨道公转，实战轮廓和武器组件可读，机身不因轨道相位或每轮射击反复自转。沿用已签收的 B 版 UI 图标。做两套候选给主创独立复审。

[审核 EV02](http://127.0.0.1:46163/review/index.html) · [试玩 A](http://127.0.0.1:46162/) · [试玩 B](http://127.0.0.1:46164/) · [试玩 RC3.3.4](http://127.0.0.1:46165/)

- **A · 稳定编队**。四架机身使用共同的缓变朝向，转向逐步跟随主舰。采用较宽的左右装甲组件和清楚的尾喷，中央独立炮塔对齐本次真实出射方向。
- **B · 持续猎手**。四架采用相同的后掠翼甲。各机身沿最短角差追向各自最近一次真实射击方向，射击间隔延续该目标朝向。独立炮口在机身仍处于转向过程时就对齐本轮弹道。两版的尾喷都按机身方向绘制。

[透明机身、炮塔与炮口原帧](art/) · [制版脚本](draw_art.py) · [独立表现层](ev02-visuals.js)

## 真实运行对照

[三版静帧](review/media/ev02.png) · [11 秒完整 GIF](review/media/ev02.gif) · [11 秒轻量 GIF](review/media/ev02-light.gif) · [无目标巡航 GIF](review/media/idle.gif) · [辅助 MP4](review/media/ev02.mp4)

Chrome 1280×720、24 帧/秒的原游戏固定步长采集。上排是完整战斗，下排是同帧近景。前 1.75 秒无目标巡航，随后主舰移动并从多个方向接敌。在约 4.1 秒用隔离 QA 移除正在被攻击的敌人，原引擎继续处理在途弹和目标切换；6.3 秒附近进入密集战斗，最多同时 38 敌。录像静音。前置等级由夹具布置，进化通过真实 Boss 击杀、游戏正常奖励和点击卡片取得。

| 实机量测 | RC3.3.4 | A 稳定编队 | B 持续猎手 |
| --- | ---: | ---: | ---: |
| 无目标巡航段最大机身转角 | 75.2° | 0° | 0° |
| 完整片段单帧最大机身转角 | 176.8° | 2.5° | 5.4° |
| 移动场景真实出射 | 100 | 100 | 100 |
| 新炮口与真实出射轴一致 | — | 100/100 | 100/100 |

画面采样为 24 帧/秒，表中角度为可见帧间最短角差。A/B 在减弱动态设置下的机身朝向保持稳定，实际炮口与弹路继续显示。[实机量测](review/tests/orientation-film.json) · [减弱动态](review/tests/orientation-reduced.json) · [旧版角度与节点](review/tests/angles-old.json) · [A 角度与节点](review/tests/angles-a.json) · [B 角度与节点](review/tests/angles-b.json)

## 回归

- **玩法**。两份包的原战斗引擎逐字节一致。移动场景逐帧比对玩家、节点、攻击计时、两套随机数、发射、弹路、目标和伤害。原密集隔离场景三版均为 26 轮 × 4 弹；合法 Boss 进化及前置拒绝、在途弹重定向、雷暴蜂群融合均已验证。[合法进化与重定向](review/tests/ev02-probe-chrome.json) · [原密集场景](review/tests/dense-parity-chrome.json)
- **既有内容**。66 张定稿 UI 保留原字节，包含 B 版六档猎手蜂群。EV01 专属精灵、绘制模块与预览保留。基础无人机、雷暴蜂群、EV01 和基础武器的 17 个实际战斗对照区域像素一致；另测 21 组既有同种子场景。[包体差异](packages/identity.json) · [保护画面](review/tests/protected-pixels.json) · [EV01](review/tests/ev01-protected.json) · [同种子通用回归](review/tests/parity-chrome.json)
- **浏览器、旧档与新档**。Chrome 五档含 390×844 触控模拟，Edge 和 Playwright WebKit 各测 821×462。复查合法选卡、HUD、暂停、图鉴、固定包新预览及结算。旧版待选卡存档分别进入 A 和 B，完成续玩、刷新、选卡及结算。普通新档从默认武器开始，经正常战斗、选卡和返航，A/B 分别运行约 69 / 70 秒。[Chrome](review/tests/ev02-ui-chrome.json) · [Edge](review/tests/ev02-ui-edge.json) · [WebKit](review/tests/ev02-ui-webkit.json) · [旧档](review/tests/base-ui-and-old-save.json) · [新档 A](review/tests/natural-chrome-a.json) · [新档 B](review/tests/natural-chrome-b.json)
- **短时性能**。Chrome 1280×720、36 敌，按基线、A、B、基线各采样 5.2 秒。帧间隔 p95 依次为 16.7 / 16.7 / 16.8 / 16.7 毫秒。四段超过 50、100、250 毫秒的帧数均为 0。[原始帧时间](review/tests/ev02-perf-chrome.json)
- **审核页**。验证候选选择、实战造型与攻击动态评级必选、保存后刷新读取、JSON 导出、GIF 解码及移动视口宽度。[审核页验证](review/tests/review-chrome.json)

[固定 ZIP A](packages/lostship-v070-rc3.3.5-a.zip) · [固定 ZIP B](packages/lostship-v070-rc3.3.5-b.zip) · [SHA-256](packages/SHA256SUMS) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

本轮停在 EV02 候选复审。实体手机、原生 Safari 和人工听感仍为 BLOCKED。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc335-ev02
harness=design/star-salvage/v070/crazygames/quality-rc333-ev02/test-ev02.cjs
python3 "$root/draw_art.py"
python3 "$root/package.py" --workprint "$workprints"
node "$root/test-orientation.cjs" "$old_url" "$a_url" "$b_url" "$shots" film
node "$root/test-orientation.cjs" "$old_url" "$a_url" "$b_url" "$reduced" reduced
EV_SIGNED_BASE=1 node "$harness" "$old_url" "$a_url" "$b_url" "$probe" probe
EV_SIGNED_BASE=1 node "$harness" "$old_url" "$a_url" "$b_url" "$dense" film
sh "$root/make_motion.sh" "$shots" "$probe" "$broad" "$ev01"
python3 "$root/package.py"
python3 "$root/package.py" --verify
```

`broad` 由 RC3.2 通用脚本的 `locked` 任务生成；`ev01` 由 RC3.3.1 EV01 探针生成，启用 `EV_SIGNED_BASE=1`。本轮保留的密集报告跳过截图 I/O，游戏步进沿用上述 `film`。媒体需要 Pillow、中文字体和 ffmpeg，浏览器测试需要 Playwright。
