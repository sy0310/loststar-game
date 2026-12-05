# RC3.2.12 引力锚技能动态复审

基线为 RC3.2.11 固定包及审核记录 `f6b056a`。第三批已有 8/9 项签收，本轮只精修 W08 技能动态。主创对上一版评 B，补充意见为空。固定刻线与内收弧纹是本轮采用的表现方案。W08 A 版 UI 和 59×59 机械锚体沿用签收版本。[历史签收记录](../quality-rc331-weapons/README.md)

[单项审核](http://127.0.0.1:46095/review/index.html) · [本地试玩](http://127.0.0.1:46094/) · [固定 ZIP](packages/lostship-v070-rc3.2.12.zip) · [SHA-256](packages/SHA256SUMS)

## 实机表现

作用半径内侧以八段固定刻线标出边界。六道橙铜和淡紫色往内弯折的压力弧沿现有 0.3 秒脉冲相位朝真实锚心移动，在锚体下方收束。减少动态设置保留固定刻线和静态压力弧。W08 基础出场仍沿用上一版对闪电连线的屏蔽。[绘制实现](gravity-field.js)

[阶段静帧](review/media/gravity.png) · [8 秒 GIF](review/media/gravity.gif) · [8 秒 MP4](review/media/gravity.mp4) · [电弧与护盾同场](review/media/cofire.png)

新旧画面来自 1280×720 实际运行包，同种子、同事件、同模拟时间。对照录像为隔离 QA 静音裁切。战斗中引力刻线和压力弧使用实际半径与中心，护盾仍贴着主舰，真实电弧沿自己的出击和链路显示。

## 技术验证

- **真实引力与并发**。同条件夹具的首次实际范围是 92，一个目标从相距约 75.69 被拉到中心。引力伤害、脉冲节奏、敌机位置均一致。另一组在电弧、护盾和引力场同场时，各比对普通动态和减弱动态的 49 个游戏帧。两设置下锚体每帧绘制调用和战斗状态一致。普通动态中压力弧轨迹由约 68.53 收至 10.14，静态模式固定在约 39.70。[同条件事件](review/tests/capture-chrome.json) · [实际绘制探针](review/tests/gravity-draw.json)
- **保护项**。499 个固定包原文件逐字节一致，包括 `src/game.js`、签收 UI、锚体、W07 攻击和 W09 动态。其余四份变更为 W08 绘制、W08 实机预览、入口构建标识与清单。21 组同种子运行状态一致，18 组无引力场影响的武器区域逐像素一致。[包差异](packages/identity.json) · [同种子回归](review/tests/parity-chrome.json) · [保护画面](review/tests/paired-pixels.json)
- **桌面界面与旧档**。候选在 Chrome 的 821×462、907×510、1280×720、1920×1080 和 390×844 触控模拟通过布局和交互，Chrome 旧档接续、刷新和结算通过。Edge、Playwright WebKit 通过 821×462 检查及真实预览解码。[Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json)
- **普通新档**。固定候选以种子 601 从默认主炮开局，约 11.6 秒通过正常选卡取得引力锚，约 45.8 秒进入结算。[战斗](review/media/ordinary.png) · [结算](review/media/ordinary-result.png) · [普通新档轨迹](review/tests/natural-chrome-a.json)
- **短时性能**。Chrome 1280×720，37–38 敌，各段单独采样 5.2 秒。按基线、候选、基线顺序，帧间隔 p95 均为 16.7 毫秒，超过 50、100、250 毫秒的帧间隔均为 0。[时间序列](review/tests/perf-chrome.json)
- **审核交互**。只评 W08 技能动态。通过必选检查、图片解码、刷新恢复、导出 JSON 和移动视口溢出检查。[审核页检查](review/tests/review-chrome.json)

W08 等待主创签收，通过后进入九件基础武器的合法六槽混装综合审核。原生 Safari、实体手机和人工听感仍为 BLOCKED。本候选留在 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc332-gravity
harness=design/star-salvage/v070/crazygames/quality-rc327-weapons/browser.cjs
python3 "$root/package.py" --verify
RC327_REPAIR_DAMAGE=2.6 node "$harness" "$old_url" "$candidate_url" '' "$evidence" capture
node "$harness" "$old_url" "$candidate_url" '' "$evidence" locked
node "$root/test-gravity.cjs" "$old_url" "$candidate_url" "$evidence"
sh "$root/make_motion.sh" "$evidence"
node "$root/test-review.cjs" "$review_url" "$evidence/review-chrome.json"
```

浏览器测试使用 Playwright，媒体脚本使用 Pillow、中文字体和 ffmpeg。先解压固定包，再通过 HTTP 运行。
