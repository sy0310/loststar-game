# 复审：TapTap 中文 R5.7、TapTap 英文 R5.8、CrazyGames RC3.6.7

2026-12-16 复审 `7e42426`（英文文案与小窗选卡修复）。对照[第一轮审核清单](README.md)和[修改说明](follow-up.md)。重新上传要用的截图、视频、宣传图和文案在 [store-assets/2026-12-16](../../../store-assets/2026-12-16/README.md)。

## 结论

| 版本 | 包 | 结论 | 还要注意 |
|---|---|---|---|
| TapTap 中文 | R5.7 `lostship-taptap-r5.7-motion-cn.zip`（本轮未改） | 可以上传 | 上一轮就没有必改项 |
| TapTap 英文 | R5.8 `lostship-taptap-r5.8-english-en.zip` | 可以上传 | 必改的英文文案已改好 |
| CrazyGames | RC3.6.7 `lostship-v070-rc3.6.7-sdk.zip` | 可以上传 | 建议先只勾桌面端 |

三项都只在本地浏览器里验证过，没有用真机、真实 CrazyGames SDK 或 Safari，也没有听声音。

## 我这边实际做了什么

- 校验三个包的 SHA256SUMS，全部一致：R5.8 英文 `869ae444…`，RC3.6.7 普通包 `70ab66ac…`，SDK 包 `a0de85f1…`。
- 解包后在 Chromium 里实际打开、开局、选卡、暂停、恢复、重载后续关，三包都没有页面报错：
  - TapTap 英文 360×640 触控。
  - CrazyGames 普通包 821×462 键盘，按 1 选卡 4 次。
  - CrazyGames SDK 包 1280×720，模拟 SDK 收到 gameplayStart／gameplayStop。
- 英文漏翻扫描：CrazyGames 1280×720 只剩关闭按钮的读屏标签 “Close / 关闭”，玩家看不到；TapTap 英文首页、整备、图鉴、记录、选卡、战斗、暂停、结算均为空。
- 用游戏的真实运行录制素材：CrazyGames 英文标准难度跑到 3 分 28 秒，TapTap 英文标准难度跑到 5 分 46 秒（含 Boss 战），TapTap 中文标准难度跑到 4 分 4 秒，另用简单难度录 Boss 战。全程没有页面报错，我看过的英文版截图里没有中文。

## 第一轮清单逐项

| 项 | 结果 |
|---|---|
| 必改：英文逗号后大小写（7 条例句） | 已改。录制的选卡画面里文案正常，如 “Longer lightning range, stronger chains”。 |
| 必改：存档首页按钮文字 | 已改为 “Bank last run · Start a new run”。 |
| 必改：Repair Bay 重复数值 | 已改，只显示一次 “Repairs 0.30 hull/sec”。 |
| 必改：Standard voyage、Parts 统一 | 已改，HUD、结算、首页都用 Parts。 |
| 强烈建议：小窗选卡不滚动就看不全 | 已改。800×450 到 1280×720 的四档尺寸三张卡都能一屏放下（修改说明里的 scrollHeight = clientHeight）。 |
| 建议：CrazyGames 先只勾桌面端 | 仍然建议。手机横屏首页的遮挡没改，这一项不影响桌面端。 |

## 新发现

没有新的必改项。两个小问题，不影响上传：

1. 选卡界面出现 1 秒后，第二、三张卡有时仍比第一张暗。我没查清是入场动画还是有意弱化，建议你在手机上看一眼。商店截图我选了三张卡都亮的一帧。
2. 升级时偶尔只给两张卡（如 Blade Guard 和 Repair Bay）。商店文案因此写 “pick an upgrade”、“挑一张强化卡”，没写 “三选一”。

## 上传前请你确认

- TapTap 后台的前置备案、登录接入是否已完成。
- 中英文更新日志里哪些条目相对线上版本是新的，旧的删掉。
- taptap.io（国际版）的素材规则我没找到官方页面，英文素材按 TapTap 国内小游戏规则准备。
- 视频是静音的。CrazyGames 要求静音；TapTap 可以带游戏原声，如果要声音，需要你用手机录一段。
