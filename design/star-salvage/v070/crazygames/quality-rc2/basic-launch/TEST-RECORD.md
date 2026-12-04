# RC2 冻结包最终测试记录

对象为 `0.7.0-rc2` 电影版，ZIP SHA-256 `e6fd97fbc69d449acf3b5e498b01e4635e1cb54ea587631f0bae6a307f7c13de`。冻结前完成的相同版本回归沿用原始记录。

| 项目 | 状态与证据 |
| --- | --- |
| 固定包与运行时 | **PASS**。电影版和机库版均通过 ZIP、包清单及运行时校验。交接 ZIP 与电影版归档逐字节一致。[包体台账](../packages/index.json) |
| 既有技术回归 | **PASS**。Chrome、Edge 与 WebKit；普通新档、选卡、暂停、阶段切换、同局续玩、结算、旧档、六把预约、图鉴及榜单分组。[证据索引](../evidence/technical.md) |
| 四路线和成长 | **PASS**。四条路线各有一局普通新档取得融合及实际命中。刃环 31:00 返航，壁垒 28:05 失守。沿用 RC2 冻结前的实机与模型证据。[四条普通路线](../evidence/live-routes.md) · [决策报告](../evidence/decision.md) |
| 冻结包 CI | **PASS**。[固定包构建五个作业](https://github.com/sy0310/loststar-game/actions/runs/47274827898) · [基线 `1f17165` 五个作业](https://github.com/sy0310/loststar-game/actions/runs/47279263910) · [试玩资料修正提交的五个作业](https://github.com/sy0310/loststar-game/actions/runs/47287895179) |
| 冻结后隔离长测 | **PASS**。原声预装压力档 3600.60 游戏秒，刷新恢复同一对局，返航一次结算。超过 50 / 100 / 250 ms 的帧分别为 2 / 1 / 0 次。[实测报告](../evidence/freeze-isolated60.md) |
| CrazyGames 官方预览 | **BLOCKED**。Chrome 实际打开官方开发者入口，当前会话显示登录入口。已请求冻结电影版的官方预览链接。正常开局、声音、选卡、暂停和结算五项均待在官方容器取证。[访问记录](../evidence/freeze-platform-entry.json) · [官方预览环境](https://docs.crazygames.com/sdk/intro/) |
| 设备实测 | Safari 自动化、实体手机及独立 4 GB 设备 **BLOCKED**。[支持范围与原因](DESKTOP-SUPPORT.md) |
| 发行封面与视频 | **PASS**。主舰三图与原图逐字节一致，缩略图标题可辨。两版静音预览均为 17.67 秒，首帧 SSIM 分别为 0.99737 和 0.99703。实录镜头以原速播放。[封面审核](../evidence/launch-cover-audit.md) · [视频台账](previews.json) |
| 审核页 | **PASS**。Chrome 在 1280 和 390 像素宽度加载 RC2 首选入口与两版视频，页面无横向溢出。[本地布局记录](../evidence/launch-review-html.json) |
| 真人验收 | 十人盲测和两位独立评审待主创回传。人工听感与主创美术签收单独登记。[实际记录](../PLAYTEST.md) |

正式预览应从对应 RC2 电影版的干净会话正常开始。使用点击开局开启声音，记录首卡出现及确认，在暂停后继续，并从正常结算读取时长、武装和单次奖励。证据需包含实际预览链接、浏览器、包体身份和各项结果。
