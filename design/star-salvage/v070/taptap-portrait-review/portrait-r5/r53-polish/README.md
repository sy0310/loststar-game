# Lostship TapTap 竖屏 R5.3 polish · 中文版和国际英文版

在 signed-21-review.1 中英文包上做的小改动。武器美术、数值、平衡和所有素材都和签收版逐字节一致（构建脚本断言只有 6 个文件变化）。

| 问题 | 改动 | 文件 |
| --- | --- | --- |
| 263 项素材全部解码才能开局 | 和 CrazyGames RC3.6.3 同一个 art.js：开局只等 203 项，后面的星域和首领在后台补齐，继续存档时等全部素材 | src/art.js、src/game.js |
| 战场偏暗 | 只提亮 5 张远景星空 | src/art.js |
| HUD 武器图标偶尔空白（截图 02 第二格是空的） | 装备栏内容不变就不重建 | src/game.js |
| 武器等级角标“1 / 5 / FUSE”挂在格子下面，压住“Crossfire · Watch the beams”提示 | 武器格从 23px 加到 29px，图标和角标各占一行；武器、配件两列顶部对齐 | src/r53-portrait.css |
| 航行记录页显示 r6.0-v2-standard/L7C2/E3/EG2R | 显示“当前版本 / 旧版规则 n”，只有一套时整行隐藏 | src/game.js |
| 武装图鉴每个分页都写“0 / 12” | 改成“进化与融合 0 / 12”（Evolved 0 / 12） | src/game.js |
| 未解锁的进化、融合格子是纯黑方块 | 格子里加“?”，图鉴里加“未发现 / Undiscovered” | src/rc363-ui.css |
| 英文武器名在中间断开（Supercapac / itor） | 英文按音节断词加连字符 | src/r53-portrait.css |

没改：键盘改动（手机用不到）、HUD 字号（竖屏有自己的字号）、难度说明和版本号（TapTap 版本来就是对的）。

只记录、没改（需要你定）：
- 英文文案：“Orbiting slash, Protect nearby space”逗号后大写；“Enough parts: upgrade available Hull Reinforcement”语序别扭；结算标题里的“·”换行。
- 竖屏 HUD 占屏幕上方约四分之一，敌人从 HUD 后面透过来。

## 构建和检查

```
python3 package.py cn packages/lostship-taptap-r5.3-polish-cn.zip --check
python3 package.py en packages/lostship-taptap-r5.3-polish-en.zip --check
node ../../../crazygames/quality-rc363-polish/tests/ui_test.cjs <解包目录>/lostship-star-surge
node ../../../crazygames/quality-rc363-polish/tests/art_test.cjs <解包目录>/lostship-star-surge
```

都已通过。本轮环境没有可用浏览器，CSS 改动没有截图验证。

## 需要人工验收（iPhone Safari 和一台安卓）

1. 战斗 HUD：武器角标在格子里，不压提示行；HUD 总高度只多约 6px。
2. 连续玩 5 分钟，装备栏图标不闪空。
3. 武装图鉴：“?”、“未发现”、英文长名字断词；顶部计数。
4. 航行记录页规则显示。
5. 慢网冷启动到能开局的时间；玩到 3:00 看换星域和第一个首领。
6. 中途退出后继续上次。
