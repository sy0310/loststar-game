# RC3.3.17 · EV08 坍缩星核

根据主创签收结果，两套候选以 `bbbd07b` 的 RC3.3.16 **B 折光星冠**固定包为唯一父包。母版是签收的 [W08 引力锚 A 图标和双层向心压力波](../quality-rc333-gravity/README.md#主创最终签收--2026-12-06-0511-utc)。本轮进入 EV08 人工审核。

[审核表](http://127.0.0.1:46283/review/index.html) · [试玩 A](http://127.0.0.1:46282/) · [试玩 B](http://127.0.0.1:46284/) · [RC3.3.16 B 原版](http://127.0.0.1:46285/) · [固定 ZIP 与 SHA-256](packages/SHA256SUMS)

## 两套美术

| 方向 | UI 和场内主体 | 实际技能动态 |
| --- | --- | --- |
| A 三爪压核 | 三组铜色液压爪、分层紫钢与深色空腔 | 三段较宽压力面由真实边缘内侧向锚心推进，三爪随实际脉冲短暂提亮 |
| B 对合重阱 | 对置铜闸、加厚短边及八角内承压结构 | 四段错位窄压力面内收，场心由一对对向闸指定位 |

六档透明 UI 与透明原生画帧独立入包。固定刻线只描实际吸附半径，压力纹和方向指示均朝实际锚心，节拍读取原有脉冲时钟。场层画在敌机下方，细铜色外标叠在敌群上帮助定位，中间留空。最后一次效果收向引擎原终结伤害中心。普通 W08 与星环奇点保留独立表现。

[母图和制作提示](art/source/README.md) · [A 透明图](art/a/collapse-128.png) · [B 透明图](art/b/collapse-128.png) · [原生像素脚本](draw_art.py)

## 实机对照

[同帧 UI 图标](review/media/ev08-icons.png) · [同帧游戏静帧](review/media/ev08.png) · [11 秒直接播放 GIF](review/media/ev08.gif) · [原尺寸对照 GIF](review/media/ev08-full.gif) · [辅助 MP4](review/media/ev08.mp4) · [A 实际选卡](review/media/a-card.png) · [B 实际选卡](review/media/b-card.png)

原版、A、B 从同种子普通入口进入，以隔离布置提供满阶前置和可重复的敌机阵列。进化通过真实 Boss 击杀后的合法选择取得。播放片段的施放中心、敌机位移、扣血、终结均来自游戏引擎。影片按 24 fps 逐帧捕获真实游戏画布，编码为原速静音对照；完整 HUD 的实际浏览器截图另附。[原版 HUD](review/media/old-viewport.png) · [A HUD](review/media/a-viewport.png) · [B HUD](review/media/b-viewport.png)

在敌机聚于锚心时仍能凭细铜色外标读出中心，能辨认两版宽弧与窄错位弧的边界。完全重叠的敌机仍可遮住中心锚体的大部分机械细节，近景和独立透明帧供审查。

## 规则实测和回归

正常满阶 EV08 实测吸附半径为 **179 世界单位**，持续 **2.8 秒**，原始脉冲伤害 **45**，时钟间隔标称 **0.3 秒**。普通敌机内拉 **115 单位/秒**，精英和 Boss 走现有 **18** 的分支。开场伤害采用独立较小区间，半径 **111.75**，原始伤害 **79**。终结沿同一中心和 **179** 半径执行原始 **95** 的范围事件，伤害引擎仍按原规则处理敌体半径和精英减伤。11 秒对照中三版各施放 4 次、出现 36 次脉冲并完成 3 次终结；第四次仍在持续。参考普通敌机实际从距锚心 106.32 拉到 0。录制的单一隔离布置用来核对实际事件，而非估算普通玩家成功率。[11 秒事件](review/tests/ev08-film-chrome.json) · [基础 Lv1–5、引力透镜与融合对照](review/tests/ev08-growth-chrome.json)

四个空存档从默认主炮进入，路线助手通过键位和合法选卡操作，引擎原生步进加快游戏时钟。种子 413 于 02:33、601 于 02:36、1173 于 12:21、2927 于 02:31 取得坍缩星核；413 继续于 08:46 成为星环奇点。[普通新档日志](review/tests/fresh-routes.json)

- 父包的 96 张已签收图标和之前所有武器素材逐字节保护。仅 EV08 显示挂钩涉及 `game.js`，可反向恢复到父包字节。实际吸附、冷却、伤害、奖励和两个随机数状态保持一致。[固定包身份](packages/identity.json) · [透明像素和图集](review/tests/art-alpha.json) · [21 组同种子回归](review/tests/parity-chrome.json)
- 两候选的真实作用中心与半径裁切、向心方向、脉冲和终结锚点已逐帧核验，覆盖正常与减弱动态。软件光栅下基础 W08、混装已签收武器（含 EV07 B、EV06 B、W09）和融合星环奇点保护截图为零像素差异。[技能探针](review/tests/ev08-probe-chrome.json) · [像素复验](review/tests/protected-pixels.json)
- Chrome 五档 821×462、907×510、1280×720、1920×1080、390×844 触屏模拟，以及 Edge、Playwright WebKit 桌面实际界面验证。旧档待选卡在 A 继续，保持 run_id、刷新次数和结算；A 固定候选另跑 69.65 秒实时普通开局并完成返航结算；审核表可保存评级并导出。[Chrome](review/tests/ev08-ui-chrome.json) · [Edge](review/tests/ev08-ui-edge.json) · [WebKit](review/tests/ev08-ui-webkit.json) · [旧档](review/tests/base-ui-and-old-save.json) · [实时开局](review/tests/natural-chrome-a.json) · [审核表](review/tests/review-chrome.json)
- 当前桌面宿主的 Chrome 38 敌密集场景，每段约 5.5 秒，顺序原版、A、B、原版。帧间隔 p95 为 16.8 / 16.8 / 16.7 / 16.8 ms，超过 50、100、250 ms 的帧数均为 0。[密集场景帧时序](review/tests/ev08-perf-chrome.json)
- 原生 Safari 远程自动化未启用，实体手机及人工听感仍待验证。[Safari 探针](review/tests/safari-status.json)保留已冻结历史包和 Draft 流程。

## 本轮审核

请选 A 三爪压核或 B 对合重阱，并分别评 **UI 图标、实战造型、吸附与坍缩动态**。A 可签收，B 局部精修，C 重做，D 换方向。[打开审核页](http://127.0.0.1:46283/review/index.html)
