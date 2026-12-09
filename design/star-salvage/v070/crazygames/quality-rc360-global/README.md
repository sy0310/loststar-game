# RC3.6.0 · 全局美术与三档难度

研究基线为 `2ca2b02` 的 C+ 固定包。主创试玩评价为前期火力 A、突破后爽感 A、回潮 A、整体难度 A、复玩意愿 B。本轮使用一份游戏代码、一份美术与一份玩法配置。历史 A、B、C、B+、C+ 及正式玩法基线 `a42491c` 继续独立保留。

[本地可玩固定包](http://127.0.0.1:46602/) · [实机对照审核页](http://127.0.0.1:46543/design/star-salvage/v070/crazygames/quality-rc360-global/) · [下载固定 ZIP](packages/lostship-v070-rc3.6.0.zip) · [SHA-256](packages/SHA256SUMS.txt)

## 三种难度

| 难度 | 玩法来源 | 局外收益 |
| --- | --- | --- |
| 简单 | C+ 敌潮。前、中、后段受伤基准从 0.77/0.81/0.91 调为 0.69/0.74/0.84。经验调节 0.88→0.84，接续供给最早 76→68 秒，桥接 156→142 秒。 | 图鉴共享。场内零件照常显示，结算永久整备零件 +0。 |
| 标准 | 默认推荐。C+ 的阶梯、进化、融合、Boss、无尽、波浪压力与数值。 | 结算零件用于共用整备。 |
| 困难 | 采用 B。敌人耐久、受伤系数更高，供给较迟。 | 结算零件用于共用整备。 |

开局锁定难度和配置版本。刷新、续玩和进入无尽读取原航行规则，首页选择只控制新航行。三档按版本、难度、标准或无尽及整备条件单独记榜；历史筛选项保留原成绩。预约或永久整备的航行进入对应组。图鉴解锁提供收藏和预览，合法选卡继续使用实际配方。简单档结算明确区分场内零件和实际入账。

16 对标准匹配使用两颗相同种子、八套驾驶与选卡策略，观察至 1040.02 秒。伤害、命中、敌潮、选择、构筑、死亡或结束状态和无尽过程逐字段相同；榜单规则标识独立。C+/标准/简单/困难完成标准为 9/9/9/7，取得至少一件融合为 3/3/5/1，每档 16 局。用这组结果核对模式和实现，真人体验另行审核。 [难度配置](difficulty.json) · [模型回归及原始数据](evidence/model-regression.json)

## 全局美术整改

截图均来自实际游戏渲染。同状态对照用相同画布、敌机类型、血量、时间和状态。

| 类别 | 实际发现及改动 | 原比例实机 |
| --- | --- | --- |
| 星空、星云、远景 | 原远景偏平。重绘五个星域，分别滚动的远景星云与星点、环境中景和近景细屑延用世界相机。 | [原](evidence/media/before-guardian.png) · [新](evidence/media/after-guardian.png) |
| 地图设施、陨石、残骸 | 加入破损发电机、金属残骸、角砾陨石和多舱站体，亮度限制在前景舰船以下。 | [原](evidence/media/before-weaver.png) · [新](evidence/media/after-weaver.png) |
| V03 主舰、外挂与推进 | 保留签收的主舰、核心、安装点和武器动态；把整备附加装甲和拾取模块的矩形块换成透明机械件。 | [原](evidence/media/before-ordinary.png) · [新](evidence/media/after-ordinary.png) |
| 普通敌机和访客 | 九个 ID 更新轮廓和功能模块。优先让攻击方向、炮口、引擎和角色功能在战斗尺寸下易辨。 | [原](evidence/media/before-ordinary.png) · [新](evidence/media/after-ordinary.png) |
| 精英 | 五类精英各用独立翼甲、炮组、挂架及能源核心，保留蓄力标志、屏障和原攻击。 | [原](evidence/media/before-elites.png) · [新](evidence/media/after-elites.png) |
| 四 Boss 与损毁 | 把新装甲细节适配到原机体轮廓，增加对应机械炮组与充能亮帧。使用原独立核心、炮口、阶段标志和攻击锚点。解体阶段绘制当前舰体及散开的实体部件。 | [守卫者](evidence/media/after-guardian.png) · [编织者](evidence/media/after-weaver.png) · [布雷方舟](evidence/media/after-ark.png) · [审判者](evidence/media/after-judicator.png) · [解体](evidence/media/after-wreck.png) |
| 敌方攻击 | 普通弹、针形弹及地雷实体使用新贴图。光束边界、地雷圈、突袭预警仍以清楚的几何范畴表达真实攻击范围。 | [原](evidence/media/before-ordinary.png) · [新](evidence/media/after-ordinary.png) |
| 拾取和特殊奖励 | 经验晶体、双件金属零件和修复胶囊各有轮廓。急修、补给箱、备用护盾和拆解奖励随卡片更新。 | [拾取与攻击](evidence/media/after-ordinary.png) · [升级卡](evidence/media/after-cards.png) |
| 配件与非武器图标 | 八个配件和四个功能卡使用 32/64 像素透明图标。界面仍共用原图标入口。 | [图鉴](evidence/media/after-archive.png) · [整备](evidence/media/after-dock.png) |
| 爆炸、尾焰及环境效果 | 原武器、爆炸和推进效果沿用。Boss 飞散当前炮组、核心及装甲裂片。远景、中景和前景使用各自的视差深度。 | [密敌](evidence/media/after-dense.png) · [解体](evidence/media/after-wreck.png) |
| 首页、选择、HUD、暂停、结算 | 首页接入当前深空星域，保留 V03 斜视舰；难度选择独立，暂停和结算显示实际档位，纪录支持筛选。 | [选择](evidence/media/home-easy.png) · [暂停](evidence/media/pause-standard.png) · [简单结算](evidence/media/easy-results.png) |
| 旧路径、降级及占位 | 本轮替换的 50 个 Canvas 素材 ID 已在指定场景全部实际绘出。262 个登记的 Canvas 条目均成功解码，105 个图标 URL 按真实图标函数逐一解码。技术检查覆盖 PNG 尺寸与解码、受保护文件、真实 ID 绑定、替换路径和缺失调用。运行索引区分实际绘出、UI 解码和保留的历史或条件资源。 | [资产注册表](asset-registry.json) · [实际调用及截图](evidence/runtime-inventory.json) |

制作源板在 `art/source`，用 `python3 prepare_art.py <解包的固定 C+>` 可复现 Alpha 修边、像素采样、五组视差贴图和各武装图标。构建校验限制原游戏成员差异；历史签收包和 21 件武器的原文件保持原字节。

## 实机、性能及待验

[完整标准航行](evidence/media/standard-full.mp4) · [同种子开局对照](evidence/media/opening-compare.mp4) · [编织者连续对照](evidence/media/boss-compare.mp4) · [无尽实际选择强化](evidence/media/endless.mp4)

录像使用真实 Chrome 游戏与普通新档模型驾驶。时钟等速，采集无声。实际航行 2:23 首次进化、8:38 取得雷暴蜂群、击败四个 Boss，15:00 继续无尽。相同规则的另一真实录制在 16:14 选择合法无尽强化。特定敌种和危险区另用隔离场景留同状态截图。录像完成后的包体差异只涉及简单档零收益结算时的说明，以及对应清单；标准与无尽录像的画面、输入和事件已重核。 [包体身份及差异](evidence/build-identity.json)

本机 Chrome 和 Playwright WebKit 用 1280×720、821×462、390×844 检查选择、续玩、结算、榜单及实际可点击性。Chrome 同状态密敌两侧各记录 253 / 253 个帧间隔。C+ / RC3.6.0 的 p95 为 16.7 / 16.7ms，最大 16.8 / 16.8ms；新包超过 50、100、250ms 分别为 0、0、0 次。结果只代表此次桌面浏览器负载。 [Chrome](evidence/browser-chrome.json) · [WebKit](evidence/browser-webkit.json)

主创全局美术签收、真人复玩意愿、人工听感、物理手机、原生 Safari 和独立低配设备待验。 [主创与真人试玩记录项](PLAYTEST.md)图鉴、整备、构筑探索与三档纪录可作为下一局目标，复玩效果待真人观察。当前包是 Draft PR #6 候选。
