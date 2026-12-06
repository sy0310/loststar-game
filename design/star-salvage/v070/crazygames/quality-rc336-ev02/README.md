# RC3.3.6 · EV02 猎手蜂群精修

主创复审选定 RC3.3.5 A 稳定编队，UI 图标评 A 并锁定。实战造型与攻击动态均为 B，本轮复审这两项。基线为 `25b42a0` 的 RC3.3.5 A 固定包。

[复审 EV02](http://127.0.0.1:46173/review/index.html) · [试玩 RC3.3.6](http://127.0.0.1:46172/) · [试玩 RC3.3.5 A](http://127.0.0.1:46175/)

## 本轮精修

- **实战造型**。原稳定编队结构保留。机头传感楔、双层翼甲、独立青蓝能源舱、铜色装甲接缝和两组尾喷有独立的亮暗面。四机用同一机型，炮塔机械转座单独绘制，从原轨道节点对齐真实弹道。
- **攻击动态**。每轮四枚原弹都触发各自炮塔的短回膛与暖白三帧炮口。琥珀框在原实际目标上收紧，0.18 秒内淡出。命中从紧凑的暖白亮点过渡到沿撞击方向分开的火星，0.175 秒内结束。减少动态时取消锁定框，保留低亮度的发射和命中反馈。

[透明原帧与图集](art/) · [制版脚本](draw_revision.py) · [EV02 表现层](ev02-visuals.js)

## 实机对照

[返修前后静帧](review/media/ev02.png) · [11 秒连续实机 GIF](review/media/ev02.gif) · [辅助 MP4](review/media/ev02.mp4)

左右使用同种子和相同游戏操作。GIF 上排是完整战斗，下排是同帧近景。源画面 1280×720，以 24 帧/秒固定步长由浏览器实机采集，GIF 为 12 帧/秒。录制包含无目标巡航、齐射、走位、目标切换和最高 38 敌同屏。录像静音；布置前置等级后，在原引擎击败 Boss、打开合法奖励并点击选卡取得猎手蜂群。

## 回归

- **编队与炮塔**。普通和减弱动态各运行 264 帧。两版四机节点、机身角和独立炮塔角逐帧相同。普通画面单帧机身变化最大 2.5°，由主舰转向触发。对照场景的 100 次实际出射均与新炮口轴线一致。[姿态保护](review/tests/locked-orientation.json) · [旧版角度](review/tests/angles-old.json) · [新版角度](review/tests/angles-a.json) · [实机运动](review/tests/orientation-film.json) · [减少动态](review/tests/orientation-reduced.json) · [回膛、锁定和命中检查](review/tests/presentation.json)
- **战斗与签收资产**。原引擎逐字节一致。原密集场景均为 26 轮，每轮四枚。同种子比较合法 Boss 进化、在途弹重定向、发射、伤害、冷却和两套随机数。66 张签收 UI 图标保持原字节，EV01 独立资产与预览保留。基础无人机、雷暴蜂群、EV01 等 17 组实战区域逐像素相同，另复查 21 组通用同种子场景。[包体差异](packages/identity.json) · [合法进化与重定向](review/tests/ev02-probe-chrome.json) · [密集场景](review/tests/dense-parity-chrome.json) · [画面保护](review/tests/protected-pixels.json) · [同种子回归](review/tests/parity-chrome.json)
- **浏览器、旧档与普通新档**。Chrome 五档视口含 390×844 触控模拟，Edge 和 Playwright WebKit 各确认 821×462。复查合法选卡、HUD、暂停、图鉴、图鉴新版预览和结算。原待选卡存档可续玩、刷新和结算。另从默认装备开局，17.3 秒内正常战斗并完成三次选卡，随后返航结算。[Chrome](review/tests/ev02-ui-chrome.json) · [Edge](review/tests/ev02-ui-edge.json) · [WebKit](review/tests/ev02-ui-webkit.json) · [旧档](review/tests/base-ui-and-old-save.json) · [普通新档](review/tests/natural-chrome.json)
- **短时性能**。Chrome 1280×720、36 敌，按基线、返修、基线各采样 5.2 秒。帧间隔 p95 依次为 16.7 / 16.7 / 16.8 毫秒，三段超过 50、100、250 毫秒的帧数均为 0。[帧时间](review/tests/ev02-perf-chrome.json)
- **复审页**。验证两项必选、保存后刷新恢复、JSON 导出、GIF 解码及竖屏宽度。[审核页验证](review/tests/review-chrome.json)

[固定 ZIP](packages/lostship-v070-rc3.3.6.zip) · [SHA-256](packages/SHA256SUMS) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

本轮停在 EV02 的实战造型与攻击动态复审。实体手机、原生 Safari 和人工听感仍为 BLOCKED。

## 复现

从 RC3.3.5 A 固定 ZIP 解出基线。沿用 RC3.3.3 EV02 探针，启用 `EV_SIGNED_BASE=1`；密集结果走该探针的 `film`，本轮关掉逐帧存图以隔离 I/O。运动录像沿用 RC3.3.5 的 `test-orientation.cjs`，通过筛掉空 URL 只采集旧版与新版。

```sh
root=design/star-salvage/v070/crazygames/quality-rc336-ev02
harness=design/star-salvage/v070/crazygames/quality-rc333-ev02/test-ev02.cjs
python3 "$root/draw_revision.py"
python3 "$root/package.py" --workprint "$workprint"
EV_SIGNED_BASE=1 node "$harness" "$old_url" "$revision_url" '' "$probe" probe
sh "$root/make_motion.sh" "$shots" "$reduced" "$probe" "$broad" "$ev01"
python3 "$root/package.py"
python3 "$root/package.py" --verify
node "$root/test-presentation.cjs"
```

`broad` 取 RC3.2 通用脚本的 `locked` 结果，`ev01` 取 RC3.3.1 EV01 探针（启用 `EV_SIGNED_BASE=1`）。美术脚本需 Pillow、中文字体和 ffmpeg，浏览器探针需 Playwright。
