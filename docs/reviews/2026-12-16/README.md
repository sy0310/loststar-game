# 失物号 · 上传前审核（TapTap R5.7 中英文 + CrazyGames RC3.6.6）

2026-12-16 · 审核对象：PR #7 分支 `claude/project-thread-wyq87r`，提交 `7cbf03a`（12-16 01:32 UTC）。四个包的 SHA-256 与仓库里的 SHA256SUMS 一致。

| 平台 | 包 | 大小 / 文件数 |
| --- | --- | --- |
| TapTap 中文（竖屏 H5） | lostship-taptap-r5.7-motion-cn.zip | ZIP 16.7 MB，解压 17.6 MB / 537 个文件 |
| TapTap 国际（英文竖屏 H5） | lostship-taptap-r5.7-motion-en.zip | 同上 |
| CrazyGames（横屏） | lostship-v070-rc3.6.6-sdk.zip（另有无 SDK 版） | ZIP 16.1 MB，解压 16.9 MB / 496 个文件 |

## 结论

- **TapTap 中文：包本身可以上传。** 没发现必须改的代码问题。能不能“正式上线”取决于两件平台手续（见下），和包无关。
- **TapTap 国际（英文）：先改英文文案再上传。** 功能和中文版一致，但卡牌说明里“逗号后大写”等问题还在，是国际玩家第一眼看到的东西。
- **CrazyGames：先改英文文案再提交，小窗口升级卡建议一起改。** 技术要求都满足。上一版是以“整体质量不足”被拒的，英文句式正好落在审核员会看的地方。

> 更正（12-16 03:10 UTC）：第一版审核说小窗口下升级卡“不能滚动”，这是错的。升级卡外面有一层 `.rc31-scroll`（`overflow: auto`），在 821×462 下用鼠标滚轮能往下滚 94px，滚完能看到完整卡片（[滚动后截图](cg-821x462-levelup-after-wheel.png)）。问题变成“第一眼看不到卡片下半部分，也没有明显的滚动提示”，所以从必改降为强烈建议改。

## 给智能体的修改清单

下面每一项写明了改哪里、怎么改、怎么验证。路径分两种：

- **包内路径**，如 `src/international-i18n.js`：解压后的游戏包里的文件。这些文件不在仓库里单独存放，而是由每一轮的 `package.py` 从上一轮 ZIP 读出、打补丁、再写成新 ZIP。
- **仓库路径**，如 `design/star-salvage/v070/crazygames/quality-rc366-motion/package.py`。

建议做法：仿照 `quality-rc366-motion/package.py`（CrazyGames）和 `taptap-portrait-review/portrait-r5/r57-motion/package.py`（TapTap）各新建一轮（例如 RC3.6.7 和 R5.8），以 RC3.6.6 / R5.7 的 ZIP 为父包，用 `swap()` 打下面的补丁，并更新该轮 `CHANGED` 列表、manifest 版本号和 `SHA256SUMS`。不要直接改已有的 ZIP。

### 必改 1：英文“逗号后大写”（CrazyGames 两个包 + TapTap 英文包）

- **位置**：包内 `src/international-i18n.js`，`translate` 结尾那串 `.replace(/，/g, ", ")…`（CrazyGames 包第 59 行附近，TapTap 包第 64 行附近；三个包的这个文件内容不完全一样，按字符串定位，不要按行号）。
- **原因**：中文短句按词组逐段翻译再拼接，每段译文都以大写开头，于是“，”换成“, ”后出现 “Block damage, Shield recharges automatically”。
- **改法**：在整串 replace 的最后再接一个：

  ```js
  .replace(/, ([A-Z])([a-z]+)(?= [a-z])/g, (m, a, b) => ", " + a.toLowerCase() + b)
  ```

  只在逗号后面是“大写单词 + 空格 + 小写单词”时才改成小写，所以 “Combine with Arc Coil, Refraction Core” 这类专有名词不受影响。我在本机用下面的句子试过，结果正确：
  - Block damage, shield recharges automatically
  - Drones lock on faster, increase damage
  - Increase piercing, increase weapon damage
  - Fire straight at the target area, explode in an area on impact
  - Briefly pull enemies together, crushing pulse
  - Orbiting slash, protect nearby space
  - Chain lightning, clear groups of enemies
- **验证**：英文模式进入升级页，截图 1280×720（CrazyGames）和 360×640（TapTap 英文）；在页面里执行 `document.body.innerText.match(/, [A-Z][a-z]+ [a-z]/g)`，结果应为 `null`（专有名词开头的除外，逐条看）。

### 必改 2：几处单独的英文文案

都在包内 `src/english.js`（一个大 JSON 对象 `window.SurvivorEnglish`）或 `src/game.js` / `src/rc3-ui.js` 的双语调用里：

