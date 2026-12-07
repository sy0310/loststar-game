# RC3.3.9 · EV04 彗星弹幕

依据 `5073e7b` 的 EV03 签收和下一项制作要求，以 RC3.3.8 固定包及 W04 A 震荡导弹为基线。两版包含新图标、真实追踪弹体、发射与弹着帧。本轮只进入 EV04 审核。

[审核 EV04](http://127.0.0.1:46203/review/index.html) · [试玩 A](http://127.0.0.1:46202/) · [试玩 B](http://127.0.0.1:46204/) · [基线试玩](http://127.0.0.1:46205/)

- **A · 长矛追踪弹**。承接 W04 A 紫钢楔头和单喷口，增加细长双导轨、收束尾翼与独立铜制推力舱。冷暗外壳与暖白尾喷区分朝向，命中后从实际爆点展开暖金冲击波。
- **B · 重装彗星弹**。使用宽楔肩、三段装甲和主喷口两侧的姿控组件，弹体轮廓更短、更宽。爆点使用短促局部火星和分段冲击环。

六档 16 / 24 / 32 / 64 / 96 / 128 px 透明 UI 图标基于 W04 A 使用 ImageGen 并独立整理，俯视弹体、三帧尾喷、三帧点火与六帧爆破另行像素制版。弹体围绕原投影中心按真实速度向量旋转。尾迹记录原轨迹采样，点火仍在原出射点。爆破效果由原 68 半径和原爆点驱动，画面范围约束在该半径内。[透明原图及图集](art/) · [母图生成记录](art/source/prompts.txt) · [透明素材解码](review/tests/art-alpha.json) · [制版](draw_art.py) · [表现层](ev04-visuals.js)

## 实机对照

[同状态静帧](review/media/ev04.png) · [11 秒轻量 GIF](review/media/ev04.gif) · [11 秒完整 GIF](review/media/ev04-full.gif) · [辅助 MP4](review/media/ev04.mp4)

连续运行真实战斗引擎，使用 1280×720 Chrome 视口、种子 601、相同输入。游戏以 24 Hz 驱动原步进接口，导出每隔一帧的真实战斗画布，上排完整战斗画布，下排同帧近景，按 12 帧/秒播放；完整浏览器视口单独保存。录像静音。隔离夹具布置满级震荡导弹与冷却矩阵，通过真实 Boss 击杀后正常奖励卡取得进化。三版各 18 轮完整四连发，片尾下一轮出射两枚，共 74 次真实发射和 74 次 EV04 爆破。[基线全视口](review/media/old-viewport.png) · [A 全视口](review/media/a-viewport.png) · [B 全视口](review/media/b-viewport.png) · [实机事件](review/tests/ev04-film-chrome.json)

## 回归

- **合法进化和真实攻击**。满级震荡导弹与冷却矩阵后才能经原 Boss 奖励取得彗星弹幕。验证四枚时序、原追踪与改锁、瞬时位置和指向、原爆点、真实半径 68、伤害、冷却及两套随机数。专门移除原目标的场景，四枚在途导弹均按原规则改锁。基础导弹仍为 46 半径；旋刃联动生成原有碎片；合法融合爆裂刃环继续走自己的爆破。减弱动态将尾焰固定在低亮度帧。[合法进化与实战探针](review/tests/ev04-probe-chrome.json) · [连续实机](review/tests/ev04-film-chrome.json)
- **既有内容保护**。72 张已签收高精度图标逐字节一致，EV01–EV03 的原精灵、绘制模块及预览保持；基础武器、EV01–EV03 和融合分支共 21 组实战区域像素一致，另复查 21 组同种子通用状态。[包体差异](packages/identity.json) · [保护画面](review/tests/protected-pixels.json) · [EV01](review/tests/ev01-protected.json) · [EV02](review/tests/ev02-protected.json) · [EV03](review/tests/ev03-protected.json) · [通用回归](review/tests/parity-chrome.json)
- **固定包 UI 与旧新档**。Chrome 五档含 390×844 触控模拟，Edge 与 Playwright WebKit 各测 821×462。覆盖实际 Boss 选卡、HUD、暂停、结算、图鉴及固定包真实预览。旧待选卡档在两份候选分别完成刷新、续玩和结算。普通新档实测 A/B 约 68 / 71 秒，完成实际选卡、战斗和结算。[Chrome](review/tests/ev04-ui-chrome.json) · [Edge](review/tests/ev04-ui-edge.json) · [WebKit](review/tests/ev04-ui-webkit.json) · [旧档](review/tests/base-ui-and-old-save.json) · [普通新档 A](review/tests/natural-chrome-a.json) · [普通新档 B](review/tests/natural-chrome-b.json)
- **短时性能**。Chrome 1280×720、18 敌，按基线、A、B、基线各 5.2 秒。帧间隔 p95 为 16.7 / 16.8 / 16.8 / 16.8 毫秒；四段超过 50、100、250 毫秒的帧均为 0。[帧时间](review/tests/ev04-perf-chrome.json)
- **审核页**。可选 A/B，UI、实战造型、攻击动态分别 A/B/C/D，支持说明和 JSON 导出。[审核页验证](review/tests/review-chrome.json)

[固定 ZIP A](packages/lostship-v070-rc3.3.9-a.zip) · [固定 ZIP B](packages/lostship-v070-rc3.3.9-b.zip) · [SHA-256](packages/SHA256SUMS) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

本轮停在 EV04 人工审核。原生 Safari、实体手机和人工听感仍待验证。

## GitHub Actions 启动复查

RC3.3.8 专项旧任务此前为 `startup_failure`。公开页面显示通用内部启动错误；API 记录为 0 作业、0 检查、无日志。仓库 Actions 已启用并允许全部动作。已请求重跑，提交此材料前该任务仍排队，运行器尚未分配。可见证据无法定位具体的配额或调度原因。本轮包体验证和测试的本地结果单列，远端结果以本轮实际运行记录为准。[上一轮 Actions](https://github.com/sy0310/loststar-game/actions/runs/47900789490)

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc339-ev04
python3 "$root/draw_art.py"
python3 "$root/package.py" --workprint "$workprints"
node "$root/test-ev04.cjs" "$old_url" "$a_url" "$b_url" "$probe" probe
node "$root/test-ev04.cjs" "$old_url" "$a_url" "$b_url" "$shots" film
sh "$root/make_motion.sh" "$shots" "$old_unpacked" "$probe" "$broad" "$ev01" "$ev02" "$ev03"
python3 "$root/package.py"
python3 "$root/package.py" --verify
```

旧包取签收的 RC3.3.8。基础回归取 RC3.2 通用探针 `locked`，EV01/EV02 用签收版本探针并启用 `EV_SIGNED_BASE=1`，EV03 比对时两包都按高精度图标校验。媒体依赖 Pillow、中文字体及 ffmpeg，浏览器探针依赖 Playwright。
