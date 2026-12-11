# Lostship RC3.6.2 · CrazyGames Basic Launch 候选

推荐 **无 SDK** 固定包。它继承 RC3.6.1 c7277f9 的 C+ 标准玩法、三档难度、签收武装及五个星域。简单 60%、标准 100%、困难 120% 继续作为建议入账倍率，由主创签收。Draft PR #6 保持草稿，交付进入发行前验收。

[本地试玩](http://127.0.0.1:46620/final/) · [推荐固定包](packages/lostship-v070-rc3.6.2.zip) · [SDK 兼容候选](packages/lostship-v070-rc3.6.2-sdk.zip) · [SHA-256](packages/SHA256SUMS) · [发行物料](listing/README.md) · [验收清单](ACCEPTANCE.md)

## 体积与资源保护

| 构建 | ZIP 字节 | 解包字节 | 文件数 |
| --- | ---: | ---: | ---: |
| RC3.6.1 | 22,491,958 | 23,544,791 | 732 |
| RC3.6.2 无 SDK | 16,995,816 | 17,791,776 | 491 |

无 SDK ZIP 减少 24.4%，解包和压缩体积均低于内部 18,000,000 字节目标。逐文件台账列出压缩前后体积、实际引用及 11 组基线内同字节文件。归档中保留被后续图集覆盖的背景、旧图标、旧清单及四段无现行入口的早期演示。打包保留仍然被 Canvas、CSS、装备图鉴、卡片或起始武装引用的资源，包括正常入口不常见的兼容路径。[逐文件体积、重复资源与引用](evidence/package-inventory.json)

- 15 个背景或环境 PNG 改用无损 WebP。逐项验同尺寸、像素 RGBA 和 ICC。当前签收武装的有效图标、精灵和效果素材保留原文件。
- 两个原字体保留全部游戏文本、常用符号和拉丁字符所用字形。构建核对每个保留字形的轮廓及横纵向度量，沿用原字体许可证。
- 两条 MP3 和 21 段仍有使用入口的武器 MP4 保留原字节。武器视频继续按需请求；编织者、裁决舰、五区贴图等战斗资源在可开局前完成解码。
- 推荐包的游戏逻辑、数值表、存档、音频引擎及难度配置与 RC3.6.1 逐字节一致。唯一新增的游戏行为是选看武器预览失败时可就地重试。[构建校验](package.py)

## 加载实测与回归

桌面 Chrome 在本地同一静态服务、907×510、相同缓存策略下测量，首个可玩帧的已完成响应约从 **4.59 MB 降至 3.01 MB**。缓存启动约 **29 KB**。模拟下行 1.6 Mbps、150ms 延迟，候选 **20.06 秒**到实际可玩。统计为浏览器 Resource Timing 已完成响应，另有当时在途的音乐串流和跨源不可见的传输量，实际 CrazyGames Preview 统计待读回。[加载原始记录](evidence/loading.json)

注入后期风暴远景的 503 时，开局按钮保持禁用。恢复网络并重试后完整解码 263 项，随后可正常启航。另在隔离的第 391 秒合法进化卡中让预览视频返回 503，选卡仍可用。恢复后原分辨率视频可就地重播，实际选择贯星轨炮后进入战斗。Chrome 九组混装的射击、伤害和武装绘制调用均与 RC3.6.1 相等。[混装回归](evidence/weapons.json)

正常新档证据使用标准模式和原时间表。测试驾驶以种子 157932 完成四艘 Boss 并进入无尽 15:25。宣传片在实际战斗窗口以原速采集，窗口之间用测试驾驶推进。[整局成长记录](evidence/voyage.json) · [媒体来源及验证](listing/media.json)

## Basic Launch 口径

官方 Basic Launch 可选 SDK，未集成时使用总大小，桌面 ≤50 MB，移动首页资格的初始下载 ≤20 MB。本轮 ZIP 和解包大小均在 18 MB 内。手机真机支持仍待实际验收，本轮交接声明桌面优先。[官方技术要求](https://docs.crazygames.com/requirements/technical/) · [Basic Launch 指南](https://docs.crazygames.com/resources/basic-launch-metrics/)

独立 SDK 候选使用官方 v3 接口。只在 263 项资源全部解码、真实战斗完成更新与绘制且游戏时钟已推进后发出首次 Gameplay Start。暂停和继续按实际状态发送，Basic Launch 候选内无广告。合约验证了真实状态，官方 CDN SDK 在本地记录了开战、暂停和继续三个事件。官方本地首个可玩帧统计约 3.01 MB 同源已完成响应，CrazyGames 实际 Preview 的首载统计仍待读回。[SDK 文档](https://docs.crazygames.com/sdk/intro/) · [Gameplay 事件口径](https://docs.crazygames.com/sdk/game/)

桌面 Chrome、原生 Edge 和模拟 iPhone 的 WebKit 通过可用本地测试。原生 Safari 通过实际进程的标题载入及 263 项解码；WebDriver 的 Remote Automation 关闭，可信音频点击等待原生人工复核。实体 iOS 音频中断恢复、实体手机、4 GB 低配设备及实际 Preview 仍待验。[逐项验收](ACCEPTANCE.md)
