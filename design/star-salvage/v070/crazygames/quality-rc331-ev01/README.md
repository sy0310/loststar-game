# RC3.3.1 · EV01 贯星轨炮

执行记录 `d6d3a9`，保护基线为 RC3.2.13 A。仅制作 EV01，首件采用 W01 B 版脉冲主炮作为结构母版。两套同批进入主创审核。[执行要求与合法配方](../quality-rc333-mixed-review/README.md#ev01-贯星轨炮--首件制作要求)

[EV01 单项审核](http://127.0.0.1:46125/review/index.html) · [试玩 A](http://127.0.0.1:46124/) · [试玩 B](http://127.0.0.1:46126/)

| 方案 | 图标与战斗结构 | 聚能与贯穿 |
| --- | --- | --- |
| A · 长双导轨 | 开缝并列长轨、铜色抱箍、后部集中式电容，蓝紫炮身保留基础炮的双轨家族关系。 | 装填时后部电容和轨间灯分段升亮，双轨炮口短促释放青蓝直束，命中点沿原直线亮起。 |
| B · 分段聚能 | 较宽的翼甲、三段可区分的电容和短双叉炮口，采用不同于 A 的紧凑俯视轮廓。 | 电容自后向前依次升亮，发射后炮体复位，淡紫直束上带成对分节亮纹。 |

两套各提供 16/24/32/64/96/128px 透明图标，16–32px 单独检查并修正窗口与导轨可读性。高精度图标使用内置 ImageGen 生成结构稿，基于 W01 B 的原图作参考，再分割两件装备、剪裁透明区和做像素级整理。实战图集由独立俯视像素帧绘制，附四帧炮体及四帧命中特效。[图标源稿](art/source/EV01-icon-master.png) · [生成提示词](art/source/prompt.txt) · [A 透明资源](art/a/) · [B 透明资源](art/b/) · [制版脚本](draw_art.py) · [渲染实现](ev01-visuals.js)

## 实机对照

[原进化 / A / B 静帧对照](review/media/ev01.png) · [10 秒连续实机 GIF](review/media/ev01.gif) · [辅助 MP4](review/media/ev01.mp4)

录像取同种子、同场景、同模拟时点的运行包。上排保留完整战斗视口，下排对舰载炮体、炮口和敌人命中点做近邻局部对照。10 秒为原速，来源为 1280×720、24 帧/秒实际游戏捕获，GIF 采样为 16 帧/秒。捕获为静音隔离 QA，前置装备由夹具布置，实际击杀、合法奖励、点击取得、贯穿攻击均使用游戏现有入口。[A 真实 Boss 选卡](review/media/a-card.png) · [B 真实 Boss 选卡](review/media/b-card.png) · [A 图鉴](review/media/a-archive.png) · [B 图鉴](review/media/b-archive.png)

## 技术验证

- **合法进化与融合**。使用满级脉冲主炮和满级聚能透镜经实际 Boss 击杀进入高级奖励，点击合法选项取得 EV01。缺少 Boss 奖励或任一配方等级时，无法从测试入口得到同一合法卡。星舰壁垒经双进化前置与实际 Boss 奖励点击取得，缺少一项进化时不可用。基础炮与壁垒分支没有激活 EV01 绘制。[实际奖励与事件凭据](review/tests/ev01-probe-chrome.json)
- **贯穿与时序**。单装夹具首次出射对齐五个目标，按真实端点 660 世界单位绘制，第一束累计实际伤害 806.4。密集战斗连续 240 帧中，三版共用同样的 27 次出射、敌机位置、伤害、两套随机数状态和冷却。旋转夹具额外检查炮体朝向与斜向光束同轴。减弱动态下稳定炮体帧和细束仍可识别。[密集实机序列](review/tests/ev01-film-chrome.json) · [单装、旋转和减弱动态](review/tests/ev01-probe-chrome.json)
- **基础武器保护**。固定包保留全部 54 张签收基础图标，基础战斗图集、动画模块、数值、预览和存档实现逐字节一致。基础炮、星舰壁垒、其余已签收场景回归。候选只在 EV01 炮体、光束、实际命中表现及其 UI 图标/预览处接入。新增弱引用队列只存表现事件，无存档字段和随机数调用。[固定包差异](packages/identity.json) · [保护画面像素](review/tests/protected-pixels.json) · [21 组既有同种子状态](review/tests/parity-chrome.json)
- **界面回归**。Chrome 检查五档视口含触控模拟，Edge 与 Playwright WebKit 检查 821×462。覆盖实际 Boss 选卡、离散精度 HUD、暂停、图鉴黑框及揭示、结算和新版真实预览。[Chrome](review/tests/ev01-ui-chrome.json) · [Edge](review/tests/ev01-ui-edge.json) · [WebKit](review/tests/ev01-ui-webkit.json)
- **普通新档与旧档**。A、B 从免费主炮开局按普通卡池选卡，分别约 63.3、68.8 秒正常结算。新档短局用于正常入口回归，合法 EV01 的 Boss 奖励路径另用隔离 QA 设置前置。RC3.2.13 A 的待选卡存档由候选 A 接续，同一存档完成刷新与结算。[普通 A 轨迹](review/tests/natural-chrome-a.json) · [普通 B 轨迹](review/tests/natural-chrome-b.json) · [基础界面与旧档](review/tests/base-ui-and-old-save.json)
- **短时性能**。Chrome 1280×720，36 敌、持续触发轨炮。基线、A、B、基线分别隔离采样 5.2 秒，帧间隔 p95 为 16.8、16.7、16.8、16.7 毫秒。各段超过 50、100、250 毫秒的帧间隔计数均为 0。[帧时序列](review/tests/ev01-perf-chrome.json)
- **人工审核交互**。在对照图和 GIF 后紧接 A/B 选择、图标、实战造型、攻击动态三项 A/B/C/D 评级与可选意见。通过图片解码、刷新续填、必选和记录导出。[审核页测试](review/tests/review-chrome.json)

## 固定包

| 候选 | ZIP | SHA-256 |
| --- | --- | --- |
| A | [长双导轨](packages/lostship-v070-rc3.3.1-a.zip) | `b973059c4fffae7a0a019f7c9194fd4c0fbfe2a00b554d82e12b2ff7162237b7` |
| B | [分段聚能](packages/lostship-v070-rc3.3.1-b.zip) | `b5d51ba226f04f04e9d5cd75450a3f144c7e3c331704016a323027616f38d196` |

候选待 EV01 主创签收。原生 Safari、实体手机与人工听感仍为 BLOCKED。交付持续使用 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc331-ev01
python3 "$root/draw_art.py"
python3 "$root/package.py" --verify
node "$root/test-ev01.cjs" "$old_url" "$a_url" "$b_url" "$probe" probe
node "$root/test-ev01.cjs" "$old_url" "$a_url" "$b_url" "$shots" film
sh "$root/make_motion.sh" "$shots" "$probe" "$expanded_signed_base" "$broad"
node "$root/test-review.cjs" "$review_url" "$evidence/review-chrome.json"
```

图像与视频工具使用 Pillow、中文字体和 ffmpeg，实机使用 Playwright。排布通过测试请求注入，固定包缺省为普通新档。
