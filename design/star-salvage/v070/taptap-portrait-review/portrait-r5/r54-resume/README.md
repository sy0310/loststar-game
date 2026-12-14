# Lostship TapTap 竖屏 R5.4 resume · 中文版和国际英文版

这一版在 R5.3 polish 的中英文包上，修了和 CrazyGames RC3.6.4 相同的续关问题。武器美术、数值、平衡、存档格式和所有素材都和 R5.3 逐字节一致。构建脚本断言只有 5 个文件变化：

- index.html
- round5-manifest.json
- src/art.js
- src/english.js
- src/game.js

| 问题（R5.3） | 改动 |
| --- | --- |
| 一张后期背景加载失败，开局存档也进不去 | 续关只等当前星域和场上首领的图，其余照旧在后台补 |
| 恢复图片后，报错条上的「重试保存」点了没用 | 素材失败时按钮改为「重试续关」（Retry Resume），点了重新走续关 |
| 后台补图约 2 分钟后放弃 | 后台一直重试，间隔 10 秒起，最长 1 分钟 |

代码和 CrazyGames 共用：`../../../crazygames/quality-rc364-resume/` 下的 art.js 和 resume_fix.py。原因和改法的细节见那边的 [README](../../../crazygames/quality-rc364-resume/README.md)。

## 构建和检查

```
python3 package.py cn packages/lostship-taptap-r5.4-resume-cn.zip --check
python3 package.py en packages/lostship-taptap-r5.4-resume-en.zip --check
node ../../../crazygames/quality-rc364-resume/tests/art_test.cjs <解包目录>/lostship-star-surge
node ../../../crazygames/quality-rc364-resume/tests/resume_test.cjs <解包目录>/lostship-star-surge
node ../../../crazygames/quality-rc363-polish/tests/art_test.cjs <解包目录>/lostship-star-surge
node ../../../crazygames/quality-rc363-polish/tests/ui_test.cjs <解包目录>/lostship-star-surge
```

中英文包都已通过上面的检查。两个包都能逐字节重建，各比 R5.3 大约 1.2 KB。

## 浏览器断图实测（英文包）

测试环境是 Chromium 内核浏览器，竖屏 375×812，本机测试服务器对废料场远景图返回 404。

- 续 03:20 的存档时，底部报错条显示两行英文，右边是 Retry Resume 按钮，没有超出屏幕。截图：[evidence/portrait-en-resume-error.jpg](evidence/portrait-en-resume-error.jpg)
- 恢复图片后点 Retry Resume，进入 03:20 的战斗。截图：[evidence/portrait-en-retry-resumed-0321.jpg](evidence/portrait-en-retry-resumed-0321.jpg)

中文包只跑了单元测试，没在浏览器里断图。iPhone Safari 和安卓真机都没测。

## 需要人工验收（手机扫码自测）

1. 开一局，玩到 3:00 后退出，再点「继续上次」：应立刻进入，背景是废料场。
2. 首领战中途退出再续关，首领应正常显示。
3. R5.3 列出的验收项仍然有效：HUD 角标、图鉴、慢网冷启动。
