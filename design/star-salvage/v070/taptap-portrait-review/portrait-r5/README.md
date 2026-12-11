# R5 完整竖屏 UI · 两个 TapTap 固定语言候选（未发布）

[R5.2 中文、英文固定包与逐屏审核](handoff/README.md)

[武器特效返修候选与复审](weapon-fidelity-recovery/README.md)。R5.2 原试玩包保留为复现证据，发行等待主创实战签收。

主创 2026-12-10 认可 R5 立体主舰首页与简约方向；此前 R4.1 实机 CI [通过](https://github.com/sy0310/loststar-game/actions/runs/48481429478)。保留 R4.1、CrazyGames RC3.6.2 和 TapTap 官方固定包原件。

## 实施
- 国内包固定 zh-CN，国际包固定 en；不生成语言按钮，URL、旧语言偏好和公开切换 API 均不能覆盖发行语言。CrazyGames 原发行配置不变。
- 首页接入主创认可的透明立体主舰原画 WebP（660×580，SHA-256 `61ddc43d90402c5556778aa5813efb664a8e6dc3a6bb5a736128871b57abddc6`），开始按钮与现有难度/续局逻辑不变。四个简约入口：整备、涂装、图鉴、航行纪录。
- 整备复用同一主舰；图鉴及纪录沿用实际数据、筛选、解锁和签收武器图标。原 R4.1 HUD、选卡、暂停、结算及无尽页面保留。不采纳概念图里虚构数值、波次、伤害、属性加成和新统计功能。
- 涂装为真实纯外观新功能：四款同一主舰调色，三款候选只重着色紫色装甲区域，原中性装甲、青色推进器/核心及琥珀指示灯保持原色。独立本地偏好，不收费、不改变攻击、护甲、移速或其他属性。选择影响主页、整备及真实战斗的 player、r2_hull_armor 两个图层；原图层和所有已签收武器素材保留。
- 构建验证所有旧资产字节，game.js、rc3-ui.js、art.js、武器视觉代码、存档代码不动；仅国际化锁定、HTML、新 CSS、新纯外观绘制与目录文件。新色方案和主创实机视觉仍需确认。
- 发行包标为 review。真实设备和 TapTap 上传/审核未执行，需由主创确认后再走发布流程。

## 构建
安装 Pillow，执行 `python build.py --locale zh-CN --out /tmp/lostship-cn.zip` 与 `python build.py --locale en --out /tmp/lostship-en.zip`。两包从固定 R4.1 构建，不重做游戏。Chrome/WebKit 实际正常新档导航、实际首卡、结算和历史记录、四款涂装页及实际改色绘制/刷新持久性、相反语言请求和 API 锁定、3 个竖屏尺寸与旋转检查均进入 CI。证据从新工作流下载，不能以概念图或 CI 构建通过冒充实机验收。长局 Boss/无尽、实体手机、英文完整翻译逐屏核验另列待验。

## R5.1 visual correction from R5 actual captures
R5 build [400a7d2](https://github.com/sy0310/loststar-game/commit/400a7d2254c0e69c532153ba2a633fdc8d37845c), [four browser jobs passed](https://github.com/sy0310/loststar-game/actions/runs/48589851125), both fixed languages, three portrait viewports plus landscape scope check, 14 screens per portrait visit. Original asset count 450. Manual image inspection found the English refit footer overlaid the starting weapon button and the five archive tabs still wrapped to three rows; result illustration remained the rejected old hangar asset. R5.1: independent scrolling refit body, one-row archive navigation, actual selected hero art in results and breakthrough screen, full-width starter card price line, remove non-error save stamp overlay on Paint only. Additional geometry/assertions retain old gates. No stats, gameplay, approved weapon art or prior packages changed. R5.1 status depends on its own CI; physical devices and full 15-minute/endless retest remain outstanding.

## R5.2 refit artwork correction
R5.1 [English Chromium artifact](https://github.com/sy0310/loststar-game/actions/runs/48590909314/artifacts/16425338027) passed geometry and navigation at all selected viewports. The real 390×844 screenshot nevertheless showed that the new refit figure clipped the ship's bottom. R5.2 explicitly sizes the image to its fixed parent using absolute inset and object-fit:contain, with a loaded / fully contained image check. No other layout or gameplay changes. Preserve R5 and R5.1 evidence; do not promote until new screenshots are reviewed.

## 21 件武器原定稿一致性验收

已按各自签收固定包及原实战录像复核并独立打包。
[逐件结果、42 段并排实战与固定包](weapon-fidelity-recovery/signed-weapon-audit/README.md)
