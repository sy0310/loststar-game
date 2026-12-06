# RC3.3.4 · EV02 猎手蜂群返修

主创确认选用 RC3.3.3 B，UI 图标评 A 并锁定。实战造型与攻击动态均为 B，本轮复审这两项。起点为 Draft PR #6 的 `ded9a9a` 与 RC3.3.3 B 固定包。

目标是在横屏战斗尺寸下看清四架无人机的分层翼甲、独立能源舱和紧凑轮廓。强化原四机齐射、短锁定和实际命中反馈。隔离 QA 用合法 Boss 选卡复现进化，普通浏览器新档另验至结算。

[复审入口](http://127.0.0.1:46157/review/index.html) · [试玩 RC3.3.4](http://127.0.0.1:46156/) · [试玩 RC3.3.3 B](http://127.0.0.1:46158/)

## 本轮返修

- **实战造型**。保留 B 的长度、紧凑翼甲、独立能源舱和实际炮口锚点。抬亮外肩切面和金属接缝，压暗凹槽与底壳；青蓝能源舱嵌在独立暗框里，尾部保留可辨识的两组散热与推进口。巡航、回位和开火各有一帧。图标沿用 B 的六档原文件。
- **攻击动态**。同轮四个真实发射事件分别触发短促的暖白炮口闪光和按原弹道飞行的琥珀弹丸。锁定框只取实际目标，重复目标合并显示，0.17 秒内收紧并消退。真实伤害发生后，弹着点由暖白冲击过渡为局部外散火星，0.16 秒内结束。减少动态设置关闭目标框，保留低亮度炮口和命中提示。

[透明原帧与图集](art/) · [制版脚本](draw_revision.py) · [表现层](ev02-visuals.js)

## 实机证据

[返修前后静帧](review/media/ev02.png) · [10 秒连续实机 GIF](review/media/ev02.gif) · [辅助 MP4](review/media/ev02.mp4)

两版使用种子 601、相同前置和原游戏引擎。GIF 上排是完整战斗视口，下排是同帧无人机与实际命中近景。1280×720 实机画面按 24 帧/秒采集，GIF 导出 15 帧/秒。隔离场景有 36 个可受真实攻击的游戏敌人，录像静音。进化由实际 Boss 击杀后的合法奖励选卡获得；前置等级由夹具布置，缺任一满级组件均不出现该卡。普通新档证据单列。

## 验证

- **战斗一致性**。原引擎 `src/game.js` 逐字节一致。两版逐帧的航迹、四机数量、攻击计时、目标、命中伤害及两套随机数一致；10 秒场景均为 26 轮，每轮 4 枚。强制移除真实目标后，原在途四枚均由游戏原规则重新获取目标。[合法进化、命中、重定向与减弱动态](review/tests/ev02-probe-chrome.json) · [完整实机事件](review/tests/ev02-film-chrome.json) · [表现层事件检查](review/tests/presentation.json)
- **签收保护**。60 张已签收基础与 EV01 图标及 EV02 B 的 6 张定稿图标逐字节一致。EV01 模块、精灵和真实预览保留。基础无人机、合法雷暴蜂群融合、EV01 及既有基础武器的 17 组战斗固定区域像素一致，并通过 21 组同种子通用回归。[包体清单](packages/identity.json) · [保护画面](review/tests/protected-pixels.json) · [EV01](review/tests/ev01-protected.json) · [通用同种子回归](review/tests/parity-chrome.json)
- **固定包 UI 与旧档**。覆盖 Boss 卡片、HUD、暂停、结算、图鉴及新版 EV02 预览。Chrome 检查五档视口含触控模拟，Edge 和 Playwright WebKit 检查 821×462。旧档通过同档续玩、刷新和结算。[Chrome](review/tests/ev02-ui-chrome.json) · [Edge](review/tests/ev02-ui-edge.json) · [WebKit](review/tests/ev02-ui-webkit.json) · [旧档与通用 UI](review/tests/base-ui-and-old-save.json)
- **普通新档**。从默认主炮起步，经正常选卡和战斗约 69 秒后返航结算。[新档实测](review/tests/natural-chrome.json) · [结算截图](review/media/ordinary-result.png)
- **短时性能**。Chrome 1280×720、36 敌，按基线、返修、基线各取 5.2 秒。帧间隔 p95 依次为 16.7 / 16.8 / 16.7 毫秒。三个阶段超过 50、100、250 毫秒的帧数均为 0。[帧时间](review/tests/ev02-perf-chrome.json)
- **复审页面**。验证两项必选、保存、刷新恢复、JSON 导出、GIF 解码和竖屏宽度。[审核页验证](review/tests/review-chrome.json)

[固定 ZIP](packages/lostship-v070-rc3.3.4.zip) · [SHA-256](packages/SHA256SUMS) · [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)

实战造型与攻击动态待主创复审。实体手机、原生 Safari 和人工听感仍为 BLOCKED。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc334-ev02
harness=design/star-salvage/v070/crazygames/quality-rc333-ev02/test-ev02.cjs
python3 "$root/draw_revision.py"
python3 "$root/package.py" --workprint "$workprint"
EV_SIGNED_BASE=1 node "$harness" "$old_url" "$revision_url" '' "$probe" probe
EV_SIGNED_BASE=1 node "$harness" "$old_url" "$revision_url" '' "$shots" film
sh "$root/make_motion.sh" "$shots" "$probe" "$broad" "$ev01"
python3 "$root/package.py"
python3 "$root/package.py" --verify
node "$root/test-presentation.cjs"
```

`broad` 由 RC3.2 通用脚本的 `locked` 任务生成；`ev01` 由 RC3.3.1 EV01 探针生成，启用 `EV_SIGNED_BASE=1`。复现需要 Pillow、Playwright、中文字体和 ffmpeg。
