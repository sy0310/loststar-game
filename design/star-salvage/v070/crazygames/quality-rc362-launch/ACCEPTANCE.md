# RC3.6.2 发行前验收

| 项目 | 状态 | 证据与复验入口 |
| --- | --- | --- |
| 无 SDK 固定包与 18 MB 目标 | PASS | ZIP 16,995,816 字节，解包 17,791,776 字节。 [逐文件盘点](evidence/package-inventory.json) · [SHA-256](packages/SHA256SUMS) |
| 保护玩法、难度、武装与图层 | PASS | 逻辑、三档配置、存档及现行媒体保留，环境逐像素校验。 [混装路径及数值](evidence/weapons.json) · [普通新档](evidence/voyage.json) |
| 冷启动、缓存和慢网 | PASS，本地 Chromium | 907×510，全资源解码后实战才放行。 [加载记录](evidence/loading.json) |
| 后期资源错误与恢复 | PASS，本地 Chromium | 风暴远景注入 503 锁住开局并可恢复；贯星轨炮预览可单独失败、重试并继续实际选卡。 [恢复记录](evidence/loading.json) |
| SDK 独立兼容包 | PASS，本地官方 SDK 和合约 | 开战、暂停、继续顺序已读回，初次开战发生在实际可玩帧。 [SDK 证据](evidence/loading.json) |
| 原生 Edge 音频与 WebKit 模拟 | PASS，所列入口 | Edge 158.0.4370.61 和 WebKit 27.2 iPhone 横屏模拟，可信点击启航、暂停和继续。 [平台记录](evidence/platforms.json) |
| 原生 Safari 可信音频手势 | BLOCKED | Safari 27.2 正常打开候选及解码，系统关闭 WebDriver Remote Automation，当前控制端无法代发真实点击。用 Safari 打开 [原生复验入口](http://127.0.0.1:46622/native)，手动点启航、暂停、继续，确认音乐和音效。 [原生读回](evidence/native-safari.json) |
| iOS 系统音频中断恢复、实体手机 | BLOCKED | 无实体 iPhone 或 Android。使用候选开局并播放音乐，切后台或触发系统音频中断；返回后手动继续，确认只有一条背景音乐和正常音效，并测试横屏拖动、选卡及续玩。 |
| 独立低配设备 | BLOCKED | 无独立 4 GB RAM 设备。用固定包在真实宿主测试首次载入、密战成长、暂停及重开。 |
| CrazyGames 实际 Preview | BLOCKED | 当前可读取官方规范和本地 SDK，缺有权限的候选 Preview 入口。用开发者门户的 Preview 打开无 SDK ZIP，实际开局并验证声音、选卡、暂停、继续、结算和续玩。使用 SDK 备选时再验证 Preview 记录的首载体积和真实首个可玩时间。 |
| 封面、宣传片、真实截图、英文字段 | PASS，已校验待主创交接 | 三个官方比例、两段 15–20 秒静音预览，首帧对应封面，游戏画面取自候选真实运行。 [物料目录](listing/README.md) |
| 经济、人工听感与发行授权 | 待主创 | 60%／100%／120% 保持建议配置。主创确认发行包、听感及平台交接后再决定发布。 |

[CrazyGames Basic Launch 分类](https://docs.crazygames.com/requirements/intro/) · [设备和首载限制](https://docs.crazygames.com/requirements/technical/) · [封面与预览规格](https://docs.crazygames.com/requirements/game-covers/)
