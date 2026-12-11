# 失物号 · TapTap 竖屏 UI 实机交接

[下载完整交接 ZIP](runtime-ui-reference.zip) · [版本、素材与源码路径索引](resources.json)

ZIP 内有 27 张原始截图、三份采集记录、固定包中的原样素材和只读代码快照。可以把 ZIP 连同此页交给 ChatGPT。截图均来自各自固定游戏包，在同一 Chrome 手机模拟环境使用 390×844 CSS 视口、DPR 1 和相同的模拟安全区（上 47、右 8、下 34、左 8 像素）直接保存为 390×844 PNG。结算和纪录用真实普通标准新档，领取首次升级后主动返航；各局按原规则随机发牌。选卡为默认滚动位置，第三张卡继续向下滚动可见。图鉴查看「基础武装」，详情为「脉冲主炮」。手机客户端显示仍以真机为准。

## 三版身份

| 用途 | 运行版本 | TapTap 开发版 | 固定包来源提交 | 固定包 SHA-256 |
| --- | --- | --- | --- | --- |
| 旧竖屏首页，按钮与主舰分区 | `0.7.0-rc3.6.2-taptap.2` | 772031 | `78a6de04a25670084b43a54ab4af7d56daffa495` | `5e42c8dda5a0d90f075414776658dc80bfd4cad27f68d74d1ab93736796f3cdb` |
| 一体场景首页 | `0.7.0-rc3.6.2-taptap.3` | 772080 | `f82cd86b0545e81fabf5c6e6fc0a6b7629b8bc70` | `56fae848d34e7ec0114bd6ba0881e595de3d6ec810e87e9400ccf59b9896e2c9` |
| 当前低机位主舰首页 | `0.7.0-rc3.6.2-taptap.4` | 772107 | `b085cb5424822a784f38928e45fcb79d688cc185` | `954f7fd13cd82de45a792d5e256c3a7e5029cde4a6a052ed1a4951d63f4d7d73` |

固定包来自独立 TapTap 开发工作树。三版从 RC3.6.2 无 SDK 母包 `50b4c7d22c9f98ab17312c7c72e8a56ab7ec2056` 构建；TapTap 打包提交与 `SurvivorBuild.commit` 中保留的上游标识分别列于索引。三版的战斗代码 `src/game.js`、像素 UI 逻辑 `src/rc3-ui.js` 以及旋转处理 `src/taptap-mobile.js` 字节一致。`.2 → .3` 的游戏内文件差异为首页标记、版本清单、移动样式和新首页图层；`.3 → .4` 为首页标记、版本清单、首页裁切样式及替换后的插画。

## 实机对照

每张图链接到完整 390×844 PNG。

| 界面 | .2 旧竖屏 | .3 一体场景 | .4 当前 |
| --- | --- | --- | --- |
| 首页 | [![.2 首页](screens/taptap-2/01-home.png)](screens/taptap-2/01-home.png) | [![.3 首页](screens/taptap-3/01-home.png)](screens/taptap-3/01-home.png) | [![.4 首页](screens/taptap-4/01-home.png)](screens/taptap-4/01-home.png) |
| 战斗 HUD | [![.2 战斗 HUD](screens/taptap-2/02-hud.png)](screens/taptap-2/02-hud.png) | [![.3 战斗 HUD](screens/taptap-3/02-hud.png)](screens/taptap-3/02-hud.png) | [![.4 战斗 HUD](screens/taptap-4/02-hud.png)](screens/taptap-4/02-hud.png) |
| 升级选卡 | [![.2 升级选卡](screens/taptap-2/03-upgrade.png)](screens/taptap-2/03-upgrade.png) | [![.3 升级选卡](screens/taptap-3/03-upgrade.png)](screens/taptap-3/03-upgrade.png) | [![.4 升级选卡](screens/taptap-4/03-upgrade.png)](screens/taptap-4/03-upgrade.png) |
| 暂停 | [![.2 暂停](screens/taptap-2/04-pause.png)](screens/taptap-2/04-pause.png) | [![.3 暂停](screens/taptap-3/04-pause.png)](screens/taptap-3/04-pause.png) | [![.4 暂停](screens/taptap-4/04-pause.png)](screens/taptap-4/04-pause.png) |
| 整备 | [![.2 整备](screens/taptap-2/05-refit.png)](screens/taptap-2/05-refit.png) | [![.3 整备](screens/taptap-3/05-refit.png)](screens/taptap-3/05-refit.png) | [![.4 整备](screens/taptap-4/05-refit.png)](screens/taptap-4/05-refit.png) |
| 图鉴 | [![.2 图鉴](screens/taptap-2/06-archive.png)](screens/taptap-2/06-archive.png) | [![.3 图鉴](screens/taptap-3/06-archive.png)](screens/taptap-3/06-archive.png) | [![.4 图鉴](screens/taptap-4/06-archive.png)](screens/taptap-4/06-archive.png) |
| 装备详情 | [![.2 装备详情](screens/taptap-2/07-equipment-detail.png)](screens/taptap-2/07-equipment-detail.png) | [![.3 装备详情](screens/taptap-3/07-equipment-detail.png)](screens/taptap-3/07-equipment-detail.png) | [![.4 装备详情](screens/taptap-4/07-equipment-detail.png)](screens/taptap-4/07-equipment-detail.png) |
| 结算 | [![.2 结算](screens/taptap-2/08-results.png)](screens/taptap-2/08-results.png) | [![.3 结算](screens/taptap-3/08-results.png)](screens/taptap-3/08-results.png) | [![.4 结算](screens/taptap-4/08-results.png)](screens/taptap-4/08-results.png) |
| 航行纪录 | [![.2 航行纪录](screens/taptap-2/09-records.png)](screens/taptap-2/09-records.png) | [![.3 航行纪录](screens/taptap-3/09-records.png)](screens/taptap-3/09-records.png) | [![.4 航行纪录](screens/taptap-4/09-records.png)](screens/taptap-4/09-records.png) |

