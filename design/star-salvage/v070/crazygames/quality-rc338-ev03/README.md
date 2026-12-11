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

EV03 已由主创完成实战造型 A、攻击动态 A 的最终签收，详见下方记录。实体手机、原生 Safari 与人工听感仍待验证。

## 主创最终签收 · EV03 · 2026-12-07 20:03 UTC

审核基准：固定提交 `294b6227c9b0fa4c414833e607d6af65762d31b0` 的 RC3.3.8。主创原文：“RC3.3.8 EV03 星链雷网复审：实战造型 A；攻击动态 A；补充意见：”。此前选定 B 双舱电容、六档 UI 图标 A 继续有效。EV03 美术三项全部签收，无待返修项。锁定 RC3.3.8 的机械结构、底座分层、持续放电朝向、真实四段跳链视觉及预览。固定 ZIP SHA-256：`45f996e65772d00f9796ca073cae2a77922eddbc8940f7c28d8332a8c86059e6`。

九件基础武器及 EV01、EV02 继续保护；进化武器独立美术进度 3/8。后续武器制作延续主创确认的运动原则：避免攻击后无意义复位、自转和反复抽动，独立武器组件按实际攻击需要转向；不把此原则机械套用于本身需要旋转或复位的原有机制。

### 技术验收边界

截至本次核查，固定提交的 GitHub push 专项 [CI 47900789490](https://github.com/sy0310/loststar-game/actions/runs/47900789490) 和 [Vertical slice checks 47900800104](https://github.com/sy0310/loststar-game/actions/runs/47900800104) 均为 startup_failure。仓库归档本地回归与固定包校验报告，本次未独立重跑。不得将远端 CI 写成通过，也不据 startup_failure 推断代码错误的具体原因。下一阶段交付须检查运行器、配额、工作流启动等实际原因，按证据复验；若无法启动则标明 BLOCKED，保留本地验收证据。此项不影响主创美术 A 的记录，不代表技术或发行验收完成。原生 Safari、实体手机及人工听感仍未验证。

## 下一项：EV04 彗星弹幕（建议 RC3.3.9）

配方 W04 震荡导弹（missile）+ 冷却矩阵（cooler）→ meteorbarrage。已核对固定包构建身份的源码提交 `81cec53aa88df93961f6b2a98aaad50635c0e8dc` 中 EVO 和 weapons：进化分支以四枚间隔出射的追踪导弹进行攻击，并使用原扩大爆破范围。源代码含 0.1 秒相邻出射延迟、进化爆破半径 68（基础 46）；具体运行规则、实际发射及弹着均须在解压后的签收固定包重新确认，不得用旧原型覆盖现有包或据此擅自更改数值。

- 以签收 W04 A 的单喷口楔形弹体、推进结构和现有美术为母版，制作两套明显有区别的进化造型。建议 A 为强化长矛式追踪弹（细长分层弹体、强化尾喷），B 为重装彗星弹（分段装甲、独立推进组件）；两种只是制作者建议，非主创选定方向。同步六档透明 UI 与原生俯视弹体、推进/实际发射和爆破帧。进化感不能仅靠换色、放大或添加亮光。
- 重点体现真实四连发、导弹追踪转弯、推进尾焰和实际命中范围内的爆破冲击。以原实际发射位置、真实弹道、命中点、爆破事件及半径驱动视觉；不添加未发生的命中、子弹、范围或伤害，不将跟踪导弹画成闪电或持续激光。与 W04 基础导弹、EV01 贯穿束、EV03 电链和融合爆裂刃环明确区分。
- 如果固定包原逻辑无独立舰载发射装置，不得擅自创造新武器机制；如仅为表现增加装置，必须符合真实出射位置、保留主舰轮廓，避免每次发射后无意义回正。弹体应随真实飞行方向，不能脱离轨迹自转。
- 通过满级 W04 与冷却矩阵、真实 Boss 奖励合法点击取得 EV04；隔离 QA 可以布置前置，不直接写入进化状态冒充正常取得。核查四枚发射时序、追踪目标及路径、真实爆破半径、伤害、随机数、冷却、与基础导弹和旋刃联动及 blastwheel 融合分支。保护 72 张已签收 UI、EV01–EV03 与九件基础武器的资产、表现、预览及合法组合。复验同种子、旧档、普通新档、三浏览器五档视口、性能和减少动态；远端 CI 启动问题按上文处理。
- 从 RC3.3.8 固定 ZIP 新建候选，历史包、哈希和证据保留。交付真实旧版与 A/B 的 10–12 秒连续实机 GIF（含完整视口及最近邻局部，另备轻量可播版）和辅助 MP4、静帧、真实选卡及图鉴。需看清四连发间隔、追踪飞行与爆破，而非仅展示爆炸截图。只展示 EV04，紧跟本件方案选择、UI/实战造型/攻击动态 A/B/C/D 审核入口。只做本件，未签收前不启动 EV05。继续原 Draft PR #6，不合并、不发布。

本次仅记录 EV03 美术签收、CI 状态和 EV04 制作要求；未制作 EV04 资产、固定包、GIF 或执行新的测试。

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