| 位置（按字符串搜） | 现在 | 建议改成 |
| --- | --- | --- |
| `english.js` 键 `"结算上局"` | Collect last run | Bank last run |
| 首页续关下方按钮整句 | Collect last run, Start 15 minutes | Bank last run · Start a new run（必改 1 的正则不会处理这句，因为后面是数字） |
| `english.js` 值 `"Hull restored per second"`，配合 `game.js` 里 `repair+" hull/sec"` | 卡片上同时出现 “0.30 hull/sec” 和 “Hull restored per second 0.299 Hull” | 只保留一行，例如 “Repairs 0.30 hull/sec”，数字统一保留两位小数 |
| `rc3-ui.js` 里 `bilingual("标准航行","Standard voyage")+" · "+mode.label` | Standard voyage · Standard | 模式是标准时只显示 “Standard voyage”，或把模式名改成 “Normal” |
| `english.js` 键 `"零件"` 及暂停页、首页相关句子 | HUD 写 PARTS，暂停页写 Scrap，首页写 “Recover scrap… Bank 100% of collected parts” | 统一成一个词（建议 Parts） |

- **验证**：英文模式依次截首页（有存档时）、升级页（出现 Repair Bay 时）、暂停页，逐项看文字。

### 强烈建议 3：CrazyGames 小窗口升级卡第一屏不完整

- **现象**：821×462、800×450 下，升级卡下半部分（等级进度、Lv 角标、按键编号 1/2/3）在第一屏看不到。卡片可以用滚轮滚出来，按 1/2/3 也能直接选，但没有明显的滚动提示。截图：[821×462 首屏](cg-821x462-levelup-clipped.png) · [滚动后](cg-821x462-levelup-after-wheel.png) · [800×450](cg-800x450-levelup-clipped.png) · [1080×607 正常](cg-1080x607-levelup-ok.png)
- **测量**（821×462，英文）：`#upgrade` 高 446px、`overflow: hidden`；内层 `.rc31-scroll` 可视高 244px、内容高 338px；每张卡 `.skill` 高约 323px，其中顶部插图 `.ico` 高 80px。
- **改法（二选一）**：
  - 矮屏时压缩卡片：加一条 `@media (max-height: 520px)`，把 `#upgradeList .skill .ico` 高度压到 40–48px 左右，并收紧卡片内边距和行距，让三张卡在 244px 内完整显示。新规则放在本轮新 CSS 里（仿照 RC3.6.6 的 `recovery.css`，用 `link_last` 接在最后一个样式表后面），选择器要不低于 `body.rc31.rc3-ui.cg-full-art.cg-round2-ui #upgradeList .skill` 的优先级。
  - 或保留滚动，但给 `.rc31-scroll` 底部加渐隐遮罩或“向下滚动”提示，滚到底时隐藏。
- **验证**：在 800×450、821×462、1080×607、1280×720 四个尺寸下进升级页，检查 `document.querySelector('#upgrade .rc31-scroll')` 的 `scrollHeight <= clientHeight`（第一种改法），并截图确认卡片底部的 Lv 角标和按键编号可见。仓库的 `tests/shots.cjs` 可以复用。

### 回归

改完后重跑 RC3.6.6 目录 README 里的复核命令（`package.py --check`、`tests/verify.cjs cg/sdk`、`tests/shots.cjs`），以及 R5.7 目录对应的竖屏测试，确认续关、难度选择、SDK 事件没有被影响。

## 上传前要确认的平台手续（不是代码问题）