[.2 采集记录](screens/taptap-2/capture.json) · [.3 采集记录](screens/taptap-3/capture.json) · [.4 采集记录](screens/taptap-4/capture.json)

## 原始运行资源

ZIP 按游戏原相对路径保存原文件。对单版取 `shared/` 加对应的 `taptap-2/`、`taptap-3/` 或 `taptap-4/`。同路径同字节的资源共用一份。索引 `versions.*.exportedFiles` 给出每版实际 ZIP 路径及 SHA-256；`screens/*/capture.json` 记录该次可见 DOM/CSS 图片与 Canvas 直接绘制的文件。Canvas 注册清单也包含本次短局未遇到的星域、敌机和特效。这个交接包用于查阅版式和素材，音轨及自测入口另见原固定游戏。

| 类别 | 游戏内实际路径或生成方式 | 核对位置 |
| --- | --- | --- |
| 旧竖屏首页 | `assets/a01/hangar@2x.png` 与 `assets/rc361/r2_scene_deep_far@2x.webp` | `.2` 的 `index.html#start`、`src/taptap-mobile.css`、`src/locale.css`、`src/rc360.css` |
| 两版一体化首页 | `.3` 用 `assets/taptap/launch-scene.webp`，`.4` 用 `assets/taptap/launch-depth.webp` | 各版 `index.html#start` 的 `.tap-launch-scene` 和 `src/taptap-home.css`；按钮、控制区背景及分隔线也在此 CSS 绘制 |
| 战斗主舰与整备舰图 | `assets/a01/v03-hull@2x.png`、`assets/a01/v03-core@2x.png`、`assets/round2-combat/r2_hull_armor@2x.png`、`assets/round2-combat/r2_exhaust@2x.png`；整备使用 `assets/a01/hangar@2x.png` | `src/art-catalog.js`、`src/art.js`、`src/game.js`、`index.html#dock` |
| 战斗背景 | `assets/rc361/r2_scene_*@2x.{webp,png}`，五个星域共 15 张远景／中景／装饰图层 | `src/art-catalog.js` 最终映射、`src/game.js` 的 `drawWorldTile` 及其调用 |
| 21 件武器图标 | `assets/rc32/<id>-{24,32,64,96,128}.png`，尺寸由界面选择 | `index.html` 的 `SurvivorBuild.iconScope`、`src/rc3-ui.js` 的 `icon`、`rc32CardGrid` 与 HUD 观察器 |
| 配件、奖励及无尽强化图标 | `assets/rc360/ui-<id>-{32,64}.png` 与 `assets/rc3/<id>-{32,64}.png` | `src/rc3-icons.js`、`src/rc3-ui.js`、`SurvivorBuild.refittedIcons` |
| UI 字体 | `assets/rc3/fonts/fusion-pixel-12px-proportional-zh_hans.otf.woff2` 和 `fusion-pixel-12px-monospaced-latin.otf.woff2`；许可证随原目录保留 | `src/rc3-skin.css` 的 `@font-face`，常规正文仍可回落到系统字体 |
| 按钮、面板、隐藏槽与高级边框 | `assets/rc3/a-button.png`、`a-plate.png`、`a-unknown.png`、`a-elite.png` | `src/rc3-skin.css` 的 `--button`、`--plate`、`--socket`、`--elite`，其他底色及状态由 CSS 绘制 |

## 界面代码入口

索引 `versions.*.screens` 提供每版实际 HTML 行号、样式及渲染入口。共享文件位于 ZIP 的 `shared/src/`，首页与移动端的不同样式随各版归档。

| 界面 | HTML | 逻辑入口 |
| --- | --- | --- |
| 首页 | `index.html#start` | `src/game.js` 的 `showStart`、`renderDifficulty` |
| 战斗 HUD | `index.html#hud` | `src/game.js` 的 `updateHud`、`r5Hud` |
| 升级选卡 | `index.html#upgrade` | `src/game.js` 的 `renderUpgrades`、`src/rc3-ui.js` 的配方和图标渲染 |
| 暂停 | `index.html#pause` | `src/game.js` 与 `src/rc3-ui.js` 的 `pause` |
| 整备 | `index.html#dock` | `src/game.js` 的 `showDock` |
| 图鉴 | `index.html#r3Archive` | `src/game.js` 的 `showArchive`、`src/rc3-ui.js` 的 `archive` |
| 装备详情 | `index.html#rc31ArchiveDetail` | `src/rc3-ui.js` 的 `archiveDetail` |
| 结算 | `index.html#results` | `src/game.js` 的 `showResults` |
| 航行纪录 | `index.html#r5BoardScreen` | `src/game.js` 的 `r5ShowBoard` |
