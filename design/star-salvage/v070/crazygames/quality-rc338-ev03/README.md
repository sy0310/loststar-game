# RC3.3.8 · EV03 星链雷网

复审依据为 `4e10455`。沿用主创选定的 B 双舱电容与已评 A 的 UI 图标。以 RC3.3.7 B 固定包为基线，本轮复审实战造型和攻击动态。

[复审 EV03](http://127.0.0.1:46193/review/index.html) · [试玩 RC3.3.8](http://127.0.0.1:46192/) · [试玩 RC3.3.7 B](http://127.0.0.1:46195/)

- **实战造型**。双舱分别保留两道可见铜绕组，深色绝缘槽和上下紫钢阶面将两舱分开。电极开口更宽，内侧陶瓷套和蓝白触点突出放电端。旋转发射器与贴舰底座分别绘制，安装位置向外留出一像素，保留主舰轮廓。
- **攻击动态**。每次载入后的第一次真实放电确定世界朝向。冷却、无目标等待、主舰移动和对同一首目标的重复放电都保持此角度。实际首目标 ID 变化时走最短角平滑转向；减弱动态使用一次到位。电链即时绘制，首段从可见电极沿当前轴线短接，再延伸到原命中点，转向期间也保留命中反馈和原端点。

[透明机体与底座分层](art/) · [制版脚本](draw_revision.py) · [表现层](ev03-visuals.js)

## 同状态实机

[静帧](review/media/ev03.png) · [11 秒 GIF](review/media/ev03.gif) · [完整尺寸 GIF](review/media/ev03-full.gif) · [辅助 MP4](review/media/ev03.mp4)

264 帧连续 1280×720 实机，源画面 24 帧/秒。GIF 上排完整战斗，下排同帧近景。前段四轮同一首目标放电；约 2.6–5.5 秒进入无目标段，主舰在此期间移动转向。约 6.2 秒向相反方向的实际首目标重新放电，随后持续攻击该目标。两版首次放电、各次攻击、命中、停敌、选敌、冷却和两套随机数逐帧对照。录像静音，使用隔离前置并通过实际 Boss 奖励选卡取得进化。

## 回归

- **朝向保持**。无目标段旧版发射器最大旋转约 180°，新版为 0°。无目标至换首目标之间坚持原世界角，底座继续随舰移动。普通动态的反向切换跨 5 个采样步，减弱动态一次到位；两者都通过同目标反复攻击核对。专项记录保留每帧机身、发射器角和实际首段事件；另外检查首段在转向期间沿当前电极轴线接出、原终点保持。[普通动态](review/tests/hold-film.json) · [减弱动态](review/tests/hold-reduced.json) · [旧版角度](review/tests/old-angles.json) · [新版角度](review/tests/revision-angles.json) · [炮口与端点](review/tests/presentation.json)
- **战斗一致性**。引擎唯一的接线变化是给 EV03 表现层传入实际首目标 ID。原密集场景两版各 16 轮、每轮四段真实跳链，伤害、停敌、时序和随机数一致。合法 Boss 进化和前置拒绝、无目标、基础电弧及雷暴蜂群通过检查。[合法进化及规则](review/tests/ev03-probe-chrome.json) · [16 轮密集场景](review/tests/dense-parity-chrome.json) · [包体差异](packages/identity.json)
- **签收保护**。72 张已有高精度图标原字节保留，其中包含六档 EV03 B。EV01、EV02 独立表现、资产与预览保留。已签收武器、基础电弧、雷暴蜂群、棱镜和引力锚共 23 组指定区域实机像素一致，另复查 21 组已有同种子状态。[像素对照](review/tests/protected-pixels.json) · [EV01](review/tests/ev01-protected.json) · [EV02](review/tests/ev02-protected.json) · [通用回归](review/tests/parity-chrome.json)
- **固定包 UI 与新旧档**。Chrome 五档含 390×844 触控模拟，Edge 与 Playwright WebKit 各测 821×462。覆盖选卡、HUD、暂停、结算、图鉴和新版实机预览。旧待选卡档可续玩、刷新、选卡并结算；普通新档经约 70 秒实际战斗与选卡后返航。[Chrome](review/tests/ev03-ui-chrome.json) · [Edge](review/tests/ev03-ui-edge.json) · [WebKit](review/tests/ev03-ui-webkit.json) · [新档](review/tests/natural-chrome.json) · [旧档](review/tests/base-ui-and-old-save.json)
- **短时性能**。Chrome 1280×720、24 敌，按基线、返修、基线各采样 5.2 秒。帧间隔 p95 依次为 16.8 / 16.8 / 16.7 毫秒，超过 50、100、250 毫秒的帧数均为 0。[帧时间](review/tests/ev03-perf-chrome.json)
- **审核页**。验证只复审实战造型与攻击动态，两项必选，支持刷新恢复、JSON 导出及移动竖屏。[审核页检查](review/tests/review-chrome.json)

[固定 ZIP](packages/lostship-v070-rc3.3.8.zip) · [SHA-256](packages/SHA256SUMS) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

本轮停在 EV03 实战造型与攻击动态复审。实体手机、原生 Safari 与人工听感仍待验证。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc338-ev03
python3 "$root/draw_revision.py"
python3 "$root/package.py" --workprint "$workprint"
node "$root/test-hold.cjs" "$old_url" "$revision_url" "$shots" film
node "$root/test-hold.cjs" "$old_url" "$revision_url" "$reduced" reduced
node "$root/test-presentation.cjs"
sh "$root/make_motion.sh" "$shots" "$probe" "$broad" "$ev01" "$ev02"
python3 "$root/package.py"
python3 "$root/package.py" --verify
```

基线为 RC3.3.7 B 固定 ZIP。规则探针复用 RC3.3.7 `test-ev03.cjs`，两个运行包均按高精度 EV03 已载入校验；密集场景采用 `EV_SKIP_FRAME_FILES=1`。美术与媒体需要 Pillow、中文字体、ffmpeg，浏览器探针需要 Playwright。
