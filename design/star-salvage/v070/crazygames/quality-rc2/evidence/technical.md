# 桌面候选回归与设备状态

冻结版的当前测试索引见 [RC2 最终记录](../basic-launch/TEST-RECORD.md)。

## RC1 基线对照

候选筛选从 [冻结 RC1 包](../../quality-rc/packages/index.json)检查生产入口。Chrome 原生桌面验证 900 秒阶段边界、普通首卡、保留同一局、回航与死亡各结算一次、榜单滚动。Edge 与 WebKit 复查普通新档、暂停、刷新和正常重开。四路普通真运行以真实输入取得目标融合，每局至少记录融合有效命中。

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

## RC2 T1 电影版回归

包体默认新档到标准完成仍使用原分组，无尽成绩使用新规则标识。RC1 在途档迁入 T1 包后，30 分钟的普通敌机单步距离与 RC1 完全相同；T1 新档由 3.22748 降到 3.09534 世界像素。电影与机库包共用同一运行时，QA 与自动控制器均不在生产包。[候选迁移及移动契约](candidate-package.json) · [两个固定包及哈希](../packages/index.json)

新包 Chrome 边界和双结算保护通过，Edge、WebKit 普通入口、暂停、同局恢复及重开通过。[T1 Chrome](t1-browser-chrome.json) · [T1 Edge](t1-browser-edge.json) · [T1 WebKit](t1-browser-webkit.json)

T1 四条普通新档均取得融合并实际命中。刃环 31:00 主动返航，星舰壁垒 28:05 自然失守，两局只结算一次。星环奇点保留首轮失守及正常重跑成功。六把预约、RC1 旧档续玩与图鉴获取/刷新通过；图鉴回放单独注明 4 倍 RAF 验证，普通实机按自然刷新记录。[四路线](live-routes.md) · [旧档及六预约](t1-starters.json) · [完整实机与帧间隔](native-late.md)
