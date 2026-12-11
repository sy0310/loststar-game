# RC3.4.1 · FU01 雷暴蜂群

进化综合审核已评 A。本件用 `3f30ea3` 的 RC3.3.18 A 签收固定包构建两套可玩候选。母版为 EV02 猎手蜂群的稳定编队与 EV03 星链雷网的电容式机械结构。父包 SHA-256 为 `12488295912c5256040701c69154735db146df1fa02c16d00050773c9f6e887d`。

[审核表](http://127.0.0.1:46315/review/index.html) · [A 试玩](http://127.0.0.1:46314/) · [B 试玩](http://127.0.0.1:46316/) · [原融合试玩](http://127.0.0.1:46317/) · [固定 ZIP 与 SHA-256](packages/SHA256SUMS)

## 两套美术

| 方向 | 机体与 UI | 实际攻击 |
| --- | --- | --- |
| A 雷霆护航阵 | 宽肩翼甲、外置铜线圈、青蓝绝缘端 | 独立短炮塔、单芯青蓝弹，实际弹着后为较清楚的青蓝短折边 |
| B 聚雷猎机 | 分叉机首、错层翼甲、紧凑铜质电容 | 双叉炮塔、分层紫金弹及较锐利的紫金折边反馈 |

机身按玩家航向缓动，六个实际公转节点保持原位置。炮塔保留最近一次实际发射方向。弹丸使用真实坐标，接触特效只在伤害确认位置显示，链条的端点来自实际链路。原先围绕主舰的连续节点连线换为舰旁两枚小型中继标记；中继标记属于视觉。对比原版，密集场景里各条实际电链依然可能交叠，选用两套不同的折边和亮度，审核重点为多段齐射下的弹着与跳链可读性。

[五款图标](review/media/fu01-icons.png) · [A 透明图标](art/a/thunderhive-128.png) · [B 透明图标](art/b/thunderhive-128.png) · [源图及提示](art/source/README.md) · [原生精灵脚本](draw_art.py)

## 同场实机与机制

[静帧](review/media/fu01.png) · [11 秒 GIF](review/media/fu01.gif) · [全尺寸 GIF](review/media/fu01-full.gif) · [密集敌群 GIF](review/media/fu01-dense.gif) · [辅助 MP4](review/media/fu01.mp4) · [A 实际选卡](review/media/a-card.png) · [B 实际选卡](review/media/b-card.png)

通过游戏实际 Boss 奖励依次取得猎手蜂群和星链雷网，再经原融合选卡。缺任一进化时验证不可取得，融合后两件旧进化及其武器槽由一个融合槽替换，配件仍在。这组隔离夹具布置满阶前置和敌位，首先录制无目标巡航，继之用相同方向输入和目标。完整画布按 24 fps 原速捕获，GIF 与 MP4 静音。HUD 另附实况截帧。[原版 HUD](review/media/old-viewport.png) · [A HUD](review/media/a-viewport.png) · [B HUD](review/media/b-viewport.png)

- **六机齐射。** 当前规则下六机环绕半径 56 世界单位，弹速 345。11 秒普通样片三版均为 29 轮、174 枚弹，首次实际轮间隔约 0.333 秒。实际记录 172 次弹着起链，688 次跳转。密集场景三版各 696 段。
- **弹着后的链。** 正常满阶匹配场景首发原始伤害 78.3。链条每跳原始伤害 28，最多四个后续目标，每跳阈值 275。起点为受击敌机中心，当前命中链自身不增加停敌。单独实测 388 秒的原有后期拦截分支，成功截断一枚来弹，且对近身敌人触发已有 0.27 秒短停规则。[普通事件](review/tests/fu01-film-chrome.json) · [密集事件](review/tests/fu01-dense-chrome.json) · [后期拦截](review/tests/fu01-intercept-chrome.json)

| 配置 | 实际节点 | 首发原始伤害 | 连锁 |
| --- | ---: | ---: | --- |
| 护航无人机 Lv1 / Lv3 / Lv5 | 1 / 3 / 3 | 30 / 46.8 / 54 | — |
| 电弧 Lv1 / Lv3 / Lv5 | — | 31 / 43.6 / 49 | 舰载直接跳链，样本最大 1 / 3 / 3 |
| 猎手蜂群与满阶锁定芯片 | 4 | 62.64 | — |
| 星链雷网与满阶超导电容 | — | 55.68 | 舰载 4 跳，距离 376，标称短停 0.18 秒 |
| 雷暴蜂群 | 6 | 78.3 | 弹着后 4 段，原始值 28/段 |
| 无尽输出校准 1 | 6 | 首次实测扣血 82.215 | 首段实测 29.4 |
| 无尽雷暴蜂群专属校准 1 | 6 | 首次实测扣血 84.1725 | 首段实测 30.1 |

无尽强化通过原继续入口和实际合法卡点击验证，夹具前置用于验证效果和可选性。普通新档从默认主炮进入，路线助手只通过键位和合法选卡操作，原生步进加速游戏时钟。四个种子中 413 于 08:43、1173 于 14:45、2927 于 21:08 获得雷暴蜂群。601 在 15:09 获得第二进化，约 15:42 结算时仍未融合。样本用于复证合法路径。[成长明细](review/tests/fu01-growth-chrome.json) · [四个普通新档](review/tests/fresh-routes.json)

## 回归

- 固定包保留 102 张此前签收源图，已签收精灵和预览逐字节一致。引擎补丁仅含 FU01 表现入口，可反向恢复父包字节。同种子的实际战斗、装备、冷却、伤害和双 RNG 一致。配对对照也覆盖基础无人机、EV02、EV03、保护组合及另外三件融合的原分支。相应保护场景软件光栅逐像素一致。[固定包身份](packages/identity.json) · [像素保护](review/tests/protected-pixels.json) · [玩法探针](review/tests/fu01-probe-chrome.json) · [21 组通用同种子](review/tests/parity-chrome.json)
- 核对 821×462、907×510、1280×720、1920×1080 和 390×844 触屏模拟的实际图标，以及桌面 Playwright WebKit。图鉴预览来自各自最终固定包。旧档保持待选卡和有限刷新，普通新档实时运行 68.85 秒后完成结算。[Chrome](review/tests/fu01-ui-chrome.json) · [WebKit](review/tests/fu01-ui-webkit.json) · [旧档](review/tests/base-ui-and-old-save.json) · [实时普通新档](review/tests/natural-chrome-a.json)
- Chrome 38 敌压力场景按原版、A、B、原版四段分别运行约 5.5 秒，帧间隔 p95 为 16.8 / 16.8 / 16.8 / 16.7 ms。超过 50、100、250 ms 的帧数均为 0。[帧时序](review/tests/fu01-perf-chrome.json) · [透明资源](review/tests/art-alpha.json) · [审核表交互](review/tests/review-chrome.json)。原生 Edge 当前缺少可执行文件，原生 Safari 远程自动化权限受阻，实体手机和人工听感待验。[Safari 探针](review/tests/safari-status.json)

## 本件审核

请选择 **A 雷霆护航阵**或 **B 聚雷猎机**，再分别评 **UI 图标、实战造型、攻击与连锁动态** A/B/C/D。A 可签收，B 局部精修，C 重做，D 换方向。[填写或导出审核意见](http://127.0.0.1:46315/review/index.html)
