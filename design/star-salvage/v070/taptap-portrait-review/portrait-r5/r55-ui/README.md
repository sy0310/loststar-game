# Lostship TapTap 竖屏 R5.5 ui · 中文版和国际英文版

这一版在 R5.4 resume 的中英文包上，加上和 CrazyGames RC3.6.5 相同的界面样式表 `src/rc365-ui.css`，放在 R5.3 的 `r53-portrait.css` 之后加载。脚本、武器美术、数值、平衡、存档格式和所有素材都和 R5.4 逐字节一致。构建脚本断言难度表没变，并断言只有 3 个文件变化：

- index.html（版本号，加一行样式表链接）
- round5-manifest.json
- src/rc365-ui.css（新文件）

样式表在 `../../../crazygames/quality-rc365-ui/rc365-ui.css`。设计原则和写法见那边的 [README](../../../crazygames/quality-rc365-ui/README.md)。

## 各界面改了什么（竖屏）

| 界面 | 改动 |
| --- | --- |
| 字体 | 像素字体只用 12、24、36、48px，在手机 2x、3x 屏上不再发虚（R5.4 用的是 13、18、23.4、28.47、43.68px） |
| 首页 | 标题下加和横屏一样的琥珀短线。「开始一局」和「继续上次」改为有顶部高光、下沿按压感和柔光的琥珀按钮，带扫光。矮屏（高度不超过 700px）标题 36px |
| 升级三选一 | 标题 36px；武装名 24px；类型标签按颜色区分主动武装和支援配件；说明 14px。360×640 下三张卡完整可见 |
| 战术暂停 | 「继续战斗」同样的琥珀按钮；数据标签 12px 像素字 |
| 结算 | 标题 36px；四个数据 24px；「再挑战一次」同样的琥珀按钮。「更多」里的「工程与起始武装」单独一行，不再折成两三行 |
| 胜利标题 | 中文不再从「安全」中间断开（R5.4：「突破封锁 · 安」/「全返航」）。英文降到 24px：R5.4 的 "Blockade broken · Safely returned" 折成三行并压到飞船图上，现在是两行，不压图 |
| 15 分钟突破封锁 | 标题 36px（英文 24px）；「继续挑战无尽星海」同样的琥珀按钮 |
| 航行纪录 | 没有记录时显示空状态卡片，说明完成一局后会记录什么 |
| 图鉴、整备、涂装等工具页 | 标题统一 24px；涂装页「主页」同样的琥珀按钮 |
| 存档状态 | 12px 像素字，前面加状态灯 |
| 动效 | 面板淡入、选卡依次入场。系统「减少动态效果」或游戏内开关打开时停止 |

## 构建和检查

```
python3 package.py cn packages/lostship-taptap-r5.5-ui-cn.zip --check
python3 package.py en packages/lostship-taptap-r5.5-ui-en.zip --check
node ../../../crazygames/quality-rc364-resume/tests/art_test.cjs <解包目录>/lostship-star-surge
node ../../../crazygames/quality-rc364-resume/tests/resume_test.cjs <解包目录>/lostship-star-surge
node ../../../crazygames/quality-rc363-polish/tests/art_test.cjs <解包目录>/lostship-star-surge
node ../../../crazygames/quality-rc363-polish/tests/ui_test.cjs <解包目录>/lostship-star-surge
```

- 中英文包都能逐字节重建，各比 R5.4 大约 7.8 KB。
- 上面 4 个测试中英文包都通过。
- `keys_test` 不适用竖屏包。它测的是横屏键盘移动函数，竖屏包的 game.js 里没有这个函数，所以在 R5.4 上同样报错；R5.5 的 game.js 和 R5.4 逐字节相同。

## 逐屏截图

用 Playwright 从解包后的正式包里按真实流程走一遍，共 18 屏：

- 首页、整备、起始武器、图鉴（含进化分页）
- 航行纪录（无记录、有记录）、涂装
- 开局战斗、升级三选一、暂停
- 主动返航结算（含展开「更多」）
- 有存档的首页
- 5 分钟首领战、15 分钟突破封锁、突破后返航结算

5 分钟和 15 分钟两处用测试接口把时间拨到那一刻，没有真玩 15 分钟。

| 包 | 尺寸 | 内核 | 结果 |
| --- | --- | --- | --- |
| 中文 | 390×844，2 倍屏，触屏 | Chromium | 18 屏，无失败、无页面报错、无横向溢出 |
| 英文 | 390×844，2 倍屏，触屏 | Chromium | 同上 |
| 中文 | 360×640，2 倍屏，触屏 | Chromium | 同上 |
| 英文 | 390×844，2 倍屏，触屏 | WebKit（Safari 内核） | 同上 |

截图在 [evidence/](evidence/)：

- `ui-before-after-390x844-cn.jpg`、`ui-before-after-390x844-en.jpg`：6 个界面的改版前后对照
- `all-screens-390x844-cn.jpg`、`all-screens-390x844-en.jpg`：18 个界面
- `spot-check-360x640-cn-webkit-en.jpg`：矮屏和 WebKit 抽查

## 没测到的

- iPhone、安卓真机和 TapTap App 内的网页环境都没测。
- 这一版没有上传到 TapTap。
- 扫光、面板入场是动画，截图里看不出来。

## 需要人工验收（手机扫码自测）

1. 首页：标题下的短线和「开始一局」按钮的质感是否顺眼。
2. 升级几次：三张卡的颜色标签是否一眼能分清主动武装和支援配件。
3. 打到 15 分钟突破封锁并安全返航：看标题断行，再点开「更多」。
4. 在矮屏手机（如 iPhone SE）上升级三选一，三张卡应完整可见。
5. R5.4 的续关验收项仍然有效。
