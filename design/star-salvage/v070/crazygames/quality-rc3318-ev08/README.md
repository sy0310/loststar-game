# RC3.3.18 · EV08 三爪压核精修

依据 [主创初审与返修要求](../quality-rc3317-ev08/README.md)，锁定 RC3.3.17 A 为父包。此前主创对 UI 图标、实战造型、吸附与坍缩动态三项均给 B。本次只复审这三项。

[审核表](http://127.0.0.1:46293/review/index.html) · [试玩精修 A](http://127.0.0.1:46292/) · [试玩旧 A](http://127.0.0.1:46295/) · [固定 ZIP 与 SHA-256](packages/SHA256SUMS)

## 美术

- **UI 图标**。改为三个外露铜色机械活塞，紫钢支架之间留空，暗紫喉口朝向玩家。大图保持金属层次，小尺寸用重画的三爪剪影适配。
- **实战造型**。重新绘制俯视机械爪和压缩中心。机体在敌机后方，从三个外侧短括号定位中心。敌机完全叠在锚心时，括号仍可读，机体细节仍可能被遮住。
- **技能动态**。开场出现琥珀色短括号与真实吸附边界的固定刻线。持续阶段分层压力弧与离散碎粒随原脉冲向真实中心移动。终结时三块压缩片快速向内收成短促中心反馈。减弱动态保留固定方向和范围提示，中心受击和终结仍可辨。

[六档图标对照](review/media/ev08-icons.png) · [母图及生成提示](art/source/README.md) · [实战原生帧脚本](draw_art.py) · [精修实战 HUD](review/media/a-viewport.png) · [旧版 HUD](review/media/old-viewport.png) · [精修选卡](review/media/a-card.png)

## 实机证据

[同帧静态](review/media/ev08.png) · [11 秒连续 GIF](review/media/ev08.gif) · [全尺寸 GIF](review/media/ev08-full.gif) · [密集敌群局部 GIF](review/media/ev08-dense.gif) · [辅助 MP4](review/media/ev08.mp4)

在同种子、同敌位和同输入下，经实际 Boss 奖励取得 EV08。满阶前置与敌位由隔离布置提供，技能施放、命中、吸附和最终收束都来自实际引擎，画面为真实 Chrome 画布逐帧采集，按原速静音编码。常规对照计数均为 **4 次施放、36 次脉冲、3 次终结**。满阶初次有效半径为 111.75，吸附及终结半径为 179，持续 2.8 秒，原始伤害顺序为开场 79、脉冲 45、终结 95。两版的敌机轨迹、伤害、冷却和随机数一致。 [常规事件](review/tests/ev08-film-chrome.json) · [密集事件](review/tests/ev08-dense-chrome.json)

## 回归

- 固定包继承前七件进化和九件基础武器的美术及预览，逐字节保护 96 张已签收图标。现有引擎仅向 EV08 的视觉通知多传一个参数，可反向恢复父包字节。[固定包身份](packages/identity.json) · [透明图与图集](review/tests/art-alpha.json)
- 检查开场括号与真实较小初次范围吻合，单独验证 179 的固定吸附圈、终结位置、真实向心方向和减弱动态。基础 W08、EV06/EV07/W09 混装和星环奇点分别以软件与默认 GPU 路径复验，六张配对截帧均为零像素差异。[默认 GPU](review/tests/ev08-probe-gpu.json) · [软件光栅](review/tests/ev08-probe-chrome.json) · [像素比对](review/tests/protected-pixels.json)
- 基础 Lv1–5、引力透镜和合法融合均配对复验。21 组通用同种子结果一致。重新跑过四份定向普通新档，四份均合法取得 EV08，种子 413 继续融合。路线助手使用正常键位及选卡，用引擎固定步进加速；最早约 2:31–2:36 归入综合平衡观察。[强度阶段](review/tests/ev08-growth-chrome.json) · [同种子](review/tests/parity-chrome.json) · [普通新档](review/tests/fresh-routes.json)
- Chrome 五档含竖屏触屏模拟，Edge 与 Playwright WebKit 桌面实测。验证选卡、HUD、暂停、结算、图鉴预览、旧档继续与刷新。普通新档实时运行 46.57 秒后完成结算。[Chrome](review/tests/ev08-ui-chrome.json) · [Edge](review/tests/ev08-ui-edge.json) · [WebKit](review/tests/ev08-ui-webkit.json) · [旧档](review/tests/base-ui-and-old-save.json) · [实时新档](review/tests/natural-chrome-a.json) · [复审表](review/tests/review-chrome.json)
- Chrome 38 敌探针按旧版、精修、旧版各采约 5.5 秒，帧间隔 p95 为 16.7 / 16.8 / 16.8 ms，超过 50、100、250 ms 的帧数均为 0。[性能记录](review/tests/ev08-perf-chrome.json)原生 Safari 未启用远程自动化，实体手机和人工听感仍待验证。[Safari 探针](review/tests/safari-status.json)历史 EV04–EV07 综合成长观察项继续保留。

## 本轮复审

造型方向已锁定为 A。请分别评 **UI 图标、实战造型、吸附与坍缩动态**，A 可签收，B 局部精修，C 重做，D 换方向。[打开审核表](http://127.0.0.1:46293/review/index.html)

## 主创签收 · EV08

主创已确认 EV08 签收并要求进入 RC3.3.19 八件进化武器综合实战审核。继承本目录唯一精修 A 固定包 `0.7.0-rc3.3.18-a`，SHA-256 `12488295912c5256040701c69154735db146df1fa02c16d00050773c9f6e887d`。进化武器单项签收 8/8，综合评级待主创确认。
