# 失物号 RC3.2.2 · 三项局部精修

[主创审核结论](../quality-rc321-combat-weapons/README.md#逐项签收--2026-12-04-1940-utc)记录于 `49755d6`，审核基准为固定 RC3.2.1。五项 A 锁定，本候选只处理三项 B。审核表未填写补充文字，以下为制作者对三项评级的具体落实。

[本地试玩](http://127.0.0.1:45994/) · [复审页](http://127.0.0.1:45995/review/index.html) · [固定 ZIP](packages/lostship-v070-rc3.2.2-bba.zip) · [SHA-256](packages/SHA256SUMS) · [构建身份](packages/identity.json)

## 主创复审 · 2026-12-04 21:27 UTC

| 审核项 | 修改与实机证据 | 主创复审 |
| --- | --- | --- |
| W03 电弧线圈实战造型 | 收窄紫色机匣，将铜绕组收进机匣，露出叉式电极中央缺口。新增固定于左侧舰壳的冷钢底座和短铜供能件，转动部件继续沿原枢轴运动。 [实机新旧与放电同条件对照](review/boards/01-w03-coil.png) | A · 锁定 |
| 三武器综合美术协调性 | 通过 W03 安装层和轮廓统一三武器组合，保持舰心及炮塔的阅读空间。普通新档和 38 敌机同屏均已运行。 [三武器实机](review/boards/02-combined.png) | B · 待局部精修 |
| UI 与实战一致性 | 18 张 B/B/A 定稿图逐字节保留。三件基础武器在图鉴详情增加可展开的实战预览。W03 起始武器卡和图鉴共用新一版实际 Lv1 攻击片段，W01/W02 继续使用已签收片段。 [实机选卡、HUD 与图鉴](review/boards/03-ui-parity.png) | A · 锁定 |

[原生 W03 与舰体固定件](art/native) · [透明图集与锚点](art/catalog.json) · [放电回归 GIF](review/motion/arc.gif) · [高清 MP4](review/motion/arc.mp4) · [浏览器原录屏](review/motion/arc-original.webm)

主创复审基准：`50d91e1b6f019a745501ed3638e6d6f21f8890bc`。本轮 A/B/A，补充意见均为空。结合 RC3.2.1 的五项 A，累计 **7/8 A、1/8 B、0 C/D**。

### 唯一未签收项：三武器综合美术协调性

以下为制作者建议，不是主创额外指定的修改要求：

- 保护 RC3.2.2 中已经签收的 W01–W03 独立战斗造型、各自动作、W03 线圈及安装结构、18 张定稿 UI 图标和图鉴预览。禁止以综合精修为由重新绘制或替换已签收素材。
- 仅在三武器同时装备时核对舰体、炮体、线圈、无人机、弹道与电弧的组合层级、遮挡、视觉重心与同屏阅读性；诊断实际问题，再做最小必要的表现层变更。不得为追求对称擅自增加部件、改变无人机轨迹、攻击位置、射向或数值。
- 建议在原固定包之外建立 RC3.2.3 综合候选；用同种子、同场景、同时间点、实际比例的动态画面与 RC3.2.2 直接对照。单件武器独立画面及已签收 UI 必须保持，回归保护动作、逻辑、存档、进化融合及性能。
- 交付一张综合实战对照板及可直接在对话内播放/显示的动态对照；同时展示正常游玩与隔离 QA 密集战斗，标明来源。只要求复审这一项 B，不重复审核七项 A。
- W04–W09 尚未启动，原约定为首批实战签收后继续。综合项通过后按 W04–W06、W07–W09 推进图标与实战联合制作；如需改为并行或把综合项延后，须由主创决定。

当前仅记录审核与建议，不代表 RC3.2.3 已制作或测试通过。

## 可执行回归

- **已签收项目保持。** 安装点、旋转轴、叉口起点与连锁端点的代码保持原样。主炮、无人机、尾焰与命中闪的运行图集逐字节相同。三种朝向、五个时间点的 724 条主炮、无人机、首次和后续电弧绘制命令与 RC3.2.1 一致。 六张单武器实机截图的战斗区域像素也一致。 [绘制命令](review/locked.json) · [像素对比](review/locked-pixels.json)
- **同种子与存档。** `game.js` 及存档模块与 RC3.2.1 原字节一致。三颗种子、21 组对照分别比较 RC3.1、RC3.2.1 和 RC3.2.2 的状态、弹道、实际命中和无人机位置。普通新档约 25 秒通过选卡取得三件武器，再返航完成结算。 [逐事件回归](review/parity.json) · [普通新档](review/natural.json)
- **界面与预览。** Chrome 五档视口回归含真实选卡、图鉴、HUD、旧档、有限刷新和返航。Edge 与 WebKit 补测 821×462 和预览。Chrome 还在桌面和 390×844 触控模拟验证新增的图鉴可展开预览、未发现融合保密和 W03 起始预览。 [Chrome](review/browser-chrome.json) · [Edge](review/browser-edge.json) · [WebKit](review/browser-webkit.json) · [图鉴及预览 Chrome](review/archive-chrome.json) · [Edge](review/archive-edge.json) · [WebKit](review/archive-webkit.json)
- **性能。** 同一个 Chrome 宿主，以 RC3.2.1／RC3.2.2／RC3.2.2／RC3.2.1 顺序在每轮 38 敌机下测试。 [性能摘要](PERFORMANCE.md) · [原始采样](review/perf.json)
- **设备与素材边界。** 手机为触控模拟，实体手机及原生 Safari 未验收。放电动图与同场对照采用真实运行包的隔离 QA 布置，录像采集画面，未采集音轨。

## 复现入口

```sh
root=design/star-salvage/v070/crazygames/quality-rc322-combat-polish
python3 "$root/draw_coil.py"
python3 "$root/package.py" --verify
node "$root/locked-visuals.cjs" RC321_UNZIPPED RC322_UNZIPPED
node "$root/review-browser.cjs" RC322_URL OUTPUT
```

沿用 [RC3.2.1 浏览器脚本](../quality-rc321-combat-weapons/combat-browser.cjs) 的 `capture`、`parity`、`natural` 和 `perf`。复审时传入 RC3.1、RC3.2.1 与 RC3.2.2 地址。脚本沿用早期输出键 `rc32` 和 `rc321`，本轮数据中分别指 RC3.2.1 和 RC3.2.2。图板使用 `make_boards.py COMBAT_OUTPUT ARCHIVE_OUTPUT` 生成。W03 片段记录于相同实战渲染的临时工作包，替换预览后又在最终固定包回归播放。

RC3.2.1 固定包与五项 A 的审核记录保留。W04–W09 待唯一未签收的综合协调项通过后启动。
