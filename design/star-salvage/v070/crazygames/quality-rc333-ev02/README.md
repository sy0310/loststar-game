# RC3.3.3 · EV02 猎手蜂群

基于主创签收记录 `db0047e` 和 RC3.3.2 固定 ZIP（SHA-256 `0162196d7046be568943d2bdcaa2b0687c076a4d2009fa88a052b7046ed332e8`）。以 W02 B 护航无人机的中央机身与双弧推进舱为母版。两版均为待审候选。

[EV02 审核页](http://127.0.0.1:46145/review/index.html) · [试玩 A](http://127.0.0.1:46144/) · [试玩 B](http://127.0.0.1:46146/) · [基线试玩](http://127.0.0.1:46147/)

- **A · 强化双弧翼**。较长的开放式弧翼和窄核心机身，翼内侧可见温铜接缝与冷蓝推进口。射击由真实出射触发，四机转向各自目标，打出冷蓝弹丸，在实际命中点显出青白短火花。
- **B · 分层翼甲**。紧凑的阶梯型翼甲带四个前缘折角，独立能源舱与双推进器打开侧面剪影。琥珀色弹丸及短时目标括线提示这轮真实目标，命中反馈与 A 使用不同色相。

每版有 16 / 24 / 32 / 64 / 96 / 128 px 透明 UI 图标，独立俯视机体三帧、炮口三帧和命中四帧。图标母图由 ImageGen 辅助生成，生成图经透明提取、像素边缘整理及小尺寸独立处理；俯视机体与反馈帧单独制版。[透明素材](art/) · [生成提示](art/source/prompt.txt) · [制版脚本](draw_art.py) · [表现层](ev02-visuals.js) · [透明 PNG 解码](review/tests/art-alpha.json)

## 实机画面

[静帧对照](review/media/ev02.png) · [10 秒连续实机 GIF](review/media/ev02.gif) · [辅助 MP4](review/media/ev02.mp4)

相同种子、战斗输入和 240 步模拟画面，左右候选用相同实机镜头。动图上排为 1280×720 游戏视口缩略图，下排为同帧近景。录像使用静音隔离场景和 36 个可被真实命中的游戏敌人，便于集中审核攻击。夹具设置满级前置并触发真实 Boss 伤害与击杀，使用游戏自己的合法候选卡池，再以普通点击取得进化。三版各 26 轮齐射，每轮 4 弹。普通新档另有独立记录。图鉴两段预览取自对应候选的同一实机过程。

## 验证

- **合法进化与重定向**。满级护航无人机加满级锁定芯片，打开实际 Boss 奖励才出现猎手蜂群，任一前置少一级都不可选。四机每轮各发一弹，在原节点位置绘制。清除首轮已瞄准敌人后，四枚在途弹通过原游戏逻辑重新获取目标。三版逐帧比较原位置、弹道、目标 ID、命中伤害、攻击计时及两套随机数。[发射、重定向、融合及减少动态](review/tests/ev02-probe-chrome.json) · [录像场景事件](review/tests/ev02-film-chrome.json)
- **冻结项**。RC3.3.2 的 54 张基础图标与 EV01 六档定稿图标逐字节一致。基础护航无人机、合法融合雷暴蜂群、EV01 和其余签收基础武器复查实际画面（17 组固定区域零差异）；通用脚本复查 21 组既有同种子状态。[包体差异](packages/identity.json) · [保护画面](review/tests/protected-pixels.json) · [EV01](review/tests/ev01-protected.json) · [同种子](review/tests/parity-chrome.json)
- **浏览器与 UI**。验证合法 Boss 选卡、HUD、暂停、图鉴详情与真实预览、隐藏图标、结算。Chrome 跑 821×462、907×510、1280×720、1920×1080 和 390×844 触控模拟；Edge 和 Playwright WebKit 跑 821×462。旧 RC3.3.2 待选卡档续玩、刷新和结算。[Chrome](review/tests/ev02-ui-chrome.json) · [Edge](review/tests/ev02-ui-edge.json) · [WebKit](review/tests/ev02-ui-webkit.json) · [旧档与通用 UI](review/tests/base-ui-and-old-save.json)
- **普通新档**。A/B 分别从默认主炮开局，经正常战斗、选卡和返航结算，战斗用时约 63 / 70 秒。[A](review/tests/natural-chrome-a.json) · [B](review/tests/natural-chrome-b.json)
- **短时性能**。Chrome 1280×720，36 敌，按基线、A、B、基线各采样 5.2 秒。帧间隔 p95 依次为 16.7 / 16.8 / 16.7 / 16.7 毫秒，四段超过 50、100、250 毫秒的帧数均为 0。[帧时间](review/tests/ev02-perf-chrome.json)
- **审核页**。支持候选 A/B、UI 图标／实战造型／攻击动态各自 A/B/C/D、可选意见。验证必选、保存、刷新恢复、JSON 导出和竖屏宽度。[审核页检查](review/tests/review-chrome.json)

[固定 ZIP A](packages/lostship-v070-rc3.3.3-a.zip) · [固定 ZIP B](packages/lostship-v070-rc3.3.3-b.zip) · [SHA-256](packages/SHA256SUMS) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

本轮停在 EV02 人工审核。原生 Safari、实体手机及人工听感仍为 BLOCKED。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc333-ev02
python3 "$root/draw_art.py"
python3 "$root/package.py" --workprint "$workprints"
node "$root/test-ev02.cjs" "$old_url" "$a_url" "$b_url" "$probe" probe
node "$root/test-ev02.cjs" "$old_url" "$a_url" "$b_url" "$shots" film
sh "$root/make_motion.sh" "$shots" "$probe" "$old_unpacked" "$broad" "$ev01_protected"
python3 "$root/package.py"
python3 "$root/package.py" --verify
EV_FINAL=1 node "$root/test-ev02.cjs" "$old_url" "$a_url" "$b_url" "$evidence" ui
node "$root/test-review.cjs" "$review_url" "$evidence/review-chrome.json"
```

制版使用 Pillow，媒体脚本使用 Pillow、中文字体与 ffmpeg；浏览器脚本使用 Playwright。从 RC3.3.2 固定 ZIP 解出基线。媒体脚本的 `broad` 输入来自 RC3.2 共用浏览器脚本的 `locked` 任务，`ev01_protected` 输入来自 RC3.3.1 EV01 探针（设置 `EV_SIGNED_BASE=1`）。
