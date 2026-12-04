# RC3.2.4 第二批主武器美术候选

基于主创已签收的 RC3.2.3 固定包与审核记录 `d209364`。本轮交付 W04 震荡导弹、W05 旋刃护卫、W06 离子护盾的 A/B 造型及实战动态。W01–W03 的 B/B/A 原图、战斗精灵、预览和已签收组合规则沿用原包。审核停在第二批逐武器签收。

## 固定包与审核

| 造型 | 版本 | 固定 ZIP | SHA-256 |
| --- | --- | --- | --- |
| A | `0.7.0-rc3.2.4` | [A 固定包](packages/lostship-v070-rc3.2.4-a.zip) | `b8275694c5e5491db86c576170e70119e881aa04ba9af509c4c7684a9301e6d1` |
| B | `0.7.0-rc3.2.4-b` | [B 固定包](packages/lostship-v070-rc3.2.4-b.zip) | `4c906a5c3ac96cdb3f3c4247582cb8f6b55e7d62d54218d6f80554daff8c86ef` |

[逐武器 HTML 审核页](review/index.html) 可比较原图、实机、三版本动态图和八处界面截图。每个造型可独立选 A/B/C/D、填写意见并导出 JSON。固定包签名与继承文件见 [SHA256SUMS](packages/SHA256SUMS) 和 [身份清单](packages/identity.json)。本地会话使用 [A · 46014](http://127.0.0.1:46014/) 与 [B · 46016](http://127.0.0.1:46016/)。

## 逐武器美术与实战

| 武器 | A | B | 原规则与实战检查 |
| --- | --- | --- | --- |
| W04 震荡导弹 `missile` | 瘦长楔形装甲、单喷口、琥珀燃烧室 | 分体重装甲、双喷口、暖色推进与冷钢导向 | 右肩挂件避开已签收的左侧电弧线圈。实际弹丸仍由既有发射坐标出弹，沿原速度与朝向运动。爆炸画面由实际命中事件触发，保留原范围环。 |
| W05 旋刃护卫 `blade` | 三枚弯刃、青色圆轮毂 | 对向两刃、分体菱形轮毂 | 按原环绕中心、`bladeRadius()`、每秒 2.7 弧度公式绘制。高光绑定实际命中的刃位。短残影用于阅读旋转方向。 |
| W06 离子护盾 `shield` | 低矮实体发生器、六段边界 | X 型发生器、四道分离护弧 | 保持屏障内部开放。原 `damageShip` 扣除一层护盾后更新格挡反馈，原倒计时结束后回充，未改变防护范围或机制。 |

人工自查暂推荐 **导弹 A、旋刃 B、护盾 B**。A 导弹的楔形尖端和单喷口更容易和主炮、无人机同时出弹时区分。B 的双刃间隙更清楚，四道护弧也更容易和旧版六边形边界区分。缩到 HUD 后，微小装甲刻线自然弱化，应优先检查喷口、轮毂和护弧在真人操作中的辨识度。造型建议与 A/B/C/D 签收分开，主创评级待录入。

- [导弹图板](review/boards/missile.png) · [导弹实机动图](review/motion/missile.gif) · [导弹录像](review/motion/missile.mp4)
- [旋刃图板](review/boards/blade.png) · [旋刃实机动图](review/motion/blade.gif) · [旋刃录像](review/motion/blade.mp4)
- [护盾图板](review/boards/shield.png) · [护盾实机动图](review/motion/shield.gif) · [护盾录像](review/motion/shield.mp4)
- [原版与 A/B 合法六武器同屏](review/boards/six-weapons.png)

静帧沿用同一布置及模拟时点。三轨视频为同条件下独立录制的真实运行画面，因此帧相位可能略有差异。隔离 QA 注入敌人或一次伤害以复现实战事件；伤害、格挡、冷却、弹丸与绘制走运行包原有入口。六槽和 38 敌初始组合属于 QA 实战证据。

## 素材与制作记录

- [六张设计源图](sources/) 每张有六个独立构图的来源格。先做大幅结构方案与三档小尺寸识别，对透明区域做边缘阈值、透明裁切和最近邻采样。36 张 16/24/32/64/96/128px 成品分别记录源图格坐标、有效边界、颜色数与 SHA-256。顶部大格优先表达机械结构，底部小格优先保留轮廓与识别特征。[透明图标](review/art/) · [素材映射](art-manifest.json) · [提取脚本](extract_icons.py)
- 俯视战斗精灵有独立轮廓、冷钢明暗、前后锚点和动作帧。逐像素定义导弹本体、三帧喷口、三帧支架、两帧旋刃、碎片、三帧发生器及三帧命中爆炸。原生放大图在审核页使用最近邻。[透明战斗原帧](art/native/) · [战斗图集与锚点](art/sheets/) · [精灵制版](draw_sprites.py) · [视觉事件实现](batch-visuals.js)
- [Lv1 实机预览](art/previews/) 为真实运行包单武器攻击或防护画面。导弹、旋刃走现有起始预约界面与图鉴。离子护盾通过现有的选卡及游戏内途径获得，Lv1 预览在图鉴里开放。

## 普通新档

- A，种子 479。通过正常选卡获得旋刃与护盾，约 76.7 秒结算。[战斗](review/screens/a-ordinary-fight.png) · [结算](review/screens/a-ordinary.png) · [选卡轨迹](review/tests/natural-chrome-a.json)
- B，种子 601。通过正常选卡取得旋刃、护盾和导弹，约 25.8 秒主动返航并结算。[战斗](review/screens/b-ordinary-fight.png) · [结算](review/screens/b-ordinary.png) · [选卡轨迹](review/tests/natural-chrome-b.json)

## 技术回归

| 检查 | 结果 |
| --- | --- |
| 固定包差异 | 每包 419 个父包条目逐字节相同。六个父包条目更新，两条旧 Lv1 录像、目录映射、加载入口、视觉挂钩和版本清单。第三条护盾 Lv1 预览为新增路径。源固定包、首批签收资源和旧存档层保持原始字节。 |
| 同种子 | 3 种子 × 6 场景 × 原版/A/B，18 组状态逐项完全相等。覆盖各新武器单装、六武器、普通进化和融合。断言计时、血量、伤害、投射物状态、轨道、护盾、存档快照及规则随机数。 [记录](review/tests/parity-chrome.json) |
| 实际命中 | 固定靶位导弹与旋刃确实造成伤害。护盾格挡 1 次，船体 100/100，实际经过原冷却后恢复。三包同一规则及相同场景。 [状态](review/tests/capture-chrome.json) · [A 录像事件](review/tests/film-chrome-a.json) · [B 录像事件](review/tests/film-chrome-b.json) |
| 八处界面 | Chrome 对 A/B 各实测 821×462、907×510、1280×720、1920×1080 与 390×844 触控仿真。逐入口验证实际点击、透明 PNG 解码、大小映射、隐藏黑框、已知配方和结果页重开。另在 821×462 实测 Edge 158、Playwright WebKit 27.2 和图鉴视频。 [Chrome](review/tests/ui-chrome.json) · [Edge](review/tests/ui-edge.json) · [WebKit](review/tests/ui-webkit.json) · [原版实机界面](review/tests/ui-review-chrome.json) |
| 透明素材 | 36 张 PNG 尺寸与清单一致，均为 RGBA，边缘留有完整透明边距。实际显示尺寸在八处界面回归。 [边界与 SHA-256](review/tests/transparency.json) |
| 旧档 | 原版真实新档在待选卡时刷新到 A。保留 run ID、选项与剩余刷新，继续操作后可完成结算。 |
| 六武器性能 | Chrome、1280×720、本机短场景，实际在屏对象为 37–38 敌。原版、A、B、原版顺序各取约 5.8 秒，p95 帧间隔为 16.8 / 16.7 / 16.7 / 16.7 ms，p95 绘制时间 1.0 / 1.0 / 1.1 / 0.9 ms。每段超过 50/100/250 ms 均为 0。 [原始样本](review/tests/perf-chrome.json) |

普通新档与隔离布置分别记录。当前测试为桌面 Chromium、Edge、WebKit 自动化及移动视口模拟。原生 Safari / 手机硬件 / 人工听感在本轮无实测，状态为 BLOCKED；审阅短片为静音。性能为局部视觉回归样本。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc324-weapons
python3 "$root/package.py" --verify
node "$root/browser.cjs" "$old_url" "$a_url" "$b_url" "$evidence" capture
node "$root/browser.cjs" "$old_url" "$a_url" "$b_url" "$evidence" ui
node "$root/browser.cjs" "$old_url" "$a_url" "$b_url" "$evidence" parity
python3 "$root/make_review.py" "$evidence"
sh "$root/make_motion.sh" "$evidence"
```

浏览器脚本需 Playwright，图板需要 Pillow 和支持中文的字体，视频转码需要 ffmpeg。录像用 `film` 模式及环境变量 `RC324_VARIANT=old|a|b`。性能用 `perf` 模式单独运行。仅通过本地 HTTP 提供候选和审核材料，继续在 Draft PR #6 内逐件审核。
