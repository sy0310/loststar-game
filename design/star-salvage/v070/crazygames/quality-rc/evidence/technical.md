# 固定包 RC1 技术回归

电影与机库为同一 L7C2 / E3 / EG2R 运行时。EG2 备选使用同一电影首页。清点固定包时核对 278 个文件、未压缩体积约 9.12 MB、关闭 QA、构建提交祖先与规则源码散列，逐项比较美术、音频、平衡和持久化字节。[构建身份与包](../packages/index.json) · [固定包 SHA-256](../packages/SHA256SUMS)

| 检查 | 记录 |
| --- | --- |
| Google Chrome 158 | 普通新档第一次升级、900 秒阶段边界、刷新续玩、同局 ID、主动返航及死亡只结算一次、榜单及移动滚动提示 |
| Microsoft Edge 158 | 实际 HTTP、新档首卡、暂停、刷新、同局继续、结算重开 |
| WebKit 27.2 | 实际 HTTP、新档首卡、暂停、刷新、同局继续、结算重开 |
| 原生 Safari | BLOCKED。WebDriver 返回关闭 Allow remote automation，本机界面控制辅助程序也无法启动 |
| 实体手机 | BLOCKED。宿主无可见 USB 手机设备，缺少 Android 调试桥及可用 iOS 设备管理命令 |
| 独立低配置设备 | BLOCKED。浏览器 4 倍节流与同宿主受控负载单独列在性能报告 |
| 预约武器 | 六个独立浏览器存档，复用一份游戏内真实赚取的钱包，从整备预约扣款，验证第一次攻击、选卡和不重复启用 |
| 旧档、图鉴、随机数 | 原始旧规则存档可刷新恢复同一选择。图鉴取得走普通新档界面，专门回归使用 4 倍 RAF 回放，普通战斗证据按原速另存。视觉 RNG 抽样后战斗状态相同 |
| 人工验收 | 十人盲测、两位独立评审、人工听感和主创美术签收待取得，登记表保留空白 |
| 平台及正式渠道 | 固定包供 PR 审阅。CrazyGames 后台条目状态待有权限的人员核实 |

[Chrome](browser-chrome.json) · [Edge](browser-edge.json) · [WebKit](browser-webkit.json) · [Safari 权限](browser-safari.json) · [六武器与图鉴](starter-regression.json) · [旧档、随机数及长局契约](core.json) · [真人验收](../PLAYTEST.md) · [性能](performance.md)

复现本地包可解压任一 ZIP 后使用静态 HTTP，入口为包内 index.html。验收期间当前机器提供电影版 45911、机库版 45912、EG2 对照 45913、综合审核 45914。

31:00 普通原声实机在 900 秒记录标准成绩并继续，选到两类强化，共取得 5 级，主动返航后只入账 5,224 零件。Chrome 的死亡回归另行验证两次致命调用、刷新与凭证一致。[普通航行原始记录](ordinary-blastwheel.json)
