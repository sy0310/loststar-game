# RC3.2.8 第三批武器返修

[第三批主创初审](../quality-rc327-weapons/README.md#主创审核记录)以 `5f5cf72` 为返修入口，固定素材基线为 RC3.2.7 A 和签收的 RC3.2.6 B。RC3.2.8 是国际横屏 H5 审阅候选。打开普通新档可通过现有选卡或合法起始武装体验本轮效果，并走到返航或战败结算。

[逐件复审](http://127.0.0.1:46055/review/index.html) · [试玩](http://127.0.0.1:46054/) · [固定 ZIP](packages/lostship-v070-rc3.2.8.zip) · [SHA-256](packages/SHA256SUMS)

## 返修内容

| 待复审项 | 本轮表现 |
| --- | --- |
| W07 折跃棱镜攻击动态 | 双叉晶体与俯视主体采用签收原件。开翼闪光绑定实际晶弹出射事件，短桃红折射轨迹由实际弹丸位置采样得到，切光在真实伤害触发后呈现。 |
| W08 引力锚实战造型与技能动态 | 从 A 版定稿图标转绘原生 59×59 顶视机械锚，三组铜锁爪配紫钢分区、铆钉与暗心。以短刻度指明实际半径，以向心收束表现脉冲，在敌机图层下绘制以保持敌机可辨。 |
| W09 自动维修舱实战造型与修复动态 | 从 A 版定稿图标转绘原生 55×39 舱体、青绿电池和双关节叉臂。真实船体恢复时动作和能量传输接入原舰内锚点，实际回满后收臂复位。 |

W08、W09 各有四张透明像素状态帧。源稿与配色保存在 [精灵脚本](draw_sprites.py) · [原生帧](art/raw/) · [图集与锚点](art/sheets/catalog.json)。W07 的动态由实际位置、时间与伤害驱动。[表现层实现](rework-visuals.js)

## 同条件实机

- W07 [静帧](review/media/prism.png) · [GIF](review/media/prism.gif) · [8 秒 MP4](review/media/prism.mp4)
- W08 [静帧](review/media/gravity.png) · [GIF](review/media/gravity.gif) · [8 秒 MP4](review/media/gravity.mp4)
- W09 [静帧](review/media/repairpod.png) · [GIF](review/media/repairpod.gif) · [8 秒 MP4](review/media/repairpod.mp4)
- [两组六槽混装](review/media/mixed.png)合计覆盖九种基础武器，按单件签收顺序之后再做综合确认。

对照录像使用真实运行包 Canvas 逐帧采集，24fps，每路连续 8 秒。夹具设置同种子、时间、装备和合法目标位置。维修舱由同一伤害入口进入受损，实际修复逐帧发生。静音短片用于美术与动作比对，普通新档另外记录。

| 同条件隔离实测 | 原版 A 与候选 |
| --- | --- |
| 棱镜 | 两版各 4 发、240 总伤害。每个出射及伤害变化采样帧相同。 |
| 引力锚 | 真实半径 92。相同目标从距中心约 75.69 拉至 0，脉冲累计伤害 712，原版与候选对齐。 |
| 维修舱 | 100 船体经实伤降至约 98.63，累计修复约 1.368 并回到 100。两版逐采样帧相同。 |

[详细事件](review/tests/capture-chrome.json) · [15 张保护区域零像素差异](review/tests/locked-pixels.json)。像素对照含 W01–W06 各自的实际表现、已签收组合及 W07 的待机主体。

## 包体及回归

固定包 SHA-256 为 `395f1032590321deeba0b4cae7c99a5f7ff8cf9f10a09e967596eb008eedf4be`。签收组合 B/B/A/A/B/B/A/A/A 的全部 54 张图标逐字节验证，前六件动作与预览、W07 精灵与晶弹 atlas 同样通过字节校验。继承 RC3.2.7 A 的 478 个原条目；现有差异为三个 Lv1 预览、加载、清单和绘制挂钩。战斗状态回归覆盖原发射、伤害、控制、恢复、进化融合与存档规则。[固定身份](packages/identity.json)

- **同种子**。3 个种子、7 种合法构筑，21 组状态对照一致，另有三种武器的逐事件对照及两组合法混装。[状态](review/tests/parity-chrome.json) · [帧事件](review/tests/capture-chrome.json)
- **普通新档**。种子 479 在固定候选中通过普通选卡取得折跃棱镜、自动维修舱，约 83.4 秒结算。[战斗](review/media/ordinary.png) · [结算](review/media/ordinary-result.png) · [选卡轨迹](review/tests/natural-chrome-a.json)
- **适用界面与旧档**。Chrome 五档含 390×844 触控模拟，Edge、WebKit 各验证 821×462。首发/图鉴 Lv1 预览可解码、八个适用界面映射、黑框隐藏与旧版待选档续玩、刷新及结算通过。[Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json)
- **混装帧时**。1280×720 Chrome，37–38 敌，每段隔离采样 5.2 秒。原版、候选、原版三段帧间隔 p95 均为 16.7ms，候选绘制 p95 为 1.3ms。三段大于 50/100/250ms 的帧均为 0。 [原始帧时](review/tests/perf-chrome.json)
- **逐件复审**。W07 仅攻击动态，其后 W08、W09 分别两项。五项都提交 A 后才开放单独混装审核；支持浏览器本机保存、回改和 JSON 导出。[交互验证](review/tests/review-html.json)

原生 Safari、真实手机及人工听感继续标记 BLOCKED。五项返修的美术签收由主创完成，开发留在 Draft PR #6。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc328-rework
prior=design/star-salvage/v070/crazygames/quality-rc327-weapons
python3 "$root/draw_sprites.py"
python3 "$root/package.py" --verify
RC327_REPAIR_DAMAGE=2.6 node "$prior/browser.cjs" "$old_url" "$candidate_url" '' "$evidence" capture
node "$prior/browser.cjs" "$old_url" "$candidate_url" '' "$evidence" locked
sh "$root/make_motion.sh" "$evidence"
node "$prior/browser.cjs" "$old_url" "$candidate_url" '' "$evidence" parity
node "$root/test-review.cjs" "$review_url" "$evidence/review-html.json"
```

需要 Playwright、Pillow、支持中文的字体、ffmpeg 和两个解压包的本地 HTTP 服务。帧时通过脚本的 `perf` 模式独立采样。
