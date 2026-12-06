# RC3.2.13 引力锚增强效果复审

以 RC3.2.12 固定包和审核提交 `351ad09` 为基线。W08 上一版为 B，主创反馈「特效要再明显一些」。本轮在普通战斗尺寸下增强场内吸附表现，交付可玩压力波和漩涡候选。W08 的 UI 与机械锚体、其他八件武器已签收内容沿用基线。[源审核记录](../quality-rc332-gravity/README.md)

| 候选 | 实机表现 | 本地试玩 |
| --- | --- | --- |
| A · 向心压力波 | 两层橙铜、淡紫分段波错开节拍向锚心收缩。宽色带表达压缩，亮色内缘指向中心。 | [试玩 A](http://127.0.0.1:46104/) |
| B · 引力漩涡 | 三条螺旋流带把光点卷向真实锚心，轮廓轻转，粒子随原脉冲向内走。 | [试玩 B](http://127.0.0.1:46106/) |

两版均使用固定范围刻线和短促中心反馈。效果裁切在实际半径内，减少动态模式固定压力波、旋流和粒子位置。所有图形由现有引力场状态绘制，造型、粒子由规则确定，无需随机数。[绘制代码](gravity-field.js)

## 真实尺寸验证

[单项审核页](http://127.0.0.1:46105/review/index.html) · [局部静帧](review/media/gravity.png) · [局部 GIF](review/media/gravity.gif) · [局部 MP4](review/media/gravity.mp4)

| 画面 | RC3.2.12 基线 | A 压力波 | B 漩涡 |
| --- | --- | --- | --- |
| 1280×720 完整战斗，8 秒原比例视频 | [基线](review/media/native-old.mp4) | [A](review/media/native-a.mp4) | [B](review/media/native-b.mp4) |
| 1280×720 同一时点完整画面 | [基线](review/media/native-old-1280.png) | [A](review/media/native-a-1280.png) | [B](review/media/native-b-1280.png) |
| 821×462 同一时点完整画面 | [基线](review/media/native-old-821.png) | [A](review/media/native-a-821.png) | [B](review/media/native-b-821.png) |

完整视频是实际浏览器视口的逐帧截取，装配六件合法基础武器。初始 38 敌，电弧、护盾、引力场同屏。完整视频保持 1280×720，24 帧/秒，原模拟速度。局部对照是同类引力场在单装夹具的近邻放大。两组均是同种子、同时间步的隔离 QA 静音证据。预览生成后，固定包中的游戏脚本及场景渲染与所录版本相同。

## 技术验证

- **实际引力与武器同场**。密集夹具记录 192 个游戏帧，两版与基线的敌机轨迹、存活、伤害、脉冲、真实中心及半径逐帧一致。同屏记录到原电弧与舰载护盾，首次半径 92。单装夹具记录到同一敌机从约 75.69 被拉至中心，两新版和基线保持一致。[密集同场追踪](review/tests/native-full.json) · [单装及混装事件](review/tests/capture-chrome.json)
- **特效独立**。实际绘制探针确认 A 的双层分段波向内收缩，B 共有三条螺旋轨迹和十二颗绘制粒子。两版都按实际半径裁切。在减少动态下，A 的波前位置、B 的粒子位置固定，游戏状态和锚体绘制调用与基线一致。[固定包减少动态复验](review/tests/native-reduced.json)
- **签收与规则保护**。两包各有 499 个基线文件逐字节一致，包括 `src/game.js`、54 张已签收 UI 原图、机械锚体、其他武器素材与预览。变化只涉及 W08 表现及其预览、入口和构建清单。21 组同种子状态相同，18 组无引力影响的画面区域逐像素相同。[包身份和差异](packages/identity.json) · [同种子](review/tests/parity-chrome.json) · [画面像素](review/tests/paired-pixels.json)
- **浏览器与旧档**。两版在 Chrome 检查 821×462、907×510、1280×720、1920×1080 及 390×844 触控模拟。Edge 与 Playwright WebKit 分别以 821×462 检查 A 和 B。回归选卡、暂停、图鉴、预览、结算、重开和 Chrome 旧档续玩。[Chrome](review/tests/ui-chrome.json) · [Edge A](review/tests/ui-edge.json) · [Edge B](review/tests/ui-edge-b.json) · [WebKit A](review/tests/ui-webkit.json) · [WebKit B](review/tests/ui-webkit-b.json)
- **实时普通新档**。两版在 Chrome 从默认主炮开局，使用实际选卡并正常结算，A 约 71.2 秒，B 约 70.1 秒。这两条实时轨迹未取得 W08。[轨迹 A](review/tests/natural-chrome-a.json) · [轨迹 B](review/tests/natural-chrome-b.json)
- **普通新档取得 W08**。另用受控浏览器时钟复现相同输入，使用正式入口及普通选卡。两版均在第三张实际选卡约 16.38 秒取得引力锚，第一次引力实际伤害为 20，随后正常返航结算。[候选 A 实机](review/media/normal-w08-a.png) · [候选 B 实机](review/media/normal-w08-b.png) · [同条件轨迹](review/tests/normal-w08.json)
- **短时性能**。Chrome 1280×720、37–38 敌，按基线、A、B、基线各隔离采样 5.2 秒。帧间隔 p95 均为 16.7 毫秒，>50、>100、>250 毫秒计数均为 0。[时间序列](review/tests/perf-chrome.json)
- **复审交互**。仅展示 W08，可选择效果并给 A/B/C/D 评级，附可选意见。验证必选、刷新恢复、JSON 导出、图像解码及 390px 视口。[交互测试](review/tests/review-chrome.json)

## 主创最终签收 · 2026-12-06 05:11 UTC

审核对象为固定提交 `c5e3b3b1c7679f6011c54c2a651d56c53f29ce5b` 的 RC3.2.13 A/B 候选。主创原文：“RC3.2.13 W08 引力锚复审：选择方案 A；技能动态 A；补充意见：”。

W08 技能动态正式锁定 **A 方案（双层向心压力波）**，评级 A，无补充意见。B（引力漩涡）只作历史候选保留。第三批累计 **9/9 A**，九件基础武器独立美术全部签收；不代表九种武器合法混装综合审核或整款游戏发行验收已经通过。

| 武器 | 定稿图标方案 | 实战造型 | 动态 |
| --- | --- | --- | --- |
| W01 脉冲主炮 | B | A | A |
| W02 护航无人机 | B | A | A |
| W03 电弧线圈 | A | A | A |
| W04 震荡导弹 | A | A | A |
| W05 旋刃护卫 | B | A | A（RC3.2.6 动态候选 B） |
| W06 离子护盾 | B | A | A |
| W07 折跃棱镜 | A | A | A（RC3.2.11 分离折射碎片） |
| W08 引力锚 | A | A | A（RC3.2.13 动态候选 A） |
| W09 自动维修舱 | A | A | A（RC3.2.10 动态候选 B，RC3.2.11 舱体） |

保护基线为 RC3.2.13 A 固定 ZIP，SHA-256 `1792ada9e0c14bbdaa37c0c7090e4b9db929c935c3b75478121ddac956d779fc`。九种武器 54 张图标、各自战斗精灵、签收动作及对应 Lv1 预览一律保留。不得混入未选定的 W08 漩涡候选，不恢复 W07/W08 闪电式装饰线，不破坏 W09 绿色修复脉冲。

## 下一项：九种基础武器合法六槽混装综合审核

以选定的 RC3.2.13 A 实际固定包为准。沿用原六槽规则，不允许九件基础武器同时装备。建议复用已验证的两组合法六槽混装（W01–W03+W07–W09、W04–W06+W07–W09），必要时追加电弧、护盾、引力同场的压力组合。每组以真实运行画面验证全部武器在正常战斗比例、连续触发和密集敌潮中的特效辨识、遮挡、舰体与敌机可读性、UI 与实际武器对应；同时提供普通新档证据与隔离 QA 证据，注明各自边界。需要两组实际全画面截图和连续实机动图/视频，覆盖九件武器；若现有证据不足则补采，不重新制作已签收素材。先进行验证和记录，不修改玩法或已签收表现。严格按主创既定交互：只展示本综合审核项的画面，紧跟评级和可选意见及提交入口，不重复审核九件单武器。若发现问题仅登记具体冲突，待主创决定后处理。原生 Safari、实体手机、人工听感仍为 BLOCKED；继续原 Draft PR #6，不合并、不发布，不宣称发行验收完成。

本次签收记录只更新审核要求。两组综合实战视频、完整静帧及回归证据另见[合法六槽混装审核](../quality-rc333-mixed-review/README.md)。

## 固定包

| 候选 | ZIP | SHA-256 |
| --- | --- | --- |
| A | [压力波](packages/lostship-v070-rc3.2.13-a.zip) | `1792ada9e0c14bbdaa37c0c7090e4b9db929c935c3b75478121ddac956d779fc` |
| B | [漩涡](packages/lostship-v070-rc3.2.13-b.zip) | `e078919ddcf0976b29a079f440fb526f2453ccd627488daf61c60435bdaa24f9` |

W08 已签收 A 版向心压力波，九件基础武器独立美术均通过，合法六槽混装综合审核待完成。原生 Safari、实体手机及人工听感仍为 BLOCKED。继续使用 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc333-gravity
harness=design/star-salvage/v070/crazygames/quality-rc327-weapons/browser.cjs
python3 "$root/package.py" --verify
RC327_REPAIR_DAMAGE=2.6 node "$harness" "$old_url" "$a_url" "$b_url" "$evidence" capture
node "$harness" "$old_url" "$a_url" "$b_url" "$evidence" locked
node "$root/capture-native.cjs" "$old_url" "$a_url" "$b_url" "$evidence"
sh "$root/make_motion.sh" "$evidence"
sh "$root/make_motion.sh" "$evidence" native
node "$root/test-review.cjs" "$review_url" "$evidence/review-chrome.json"
node "$root/test-natural.cjs" "$a_url" "$b_url" "$evidence"
```

浏览器脚本需要 Playwright，媒体生成需要 Pillow、中文字体和 ffmpeg。解压固定包后通过 HTTP 启动。
