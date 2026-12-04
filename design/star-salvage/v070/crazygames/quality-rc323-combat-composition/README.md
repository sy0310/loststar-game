# 失物号 RC3.2.3 · 三武器综合实战复审

最新主创复审记录为 `823db63`，实际比较基线为 RC3.2.2 固定包。已累计签收七项 A；本轮只提交唯一 B「三武器综合美术协调性」复审。原审核没有填写细项，本轮依据同场回放选择表现层的最小改动。

[本地试玩](http://127.0.0.1:46004/) · [唯一 B 复审表](http://127.0.0.1:46005/review/index.html) · [固定 ZIP](packages/lostship-v070-rc3.2.3-bba.zip) · [SHA-256](packages/SHA256SUMS) · [构建身份](packages/identity.json)

## 改动与实际对照

脉冲主炮、护航无人机与电弧线圈同时装备且仍处于基础形态时，三路效果可以同时经过舰体。配对回放中，原版首段电弧叠在舰体上方，交叉时覆盖舰心和炮体。新版先绘制首段电弧，再绘制舰体，让原有舰体轮廓自然遮挡交叉段；最后在同一个电极锚点补画原有火花。链路、色彩、时序、命中点、无人机轨迹和攻击行为沿用原版。其余构筑沿用原绘制次序。

- [综合实战对照板](review/composition.png) 显示同场交火、38 敌机混战和通过正常选卡取得三件武器的普通新档。
- [动态 GIF](review/motion/composition.gif) 与 [高清 MP4](review/motion/composition.mp4) 使用两个实际固定包的浏览器画面。7 敌机与 38 敌机各 72 帧，24 Hz 固定步进。两个画面按同种子、同布置及同时间点成对截取。每边从原生 1280×720 浏览器视口裁切 640×398，成片未缩放游戏画面，不含音轨。 [逐帧记录](review/paired-motion.json)

## 回归

| 检查 | 结果 |
| --- | --- |
| 已签收素材 | 整包对比 421 个历史条目字节相同。只替换版本、清单、表现层脚本和 `game.js` 中一处绘制调用。所有武器精灵、UI 图标、预览、规则和存档代码继承 RC3.2.2。 |
| 单件武器和进化边界 | 九张独立武器实战截图的战斗区像素相同。75 个单装、双装或进化组合的绘制命令一致；15 个三武器基础组合的绘制参数全部一致，仅调整已定位的前后次序。 [像素差异范围](review/pixels.json) · [绘制层级验证](review/layers.json) |
| 战斗与存档 | RC3.1、RC3.2.2 与 RC3.2.3 的 21 组同种子状态一致，覆盖正常、基础单件、三件、进化与融合。实跑普通新档约 24.6 秒取得三件基础武器并完成返航结算。 [同种子](review/parity.json) · [普通新档](review/natural.json) |
| 界面 | Chrome 五档视口、Edge 和 WebKit 通过选卡、图鉴、起始武器、待选卡续玩、有限刷新、HUD 和结算检查。 [Chrome](review/browser-chrome.json) · [Edge](review/browser-edge.json) · [WebKit](review/browser-webkit.json) |
| 性能 | 同宿主 38 敌机测试，新版两轮约 60 FPS，绘制 P95 为 0.9–1.1 ms，未出现超过 50 ms 的帧。 [摘要](PERFORMANCE.md) · [原始采样](review/perf.json) |

实体手机和原生 Safari 待验收。390×844 是触控模拟，WebKit 记录为独立浏览器引擎。历史固定包及审核状态保留。W04–W09 尚未启动。

## 复现入口

```sh
root=design/star-salvage/v070/crazygames/quality-rc323-combat-composition
python3 "$root/package.py" --verify
node "$root/verify-layers.cjs" RC322_UNZIPPED RC323_UNZIPPED
node "$root/paired-motion.cjs" RC322_URL RC323_URL PAIRED_OUTPUT
python3 "$root/make_review.py" COMBAT_OUTPUT PAIRED_OUTPUT FRAMES
sh "$root/transcode.sh" FRAMES "$root/review/motion"
```

页内试玩与同种子、正常新档及性能沿用 [战斗浏览器脚本](../quality-rc321-combat-weapons/combat-browser.cjs)，传入 RC3.1、RC3.2.2、RC3.2.3 的 HTTP 地址。其原有日志键 `rc32` 与 `rc321` 在本轮分别对应 RC3.2.2 与 RC3.2.3。需要 Playwright、Pillow 与 ffmpeg；图板生成可显式指定字体。
