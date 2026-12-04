# 桌面候选回归与设备状态

本轮从 [冻结 RC1 包](../../quality-rc/packages/index.json)检查生产入口。Chrome 原生桌面验证 900 秒阶段边界、普通首卡、保留同一局、回航与死亡各结算一次、榜单滚动。Edge 与 WebKit 复查普通新档、暂停、刷新和正常重开。四路普通真运行以真实输入取得目标融合，每局至少记录融合有效命中。

上轮的 [六预约武器、旧档与图鉴](../../quality-rc/evidence/starter-regression.json)、[完整 60 分钟原声及续玩](../../quality-rc/evidence/rc-prepared-60.json) 和 [固定候选 CI](https://github.com/sy0310/loststar-game/actions/runs/47265840022)均对应本轮起始包。标准段与新实验间仍逐种子核对。

| 检查 | 证据与状态 |
| --- | --- |
| Chrome 158 | [正常入口与关键边界](browser-chrome.json) |
| Edge 158 | [正常入口与续玩](browser-edge.json) |
| WebKit 27.2 | [正常入口与续玩](browser-webkit.json) |
| 原生 Safari | BLOCKED，本轮实际 WebDriver 回传 Safari Developer 的 Allow remote automation 未开启。[原始错误](browser-safari.json) |
| 实体手机 | BLOCKED，宿主未发现连接 USB 设备，未取得可用 iOS 部署工具或 Android 调试桥 |
| 独立低配 | BLOCKED，当前证据来自 Apple M2 Pro，既有同宿主节流不能代表 4 GB 实体机器 |
| 真人与签收 | 由主创安排回传，[独立记录](../PLAYTEST.md) |

按桌面优先准备技术交付。设备未通过项仍单列，平台支持范围以 CrazyGames 实际条目核验为准。
