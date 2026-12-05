# 桌面支持范围

拟配置为桌面优先，横屏，键盘移动及键鼠选卡。已在 Apple M2 Pro 的原生 Chrome 和 Edge 验证本地固定包。在 Playwright WebKit 做过额外引擎回归。

| 环境 | 当前证据 |
| --- | --- |
| 桌面 Chrome 158、Edge 158 | 本地固定包关键流程通过。真实平台容器见 [预览记录](TEST-RECORD.md) |
| Playwright WebKit 27.2 | 本地固定包普通开局、暂停、续玩与重开通过 |
| 原生 Safari | **BLOCKED**。Safari WebDriver 的 Allow Remote Automation 未获启用 |
| Chromebook / 4 GB 独立低配 | **BLOCKED**。当前无 4 GB 独立设备。既有 4 倍节流记录是同一台 Mac 上的诊断 |
| 实体手机 | **BLOCKED**。当前无可用实体测试设备，桌面优先口径未包含手机真机支持 |

后台设备范围仍待实际条目权限与平台验证。CrazyGames 要求 Chrome、Edge 可用，Safari 与 Chromium OS 可按实际兼容性关闭。[官方设备要求](https://docs.crazygames.com/requirements/technical/#device-browser-compatibility) · [本地浏览器证据](../evidence/technical.md)
