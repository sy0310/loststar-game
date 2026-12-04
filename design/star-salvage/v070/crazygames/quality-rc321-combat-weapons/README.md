# 失物号 RC3.2.1 · 首批主武器实战美术

审核授权与图标定稿见 [CREATOR-REVIEW](../quality-rc32-weapons/CREATOR-REVIEW.md)，基线 `803ff06`。本包保留 W01 B、W02 B、W03 A 的 18 张原生 UI 图标原字节。实战美术待主创签收。包体身份中的历史游戏底座提交和本轮视觉源码摘要分别记录，交付提交见 PR 顶部。

[本地试玩 45984](http://127.0.0.1:45984/) · [审核页 45985](http://127.0.0.1:45985/review/index.html) · [固定 ZIP](packages/lostship-v070-rc3.2.1-bba.zip) · [SHA-256](packages/SHA256SUMS) · [构建身份](packages/identity.json)

## 实战对应与制作

| 武器 | 历史实战资源与边界 | 新版原生制作与逻辑锚点 |
| --- | --- | --- |
| W01 脉冲主炮 · B | `drawShip` 通用炮体 24×24，中心 12,12，普通实际缩放 0.55，逻辑发射点在舰心前方 15。部分高等级基础炮沿用了轨炮图，真正的进化与融合走轨炮或壁垒挂件。 | 28×34 舰顶炮体三帧。枢轴 14,24，双导轨前端中心 14,4，缩放 0.75 后与中央发射点相差 15 个世界像素。用实发弹丸触发充能后的短闪。多发齐射沿用既有横向偏移。 |
| W02 护航无人机 · B | `droneNodes` 决定真实数量、椭圆轨迹和发射位置。常规 24×24 精灵以 12,12 为中心，展示比例最高 1.7，进化、融合分别使用 `hunter_drone` 与 `hive_drone`。 | 30×28 独立顶视双弧推进舱三帧。实际无人机节点仍是发射点，尖端 15,5 对齐该点，喷口 6,21 与 23,21 随真实射向及巡航姿态旋转。弹道保留原始逻辑，尾迹颜色改为和喷口一致的青色。 |
| W03 电弧线圈 · A | 基础电弧从舰心出发，受击位置和目标间跳跃由 `chain` 决定，原表现只有电弧与命中帧，舰体无专用挂件。 | 26×25 顶视线圈，舰体本地左侧挂载，铜质横绕组和叉式电极分层绘制。首段画线从可见电极出发，后续沿用原命中坐标。仅这条基础链在舰体上方绘出，保留可视接线。电极和船体共用视觉位置体系。 |

原生像素以 [draw_sprites.py](draw_sprites.py) 的可编辑装甲、铜件、蓝芯、电极、喷口和短闪分层绘制制作。 [透明单帧](art/native) · [运行图集](art/sheets) · [锚点和素材哈希](art/catalog.json)。正向为原生画布上方。原生帧以最近邻导出 2× 图集，使用原有浏览器像素精灵载入器，无滤镜。W01 蓝芯从待机到短闪逐级点亮；W02 双尾焰各自依附喷口；W03 偏紫外缘和蓝白电芯独立可见。

只在基础炮弹、基础无人机弹、基础电弧对象创建后记录视觉引用。事件以 WeakMap 存放，视觉坐标和状态不写入战斗状态、快照或存档，也不消耗战斗及视觉随机数。进化轨炮、星链雷网、进化无人机、雷暴蜂群和壁垒继续使用原有绘制。回归包含进化和融合。三件基础武器的起始预览也使用新版 Lv1 实机片段。 [Lv1 开火记录](review/starter.json)其他武器、进化和融合的预览素材沿用历史版本。

## 逐项签收

| 项目 | 人工审核 |
| --- | --- |
| W01 脉冲主炮实战造型 | 待审核 |
| W01 攻击动态 | 待审核 |
| W02 护航无人机实战造型 | 待审核 |
| W02 飞行及攻击动态 | 待审核 |
| W03 电弧线圈实战对应 | 待审核 |
| W03 放电动态 | 待审核 |
| 三武器综合美术协调性 | 待审核 |
| UI 与实战一致性 | 待审核 |

A 通过，B 局部精修，C 返工，D 更换方向。审核页可填写并导出，W04–W09 待本批实战签收。

## 验收边界与证据

- **正常新档**。Chrome 打开固定包并点击开始。第 2、3 次普通选卡取得护航无人机和电弧线圈，约 25 秒时三件基础武器均有实际伤害，已主动返航并持久化结算。 [普通新档记录](review/natural.json)
- **隔离实机**。同一真实运行包重放开火锚点。单武器、无人机单架与三架、电弧单目标及多目标、三武器高密度并发均使用原战斗更新、AI、命中与绘制。在独立浏览器测试中布置目标并暂缓自然进入的时间。图板将本体透明外观和实机截图明确标注。 [审核板](review/boards) · [截图](review/screens) · [1280×720 实录和派生 GIF / MP4](review/motion)
- **逻辑回归**。Chrome 三颗种子、七种设置共 21 组，每组对照 RC3.1、RC3.2、RC3.2.1 的真实运行状态。包含前 52 秒普通快照、基础单武器、组合、进化和融合。弹丸的坐标、速度、目标、伤害一致，实际命中、受击者坐标与数值、无人机节点、升级、随机数及快照一致。检查 1,250 次弹丸创建、2,515 条命中伤害、585 次各来源电弧调用。 [完整逐事件记录](review/parity.json)
- **UI 回归**。五档 Chrome 窗口覆盖 821×462、907×510、1280×720、1920×1080 和 390×844，包含 8 个接入入口及实际位图大小。Edge 与 WebKit 检查 821×462、存档、选卡、旧档和有限刷新。签收版逐件、逐精度 18 项按原图 SHA-256 比对。 [Chrome](review/browser-chrome.json) · [Edge](review/browser-edge.json) · [WebKit](review/browser-webkit.json) · [三个引擎的起始预览播放](review/preview.jsonl)
- **性能**。固定包在同一 Chrome 宿主以 ABBA 顺序测量新旧初次入场与密集战斗，包含 FPS、帧间隔、绘制耗时及 >50/100/250ms。 [性能摘要](PERFORMANCE.md) · [原始采样](review/perf.json)
- **BLOCKED**。未取得实体手机和原生 Safari 的实际验收。390×844 为浏览器触控模拟，WebKit 为独立引擎验证。录屏采集游戏画面，浏览器录制未采集音轨。

## 可复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc321-combat-weapons
python3 "$root/draw_sprites.py"
python3 "$root/package.py" --verify
node "$root/combat-browser.cjs" RC31_URL RC32_A_URL RC321_URL OUTPUT capture
python3 "$root/make_boards.py" OUTPUT
node "$root/combat-browser.cjs" RC31_URL RC32_A_URL RC321_URL STARTERS starter
sh "$root/transcode-review.sh" OUTPUT "$root/review/motion" STARTERS "$root/art/previews"
```

Chrome 脚本亦支持 `parity`、`perf`、`natural`。需要 Playwright，图板需要 Pillow 与可指定的中文字库，媒体派生需要 ffmpeg。旧档、旧包和原 Draft PR #6 的历史验收保持可查。
