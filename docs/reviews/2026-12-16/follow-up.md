# 英文版修改与复测

基于 `claude/project-thread-flqfh8` 的 `0a1521e`，按[审核清单](README.md)另建三个包。RC3.6.6 和 R5.7 父包保持原样。TapTap 中文 R5.7 仅作回归对照。

## 1 逗号后的大小写

三个英文包的七条例句全部符合清单。专名组合保留为 “Combine with Arc Coil, Refraction Core”。在英文升级页执行 `document.body.innerText.match(/, [A-Z][a-z]+ [a-z]/g)` 均得到 `null`。下表的记录包含译文、页面文本与卡片边界。

## 2 首页、升级页与暂停页

存档首页显示 “Bank last run · Start a new run”。Repair Bay 只显示一次 “Repairs 0.30 hull/sec”。标准模式暂停页只写 “Standard voyage”。首页、HUD 和暂停页统一使用 Parts。

|包|存档首页|Repair Bay|暂停|记录|
|---|---|---|---|---|
|en|[首页](../../../design/star-salvage/v070/taptap-portrait-review/portrait-r5/r58-english/evidence/en-home.png)|[360x640](../../../design/star-salvage/v070/taptap-portrait-review/portrait-r5/r58-english/evidence/en-upgrade-360x640.png)|[暂停](../../../design/star-salvage/v070/taptap-portrait-review/portrait-r5/r58-english/evidence/en-pause.png)|[JSON](../../../design/star-salvage/v070/taptap-portrait-review/portrait-r5/r58-english/evidence/en.json)|
|cg|[首页](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/cg-home.png)|[1280x720](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/cg-upgrade-1280x720.png)|[暂停](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/cg-pause.png)|[JSON](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/cg.json)|
|sdk|[首页](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/sdk-home.png)|[1280x720](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/sdk-upgrade-1280x720.png)|[暂停](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/sdk-pause.png)|[JSON](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/sdk.json)|

## 3 首屏卡片

下表是升级列表的 scrollHeight / clientHeight，单位为 CSS 像素。点数值查看未滚动截图。两个横屏包都验证了三张卡的等级条、Lv 与 1/2/3 可见，普通场景按 1、低血量按 3 后选中对应卡。额外修复了英文竖屏长描述挤压第三张卡的问题，360×640 为 372 / 372，点选首卡成功。

|尺寸|普通包|SDK 包|普通包低血量|SDK 包低血量|
|---|---|---|---|---|
|800x450|[224 / 224](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/cg-upgrade-800x450.png)|[224 / 224](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/sdk-upgrade-800x450.png)|[240 / 240](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/low/cg-upgrade-800x450.png)|[240 / 240](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/low/sdk-upgrade-800x450.png)|
|821x462|[224 / 224](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/cg-upgrade-821x462.png)|[224 / 224](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/sdk-upgrade-821x462.png)|[240 / 240](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/low/cg-upgrade-821x462.png)|[240 / 240](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/low/sdk-upgrade-821x462.png)|
|1080x607|[311 / 311](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/cg-upgrade-1080x607.png)|[311 / 311](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/sdk-upgrade-1080x607.png)|[311 / 311](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/low/cg-upgrade-1080x607.png)|[311 / 311](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/low/sdk-upgrade-1080x607.png)|
|1280x720|[382 / 382](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/cg-upgrade-1280x720.png)|[382 / 382](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/sdk-upgrade-1280x720.png)|[382 / 382](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/low/cg-upgrade-1280x720.png)|[382 / 382](../../../design/star-salvage/v070/crazygames/quality-rc367-english/evidence/low/sdk-upgrade-1280x720.png)|

## 回归范围

- RC3.6.6 的 verify.cjs 对新普通包与 SDK 包检查续关、错误存档保护、返回、关闭、困难模式与 SDK 事件。shots.cjs 覆盖 1280×720 和 854×480，每包各 32 张。
- TapTap 沿用 R5.7 的竖屏流程。Chromium 与 WebKit 验证续关、异常记录与困难模式。390×844 和 360×640 每包各 36 张。smoke.cjs 检查预览、开局、升级、暂停和恢复。audit.cjs 对英文及中文对照各跑 46 个场景，均产生伤害、格挡或修复。
- 四包的 manifest 校验和每包 21 个预览视频解码通过。[回归摘要](regression.json)记录了各组结果。
- 使用本地浏览器和模拟 SDK。为稳定复现指定卡组，测试在独立浏览器存档写入二级升级选项，重载后点击继续。未在真实平台或手机上测试，未上传。

## 复测

从仓库根目录执行。需要 Python 3、Node、Playwright 和 Chromium。去掉 --check 可从父包重新生成对应 ZIP。将三个解压目录中含 index.html 的路径分别赋给 EN、CG、SDK。

~~~sh
c=design/star-salvage/v070/crazygames/quality-rc367-english
t=design/star-salvage/v070/taptap-portrait-review/portrait-r5/r58-english
python3 "$t/package.py" en "$t/packages/lostship-taptap-r5.8-english-en.zip" --check
python3 "$c/package.py" "$c/packages/lostship-v070-rc3.6.7.zip" --check
python3 "$c/package.py" "$c/packages/lostship-v070-rc3.6.7-sdk.zip" --sdk --check
node "$c/tests/review.cjs" "$EN" out en
node "$c/tests/review.cjs" "$CG" out cg
node "$c/tests/review.cjs" "$SDK" out sdk
LOW_HULL=1 node "$c/tests/review.cjs" "$CG" out/low cg
LOW_HULL=1 node "$c/tests/review.cjs" "$SDK" out/low sdk
~~~
