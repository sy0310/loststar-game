# RC3.3.2 · EV01 贯星轨炮精修复审

以 RC3.3.1 A 固定包为基线。主创选用 A 造型方向，UI 图标评 A 并锁定，实战造型与攻击动态均为 B。本次复审后两项。[原候选与证据](../quality-rc331-ev01/README.md)

[本件复审](http://127.0.0.1:46135/review/index.html) · [试玩返修版](http://127.0.0.1:46134/) · [试玩 RC3.3.1 A](http://127.0.0.1:46137/)

- **实战造型**。保持铜色抱箍与开缝长双导轨，导轨留在舰首前方。绘制时先画后置电容和炮座，再画舰体，最后画前叉；从舰首和斜向看，座舱、翼缘和推进器更容易辨认。
- **攻击动态**。在原直束旁增加短距离蓝白电纹。实际造成伤害时，在原接触点绘制横向火花和短促穿出亮点。段落相互分离并沿原束轴布置。减少动态时保留细直束与定点命中反馈。

[分层透明原帧](art/) · [制版脚本](draw_revision.py) · [表现层](ev01-visuals.js)

## 实机对照

[返修前后静帧](review/media/ev01.png) · [10 秒连续实机 GIF](review/media/ev01.gif) · [辅助 MP4](review/media/ev01.mp4)

同种子、同模拟时点的静音隔离 QA，源画面为 1280×720、24 帧/秒实机。GIF 上排为完整战斗视口，下排为炮体和命中近邻局部。前置装备由夹具布置，进化通过实际击败 Boss、打开合法奖励和点击选卡取得。

## 验证

- **舰体可读性**。用游戏的实际 Canvas 图集和合成顺序，测量八种炮管和主舰相对角度下被炮体覆盖的全不透明舰体像素。合计由 6,435 降至 615，减少 **90.4%**。实机静帧提供按时点同步的主舰、长导轨与电容对照。[分层及轨迹探针](review/tests/presentation.json)
- **真实击穿**。近束电纹短段长 16 像素，偏离束轴最多 5 像素。绘制前无伤害事件即无接触火花，有伤害时每个反馈从各自真实接触点绘制。单装首束仍贯穿 5 个目标，原射程 660。密集录像 240 帧，两版同为 27 次出射，贯穿伤害、冷却、敌机位置及两套随机数状态逐帧一致。[密集事件](review/tests/ev01-film-chrome.json) · [合法进化、旋转及减少动态](review/tests/ev01-probe-chrome.json)
- **签收保护**。包内 54 张基础图标和 EV01 六档 A 版图标逐字节一致。基础炮与星舰壁垒通过同条件、合法奖励及画面比对；与其余签收武器共复查 21 组既有同种子状态。两版差异只涉及 EV01 图集、绘制钩子、新真实预览和构建标识。[包体差异](packages/identity.json) · [保护画面](review/tests/protected-pixels.json) · [同种子](review/tests/parity-chrome.json)
- **UI 与旧档**。Chrome 五档视口含触控模拟，Edge 和 Playwright WebKit 检查 821×462。覆盖选卡、HUD、暂停、图鉴、真实新版预览及结算。RC3.3.1 A 待选卡存档可续玩、刷新和结算。[Chrome](review/tests/ev01-ui-chrome.json) · [Edge](review/tests/ev01-ui-edge.json) · [WebKit](review/tests/ev01-ui-webkit.json) · [旧档](review/tests/base-ui-and-old-save.json)
- **普通新档**。固定返修包从默认主炮开局，经正常选卡和战斗约 70.6 秒结算。EV01 的合法 Boss 奖励验证使用另行隔离的前置夹具。[普通结算](review/media/ordinary-result.png) · [运行记录](review/tests/ordinary-chrome.json)
- **短时性能**。Chrome 1280×720，36 敌，按返修前、返修后、返修前分别采样 5.2 秒。帧间隔 p95 为 16.7、16.8、16.7 毫秒，各段超过 50/100/250 毫秒的计数为 0/0/0、0/0/0、0/0/0。[帧时间](review/tests/ev01-perf-chrome.json)
- **审核页**。仅为实战造型、攻击动态提供 A/B/C/D 与可选意见。验证必选、保存、刷新恢复和 JSON 导出。[审核页检查](review/tests/review-chrome.json)

[固定 ZIP](packages/lostship-v070-rc3.3.2.zip) · [SHA-256](packages/SHA256SUMS)

尚待主创签收 EV01 两项返修。原生 Safari、实体手机与人工听感仍为 BLOCKED。沿用 [Draft PR #6](https://github.com/sy0310/loststar-game/pull/6)。

## 复现

```sh
root=design/star-salvage/v070/crazygames/quality-rc332-ev01
harness=design/star-salvage/v070/crazygames/quality-rc331-ev01/test-ev01.cjs
python3 "$root/draw_revision.py"
python3 "$root/package.py" --verify
EV_SIGNED_BASE=1 node "$harness" "$old_url" "$revision_url" '' "$probe" probe
EV_SIGNED_BASE=1 node "$harness" "$old_url" "$revision_url" '' "$shots" film
node "$root/test-presentation.cjs" "$old_url" "$revision_url" "$presentation"
sh "$root/make_motion.sh" "$shots" "$probe" "$broad" "$presentation"
node "$root/test-review.cjs" "$review_url" "$evidence/review-chrome.json"
```

浏览器脚本使用 Playwright，制版与媒体使用 Pillow、中文字体和 ffmpeg。用 RC3.2 系列共用浏览器脚本生成 `locked` 保护画面对照，作为 `broad` 输入。
