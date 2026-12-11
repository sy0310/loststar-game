# RC3.2.11 第三批武器局部精修

以 [主创签收记录 f3980b7](../quality-rc330-weapons/README.md) 和 RC3.2.10 B 固定包为基线。已签收的 W09 绿色修复脉冲进入本候选。本轮三个 B 项待逐件复审，顺序为 W07 攻击动态 → W08 技能动态 → W09 实战造型。

[本地逐件复审](http://127.0.0.1:46085/review/index.html) · [运行包 46084](http://127.0.0.1:46084/) · [固定 ZIP](packages/lostship-v070-rc3.2.11.zip) · [SHA-256](packages/SHA256SUMS)

| 本轮审项 | 实际变更 | 对照 |
| --- | --- | --- |
| W07 折跃棱镜攻击动态 | 保持 A 版分离折射方案。调整晶弹尖端、明暗晶面、出射点棱片和命中后分散的碎晶。独立晶弹及其尾迹继续取真实出射与飞行坐标。 | [静帧](review/media/prism.png) · [GIF](review/media/prism.gif) · [MP4](review/media/prism.mp4) |
| W08 引力锚技能动态 | 在真实半径内绘制六段向心压力纹，按原 0.3 秒脉冲相位向锚心收拢。边界用断续刻线表达。基础引力锚的出场闪电线只屏蔽绘制，原效果对象及配额保留。 | [静帧](review/media/gravity.png) · [GIF](review/media/gravity.gif) · [MP4](review/media/gravity.mp4) |
| W09 自动维修舱实战造型 | 精修原 55×39 像素舱体，用金属面、青绿色嵌入电池、铜色机械臂根部和舰体侧挂载座强化连接。沿用原臂端的逐帧轮廓，绿色能量输送及接触点继承已签收的 B 版。 | [静帧](review/media/repairpod.png) · [GIF](review/media/repairpod.gif) · [MP4](review/media/repairpod.mp4) |

[原生透明帧](art/raw/) · [制版脚本](draw_sprites.py) · [引力场实现](gravity-field.js)。截图与 8 秒对照录像为 1280×720 运行包的 Canvas 局部，原版与候选同种子、同事件、同采样时间。专项录像静音，普通新档证据单列。

## 主创逐件复审记录

审核基准：`94a44b8a2069a9643e6c201d41f0bbdb3b3b4448` 的 RC3.2.11 固定包。

| 项目 | 复审评级 | 补充意见 |
| --- | --- | --- |
| W07 折跃棱镜攻击动态（2026-12-05 22:05 UTC） | A · 锁定 | 无 |
| W08 引力锚技能动态（2026-12-05 22:07 UTC） | B · 待局部精修 | 无 |
| W09 自动维修舱实战造型 | A · 锁定 | 无 |

主创原文：“RC3.2.11 W07 折跃棱镜复审：攻击动态 A；补充意见：”。W07 的 A 版 UI、实战主体及 RC3.2.11 分离折射碎片攻击动态全部签收，禁止再恢复闪电式连线。前六件和 W09 已签收的 B 修复能量脉冲继续保护。W08 主创原文：“RC3.2.11 W08 引力锚复审：技能动态 B；补充意见：”。W08 的 A 版图标与已签收 59×59 机械锚主体继续锁定，RC3.2.11 技能动态仍为 B，未最终签收。补充意见为空，不推定具体原因。后续建议基于当前无闪电连线的向心场方向，检查实际游戏尺度下向心收束、脉冲节奏、边界辨识与敌机可读性，必要时提供两种动态精修对照；此为制作者建议。保持真实引力中心、作用范围、聚怪行为、伤害与规则不变。

主创原文：“RC3.2.11 W09 自动维修舱复审：实战造型 A；补充意见：”。W09 的 A 版 UI、RC3.2.11 舱体及此前 B 版修复能量脉冲均已签收。第三批累计 **8/9 A、1 项 B**，剩余 W08 技能动态在 [RC3.2.12](../quality-rc332-gravity/README.md) 单独复审。

## 验证

- **固定包**。490 个基线文件通过字节比对，包含 54 张签收 UI 图、原引力锚 59×59 图集、修复脉冲模块与图集、棱镜战斗主体以及存档和排行榜实现。游戏脚本的唯一变更是标记 W08 基础出场装饰，沿用既有跳过绘制分支。[包内容差异](packages/identity.json)
- **伤害与控制**。21 组同种子运行状态、七组实机夹具事件一致。在相同 8 秒夹具中，W07 都发射 4 枚、总伤害 240；W08 记录到 92 的真实作用半径，所跟踪敌人从相距 75.69 被拉至中心，伤害和脉冲序列一致。[同种子](review/tests/parity-chrome.json) · [逐事件](review/tests/capture-chrome.json)
- **电弧和联动**。W03、两节点 W07 和 W08 同场。两版均出现两枚基础晶弹、三条原电弧线圈电弧；基础棱镜出射及节点连接继续关闭，旧 W08 出场闪电绘制从 1 次降至 0，真实棱镜与引力联动照常执行。[同场实机图（左基线、右候选）](review/media/cofire.png) · [同场事件](review/tests/cofire-chrome.json)
- **签收保护和混装**。W01–W06 的单装待机与出手、六件同场及 W07 待机，15 个保护画面区域逐像素一致。W09 在常规与减弱动态模式下各对照 192 帧，脉冲的图层、位置、帧索引、透明度、角度及真实回血完全一致，Lv1 同一夹具实际修复 1.3676。两组合法六槽混装覆盖全部九件，综合主创审核在三个 B 项通过后开放。[受保护像素](review/tests/locked-pixels.json) · [脉冲逐帧](review/tests/repair-protection.json)
- **浏览器和旧档**。Chrome 五档视口，包括 390×844 触控模拟；Edge 与 Playwright WebKit 821×462。通过资源解码、起始装备、选卡、暂停、隐藏配方、图鉴、结算、重开和 Chrome 旧档接续验证。[Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json)
- **普通新档**。固定包以种子 479 正常开局，正常选卡取得 W09 与 W07，约 83.5 秒结算。W08 单装及同场另用隔离 QA 验证。[战斗](review/media/ordinary.png) · [结算](review/media/ordinary-result.png) · [新档轨迹](review/tests/natural-chrome-a.json)
- **短时性能**。Chrome 1280×720，37–38 敌，各段独立采样 5.2 秒。基线、候选、基线帧间隔 p95 分别为 16.7、16.8、16.8 毫秒。三段均未出现超过 50、100 或 250 毫秒的帧间隔。[时间序列](review/tests/perf-chrome.json)
- **逐件审核页**。只展示当前待评分项，支持返回修改、刷新继续和 JSON 导出。三个新评级均为 A 后，才开放单独的六槽混装审核。[交互记录](review/tests/review-chrome.json)

原生 Safari、实体手机和人工听感仍为 BLOCKED。W07 攻击动态与 W09 实战造型已签收，W08 技能动态仍为 B。候选提交同一个 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)，供审核。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc331-weapons
harness=design/star-salvage/v070/crazygames/quality-rc327-weapons/browser.cjs
python3 "$root/draw_sprites.py"
python3 "$root/package.py" --verify
RC327_REPAIR_DAMAGE=2.6 node "$harness" "$old_url" "$candidate_url" '' "$evidence" capture
node "$harness" "$old_url" "$candidate_url" '' "$evidence" locked
node "$root/test-cofire.cjs" "$old_url" "$candidate_url" "$evidence"
node "$root/test-repair.cjs" "$old_url" "$candidate_url" "$evidence/repair-protection.json"
sh "$root/make_motion.sh" "$evidence"
node "$root/test-review.cjs" "$review_url" "$evidence/review-chrome.json"
```

制作需 Pillow、ffmpeg 与中文字体，实机脚本需 Playwright。解压后从 HTTP 入口启动。基线为 RC3.2.10 B，SHA-256 为 `3f671c4e22bb8e0f5ac399994f67580bb95e362e28eec2ec8e002fc6da741666`。
