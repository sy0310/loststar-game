# RC3.2.13 A · 九件基础武器六槽混装实战审核

九件基础武器已逐件签收。本次从 [RC3.2.13 A 定稿 ZIP](../quality-rc333-gravity/packages/lostship-v070-rc3.2.13-a.zip) 解压运行，仅补齐两组综合实机证据。W08 使用已签收的双层向心压力波。包体 SHA-256 为 `1792ada9e0c14bbdaa37c0c7090e4b9db929c935c3b75478121ddac956d779fc`。[主创签收记录](../quality-rc333-gravity/README.md#主创最终签收--2026-12-06-0511-utc)

[综合审核页](http://127.0.0.1:46115/review/index.html) · [本地试玩定稿包](http://127.0.0.1:46114/)

| 组别 | 六件实际武器 | 实机证据 |
| --- | --- | --- |
| 第一组 | 脉冲主炮、护航无人机、电弧线圈、折跃棱镜、引力锚、自动维修舱 | [12 秒完整视频](review/media/group-1.mp4) · [1280×720 静帧](review/media/group-1-1280.png) · [821×462 静帧](review/media/group-1-821.png) |
| 第二组 | 震荡导弹、旋刃护卫、离子护盾、折跃棱镜、引力锚、自动维修舱 | [12 秒完整视频](review/media/group-2.mp4) · [1280×720 静帧](review/media/group-2-1280.png) · [821×462 静帧](review/media/group-2-821.png) |

## 捕获条件与实战记录

两组各从 38 敌开始，使用同一普通战斗规则、种子和走位输入。隔离 QA 设置精准装备和初始站位，固定敌人常规移动和射击，敌人实际被引力拉动，伤害和防御调用游戏自身规则。通过游戏的受击入口触发挡击和修复。录像保留完整 1280×720 视口和 HUD，24 帧/秒、实时模拟速度、静音。1280×720 和 821×462 对应场景各 288 个游戏帧一致；各自六枚 HUD 图标确认与实际装备匹配、解码成功且落在视口内。[逐组事件与 HUD](review/tests/mixed-run.json) · [第一组逐帧](review/tests/group-1-trace.json) · [第二组逐帧](review/tests/group-2-trace.json) · [视频与截图校验](review/tests/media.json)

- **第一组**。主炮、无人机、电弧、棱镜、引力锚均记录到实际伤害，维修舱受击后开始修复并回到满血。约 1.04 秒，锚心的伤害数字和受聚拢敌机轮廓局部重叠，建议结合视频评估是否影响持续识别。[对应静帧](review/media/group-1-1280.png)
- **第二组**。导弹、旋刃、棱镜、引力锚均记录到实际伤害。护盾约 0.54 秒挡击一次，约 9.96 秒重新充满；受击后维修舱开始修复并回到满血。约 10.75 秒可同时看到舰体青蓝护盾和外侧橙铜／淡紫引力波。[对应静帧](review/media/group-2-1280.png)

## 普通新档

用同一固定包从默认主炮正常开局，经实际选卡取得棱镜与维修舱，约 68.6 秒进入结算。此样本记录真实普通开局和结算体验。六槽证据来自上面的隔离 QA。定稿包的普通新档取得 W08 并打出真实引力伤害，另有受控浏览器时钟证据可查。[普通战斗](review/media/ordinary.png) · [普通结算](review/media/ordinary-result.png) · [实时轨迹](review/tests/ordinary-live-chrome.json) · [原 W08 普通新档轨迹](../quality-rc333-gravity/review/tests/normal-w08.json)

综合审核页提供一次 A/B/C/D 评级与可选意见，保存到当前浏览器并可导出 JSON。[审核交互验证](review/tests/review-chrome.json)

综合美术仍待主创签收。原生 Safari、实体手机和人工听感沿列 BLOCKED。提交仍在 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc333-mixed-review
node "$root/capture-mixed.cjs" "$fixed_game_url" "$evidence"
sh "$root/make_media.sh" "$evidence"
node "$root/test-review.cjs" "$review_url" "$evidence/review-chrome.json"
python3 "$root/verify_evidence.py"
```

浏览器采集需要 Playwright 和 Chrome，录像编码及记录需要 ffmpeg、ffprobe。固定包校验只需 Python 3。