据 TapTap 小游戏文档（[审核规范](https://developer.taptap.cn/minigameapidoc/tap-operation/operation-standards/review-standards/)、[创建小游戏](https://developer.taptap.cn/minigameapidoc/quick-start/guide/creation-improvement/)、[H5 适配](https://developer.taptap.cn/minigameapidoc/dev/engine/h5-adaptation/)）：

- **前置备案**：没有内购就不需要版号，但中国大陆的小游戏在正式上架前要完成“小游戏前置备案”。“敬请期待 / 预约”状态不需要包体和资质。
- **TapTap 登录**：包体上传说明写着“请确保上传包体内已正确接入 TapTap 登录”。现在的两个 TapTap 包没有调用 `tap.login`（构建信息里是 `sdk: none`），存档只在本机。H5 适配页把登录列为可用能力，没写成硬性要求。建议上传前问一下 TapTap 或在开发版自测时确认，不接是否会被打回。
- **防沉迷 / 实名**：只以小游戏形式发布时由平台负责，开发者不用接。
- **隐私**：游戏不收集用户数据，只在本机存档，不需要隐私授权弹窗。
- **包体大小**：审核规范写 20 MB 以下，创建指南写首包不超过 60 MB；两个包 ZIP 16.7 MB，都满足。

## 可以以后再改

- **CrazyGames 手机端**：手机横屏（844×390）下首页标题和“LOSTSHIP”标志重叠、底部按钮和“First voyage”叠在一起，升级卡只露出名字，看不到说明。
  截图：[首页](cg-phone-844x390-home-overlap.png) · [升级](cg-phone-844x390-levelup.png)
  手机端在 CrazyGames 是可选的，首发可以只勾桌面端；如果要勾手机端，这条就变成必改。另外 CrazyGames 要求用平台的 system info 判断设备，现在是按窗口尺寸判断。
- **CrazyGames 语言**：要求优先用 SDK 给的用户语言、没有时用英文。现在 SDK 版默认英文（满足兜底），没有读 SDK 语言，中文用户要自己点“中文”。
- **TapTap 右上角胶囊**：竖屏暂停键在右上角，TapTap 的 H5 说明提醒不要被宿主右上角胶囊菜单挡住。代码里有安全区处理，但没有避让胶囊，需要真机确认。
- **武装图鉴**：新玩家打开图鉴默认停在“进化”页，八格全是“?”。默认停在“武装”页会更友好。

## 之前问题的回归检查

| 之前的问题 | 现在 |
| --- | --- |
| 难度说明露出内部代号 | 已修，文字是玩家能看懂的话 |
| 屏幕显示 rc 版本号 | 已修，显示 v0.7.0 |
| 263 项素材全部解码才能开局（慢网 20 秒） | 已改善。1.6 Mbps、150 ms 延迟下实测：CrazyGames 包 12.3 秒进战斗（下载 1.43 MB），TapTap 中文包 15.1 秒（1.94 MB）。CrazyGames 要求 20 秒内 |
| AZERTY 不能用 ZQSD | 已修，按键位判断 |
| 战场偏暗、HUD 字小 | 看截图已改善 |
| 武器图标闪空、航行记录显示规则代号、图鉴“0 / 12” | 已修 |
| 合法五次折射存档读不出（本轮修复） | 已修。仓库的 verify.cjs 在我这里复跑，独立版和 SDK 版都通过：5 次能续关，6 次被拒且原档保留，关闭提示和返回正常，困难模式新局正常，SDK 加载失败时仍能开局 |
| 英文逗号后大写 | **未修**（见必改 1） |

## CrazyGames 技术要求对照

据 [Technical requirements](https://docs.crazygames.com/requirements/technical/)、[Gameplay requirements](https://docs.crazygames.com/requirements/gameplay/)、[Quality guidelines](https://docs.crazygames.com/requirements/quality/)、[Requirements intro](https://docs.crazygames.com/requirements/intro/)：

| 要求 | 结果 |
| --- | --- |
| 总大小 ≤ 250 MB（无 SDK ≤ 50 MB）、文件 ≤ 1,500 个 | 16.9 MB、496 个，通过 |
| 首次下载 ≤ 50 MB，手机首页 ≤ 20 MB | 通过 |
| 20 秒内进入游戏 | 慢网 12.3 秒，通过 |
| 相对路径 | 通过 |
| Basic Launch 的 SDK | 可选。SDK 版在进入游戏时发 gameplayStart，升级 / 暂停时发 gameplayStop，接了静音设置；SDK 下载被挡时游戏照常开局 |
| 不能有自带全屏按钮 | 没有，通过 |
| 不能外链 / 导流 | 包里没有任何外部链接，通过 |
| `body` 加 `user-select: none` | 有，通过 |
| 英文本地化 | 有。我扫了首页、整备、图鉴、航行记录、升级、战斗、暂停，英文模式下没有漏翻的中文；质量问题见必改 1、2 |
| 键位适配 AZERTY、避开 Esc | 通过（暂停用 P） |
| 小窗口可读 | 821×462、800×450 升级卡第一屏不完整（可滚动），见强烈建议 3 |
| 广告 | Basic Launch 不允许，包里没有，通过 |

建议提交 **SDK 版**：它多了开始 / 停止事件和静音设置，Basic Launch 用不用都行，但对之后申请 Full Launch 有用。

## 我实际做了什么

- 在本机浏览器（Chromium 无界面模式）里分别玩了四个包各约 1 分钟：1280×720 和 800×450 键盘、844×390 手机横屏触控、390×844 和 360×640 竖屏触控。每局都走了开局 → 多次升级 → 暂停 → 恢复 → 刷新页面 → 续关，全部正常，没有页面错误。
- 另测了 667×375、821×462、1080×607、1920×1080 的首页和升级页。
- 慢网冷启动计时、英文漏翻扫描、仓库自带的 verify.cjs 续关测试。
- 读了 CrazyGames 和 TapTap 小游戏的官方文档（链接见上）。

## 没能验证的

- **真机**：iPhone Safari、安卓、TapTap App 内、CrazyGames App 内的触控手感、横竖屏切换、刘海和胶囊遮挡都没测。
- **CrazyGames 真 SDK**：本环境访问不了 sdk.crazygames.com，SDK 事件是用模拟对象验证的。
- **Safari / WebKit、Firefox**：没有可用的浏览器。
- **帧率和 4 GB 低配**：本环境是软件渲染，帧率不代表真机。
- **完整 15 分钟自然长局**：我每包只玩了约 1 分钟；5:00 首领和 15:00 结束是用仓库脚本快进看的。
- **声音**：没有听。
- **TapTap 国际站（taptap.io）**的上架要求：没找到公开文档，没核实。
- **商店素材**（封面、截图、简介）：不在这个包里，没审。

审核期间没有改游戏代码、没有开 PR、没有改用户的分支、没有上传到任何平台。本文件按用户要求推送到仓库的单独分支，供修改用。
